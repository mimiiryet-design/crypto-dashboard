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
import { HttpProxyAgent } from 'http-proxy-agent';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { SocksProxyAgent } from 'socks-proxy-agent';
import { PuppeteerBotController } from './PuppeteerBotController.js';
import { TwelvedataService } from './TwelvedataService.js';
import { FinnhubService } from './FinnhubService.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// ============================================
// PROXY SUPPORT FOR BINANCE CONNECTIONS
// ============================================
let httpAgent = null;
let httpsAgent = null;
let wsProxyAgent = null;

function initializeProxyAgents() {
  const proxyUrl = process.env.PROXY_URL;
  
  if (proxyUrl) {
    console.log(`🔌 [Proxy] Using proxy: ${proxyUrl.replace(/\/\/.+@/, '//***:***@')}`);
    
    const agentOptions = {
      rejectUnauthorized: false,
      keepAlive: true,
      keepAliveMsecs: 30000,
      maxSockets: 50,
      maxFreeSockets: 10,
      timeout: 60000,
      freeSocketTimeout: 30000
    };
    
    const wsProxyOptions = {
      rejectUnauthorized: false,
      keepAlive: true,
      keepAliveMsecs: 30000,
      maxSockets: 100,
      maxFreeSockets: 20,
      timeout: 120000,
      freeSocketTimeout: 60000
    };
    
    if (proxyUrl.startsWith('socks5://') || proxyUrl.startsWith('socks4://')) {
      const socksOptions = {
        rejectUnauthorized: false,
        keepAlive: true,
        keepAliveMsecs: 30000,
        maxSockets: 100,
        maxFreeSockets: 20,
        timeout: 120000,
        freeSocketTimeout: 60000
      };
      const agent = new SocksProxyAgent(proxyUrl, socksOptions);
      httpAgent = agent;
      httpsAgent = agent;
      wsProxyAgent = agent;
      console.log(`🔌 [Proxy] SOCKS5 proxy configured (native WebSocket support)`);
    } else if (proxyUrl.startsWith('https://')) {
      httpAgent = new HttpProxyAgent(proxyUrl);
      httpsAgent = new HttpsProxyAgent(proxyUrl, agentOptions);
      wsProxyAgent = new HttpsProxyAgent(proxyUrl, wsProxyOptions);
      console.log(`🔌 [Proxy] HTTPS proxy configured (WebSocket tunneling enabled)`);
    } else if (proxyUrl.startsWith('http://')) {
      httpAgent = new HttpProxyAgent(proxyUrl);
      httpsAgent = new HttpsProxyAgent(proxyUrl, agentOptions);
      wsProxyAgent = new HttpsProxyAgent(proxyUrl, wsProxyOptions);
      console.log(`🔌 [Proxy] HTTP proxy configured (WebSocket tunneling enabled via CONNECT)`);
    } else {
      console.warn(`⚠️ [Proxy] Invalid proxy URL: ${proxyUrl}`);
    }
  } else {
    console.log(`🔌 [Proxy] No proxy configured (set PROXY_URL in .env to enable)`);
  }
}

initializeProxyAgents();

// ============================================
// REQUEST THROTTLING FOR API RATE LIMITING
// ============================================
const requestQueue = {
  binance: { pending: 0, maxConcurrent: 1 },
  coinbase: { pending: 0, maxConcurrent: 3 },
  coingecko: { pending: 0, maxConcurrent: 5 }
};
const symbolLastRequestTime = new Map(); // Track last request time per symbol
const minDelayBetweenSymbolRequests = 2000; // Minimum ms between requests for same symbol (2s for proxy stability)

async function throttleRequest(apiName, fn) {
  const config = requestQueue[apiName] || { pending: 0, maxConcurrent: 10 };
  
  while (config.pending >= config.maxConcurrent) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  config.pending++;
  try {
    return await fn();
  } finally {
    config.pending--;
  }
}

async function waitForSymbolThrottle(symbol, minDelay = 2000) {
  const lastTime = symbolLastRequestTime.get(symbol) || 0;
  const timeSinceLastRequest = Date.now() - lastTime;
  if (timeSinceLastRequest < minDelay) {
    const waitTime = minDelay - timeSinceLastRequest;
    await new Promise(resolve => setTimeout(resolve, waitTime));
  }
  symbolLastRequestTime.set(symbol, Date.now());
}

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

const tradeQueue = new TradeQueue(5, 10240);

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
    const { symbol = 'BTC-USDT', direction = 'buy' } = req.query;
    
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
      timeout: 10000,
      httpAgent: httpAgent,
      httpsAgent: httpsAgent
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

let binanceWebSocketConnections = new Map(); // symbol-interval -> WebSocket connection
let forexSubscriptions = new Map(); // 'pair-timeframe' -> Set of client WebSockets
let forexStreamInterval = null;

/**
 * Forex Real-Time Subscription Handler
 * POST /api/forex/subscribe-realtime
 * Acknowledges subscription request (frontend uses polling + WebSocket for updates)
 */
app.post('/api/forex/subscribe-realtime', (req, res) => {
  try {
    const { pairs, timeframe } = req.body;
    
    if (!pairs || !Array.isArray(pairs) || pairs.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Pairs array is required'
      });
    }

    const tf = timeframe || '1m';
    
    console.log(`✅ [Forex Real-Time] Subscription request for ${pairs.join(', ')} at ${tf}`);
    console.log(`   ℹ️  Backend will stream live forex candles via WebSocket`);
    
    startForexStream(pairs, tf);
    
    return res.json({
      success: true,
      message: 'Subscribed to real-time forex streams',
      pairs: pairs,
      timeframe: tf,
      provider: 'forex-websocket-stream'
    });
  } catch (error) {
    console.error('❌ [Forex Real-Time] Error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Binance Real-Time Subscription Handler
 * POST /api/binance/subscribe-realtime
 * Establishes WebSocket connections to Binance for real-time kline data
 * Supports multiple intervals per symbol for multi-timeframe analysis
 * 
 * NOTE: Binance public WebSocket streams may be blocked in some regions.
 * The system will fall back to REST API polling if connections fail.
 */
app.post('/api/binance/subscribe-realtime', (req, res) => {
  try {
    const { symbols, intervals, timeframes, enableWs = false } = req.body;
    
    if (!symbols || !Array.isArray(symbols) || symbols.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Symbols array is required'
      });
    }

    if (!intervals || !Array.isArray(intervals) || intervals.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Intervals array is required'
      });
    }

    const apiKey = process.env.BINANCE_API_KEY?.trim();
    const apiSecret = process.env.BINANCE_API_SECRET?.trim();

    if (!apiKey || !apiSecret) {
      console.warn('⚠️ [Binance Real-Time] API keys not configured - public streams may be blocked');
    }

    if (enableWs) {
      console.log(`📡 [Binance Real-Time] Attempting to establish WebSocket connections...`);
      setupBinanceRealTimeStreams(symbols, intervals, timeframes);
    } else {
      console.log(`📡 [Binance Real-Time] WebSocket disabled - using REST API polling fallback`);
    }
    
    console.log(`✅ [Binance Real-Time] Subscription request for ${symbols.join(', ')} at intervals: ${intervals.join(', ')} (timeframes: ${(timeframes || intervals).join(', ')})`);
    
    return res.json({
      success: true,
      message: enableWs ? 'Subscribed to real-time WebSocket streams' : 'Using polling fallback (WebSocket disabled)',
      symbols: symbols,
      intervals: intervals,
      timeframes: timeframes || intervals,
      provider: enableWs ? 'binance-public-ws' : 'binance-rest-polling',
      note: 'If WebSocket connections fail, system automatically falls back to REST API polling'
    });
  } catch (error) {
    console.error('❌ [Binance Real-Time] Error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Setup Binance WebSocket connections for real-time kline data
 * Creates separate connections for each symbol-interval combination
 * Uses staggered connection attempts to avoid rate limiting
 */
function setupBinanceRealTimeStreams(symbols, intervals, timeframes) {
  let connectionIndex = 0;
  const connectionDelay = 500;
  
  symbols.forEach(symbol => {
    intervals.forEach((interval, idx) => {
      const connectionKey = `${symbol}-${interval}`;
      
      if (binanceWebSocketConnections.has(connectionKey)) {
        console.log(`[Binance Real-Time] Already connected to ${symbol} (${interval}m), skipping...`);
        return;
      }

      const streamName = `${symbol.toLowerCase()}@kline_${interval}m`;
      const wsUrl = `wss://stream.binance.com:9443/ws/${streamName}`;
      const timeframe = timeframes && timeframes[idx] ? timeframes[idx] : `${interval}m`;
      
      setTimeout(() => {
        console.log(`🔗 [Binance Real-Time] Connecting to ${symbol} (${timeframe}) - ${wsUrl}`);
        
        let retryCount = 0;
        const maxProxyRetries = 1;
        let useProxyForConnection = true;
        
        function attemptConnection() {
          const wsOptions = {
            perMessageDeflate: false,
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              'Connection': 'Upgrade',
              'Upgrade': 'websocket'
            }
          };
          
          if (useProxyForConnection && wsProxyAgent) {
            wsOptions.agent = wsProxyAgent;
            console.log(`🔌 [Binance Real-Time] Using proxy agent for WebSocket tunnel`);
          }
          
          const ws = new WebSocket(wsUrl, wsOptions);
          
          ws.on('open', () => {
            console.log(`✅ [Binance Real-Time] Connected to ${symbol} at ${timeframe}${useProxyForConnection && wsProxyAgent ? ' (via proxy)' : ' (direct)'}`);
          });
          
          ws.on('message', (data) => {
            try {
              const message = JSON.parse(data);
              
              if (message.e === 'kline') {
                const klineData = message.k;
                
                const candle = {
                  symbol: symbol,
                  interval: interval,
                  timeframe: timeframe,
                  timestamp: klineData.t,
                  open: parseFloat(klineData.o),
                  high: parseFloat(klineData.h),
                  low: parseFloat(klineData.l),
                  close: parseFloat(klineData.c),
                  volume: parseFloat(klineData.v),
                  isClosed: klineData.x
                };
                
                console.log(`⚡ [Binance Real-Time] ${symbol} (${timeframe}): ${candle.close.toFixed(2)}`);
                
                broadcastToClients({
                  type: 'binance_candle',
                  stream: streamName,
                  data: message,
                  candle: candle
                });
              }
            } catch (err) {
              console.error(`[Binance Real-Time] Failed to parse ${symbol} (${timeframe}) message:`, err.message);
            }
          });
          
          let dataReceived = false;
          
          ws.on('error', (error) => {
            console.error(`❌ [Binance Real-Time] Error on ${symbol} (${timeframe}):`, error.message);
            
            if (error.message.includes('403')) {
              console.warn(`⚠️ [Binance Real-Time] 403 Forbidden - Proxy authentication or Binance restriction`);
            } else if (error.message.includes('407')) {
              console.warn(`⚠️ [Binance Real-Time] 407 Proxy Auth Required - Verify SOCKS5 credentials`);
            } else if (error.message.includes('451')) {
              console.warn(`⚠️ [Binance Real-Time] 451 Unavailable For Legal Reasons - Binance blocking this region`);
              console.warn(`💡 [Binance Real-Time] Proxy should bypass this. Check if proxy IP is in acceptable region`);
            } else if (error.message.includes('Socket closed')) {
              console.warn(`⚠️ [Binance Real-Time] Socket closed - SOCKS5 proxy may not support WebSocket tunneling`);
              console.warn(`💡 [Binance Real-Time] Falling back to REST API polling instead`);
            } else if (error.message.includes('ECONNREFUSED') || error.message.includes('ENOTFOUND')) {
              console.warn(`⚠️ [Binance Real-Time] Connection refused - Proxy URL or network issue`);
            } else if (error.message.includes('ETIMEDOUT') || error.message.includes('timeout')) {
              console.warn(`⚠️ [Binance Real-Time] Connection timeout - Proxy is slow or unreachable`);
            }
          });
          
          ws.on('close', () => {
            if (!dataReceived && wsProxyAgent) {
              console.warn(`⚠️ [Binance Real-Time] Socket closed before data - SOCKS5 WebSocket unsupported`);
              console.warn(`💡 [Binance Real-Time] Using REST polling fallback (already working via proxy)`);
            }
            binanceWebSocketConnections.delete(connectionKey);
          });
          
          ws.on('message', () => {
            dataReceived = true;
          });
          
          binanceWebSocketConnections.set(connectionKey, ws);
        }
        
        attemptConnection();
      }, connectionIndex * connectionDelay);
      
      connectionIndex++;
    });
  });
}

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
      headers: req.headers,
      httpAgent: httpAgent,
      httpsAgent: httpsAgent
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
 * CoinGecko API proxy - DISABLED (using OKX instead)
 * Kept for backwards compatibility but should not be used
 * GET /api/coingecko/*
 */
/*
app.get('/api/coingecko/*', async (req, res) => {
  res.status(410).json({
    success: false,
    error: 'CoinGecko proxy deprecated - use OKX API instead'
  });
});
*/
/**
 * Fetch OHLC data from multiple exchanges via proxy
 * Avoids CORS errors when calling from browser
 * POST /api/market-data/ohlc
 * Body: { symbol: "XXBTZUSD", interval: 60, exchange: "kraken" }
 * Supported exchanges: kraken, binance, coinbase, okx
 */
app.post('/api/market-data/ohlc', async (req, res) => {
  try {
    const { symbol, interval = 60, exchange = 'coinbase', sinceTimestamp } = req.body;
    
    if (!symbol) {
      return res.status(400).json({
        success: false,
        error: 'Symbol is required'
      });
    }

    const fetchType = sinceTimestamp ? '🔄 Delta' : '📥 Full';
    console.log(`${fetchType} [${exchange.toUpperCase()}] Fetching OHLC for ${symbol} (interval: ${interval}m)${sinceTimestamp ? ` since ${new Date(sinceTimestamp).toISOString()}` : ''}`);

    let transformedData = [];
    let apiResponse;

    switch (exchange.toLowerCase()) {
      case 'kraken':
        let krakenSuccess = false;
        let lastKrakenErr = null;
        
        // Kraken supported intervals: 1, 5, 15, 30, 60, 240, 1440, 10080, 21600
        const KRAKEN_VALID_INTERVALS = [1, 5, 15, 30, 60, 240, 1440, 10080, 21600];
        let krakenInterval = interval;
        
        // Map unsupported intervals to closest supported Kraken interval
        if (!KRAKEN_VALID_INTERVALS.includes(interval)) {
          const closest = KRAKEN_VALID_INTERVALS.reduce((prev, curr) =>
            Math.abs(curr - interval) < Math.abs(prev - interval) ? curr : prev
          );
          console.warn(`⚠️ [Kraken] Interval ${interval}m not supported, using closest: ${closest}m`);
          krakenInterval = closest;
        }
        
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            console.log(`📡 [Kraken] Fetching: ${symbol}${attempt > 0 ? ` (attempt ${attempt + 1})` : ''}`);
            
            apiResponse = await axios.get('https://api.kraken.com/0/public/OHLC', {
              params: {
                pair: symbol,
                interval: krakenInterval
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
        
        // Convert symbol to Binance format if it's hyphenated (from OKX or other exchanges)
        let binanceSymbol = symbol;
        if (symbol.includes('-')) {
          // Convert BTC-USDT -> BTCUSDT
          binanceSymbol = symbol.replace('-', '');
        }
        
        // Apply per-symbol and global request throttling for proxy stability
        await waitForSymbolThrottle(binanceSymbol);
        
        // Retry logic with exponential backoff for rate limiting
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            // 🌐 Try Binance API (with global concurrency throttle)
            console.log(`📡 [Binance] Fetching: ${binanceSymbol}${attempt > 0 ? ` (attempt ${attempt + 1})` : ''}`);
            
            // Wrap axios call in throttle queue to limit concurrent Binance requests to 1
            apiResponse = await throttleRequest('binance', async () => {
              return await axios.get('https://api.binance.com/api/v3/klines', {
                params: {
                  symbol: binanceSymbol,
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
                timeout: 10000,
                httpAgent: httpAgent,
                httpsAgent: httpsAgent,
                rejectUnauthorized: false
              });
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
            const errCode = binanceErr.code;
            const isSSLError = errCode === 'EPROTO' || errCode === 'ECONNRESET' || errCode === 'ETIMEDOUT' || errCode === 'ENOTFOUND';
            const isTimeout = errCode === 'ECONNABORTED' || binanceErr.message?.includes('timeout');
            
            // Check if it's a rate limit or temporary error (400, 408, 429, 451, 5xx, connection/SSL errors, or timeouts)
            // 451 = Unavailable For Legal Reasons (ISP/proxy blocking, usually temporary)
            // EPROTO/ECONNRESET = SSL/Network protocol errors from proxy
            // ECONNABORTED = Connection timeout
            const isRetryable = attempt < 2 && (
              status === 400 || status === 408 || status === 429 || status === 451 || 
              (status && status >= 500) || isSSLError || isTimeout
            );
            
            if (isRetryable) {
              const delayMs = Math.pow(2, attempt) * 1000 + ((status === 451 || isSSLError || isTimeout) ? 2000 : 0);
              let reason = 'Unknown error';
              if (isSSLError) reason = `SSL error [${errCode}]`;
              else if (isTimeout) reason = 'Request timeout';
              else if (status) reason = `HTTP ${status}`;
              
              console.warn(`⏳ [Binance] ${reason}, retrying in ${delayMs}ms...`);
              await new Promise(resolve => setTimeout(resolve, delayMs));
            } else {
              let errContext = '';
              if (isSSLError) errContext = ` [${errCode}]`;
              else if (isTimeout) errContext = ' (timeout)';
              else if (status) errContext = ` (${status})`;
              
              console.error(`❌ Binance API error for ${symbol}${errContext}:`, binanceErr.message);
              break; // Don't retry on other errors
            }
          }
        }
        
        if (!binanceSuccess) {
          const errorMsg = lastBinanceErr || 'Unknown error';
          const isNetworkError = errorMsg.includes('ENOTFOUND') || errorMsg.includes('ECONNREFUSED') || errorMsg.includes('timeout');
          const statusCode = isNetworkError ? 503 : 502;
          console.error(`❌ [Binance] Failed after retries: ${errorMsg}`);
          return res.status(statusCode).json({
            success: false,
            error: `Binance API error: ${errorMsg}`,
            details: isNetworkError ? 'Network connectivity issue - check firewall/DNS/internet connection' : 'API gateway error'
          });
        }
        break;

      case 'coinbase':
        // Symbol format: BTC-USDT, ETH-USDT, etc.
        let coinbaseSuccess = false;
        let lastCoinbaseErr = null;
        
        // Coinbase supported intervals: 1m, 5m, 15m, 1h, 6h, 1d (60s, 300s, 900s, 3600s, 21600s, 86400s)
        const COINBASE_VALID_INTERVALS = [1, 5, 15, 60, 360, 1440];
        let coinbaseInterval = interval;
        
        // Map unsupported intervals to closest supported Coinbase interval
        if (!COINBASE_VALID_INTERVALS.includes(interval)) {
          const closest = COINBASE_VALID_INTERVALS.reduce((prev, curr) =>
            Math.abs(curr - interval) < Math.abs(prev - interval) ? curr : prev
          );
          console.warn(`⚠️ [Coinbase] Interval ${interval}m not supported, using closest: ${closest}m`);
          coinbaseInterval = closest;
        }

        // Apply per-symbol and global request throttling for proxy stability
        // Use shorter delay for Coinbase (500ms) compared to Binance (2000ms)
        await waitForSymbolThrottle(symbol, 500);
        
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            console.log(`📡 [Coinbase] Fetching: ${symbol}${attempt > 0 ? ` (attempt ${attempt + 1})` : ''}`);
            
            // Wrap axios call in throttle queue
            apiResponse = await throttleRequest('coinbase', async () => {
              return await axios.get(`https://api.exchange.coinbase.com/products/${symbol}/candles`, {
                params: {
                  granularity: coinbaseInterval * 60  // Coinbase uses seconds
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
                timeout: 10000,
                rejectUnauthorized: false
              });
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
              
              // Standardize transformation: match Binance behavior (limit 100, Quote Volume)
              transformedData = apiResponse.data.slice(0, 100).reverse().map(candle => ({
                timestamp: candle[0] * 1000,
                open: parseFloat(candle[3]),
                high: parseFloat(candle[2]),
                low: parseFloat(candle[1]),
                close: parseFloat(candle[4]),
                volume: parseFloat(candle[5]) * parseFloat(candle[4]) // Simulated Quote Volume (Price * Base Volume)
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
            const errCode = cbErr.code;
            const isSSLError = errCode === 'EPROTO' || errCode === 'ECONNRESET' || errCode === 'ETIMEDOUT' || errCode === 'ENOTFOUND';
            const isTimeout = errCode === 'ECONNABORTED' || cbErr.message?.includes('timeout');
            
            if (cbErr.response?.status === 404) {
              console.error(`❌ Coinbase API error for ${symbol}: Product not found (404)`);
              lastCoinbaseErr = `Product ${symbol} not found on Coinbase`;
              break;
            }
            
            const isRetryable = attempt < 2 && (
              status === 408 || status === 429 || status === 451 || 
              (status && status >= 500) || isSSLError || isTimeout
            );
            
            if (isRetryable) {
              const delayMs = Math.pow(2, attempt) * 1000 + ((status === 451 || isSSLError || isTimeout) ? 2000 : 0);
              let reason = 'Unknown error';
              if (isSSLError) reason = `SSL error [${errCode}]`;
              else if (isTimeout) reason = 'Request timeout';
              else if (status) reason = `HTTP ${status}`;
              
              console.warn(`⏳ [Coinbase] ${reason}, retrying in ${delayMs}ms...`);
              await new Promise(resolve => setTimeout(resolve, delayMs));
            } else {
              console.error(`❌ Coinbase API error for ${symbol} (${status}):`, cbErr.message);
              break;
            }
          }
        }
        
        if (!coinbaseSuccess) {
          const errorMsg = lastCoinbaseErr || 'Unknown error';
          const isNetworkError = errorMsg.includes('ENOTFOUND') || errorMsg.includes('ECONNREFUSED') || errorMsg.includes('timeout');
          const statusCode = isNetworkError ? 503 : 502;
          console.error(`❌ [Coinbase] Failed after retries: ${errorMsg}`);
          return res.status(statusCode).json({
            success: false,
            error: `Coinbase API error: ${errorMsg}`,
            details: isNetworkError ? 'Network connectivity issue - check firewall/DNS/internet connection' : 'API gateway error'
          });
        }
        break;

      case 'okx':
        // Symbol format: BTC-USDT, ETH-USDT, etc.
        try {
          // OKX supported intervals: 1m, 5m, 15m, 30m, 1h, 2h, 4h, 6h, 12h, 1d, 1w, 1M
          const OKX_VALID_INTERVALS = [1, 5, 15, 30, 60, 120, 240, 360, 720, 1440, 10080, 43200];
          
          // If interval not supported by OKX, fallback to Binance
          if (!OKX_VALID_INTERVALS.includes(interval)) {
            console.log(`⚠️ [OKX] Interval ${interval}m not supported, falling back to Binance...`);
            
            // Fallback to Binance (same logic as Binance case below)
            let binanceSuccess = false;
            let lastBinanceErr = null;
            
            // Convert symbol to Binance format if it's hyphenated
            let binanceSymbol = symbol;
            if (symbol.includes('-')) {
              binanceSymbol = symbol.replace(/-/g, '');
            }

            // Apply per-symbol and global request throttling for proxy stability
            await waitForSymbolThrottle(binanceSymbol);
            
            for (let attempt = 0; attempt < 3; attempt++) {
              try {
                console.log(`📡 [Binance] Fetching (OKX fallback): ${binanceSymbol}${attempt > 0 ? ` (attempt ${attempt + 1})` : ''}`);
                
                apiResponse = await axios.get('https://api.binance.com/api/v3/klines', {
                  params: {
                    symbol: binanceSymbol,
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
                  timeout: 10000,
                  httpAgent: httpAgent,
                  httpsAgent: httpsAgent,
                  rejectUnauthorized: false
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
                  console.log(`✅ [OKX Fallback] Successfully fetched from Binance for ${symbol}`);
                  break;
                }
              } catch (binanceErr) {
                lastBinanceErr = binanceErr.message;
                const status = binanceErr.response?.status;
                const errCode = binanceErr.code;
                const isSSLError = errCode === 'EPROTO' || errCode === 'ECONNRESET' || errCode === 'ETIMEDOUT' || errCode === 'ENOTFOUND';
                const isTimeout = errCode === 'ECONNABORTED' || binanceErr.message?.includes('timeout');
                const isRetryable = attempt < 2 && (status === 400 || status === 408 || status === 429 || status === 451 || (status && status >= 500) || isSSLError || isTimeout);
                
                if (isRetryable) {
                  const delayMs = Math.pow(2, attempt) * 1000 + ((status === 451 || isSSLError || isTimeout) ? 2000 : 0);
                  let reason = 'Unknown error';
                  if (isSSLError) reason = `SSL error [${errCode}]`;
                  else if (isTimeout) reason = 'Request timeout';
                  else if (status) reason = `HTTP ${status}`;
                  
                  console.warn(`⏳ [Binance Fallback] ${reason}, retrying in ${delayMs}ms...`);
                  await new Promise(resolve => setTimeout(resolve, delayMs));
                } else {
                  let errContext = '';
                  if (isSSLError) errContext = ` [${errCode}]`;
                  else if (isTimeout) errContext = ' (timeout)';
                  else if (status) errContext = ` (${status})`;
                  
                  console.error(`❌ Binance API error for ${symbol}${errContext}:`, binanceErr.message);
                  break;
                }
              }
            }
            
            if (!binanceSuccess) {
              const errorMsg = lastBinanceErr || 'Unknown error';
              const isNetworkError = errorMsg.includes('ENOTFOUND') || errorMsg.includes('ECONNREFUSED') || errorMsg.includes('timeout');
              const statusCode = isNetworkError ? 503 : 502;
              console.error(`❌ [OKX Fallback] Binance fallback failed: ${errorMsg}`);
              return res.status(statusCode).json({
                success: false,
                error: `OKX does not support ${interval}m interval, Binance fallback also failed: ${errorMsg}`,
                details: isNetworkError ? 'Network connectivity issue - check firewall/DNS/internet connection' : 'API gateway error'
              });
            }
            
            // Return the fallback data
            return res.json({
              success: true,
              data: transformedData,
              symbol,
              exchange: 'binance-fallback',
              interval,
              timestamp: new Date().toISOString()
            });
          }
          
          // Convert Binance format (BTCUSDT) to OKX format (BTC-USDT) if needed
          let okxSymbol = symbol;
          if (!symbol.includes('-')) {
            const base = symbol.replace(/USDT$/, '').replace(/USDC$/, '').replace(/BUSD$/, '');
            const quote = symbol.match(/(USDT|USDC|BUSD)$/)?.[0] || 'USDT';
            okxSymbol = `${base}-${quote}`;
          }
          
          let okxInterval = interval;
          
          // Convert minutes to OKX bar format
          const barFormat = okxInterval === 1 ? '1m'
            : okxInterval === 5 ? '5m'
            : okxInterval === 15 ? '15m'
            : okxInterval === 30 ? '30m'
            : okxInterval === 60 ? '1h'
            : okxInterval === 120 ? '2h'
            : okxInterval === 240 ? '4h'
            : okxInterval === 360 ? '6h'
            : okxInterval === 720 ? '12h'
            : okxInterval === 1440 ? '1d'
            : okxInterval === 10080 ? '1w'
            : okxInterval === 43200 ? '1M'
            : '1m';
          
          apiResponse = await axios.get('https://www.okx.com/api/v5/market/candles', {
            params: {
              instId: okxSymbol,
              bar: barFormat,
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
            const errorMsg = apiResponse.data.msg || 'Invalid response format';
            console.error(`❌ OKX API error for ${okxSymbol} (from ${symbol}): ${errorMsg}`);
            return res.status(400).json({
              success: false,
              error: errorMsg
            });
          }
        } catch (okxErr) {
          const errorMsg = okxErr.message;
          const isNetworkError = errorMsg.includes('ENOTFOUND') || errorMsg.includes('ECONNREFUSED') || errorMsg.includes('timeout');
          const statusCode = isNetworkError ? 503 : 502;
          console.error(`❌ OKX API error for ${okxSymbol} (from ${symbol}):`, errorMsg);
          return res.status(statusCode).json({
            success: false,
            error: `OKX API error: ${errorMsg}`,
            details: isNetworkError ? 'Network connectivity issue - check firewall/DNS/internet connection' : 'API gateway error'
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

    // 🚀 INCREMENTAL: Filter candles by sinceTimestamp if provided
    // BUT: Always include last 5 candles to get fresh prices (prevent stale updates)
    let responseData = transformedData;
    if (sinceTimestamp) {
      const candleCountBefore = transformedData.length;
      
      // Get last 5 candles (always fresh)
      const lastFive = transformedData.slice(-5);
      
      // Get new candles since threshold
      const newCandles = transformedData.filter(candle => candle.timestamp > sinceTimestamp);
      
      // Merge: new candles + last 5 (deduplicated by timestamp)
      const mergedMap = new Map();
      [...newCandles, ...lastFive].forEach(candle => {
        mergedMap.set(candle.timestamp, candle);
      });
      responseData = Array.from(mergedMap.values()).sort((a, b) => a.timestamp - b.timestamp);
      
      const candleCountAfter = responseData.length;
      console.log(`🔄 [Delta Filter] ${candleCountBefore} -> ${candleCountAfter} candles (+${lastFive.length} fresh, threshold: ${new Date(sinceTimestamp).toISOString()})`);
    }

    console.log(`✅ [${exchange.toUpperCase()}] Successfully fetched ${responseData.length} candles for ${symbol}`);
    
    res.json({
      success: true,
      data: responseData,
      symbol,
      exchange,
      interval,
      isDelta: sinceTimestamp ? true : false,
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
 * Fetch ticker data (current price)
 * POST /api/market-data/ticker
 * Body: { symbol: "XXBTZUSD", exchange: "kraken" }
 * Supported exchanges: kraken, binance, coinbase, okx
 */
app.post('/api/market-data/ticker', async (req, res) => {
  try {
    const { symbol, exchange = 'kraken' } = req.body;
    
    if (!symbol) {
      return res.status(400).json({
        success: false,
        error: 'Symbol is required'
      });
    }

    console.log(`💰 [${exchange.toUpperCase()}] Fetching ticker for ${symbol}`);

    let tickerData = null;
    let response;

    switch (exchange.toLowerCase()) {
      case 'kraken':
        response = await axios.get('https://api.kraken.com/0/public/Ticker', {
          params: { pair: symbol },
          timeout: 10000
        });

        if (response.data.error && response.data.error.length > 0) {
          return res.status(400).json({
            success: false,
            error: response.data.error[0]
          });
        }

        tickerData = Object.values(response.data.result)[0];
        if (!tickerData) {
          return res.json({ success: true, data: null });
        }

        res.json({
          success: true,
          data: {
            symbol,
            bid: parseFloat(tickerData.b[0]),
            ask: parseFloat(tickerData.a[0]),
            lastPrice: parseFloat(tickerData.c[0]),
            volume: parseFloat(tickerData.v[1])
          }
        });
        break;

      case 'binance':
        let binanceSymbol = symbol;
        if (symbol.includes('-')) {
          binanceSymbol = symbol.replace('-', '');
          console.log(`🔄 [Binance Ticker] Converting ${symbol} -> ${binanceSymbol}`);
        }
        
        await waitForSymbolThrottle(binanceSymbol);
        let binanceTickerResponse = null;
        let lastTickerErr = null;
        
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            binanceTickerResponse = await throttleRequest('binance', async () => {
              return await axios.get('https://api.binance.com/api/v3/ticker/24hr', {
                params: { symbol: binanceSymbol },
                timeout: 10000,
                httpAgent,
                httpsAgent,
                rejectUnauthorized: false
              });
            });
            break;
          } catch (tickerErr) {
            lastTickerErr = tickerErr;
            const status = tickerErr.response?.status;
            const errCode = tickerErr.code;
            const isSSLError = errCode === 'EPROTO' || errCode === 'ECONNRESET' || errCode === 'ETIMEDOUT';
            const isTimeout = errCode === 'ECONNABORTED' || tickerErr.message?.includes('timeout');
            const isRetryable = attempt < 2 && (status === 408 || status === 429 || status === 451 || (status && status >= 500) || isSSLError || isTimeout);
            
            if (isRetryable) {
              const delayMs = Math.pow(2, attempt) * 1000 + ((status === 451 || isSSLError || isTimeout) ? 2000 : 0);
              let reason = 'Error';
              if (isSSLError) reason = `SSL error [${errCode}]`;
              else if (isTimeout) reason = 'Timeout';
              else if (status) reason = `HTTP ${status}`;
              
              console.warn(`⏳ [Binance Ticker] ${reason}, retrying in ${delayMs}ms...`);
              await new Promise(resolve => setTimeout(resolve, delayMs));
            } else {
              throw tickerErr;
            }
          }
        }
        
        response = binanceTickerResponse;
        res.json({
          success: true,
          data: {
            symbol: response.data.symbol,
            bid: parseFloat(response.data.bidPrice),
            ask: parseFloat(response.data.askPrice),
            lastPrice: parseFloat(response.data.lastPrice),
            priceChange: parseFloat(response.data.priceChange),
            priceChangePercent: parseFloat(response.data.priceChangePercent),
            volume: parseFloat(response.data.quoteAssetVolume),
            highPrice: parseFloat(response.data.highPrice),
            lowPrice: parseFloat(response.data.lowPrice)
          }
        });
        break;

      case 'coinbase':
        response = await axios.get(`https://api.exchange.coinbase.com/products/${symbol}/ticker`, {
          timeout: 10000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          }
        });

        res.json({
          success: true,
          data: {
            symbol,
            bid: parseFloat(response.data.bid),
            ask: parseFloat(response.data.ask),
            lastPrice: parseFloat(response.data.price),
            volume: parseFloat(response.data.volume)
          }
        });
        break;

      case 'okx':
        let okxSymbol = symbol;
        if (!symbol.includes('-')) {
          const base = symbol.replace(/USDT$/, '').replace(/USDC$/, '').replace(/BUSD$/, '');
          const quote = symbol.match(/(USDT|USDC|BUSD)$/)?.[0] || 'USDT';
          okxSymbol = `${base}-${quote}`;
        }
        
        try {
          response = await axios.get('https://www.okx.com/api/v5/market/ticker', {
            params: { instId: okxSymbol },
            timeout: 10000,
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
          });

          if (response.data.code === '0' && response.data.data && response.data.data.length > 0) {
            const data = response.data.data[0];
            res.json({
              success: true,
              data: {
                symbol,
                bid: parseFloat(data.bidPx),
                ask: parseFloat(data.askPx),
                lastPrice: parseFloat(data.last),
                priceChange: parseFloat(data.last) - parseFloat(data.open24h),
                priceChangePercent: parseFloat(data.ohlk24hChangePercent) * 100,
                volume: parseFloat(data.vol24h),
                highPrice: parseFloat(data.high24h),
                lowPrice: parseFloat(data.low24h)
              }
            });
          } else {
            console.error(`❌ [OKX] Invalid response for ${okxSymbol}:`, response.data);
            return res.status(400).json({
              success: false,
              error: response.data.msg || `Symbol ${okxSymbol} not found on OKX`
            });
          }
        } catch (okxError) {
          console.error(`❌ [OKX] Request failed for ${okxSymbol}:`, okxError.message);
          const status = okxError.response?.status || 400;
          return res.status(status).json({
            success: false,
            error: okxError.response?.data?.msg || okxError.message || `Failed to fetch ${okxSymbol} from OKX`
          });
        }
        break;

      default:
        return res.status(400).json({
          success: false,
          error: `Unsupported exchange: ${exchange}. Supported: kraken, binance, coinbase, okx`
        });
    }
  } catch (error) {
    console.error(`❌ [${req.body.exchange}] Ticker error:`, error.message);
    res.status(error.response?.status || 500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * CoinGecko API Proxy - DEPRECATED
 * GET /api/coingecko/*
 * Use OKX API instead for better performance and lower traffic
 */
/*
app.get('/api/coingecko/*', async (req, res) => {
  res.status(410).json({
    success: false,
    error: 'CoinGecko proxy deprecated - migrate to OKX API'
  });
});
*/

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

// ============================================
// WEBSOCKET TUNNEL FOR PROXIED BINANCE STREAMS
// ============================================
server.on('upgrade', (req, socket, head) => {
  if (req.url.startsWith('/ws/tunnel')) {
    const urlParams = new URL(req.url, 'http://localhost').searchParams;
    const streamName = urlParams.get('stream');
    
    if (!streamName) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\nMissing stream parameter');
      socket.destroy();
      return;
    }
    
    const binanceWsUrl = `wss://stream.binance.com:9443/ws/${streamName}`;
    console.log(`🔗 [WebSocket Tunnel] Client requested: ${streamName}`);
    
    const wsOptions = {
      perMessageDeflate: false,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    };
    
    if (wsProxyAgent) {
      wsOptions.agent = wsProxyAgent;
      console.log(`🔌 [WebSocket Tunnel] Connecting to Binance through SOCKS5 proxy`);
    } else {
      console.log(`⚠️ [WebSocket Tunnel] No proxy agent available, attempting direct connection`);
    }
    
    const binanceWs = new WebSocket(binanceWsUrl, wsOptions);
    let clientWs = null;
    let binanceDataReceived = false;
    
    binanceWs.on('open', () => {
      console.log(`✅ [WebSocket Tunnel] Connected to Binance stream: ${streamName}`);
      
      const wss2 = new WebSocket.Server({ noServer: true });
      wss2.handleUpgrade(req, socket, head, (ws) => {
        clientWs = ws;
        console.log(`✅ [WebSocket Tunnel] Client connected to local tunnel`);
        
        ws.on('message', (data) => {
          if (binanceWs.readyState === WebSocket.OPEN) {
            binanceWs.send(data);
          }
        });
        
        ws.on('close', () => {
          console.log(`[WebSocket Tunnel] Client disconnected from tunnel`);
          if (binanceWs.readyState === WebSocket.OPEN) {
            binanceWs.close();
          }
        });
        
        ws.on('error', (err) => {
          console.error(`[WebSocket Tunnel] Client error:`, err.message);
          if (binanceWs.readyState === WebSocket.OPEN) {
            binanceWs.close();
          }
        });
      });
    });
    
    binanceWs.on('message', (data) => {
      binanceDataReceived = true;
      if (clientWs && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(data);
      }
    });
    
    binanceWs.on('close', () => {
      if (!binanceDataReceived) {
        console.warn(`⚠️ [WebSocket Tunnel] Binance socket closed without data - SOCKS5 may not support WebSocket`);
      } else {
        console.log(`[WebSocket Tunnel] Binance connection closed`);
      }
      if (clientWs && clientWs.readyState === WebSocket.OPEN) {
        clientWs.close();
      }
    });
    
    binanceWs.on('error', (err) => {
      console.error(`❌ [WebSocket Tunnel] Binance error:`, err.message);
      if (err.message.includes('Socket closed')) {
        console.warn(`⚠️ [WebSocket Tunnel] SOCKS5 proxy doesn't support WebSocket tunneling`);
        console.warn(`💡 [WebSocket Tunnel] Using REST API polling fallback`);
      }
      if (clientWs && clientWs.readyState === WebSocket.OPEN) {
        clientWs.close(1011, 'Backend connection failed');
      }
    });
    
    return;
  }
});

wss.on('connection', (ws, req) => {
  const clientId = `client-${Date.now()}-${Math.random()}`;
  wsClients.add(ws);
  
  console.log(`[WebSocket] Client connected: ${clientId} (${wsClients.size} connected)`);
  
  ws.clientId = clientId;
  ws.subscriptions = new Set();

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      console.log(`[WebSocket] Message from ${clientId}: type=${message.type}, channel=${message.channel}, pair=${message.pair}`);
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
    
    ws.subscriptions.forEach(sub => {
      const subscribers = symbolSubscriptions.get(sub);
      if (subscribers) {
        subscribers.delete(ws);
        if (subscribers.size === 0) {
          symbolSubscriptions.delete(sub);
        }
      }
      
      const forexSubscribers = forexSubscriptions.get(sub);
      if (forexSubscribers) {
        forexSubscribers.delete(ws);
        if (forexSubscribers.size === 0) {
          forexSubscriptions.delete(sub);
        }
      }
    });
    
    if (ws.binanceSubscriptions) {
      ws.binanceSubscriptions.forEach(subKey => {
        const symbol = subKey.replace('binance-', '');
        handleBinanceUnsubscribe(ws, { symbol });
      });
    }

    if (ws.coinbaseSubscriptions) {
      ws.coinbaseSubscriptions.forEach(subKey => {
        const symbol = subKey.replace('coinbase-', '');
        handleCoinbaseUnsubscribe(ws, { symbol });
      });
    }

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
    case 'binance-subscribe':
      handleBinanceSubscribe(ws, message);
      break;
    case 'binance-unsubscribe':
      handleBinanceUnsubscribe(ws, message);
      break;
    case 'coinbase-subscribe':
      handleCoinbaseSubscribe(ws, message);
      break;
    case 'coinbase-unsubscribe':
      handleCoinbaseUnsubscribe(ws, message);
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
  const { channel, symbol, pair, timeframe } = message;
  
  if (channel === 'prices') {
    if (!symbol) {
      ws.send(JSON.stringify({
        type: 'error',
        error: 'Symbol required for subscription'
      }));
      return;
    }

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
  } else if (channel === 'forex') {
    if (!pair || !timeframe) {
      console.error('[WebSocket] Forex subscription missing pair or timeframe');
      ws.send(JSON.stringify({
        type: 'error',
        error: 'Pair and timeframe required for forex subscription'
      }));
      return;
    }

    const subKey = `${pair}-${timeframe}`;
    ws.subscriptions.add(subKey);
    
    if (!forexSubscriptions.has(subKey)) {
      forexSubscriptions.set(subKey, new Set());
    }
    forexSubscriptions.get(subKey).add(ws);
    
    console.log(`✅ [WebSocket] Client ${ws.clientId} subscribed to forex ${subKey} (${forexSubscriptions.get(subKey).size} total subscribers)`);
    console.log(`   📊 Active forex subscriptions: ${Array.from(forexSubscriptions.keys()).join(', ')}`);
    
    ws.send(JSON.stringify({
      type: 'subscription',
      channel: 'forex',
      pair: pair,
      timeframe: timeframe,
      status: 'subscribed'
    }));
  }
}

function handleUnsubscribe(ws, message) {
  const { channel, symbol, pair, timeframe } = message;
  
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
  } else if (channel === 'forex' && pair && timeframe) {
    const subKey = `${pair}-${timeframe}`;
    ws.subscriptions.delete(subKey);
    
    const subscribers = forexSubscriptions.get(subKey);
    if (subscribers) {
      subscribers.delete(ws);
      if (subscribers.size === 0) {
        forexSubscriptions.delete(subKey);
      }
    }
    
    console.log(`[WebSocket] Client unsubscribed from forex ${subKey}`);
  }
}

const binanceConnections = new Map();

function handleBinanceSubscribe(ws, message) {
  const { symbol } = message;
  
  if (!symbol) {
    ws.send(JSON.stringify({
      type: 'error',
      error: 'Symbol required for Binance subscription'
    }));
    return;
  }

  const subKey = `binance-${symbol}`;
  
  if (!ws.binanceSubscriptions) {
    ws.binanceSubscriptions = new Set();
  }
  
  ws.binanceSubscriptions.add(subKey);
  
  if (!binanceConnections.has(subKey)) {
    binanceConnections.set(subKey, { clients: new Set(), ws: null });
  }
  
  binanceConnections.get(subKey).clients.add(ws);
  
  console.log(`🔄 [Binance Proxy] Client subscribed to ${symbol} (${binanceConnections.get(subKey).clients.size} clients)`);
  
  ws.send(JSON.stringify({
    type: 'subscription',
    channel: 'binance',
    symbol: symbol,
    status: 'subscribed'
  }));
  
  if (!binanceConnections.get(subKey).ws) {
    connectToBinanceWebSocket(symbol);
  }
}

function handleBinanceUnsubscribe(ws, message) {
  const { symbol } = message;
  
  if (!symbol || !ws.binanceSubscriptions) return;
  
  const subKey = `binance-${symbol}`;
  ws.binanceSubscriptions.delete(subKey);
  
  const connection = binanceConnections.get(subKey);
  if (connection) {
    connection.clients.delete(ws);
    
    if (connection.clients.size === 0) {
      if (binancePollIntervals.has(subKey)) {
        clearInterval(binancePollIntervals.get(subKey));
        binancePollIntervals.delete(subKey);
      }
      binanceConnections.delete(subKey);
      console.log(`🔄 [Binance Proxy] Closed connection for ${symbol} (no clients)`);
    }
  }
}

const coinbaseConnections = new Map();
const coinbasePollIntervals = new Map();

function handleCoinbaseSubscribe(ws, message) {
  const { symbol } = message;
  
  if (!symbol) {
    ws.send(JSON.stringify({
      type: 'error',
      error: 'Symbol required for Coinbase subscription'
    }));
    return;
  }

  const subKey = `coinbase-${symbol}`;
  
  if (!ws.coinbaseSubscriptions) {
    ws.coinbaseSubscriptions = new Set();
  }
  
  ws.coinbaseSubscriptions.add(subKey);
  
  if (!coinbaseConnections.has(subKey)) {
    coinbaseConnections.set(subKey, { clients: new Set() });
  }
  
  coinbaseConnections.get(subKey).clients.add(ws);
  
  console.log(`🔄 [Coinbase Proxy] Client subscribed to ${symbol} (${coinbaseConnections.get(subKey).clients.size} clients)`);
  
  ws.send(JSON.stringify({
    type: 'subscription',
    channel: 'coinbase',
    symbol: symbol,
    status: 'subscribed'
  }));
  
  if (!coinbasePollIntervals.has(subKey)) {
    connectToCoinbasePolling(symbol);
  }
}

function handleCoinbaseUnsubscribe(ws, message) {
  const { symbol } = message;
  
  if (!symbol || !ws.coinbaseSubscriptions) return;
  
  const subKey = `coinbase-${symbol}`;
  ws.coinbaseSubscriptions.delete(subKey);
  
  const connection = coinbaseConnections.get(subKey);
  if (connection) {
    connection.clients.delete(ws);
    
    if (connection.clients.size === 0) {
      if (coinbasePollIntervals.has(subKey)) {
        clearInterval(coinbasePollIntervals.get(subKey));
        coinbasePollIntervals.delete(subKey);
      }
      coinbaseConnections.delete(subKey);
      console.log(`🔄 [Coinbase Proxy] Closed connection for ${symbol} (no clients)`);
    }
  }
}

function connectToCoinbasePolling(symbol) {
  const subKey = `coinbase-${symbol}`;
  const connection = coinbaseConnections.get(subKey);
  
  if (!connection) return;
  
  console.log(`🔌 [Coinbase Proxy] Starting REST polling for ${symbol}...`);
  
  const pollInterval = setInterval(async () => {
    if (!connection || connection.clients.size === 0) {
      clearInterval(pollInterval);
      coinbasePollIntervals.delete(subKey);
      return;
    }
    
    try {
      const url = `https://api.exchange.coinbase.com/products/${symbol}/ticker`;
      const response = await throttleRequest('coinbase', async () => {
        return await axios.get(url, {
          timeout: 8000,
          headers: { 'User-Agent': 'Node.js' }
        });
      });
      
      const data = response.data;
      const message = JSON.stringify({
        type: 'coinbase-data',
        symbol: symbol,
        data: {
          price: parseFloat(data.price),
          volume: parseFloat(data.volume),
          bid: parseFloat(data.bid),
          ask: parseFloat(data.ask),
          time: data.time
        }
      });
      
      connection.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      });
    } catch (err) {
      console.error(`❌ [Coinbase Proxy] Error fetching ${symbol}:`, err.message);
    }
  }, 5000);
  
  coinbasePollIntervals.set(subKey, pollInterval);
}

const binancePollIntervals = new Map();

function connectToBinanceWebSocket(symbol) {
  let binanceSymbol = symbol;
  if (symbol.includes('-')) {
    binanceSymbol = symbol.replace('-', '');
  }
  
  const subKey = `binance-${symbol}`;
  const connection = binanceConnections.get(subKey);
  
  if (!connection) return;
  
  console.log(`🔌 [Binance Proxy] Starting REST polling for ${symbol}...`);
  
  if (binancePollIntervals.has(subKey)) {
    clearInterval(binancePollIntervals.get(subKey));
  }
  
  const pollInterval = setInterval(async () => {
    if (!connection || connection.clients.size === 0) {
      clearInterval(pollInterval);
      binancePollIntervals.delete(subKey);
      return;
    }
    
    try {
      const url = `https://api.binance.com/api/v3/ticker/24hr?symbol=${binanceSymbol}`;
      let response = null;
      let lastErr = null;
      
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          response = await throttleRequest('binance', async () => {
            return await axios.get(url, {
              httpAgent: httpAgent,
              httpsAgent: httpsAgent,
              timeout: 8000,
              rejectUnauthorized: false
            });
          });
          break;
        } catch (err) {
          lastErr = err;
          const status = err.response?.status;
          const errCode = err.code;
          const isTimeout = errCode === 'ECONNABORTED' || err.message?.includes('timeout');
          const isSSLError = errCode === 'EPROTO' || errCode === 'ECONNRESET';
          
          if (attempt < 1 && (status === 429 || status === 451 || (status && status >= 500) || isTimeout || isSSLError)) {
            const delayMs = 500 + ((status === 451 || isTimeout) ? 1000 : 0);
            let reason = 'Unknown';
            if (status === 451) reason = '451 (ISP Block)';
            else if (isTimeout) reason = 'Timeout';
            else if (status) reason = `HTTP ${status}`;
            
            console.warn(`⏳ [Binance Poll] ${reason} for ${symbol}, retrying in ${delayMs}ms (attempt ${attempt + 1}/2)...`);
            await new Promise(resolve => setTimeout(resolve, delayMs));
          } else {
            throw err;
          }
        }
      }
      
      const data = response.data;
      const message = JSON.stringify({
        type: 'binance-data',
        symbol: symbol,
        data: {
          s: data.symbol,
          c: parseFloat(data.lastPrice),
          v: parseFloat(data.volume),
          h: parseFloat(data.highPrice),
          l: parseFloat(data.lowPrice),
          o: parseFloat(data.openPrice),
          E: data.closeTime,
          q: parseFloat(data.quoteAssetVolume)
        }
      });
      
      connection.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      });
    } catch (err) {
      const errorCode = err.code || 'UNKNOWN';
      const isSSLError = errorCode === 'EPROTO' || errorCode === 'ECONNRESET' || errorCode === 'ETIMEDOUT';
      const errorDetails = isSSLError ? ` [${errorCode}]` : '';
      
      if (isSSLError) {
        console.error(`🔐 [Binance Proxy] SSL/Network error${errorDetails} fetching ${symbol}:`, err.message);
      } else {
        console.error(`❌ [Binance Proxy] Error fetching ${symbol}:`, err.message);
      }
      
      connection.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'error',
            error: `Failed to fetch ${symbol}: ${err.message}`
          }));
        }
      });
    }
  }, 5000);
  
  binancePollIntervals.set(subKey, pollInterval);
  console.log(`✅ [Binance Proxy] REST polling started for ${symbol} (5s interval)`);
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

function startForexStream(pairs, timeframe) {
  if (forexStreamInterval) return;
  
  console.log(`[Forex] Starting real-time stream for ${pairs.join(', ')} at ${timeframe}`);
  
  forexStreamInterval = setInterval(async () => {
    if (wsClients.size === 0) {
      console.log('[Forex] No WebSocket clients connected, continuing stream (clients may subscribe soon)');
    }

    if (forexSubscriptions.size === 0) {
      console.log('[Forex] No active subscriptions, waiting for clients...');
      return;
    }

    forexSubscriptions.forEach(async (subscribers, subKey) => {
      const [pair, tf] = subKey.split('-');
      console.log(`[Forex] Fetching ${pair} @ ${tf} for ${subscribers.size} subscriber(s)`);
      
      try {
        const interval = tf === '1m' ? '1min' : tf === '5m' ? '5min' : '1h';
        let priceData = await twelvedataService.getHistoricalData(pair, interval, 1);
        
        if (!priceData || priceData.length === 0) {
          priceData = await finnhubService.getHistoricalData(pair, interval, 1);
        }
        
        if (priceData && priceData.length > 0) {
          const latestCandle = priceData[priceData.length - 1];
          const candle = {
            pair: pair,
            timeframe: tf,
            open: latestCandle.open,
            high: latestCandle.high,
            low: latestCandle.low,
            close: latestCandle.close,
            volume: latestCandle.volume || 0,
            timestamp: latestCandle.timestamp || Date.now(),
            isClosed: true
          };

          const message = JSON.stringify({
            type: 'forex_candle',
            candle: candle
          });

          subscribers.forEach(ws => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(message);
            }
          });
          console.log(`[Forex] Sent ${pair} candle (${candle.close}) to ${subscribers.size} client(s)`);
        } else {
          console.warn(`[Forex] No data for ${pair} @ ${interval}`);
        }
      } catch (err) {
        console.error(`[Forex] Error fetching ${pair}:`, err.message);
      }
    });
  }, 1000);
}

function stopForexStream() {
  if (forexStreamInterval) {
    clearInterval(forexStreamInterval);
    forexStreamInterval = null;
    console.log('[Forex] Real-time stream stopped');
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

function broadcastToClients(message) {
  const data = JSON.stringify(message);
  wsClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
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