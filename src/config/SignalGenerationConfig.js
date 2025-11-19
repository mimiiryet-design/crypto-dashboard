/**
 * Signal Generation Configuration
 * Centralized settings for signal generation, thresholds, and analysis parameters
 * Supports multiple trading modes: Scalping (1m), SwingTrade (5m), DayTrade (1h)
 */

export const TRADING_MODES = {
  SCALPING_1M: {
    name: 'Scalping (1-Minute)',
    timeframe: '1m',
    interval: 1,  // 1 minute candles
    confidenceThreshold: 0.30,  // Lower threshold for quick entries
    updateIntervalMs: 5000,      // Update every 5 seconds
    minCandlesRequired: 20,      // Need at least 20 candles
    enableFastSignals: true,
    description: 'Ultra-fast signals for quick scalp trades'
  },
  
  SCALPING_5M: {
    name: 'Scalping (5-Minute)',
    timeframe: '5m',
    interval: 5,  // 5 minute candles
    confidenceThreshold: 0.35,
    updateIntervalMs: 8000,
    minCandlesRequired: 20,
    enableFastSignals: true,
    description: 'Fast signals for 5-minute scalp trades'
  },
  
  SWING_TRADE_15M: {
    name: 'Swing Trade (15-Minute)',
    timeframe: '15m',
    interval: 15,
    confidenceThreshold: 0.40,
    updateIntervalMs: 15000,
    minCandlesRequired: 30,
    enableFastSignals: false,
    description: 'Balanced signals for 15-minute swing trades'
  },
  
  DAY_TRADE_1H: {
    name: 'Day Trade (1-Hour)',
    timeframe: '1h',
    interval: 60,
    confidenceThreshold: 0.45,
    updateIntervalMs: 30000,
    minCandlesRequired: 50,
    enableFastSignals: false,
    description: 'Conservative signals for 1-hour day trades'
  },
  
  POSITION_TRADE_4H: {
    name: 'Position Trade (4-Hour)',
    timeframe: '4h',
    interval: 240,
    confidenceThreshold: 0.50,
    updateIntervalMs: 60000,
    minCandlesRequired: 100,
    enableFastSignals: false,
    description: 'Reliable signals for 4-hour position trades'
  }
};

// Default trading mode (change to SCALPING_1M for quick trades)
export const DEFAULT_TRADING_MODE = TRADING_MODES.SCALPING_1M;

// Kraken symbols for infinite monitor (mapped from SymbolConverter)
export const KRAKEN_SYMBOLS_CONFIG = {
  symbols: [
    'XXBTZUSD',   // Bitcoin
    'XETHZUSD',   // Ethereum
    'XXRPZUSD',   // Ripple
    'ADAUSD',     // Cardano
    'SOLUSD',     // Solana
    'DOTUSD'      // Polkadot
  ],
  
  mappings: {
    'XXBTZUSD': 'EUR/USD',   // Bitcoin
    'XETHZUSD': 'GBP/USD',   // Ethereum
    'XXRPZUSD': 'NZD/USD',   // Ripple
    'ADAUSD': 'USD/CAD',     // Cardano
    'SOLUSD': 'AUD/USD',     // Solana
    'DOTUSD': 'EUR/GBP'      // Polkadot
  }
};

// Signal generation thresholds and parameters
export const SIGNAL_GENERATION_CONFIG = {
  // Confidence levels
  CONFIDENCE_THRESHOLD: 0.30,           // Minimum for signal generation
  HIGH_CONFIDENCE_THRESHOLD: 0.50,      // High confidence signals
  VERY_HIGH_CONFIDENCE_THRESHOLD: 0.70, // Very high confidence
  
  // Technical indicator weights
  RSI_WEIGHT: 0.25,
  MACD_WEIGHT: 0.25,
  BOLLINGER_WEIGHT: 0.25,
  VOLUME_WEIGHT: 0.25,
  
  // Fast signal generation (for scalping)
  FAST_SIGNAL_MODE: {
    enabled: true,
    volatilityMultiplier: 1.5,  // Increase sensitivity in volatile markets
    minVolume: 1.0,             // Minimum volume ratio
    minStrength: 0.25,          // Minimum signal strength
    maxWaitMs: 3000             // Max wait before emitting signal
  },
  
  // Cooldown and rate limiting
  NOTIFICATION_COOLDOWN_MS: 60000,      // 1 minute between same-symbol signals
  MULTI_EXCHANGE_REFRESH_MS: 10000,     // Refresh every 10 seconds
  API_TIMEOUT_MS: 8000,                 // 8 second timeout
  
  // Market regime detection
  VOLATILITY_THRESHOLD_HIGH: 2.5,
  VOLATILITY_THRESHOLD_LOW: 0.5
};

// Export current config based on mode
export const getSignalConfig = (tradingMode = DEFAULT_TRADING_MODE) => {
  return {
    ...SIGNAL_GENERATION_CONFIG,
    ...tradingMode,
    confidenceThreshold: tradingMode.confidenceThreshold
  };
};