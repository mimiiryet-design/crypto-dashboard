/**
 * Puppeteer Bot Client
 * Frontend service that communicates with the Puppeteer backend
 * Replaces ScreenScanner for actual browser automation
 * 
 * Features:
 * - Configurable timeouts
 * - Dual state tracking (frontend connection + backend bot state)
 * - Strict mode: fails if backend unavailable
 * - Proper resource cleanup
 * - Trade history tracking and analytics
 */

import { TradeHistoryManager } from './TradeHistoryManager.js';
import { RetryManager } from './RetryManager.js';
import { getConnectionManager } from './UnifiedConnectionManager.js';
import { optimizedMarketDataService } from './OptimizedMarketDataService.js';

// Bot state constants
export const BOT_STATES = {
  DISCONNECTED: 'disconnected',      // No backend connection
  CONNECTED: 'connected',            // Backend connected but bot not initialized
  INITIALIZING: 'initializing',      // Bot init in progress
  READY: 'ready',                    // Bot fully initialized and ready
  CRASHED: 'crashed',                // Bot crashed/unhealthy
  RECOVERING: 'recovering'           // Auto-recovery in progress
};

export class PuppeteerBotClient {
  constructor(backendUrl = 'http://localhost:3001', options = {}) {
    // Configuration
    this.backendUrl = backendUrl;
    this.options = {
      connectionTimeout: options.connectionTimeout || 5000,      // 5 seconds
      initTimeout: options.initTimeout || 60000,                 // 60 seconds
      healthCheckTimeout: options.healthCheckTimeout || 5000,    // 5 seconds
      tradeTimeout: options.tradeTimeout || 30000,               // 30 seconds
      maxRecoveryAttempts: options.maxRecoveryAttempts || 3,
      recoveryDelayMs: options.recoveryDelayMs || 2000,
      recoveryBackoffMultiplier: options.recoveryBackoffMultiplier || 1.5
    };

    // State tracking - dual state model
    this.state = BOT_STATES.DISCONNECTED;  // Current state
    this.isConnected = false;              // Frontend connection status
    this.botReady = false;                 // Backend bot status
    
    // Recovery management
    this.recoveryAttempts = 0;
    this.lastRecoveryTime = null;
    this.recoverySuccessCallback = null;
    this.recoveryFailedCallback = null;
    
    // Cleanup tracking
    this.abortControllers = new Map();     // Track active requests for cleanup
    this.cleanup_timeout = null;           // Cleanup timer
    
    // Trade history tracking
    this.tradeHistory = new TradeHistoryManager({
      enableLocalStorage: true,
      enablePersistence: true
    });
    
    // Retry logic management
    this.retryManager = new RetryManager({
      verbose: true,
      maxTransientRetries: 3,
      maxPermanentRetries: 0,
      onRetry: (info) => {
        if (info.tradeId) {
          this.tradeHistory.recordRetryAttempt(info.tradeId, {
            error: info.error,
            category: info.category,
            reason: `Attempt ${info.retryAttempt} of ${info.maxRetries}`
          });
        }
      },
      onRetryExhausted: (info) => {
        console.error(`❌ [RetryManager] All retries exhausted for ${info.operationName}`);
      },
      onSuccess: (info) => {
        if (info.tradeId && info.attempts > 1) {
          console.log(`✅ [RetryManager] ${info.operationName} succeeded on attempt ${info.attempts}`);
        }
      }
    });

    // Initialize connection manager for unified monitoring
    this.connectionManager = getConnectionManager(backendUrl, {
      healthCheckInterval: 5000,
      debug: true
    });

    // Setup connection event handlers
    this.setupConnectionEventHandlers();
  }

  /**
   * Setup handlers for connection state changes
   */
  setupConnectionEventHandlers() {
    this.connectionManager.on('connection-lost', ({ type, error }) => {
      if (type === 'backend') {
        this.setState(BOT_STATES.DISCONNECTED);
        this.isConnected = false;
      } else if (type === 'puppeteer') {
        this.setState(BOT_STATES.CRASHED);
        this.botReady = false;
      }
    });

    // Handle connection restoration
    this.connectionManager.on('connection-restored', ({ type, latency }) => {
      if (type === 'backend') {
        console.log(`✅ [PuppeteerBotClient] Backend reconnected (latency: ${latency}ms)`);
        this.isConnected = true;
        if (this.botReady) {
          this.setState(BOT_STATES.READY);
        }
      } else if (type === 'puppeteer') {
        console.log(`✅ [PuppeteerBotClient] Puppeteer reconnected`);
        this.botReady = true;
        if (this.isConnected) {
          this.setState(BOT_STATES.READY);
        }
      }
    });

    // Handle recovery failures
    this.connectionManager.on('recovery-failed', ({ type }) => {
      console.error(`❌ [PuppeteerBotClient] ${type} recovery failed`);
      if (this.recoveryFailedCallback) {
        this.recoveryFailedCallback({ type, message: `${type} recovery exhausted` });
      }
    });

    // Log queue operations
    this.connectionManager.on('queue-complete', () => {
      console.log('✅ [PuppeteerBotClient] All queued operations processed');
    });

    this.connectionManager.on('queue-operation-failed', ({ queueItem, error }) => {
      console.error(`❌ [PuppeteerBotClient] Queued operation failed: ${error}`, queueItem);
    });
  }

  /**
   * Set current state and log transitions
   */
  setState(newState) {
    if (this.state !== newState) {
      console.log(`[PuppeteerBotClient] 🔄 State transition: ${this.state} → ${newState}`);
      this.state = newState;
    }
  }

  /**
   * Get current state
   */
  getState() {
    return this.state;
  }

  /**
   * Check if bot is fully operational
   */
  isOperational() {
    return this.state === BOT_STATES.READY && this.botReady && this.isConnected;
  }

  /**
   * Convert symbol to Binance format (no hyphens)
   * Required because Puppeteer bot backend expects Binance format
   */
  _convertSymbolToBinanceFormat(symbol) {
    if (!symbol) return symbol;
    if (symbol.includes('-')) {
      return symbol.replace(/-/g, '');
    }
    return symbol;
  }

  /**
   * Register a callback to be called when recovery succeeds
   */
  onRecoverySuccess(callback) {
    this.recoverySuccessCallback = callback;
  }

  /**
   * Register a callback to be called when recovery fails permanently
   */
  onRecoveryFailed(callback) {
    this.recoveryFailedCallback = callback;
  }

  /**
   * Create an abort controller with timeout tracking
   */
  _createAbortController(timeoutMs, operationName) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      console.warn(`[PuppeteerBotClient] ⏱️  Timeout (${timeoutMs}ms) for ${operationName}`);
      controller.abort();
    }, timeoutMs);

    // Store for cleanup
    const key = `${operationName}_${Date.now()}`;
    this.abortControllers.set(key, { controller, timeoutId });

    return { controller, cleanup: () => {
      clearTimeout(timeoutId);
      this.abortControllers.delete(key);
    }};
  }

  /**
   * Check if backend is available
   */
  async checkConnection() {
    try {
      console.log(`📡 [PuppeteerBotClient] Checking connection to ${this.backendUrl}/api/health`);
      
      const { controller, cleanup } = this._createAbortController(
        this.options.connectionTimeout,
        'health_check'
      );
      
      try {
        const response = await fetch(`${this.backendUrl}/api/health`, {
          signal: controller.signal
        });
        
        cleanup();
        this.isConnected = response.ok;
        this.setState(this.isConnected ? BOT_STATES.CONNECTED : BOT_STATES.DISCONNECTED);
        
        console.log(`✅ [PuppeteerBotClient] Health check response: ${response.status}, isConnected: ${this.isConnected}`);
        return this.isConnected;
      } catch (error) {
        cleanup();
        throw error;
      }
    } catch (error) {
      console.warn('❌ [PuppeteerBotClient] Cannot connect to Puppeteer backend:', error.message);
      this.isConnected = false;
      this.setState(BOT_STATES.DISCONNECTED);
      return false;
    }
  }

  /**
   * Initialize the bot (strict mode - no fallback)
   */
  async initialize() {
    try {
      console.log('\n═══════════════════════════════════════');
      console.log('🤖 FRONTEND: Initializing Puppeteer bot...');
      console.log('═══════════════════════════════════════');
      
      this.setState(BOT_STATES.INITIALIZING);
      
      if (!this.isConnected) {
        console.log('⏳ Checking backend connection...');
        const connected = await this.checkConnection();
        if (!connected) {
          throw new Error('Cannot connect to backend. Make sure to run: npm run bot:start');
        }
      }

      console.log(`📡 FRONTEND: Sending POST to ${this.backendUrl}/api/bot/init`);
      console.log('⏳ Waiting for backend to launch browser... (this may take 5-10 seconds)');
      
      const { controller, cleanup } = this._createAbortController(
        this.options.initTimeout,
        'bot_init'
      );
      
      try {
        const response = await fetch(`${this.backendUrl}/api/bot/init`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal
        });
        
        cleanup();

        console.log(`📦 FRONTEND: Response status: ${response.status}`);

        if (!response.ok) {
          let errorData;
          try {
            errorData = await response.json();
          } catch (e) {
            errorData = { error: response.statusText };
          }
          console.error('Backend error response:', errorData);
          throw new Error(`Init failed: ${response.statusText} - ${errorData.error || 'Unknown error'}`);
        }

        const data = await response.json();
        this.isConnected = true;
        this.botReady = true;
        this.setState(BOT_STATES.READY);
        
        console.log('✅ FRONTEND: Bot initialized:', data.message);
        console.log('✅ Browser should now be visible on your desktop');
        console.log('═══════════════════════════════════════\n');
        return data;
      } catch (error) {
        cleanup();
        throw error;
      }
    } catch (error) {
      console.error('\n❌ ========== CRITICAL ERROR ==========');
      console.error('❌ FRONTEND Init error:', error.message);
      console.error('Error details:', error);
      console.error('❌ =====================================\n');
      
      this.setState(BOT_STATES.CRASHED);
      throw error;
    }
  }

  /**
   * Execute a trade (strict mode - fails if backend unavailable)
   * Includes automatic retry logic for transient failures
   */
  async executeTrade(direction, symbol, tradeSize = 3, expirySeconds = 300, accountType = 'demo') {
    let tradeId = null;
    
    try {
      if (!this.isOperational()) {
        await this.initialize();
      }

      console.log(`📊 Sending trade request: ${symbol} ${direction} ${tradeSize}% (${accountType} account)`);
      
      // Log trade attempt
      const tradeLog = this.tradeHistory.logTrade({
        direction,
        symbol,
        tradeSize,
        confidence: 1.0, // executeTrade doesn't have confidence, default to 1.0
        accountType,
        status: 'pending'
      });
      tradeId = tradeLog.id;
      
      // Execute with automatic retry logic
      const result = await this.retryManager.executeWithTracking(
        async () => {
          const { controller, cleanup } = this._createAbortController(
            this.options.tradeTimeout,
            'execute_trade'
          );

          try {
            const response = await fetch(`${this.backendUrl}/api/bot/execute-trade`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                direction,
                symbol,
                tradeSize,
                expirySeconds,
                accountType
              }),
              signal: controller.signal
            });

            cleanup();

            if (!response.ok) {
              const error = await response.json();
              throw new Error(error.error || 'Trade execution failed');
            }

            return await response.json();
          } catch (error) {
            cleanup();
            throw error;
          }
        },
        `executeTrade(${symbol} ${direction})`,
        { tradeId }
      );

      // Update trade history with retry tracking
      this.tradeHistory.updateWithRetryInfo(tradeId, {
        attempts: result.attempts,
        retries: result.retries,
        duration: result.duration
      });

      if (result.success) {
        // Mark as executed with backend response
        this.tradeHistory.markTradeExecuted(tradeId, result.result);
        
        console.log('✅ Trade executed:', result.result.result);
        console.log(`[TradeHistoryManager] Trade ID: ${tradeId} (${result.attempts} attempt${result.attempts > 1 ? 's' : ''})`);
        return { ...result.result.result, tradeId };
      } else {
        // Mark as failed
        this.tradeHistory.markTradeFailed(tradeId, result.error);
        throw new Error(result.error || 'Trade execution failed after all retries');
      }
    } catch (error) {
      console.error('Trade error:', error);
      throw error;
    }
  }

  /**
   * Process a trading signal (strict mode - fails if backend unavailable)
   * Includes automatic retry logic for transient failures
   */
  async processSignal(signal, accountType = 'demo') {
    let tradeId = null;
    
    try {
      console.log('\n════════════════════════════════════════════════════════════');
      console.log('[PuppeteerBotClient] 🚀 processSignal STARTED');
      console.log('[PuppeteerBotClient]    Signal payload:', JSON.stringify(signal, null, 2));
      
      if (!this.isOperational()) {
        console.warn('[PuppeteerBotClient] ⚠️  Bot not initialized, attempting initialization first...');
        await this.initialize();
      }

      const { symbol, direction, tradeDirection, confidence, durationMs, expiresAt } = signal;
      
      console.log('[PuppeteerBotClient] ✅ Signal destructured');
      console.log('[PuppeteerBotClient]    - Original Symbol:', symbol);
      
      const binanceFormattedSymbol = this._convertSymbolToBinanceFormat(symbol);
      console.log('[PuppeteerBotClient]    - Converted Symbol (for backend):', binanceFormattedSymbol);
      console.log('[PuppeteerBotClient]    - Direction:', direction);
      console.log('[PuppeteerBotClient]    - Trade Direction:', tradeDirection);
      console.log('[PuppeteerBotClient]    - Confidence:', (confidence * 100).toFixed(1) + '%');
      console.log('[PuppeteerBotClient]    - Account:', accountType);
      
      // Log signal trade attempt
      const tradeLog = this.tradeHistory.logTrade({
        direction: tradeDirection || direction,
        symbol: binanceFormattedSymbol,
        tradeSize: 3,
        confidence: confidence || 0.5,
        accountType,
        status: 'pending'
      });
      tradeId = tradeLog.id;
      
      // Calculate trade duration in seconds
      const durationSeconds = durationMs ? Math.round(durationMs / 1000) : 300; // Default 5 minutes
      console.log('[PuppeteerBotClient] ⏱️  Duration:', durationSeconds + 's');
      console.log('[PuppeteerBotClient] ⏰ Expires:', new Date(expiresAt).toLocaleTimeString());
      
      // Prepare request body
      const requestBody = {
        symbol: binanceFormattedSymbol,
        direction: tradeDirection || direction,
        confidence,
        durationSeconds,
        expiresAt,
        accountType
      };
      
      console.log('[PuppeteerBotClient] 📤 Prepared request body:');
      console.log('[PuppeteerBotClient]', JSON.stringify(requestBody, null, 2));
      
      // CRITICAL: Verify bot is ready on backend before sending signal
      console.log('[PuppeteerBotClient] ⏳ Verifying bot readiness on backend...');
      try {
        await this.verifyBotReady();
        console.log('[PuppeteerBotClient] ✅ Bot is ready, proceeding with signal...');
      } catch (verifyError) {
        console.error('[PuppeteerBotClient] ⚠️  Bot not ready verification failed:');
        throw verifyError;
      }
      
      // Send signal to backend with automatic retry logic
      const url = `${this.backendUrl}/api/bot/signal`;
      console.log('[PuppeteerBotClient] 📡 POSTING to backend:', url);
      
      const result = await this.retryManager.executeWithTracking(
        async () => {
          const { controller, cleanup } = this._createAbortController(
            this.options.tradeTimeout,
            'process_signal'
          );

          try {
            const response = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(requestBody),
              signal: controller.signal
            });

            cleanup();

            console.log('[PuppeteerBotClient] 📥 BACKEND RESPONSE STATUS:', response.status);
            console.log('[PuppeteerBotClient] 📥 Response OK:', response.ok);

            if (!response.ok) {
              const error = await response.json();
              console.error('[PuppeteerBotClient] ❌ BACKEND ERROR RESPONSE:');
              console.error('[PuppeteerBotClient]', JSON.stringify(error, null, 2));
              throw new Error(error.error || 'Signal processing failed');
            }

            return await response.json();
          } catch (error) {
            cleanup();
            throw error;
          }
        },
        `processSignal(${symbol} ${tradeDirection || direction})`,
        { tradeId }
      );

      // Update trade history with retry tracking
      this.tradeHistory.updateWithRetryInfo(tradeId, {
        attempts: result.attempts,
        retries: result.retries,
        duration: result.duration
      });

      if (result.success) {
        // Mark as executed with backend response
        this.tradeHistory.markTradeExecuted(tradeId, result.result);
        
        console.log('[PuppeteerBotClient] ✅ SIGNAL SUCCESSFULLY SENT TO BACKEND!');
        console.log('[PuppeteerBotClient]    Backend response:', JSON.stringify(result.result, null, 2));
        console.log(`[PuppeteerBotClient] 📝 Trade ID: ${tradeId} (${result.attempts} attempt${result.attempts > 1 ? 's' : ''})`);
        console.log('════════════════════════════════════════════════════════════\n');
        return { ...result.result, tradeId };
      } else {
        // Mark as failed
        this.tradeHistory.markTradeFailed(tradeId, result.error);
        throw new Error(result.error || 'Signal processing failed after all retries');
      }
    } catch (error) {
      console.error('\n❌ ════════════════════════════════════════════════════════════');
      console.error('[PuppeteerBotClient] ❌ SIGNAL PROCESSING FAILED!');
      console.error('[PuppeteerBotClient]    Error:', error.message);
      console.error('[PuppeteerBotClient]    Stack:', error.stack);
      console.error('════════════════════════════════════════════════════════════\n');
      throw error;
    }
  }

  /**
   * Attempt automatic recovery with exponential backoff
   */
  async attemptRecovery(reason) {
    try {
      // Check max attempts first
      if (this.recoveryAttempts >= this.options.maxRecoveryAttempts) {
        const error = new Error(
          `Max recovery attempts (${this.options.maxRecoveryAttempts}) exceeded. Please reinitialize manually.`
        );
        console.error('[PuppeteerBotClient] ❌ MAX RECOVERY ATTEMPTS EXCEEDED');
        
        // Call failure callback
        if (this.recoveryFailedCallback) {
          console.log('[PuppeteerBotClient] 🔔 Calling recovery failed callback...');
          try {
            this.recoveryFailedCallback(error);
          } catch (callbackError) {
            console.error('[PuppeteerBotClient] ⚠️ Recovery callback error:', callbackError.message);
          }
        }
        throw error;
      }
      
      // Calculate exponential backoff delay
      const now = Date.now();
      const exponentialDelay = this.options.recoveryDelayMs * 
        Math.pow(this.options.recoveryBackoffMultiplier, this.recoveryAttempts);
      const timeSinceLastRecovery = this.lastRecoveryTime ? now - this.lastRecoveryTime : Infinity;
      
      if (timeSinceLastRecovery < exponentialDelay) {
        const waitTime = Math.ceil(exponentialDelay - timeSinceLastRecovery);
        throw new Error(
          `Recovery throttled. Last attempt was ${timeSinceLastRecovery}ms ago. ` +
          `Waiting ${waitTime}ms (exponential backoff)...`
        );
      }
      
      this.recoveryAttempts++;
      this.lastRecoveryTime = now;
      this.setState(BOT_STATES.RECOVERING);
      
      const delay = Math.ceil(exponentialDelay);
      console.warn(
        `[PuppeteerBotClient] 🔄 ATTEMPTING AUTO-RECOVERY ` +
        `(Attempt ${this.recoveryAttempts}/${this.options.maxRecoveryAttempts}, delay=${delay}ms): ${reason}...`
      );
      
      await this.initialize();
      
      // Reset recovery counters on successful recovery
      this.recoveryAttempts = 0;
      this.lastRecoveryTime = null;
      
      console.log('[PuppeteerBotClient] ✅ AUTO-RECOVERY SUCCESSFUL!');
      
      // Call recovery success callback if registered
      if (this.recoverySuccessCallback) {
        console.log('[PuppeteerBotClient] 🔔 Calling recovery success callback...');
        try {
          this.recoverySuccessCallback();
        } catch (callbackError) {
          console.error('[PuppeteerBotClient] ⚠️ Recovery callback error:', callbackError.message);
        }
      }
      
      return true;
    } catch (error) {
      console.error('[PuppeteerBotClient] ❌ AUTO-RECOVERY FAILED:', error.message);
      throw error;
    }
  }

  /**
   * Check if backend bot controller is actually initialized
   * (Not just the connection, but the actual bot instance)
   * AUTO-RECOVERS if bot is detected as unhealthy
   */
  async verifyBotReady() {
    try {
      const { controller, cleanup } = this._createAbortController(
        this.options.healthCheckTimeout,
        'health_check_verify'
      );

      try {
        const response = await fetch(`${this.backendUrl}/api/health`, {
          signal: controller.signal
        });
        const health = await response.json();
        
        cleanup();

        console.log('[PuppeteerBotClient] 🏥 Bot Health Check:');
        console.log('[PuppeteerBotClient]    - Backend alive:', health.status === 'ok');
        console.log('[PuppeteerBotClient]    - Bot exists:', health.botExists);
        console.log('[PuppeteerBotClient]    - Bot status:', health.botStatus);
        console.log('[PuppeteerBotClient]    - Bot healthy:', health.botHealthy);
        
        if (health.details?.error) {
          console.warn('[PuppeteerBotClient]    - Details:', health.details.error);
        }
        
        // Bot doesn't exist at all - attempt to reinitialize
        if (!health.botExists) {
          console.error('[PuppeteerBotClient] ❌ Bot controller not initialized on backend!');
          return await this.attemptRecovery('Bot not initialized - reinitializing...');
        }
        
        // Bot exists but is crashed - attempt to reinitialize
        if (health.botStatus === 'crashed') {
          console.error('[PuppeteerBotClient] ❌ Bot has crashed (Puppeteer browser disconnected)!');
          return await this.attemptRecovery('Bot crashed - attempting restart...');
        }
        
        // Bot exists but isn't healthy - attempt to reinitialize
        if (!health.botHealthy) {
          console.warn('[PuppeteerBotClient] ⚠️  Bot exists but is not healthy');
          console.warn('[PuppeteerBotClient]    - Status:', health.botStatus);
          return await this.attemptRecovery('Bot not healthy - reinitializing...');
        }
        
        // All good!
        console.log('[PuppeteerBotClient] ✅ Bot is healthy and ready!');
        this.botReady = true;
        return true;
      } catch (error) {
        cleanup();
        throw error;
      }
    } catch (error) {
      console.error('[PuppeteerBotClient] ❌ Bot ready verification failed:', error.message);
      throw error;
    }
  }

  /**
   * Get account balance
   */
  async getAccountBalance() {
    try {
      if (!this.isConnected) {
        await this.initialize();
      }

      const response = await fetch(`${this.backendUrl}/api/bot/balance`, {
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) {
        throw new Error('Failed to get balance');
      }

      const data = await response.json();
      return data.balance || 1000;
    } catch (error) {
      console.warn('Balance fetch error:', error);
      return 1000; // Default balance
    }
  }

  /**
   * Get available currencies
   */
  async getAvailableCurrencies() {
    try {
      if (!this.isConnected) {
        await this.initialize();
      }

      const response = await fetch(`${this.backendUrl}/api/bot/currencies`, {
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) {
        throw new Error('Failed to get currencies');
      }

      const data = await response.json();
      return data.currencies || ['EUR/USD', 'GBP/USD', 'USD/JPY'];
    } catch (error) {
      console.warn('Currencies fetch error:', error);
      return ['EUR/USD', 'GBP/USD', 'USD/JPY'];
    }
  }

  /**
   * Get bot status
   */
  async getStatus() {
    try {
      const response = await fetch(`${this.backendUrl}/api/bot/status`, {
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) {
        throw new Error('Failed to get status');
      }

      return await response.json();
    } catch (error) {
      console.warn('Status check error:', error);
      return { status: 'unknown', initialized: false };
    }
  }

  /**
   * Close the bot and cleanup resources
   */
  async close() {
    try {
      console.log('[PuppeteerBotClient] 🛑 Closing bot and cleaning up resources...');
      
      const { controller, cleanup } = this._createAbortController(
        this.options.connectionTimeout,
        'close_bot'
      );

      try {
        const response = await fetch(`${this.backendUrl}/api/bot/close`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal
        });

        cleanup();

        if (response.ok) {
          console.log('✅ Backend bot closed successfully');
        }
      } catch (error) {
        cleanup();
        console.warn('Error closing backend bot:', error.message);
      }

      // Cleanup local resources
      await this._cleanupLocalResources();
      
      // Update state
      this.isConnected = false;
      this.botReady = false;
      this.setState(BOT_STATES.DISCONNECTED);
      
      console.log('✅ Bot closed and resources cleaned up');
    } catch (error) {
      console.error('[PuppeteerBotClient] ❌ Error during close:', error.message);
    }
  }

  /**
   * Cleanup all active requests and timers
   */
  async _cleanupLocalResources() {
    try {
      console.log('[PuppeteerBotClient] 🧹 Cleaning up local resources...');
      
      // Abort all pending requests
      this.abortControllers.forEach((item) => {
        try {
          item.controller.abort();
          clearTimeout(item.timeoutId);
        } catch (error) {
          console.warn('[PuppeteerBotClient] Error aborting request:', error.message);
        }
      });
      this.abortControllers.clear();
      
      // Clear any pending cleanup timers
      if (this.cleanup_timeout) {
        clearTimeout(this.cleanup_timeout);
        this.cleanup_timeout = null;
      }
      
      console.log('[PuppeteerBotClient] ✅ Local resources cleaned up');
    } catch (error) {
      console.error('[PuppeteerBotClient] ❌ Error during local cleanup:', error.message);
    }
  }

  /**
   * Cleanup resources and disconnect connection manager
   */
  destroy() {
    try {
      // Cleanup connection manager
      if (this.connectionManager) {
        this.connectionManager.destroy();
        this.connectionManager = null;
      }

      // Abort all pending requests
      this.abortControllers.forEach(item => {
        try {
          item.controller.abort();
          clearTimeout(item.timeoutId);
        } catch (error) {
          console.warn('[PuppeteerBotClient] Error aborting request:', error.message);
        }
      });
      this.abortControllers.clear();

      // Clear any pending cleanup timers
      if (this.cleanup_timeout) {
        clearTimeout(this.cleanup_timeout);
        this.cleanup_timeout = null;
      }

      this.setState(BOT_STATES.DISCONNECTED);
      console.log('[PuppeteerBotClient] ✅ Bot and connection manager destroyed');
    } catch (error) {
      console.error('[PuppeteerBotClient] ❌ Error during cleanup:', error.message);
    }
  }

  /**
   * Reset recovery attempt counters (useful after manual reinit)
   */
  resetRecoveryCounters() {
    this.recoveryAttempts = 0;
    this.lastRecoveryTime = null;
    this.setState(BOT_STATES.CONNECTED);
    console.log('[PuppeteerBotClient] 🔄 Recovery counters reset');
  }

  /**
   * Get diagnostic info for debugging
   */
  getDiagnostics() {
    return {
      state: this.state,
      isConnected: this.isConnected,
      botReady: this.botReady,
      isOperational: this.isOperational(),
      recoveryAttempts: this.recoveryAttempts,
      lastRecoveryTime: this.lastRecoveryTime ? new Date(this.lastRecoveryTime).toISOString() : null,
      pendingRequests: this.abortControllers.size,
      tradeHistorySize: this.tradeHistory.getAllTrades().length,
      timeouts: this.options,
      connectionManager: this.getConnectionStatus()
    };
  }

  /**
   * Get comprehensive connection status
   */
  getConnectionStatus() {
    if (!this.connectionManager) {
      return { status: 'manager_not_initialized' };
    }
    return this.connectionManager.getStatus();
  }

  // ════════════════════════════════════════════════════════════
  // Trade History & Analytics Methods
  // ════════════════════════════════════════════════════════════

  /**
   * Get all trades from history
   */
  getTradeHistory() {
    return this.tradeHistory.getAllTrades();
  }

  /**
   * Get a specific trade by ID
   */
  getTradeById(tradeId) {
    return this.tradeHistory.getTradeById(tradeId);
  }

  /**
   * Get recent trades
   */
  getRecentTrades(count = 10) {
    return this.tradeHistory.getRecentTrades(count);
  }

  /**
   * Filter trades by criteria
   */
  filterTrades(criteria = {}) {
    return this.tradeHistory.filterTrades(criteria);
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats(criteria = {}) {
    return this.tradeHistory.getPerformanceStats(criteria);
  }

  /**
   * Get per-symbol statistics
   */
  getSymbolStats() {
    return this.tradeHistory.getSymbolStats();
  }

  /**
   * Get direction-based statistics (BUY vs SELL)
   */
  getDirectionStats() {
    return this.tradeHistory.getDirectionStats();
  }

  /**
   * Export trade history as JSON
   */
  exportTradesJSON() {
    return this.tradeHistory.exportAsJSON();
  }

  /**
   * Export trade history as CSV
   */
  exportTradesCSV() {
    return this.tradeHistory.exportAsCSV();
  }

  /**
   * Import trades from JSON
   */
  importTradesJSON(jsonString) {
    return this.tradeHistory.importFromJSON(jsonString);
  }

  /**
   * Close a trade with result
   */
  closeTradeWithResult(tradeId, result, profitLoss, profitLossPercent = 0) {
    return this.tradeHistory.closeTradeWithResult(tradeId, result, profitLoss, profitLossPercent);
  }

  /**
   * Get trade history summary
   */
  getTradeHistorySummary() {
    return this.tradeHistory.getSummary();
  }

  /**
   * Clear trade history
   */
  clearTradeHistory() {
    return this.tradeHistory.clearHistory();
  }

  // ==========================================
  // Retry Logic Methods (NEW)
  // ==========================================

  /**
   * Get retry statistics
   */
  getRetryStats() {
    return {
      retryManager: this.retryManager.getStats(),
      tradeHistory: this.tradeHistory.getRetryStats()
    };
  }

  /**
   * Get retry information for a specific trade
   */
  getTradeRetryInfo(tradeId) {
    const trade = this.tradeHistory.trades.find(t => t.id === tradeId);
    if (!trade) {
      return null;
    }
    
    return {
      id: trade.id,
      attempts: trade.attempts,
      retries: trade.retries,
      retryDetails: trade.retryDetails,
      duration: trade.retryDuration,
      error: trade.retryError
    };
  }

  /**
   * Get trades that required retries
   */
  getRetriedTrades() {
    return this.tradeHistory.trades.filter(t => t.retries > 0);
  }

  /**
   * Get summary of retry performance
   */
  getRetryPerformanceSummary() {
    const stats = this.tradeHistory.getRetryStats();
    return `
📊 Retry Performance Summary:
   Total Retries: ${stats.totalRetries}
   Trades Requiring Retries: ${stats.retriedTrades} (${stats.retriedPercent})
   Trades with Multiple Attempts: ${stats.tradesWithMultipleAttempts}
   Avg Retries per Trade: ${stats.avgRetriesPerTrade}
   
   Retries by Error Type:
${Object.entries(stats.retrysByReason)
  .map(([category, count]) => `     - ${category}: ${count}`)
  .join('\n')}
    `.trim();
  }

  /**
   * Update retry manager configuration
   */
  updateRetryConfig(options = {}) {
    if (options.maxTransientRetries !== undefined) {
      this.retryManager.config.maxTransientRetries = options.maxTransientRetries;
    }
    if (options.maxPermanentRetries !== undefined) {
      this.retryManager.config.maxPermanentRetries = options.maxPermanentRetries;
    }
    if (options.verbose !== undefined) {
      this.retryManager.config.verbose = options.verbose;
    }
    
    console.log('[PuppeteerBotClient] ✅ Retry configuration updated:', this.retryManager.config);
    return this.retryManager.config;
  }

  /**
   * Reset retry statistics
   */
  resetRetryStats() {
    this.retryManager.resetStats();
    console.log('[PuppeteerBotClient] 🔄 Retry statistics reset');
  }

  /**
   * Check if an error is transient (can be retried)
   */
  isTransientError(error) {
    return this.retryManager.isTransientError(error);
  }

  /**
   * Check if an error is permanent (won't be retried)
   */
  isPermanentError(error) {
    return this.retryManager.isPermanentError(error);
  }

  /**
   * Execute trade using coordinates
   * Sends currency and button coordinates to backend for automation
   */
  async executeTradeWithCoordinates(currencyCoords, buttonCoords, tradeSize = 3, expirySeconds = 300) {
    try {
      if (!this.isOperational()) {
        await this.initialize();
      }

      console.log(`📍 Sending coordinate-based trade request: currency(${currencyCoords.x},${currencyCoords.y}) button(${buttonCoords.x},${buttonCoords.y})`);
      
      const { controller, cleanup } = this._createAbortController(
        this.options.tradeTimeout,
        'execute_trade_coordinates'
      );

      try {
        const response = await fetch(`${this.backendUrl}/api/bot/execute-trade-coordinates`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currencyCoordinates: currencyCoords,
            buttonCoordinates: buttonCoords,
            tradeSize,
            expirySeconds
          }),
          signal: controller.signal
        });

        cleanup();

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'Coordinate trade execution failed');
        }

        const result = await response.json();
        console.log('✅ Coordinate-based trade executed:', result);
        return result;
      } catch (error) {
        cleanup();
        throw error;
      }
    } catch (error) {
      console.error('Coordinate trade error:', error);
      throw error;
    }
  }

  /**
   * Click on coordinates
   * Generic method to click at specific x,y coordinates
   */
  async clickCoordinates(x, y, description = '') {
    try {
      if (!this.isOperational()) {
        await this.initialize();
      }

      console.log(`🖱️  Clicking coordinates (${x}, ${y})${description ? ': ' + description : ''}`);
      
      const { controller, cleanup } = this._createAbortController(
        this.options.tradeTimeout,
        'click_coordinates'
      );

      try {
        const response = await fetch(`${this.backendUrl}/api/bot/click`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ x, y, description }),
          signal: controller.signal
        });

        cleanup();

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'Click failed');
        }

        const result = await response.json();
        console.log('✅ Click executed:', result);
        return result;
      } catch (error) {
        cleanup();
        throw error;
      }
    } catch (error) {
      console.error('Click error:', error);
      throw error;
    }
  }
}

/**
 * Setup automatic cleanup on page unload
 */
export const setupCleanup = (botInstance) => {
  if (typeof window === 'undefined') return;
  
  const cleanup = async () => {
    if (botInstance && botInstance.isConnected) {
      console.log('[PuppeteerBotClient] 🧹 Page unload detected, closing bot...');
      await botInstance.close();
    }
  };

  window.addEventListener('beforeunload', cleanup);
  window.addEventListener('unload', cleanup);

  // Also cleanup on visibility change
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && botInstance && botInstance.isConnected) {
      console.warn('[PuppeteerBotClient] ⚠️ Page hidden, consider closing bot');
    }
  });
};