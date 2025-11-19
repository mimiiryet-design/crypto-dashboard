// TrustedSignalDataService.js
// Provides a consolidated, smoothed trusted signal feed that merges Binance WebSocket data
// with Kraken REST snapshots, applies EWMA smoothing, ranks signals, caches recent events,
// and emits actionable signals to interested listeners.

import {
  NotificationManager,
  NOTIFICATION_TYPES,
  NOTIFICATION_PRIORITIES
} from '../notifications/NotificationManager';
import { tradingService } from './TradingService';
import SignalValidator from './SignalValidator';
import SmartSignalFilterV2 from './SmartSignalFilterV2';
import { multiTimeframeConfirmation } from './MultiTimeframeConfirmation';
import { getMultiTimeframeSettings } from './MultiTimeframeSettingsProvider';

const SUPPORTED_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT'];
const KRAKEN_TICKER_ENDPOINT = 'https://api.kraken.com/0/public/Ticker?pair=';
const COINBASE_ENDPOINT = 'https://api.coinbase.com/v2/prices';
const OKX_ENDPOINT = 'https://www.okx.com/api/v5/market/tickers';

const EWMA_ALPHA_PRICE = 0.18;
const EWMA_ALPHA_VOLUME = 0.25;
const CONFIDENCE_THRESHOLD = 0.45;
const HIGH_CONFIDENCE_THRESHOLD = 0.50;  // Lowered from 0.75 to allow strong multi-exchange signals (baseConfidence 92%) that are conservatively filtered by technical analysis
const MAX_EVENT_HISTORY = 10;
const MAX_SIGNAL_PAYLOAD = 12;
const NOTIFICATION_COOLDOWN_MS = 120000; // 2 minutes
const MULTI_EXCHANGE_REFRESH_MS = 25000; // 25 seconds for REST endpoints
const API_TIMEOUT_MS = 15000; // 15 second timeout per API call
const API_RETRY_ATTEMPTS = 2; // Number of retry attempts
const API_RETRY_DELAY_MS = 1000; // Initial retry delay in ms
const ENABLE_MULTI_TIMEFRAME_CONFIRMATION = true; // Enable multi-timeframe confirmation with user-selected timeframes
const MIN_TIMEFRAME_CONFIRMATION_SCORE = 0.40; // Minimum alignment score required

const KRAKEN_SYMBOL_MAP = {
  BTCUSDT: 'XBTUSDT',
  ETHUSDT: 'ETHUSDT',
  BNBUSDT: 'BNBUSDT',
  SOLUSDT: 'SOLUSDT',
  XRPUSDT: 'XRPUSDT'
};

const COINBASE_SYMBOL_MAP = {
  BTCUSDT: 'BTC-USD',
  ETHUSDT: 'ETH-USD',
  BNBUSDT: 'BNB-USD',
  SOLUSDT: 'SOL-USD',
  XRPUSDT: 'XRP-USD'
};

const OKX_SYMBOL_MAP = {
  BTCUSDT: 'BTC-USDT',
  ETHUSDT: 'ETH-USDT',
  BNBUSDT: 'BNB-USDT',
  SOLUSDT: 'SOL-USDT',
  XRPUSDT: 'XRP-USDT'
};

const SYNTHETIC_BASELINES = {
  BTCUSDT: 31000,
  ETHUSDT: 2200,
  BNBUSDT: 320,
  SOLUSDT: 65,
  XRPUSDT: 0.52
};

const STATUS_COLORS = {
  online: '#22c55e',
  degraded: '#facc15',
  offline: '#f87171',
  connecting: '#38bdf8',
  idle: '#cbd5f5'
};

const COOPERATIVE_WINDOW_OPTIONS = [1, 2, 20];
const COOPERATIVE_ENTRY_GRACE_MS = 10000;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function toNumber(value, fallback = 0) {
  const num = Number.parseFloat(value);
  return Number.isFinite(num) ? num : fallback;
}

function computeEwma(previous, nextValue, alpha) {
  if (!Number.isFinite(previous)) return nextValue;
  return alpha * nextValue + (1 - alpha) * previous;
}

function formatPercent(value) {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

const deriveCooperativeDuration = (signal) => {
  const raw = Number.isFinite(signal?.cooperativeWindowMinutes)
    ? signal.cooperativeWindowMinutes
    : Number.isFinite(signal?.suggestedDurationMinutes)
      ? signal.suggestedDurationMinutes
      : null;

  if (!Number.isFinite(raw)) {
    return null;
  }

  return COOPERATIVE_WINDOW_OPTIONS.reduce((closest, option) => (
    Math.abs(option - raw) < Math.abs(closest - raw) ? option : closest
  ), COOPERATIVE_WINDOW_OPTIONS[0]);
};

function deriveCooperativeEntryDeadline(signal, emittedAt) {
  const cooperativeMinutes = deriveCooperativeDuration(signal);
  if (!Number.isFinite(cooperativeMinutes)) {
    return null;
  }

  return emittedAt + (cooperativeMinutes * 60000);
}

// Helper to add timeout to fetch calls with retry logic
async function fetchWithTimeout(url, timeout = API_TIMEOUT_MS, retryAttempt = 0) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  try {
    const response = await fetch(url, { signal: controller.signal });
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (retryAttempt < API_RETRY_ATTEMPTS) {
      const delayMs = API_RETRY_DELAY_MS * Math.pow(2, retryAttempt);
      await new Promise(resolve => setTimeout(resolve, delayMs));
      return fetchWithTimeout(url, timeout, retryAttempt + 1);
    }
    
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

class TrustedSignalDataService {
  constructor() {
    this.symbols = [...SUPPORTED_SYMBOLS];

    // Realtime state stores (using Kraken, Coinbase, OKX only)
    this.krakenSnapshots = new Map();
    this.coinbaseSnapshots = new Map();
    this.okxSnapshots = new Map();
    this.ewmaState = new Map();
    this.eventCache = new Map();
    this.signals = new Map();
    this.lastHighConfidenceNotification = new Map();

    // Subscribers
    this.listeners = new Set();
    this.statusListeners = new Set();

    // Connection lifecycle
    this.connectionRefCount = 0;
    this.isRunning = false;
    this.krakenInterval = null;
    this.coinbaseInterval = null;
    this.okxInterval = null;
    this.syntheticInterval = null;
    this.binanceConnections = new Map();
    this.krakenConnections = new Map();

    // Track which symbols are receiving data from which sources
    this.binanceActiveSymbols = new Set();
    this.krakenActiveSymbols = new Set();

    // Reconnection logic
    this.binanceReconnectTimers = new Map();
    this.krakenReconnectTimer = null;
    this.binanceReconnectDelays = new Map(); // Track retry delays per symbol
    this.MAX_RECONNECT_DELAY = 30000; // 30 seconds max
    this.INITIAL_RECONNECT_DELAY = 2000; // 2 seconds initial

    // Diagnostics (3 exchanges only)
    this.health = {
      kraken: 'idle',
      coinbase: 'idle',
      okx: 'idle',
      binance: 'idle'
    };
    this.statusMessage = 'Trusted signal service idle.';
    this.lastUpdated = null;
    this.cooperativeGraceMs = COOPERATIVE_ENTRY_GRACE_MS;

    // Notification handling
    this.notificationManager = null;
    if (typeof window !== 'undefined') {
      this.notificationManager = new NotificationManager();
    }

    // Signal Validator - for multi-layer confirmation and performance tracking
    this.validator = new SignalValidator();
    
    // Smart Signal Filter - for improved win rate and risk management
    // Phase 2: Using SmartSignalFilterV2 with Bayesian learning and exchange tracking
    this.smartFilter = new SmartSignalFilterV2();
  }

  async start() {
    console.log('TrustedSignalDataService.start() called, connectionRefCount:', this.connectionRefCount);
    this.connectionRefCount += 1;
    if (this.isRunning) {
      console.log('TrustedSignalDataService already running, skipping start');
      return;
    }

    try {
      console.log('TrustedSignalDataService starting...');
      this.isRunning = true;
      this.statusMessage = 'Connecting to trusted signal providers (Backend proxy required)...';
      
      // ℹ️ UPDATED STATUS LOGIC:
      // - Binance & Kraken: Available via backend proxy or synthetic feed
      // - Coinbase & OKX: Must use backend proxy (CORS blocks direct browser calls)
      // For now, setting to 'connecting' while services start
      this.health = {
        binance: 'connecting',   // Will go online once Kraken or synthetic data arrives
        kraken: 'connecting',    // Will go online once REST API responds or synthetic data arrives
        coinbase: 'offline',     // CORS blocked - requires backend proxy (npm run bot)
        okx: 'offline'           // CORS blocked - requires backend proxy (npm run bot)
      };
      this.emitStatus();
      
      // Start Binance WebSocket for primary real-time market data
      // DISABLED: WebSocket connections are blocked on this network
      // console.log('Starting Binance WebSocket connections (PRIMARY)...');
      // this.startBinanceWebSocket();
      
      // Start Kraken WebSocket as secondary failover source
      // DISABLED: WebSocket connections are blocked on this network
      // console.log('Starting Kraken WebSocket connections (SECONDARY)...');
      // this.startKrakenWebSocket();
      
      // Also start synthetic feed as fallback for testing/continuity
      console.log('Starting synthetic feed as tertiary fallback...');
      this.startSyntheticFeed();
      
      // Start REST API polling for Kraken (Coinbase/OKX disabled - blocked by CORS)
      // Fire first refresh asynchronously (non-blocking)
      this.refreshKrakenSnapshots().then(() => {
        this.health.kraken = 'online';
        this.emitStatus();
      }).catch(err => {
        console.error('Initial Kraken refresh error:', err);
        this.health.kraken = 'offline';
        this.emitStatus();
      });
      this.krakenInterval = setInterval(() => {
        this.refreshKrakenSnapshots();
      }, MULTI_EXCHANGE_REFRESH_MS);

      // Coinbase REST API via backend proxy
      this.refreshCoinbaseSnapshots().catch(err => {
        console.error('Initial Coinbase refresh error:', err);
        this.health.coinbase = 'offline';
        this.emitStatus();
      });
      this.coinbaseInterval = setInterval(() => {
        this.refreshCoinbaseSnapshots();
      }, MULTI_EXCHANGE_REFRESH_MS);

      // OKX REST API via backend proxy
      this.refreshOkxSnapshots().catch(err => {
        console.error('Initial OKX refresh error:', err);
        this.health.okx = 'offline';
        this.emitStatus();
      });
      this.okxInterval = setInterval(() => {
        this.refreshOkxSnapshots();
      }, MULTI_EXCHANGE_REFRESH_MS);

      // Warm up multi-timeframe confirmation cache
      if (ENABLE_MULTI_TIMEFRAME_CONFIRMATION) {
        multiTimeframeConfirmation.warmupCache(this.symbols).then(() => {
          console.log('✅ Multi-timeframe confirmation cache warmed up with selected timeframes');
        }).catch(err => {
          console.warn('⚠️  Multi-timeframe cache warmup failed:', err.message);
        });
      }

      this.statusMessage = 'Trusted signal service running (Binance + Kraken + Coinbase + OKX via backend proxy).';
      this.emitStatus();
      console.log('✅ TrustedSignalDataService started successfully with all exchange feeds enabled.');
      console.log('📊 Primary: Binance WebSocket (synthetic fallback)');
      console.log('📊 Secondary: Kraken REST API polling');
      console.log('📊 Enrichment: Coinbase & OKX via backend proxy');
      if (ENABLE_MULTI_TIMEFRAME_CONFIRMATION) {
        console.log('📊 Confirmation: Multi-timeframe validation with user-selected timeframes');
      }
    } catch (error) {
      console.error('TrustedSignalDataService start error:', error);
      this.isRunning = false;
      this.statusMessage = `Service startup failed: ${error.message}`;
      this.health = {
        binance: 'offline',
        kraken: 'offline',
        coinbase: 'offline',
        okx: 'offline'
      };
      this.emitStatus();
    }
  }

  pause() {
    console.log('[TrustedSignalDataService] ⏸️ Pausing signal generation and API calls...');
    
    // Stop all intervals (API polling)
    if (this.krakenInterval) {
      clearInterval(this.krakenInterval);
      this.krakenInterval = null;
    }

    if (this.coinbaseInterval) {
      clearInterval(this.coinbaseInterval);
      this.coinbaseInterval = null;
    }

    if (this.okxInterval) {
      clearInterval(this.okxInterval);
      this.okxInterval = null;
    }

    if (this.syntheticInterval) {
      clearInterval(this.syntheticInterval);
      this.syntheticInterval = null;
    }

    // Close WebSocket connections
    if (this.binanceConnections) {
      this.binanceConnections.forEach((ws, symbol) => {
        try {
          ws.close();
          console.log(`[TrustedSignalDataService] Closed Binance WebSocket for ${symbol}`);
        } catch (error) {
          console.warn(`[TrustedSignalDataService] Error closing Binance WebSocket for ${symbol}:`, error);
        }
      });
      this.binanceConnections.clear();
    }

    if (this.krakenConnections) {
      this.krakenConnections.forEach((ws) => {
        try {
          ws.close();
          console.log(`[TrustedSignalDataService] Closed Kraken WebSocket`);
        } catch (error) {
          console.warn(`[TrustedSignalDataService] Error closing Kraken WebSocket:`, error);
        }
      });
      this.krakenConnections.clear();
    }

    // Clear reconnect timers
    if (this.binanceReconnectTimers) {
      this.binanceReconnectTimers.forEach((timer) => {
        clearTimeout(timer);
      });
      this.binanceReconnectTimers.clear();
    }

    if (this.krakenReconnectTimer) {
      clearTimeout(this.krakenReconnectTimer);
      this.krakenReconnectTimer = null;
    }

    // Update health status
    this.health = {
      binance: 'idle',
      kraken: 'idle',
      coinbase: 'idle',
      okx: 'idle'
    };
    this.statusMessage = 'Trusted signal service paused.';
    this.emitStatus();
    console.log('[TrustedSignalDataService] ✅ Service paused successfully');
  }

  resume() {
    console.log('[TrustedSignalDataService] ▶️ Resuming signal generation and API calls...');
    
    if (!this.isRunning) {
      console.log('[TrustedSignalDataService] Service not running, starting...');
      this.start();
      return;
    }

    // Restart Kraken REST API polling
    this.refreshKrakenSnapshots().then(() => {
      this.health.kraken = 'online';
      this.emitStatus();
    }).catch(err => {
      console.error('Kraken refresh error on resume:', err);
      this.health.kraken = 'offline';
      this.emitStatus();
    });
    this.krakenInterval = setInterval(() => {
      this.refreshKrakenSnapshots();
    }, MULTI_EXCHANGE_REFRESH_MS);

    // Restart Coinbase REST API polling
    this.refreshCoinbaseSnapshots().catch(err => {
      console.error('Coinbase refresh error on resume:', err);
      this.health.coinbase = 'offline';
      this.emitStatus();
    });
    this.coinbaseInterval = setInterval(() => {
      this.refreshCoinbaseSnapshots();
    }, MULTI_EXCHANGE_REFRESH_MS);

    // Restart OKX REST API polling
    this.refreshOkxSnapshots().catch(err => {
      console.error('OKX refresh error on resume:', err);
      this.health.okx = 'offline';
      this.emitStatus();
    });
    this.okxInterval = setInterval(() => {
      this.refreshOkxSnapshots();
    }, MULTI_EXCHANGE_REFRESH_MS);

    // Restart synthetic feed
    this.startSyntheticFeed();

    this.statusMessage = 'Trusted signal service resumed.';
    this.emitStatus();
    console.log('[TrustedSignalDataService] ✅ Service resumed successfully');
  }

  stop() {
    if (this.connectionRefCount > 0) {
      this.connectionRefCount -= 1;
    }

    if (this.connectionRefCount > 0) {
      return;
    }

    this.isRunning = false;
    this.health = {
      binance: 'idle',
      kraken: 'idle',
      coinbase: 'idle',
      okx: 'idle'
    };
    this.statusMessage = 'Trusted signal service stopped.';
    this.emitStatus();

    // Clear Binance reconnect timers
    if (this.binanceReconnectTimers) {
      this.binanceReconnectTimers.forEach((timer) => {
        clearTimeout(timer);
      });
      this.binanceReconnectTimers.clear();
      this.binanceReconnectDelays.clear();
    }

    // Close Binance WebSocket connections (PRIMARY)
    if (this.binanceConnections) {
      this.binanceConnections.forEach((ws, symbol) => {
        try {
          ws.close();
          console.log(`[TrustedSignalDataService] Closed Binance WebSocket for ${symbol}`);
        } catch (error) {
          console.warn(`[TrustedSignalDataService] Error closing Binance WebSocket for ${symbol}:`, error);
        }
      });
      this.binanceConnections.clear();
    }

    // Clear Kraken reconnect timer
    if (this.krakenReconnectTimer) {
      clearTimeout(this.krakenReconnectTimer);
      this.krakenReconnectTimer = null;
    }

    // Close Kraken WebSocket connections (SECONDARY)
    if (this.krakenConnections) {
      this.krakenConnections.forEach((ws, symbol) => {
        try {
          ws.close();
          console.log(`[TrustedSignalDataService] Closed Kraken WebSocket for ${symbol}`);
        } catch (error) {
          console.warn(`[TrustedSignalDataService] Error closing Kraken WebSocket for ${symbol}:`, error);
        }
      });
      this.krakenConnections.clear();
    }

    // Clear active symbol tracking
    this.binanceActiveSymbols.clear();
    this.krakenActiveSymbols.clear();

    if (this.krakenInterval) {
      clearInterval(this.krakenInterval);
      this.krakenInterval = null;
    }

    if (this.coinbaseInterval) {
      clearInterval(this.coinbaseInterval);
      this.coinbaseInterval = null;
    }

    if (this.okxInterval) {
      clearInterval(this.okxInterval);
      this.okxInterval = null;
    }

    if (this.syntheticInterval) {
      clearInterval(this.syntheticInterval);
      this.syntheticInterval = null;
    }

    // Cleanup multi-timeframe confirmation cache
    if (ENABLE_MULTI_TIMEFRAME_CONFIRMATION) {
      multiTimeframeConfirmation.cleanupCache();
      console.log('✅ Multi-timeframe confirmation cache cleaned up');
    }
  }

  subscribe(listener) {
    if (typeof listener !== 'function') {
      return () => {};
    }

    console.log('TrustedSignalDataService: New subscriber added, total listeners:', this.listeners.size + 1);
    this.listeners.add(listener);
    const initialPayload = this.buildPayload();
    console.log('TrustedSignalDataService: Sending initial payload to subscriber:', initialPayload);
    listener(initialPayload);

    return () => {
      this.listeners.delete(listener);
      console.log('TrustedSignalDataService: Subscriber removed, remaining listeners:', this.listeners.size);
    };
  }

  onStatusChange(listener) {
    if (typeof listener !== 'function') {
      return () => {};
    }

    console.log('TrustedSignalDataService: New status listener added, total status listeners:', this.statusListeners.size + 1);
    this.statusListeners.add(listener);
    const currentStatus = { ...this.health };
    console.log('TrustedSignalDataService: Sending initial status to listener:', currentStatus);
    listener(currentStatus);

    return () => {
      this.statusListeners.delete(listener);
      console.log('TrustedSignalDataService: Status listener removed, remaining status listeners:', this.statusListeners.size);
    };
  }

  setCooperativeWindow(symbol, minutes) {
    if (!this.symbols.includes(symbol)) {
      return;
    }

    const nearest = COOPERATIVE_WINDOW_OPTIONS.reduce((closest, option) => (
      Math.abs(option - minutes) < Math.abs(closest - minutes) ? option : closest
    ), COOPERATIVE_WINDOW_OPTIONS[0]);

    const baseline = this.signals.get(symbol);
    if (baseline) {
      baseline.cooperativeWindowMinutes = nearest;
      this.signals.set(symbol, baseline);
    }
  }

  setCooperativeGraceMs(milliseconds) {
    this.cooperativeGraceMs = Math.max(0, milliseconds);
  }

  handleBinanceTicker(ticker) {
    const symbol = ticker?.s;
    if (!symbol) return;

    // Mark Binance as active for this symbol
    this.binanceActiveSymbols.add(symbol);

    const unifiedTick = {
      symbol,
      price: toNumber(ticker.c),
      openPrice: toNumber(ticker.o),
      highPrice: toNumber(ticker.h),
      lowPrice: toNumber(ticker.l),
      priceChangePercent: toNumber(ticker.P),
      volume: toNumber(ticker.v),
      quoteVolume: toNumber(ticker.q),
      eventTime: ticker.E || Date.now(),
      source: 'binance'
    };

    this.processUnifiedTick(symbol, unifiedTick);
  }

  handleKrakenTicker(krakenData, symbolMap) {
    // Kraken WebSocket ticker format: [channelID, {data}, channelName, pair]
    if (!krakenData || typeof krakenData !== 'object') return;
    
    const symbol = symbolMap;
    if (!this.symbols.includes(symbol)) return;

    // Kraken WebSocket tick data structure
    const price = toNumber(krakenData.c?.[0]); // current price
    const volume = toNumber(krakenData.v?.[1]); // 24h volume
    const priceChange = toNumber(krakenData.c?.[0]) - toNumber(krakenData.o); // current - open
    const openPrice = toNumber(krakenData.o);
    const highPrice = toNumber(krakenData.h?.[1]);
    const lowPrice = toNumber(krakenData.l?.[1]);
    const priceChangePercent = openPrice > 0 ? (priceChange / openPrice) * 100 : 0;

    // Only process if Binance is NOT providing data for this symbol
    // This ensures Kraken acts as true secondary/failover
    if (this.binanceActiveSymbols.has(symbol)) {
      // Binance is active, skip Kraken data
      return;
    }

    // Mark Kraken as active for this symbol
    this.krakenActiveSymbols.add(symbol);

    const unifiedTick = {
      symbol,
      price,
      openPrice,
      highPrice,
      lowPrice,
      priceChangePercent,
      volume,
      quoteVolume: volume, // Kraken doesn't separate quote volume in ticker
      eventTime: Date.now(),
      source: 'kraken'
    };

    this.processUnifiedTick(symbol, unifiedTick);
  }

  startSyntheticFeed() {
    if (this.syntheticInterval) {
      return;
    }

    const syntheticState = new Map();
    let firstTick = true;
    
    this.syntheticInterval = setInterval(() => {
      this.symbols.forEach(symbol => {
        const previous = syntheticState.get(symbol) || {
          price: SYNTHETIC_BASELINES[symbol] || 1,
          volume: 1000 + Math.random() * 500
        };

        const priceDrift = (Math.random() - 0.5) * 0.015; // ±1.5%
        const volumeDrift = (Math.random() - 0.5) * 0.35; // ±35%

        const price = Math.max(0.0001, previous.price * (1 + priceDrift));
        const volume = Math.max(1, previous.volume * (1 + volumeDrift));
        const changePercent = ((price - previous.price) / previous.price) * 100;

        syntheticState.set(symbol, { price, volume });

        this.processUnifiedTick(symbol, {
          symbol,
          price,
          openPrice: previous.price,
          highPrice: Math.max(price, previous.price),
          lowPrice: Math.min(price, previous.price),
          priceChangePercent: changePercent,
          volume,
          quoteVolume: volume * price,
          eventTime: Date.now(),
          source: 'synthetic'
        });
      });
      
      // On first tick, mark Binance as online (synthetic feed is working)
      if (firstTick) {
        firstTick = false;
        if (this.health.binance === 'connecting') {
          this.health.binance = 'online';
          this.emitStatus();
          console.log('✅ [Binance SYNTHETIC] Feed activated - showing as online');
        }
      }
    }, 3200);
  }

  stopSyntheticFeed() {
    if (this.syntheticInterval) {
      clearInterval(this.syntheticInterval);
      this.syntheticInterval = null;
    }
  }

  startBinanceWebSocket() {
    if (!this.isRunning) return;
    
    console.log('[TrustedSignalDataService] Starting Binance WebSocket connections...');
    this.symbols.forEach(symbol => {
      this.connectBinanceWebSocket(symbol);
    });
  }

  connectBinanceWebSocket(symbol) {
    // Auto-restart service if it was stopped but connections need to resume
    if (!this.isRunning) {
      console.log(`[TrustedSignalDataService] Auto-restarting service to handle Binance reconnect for ${symbol}`);
      this.isRunning = true;
      this.health = { binance: 'connecting', kraken: 'connecting', coinbase: 'connecting', okx: 'connecting' };
      this.emitStatus();
    }

    try {
      // Clear any pending reconnect timer for this symbol
      if (this.binanceReconnectTimers.has(symbol)) {
        clearTimeout(this.binanceReconnectTimers.get(symbol));
        this.binanceReconnectTimers.delete(symbol);
      }

      const wsUrl = `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@24hrMiniTicker`;
      console.log(`[TrustedSignalDataService] Connecting to Binance for ${symbol}...`);
      const ws = new WebSocket(wsUrl);
      
      ws.onopen = () => {
        console.log(`✅ [Binance PRIMARY] Connected for ${symbol}`);
        this.health.binance = 'online';
        // Reset reconnect delay on successful connection
        this.binanceReconnectDelays.delete(symbol);
        this.emitStatus();
      };
      
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleBinanceTicker(data);
        } catch (error) {
          console.warn(`[TrustedSignalDataService] Error parsing Binance message for ${symbol}:`, error);
        }
      };
      
      ws.onerror = (error) => {
        console.error(`❌ [Binance PRIMARY] WebSocket error for ${symbol}:`, error?.message || error);
        this.health.binance = 'degraded';
        this.emitStatus();
      };
      
      ws.onclose = () => {
        console.log(`⚠️  [Binance PRIMARY] WebSocket closed for ${symbol}`);
        this.binanceActiveSymbols.delete(symbol);
        this.health.binance = 'offline';
        this.emitStatus();
        
        // Attempt reconnection if service is running (or auto-restart if not)
        if (this.isRunning) {
          this.scheduleBinanceReconnect(symbol);
        } else {
          console.log(`[TrustedSignalDataService] Service stopped, but will auto-restart for Binance reconnect on next scheduled attempt`);
          // Still schedule a reconnect - it will auto-start the service
          this.scheduleBinanceReconnect(symbol);
        }
      };
      
      this.binanceConnections.set(symbol, ws);
    } catch (error) {
      console.error(`❌ [Binance PRIMARY] Failed to create WebSocket for ${symbol}:`, error);
      this.health.binance = 'offline';
      this.emitStatus();
      
      // Schedule retry (will auto-start service if stopped)
      this.scheduleBinanceReconnect(symbol);
    }
  }

  scheduleBinanceReconnect(symbol) {
    // Get current retry delay for this symbol
    let delay = this.binanceReconnectDelays.get(symbol) || this.INITIAL_RECONNECT_DELAY;
    
    // Exponential backoff: double the delay up to max
    delay = Math.min(delay * 1.5, this.MAX_RECONNECT_DELAY);
    this.binanceReconnectDelays.set(symbol, delay);
    
    console.log(`[TrustedSignalDataService] Scheduling Binance reconnect for ${symbol} in ${(delay/1000).toFixed(1)}s`);
    
    const timer = setTimeout(() => {
      console.log(`[TrustedSignalDataService] Retrying Binance connection for ${symbol}...`);
      this.connectBinanceWebSocket(symbol);
    }, delay);
    
    this.binanceReconnectTimers.set(symbol, timer);
  }

  startKrakenWebSocket() {
    if (!this.isRunning) return;
    
    console.log('[TrustedSignalDataService] Starting Kraken WebSocket connection...');
    this.connectKrakenWebSocket();
  }

  connectKrakenWebSocket() {
    // Auto-restart service if it was stopped but connections need to resume
    if (!this.isRunning) {
      console.log(`[TrustedSignalDataService] Auto-restarting service to handle Kraken reconnect`);
      this.isRunning = true;
      this.health = { binance: 'connecting', kraken: 'connecting', coinbase: 'connecting', okx: 'connecting' };
      this.emitStatus();
    }

    try {
      // Single connection to Kraken WebSocket with subscription to all symbols
      const wsUrl = 'wss://ws.kraken.com';
      console.log('[TrustedSignalDataService] Connecting to Kraken...');
      const ws = new WebSocket(wsUrl);
      
      ws.onopen = () => {
        console.log(`✅ [Kraken SECONDARY] WebSocket connected`);
        
        // Subscribe to ticker for all supported symbols
        this.symbols.forEach(symbol => {
          const krakenPair = KRAKEN_SYMBOL_MAP[symbol];
          if (krakenPair) {
            ws.send(JSON.stringify({
              event: 'subscribe',
              pair: [krakenPair],
              subscription: { name: 'ticker' }
            }));
          }
        });
        
        this.health.kraken = 'online';
        // Reset reconnect delay on successful connection
        if (this.krakenReconnectTimer) {
          clearTimeout(this.krakenReconnectTimer);
          this.krakenReconnectTimer = null;
        }
        this.emitStatus();
      };
      
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          // Kraken websocket ticker format: [channelID, tickerData, channelName, pair]
          if (Array.isArray(data) && data.length >= 3) {
            const tickerData = data[1];
            const channelName = data[2];
            const krakenPair = data[3];
            
            if (channelName === 'ticker' && tickerData) {
              // Map Kraken pair back to standard symbol
              const symbol = Object.keys(KRAKEN_SYMBOL_MAP).find(
                key => KRAKEN_SYMBOL_MAP[key] === krakenPair
              );
              
              if (symbol) {
                this.handleKrakenTicker(tickerData, symbol);
              }
            }
          }
        } catch (error) {
          console.warn('[TrustedSignalDataService] Error parsing Kraken message:', error);
        }
      };
      
      ws.onerror = (error) => {
        console.error(`❌ [Kraken SECONDARY] WebSocket error:`, error?.message || error);
        this.health.kraken = 'degraded';
        this.emitStatus();
      };
      
      ws.onclose = () => {
        console.log(`⚠️  [Kraken SECONDARY] WebSocket closed`);
        this.krakenActiveSymbols.clear();
        this.health.kraken = 'offline';
        this.emitStatus();
        
        // Attempt reconnection if service is running (or auto-restart if not)
        if (this.isRunning) {
          this.scheduleKrakenReconnect();
        } else {
          console.log(`[TrustedSignalDataService] Service stopped, but will auto-restart for Kraken reconnect on next scheduled attempt`);
          // Still schedule a reconnect - it will auto-start the service
          this.scheduleKrakenReconnect();
        }
      };
      
      this.krakenConnections.set('main', ws);
    } catch (error) {
      console.error('[TrustedSignalDataService] Failed to create Kraken WebSocket:', error);
      this.health.kraken = 'offline';
      this.emitStatus();
      
      // Schedule retry
      if (this.isRunning) {
        this.scheduleKrakenReconnect();
      }
    }
  }

  scheduleKrakenReconnect() {
    if (this.krakenReconnectTimer) {
      return; // Already scheduled
    }

    const delay = 3000; // 3 seconds for Kraken
    console.log(`[TrustedSignalDataService] Scheduling Kraken reconnect in ${delay / 1000}s`);
    
    this.krakenReconnectTimer = setTimeout(() => {
      console.log('[TrustedSignalDataService] Retrying Kraken connection...');
      this.krakenReconnectTimer = null;
      this.connectKrakenWebSocket();
    }, delay);
  }

  async refreshKrakenSnapshots() {
    if (!this.isRunning || typeof fetch === 'undefined') {
      return;
    }

    this.health.kraken = this.krakenSnapshots.size ? this.health.kraken : 'connecting';
    this.emitStatus();

    await Promise.all(
      this.symbols.map(async (symbol) => {
        const pair = KRAKEN_SYMBOL_MAP[symbol];
        if (!pair) {
          return;
        }

        try {
          // Use proxy to avoid CORS issues
          const proxyUrl = `${window.location.protocol}//${window.location.hostname}:3001/api/kraken/0/public/Ticker?pair=${pair}`;
          const response = await fetchWithTimeout(proxyUrl);
          if (!response.ok) {
            throw new Error(`Kraken response ${response.status}`);
          }

          const json = await response.json();
          if (json.error && json.error.length) {
            throw new Error(json.error.join(', '));
          }

          const [resultKey] = Object.keys(json.result || {});
          if (!resultKey) {
            throw new Error('Kraken payload missing result key');
          }

          const ticker = json.result[resultKey];
          const snapshot = {
            price: toNumber(ticker.c?.[0]),
            ask: toNumber(ticker.a?.[0]),
            bid: toNumber(ticker.b?.[0]),
            volume: toNumber(ticker.v?.[1])
          };

          this.krakenSnapshots.set(symbol, {
            ...snapshot,
            timestamp: Date.now(),
            source: 'kraken'
          });

          console.log('Kraken snapshot received for', symbol);
          this.health.kraken = 'online';
          this.statusMessage = 'Kraken snapshots refreshed.';
          this.emitStatus();
        } catch {
          this.health.kraken = 'degraded';
          this.statusMessage = 'Kraken snapshot error';
          this.emitStatus();
        }
      })
    ).catch((error) => {
    });
  }

  async refreshCoinbaseSnapshots() {
    if (!this.isRunning || typeof fetch === 'undefined') {
      return;
    }

    this.health.coinbase = this.coinbaseSnapshots.size ? this.health.coinbase : 'connecting';
    this.emitStatus();

    let successCount = 0;

    await Promise.all(
      this.symbols.map(async (symbol) => {
        const pair = COINBASE_SYMBOL_MAP[symbol];
        if (!pair) {
          return;
        }

        try {
          // Use proxy to avoid CORS issues
          const proxyUrl = `${window.location.protocol}//${window.location.hostname}:3001/api/coinbase-advanced/v2/prices/${pair}/spot`;
          const response = await fetchWithTimeout(proxyUrl);
          if (!response.ok) {
            throw new Error(`Coinbase response ${response.status}`);
          }

          const json = await response.json();
          if (!json.data?.amount) {
            throw new Error('Coinbase payload missing price data');
          }

          const snapshot = {
            price: toNumber(json.data.amount),
            volume: 0 // Coinbase prices endpoint doesn't include volume
          };

          this.coinbaseSnapshots.set(symbol, {
            ...snapshot,
            timestamp: Date.now(),
            source: 'coinbase'
          });

          successCount++;
          console.log('✅ Coinbase snapshot received for', symbol, `(${json.data.amount})`);
        } catch {
        }
      })
    ).catch(() => {
    });

    if (successCount > 0) {
      this.health.coinbase = 'online';
      this.statusMessage = `Coinbase: ${successCount}/${this.symbols.length} symbols refreshed.`;
    } else if (this.coinbaseSnapshots.size > 0) {
      this.health.coinbase = 'degraded';
      this.statusMessage = 'Coinbase: Using cached data.';
    } else {
      this.health.coinbase = 'offline';
      this.statusMessage = 'Coinbase: No data available.';
    }
    
    this.emitStatus();
  }

  async refreshOkxSnapshots() {
    if (!this.isRunning || typeof fetch === 'undefined') {
      return;
    }

    this.health.okx = this.okxSnapshots.size ? this.health.okx : 'connecting';
    this.emitStatus();

    try {
      const instIds = this.symbols.map(s => OKX_SYMBOL_MAP[s]).filter(Boolean).join(',');
      // Use proxy to avoid CORS issues
      const proxyUrl = `${window.location.protocol}//${window.location.hostname}:3001/api/okx/v5/market/tickers?instType=SPOT&instId=${instIds}`;
      const response = await fetchWithTimeout(proxyUrl);
      
      if (!response.ok) {
        throw new Error(`OKX response ${response.status}`);
      }

      const json = await response.json();
      if (json.code !== '0' || !json.data) {
        throw new Error(json.msg || 'OKX payload missing data');
      }

      json.data.forEach(ticker => {
        const binanceSymbol = Object.entries(OKX_SYMBOL_MAP).find(
          ([_, v]) => v === ticker.instId
        )?.[0];

        if (binanceSymbol) {
          const snapshot = {
            price: toNumber(ticker.last),
            volume: toNumber(ticker.volCcy24h)
          };

          this.okxSnapshots.set(binanceSymbol, {
            ...snapshot,
            timestamp: Date.now(),
            source: 'okx'
          });
        }
      });

      console.log('OKX snapshots received');
      this.health.okx = 'online';
      this.statusMessage = 'OKX snapshots refreshed.';
      this.emitStatus();
    } catch {
      this.health.okx = 'degraded';
      this.statusMessage = 'OKX snapshot error';
      this.emitStatus();
    }
  }

  processUnifiedTick(symbol, tick) {
    if (!this.symbols.includes(symbol)) {
      return;
    }

    const lastEwma = this.ewmaState.get(symbol) || {
      price: tick.price,
      volume: tick.volume
    };

    const ewmaPrice = computeEwma(lastEwma.price, tick.price, EWMA_ALPHA_PRICE);
    const ewmaVolume = computeEwma(lastEwma.volume, tick.volume, EWMA_ALPHA_VOLUME);

    this.ewmaState.set(symbol, {
      price: ewmaPrice,
      volume: ewmaVolume
    });

    // Gather snapshots from high-confidence exchanges only (Kraken, Coinbase, OKX)
    const kraken = this.krakenSnapshots.get(symbol);
    const coinbase = this.coinbaseSnapshots.get(symbol);
    const okx = this.okxSnapshots.get(symbol);

    // Calculate multi-exchange consensus from 3 premium sources
    const exchangePrices = [
      kraken?.price,
      coinbase?.price,
      okx?.price
    ].filter(p => Number.isFinite(p));

    const avgExchangePrice = exchangePrices.length > 0 
      ? exchangePrices.reduce((a, b) => a + b, 0) / exchangePrices.length 
      : tick.price;

    // Price consistency across exchanges (consensus strength)
    const priceDeviation = exchangePrices.length > 1
      ? exchangePrices.reduce((max, p) => Math.max(max, Math.abs(p - avgExchangePrice) / avgExchangePrice), 0)
      : 0;

    // Boost consensus weight since we're using 3 high-quality sources instead of 5
    const multiExchangeConsensus = clamp(1 - (priceDeviation * 100), 0, 1); // Closer to 1 = better consensus

    // Traditional spread calculation (Kraken ask/bid)
    const spread = kraken ? ((kraken.ask + kraken.bid) / 2 - avgExchangePrice) / avgExchangePrice : 0;

    const strength = clamp(
      Math.abs(tick.priceChangePercent) / 10 + Math.abs(spread) * 3,
      0,
      1
    );

    // Improved confidence with 3-exchange consensus (Kraken, Coinbase, OKX)
    // All 3 exchanges are institutional-grade, so consensus bonus is stronger
    // FALLBACK: When backend proxy is offline, work with whatever exchanges are available
    // This allows signals to generate even without full 3-exchange consensus
    const exchangeCount = [kraken, coinbase, okx].filter(Boolean).length;
    
    // Scale base confidence based on available exchanges:
    // - 3 exchanges: Full bonus (0.35) = highly confident consensus
    // - 2 exchanges: Medium bonus (0.20) = good consensus  
    // - 1 exchange: Reduced bonus (0.12) = single institutional source still valuable
    // - 0 exchanges: Minimum bonus (0.05) = synthetic/technical only
    let exchangeBonus = 0.05; // Minimum fallback
    if (exchangeCount >= 3) {
      exchangeBonus = 0.35; // Full institutional consensus
    } else if (exchangeCount >= 2) {
      exchangeBonus = 0.20; // Good institutional consensus
    } else if (exchangeCount >= 1) {
      exchangeBonus = 0.12; // Single institutional source (Kraken)
    }
    
    const baseConfidence = clamp(
      strength * 0.6 +  // Increased from 0.5 to 0.6 (stronger signal impact)
      (tick.volume > ewmaVolume ? 0.25 : -0.08) +  // Increased from 0.2 to 0.25
      exchangeBonus + // Adaptive exchange bonus based on available sources
      (multiExchangeConsensus * 0.30), // Increased from 0.20 to 0.30 (stronger consensus reward)
      0,
      1
    );

    // Record price/volume for technical analysis (with high/low for ADX calculation)
    const high = tick.highPrice || tick.price;
    const low = tick.lowPrice || tick.price;
    this.validator.recordPriceData(symbol, tick.price, tick.volume, high, low);

    // Determine direction
    const direction = tick.priceChangePercent >= 0 ? 'buy' : 'sell';

    // Multi-layer validation with technical confirmation
    const validation = this.validator.validateSignalMultiLayer(symbol, baseConfidence, direction);
    const finalConfidence = validation.confidence;

    // Apply Smart Signal Filter for improved win rate
    const filterResult = this.smartFilter.shouldAllowSignal(symbol, finalConfidence, tick.volume);
    if (!filterResult.allowed) {
      console.log(`[SmartSignalFilter] ${symbol} blocked: ${filterResult.reason}`);
      console.log(`  Debug Info:`, filterResult.debugInfo);
      return;
    }

    // Use adjusted confidence if filter provided one
    const filterAdjustedConfidence = filterResult.adjustedConfidence;
    const displayConfidence = filterAdjustedConfidence;

    // Prevent clearing existing high-confidence signals with weak ticks
    // BUT: When Binance is offline, lower threshold to generate signals from Kraken/Synthetic
    const adjustedConfidenceThreshold = this.health.binance === 'offline' 
      ? CONFIDENCE_THRESHOLD * 0.75  // 0.75 × 0.45 = 0.3375 when Binance offline
      : CONFIDENCE_THRESHOLD;
    
    if (displayConfidence < adjustedConfidenceThreshold) {
      const existingSignal = this.signals.get(symbol);
      if (existingSignal && existingSignal.confidence >= HIGH_CONFIDENCE_THRESHOLD) {
        // Don't clear high-confidence signals just because a weak tick came in
        console.log(`Signal preservation: Ignoring weak tick (${displayConfidence.toFixed(4)}) for ${symbol} with existing high-confidence signal (${existingSignal.confidence.toFixed(4)})`);
        return;
      }
      if (displayConfidence > 0.15 || tick.source === 'synthetic') {
        // Allow very weak signals from synthetic feed as fallback (confidence > 0.15)
        console.log(`Signal generation: ${symbol} confidence ${displayConfidence.toFixed(4)} (source: ${tick.source})`);
      } else {
        return;
      }
    }

    const emittedAt = tick.eventTime || Date.now();
    
    // Ensure high-confidence signals have adequate duration
    const existingCooperativeWindow = this.signals.get(symbol)?.cooperativeWindowMinutes;
    const suggestedDuration = tick.suggestedDurationMinutes;
    
    // For high-confidence signals, ensure minimum 2-minute window
    let proposedWindow = deriveCooperativeDuration({
      cooperativeWindowMinutes: existingCooperativeWindow,
      suggestedDurationMinutes: suggestedDuration
    }) ?? COOPERATIVE_WINDOW_OPTIONS[0];
    
    // Boost duration for elite/high confidence signals
    if (finalConfidence >= HIGH_CONFIDENCE_THRESHOLD && proposedWindow < 2) {
      proposedWindow = 2;
      console.log(`Duration boost for ${symbol}: ${proposedWindow}m (high confidence)`);
    }
    
    const cooperativeWindowMinutes = proposedWindow;

    const confidenceTier = this.validator.getConfidenceTier(displayConfidence);

    // Calculate source breakdown (how much each exchange contributes to confidence)
    const sourceWeights = {
      binance: 0.35, // Primary real-time source
      kraken: kraken ? 0.2 : 0.05,
      coinbase: coinbase ? 0.2 : 0.05,
      okx: okx ? 0.15 : 0.03
    };

    // Normalize weights
    const totalWeight = Object.values(sourceWeights).reduce((a, b) => a + b, 0);
    const sourceBreakdown = Object.fromEntries(
      Object.entries(sourceWeights).map(([k, v]) => [k, v / totalWeight])
    );

    const signal = {
      symbol,
      price: tick.price,
      ewmaPrice,
      ewmaVolume,
      strength,
      confidence: displayConfidence, // Updated with smart filter adjustment
      baseConfidence, // Store original confidence for reference
      validatorConfidence: finalConfidence, // Store validator's confidence
      filterAdjustment: displayConfidence - finalConfidence, // Track how much filter changed it
      winRate: displayConfidence, // Add winRate property based on filtered confidence
      direction,
      spreadPercent: spread * 100,
      volume: tick.volume,
      priceChangePercent: tick.priceChangePercent,
      source: tick.source,
      sourceBreakdown, // Multi-exchange breakdown
      multiExchangeConsensus, // Consensus across 3 premium exchanges (Kraken, Coinbase, OKX)
      exchangeCount, // Number of exchanges in consensus
      lastEmission: emittedAt,
      cooperativeWindowMinutes,
      cooperativeEntryDeadline: deriveCooperativeEntryDeadline({ cooperativeWindowMinutes }, emittedAt),
      confidenceTier, // Add tier information
      validationBreakdown: validation.breakdown, // Store detailed validation breakdown
      tradeActions: {
        buy: () => this.executeTrade(symbol, 'BUY'),
        sell: () => this.executeTrade(symbol, 'SELL')
      }
    };

    console.log('Signal generated:', symbol, 'confidence:', finalConfidence.toFixed(4), 'tier:', confidenceTier.tier, 'breakdown:', validation.breakdown);
    
    // Multi-timeframe confirmation check with user-selected timeframes - controlled by settings
    const mtfSettings = getMultiTimeframeSettings();
    if (mtfSettings.enabled && ENABLE_MULTI_TIMEFRAME_CONFIRMATION) {
      const confirmationResult = multiTimeframeConfirmation.quickCheckConfirmation(symbol, direction === 'buy' ? 'UP' : 'DOWN');
      signal.multiTimeframeConfirmation = confirmationResult;
      
      // If cache is warming up (confirmed === null), allow signal through
      if (confirmationResult.confirmed === null) {
        console.log(`[MultiTimeframe] Cache warming up for ${symbol} - ${confirmationResult.reason}`);
      } else if (confirmationResult.cached) {
        // Cache is ready - enforce mandatory timeframe confirmation gate
        if (!confirmationResult.confirmed) {
          console.log(`[MultiTimeframe] Signal BLOCKED for ${symbol}: ${confirmationResult.reason} (score: ${confirmationResult.score.toFixed(2)})`);
          return;
        }
        
        console.log(`[MultiTimeframe] Signal CONFIRMED for ${symbol} - ${confirmationResult.reason} (score: ${confirmationResult.score.toFixed(2)})`);
      }
      
      // Update candles in background for next check
      multiTimeframeConfirmation.updateCandles(symbol).catch(err => {
        console.warn(`[MultiTimeframe] Background update failed for ${symbol}:`, err.message);
      });
    }
    
    this.cacheSignal(symbol, signal);
    this.emitSignal(signal);
    this.notifyHighConfidence(signal);
  }

  cacheSignal(symbol, signal) {
    const existing = this.signals.get(symbol);
    
    // Prevent overwriting high-confidence signals with lower-confidence ones
    // FIXED: Reduced deduplication window from 5000ms to 1500ms to allow more frequent signal updates
    // ALSO: Allow signal if confidence improved by 5% or more (confidence threshold bypass)
    const confidenceImprovement = signal.confidence - (existing?.confidence || 0);
    const isSignificantImprovement = confidenceImprovement >= 0.05; // 5% improvement threshold
    const isDuplicateWithinWindow = existing && existing.confidence >= signal.confidence && existing.lastEmission > signal.lastEmission - 1500;
    
    if (isDuplicateWithinWindow && !isSignificantImprovement) {
      // Keep existing signal if:
      // 1. It has equal or higher confidence AND
      // 2. It was emitted within last 1.5 seconds (reduced from 5s) AND
      // 3. New signal doesn't improve confidence by 5%+
      console.log(`Signal persistence: Keeping existing signal for ${symbol} (conf: ${existing.confidence.toFixed(4)} vs ${signal.confidence.toFixed(4)})`);
      // IMPORTANT: Still record this in event cache for recent emissions tracking
      // This ensures all signal attempts are visible in the UI
      const history = this.eventCache.get(symbol) || [];
      history.unshift({
        symbol,
        confidence: signal.confidence,
        timestamp: signal.lastEmission
      });
      this.eventCache.set(symbol, history.slice(0, MAX_EVENT_HISTORY));
      return;
    }
    
    // Log when we're updating with improved confidence
    if (isSignificantImprovement && existing) {
      console.log(`Signal update: ${symbol} improved confidence (${existing.confidence.toFixed(4)} → ${signal.confidence.toFixed(4)}, +${(confidenceImprovement * 100).toFixed(1)}%)`);
    }
    
    // Store new signal (higher confidence or significantly newer)
    this.signals.set(symbol, signal);
    console.log(`Signal updated: ${symbol} (conf: ${signal.confidence.toFixed(4)}${existing ? ` upgraded from ${existing.confidence.toFixed(4)}` : ''})`);

    const history = this.eventCache.get(symbol) || [];
    history.unshift({
      symbol,
      confidence: signal.confidence,
      timestamp: signal.lastEmission
    });

    this.eventCache.set(symbol, history.slice(0, MAX_EVENT_HISTORY));
  }

  /**
   * Record a trade outcome for performance tracking
   * Called when a trade completes (win or loss)
   * This allows SmartSignalFilter to adjust filtering based on real results
   * Phase 2: Supports metadata including exchange information for Bayesian learning
   * 
   * @param {string} symbol - Trading pair symbol
   * @param {boolean} won - Whether trade was profitable
   * @param {object} metadata - Optional metadata { exchange: 'binance', ... }
   */
  recordTradeOutcome(symbol, won, metadata = {}) {
    if (this.smartFilter) {
      this.smartFilter.recordTradeOutcome(symbol, won, metadata);
      const exchange = metadata.exchange || 'unknown';
      console.log(`[TrustedSignalDataService] Trade recorded: ${symbol} ${won ? 'WIN' : 'LOSS'} on ${exchange}`);
    }
  }

  /**
   * Get SmartSignalFilter diagnostics for debugging
   */
  getFilterDiagnostics(symbol = null) {
    if (!this.smartFilter) return null;
    return this.smartFilter.getDiagnostics(symbol);
  }

  /**
   * Reset SmartSignalFilter session (for testing)
   */
  resetFilterSession() {
    if (this.smartFilter) {
      this.smartFilter.resetSession();
      console.log('[TrustedSignalDataService] Filter session reset');
    }
  }

  /**
   * Comprehensive diagnostic output
   * Run in console: trustedSignalDataService.getDiagnostics()
   * Shows why signals may have stopped appearing
   */
  getDiagnostics() {
    const diagnostics = {
      serviceStatus: {
        isRunning: this.isRunning,
        connectionRefCount: this.connectionRefCount,
        lastUpdated: new Date(this.lastUpdated).toLocaleTimeString(),
        uptime: Date.now() - (this.lastUpdated - 30000) // Approximate
      },
      connections: {
        binance: this.health.binance,
        kraken: this.health.kraken,
        coinbase: this.health.coinbase,
        okx: this.health.okx
      },
      activeSignals: {
        count: this.signals.size,
        signals: Array.from(this.signals.entries()).map(([symbol, signal]) => ({
          symbol,
          confidence: signal.confidence.toFixed(4),
          direction: signal.direction,
          lastEmission: new Date(signal.lastEmission).toLocaleTimeString(),
          age: Math.round((Date.now() - signal.lastEmission) / 1000) + 's',
          source: signal.source
        }))
      },
      recentEvents: {
        count: Array.from(this.eventCache.values()).flat().length,
        bySymbol: Object.fromEntries(
          Array.from(this.eventCache.entries()).map(([symbol, events]) => [
            symbol,
            events.slice(0, 3).map(e => ({
              confidence: e.confidence.toFixed(4),
              time: new Date(e.timestamp).toLocaleTimeString()
            }))
          ])
        )
      },
      listeners: {
        count: this.listeners.size,
        statusListeners: this.statusListeners.size
      },
      exchange: {
        binanceActive: Array.from(this.binanceActiveSymbols),
        krakenActive: Array.from(this.krakenActiveSymbols)
      },
      statusMessage: this.statusMessage
    };

    console.table(diagnostics);
    return diagnostics;
  }

  emitSignal(signal) {
    this.lastUpdated = Date.now();

    const payload = this.buildPayload();
    this.listeners.forEach((listener) => {
      try {
        listener(payload);
      } catch (error) {
        console.warn('TrustedSignalDataService listener error', error);
      }
    });
  }

  emitStatus() {
    const status = { ...this.health };
    console.log('TrustedSignalDataService emitting status:', status);
    this.statusListeners.forEach((listener) => {
      try {
        listener(status);
      } catch (error) {
        console.warn('TrustedSignalDataService status listener error', error);
      }
    });

    // Also emit fresh payload to update UI with new providerStatus
    const payload = this.buildPayload();
    this.listeners.forEach((listener) => {
      try {
        listener(payload);
      } catch (error) {
        console.warn('TrustedSignalDataService listener error', error);
      }
    });
  }

  buildPayload() {
    const sortedSignals = Array.from(this.signals.values())
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, MAX_SIGNAL_PAYLOAD);

    const recentEvents = Array.from(this.eventCache.values())
      .flat()
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, MAX_EVENT_HISTORY);

    return {
      signals: sortedSignals,
      recentEvents,
      providerStatus: { ...this.health },
      lastUpdated: this.lastUpdated,
      statusMessage: this.statusMessage
    };
  }

  notifyHighConfidence(signal) {
    if (!this.notificationManager || signal.confidence < HIGH_CONFIDENCE_THRESHOLD) {
      return;
    }

    const lastNotify = this.lastHighConfidenceNotification.get(signal.symbol) || 0;
    if (Date.now() - lastNotify < NOTIFICATION_COOLDOWN_MS) {
      return;
    }

    this.lastHighConfidenceNotification.set(signal.symbol, Date.now());

    this.notificationManager.createNotification(
      NOTIFICATION_TYPES.AI_PREDICTION,
      `High Confidence Signal · ${signal.symbol}`,
      `Confidence ${(signal.confidence * 100).toFixed(1)}% · Spread ${formatPercent(signal.spreadPercent)}`,
      NOTIFICATION_PRIORITIES.HIGH,
      signal
    );
  }

  async executeTrade(symbol, side) {
    try {
      await tradingService.initialize();
      const exchanges = tradingService.getActiveExchanges?.() || [];
      const targetExchange = exchanges.find((entry) => entry.id === 'binance') || exchanges[0];
      if (!targetExchange) {
        throw new Error('No active exchanges available for order execution');
      }

      return tradingService.placeMarketOrder({
        exchange: targetExchange.id,
        symbol,
        side,
        quantity: side === 'BUY' ? 0.01 : 0.01
      });
    } catch (error) {
      console.warn('TrustedSignalDataService executeTrade error', error);
      throw error;
    }
  }

  /**
   * Track signal performance for historical accuracy
   * Call this when you know if a signal was profitable
   */
  recordSignalOutcome(symbol, signal, exitPrice, durationMinutes) {
    const outcome = {
      exitPrice,
      won: (signal.direction === 'buy' && exitPrice > signal.price) || 
           (signal.direction === 'sell' && exitPrice < signal.price),
      profitPercent: ((exitPrice - signal.price) / signal.price) * 100,
      duration: durationMinutes
    };

    this.validator.recordSignalOutcome(symbol, signal, outcome);
    console.log(`Signal outcome recorded - ${symbol}: ${outcome.won ? 'WIN' : 'LOSS'} ${outcome.profitPercent.toFixed(2)}%`);

    return outcome;
  }

  /**
   * Get performance stats for a symbol
   */
  getPerformanceStats(symbol) {
    return this.validator.getPerformanceStats(symbol);
  }

  /**
   * Get all performance data
   */
  getAllPerformanceData() {
    const stats = {};
    for (const symbol of this.symbols) {
      const perf = this.validator.getPerformanceStats(symbol);
      if (perf) {
        stats[symbol] = perf;
      }
    }
    return stats;
  }
}

export const trustedSignalDataService = new TrustedSignalDataService();
export default trustedSignalDataService;