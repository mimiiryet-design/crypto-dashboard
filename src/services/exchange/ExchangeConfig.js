/**
 * Exchange Configuration Manager
 * Centralized configuration for all exchange clients
 */

export const EXCHANGE_CONFIGS = {
  binance: {
    id: 'binance',
    name: 'Binance',
    baseUrl: 'https://api.binance.com',
    features: ['spot', 'margin', 'futures'],
    rateLimitDelay: 50, // More aggressive rate limiting (1200 requests/minute)
    timeout: 30000,
    maxRetries: 3,
    retryDelay: 500,
    description: 'Major spot/futures exchange, high liquidity, WebSocket support',
    supportedPairs: ['BTC/USDT', 'ETH/USDT', 'BNB/USDT', 'SOL/USDT', 'XRP/USDT'],
    healthCheckInterval: 60000,
    requiresApiKey: true,
    requiresSecret: true
  },

  coinbase: {
    id: 'coinbase',
    name: 'Coinbase Pro',
    baseUrl: 'https://api.exchange.coinbase.com',
    features: ['spot', 'margin'],
    rateLimitDelay: 100, // 10 requests/second max
    timeout: 30000,
    maxRetries: 3,
    retryDelay: 800,
    description: 'US-based exchange, regulated, REST API',
    supportedPairs: ['BTC-USDT', 'ETH-USDT', 'USDC-USDT'],
    healthCheckInterval: 60000,
    requiresApiKey: true,
    requiresSecret: true,
    requiresPassphrase: true
  },

  kraken: {
    id: 'kraken',
    name: 'Kraken',
    baseUrl: 'https://api.kraken.com',
    features: ['spot', 'futures'],
    rateLimitDelay: 100, // API counter-based
    timeout: 30000,
    maxRetries: 2,
    retryDelay: 1000,
    description: 'European exchange, REST API, good for EUR pairs',
    supportedPairs: ['XBT/USD', 'ETH/USD', 'XRP/USD'],
    healthCheckInterval: 60000,
    requiresApiKey: true,
    requiresSecret: true
  },

  kucoin: {
    id: 'kucoin',
    name: 'KuCoin',
    baseUrl: 'https://api.kucoin.com',
    features: ['spot', 'margin', 'futures'],
    rateLimitDelay: 100, // 3 requests/second
    timeout: 30000,
    maxRetries: 3,
    retryDelay: 1000,
    description: 'Asian exchange, altcoin focus, REST API',
    supportedPairs: ['BTC-USDT', 'ETH-USDT', 'XRP-USDT'],
    healthCheckInterval: 60000,
    requiresApiKey: true,
    requiresSecret: true,
    requiresPassphrase: true
  },

  iqcent: {
    id: 'iqcent',
    name: 'IQCent',
    baseUrl: 'https://iqcent.com',
    features: ['binary_options', 'crypto'],
    rateLimitDelay: 200,
    timeout: 30000,
    maxRetries: 2,
    retryDelay: 1000,
    description: 'Binary options broker with crypto support',
    healthCheckInterval: 120000, // 2 minutes
    requiresApiKey: false,
    requiresSecret: false
  }
};

/**
 * Get configuration for an exchange
 */
export function getExchangeConfig(exchangeId) {
  const config = EXCHANGE_CONFIGS[exchangeId?.toLowerCase?.()];
  
  if (!config) {
    throw new Error(
      `Unknown exchange: ${exchangeId}. Supported: ${Object.keys(EXCHANGE_CONFIGS).join(', ')}`
    );
  }

  return { ...config }; // Return a copy to prevent mutations
}

/**
 * Get all supported exchanges
 */
export function getSupportedExchanges() {
  return Object.values(EXCHANGE_CONFIGS).map(config => ({
    id: config.id,
    name: config.name,
    description: config.description,
    features: config.features
  }));
}

/**
 * Validate exchange credentials against config
 */
export function validateCredentials(exchangeId, credentials) {
  const config = getExchangeConfig(exchangeId);
  const errors = [];

  if (config.requiresApiKey && !credentials.apiKey) {
    errors.push(`${config.name} requires API key`);
  }

  if (config.requiresSecret && !credentials.secret) {
    errors.push(`${config.name} requires API secret`);
  }

  if (config.requiresPassphrase && !credentials.passphrase) {
    errors.push(`${config.name} requires API passphrase`);
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Merge user config with defaults
 */
export function mergeConfig(exchangeId, userConfig = {}) {
  const baseConfig = getExchangeConfig(exchangeId);
  
  return {
    ...baseConfig,
    ...userConfig,
    id: baseConfig.id, // Prevent overriding exchange ID
    name: baseConfig.name // Prevent overriding exchange name
  };
}