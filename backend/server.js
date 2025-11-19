/**
 * Puppeteer Bot Backend Server
 * Handles automated browser control for IQCent trading
 * Runs on Node.js (not browser, so no cross-origin restrictions)
 */

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import axios from 'axios';
import http from 'http';
import WebSocket from 'ws';
import { PuppeteerBotController } from './PuppeteerBotController.js';
import { TwelvedataService } from './TwelvedataService.js';
import { FinnhubService } from './FinnhubService.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Twelvedata service
const twelvedataService = new TwelvedataService(process.env.TWELVEDATA_API_KEYS);

// Initialize Finnhub service
const finnhubService = new FinnhubService(process.env.FINNHUB_API_KEYS);

// ============================================
// FOREX DATA CACHE
// ============================================
const forexDataCache = new Map();
const FOREX_CACHE_TTL_MS = 12000;

function getForexCacheKey(pair, interval, limit) {
  return `forex_${pair}_${interval}_${limit}`;
}

function getForexCached(pair, interval, limit) {
  const key = getForexCacheKey(pair, interval, limit);
  const cached = forexDataCache.get(key);
  if (cached && Date.now() - cached.timestamp < FOREX_CACHE_TTL_MS) {
    return cached.data;
  }
  return null;
}

function setForexCached(pair, interval, limit, data) {
  const key = getForexCacheKey(pair, interval, limit);
  forexDataCache.set(key, {
    data,
    timestamp: Date.now()
  });
}

// Initialize Puppeteer controller
let botController = null;
let botInitializationLock = false;
let botInitPromise = null;

// ============================================
// TRADE QUEUE - PREVENTS SIMULTANEOUS BUTTON CLICKS
// ============================================
/**
 * TradeQueue class - serializes trade execution per currency symbol
 * Prevents race condition where two opposite signals (BUY/SELL) click simultaneously
 * Each symbol maintains its own queue - different symbols can trade in parallel
 */
class TradeQueue {
  constructor(maxConcurrent = 5, memoryThresholdMB = 500) {
    this.queues = new Map(); // Map<symbol, Promise>
    this.activeTrades = new Set(); // Track currently executing trades
    this.maxConcurrent = maxConcurrent; // Max simultaneous trades across all symbols
    this.memoryThresholdMB = memoryThresholdMB; // Max memory before throttling
    this.waitingTradesCount = 0;
  }

  /**
   * Get current memory usage in MB
   */
  getMemoryUsageMB() {
    return Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
  }

  /**
   * Check if system has capacity for new trade
   */
  hasCapacity() {
    const memoryMB = this.getMemoryUsageMB();
    const isMemoryOk = memoryMB < this.memoryThresholdMB;
    const isConcurrencyOk = this.activeTrades.size < this.maxConcurrent;
    
    if (!isMemoryOk) {
      console.warn(`   ⚠️  [Resource Monitor] Memory high: ${memoryMB}MB/${this.memoryThresholdMB}MB - throttling trades`);
    }
    
    return isMemoryOk && isConcurrencyOk;
  }

  /**
   * Wait until system has capacity for new trade
   */
  async waitForCapacity() {
    this.waitingTradesCount++;
    const waitStart = Date.now();
    
    while (!this.hasCapacity()) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    const waitTime = Date.now() - waitStart;
    if (waitTime > 0) {
      console.log(`   ⏳ [TradeQueue] Trade waited ${waitTime}ms for capacity`);
    }
    this.waitingTradesCount--;
  }

  /**
   * Execute a trade function with per-symbol sequencing and global concurrency limit
   * @param {string} symbol - Currency symbol (e.g., "EUR/USD")
   * @param {Function} tradeFunction - Async function that executes the trade
   * @returns {Promise} - Resolves when trade completes
   */
  async executeSequentially(symbol, tradeFunction) {
    const queueKey = symbol || 'DEFAULT';
    const tradeId = `${queueKey}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Get the current queue for this symbol
    let currentQueue = this.queues.get(queueKey) || Promise.resolve();
    
    console.log(`   📋 [TradeQueue] ${queueKey}: Queueing trade execution (Active: ${this.activeTrades.size}/${this.maxConcurrent}, Memory: ${this.getMemoryUsageMB()}MB)`);
    
    // Chain this trade to execute after the previous one for this symbol
    const newQueue = currentQueue
      .then(async () => {
        // Wait for global capacity if needed
        await this.waitForCapacity();
        
        // Mark trade as active
        this.activeTrades.add(tradeId);
        console.log(`   ✅ [TradeQueue] ${queueKey}: NOW EXECUTING (Active: ${this.activeTrades.size}/${this.maxConcurrent})`);
        
        try {
          const result = await tradeFunction();
          console.log(`   ✅ [TradeQueue] ${queueKey}: Execution completed successfully`);
          return result;
        } catch (error) {
          console.error(`   ❌ [TradeQueue] ${queueKey}: Execution failed:`, error.message);
          throw error;
        }
      })
      .finally(() => {
        // Remove trade from active set
        this.activeTrades.delete(tradeId);
        
        // Remove this queue entry when done
        if (this.queues.get(queueKey) === newQueue) {
          this.queues.delete(queueKey);
          console.log(`   🔄 [TradeQueue] ${queueKey}: Queue cleared (Active: ${this.activeTrades.size}, Waiting: ${this.waitingTradesCount})`);
        }
      });
    
    // Store the new queue for this symbol
    this.queues.set(queueKey, newQueue);
    
    // Wait for this trade to complete
    return newQueue;
  }

  /**
   * Get queue stats for monitoring
   */
  getStats() {
    return {
      activeTrades: this.activeTrades.size,
      maxConcurrent: this.maxConcurrent,
      queuedSymbols: this.queues.size,
      memoryUsageMB: this.getMemoryUsageMB(),
      memoryThresholdMB: this.memoryThresholdMB,
      waitingTrades: this.waitingTradesCount
    };
  }
}

const tradeQueue = new TradeQueue();

// ============================================
// BUTTON COORDINATES CONFIGURATION
// ============================================

const coordinatesFilePath = path.join(process.cwd(), 'backend', 'config', 'button-coordinates.json');

// Ensure config directory exists
const ensureConfigDir = () => {
  const dir = path.dirname(coordinatesFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

// Read coordinates from file
const readCoordinates = () => {
  ensureConfigDir();
  try {
    if (fs.existsSync(coordinatesFilePath)) {
      const data = fs.readFileSync(coordinatesFilePath, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.warn('Error reading coordinates file:', error.message);
  }
  return {
    buy: { x: 0, y: 0, set: false },
    sell: { x: 0, y: 0, set: false },
    lastUpdated: null
  };
};

// Write coordinates to file
const writeCoordinates = (coords) => {
  ensureConfigDir();
  try {
    fs.writeFileSync(coordinatesFilePath, JSON.stringify(coords, null, 2), 'utf8');
    console.log('✅ Coordinates saved to:', coordinatesFilePath);
    return true;
  } catch (error) {
    console.error('❌ Error writing coordinates file:', error.message);
    return false;
  }
};

/**
 * Enable Trading Mode
 * Called when START BOT button is clicked
 * Verifies bot browser is running and ready to accept trade signals
 * NOTE: Browser is auto-launched on server startup (see AUTO-INIT section at end)
 * This endpoint simply "arms" the bot - it does NOT launch the browser
 */
app.post('/api/bot/enable', async (req, res) => {
  try {
    console.log('\n═══════════════════════════════════════');
    console.log('📡 BACKEND: /api/bot/enable REQUEST (START BOT clicked)');
    console.log('Timestamp:', new Date().toISOString());
    console.log('Current botController state:', botController ? '✅ EXISTS' : '❌ NULL');
    console.log('Is initialized?:', botController?.isInitialized ? '✅ YES' : '❌ NO');
    console.log('═══════════════════════════════════════');
    
    // Check if bot exists and is initialized
    if (!botController || !botController.isInitialized) {
      console.log('❌ Bot not ready yet');
      return res.status(400).json({
        success: false,
        message: 'Bot not initialized - browser may not be ready yet',
        status: 'not_ready',
        botExists: !!botController,
        botInitialized: botController?.isInitialized || false
      });
    }
    
    console.log('✅ BOT READY!');
    console.log('   Browser is running and listening for trade signals');
    console.log('═══════════════════════════════════════\n');
    
    res.json({
      success: true,
      message: 'Bot enabled - ready to accept trade signals',
      status: 'enabled',
      botExists: !!botController,
      botInitialized: botController.isInitialized
    });
  } catch (error) {
    console.error('\n❌ ════════════════════════════════════');
    console.error('❌ ERROR in /api/bot/enable:');
    console.error('Message:', error.message);
    console.error('❌ ════════════════════════════════════\n');
    
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Initialize the bot (manual initialization)
 * Only used if AUTO-INIT fails or for manual restart
 * This WILL launch a new browser window
 */
app.post('/api/bot/init', async (req, res) => {
  try {
    console.log('\n═══════════════════════════════════════');
    console.log('📡 BACKEND: /api/bot/init REQUEST (Manual Init)');
    console.log('Timestamp:', new Date().toISOString());
    console.log('Current botController state:', botController ? '✅ EXISTS' : '❌ NULL');
    console.log('Initialization lock:', botInitializationLock ? '🔒 LOCKED' : '🔓 UNLOCKED');
    console.log('═══════════════════════════════════════');
    
    // If already initialized and healthy, return success
    if (botController && botController.isInitialized) {
      console.log('✅ Bot already initialized and healthy!');
      return res.json({
        success: true,
        message: 'Bot already initialized - returning existing instance',
        status: 'ready',
        botControllerExists: !!botController,
        botIsInitialized: botController.isInitialized
      });
    }
    
    // If initialization is in progress, wait for it
    if (botInitializationLock && botInitPromise) {
      console.log('⏳ Initialization already in progress, waiting for completion...');
      await botInitPromise;
      return res.json({
        success: true,
        message: 'Bot initialized (waited for concurrent init)',
        status: 'ready',
        botControllerExists: !!botController,
        botIsInitialized: botController?.isInitialized || false
      });
    }
    
    // Set lock to prevent concurrent initializations
    botInitializationLock = true;
    
    botInitPromise = (async () => {
      try {
        // Close existing bot if it exists
        if (botController) {
          console.log('⏹️  Closing existing bot controller...');
          try {
            await botController.close();
            botController = null;
          } catch (e) {
            console.warn('⚠️  Error closing previous bot:', e.message);
            botController = null;
          }
        }
        
        console.log('🤖 Creating new PuppeteerBotController...');
        botController = new PuppeteerBotController();
        
        console.log('🚀 Calling initialize()...');
        console.log('   ⏳ This will launch Puppeteer browser');
        console.log('   ⏳ Browser window should appear within 5-10 seconds');
        
        await botController.initialize();
        
        console.log('✅ Bot initialized successfully!');
        console.log('✅ Browser is now running and ready for commands');
        console.log('═══════════════════════════════════════\n');
      } finally {
        botInitializationLock = false;
        botInitPromise = null;
      }
    })();
    
    await botInitPromise;
    
    res.json({
      success: true,
      message: 'Bot initialized successfully - browser launched',
      status: 'ready',
      botControllerExists: !!botController,
      botIsInitialized: botController.isInitialized
    });
  } catch (error) {
    console.error('\n❌ ════════════════════════════════════');
    console.error('❌ ERROR in /api/bot/init:');
    console.error('Message:', error.message);
    console.error('❌ ════════════════════════════════════\n');
    
    botInitializationLock = false;
    botInitPromise = null;
    botController = null;
    
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Execute trade
 */
app.post('/api/bot/execute-trade', async (req, res) => {
  try {
    const { direction, symbol, tradeSize, expirySeconds, accountType = 'demo' } = req.body;
    
    console.log(`📊 [EXECUTE-TRADE] Account: ${accountType}, Symbol: ${symbol}, Direction: ${direction}`);
    
    if (!botController) {
      return res.status(400).json({
        success: false,
        error: 'Bot not initialized. Call /api/bot/init first'
      });
    }

    // Store account type for this trade
    botController.currentAccountType = accountType;

    // 🔥 PREVENT RACE CONDITION: Use TradeQueue to serialize execution per symbol
    const result = await tradeQueue.executeSequentially(symbol, async () => {
      return await botController.executeTrade(
        direction,
        symbol,
        tradeSize,
        expirySeconds
      );
    });

    res.json({
      success: true,
      result
    });
  } catch (error) {
    console.error('Trade execution error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get account balance
 */
app.get('/api/bot/balance', async (req, res) => {
  try {
    console.log('\n═══════════════════════════════════════');
    console.log('📡 BACKEND: /api/bot/balance REQUEST');
    console.log('Query params:', req.query);
    
    if (!botController) {
      console.warn('❌ Bot not initialized');
      return res.status(400).json({
        success: false,
        error: 'Bot not initialized'
      });
    }

    // Get account type from query parameter, default to 'demo'
    const accountType = req.query.accountType || 'demo';
    console.log(`📋 Account type requested: ${accountType}`);
    
    botController.currentAccountType = accountType;
    console.log(`✅ Set botController.currentAccountType = ${accountType}`);

    const balance = await botController.getAccountBalance();
    console.log(`💰 Balance retrieved: ${balance} (type: ${typeof balance})`);
    
    const response = {
      success: true,
      balance,
      accountType
    };
    console.log(`📤 Sending response:`, response);
    console.log('═══════════════════════════════════════\n');
    
    res.json(response);
  } catch (error) {
    console.error('Balance error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Process a trading signal (from TrustedSignalPanel via IQCentTradingPanel)
 */
app.post('/api/bot/signal', async (req, res) => {
  try {
    const { symbol, direction, confidence, durationSeconds, expiresAt, accountType = 'demo', tradeVariant = 'OTC' } = req.body;
    
    console.log('\n════════════════════════════════════════════════════════════');
    console.log('📡 [BACKEND] /api/bot/signal ENDPOINT RECEIVED REQUEST');
    console.log('[BACKEND]    Timestamp:', new Date().toISOString());
    console.log('[BACKEND]    Signal Details:');
    console.log('[BACKEND]      - Symbol:', symbol);
    console.log('[BACKEND]      - Direction:', direction);
    console.log('[BACKEND]      - Confidence:', (confidence * 100).toFixed(1) + '%');
    console.log('[BACKEND]      - Duration:', durationSeconds + 's');
    console.log('[BACKEND]      - Account:', accountType);
    console.log('[BACKEND]      - Trade Variant:', tradeVariant);
    console.log('[BACKEND]      - Expires At:', new Date(expiresAt).toLocaleTimeString());
    
    // Validate bot controller
    console.log('[BACKEND]    Checking bot controller status...');
    if (!botController) {
      console.error('[BACKEND] ❌ BOT CONTROLLER NOT INITIALIZED!');
      console.error('[BACKEND]    Solution: Call /api/bot/init first');
      return res.status(400).json({
        success: false,
        error: 'Bot not initialized. Call /api/bot/init first'
      });
    }
    console.log('[BACKEND]    ✅ Bot controller exists');

    // CRITICAL: Check if bot actually works (not just if it exists)
    console.log('[BACKEND]    Performing health check...');
    const botIsHealthy = await botController.performHealthCheck();
    
    if (!botIsHealthy) {
      console.warn('[BACKEND] ⚠️  Bot controller exists but is NOT HEALTHY (crashed?)');
      console.warn('[BACKEND]    Attempting automatic recovery...');
      
      const recovered = await botController.attemptRecovery();
      if (!recovered) {
        console.error('[BACKEND] ❌ RECOVERY FAILED! Bot is dead.');
        console.error('[BACKEND]    Clearing botController and requiring reinit...');
        botController = null;
        
        return res.status(503).json({
          success: false,
          error: 'Bot crashed and recovery failed. Reinitialize with /api/bot/init'
        });
      }
      console.log('[BACKEND] ✅ Bot recovered! Proceeding with signal...');
    } else {
      console.log('[BACKEND]    ✅ Bot is healthy and ready for signals');
    }

    // Check if signal has expired
    console.log('[BACKEND]    Checking signal expiration...');
    const now = new Date();
    const expiryTime = new Date(expiresAt);
    if (expiryTime < now) {
      console.warn('[BACKEND] ⏰ SIGNAL EXPIRED!');
      console.warn('[BACKEND]    Expiry time:', expiryTime.toLocaleTimeString());
      console.warn('[BACKEND]    Current time:', now.toLocaleTimeString());
      return res.status(400).json({
        success: false,
        error: 'Signal expired'
      });
    }
    console.log('[BACKEND]    ✅ Signal not expired (expires in', Math.round((expiryTime - now) / 1000), 'seconds)');

    // Normalize direction for Puppeteer bot
    console.log('[BACKEND]    Normalizing direction...');
    const normalizedDirection = direction?.toLowerCase() === 'sell' ? 'sell' : 'buy';
    console.log('[BACKEND]      Original:', direction, '-> Normalized:', normalizedDirection);
    
    // CRITICAL: Re-check botController after health check/recovery
    // (Recovery might have failed, or botController might have been reset by another request)
    if (!botController) {
      console.error('[BACKEND] ❌ BOT CONTROLLER LOST AFTER RECOVERY CHECK!');
      return res.status(500).json({
        success: false,
        error: 'Bot controller was lost. Recovery or initialization may have failed.'
      });
    }
    
    // ⚡ OTC-ONLY TRADING - All pool logic removed for simplicity
    let finalTradeVariant = 'OTC'; // Always OTC - no pool variants
    botController.currentTradeType = 'OTC';
    
    // Store account type and trade variant for this trade
    botController.currentAccountType = accountType;
    const requestedVariant = finalTradeVariant.toUpperCase();
    botController.requestedTradeType = requestedVariant;
    botController.currentTradeType = requestedVariant;
    
    console.log('[BACKEND]    Setting trade variant:', botController.currentTradeType);
    
    // 🔥 PREVENT RACE CONDITION: Use TradeQueue to serialize execution per symbol
    // This ensures that opposite signals (BUY/SELL) for the same symbol cannot execute simultaneously
    let tradeExecuted = false;
    let tradeError = null;
    let tradeResult = null;
    
    try {
      tradeResult = await tradeQueue.executeSequentially(symbol, async () => {
        // Execute the trade
        console.log('[BACKEND] 🚀 CALLING botController.executeTrade()...');
        console.log('[BACKEND]    Parameters:');
        console.log('[BACKEND]      - direction:', normalizedDirection);
        console.log('[BACKEND]      - symbol:', symbol);
        console.log('[BACKEND]      - tradeSize: 3%');
        console.log('[BACKEND]      - durationSeconds:', durationSeconds || 300);
        console.log('[BACKEND]      - accountType:', accountType);
        console.log('[BACKEND]      - tradeVariant:', botController.currentTradeType);
        
        try {
          const result = await botController.executeTrade(
            normalizedDirection,
            symbol,
            3, // tradeSize (3% default)
            durationSeconds || 300
          );

          console.log('[BACKEND] ✅ TRADE EXECUTION COMPLETED SUCCESSFULLY!');
          console.log('[BACKEND]    Result:', JSON.stringify(result, null, 2));
          console.log('════════════════════════════════════════════════════════════\n');
          tradeExecuted = true;
          return result;
        } catch (executionError) {
          console.error('[BACKEND] ❌ TRADE EXECUTION ERROR IN QUEUE:');
          console.error('[BACKEND]    Error:', executionError.message);
          console.error('[BACKEND]    Stack:', executionError.stack);
          tradeError = executionError;
          throw executionError; // Re-throw to propagate
        }
      });
    } catch (queueError) {
      console.error('[BACKEND] ❌ QUEUE EXECUTION ERROR:');
      console.error('[BACKEND]    Error:', queueError.message);
      tradeError = queueError;
      // Continue to send response with error info
    }

    // Send response based on actual execution result
    if (tradeExecuted && tradeResult) {
      res.json({
        success: true,
        result: tradeResult,
        message: 'Signal processed and trade executed'
      });
    } else {
      // If trade failed, return error status
      console.error('[BACKEND] ⚠️  SIGNAL PROCESSING INCOMPLETE - Trade did not execute');
      res.status(500).json({
        success: false,
        error: tradeError ? tradeError.message : 'Trade execution failed',
        message: 'Signal received but trade execution failed'
      });
    }
  } catch (error) {
    console.error('\n❌ ════════════════════════════════════════════════════════════');
    console.error('[BACKEND] ❌ SIGNAL PROCESSING FAILED!');
    console.error('[BACKEND]    Error:', error.message);
    console.error('[BACKEND]    Stack:', error.stack);
    console.error('════════════════════════════════════════════════════════════\n');
    
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get signal history for UI display
 * Returns all recorded high confidence signals with time, direction, and confidence
 */
app.get('/api/bot/signal-history', async (req, res) => {
  try {
    console.log('\n════════════════════════════════════════════════════════════');
    console.log('📡 [BACKEND] /api/bot/signal-history REQUEST');
    console.log('[BACKEND]    Timestamp:', new Date().toISOString());
    
    if (!botController) {
      console.warn('[BACKEND] ⚠️  Bot not initialized, returning empty history');
      return res.json({
        success: true,
        signals: [],
        message: 'Bot not yet initialized'
      });
    }

    const signalHistory = botController.getSignalHistory();
    console.log(`[BACKEND] ✅ Retrieved ${signalHistory.length} signals from history`);
    
    res.json({
      success: true,
      signals: signalHistory,
      count: signalHistory.length
    });
  } catch (error) {
    console.error('[BACKEND] ❌ Error fetching signal history:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * OPTION 3: Get trade result via polling
 * Frontend polls this endpoint to check if trade has closed and what the result was
 * GET /api/bot/trade-result/:tradeId
 */
app.get('/api/bot/trade-result/:tradeId', async (req, res) => {
  try {
    const { tradeId } = req.params;
    
    console.log(`\n📊 [TRADE-RESULT] Checking result for trade: ${tradeId}`);
    
    if (!botController) {
      return res.status(400).json({
        success: false,
        error: 'Bot not initialized'
      });
    }

    const result = await botController.checkTradeResult(tradeId);
    
    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('[TRADE-RESULT] Error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * DEBUG ENDPOINT: Get all active trades being monitored
 * Useful for testing and debugging the polling system
 */
app.get('/api/bot/active-trades', (req, res) => {
  try {
    if (!botController) {
      return res.json({ activeTrades: [] });
    }
    
    const trades = Array.from(botController.activeTrades.entries()).map(([id, data]) => ({
      tradeId: id,
      ...data,
      secondsUntilExpiry: Math.round((new Date(data.exitAt) - new Date()) / 1000)
    }));
    
    res.json({ 
      success: true,
      activeTrades: trades,
      count: trades.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Diagnostic endpoint: Analyze button layout on IQCent
 * Helps identify if direction indices are reversed or misidentified
 */
app.get('/api/bot/diagnose', async (req, res) => {
  try {
    console.log('\n════════════════════════════════════════════════════════════');
    console.log('📡 [BACKEND] /api/bot/diagnose REQUEST RECEIVED');
    console.log('════════════════════════════════════════════════════════════\n');
    
    if (!botController) {
      return res.status(400).json({
        success: false,
        error: 'Bot not initialized. Call /api/bot/init first'
      });
    }

    if (!botController.isBrowserReady()) {
      return res.status(400).json({
        success: false,
        error: 'Bot browser not ready. Ensure bot is initialized and healthy'
      });
    }

    console.log('[BACKEND] 🔬 Running button layout diagnostic...');
    const diagnosticResult = await botController.diagnoseButtonLayout();
    
    console.log('[BACKEND] ✅ Diagnostic complete');
    console.log('[BACKEND] Result:', diagnosticResult);
    console.log('════════════════════════════════════════════════════════════\n');
    
    res.json({
      success: true,
      diagnostic: diagnosticResult
    });
  } catch (error) {
    console.error('[BACKEND] ❌ Diagnostic error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 🔍 Verify trade selection: Currency AND Direction
 * Tests that currency and direction buttons are correctly selected
 * Query params: symbol (e.g., "BTC/USD"), direction (e.g., "buy" or "sell")
 */
app.get('/api/bot/verify-trade', async (req, res) => {
  try {
    const { symbol = 'BTC/USD', direction = 'buy' } = req.query;
    
    console.log('\n════════════════════════════════════════════════════════════');
    console.log('📡 [BACKEND] /api/bot/verify-trade REQUEST RECEIVED');
    console.log(`📊 Parameters: symbol=${symbol}, direction=${direction}`);
    console.log('════════════════════════════════════════════════════════════\n');
    
    if (!botController) {
      return res.status(400).json({
        success: false,
        error: 'Bot not initialized. Call /api/bot/init first'
      });
    }

    if (!botController.isBrowserReady()) {
      return res.status(400).json({
        success: false,
        error: 'Bot browser not ready. Ensure bot is initialized and healthy'
      });
    }

    console.log('[BACKEND] 🔍 Running trade verification...');
    const verificationResult = await botController.verifyTradeSelection(symbol, direction);
    
    console.log('[BACKEND] ✅ Verification complete');
    console.log('════════════════════════════════════════════════════════════\n');
    
    res.json({
      success: true,
      verification: verificationResult
    });
  } catch (error) {
    console.error('[BACKEND] ❌ Verification error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get available currencies/symbols
 */
app.get('/api/bot/currencies', async (req, res) => {
  try {
    if (!botController) {
      return res.status(400).json({
        success: false,
        error: 'Bot not initialized'
      });
    }

    const currencies = await botController.getAvailableCurrencies();
    
    res.json({
      success: true,
      currencies
    });
  } catch (error) {
    console.error('Currencies error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get bot status
 */
app.get('/api/bot/status', (req, res) => {
  res.json({
    success: true,
    status: botController ? 'ready' : 'not_initialized',
    initialized: !!botController
  });
});

/**
 * Close/cleanup bot
 */
app.post('/api/bot/close', async (req, res) => {
  try {
    if (botController) {
      await botController.close();
      botController = null;
    }
    
    res.json({
      success: true,
      message: 'Bot closed successfully'
    });
  } catch (error) {
    console.error('Close error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get bot status and diagnostics
 */
app.get('/api/bot/status', (req, res) => {
  if (!botController) {
    return res.json({
      success: false,
      message: 'Bot not initialized',
      status: null
    });
  }

  try {
    const status = botController.getBotStatus();
    res.json({
      success: true,
      status,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error getting bot status:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get error logs for debugging
 */
app.get('/api/bot/error-logs', (req, res) => {
  if (!botController) {
    return res.json({
      success: false,
      message: 'Bot not initialized',
      logs: []
    });
  }

  try {
    const logs = botController.getErrorLog();
    res.json({
      success: true,
      logs,
      count: logs.length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error getting error logs:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Check if bot is ready before executing critical operations
 */
app.get('/api/bot/ready', (req, res) => {
  if (!botController) {
    return res.json({
      ready: false,
      message: 'Bot not initialized'
    });
  }

  try {
    const isReady = botController.isBrowserReady();
    res.json({
      ready: isReady,
      status: botController.getBotStatus(),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.json({
      ready: false,
      error: error.message
    });
  }
});

/**
 * Health check
 */
app.get('/api/health', async (req, res) => {
  try {
    let botHealthy = false;
    let botStatus = 'not_initialized';
    let details = {};

    if (botController) {
      botStatus = 'checking_health';
      
      // Perform actual health check
      botHealthy = await botController.performHealthCheck();
      
      if (botHealthy) {
        botStatus = 'healthy';
      } else if (botController.connectionLost) {
        botStatus = 'crashed';
        details.error = 'Browser disconnected or crashed';
        details.connectionLost = true;
      } else if (!botController.isInitialized) {
        botStatus = 'not_ready';
        details.error = 'Bot not fully initialized';
        details.initialized = false;
      } else {
        botStatus = 'unknown_error';
        details.error = 'Bot health check failed for unknown reason';
      }
    }

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      botStatus,
      botHealthy,
      botExists: !!botController,
      details
    });
  } catch (error) {
    console.error('Health check error:', error);
    res.json({
      status: 'error',
      timestamp: new Date().toISOString(),
      botStatus: 'error',
      botHealthy: false,
      botExists: !!botController,
      error: error.message
    });
  }
});

/**
 * Queue Stats Endpoint for monitoring
 */
app.get('/api/queue/stats', (req, res) => {
  try {
    const stats = tradeQueue.getStats();
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      queue: stats
    });
  } catch (error) {
    console.error('Queue stats error:', error);
    res.json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

/**
 * Button Coordinate Configuration Endpoints
 * These endpoints manage button coordinates for precise clicking
 */

/**
 * GET /api/bot/coordinates
 * Retrieve saved button coordinates
 */
app.get('/api/bot/coordinates', (req, res) => {
  try {
    const coords = readCoordinates();
    res.json(coords);
  } catch (error) {
    console.error('Error reading coordinates:', error);
    res.status(500).json({
      error: 'Failed to read coordinates: ' + error.message
    });
  }
});

/**
 * POST /api/bot/coordinates
 * Save button coordinates
 * Body: { buy: { x: number, y: number }, sell: { x: number, y: number } }
 */
app.post('/api/bot/coordinates', (req, res) => {
  try {
    const { buy, sell } = req.body;

    if (!buy || !sell) {
      return res.status(400).json({
        error: 'Missing buy or sell coordinates'
      });
    }

    if (typeof buy.x !== 'number' || typeof buy.y !== 'number' ||
        typeof sell.x !== 'number' || typeof sell.y !== 'number') {
      return res.status(400).json({
        error: 'Coordinates must be numbers'
      });
    }

    const coords = {
      buy: {
        x: buy.x,
        y: buy.y,
        set: true
      },
      sell: {
        x: sell.x,
        y: sell.y,
        set: true
      },
      lastUpdated: new Date().toISOString()
    };

    if (writeCoordinates(coords)) {
      console.log('📍 Button coordinates updated:');
      console.log(`   BUY: (${buy.x}, ${buy.y})`);
      console.log(`   SELL: (${sell.x}, ${sell.y})`);
      res.json({
        success: true,
        message: 'Coordinates saved successfully',
        coords
      });
    } else {
      throw new Error('Failed to write coordinates');
    }
  } catch (error) {
    console.error('Error saving coordinates:', error);
    res.status(500).json({
      error: 'Failed to save coordinates: ' + error.message
    });
  }
});

/**
 * POST /api/bot/coordinates/reset
 * Reset all coordinates to defaults
 */
app.post('/api/bot/coordinates/reset', (req, res) => {
  try {
    const defaultCoords = {
      buy: { x: 0, y: 0, set: false },
      sell: { x: 0, y: 0, set: false },
      lastUpdated: null
    };

    if (writeCoordinates(defaultCoords)) {
      console.log('🔄 Button coordinates reset to defaults');
      res.json({
        success: true,
        message: 'Coordinates reset successfully',
        coords: defaultCoords
      });
    } else {
      throw new Error('Failed to reset coordinates');
    }
  } catch (error) {
    console.error('Error resetting coordinates:', error);
    res.status(500).json({
      error: 'Failed to reset coordinates: ' + error.message
    });
  }
});

// ============================================
// MARKET DATA PROXY (Fix CORS issues)
// ============================================
// 🚀 INFINITE MONITOR SUPPORT: Proxy API calls through backend to avoid CORS issues
// Frontend (browser) can't call external APIs due to CORS restrictions
// Backend (Node.js) can call any API - no CORS restrictions

// ============================================
// BINANCE PROXY ENDPOINTS
// ============================================

/**
 * Generic Binance API proxy
 * GET /api/binance/*
 * Forwards all Binance API calls through backend
 */
app.get('/api/binance/*', async (req, res) => {
  try {
    const path = req.params[0];
    const url = `https://api.binance.com/${path}`;
    
    console.log(`📊 [Binance Proxy] GET ${url}`);
    
    // Forward query parameters
    const response = await axios.get(url, {
      params: req.query,
      timeout: 10000
    });
    
    res.json(response.data);
  } catch (error) {
    console.error(`❌ [Binance Proxy] Error:`, error.message);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Generic Binance API proxy for POST requests
 * POST /api/binance/*
 */
app.post('/api/binance/*', async (req, res) => {
  try {
    const path = req.params[0];
    const url = `https://api.binance.com/${path}`;
    
    console.log(`📊 [Binance Proxy] POST ${url}`);
    
    const response = await axios.post(url, req.body, {
      params: req.query,
      timeout: 10000,
      headers: req.headers
    });
    
    res.json(response.data);
  } catch (error) {
    console.error(`❌ [Binance Proxy] Error:`, error.message);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});

// ============================================
// COINBASE PROXY ENDPOINTS
// ============================================

/**
 * Coinbase Advanced API proxy
 * GET/POST /api/coinbase-advanced/*
 */
app.get('/api/coinbase-advanced/*', async (req, res) => {
  try {
    const path = req.params[0];
    const url = `https://api.coinbase.com/${path}`;
    
    console.log(`💱 [Coinbase Advanced Proxy] GET ${url}`);
    
    const response = await axios.get(url, {
      params: req.query,
      timeout: 8000,
      headers: {
        'User-Agent': 'Crypto-Dashboard/1.0',
        'Accept': 'application/json'
      }
    });
    
    res.json(response.data);
  } catch (error) {
    console.error(`❌ [Coinbase Proxy] Error:`, error.message, error.response?.status);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});

app.post('/api/coinbase-advanced/*', async (req, res) => {
  try {
    const path = req.params[0];
    const url = `https://api.coinbase.com/${path}`;
    
    console.log(`💱 [Coinbase Advanced Proxy] POST ${url}`);
    
    const response = await axios.post(url, req.body, {
      params: req.query,
      timeout: 10000,
      headers: {
        ...req.headers,
        'Authorization': req.headers.authorization || req.headers['authorization']
      }
    });
    
    res.json(response.data);
  } catch (error) {
    console.error(`❌ [Coinbase Proxy] Error:`, error.message);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Coinbase Pro API proxy
 * GET/POST /api/coinbase-pro/*
 */
app.get('/api/coinbase-pro/*', async (req, res) => {
  try {
    const path = req.params[0];
    const url = `https://api.exchange.coinbase.com/${path}`;
    
    console.log(`💱 [Coinbase Pro Proxy] GET ${url}`);
    
    const response = await axios.get(url, {
      params: req.query,
      timeout: 10000,
      headers: req.headers
    });
    
    res.json(response.data);
  } catch (error) {
    console.error(`❌ [Coinbase Pro Proxy] Error:`, error.message);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});

app.post('/api/coinbase-pro/*', async (req, res) => {
  try {
    const path = req.params[0];
    const url = `https://api.exchange.coinbase.com/${path}`;
    
    console.log(`💱 [Coinbase Pro Proxy] POST ${url}`);
    
    const response = await axios.post(url, req.body, {
      params: req.query,
      timeout: 10000,
      headers: req.headers
    });
    
    res.json(response.data);
  } catch (error) {
    console.error(`❌ [Coinbase Pro Proxy] Error:`, error.message);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});

// ============================================
// COINGECKO PROXY ENDPOINTS
// ============================================

/**
 * CoinGecko API proxy
 * GET /api/coingecko/*
 */
app.get('/api/coingecko/*', async (req, res) => {
  try {
    const path = req.params[0];
    const url = `https://api.coingecko.com/${path}`;
    
    console.log(`💰 [CoinGecko Proxy] GET ${url}`);
    
    const response = await axios.get(url, {
      params: req.query,
      timeout: 10000
    });
    
    res.json(response.data);
  } catch (error) {
    console.error(`❌ [CoinGecko Proxy] Error:`, error.message);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});
/**
 * Fetch OHLC data from multiple exchanges via proxy
 * Avoids CORS errors when calling from browser
 * POST /api/market-data/ohlc
 * Body: { symbol: "XXBTZUSD", interval: 60, exchange: "kraken" }
 * Supported exchanges: kraken, binance, coinbase, okx
 */
app.post('/api/market-data/ohlc', async (req, res) => {
  try {
    const { symbol, interval = 60, exchange = 'kraken' } = req.body;
    
    if (!symbol) {
      return res.status(400).json({
        success: false,
        error: 'Symbol is required'
      });
    }

    console.log(`📊 [${exchange.toUpperCase()}] Fetching OHLC for ${symbol} (interval: ${interval}m)`);

    let transformedData = [];
    let apiResponse;

    switch (exchange.toLowerCase()) {
      case 'kraken':
        let krakenSuccess = false;
        let lastKrakenErr = null;
        
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            console.log(`📡 [Kraken] Fetching: ${symbol}${attempt > 0 ? ` (attempt ${attempt + 1})` : ''}`);
            
            apiResponse = await axios.get('https://api.kraken.com/0/public/OHLC', {
              params: {
                pair: symbol,
                interval: interval
              },
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json',
                'Accept-Encoding': 'gzip, deflate, br',
                'Accept-Language': 'en-US,en;q=0.9',
                'Cache-Control': 'no-cache',
                'Pragma': 'no-cache'
              },
              timeout: 10000
            });

            if (apiResponse.data.error && apiResponse.data.error.length > 0) {
              lastKrakenErr = apiResponse.data.error[0] || 'Kraken API error';
              console.error(`❌ Kraken API error for ${symbol}:`, lastKrakenErr);
              
              const isRetryable = lastKrakenErr.includes('EAPI') || lastKrakenErr.includes('rate');
              if (isRetryable && attempt < 2) {
                const delayMs = Math.pow(2, attempt) * 1000;
                console.warn(`⏳ [Kraken] Retrying in ${delayMs}ms...`);
                await new Promise(resolve => setTimeout(resolve, delayMs));
                continue;
              }
              break;
            }

            const krakenData = Object.values(apiResponse.data.result)[0];
            if (krakenData && Array.isArray(krakenData)) {
              transformedData = krakenData.slice(-100).map(candle => ({
                timestamp: candle[0] * 1000,
                open: parseFloat(candle[1]),
                high: parseFloat(candle[2]),
                low: parseFloat(candle[3]),
                close: parseFloat(candle[4]),
                volume: parseFloat(candle[6])
              }));
              krakenSuccess = true;
              break;
            } else {
              console.error(`❌ Kraken API error for ${symbol}: No data returned`);
              lastKrakenErr = 'No data returned from Kraken API';
              break;
            }
          } catch (krakenErr) {
            lastKrakenErr = krakenErr.message;
            const status = krakenErr.response?.status;
            const isRetryable = attempt < 2 && (status === 408 || status === 429 || (status && status >= 500));
            
            if (isRetryable) {
              const delayMs = Math.pow(2, attempt) * 1000;
              console.warn(`⏳ [Kraken] Error (${status}), retrying in ${delayMs}ms...`);
              await new Promise(resolve => setTimeout(resolve, delayMs));
            } else {
              console.error(`❌ Kraken API error for ${symbol} (${status}):`, krakenErr.message);
              break;
            }
          }
        }
        
        if (!krakenSuccess) {
          return res.status(400).json({
            success: false,
            error: `Kraken API error: ${lastKrakenErr || 'Unknown error'}`
          });
        }
        break;

      case 'binance':
        // Symbol format: BTCUSDT, ETHUSDT, etc.
        let binanceSuccess = false;
        let lastBinanceErr = null;
        
        // Retry logic with exponential backoff for rate limiting
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            // 🌐 Try Binance.US API (different geographic restrictions)
            console.log(`📡 [Binance.US] Fetching: ${symbol}${attempt > 0 ? ` (attempt ${attempt + 1})` : ''}`);
            
            apiResponse = await axios.get('https://api.binance.us/api/v3/klines', {
              params: {
                symbol: symbol,
                interval: `${interval}m`,
                limit: 100
              },
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json',
                'Accept-Encoding': 'gzip, deflate, br',
                'Accept-Language': 'en-US,en;q=0.9',
                'Cache-Control': 'no-cache',
                'Pragma': 'no-cache'
              },
              timeout: 10000
            });
            
            let data = apiResponse.data;

            if (Array.isArray(data)) {
              transformedData = data.map(candle => ({
                timestamp: candle[0],
                open: parseFloat(candle[1]),
                high: parseFloat(candle[2]),
                low: parseFloat(candle[3]),
                close: parseFloat(candle[4]),
                volume: parseFloat(candle[7])
              }));
              binanceSuccess = true;
              break; // Success, exit retry loop
            } else {
              console.error(`❌ Binance API error for ${symbol}: Invalid response format`, data);
              lastBinanceErr = 'Invalid response from Binance API: ' + JSON.stringify(data).substring(0, 100);
            }
          } catch (binanceErr) {
            lastBinanceErr = binanceErr.message;
            const status = binanceErr.response?.status;
            // Check if it's a rate limit or temporary error (400, 408, 429, 5xx)
            // 400 can be returned by Binance for rate limiting in some cases
            const isRetryable = attempt < 2 && (status === 400 || status === 408 || status === 429 || (status && status >= 500));
            
            if (isRetryable) {
              const delayMs = Math.pow(2, attempt) * 1000;
              console.warn(`⏳ [Binance.US] Rate limited or temporarily unavailable (${status}), retrying in ${delayMs}ms...`);
              await new Promise(resolve => setTimeout(resolve, delayMs));
            } else {
              console.error(`❌ Binance API error for ${symbol} (${status}):`, binanceErr.message);
              break; // Don't retry on other errors
            }
          }
        }
        
        if (!binanceSuccess) {
          return res.status(400).json({
            success: false,
            error: `Binance API error: ${lastBinanceErr || 'Unknown error'}`
          });
        }
        break;

      case 'coinbase':
        // Symbol format: BTC-USD, ETH-USD, etc.
        let coinbaseSuccess = false;
        let lastCoinbaseErr = null;
        
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            console.log(`📡 [Coinbase] Fetching: ${symbol}${attempt > 0 ? ` (attempt ${attempt + 1})` : ''}`);
            
            apiResponse = await axios.get(`https://api.exchange.coinbase.com/products/${symbol}/candles`, {
              params: {
                granularity: interval * 60  // Coinbase uses seconds
              },
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json',
                'Accept-Encoding': 'gzip, deflate, br',
                'Accept-Language': 'en-US,en;q=0.9',
                'Cache-Control': 'no-cache',
                'Origin': 'https://exchange.coinbase.com',
                'Referer': 'https://exchange.coinbase.com/',
                'Sec-Fetch-Dest': 'empty',
                'Sec-Fetch-Mode': 'cors',
                'Sec-Fetch-Site': 'same-site',
                'Pragma': 'no-cache'
              },
              timeout: 10000
            });

            if (Array.isArray(apiResponse.data)) {
              if (apiResponse.data.length === 0) {
                console.warn(`⚠️  [Coinbase] No data for ${symbol}, trying alternative endpoint...`);
                lastCoinbaseErr = 'No candles data returned';
                if (attempt < 2) {
                  await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
                  continue;
                }
                break;
              }
              
              transformedData = apiResponse.data.reverse().map(candle => ({
                timestamp: candle[0] * 1000,
                open: parseFloat(candle[3]),
                high: parseFloat(candle[2]),
                low: parseFloat(candle[1]),
                close: parseFloat(candle[4]),
                volume: parseFloat(candle[5])
              }));
              coinbaseSuccess = true;
              break;
            } else {
              console.error(`❌ Coinbase API error for ${symbol}: Invalid response format`);
              lastCoinbaseErr = 'Invalid response format from Coinbase';
              break;
            }
          } catch (cbErr) {
            lastCoinbaseErr = cbErr.message;
            const status = cbErr.response?.status;
            
            if (cbErr.response?.status === 404) {
              console.error(`❌ Coinbase API error for ${symbol}: Product not found (404)`);
              lastCoinbaseErr = `Product ${symbol} not found on Coinbase`;
              break;
            }
            
            const isRetryable = attempt < 2 && (status === 408 || status === 429 || (status && status >= 500));
            
            if (isRetryable) {
              const delayMs = Math.pow(2, attempt) * 1000;
              console.warn(`⏳ [Coinbase] Error (${status}), retrying in ${delayMs}ms...`);
              await new Promise(resolve => setTimeout(resolve, delayMs));
            } else {
              console.error(`❌ Coinbase API error for ${symbol} (${status}):`, cbErr.message);
              break;
            }
          }
        }
        
        if (!coinbaseSuccess) {
          return res.status(400).json({
            success: false,
            error: `Coinbase API error: ${lastCoinbaseErr || 'Unknown error'}`
          });
        }
        break;

      case 'okx':
        // Symbol format: BTC-USDT, ETH-USDT, etc.
        try {
          apiResponse = await axios.get('https://www.okx.com/api/v5/market/candles', {
            params: {
              instId: symbol,
              bar: `${interval}m`,
              limit: 100
            },
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              'Accept': 'application/json',
              'Accept-Encoding': 'gzip, deflate, br',
              'Accept-Language': 'en-US,en;q=0.9',
              'Cache-Control': 'no-cache',
              'Origin': 'https://www.okx.com',
              'Referer': 'https://www.okx.com/',
              'Sec-Fetch-Dest': 'empty',
              'Sec-Fetch-Mode': 'cors',
              'Sec-Fetch-Site': 'same-site',
              'Pragma': 'no-cache'
            },
            timeout: 10000
          });

          if (apiResponse.data.code === '0' && apiResponse.data.data && Array.isArray(apiResponse.data.data)) {
            transformedData = apiResponse.data.data.reverse().map(candle => ({
              timestamp: parseInt(candle[0]),
              open: parseFloat(candle[1]),
              high: parseFloat(candle[2]),
              low: parseFloat(candle[3]),
              close: parseFloat(candle[4]),
              volume: parseFloat(candle[5])
            }));
          } else {
            console.error(`❌ OKX API error for ${symbol}: ${apiResponse.data.msg || 'Invalid response format'}`);
            return res.status(400).json({
              success: false,
              error: apiResponse.data.msg || 'Invalid response from OKX API'
            });
          }
        } catch (okxErr) {
          console.error(`❌ OKX API error for ${symbol}:`, okxErr.message);
          return res.status(400).json({
            success: false,
            error: `OKX API error: ${okxErr.message}`
          });
        }
        break;

      default:
        return res.status(400).json({
          success: false,
          error: `Unsupported exchange: ${exchange}. Supported: kraken, binance, coinbase, okx`
        });
    }

    if (transformedData.length === 0) {
      console.warn(`⚠️ No OHLC data for ${symbol} on ${exchange}`);
      return res.json({
        success: true,
        data: []
      });
    }

    console.log(`✅ [${exchange.toUpperCase()}] Successfully fetched ${transformedData.length} candles for ${symbol}`);
    
    res.json({
      success: true,
      data: transformedData,
      symbol,
      exchange,
      interval,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ [Proxy] Market data error:', error.message);
    
    // Differentiate between timeout and other errors
    const statusCode = error.code === 'ECONNABORTED' ? 504 : 500;
    const message = error.code === 'ECONNABORTED' 
      ? 'API request timed out - try again' 
      : error.message;
    
    res.status(statusCode).json({
      success: false,
      error: message,
      type: error.code || 'UNKNOWN'
    });
  }
});

/**
 * Fetch ticker data (current price) from Kraken
 * POST /api/market-data/ticker
 * Body: { symbol: "XXBTZUSD" }
 */
app.post('/api/market-data/ticker', async (req, res) => {
  try {
    const { symbol } = req.body;
    
    if (!symbol) {
      return res.status(400).json({
        success: false,
        error: 'Symbol is required'
      });
    }

    console.log(`💰 [Proxy] Fetching ticker for ${symbol}`);

    const response = await axios.get('https://api.kraken.com/0/public/Ticker', {
      params: {
        pair: symbol
      },
      timeout: 10000
    });

    if (response.data.error && response.data.error.length > 0) {
      return res.status(400).json({
        success: false,
        error: response.data.error[0]
      });
    }

    const tickerData = Object.values(response.data.result)[0];
    if (!tickerData) {
      return res.json({
        success: true,
        data: null
      });
    }

    console.log(`✅ [Proxy] Got ticker for ${symbol}`);

    res.json({
      success: true,
      data: {
        symbol,
        bid: parseFloat(tickerData.b[0]),
        ask: parseFloat(tickerData.a[0]),
        last: parseFloat(tickerData.c[0]),
        volume24h: parseFloat(tickerData.v[1])
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ [Proxy] Ticker error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * CoinGecko API Proxy
 * GET /api/coingecko/*
 * Forwards requests to CoinGecko API without CORS restrictions
 */
app.get('/api/coingecko/*', async (req, res) => {
  try {
    const endpoint = req.path.replace('/api/coingecko', '');
    const fullUrl = `https://api.coingecko.com${endpoint}`;
    const queryString = new URLSearchParams(req.query).toString();
    const url = queryString ? `${fullUrl}?${queryString}` : fullUrl;
    
    console.log(`📊 [CoinGecko Proxy] GET ${url}`);
    
    const response = await axios.get(url, {
      timeout: 10000,
      headers: {
        'User-Agent': 'Crypto-Dashboard'
      }
    });
    
    res.json(response.data);
  } catch (error) {
    console.error('❌ [CoinGecko Proxy] Error:', error.message);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Kraken API Proxy (GET)
 * GET /api/kraken/*
 * Forwards requests to Kraken API without CORS restrictions
 */
app.get('/api/kraken/*', async (req, res) => {
  try {
    const endpoint = req.path.replace('/api/kraken', '');
    const fullUrl = `https://api.kraken.com${endpoint}`;
    const queryString = new URLSearchParams(req.query).toString();
    const url = queryString ? `${fullUrl}?${queryString}` : fullUrl;
    
    console.log(`📊 [Kraken Proxy] GET ${url}`);
    
    const response = await axios.get(url, {
      timeout: 10000
    });
    
    res.json(response.data);
  } catch (error) {
    console.error('❌ [Kraken Proxy] Error:', error.message);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * OKX API Proxy (GET)
 * GET /api/okx/*
 * Forwards requests to OKX API without CORS restrictions
 */
app.get('/api/okx/*', async (req, res) => {
  try {
    const endpoint = req.path.replace('/api/okx', '');
    const fullUrl = `https://www.okx.com/api${endpoint}`;
    const queryString = new URLSearchParams(req.query).toString();
    const url = queryString ? `${fullUrl}?${queryString}` : fullUrl;
    
    console.log(`📊 [OKX Proxy] GET ${url}`);
    
    const response = await axios.get(url, {
      timeout: 10000,
      headers: {
        'User-Agent': 'Crypto-Dashboard'
      }
    });
    
    res.json(response.data);
  } catch (error) {
    console.error('❌ [OKX Proxy] Error:', error.message);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Unified Forex API (Twelvedata + Finnhub)
 * GET /api/forex/:pair
 * Tries Twelvedata first, falls back to Finnhub
 * Example: GET /api/forex/EURUSD?interval=5min&limit=100
 */
app.get('/api/forex/:pair', async (req, res) => {
  try {
    const { pair } = req.params;
    const { interval = '5min', limit = 100 } = req.query;
    
    if (!pair || !/^[A-Z]{6}$/.test(pair)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid pair format. Expected: EURUSD, GBPUSD, etc.'
      });
    }

    console.log(`💱 [Unified Forex] GET ${pair} interval=${interval} limit=${limit}`);

    let data = null;
    let source = null;

    const cachedData = getForexCached(pair, interval, parseInt(limit));
    if (cachedData) {
      data = cachedData;
      source = 'Cache';
      console.log(`✅ [Unified Forex] Using cached data (TTL: ${FOREX_CACHE_TTL_MS}ms)`);
    } else {
      data = await twelvedataService.getHistoricalData(pair, interval, parseInt(limit));
      if (data && data.length > 0) {
        source = 'Twelvedata';
        setForexCached(pair, interval, parseInt(limit), data);
        console.log(`✅ [Unified Forex] Using data from ${source}`);
      } else {
        console.log(`⚠️  [Unified Forex] Twelvedata returned no data, trying Finnhub...`);
        data = await finnhubService.getHistoricalData(pair, interval, parseInt(limit));
        if (data && data.length > 0) {
          source = 'Finnhub';
          setForexCached(pair, interval, parseInt(limit), data);
          console.log(`✅ [Unified Forex] Using data from ${source}`);
        }
      }
    }

    if (!data || data.length === 0) {
      console.warn(`⚠️  [Unified Forex] No data available for ${pair}`);
      return res.status(503).json({
        success: false,
        error: 'Unable to fetch data from market data providers',
        pair,
        interval
      });
    }

    res.json({
      success: true,
      pair,
      interval,
      source,
      data,
      stats: {
        twelvedata: twelvedataService.getStats(),
        finnhub: finnhubService.getStats()
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ [Unified Forex] Error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Forex Quote Endpoint (Bid-Ask Spread)
 * GET /api/forex/quote/:pair
 * Returns real-time bid, ask, spread, and last price
 * Used for accurate trade entry prices and slippage calculation
 */
app.get('/api/forex/quote/:pair', async (req, res) => {
  try {
    const { pair } = req.params;

    if (!pair || !/^[A-Z]{6}$/.test(pair)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid pair format. Expected: EURUSD, GBPUSD, etc.'
      });
    }

    console.log(`💱 [Forex Quote] GET ${pair}`);

    let quote = null;
    let source = 'Unknown';

    const cacheKey = `forex_quote_${pair}`;
    const cachedQuote = forexDataCache.get(cacheKey);
    if (cachedQuote && Date.now() - cachedQuote.timestamp < 3000) {
      quote = cachedQuote.data;
      source = 'Cache';
      console.log(`✅ [Forex Quote] Using cached quote (3s TTL)`);
    } else {
      quote = await twelvedataService.getQuote(pair);
      if (quote) {
        source = 'Twelvedata';
        forexDataCache.set(cacheKey, { data: quote, timestamp: Date.now() });
        console.log(`✅ [Forex Quote] Using data from ${source}`);
      }
    }

    if (!quote) {
      console.warn(`⚠️  [Forex Quote] No quote available for ${pair}`);
      return res.status(503).json({
        success: false,
        error: 'Unable to fetch quote from market data providers',
        pair
      });
    }

    res.json({
      success: true,
      pair,
      source,
      quote,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ [Forex Quote] Error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Unified Stats Endpoint
 * GET /api/forex/stats
 * Returns API usage statistics for both Twelvedata and Finnhub
 */
app.get('/api/forex/stats', async (req, res) => {
  try {
    const stats = {
      twelvedata: twelvedataService.getStats(),
      finnhub: finnhubService.getStats(),
      summary: {
        twelvedata: {
          provider: 'Twelvedata',
          keys: twelvedataService.getStats().totalKeys,
          limit: '800 calls/day per key',
          totalCapacity: twelvedataService.getStats().totalKeys * 800
        },
        finnhub: {
          provider: 'Finnhub',
          keys: finnhubService.getStats().totalKeys,
          limit: '60 calls/minute per key',
          totalCapacity: `${finnhubService.getStats().totalKeys * 60}/min`
        }
      }
    };
    
    res.json({
      success: true,
      stats,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ [Unified Stats] Error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Health Check Endpoint
 * GET /api/health
 * Returns backend server and bot status
 */
app.get('/api/health', async (req, res) => {
  try {
    const uptime = process.uptime();
    const memory = process.memoryUsage();

    const health = {
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
      server: {
        uptime: Math.floor(uptime),
        memory: {
          heapUsedMB: Math.round(memory.heapUsed / 1024 / 1024),
          heapTotalMB: Math.round(memory.heapTotal / 1024 / 1024)
        }
      },
      bot: {
        initialized: !!botController,
        state: botController ? (botController.isCrashed ? 'crashed' : 'ready') : 'not_initialized',
        ready: botController?.isReady || false
      }
    };

    // If bot is crashed, mark health as degraded
    if (botController?.isCrashed) {
      health.status = 'degraded';
    }

    res.json(health);
  } catch (error) {
    console.error('[Health Check] Error:', error.message);
    res.status(500).json({
      success: false,
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

/**
 * Bot Status Endpoint
 * GET /api/bot/status
 * Returns current bot state and readiness
 */
app.get('/api/bot/status', async (req, res) => {
  try {
    if (!botController) {
      return res.status(503).json({
        success: false,
        status: 'bot_not_initialized',
        state: 'not_initialized',
        message: 'Bot not initialized. Call /api/bot/init first'
      });
    }

    const status = {
      success: true,
      state: botController.isCrashed ? 'crashed' : botController.isReady ? 'ready' : 'initializing',
      ready: botController.isReady,
      crashed: botController.isCrashed,
      timestamp: new Date().toISOString()
    };

    // If bot is crashed, return 503
    if (botController.isCrashed) {
      return res.status(503).json(status);
    }

    res.json(status);
  } catch (error) {
    console.error('[Bot Status] Error:', error.message);
    res.status(500).json({
      success: false,
      status: 'error',
      error: error.message
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    error: err.message
  });
});

// ============================================
// WEBSOCKET SERVER FOR REAL-TIME STREAMING
// ============================================

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const wsClients = new Set();
const symbolSubscriptions = new Map(); // symbol -> Set of client IDs
let priceStreamInterval = null;

wss.on('connection', (ws, req) => {
  const clientId = `client-${Date.now()}-${Math.random()}`;
  wsClients.add(ws);
  
  console.log(`[WebSocket] Client connected: ${clientId} (${wsClients.size} connected)`);
  
  ws.clientId = clientId;
  ws.subscriptions = new Set();

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      handleWebSocketMessage(ws, message);
    } catch (err) {
      console.error('[WebSocket] Failed to parse message:', err);
      ws.send(JSON.stringify({
        type: 'error',
        error: 'Invalid message format'
      }));
    }
  });

  ws.on('close', () => {
    console.log(`[WebSocket] Client disconnected: ${clientId} (${wsClients.size - 1} remaining)`);
    
    ws.subscriptions.forEach(symbol => {
      const subscribers = symbolSubscriptions.get(symbol) || new Set();
      subscribers.delete(ws);
      if (subscribers.size === 0) {
        symbolSubscriptions.delete(symbol);
      }
    });
    
    wsClients.delete(ws);
  });

  ws.on('error', (err) => {
    console.error(`[WebSocket] Client error (${clientId}):`, err.message);
  });

  ws.send(JSON.stringify({
    type: 'connection',
    status: 'connected',
    clientId: clientId
  }));
});

function handleWebSocketMessage(ws, message) {
  switch (message.type) {
    case 'subscribe':
      handleSubscribe(ws, message);
      break;
    case 'unsubscribe':
      handleUnsubscribe(ws, message);
      break;
    case 'ping':
      ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
      break;
    case 'heartbeat-ack':
      break;
    default:
      console.warn('[WebSocket] Unknown message type:', message.type);
  }
}

function handleSubscribe(ws, message) {
  const { channel, symbol } = message;
  
  if (!symbol) {
    ws.send(JSON.stringify({
      type: 'error',
      error: 'Symbol required for subscription'
    }));
    return;
  }

  if (channel === 'prices') {
    ws.subscriptions.add(symbol);
    
    if (!symbolSubscriptions.has(symbol)) {
      symbolSubscriptions.set(symbol, new Set());
    }
    symbolSubscriptions.get(symbol).add(ws);
    
    console.log(`[WebSocket] Client subscribed to ${symbol} (${symbolSubscriptions.get(symbol).size} subscribers)`);
    
    ws.send(JSON.stringify({
      type: 'subscription',
      channel: 'prices',
      symbol: symbol,
      status: 'subscribed'
    }));

    startPriceStream();
  }
}

function handleUnsubscribe(ws, message) {
  const { channel, symbol } = message;
  
  if (channel === 'prices' && symbol) {
    ws.subscriptions.delete(symbol);
    
    const subscribers = symbolSubscriptions.get(symbol);
    if (subscribers) {
      subscribers.delete(ws);
      if (subscribers.size === 0) {
        symbolSubscriptions.delete(symbol);
      }
    }
    
    console.log(`[WebSocket] Client unsubscribed from ${symbol}`);
  }
}

function startPriceStream() {
  if (priceStreamInterval) return;
  
  console.log('[WebSocket] Starting price stream...');
  
  priceStreamInterval = setInterval(() => {
    if (wsClients.size === 0 || symbolSubscriptions.size === 0) {
      stopPriceStream();
      return;
    }

    symbolSubscriptions.forEach((subscribers, symbol) => {
      const priceUpdate = generatePriceUpdate(symbol);
      
      subscribers.forEach(ws => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(priceUpdate));
        }
      });
    });
  }, 2000);
}

function stopPriceStream() {
  if (priceStreamInterval) {
    clearInterval(priceStreamInterval);
    priceStreamInterval = null;
    console.log('[WebSocket] Price stream stopped');
  }
}

function generatePriceUpdate(symbol) {
  const basePrice = Math.random() * 50000 + 10000;
  const variation = (Math.random() - 0.5) * 100;
  
  return {
    type: 'price',
    symbol: symbol,
    price: basePrice + variation,
    bid: basePrice + variation - 5,
    ask: basePrice + variation + 5,
    volume: Math.floor(Math.random() * 1000000),
    timestamp: Date.now()
  };
}

function broadcastSignal(signal) {
  const message = JSON.stringify({
    type: 'signal',
    ...signal
  });
  
  wsClients.forEach(ws => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  });
}

// Export for use in other modules
export { broadcastSignal };

// Start server
server.listen(PORT, async () => {
  console.log(`🤖 Puppeteer Bot Server running on port ${PORT}`);
  console.log(`📡 API endpoints ready for browser automation`);
  console.log(`🌐 CORS enabled - React dashboard can connect`);
  console.log(`🔌 WebSocket server ready for real-time streaming (ws://localhost:${PORT})`);
  console.log('\n✅ Bot will be initialized when frontend loads');
  console.log('   Waiting for /api/bot/init call from React dashboard...\n');
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  
  stopPriceStream();
  
  wss.clients.forEach((client) => {
    client.close();
  });
  
  if (botController) {
    await botController.close();
  }
  
  process.exit(0);
});