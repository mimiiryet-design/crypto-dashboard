/**
 * Bot Control Service
 * Bridges the IQCentTradingPanel UI events with the backend Puppeteer bot
 * Listens for bot-control events and communicates with backend API
 */

import { TradeHistoryManager } from './TradeHistoryManager.js';
import { SignalThrottleQueue } from './SignalThrottleQueue.js';

class BotControlService {
  constructor() {
    console.log('🚀 [BotControlService] STARTING INITIALIZATION...');
    this.isInitializing = false;
    this.isInitialized = false;
    this.listeners = new Set();
    
    // 🔧 FIXED: Add request throttling to prevent overlapping fetches
    this.isFetchingHistory = false;
    this.lastHistoryFetchTime = 0;
    this.historyFetchCooldown = 2000; // Min 2 seconds between fetches
    
    // 🔧 Currency switching delay mechanism (100ms between currency changes)
    this.lastTradedCurrency = null;
    this.lastTradeTime = 0;
    this.currencySwitchDelay = 25; // 25ms delay between currency switches (75% reduction for scalp trading)
    
    // 🔧 FIXED: Signal queue to prevent loss when backend is temporarily unavailable
    this.signalQueue = [];
    this.isProcessingQueue = false;
    this.backendConnectionStatus = true;
    this.lastConnectionCheckTime = 0;
    this.connectionCheckInterval = 5000; // Check every 5 seconds
    
    // 🚀 NEW: Signal throttle queue to prevent bot overload
    // Processes signals sequentially with 30ms minimum delay between signals
    this.signalThrottleQueue = new SignalThrottleQueue({
      minDelayBetweenSignals: 30, // 30ms minimum between signals (optimized for forex scalping)
      maxQueueSize: 200,
      onSignalProcessed: (stats) => {
        console.log(`✅ [BotControlService] Signal processed. Queue: ${stats.remainingInQueue}, Wait: ${stats.waitTimeMs}ms`);
      },
      onSignalFailed: (error) => {
        console.error(`❌ [BotControlService] Signal failed after ${error.attempts} attempts: ${error.error}`);
        this.notifyListeners({
          type: 'signal-error',
          success: false,
          message: `Signal failed: ${error.error}`
        });
      },
      onQueueUpdated: (stats) => {
        if (stats.queueSize > 0) {
          console.log(`📊 [SignalThrottleQueue] Queue status: ${stats.queueSize} signals, avg wait: ${stats.averageWaitTimeMs}ms`);
        }
      }
    });
    
    // OPTION 3: Initialize TradeHistoryManager for trade logging and result tracking
    this.tradeHistoryManager = new TradeHistoryManager({
      enableLocalStorage: true,
      enablePersistence: true
    });
    console.log('📝 [BotControlService] TradeHistoryManager initialized');
    
    console.log('🎯 [BotControlService] Constructor called - initializing...');
    this.setupEventListeners();
    this.startQueueProcessor(); // Start background signal queue processor
    this.startSignalThrottleProcessor(); // Start throttle queue processor
    console.log('✅ [BotControlService] Constructor complete - ready to process signals!');
    console.log('📻 [BotControlService] Listening for: iqcent-signal, bot-control, infinite-monitor-signal');
  }

  /**
   * Setup event listeners for bot control and signals
   */
  setupEventListeners() {
    console.log('🔧 [BotControlService] Setting up event listeners...');
    
    // Listen for bot control events (Start/Stop)
    window.addEventListener('bot-control', async (event) => {
      console.log('🎯 [LISTENER] bot-control event caught:', event.detail);
      try {
        await this.handleBotControl(event);
      } catch (error) {
        console.error('❌ [BotControlService] Uncaught error in bot-control handler:', error);
      }
    });

    // Listen for trading signals (Manual trades or auto signals)
    const iqcentSignalListener = async (event) => {
      console.log('🎯 [LISTENER] iqcent-signal event caught at', new Date().toLocaleTimeString());
      console.log('   Detail:', JSON.stringify(event.detail, null, 2));
      try {
        await this.handleIQCentSignal(event);
      } catch (error) {
        console.error('❌ [BotControlService] Uncaught error in iqcent-signal handler:', error);
      }
    };
    window.addEventListener('iqcent-signal', iqcentSignalListener);
    console.log('✅ [BotControlService] iqcent-signal listener registered');

    // 🚀 INTEGRATION: Listen for Infinite Monitor signals
    window.addEventListener('infinite-monitor-signal', async (event) => {
      console.log('🎯 [LISTENER] infinite-monitor-signal event caught');
      try {
        await this.handleInfiniteMonitorSignal(event);
      } catch (error) {
        console.error('❌ [BotControlService] Uncaught error in infinite-monitor-signal handler:', error);
      }
    });

    console.log('✅ [BotControlService] Event listeners initialized successfully!');
  }

  /**
   * Start background queue processor for pending signals
   * Ensures signals are retried if backend is temporarily unavailable
   */
  startQueueProcessor() {
    setInterval(async () => {
      if (this.signalQueue.length > 0 && !this.isProcessingQueue) {
        console.log(`🔄 [SignalQueue] Processing ${this.signalQueue.length} queued signals`);
        this.isProcessingQueue = true;
        
        while (this.signalQueue.length > 0) {
          const queuedSignal = this.signalQueue[0]; // Peek at first signal
          
          try {
            console.log(`📤 [SignalQueue] Retrying signal: ${queuedSignal.signal.symbol} ${queuedSignal.signal.direction.toUpperCase()}`);
            await this.sendSignalToBackend(queuedSignal.signal);
            
            // Signal processed successfully, remove from queue
            this.signalQueue.shift();
            console.log(`✅ [SignalQueue] Signal sent successfully, removed from queue (${this.signalQueue.length} remaining)`);
          } catch (error) {
            console.warn(`⚠️  [SignalQueue] Failed to send signal: ${error.message}. Will retry later.`);
            
            // Increment retry count
            queuedSignal.retryCount = (queuedSignal.retryCount || 0) + 1;
            
            // Give up after 5 retries (occurs every ~10 seconds = ~50 seconds max)
            if (queuedSignal.retryCount > 5) {
              console.error(`❌ [SignalQueue] Giving up on signal after ${queuedSignal.retryCount} retries`);
              this.signalQueue.shift();
            }
            break; // Stop processing and wait for next interval
          }
        }
        
        this.isProcessingQueue = false;
      }
    }, 10000); // Check every 10 seconds
  }

  /**
   * Start signal throttle queue processor
   * Processes queued signals sequentially with rate limiting
   * Prevents the bot from being overwhelmed by rapid signals
   */
  startSignalThrottleProcessor() {
    this.isProcessingThrottledSignal = false;
    setInterval(async () => {
      if (this.signalThrottleQueue.getSize() > 0 && !this.isProcessingThrottledSignal) {
        console.log(`📊 [BotControlService] Throttle queue has ${this.signalThrottleQueue.getSize()} signals, processing...`);
        this.isProcessingThrottledSignal = true;
        try {
          await this.processThrottledSignals();
        } finally {
          this.isProcessingThrottledSignal = false;
        }
      }
    }, 1000); // Check every 1 second
  }

  /**
   * Process throttled signals from the queue
   * Takes the first signal and sends it to backend
   */
  async processThrottledSignals() {
    if (this.signalThrottleQueue.getSize() === 0) {
      return;
    }

    // Get queue stats to see what's pending
    const stats = this.signalThrottleQueue.getQueueStats();
    if (stats.nextSignal) {
      console.log(`🎯 [BotControlService] Processing throttled signal: ${stats.nextSignal.symbol} ${stats.nextSignal.direction.toUpperCase()} (queue size: ${stats.queueSize})`);
      
      try {
        // Pop and process the first signal from throttle queue
        const firstQueueItem = this.signalThrottleQueue.peekFirst();
        if (firstQueueItem) {
          const signal = firstQueueItem.signal;
          
          // Send to backend
          const data = await this.sendSignalToBackend(signal);
          
          console.log(`✅ [BotControlService] Throttled signal sent successfully: ${signal.symbol} ${signal.direction.toUpperCase()}`);
          
          // Update currency tracking
          this.lastTradedCurrency = signal.symbol;
          this.lastTradeTime = Date.now();
          
          // Remove from throttle queue
          this.signalThrottleQueue.dequeueFirst();
          
          // Log trade
          if (this.tradeHistoryManager) {
            const backendTradeId = data.result?.tradeId;
            const tradeData = {
              direction: data.result?.direction?.toUpperCase() || signal.direction.toUpperCase(),
              symbol: data.result?.tradingPair || signal.symbol,
              tradeSize: 3,
              confidence: signal.confidence || 0.5,
              status: 'executed',
              accountType: signal.accountType || 'demo',
              backendTradeId: backendTradeId,
              backendResponse: data.result
            };
            
            this.tradeHistoryManager.logTrade(tradeData);
          }
          
          // Notify listeners
          this.notifyListeners({
            type: 'signal-processed',
            success: true,
            signal: signal,
            result: data.result,
            throttled: true
          });
        }
      } catch (error) {
        console.error(`❌ [BotControlService] Error processing throttled signal: ${error.message}`);
        
        // The signal will be retried by the throttle queue's internal retry logic
        // or eventually removed if it expires
      }
    }
  }

  /**
   * Check if backend is currently connected
   */
  async checkBackendConnection() {
    const now = Date.now();
    
    // Don't check too frequently
    if (now - this.lastConnectionCheckTime < this.connectionCheckInterval) {
      return this.backendConnectionStatus;
    }
    
    this.lastConnectionCheckTime = now;
    
    try {
      const response = await fetch('/api/health', {
        method: 'GET',
        timeout: 2000
      });
      
      this.backendConnectionStatus = response.ok;
      if (!response.ok) {
        console.warn(`⚠️  [BotControlService] Backend health check failed: ${response.status}`);
      }
      return this.backendConnectionStatus;
    } catch (error) {
      console.warn(`⚠️  [BotControlService] Cannot reach backend: ${error.message}`);
      this.backendConnectionStatus = false;
      return false;
    }
  }

  /**
   * Internal method to send signal to backend with proper error handling
   */
  async sendSignalToBackend(signal, durationSeconds = null) {
    // Verify backend is available
    const isConnected = await this.checkBackendConnection();
    if (!isConnected) {
      throw new Error('Backend is not currently available');
    }

    // Use provided duration or calculate it
    let duration = durationSeconds;
    if (!duration) {
      if (signal.durationSeconds && signal.timeWindowTier) {
        duration = signal.durationSeconds;
      } else {
        const calculatedDuration = this.calculateFallbackDuration(signal.confidence || 0.5);
        duration = this.snapToAvailableDuration(calculatedDuration);
      }
    }

    const requestBody = {
      symbol: signal.symbol,
      direction: signal.direction,
      confidence: signal.confidence || 0.5,
      durationSeconds: duration,
      expiresAt: signal.expiresAt || new Date(Date.now() + duration * 1000).toISOString(),
      accountType: signal.accountType || 'demo',
      timeWindowTier: signal.timeWindowTier,
      timeWindowReason: signal.timeWindowReason,
      tradeVariant: signal.tradeVariant || 'OTC'
    };

    const backendUrl = '/api/bot/signal';
    
    try {
      const response = await fetch(backendUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        let errorDetail = '';
        try {
          const errorData = await response.json();
          errorDetail = errorData.error || errorData.message || JSON.stringify(errorData);
        } catch (e) {
          errorDetail = await response.text() || 'No error details';
        }
        throw new Error(`HTTP ${response.status}: ${errorDetail}`);
      }

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error(`Invalid response content-type: ${contentType}`);
      }

      const responseText = await response.text();
      if (!responseText) {
        throw new Error('Empty response from backend');
      }

      const data = JSON.parse(responseText);

      if (!data.success) {
        throw new Error(`Backend reported error: ${data.error || data.message}`);
      }

      return data;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Handle bot start/stop control events
   */
  async handleBotControl(event) {
    const { action, timestamp } = event.detail;
    console.log(`\n📡 [BotControlService] Bot Control Event Received`);
    console.log(`   Action: ${action}`);
    console.log(`   Timestamp: ${timestamp}`);

    try {
      if (action === 'enable') {
        await this.startBot();
      } else if (action === 'disable') {
        await this.stopBot();
      }
    } catch (error) {
      console.error('[BotControlService] Error handling bot control:', error);
      this.notifyListeners({
        type: 'bot-control-error',
        message: error.message,
        action
      });
    }
  }

  /**
   * Start the bot (enable trading mode)
   * This does NOT launch the browser - browser is auto-launched on backend startup
   * This just "arms" the bot to accept trading signals
   */
  async startBot() {
    console.log('\n🚀 [BotControlService] Attempting to START bot (enable trading mode)...');

    if (this.isInitialized) {
      console.log('⚠️  Bot already armed for trading');
      this.notifyListeners({
        type: 'bot-status',
        status: 'already-running',
        message: 'Bot is already armed and ready for trading'
      });
      return;
    }

    if (this.isInitializing) {
      console.log('⏳ Bot is already being armed...');
      return;
    }

    this.isInitializing = true;

    try {
      // First, try /api/bot/enable to check if bot is ready
      console.log('[BotControlService] Checking if backend bot is initialized...');
      const enableResponse = await fetch('/api/bot/enable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });

      console.log('[BotControlService] Enable response status:', enableResponse.status);

      if (enableResponse.ok) {
        // Bot is already running, just enable it
        const data = await enableResponse.json();
        if (data.success) {
          console.log('✅ [BotControlService] Bot already initialized and enabled!');
          this.isInitialized = true;
          this.notifyListeners({
            type: 'bot-status',
            status: 'enabled',
            message: 'Bot armed - ready for trading signals'
          });
          return;
        }
      }

      // If enable failed with 400, bot needs initialization
      if (enableResponse.status === 400) {
        console.warn('⚠️  Bot not initialized. Attempting to initialize bot now...');
        
        const initResponse = await fetch('/api/bot/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });

        console.log('[BotControlService] Init response status:', initResponse.status);

        if (!initResponse.ok) {
          throw new Error(`HTTP ${initResponse.status}: Failed to initialize bot. Is the backend server running?`);
        }

        const initData = await initResponse.json();
        if (!initData.success) {
          throw new Error(initData.message || initData.error || 'Bot initialization failed');
        }

        console.log('✅ [BotControlService] Bot initialized successfully!');
        
        // Wait a moment for bot to be fully ready
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Now try to enable it
        const enableRetryResponse = await fetch('/api/bot/enable', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });

        if (!enableRetryResponse.ok) {
          throw new Error('Bot initialized but failed to enable');
        }

        const enableRetryData = await enableRetryResponse.json();
        if (enableRetryData.success) {
          console.log('✅ [BotControlService] Bot armed successfully!');
          this.isInitialized = true;
          this.notifyListeners({
            type: 'bot-status',
            status: 'enabled',
            message: 'Bot initialized and armed - ready for trading signals'
          });
        } else {
          throw new Error(enableRetryData.message || 'Failed to enable bot after initialization');
        }
      } else {
        throw new Error(`HTTP ${enableResponse.status}: Backend returned an error. Is the backend server running?`);
      }
    } catch (error) {
      console.error('[BotControlService] Start bot error:', error);
      this.notifyListeners({
        type: 'bot-error',
        status: 'start-failed',
        message: `Failed to start bot: ${error.message}`
      });
    } finally {
      this.isInitializing = false;
    }
  }

  /**
   * Stop the bot
   */
  async stopBot() {
    console.log('\n⏹️  [BotControlService] Stopping bot...');

    if (!this.isInitialized) {
      console.log('⚠️  Bot not running');
      this.notifyListeners({
        type: 'bot-status',
        status: 'already-stopped',
        message: 'Bot is not running'
      });
      return;
    }

    try {
      // Communicate stop to backend if needed
      // For now, just update local state
      this.isInitialized = false;

      console.log('✅ Bot stopped');
      this.notifyListeners({
        type: 'bot-status',
        status: 'disabled',
        message: 'Bot stopped successfully'
      });
    } catch (error) {
      console.error('[BotControlService] Stop bot error:', error);
      this.notifyListeners({
        type: 'bot-error',
        status: 'stop-failed',
        message: `Failed to stop bot: ${error.message}`
      });
    }
  }

  /**
   * IQCent available durations - must match what's in platform dropdown
   */
  getAvailableIQCentDurations() {
    return [5, 10, 15, 30]; // IQCent supports: 5s, 10s, 15s, 30s
  }

  /**
   * Snap duration to nearest available IQCent option
   */
  snapToAvailableDuration(calculatedSeconds) {
    const available = this.getAvailableIQCentDurations();
    
    let closestDuration = available[0];
    let minDistance = Math.abs(calculatedSeconds - available[0]);
    
    for (let duration of available) {
      const distance = Math.abs(calculatedSeconds - duration);
      if (distance < minDistance) {
        minDistance = distance;
        closestDuration = duration;
      }
    }
    
    return closestDuration;
  }

  /**
   * Wait for currency switch delay if switching to a different currency
   * Returns the delay time waited (0 if no wait needed)
   */
  async waitForCurrencySwitch(newCurrency) {
    const now = Date.now();
    const timeSinceLastTrade = now - this.lastTradeTime;
    
    // If same currency or first trade, no delay needed
    if (newCurrency === this.lastTradedCurrency || !this.lastTradedCurrency) {
      console.log(`✅ [CurrencySwitch] No delay needed (${newCurrency === this.lastTradedCurrency ? 'same currency' : 'first trade'})`);
      return 0;
    }
    
    // Different currency - check if we need to wait
    if (timeSinceLastTrade < this.currencySwitchDelay) {
      const waitTime = this.currencySwitchDelay - timeSinceLastTrade;
      console.log(`⏳ [CurrencySwitch] Switching from ${this.lastTradedCurrency} to ${newCurrency}`);
      console.log(`   Waiting ${waitTime}ms before executing...`);
      
      await new Promise(resolve => setTimeout(resolve, waitTime));
      
      console.log(`✅ [CurrencySwitch] ${waitTime}ms delay complete. Proceeding with ${newCurrency} trade.`);
      return waitTime;
    }
    
    return 0;
  }

  /**
   * Calculate fallback duration based on signal confidence
   * Used when adaptive duration isn't provided by signal generator
   * 🔧 Snaps to IQCent available options: 5s, 10s, 15s, 30s
   */
  calculateFallbackDuration(confidence) {
    const confidencePercent = confidence * 100;
    
    let duration;
    if (confidencePercent >= 80) {
      duration = 30; // HIGH: 30 seconds
    } else if (confidencePercent >= 60) {
      duration = 15; // MEDIUM: 15 seconds (IQCent available)
    } else {
      duration = 10; // LOW: 10 seconds
    }
    
    // Snap to available options
    return this.snapToAvailableDuration(duration);
  }

  /**
   * Handle IQCent trading signals
   */
  async handleIQCentSignal(event) {
    console.log('[🔍 DEBUG] handleIQCentSignal called at', new Date().toLocaleTimeString());
    
    // Handle both signal formats for backward compatibility
    let signal = event.detail;
    console.log('[🔍 DEBUG] event.detail:', JSON.stringify(signal, null, 2));
    

    if (signal && signal.signal && !signal.symbol) {
      console.log('[🔍 DEBUG] Unwrapping nested signal format');
      signal = signal.signal;
    }
    
    // Validate signal has required fields
    if (!signal || !signal.symbol || !signal.direction) {
      console.error('❌ [BotControlService] Invalid signal received - missing required fields');
      console.error('   Signal object:', signal);
      console.error('   Has symbol?', !!signal?.symbol);
      console.error('   Has direction?', !!signal?.direction);
      this.notifyListeners({
        type: 'signal-error',
        success: false,
        message: 'Invalid signal - missing symbol or direction',
        signal: signal
      });
      return;
    }

    console.log(`\n📊 [BotControlService] IQCent Signal Received`);
    console.log(`   Symbol: ${signal.symbol}`);
    console.log(`   Direction: ${signal.direction}`);
    console.log(`   Confidence: ${signal.confidence || 'N/A'}`);
    console.log(`   Source: ${signal.source || 'N/A'}`);

    try {
      // Check if bot is initialized
      if (!this.isInitialized) {
        console.warn('⚠️  Bot not initialized. Initializing now...');
        await this.startBot();

        // Wait a moment for bot to initialize
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      // 🔧 Wait for currency switch delay if needed
      const waitedMs = await this.waitForCurrencySwitch(signal.symbol);

      // Calculate duration for the signal
      let durationSeconds = signal.durationSeconds;
      let timeWindowInfo = '';
      
      if (signal.durationSeconds && signal.timeWindowTier) {
        timeWindowInfo = ` [${signal.timeWindowTier} tier: ${signal.timeWindowReason}]`;
      } else {
        const calculatedDuration = this.calculateFallbackDuration(signal.confidence || 0.5);
        durationSeconds = this.snapToAvailableDuration(calculatedDuration);
        timeWindowInfo = ' [Fallback calculation + snapped]';
      }
      
      console.log(`📊 [BotControlService] Trade Time Window: ${durationSeconds}s${timeWindowInfo}`);

      // 🚀 QUEUE SIGNAL for throttled processing
      // This prevents bot overload from rapid signals
      const signalWithDuration = {
        ...signal,
        durationSeconds: durationSeconds
      };
      
      const queued = this.signalThrottleQueue.enqueue(signalWithDuration, 'normal');
      
      if (queued) {
        console.log(`✅ [BotControlService] Signal queued for throttled processing (queue size: ${this.signalThrottleQueue.getSize()})`);
        
        this.notifyListeners({
          type: 'signal-queued',
          success: true,
          message: `Signal queued (${this.signalThrottleQueue.getSize()} in queue). Will process in ${this.signalThrottleQueue.getMinDelay()}ms.`,
          signal: signal,
          queueSize: this.signalThrottleQueue.getSize()
        });
      } else {
        // Check if it's a duplicate or queue is full
        if (this.signalThrottleQueue.isDuplicateSignal(signalWithDuration)) {
          console.warn(`⚠️  [BotControlService] Duplicate signal rejected: ${signal.symbol} ${signal.direction} from ${signal.source}`);
          this.notifyListeners({
            type: 'signal-duplicate',
            success: false,
            message: `Duplicate signal rejected: ${signal.symbol} ${signal.direction} is already in queue`,
            signal: signal
          });
        } else {
          console.error(`❌ [BotControlService] Failed to queue signal - queue is full (${this.signalThrottleQueue.getSize()}/${this.signalThrottleQueue.maxQueueSize})`);
          
          this.notifyListeners({
            type: 'signal-error',
            success: false,
            message: `Signal queue full (${this.signalThrottleQueue.getSize()}/${this.signalThrottleQueue.maxQueueSize}). Try again in a moment.`,
            signal: signal
          });
        }
      }
    } catch (error) {
      console.error('❌ [BotControlService] Signal error:', error.message);
      console.error('   Stack:', error.stack);
      this.notifyListeners({
        type: 'signal-error',
        success: false,
        message: `Signal processing failed: ${error.message}`,
        signal: signal
      });
    }
  }

  /**
   * 🚀 INTEGRATION: Handle signals from Infinite Monitor
   * Converts Infinite Monitor signals to IQCent format and emits them to bot
   */
  async handleInfiniteMonitorSignal(event) {
    const monitorSignal = event.detail;

    if (!monitorSignal || !monitorSignal.symbol || !monitorSignal.direction) {
      console.error('❌ [BotControlService] Invalid Infinite Monitor signal');
      return;
    }

    console.log(`\n🚀 [BotControlService] Infinite Monitor Signal Received`);
    console.log(`   Symbol: ${monitorSignal.symbol}`);
    console.log(`   Direction: ${monitorSignal.direction}`);
    console.log(`   Confidence: ${(monitorSignal.confidence * 100).toFixed(0)}%`);
    console.log(`   Strength: ${(monitorSignal.strength * 100).toFixed(0)}%`);

    try {
      // Ensure bot is initialized
      if (!this.isInitialized) {
        console.log('⚠️  Bot not initialized. Starting bot for Infinite Monitor signal...');
        await this.startBot();
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      // Handle both crypto and forex symbols
      let tradingSymbol = monitorSignal.symbol;
      
      // If symbol already contains a slash, it's already in Forex format (EUR/USD, etc.)
      if (monitorSignal.symbol.includes('/')) {
        console.log(`   ✅ Symbol is already in Forex format: ${tradingSymbol}`);
      } else if (monitorSignal.symbol.includes('-')) {
        // OKX format (BTC-USDT) → Binance format (BTCUSDT) conversion
        tradingSymbol = monitorSignal.symbol.replace('-', '');
        console.log(`   🔄 Converted OKX symbol: ${monitorSignal.symbol} → ${tradingSymbol}`);
      } else {
        // Kraken crypto → Forex pair conversion (for backwards compatibility)
        const krakenToForex = {
          'XXBTZUSD': 'EUR/USD',   // Bitcoin
          'XETHZUSD': 'GBP/USD',   // Ethereum
          'XXRPZUSD': 'NZD/USD',   // Ripple
          'ADAUSD': 'USD/CAD',     // Cardano
          'SOLUSD': 'AUD/USD',     // Solana
          'DOTUSD': 'EUR/GBP'      // Polkadot
        };

        if (krakenToForex[monitorSignal.symbol]) {
          tradingSymbol = krakenToForex[monitorSignal.symbol];
          console.log(`   🔄 Converted Kraken symbol: ${monitorSignal.symbol} → ${tradingSymbol}`);
        }
      }

      // Send to backend as IQCent signal
      const backendUrl = '/api/bot/signal';
      
      // Calculate adaptive duration based on confidence and risk level
      const baselineDuration = this.calculateFallbackDuration(monitorSignal.confidence || 0.65);
      const riskAdjustment = monitorSignal.riskLevel === 'high' ? 0.7 : (monitorSignal.riskLevel === 'low' ? 1.3 : 1.0);
      const theoreticalDuration = Math.round(baselineDuration * riskAdjustment);
      const adaptiveDuration = this.snapToAvailableDuration(theoreticalDuration);
      
      const signal = {
        symbol: tradingSymbol,
        direction: monitorSignal.direction,
        confidence: monitorSignal.confidence || 0.65,
        source: 'infinite-monitor',
        durationSeconds: adaptiveDuration,
        timeWindowTier: monitorSignal.riskLevel,
        expiresAt: new Date(Date.now() + adaptiveDuration * 1000).toISOString(),
        accountType: 'demo',
        // Include analysis metadata for logging
        metadata: {
          riskLevel: monitorSignal.riskLevel,
          technicalScore: monitorSignal.technicalScore,
          sentimentScore: monitorSignal.sentimentScore,
          patterns: monitorSignal.analysisMetadata?.patterns,
          regime: monitorSignal.analysisMetadata?.regime
        }
      };

      // 🔧 Wait for currency switch delay if needed
      const waitedMs = await this.waitForCurrencySwitch(tradingSymbol);

      console.log(`📊 [InfiniteMonitor] Adaptive Duration: ${adaptiveDuration}s (Risk: ${monitorSignal.riskLevel})`);
      console.log('📤 Sending to backend...');
      const response = await fetch(backendUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(signal)
      });

      if (!response.ok) {
        let errorDetail = '';
        try {
          const errorData = await response.json();
          errorDetail = errorData.error || errorData.message || JSON.stringify(errorData);
        } catch (e) {
          errorDetail = await response.text() || 'No error details';
        }
        throw new Error(`HTTP ${response.status}: ${errorDetail}`);
      }

      const data = await response.json();
      if (data.success) {
        console.log('✅ Infinite Monitor signal processed by bot');
        
        // 🔧 Update currency switch tracking
        this.lastTradedCurrency = tradingSymbol;
        this.lastTradeTime = Date.now();
        console.log(`🔄 [CurrencySwitch] Updated: last currency = ${this.lastTradedCurrency}, last trade time = ${this.lastTradeTime}`);
        
        this.notifyListeners({
          type: 'infinite-monitor-signal-processed',
          success: true,
          originalSymbol: monitorSignal.symbol,
          tradingSymbol: tradingSymbol,
          direction: monitorSignal.direction,
          confidence: monitorSignal.confidence,
          result: data.result
        });
      } else {
        throw new Error(data.error || 'Bot rejected signal');
      }
    } catch (error) {
      console.error('❌ [BotControlService] Infinite Monitor signal error:', error.message);
      this.notifyListeners({
        type: 'infinite-monitor-signal-error',
        success: false,
        message: error.message,
        signal: monitorSignal
      });
    }
  }

  /**
   * OPTION 3: Poll backend for trade result every 2 seconds
   * Frontend continuously checks if trade has closed and what the result was
   */
  startPollingTradeResult(tradeId, backendResult) {
    const maxAttempts = 300; // 10 minutes (300 * 2 seconds)
    let attempts = 0;
    const pollInterval = 2000; // 2 seconds
    
    const expirySeconds = backendResult.expirySeconds || 300;
    
    console.log(`🔄 [BotControlService] Starting poll for trade ${tradeId}`);
    console.log(`   Will check for ${expirySeconds} seconds until trade closes`);
    
    const pollTimer = setInterval(async () => {
      attempts++;
      
      if (attempts > maxAttempts) {
        console.warn(`⚠️  [BotControlService] Max polling attempts reached for ${tradeId}`);
        clearInterval(pollTimer);
        return;
      }

      try {
        const response = await fetch(`/api/bot/trade-result/${tradeId}`);
        const data = await response.json();

        if (!data.success) {
          console.warn(`[BotControlService] Poll error: ${data.error}`);
          return;
        }

        const result = data.data;

        if (result.status === 'active') {
          console.log(`✅ Trade ${tradeId} still active (${result.secondsRemaining}s remaining)`);
          return; // Continue polling
        }

        if (result.status === 'closed') {
          console.log(`🎯 [BotControlService] Trade ${tradeId} CLOSED!`);
          console.log(`   Result: ${result.result}`);
          console.log(`   P&L: $${result.profitLoss} (${result.profitLossPercent}%)`);
          
          // Update trade in TradeHistoryManager
          if (this.tradeHistoryManager) {
            this.tradeHistoryManager.closeTradeWithResult(
              tradeId,
              result.result,
              result.profitLoss,
              result.profitLossPercent
            );
            
            console.log(`✅ Trade status updated to "closed" in TradeHistoryManager`);
          }
          
          // Stop polling
          clearInterval(pollTimer);
        }

      } catch (error) {
        console.warn(`[BotControlService] Polling error: ${error.message}`);
      }
    }, pollInterval);
    
    // Stop polling after trade expiry + buffer
    setTimeout(() => {
      clearInterval(pollTimer);
      console.log(`⏹️  [BotControlService] Stopped polling for ${tradeId}`);
    }, (expirySeconds + 5) * 1000);
  }

  /**
   * Add a listener for service events
   */
  addListener(callback) {
    this.listeners.add(callback);
  }

  /**
   * Remove a listener
   */
  removeListener(callback) {
    this.listeners.delete(callback);
  }

  /**
   * Notify all listeners
   */
  notifyListeners(event) {
    this.listeners.forEach(callback => {
      try {
        callback(event);
      } catch (error) {
        console.error('Error in listener callback:', error);
      }
    });

    // Also emit as window event for other components
    const customEvent = new CustomEvent('bot-service-event', { detail: event });
    window.dispatchEvent(customEvent);
  }

  /**
   * Get current bot status
   */
  getStatus() {
    return {
      isInitialized: this.isInitialized,
      isInitializing: this.isInitializing
    };
  }

  /**
   * Fetch signal history from backend and broadcast to UI
   * 🔧 FIXED: Added throttling to prevent overlapping requests and freezes
   */
  async fetchAndBroadcastSignalHistory() {
    // 🔧 FIXED: Prevent overlapping requests
    if (this.isFetchingHistory) {
      console.debug('[BotControlService] Signal history fetch already in progress, skipping...');
      return [];
    }

    // Check cooldown period
    const now = Date.now();
    if (now - this.lastHistoryFetchTime < this.historyFetchCooldown) {
      const timeSinceLastFetch = now - this.lastHistoryFetchTime;
      console.debug(`[BotControlService] Fetch cooldown active (${timeSinceLastFetch}ms / ${this.historyFetchCooldown}ms), skipping...`);
      return [];
    }

    this.isFetchingHistory = true;
    this.lastHistoryFetchTime = now;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const response = await fetch('/api/bot/signal-history', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        },
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: Failed to fetch signal history`);
      }

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error(`Invalid response content-type: ${contentType}`);
      }

      const responseText = await response.text();
      if (!responseText) {
        console.warn('[BotControlService] Empty signal history response');
        return [];
      }

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        throw new Error(`Failed to parse signal history: ${parseError.message}`);
      }

      if (data.success && data.signals) {
        const signalCount = data.signals ? data.signals.length : 0;
        console.log(`✅ [BotControlService] Fetched ${signalCount} signals from history`);
        
        // Broadcast to all listeners via window event
        const event = new CustomEvent('signal-history-update', {
          detail: {
            signals: data.signals || [],
            count: signalCount,
            timestamp: Date.now()
          }
        });
        window.dispatchEvent(event);

        return data.signals || [];
      } else {
        throw new Error(data.error || 'Backend returned unsuccessful response');
      }
    } catch (error) {
      const errorEvent = new CustomEvent('signal-history-error', {
        detail: {
          error: error.message,
          timestamp: Date.now()
        }
      });
      window.dispatchEvent(errorEvent);
      throw error;
    } finally {
      this.isFetchingHistory = false;
    }
  }
}

// Create singleton instance
export const botControlService = new BotControlService();

export default BotControlService;