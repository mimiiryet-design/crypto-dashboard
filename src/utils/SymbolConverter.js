/**
 * Symbol Converter: Crypto → Forex Mapping
 * 
 * Converts cryptocurrency symbols to correlated Forex pairs for IQCent trading
 * Maps crypto signals to Forex pairs on the frontend side
 * Supports ALL 4 EXCHANGES: Kraken, Binance, Coinbase, OKX
 */

// ============================================
// EXCHANGE-SPECIFIC MAPPINGS (COMPLETE)
// ============================================

export const kraken_symbolMap = {
  'XXBTZUSD': 'EUR/USD',   // Bitcoin → EUR/USD (market leader)
  'XETHZUSD': 'GBP/USD',   // Ethereum → GBP/USD (major pair)
  'XXRPZUSD': 'NZD/USD',   // Ripple → NZD/USD (major pair)
  'XLTCZUSD': 'USD/CAD',   // Litecoin → USD/CAD
  'XZECZUSD': 'AUD/USD',   // Zcash → AUD/USD
  'DOTUSD': 'EUR/GBP'      // Polkadot → EUR/GBP (cross pair)
};

export const binance_symbolMap = {
  'BTCUSDT': 'EUR/USD',    // Bitcoin → EUR/USD (market leader)
  'ETHUSDT': 'GBP/USD',    // Ethereum → GBP/USD (major pair)
  'BNBUSDT': 'USD/JPY',    // BNB → USD/JPY
  'XRPUSDT': 'NZD/USD',    // Ripple → NZD/USD
  'ADAUSDT': 'USD/CAD',    // Cardano → USD/CAD
  'SOLUSDT': 'AUD/USD',    // Solana → AUD/USD
  'DOGEUSDT': 'EUR/GBP',   // Dogecoin → EUR/GBP
  'LTCUSDT': 'GBP/JPY'     // Litecoin → GBP/JPY
};

export const coinbase_symbolMap = {
  'BTC-USDT': 'EUR/USD',    // Bitcoin → EUR/USD
  'ETH-USDT': 'GBP/USD',    // Ethereum → GBP/USD
  'LINK-USDT': 'USD/JPY',   // Chainlink → USD/JPY
  'XRP-USDT': 'NZD/USD',    // Ripple → NZD/USD
  'ADA-USDT': 'USD/CAD',    // Cardano → USD/CAD
  'SOL-USDT': 'AUD/USD',    // Solana → AUD/USD
  'DOGE-USDT': 'EUR/GBP',   // Dogecoin → EUR/GBP
  'LTC-USDT': 'GBP/JPY'     // Litecoin → GBP/JPY
};

export const okx_symbolMap = {
  'BTC-USDT': 'EUR/USD',   // Bitcoin → EUR/USD
  'ETH-USDT': 'GBP/USD',   // Ethereum → GBP/USD
  'BNB-USDT': 'USD/JPY',   // BNB → USD/JPY
  'XRP-USDT': 'NZD/USD',   // Ripple → NZD/USD
  'ADA-USDT': 'USD/CAD',   // Cardano → USD/CAD
  'SOL-USDT': 'AUD/USD',   // Solana → AUD/USD
  'DOGE-USDT': 'EUR/GBP',  // Dogecoin → EUR/GBP
  'LTC-USDT': 'GBP/JPY'    // Litecoin → GBP/JPY
};

// ============================================
// UNIFIED SYMBOL MAP (FOR BACKWARD COMPATIBILITY)
// ============================================

export const symbolMap = {
  // Kraken format
  'XXBTZUSD': 'EUR/USD',
  'XETHZUSD': 'GBP/USD',
  'XXRPZUSD': 'NZD/USD',
  'XLTCZUSD': 'USD/CAD',
  'XZECZUSD': 'AUD/USD',
  'DOTUSD': 'EUR/GBP',
  
  // Binance format
  'BTCUSDT': 'EUR/USD',
  'ETHUSDT': 'GBP/USD',
  'BNBUSDT': 'USD/JPY',
  'XRPUSDT': 'NZD/USD',
  'ADAUSDT': 'USD/CAD',
  'SOLUSDT': 'AUD/USD',
  'DOGEUSDT': 'EUR/GBP',
  'LTCUSDT': 'GBP/JPY',
  
  // Coinbase format
  'BTC-USDT': 'EUR/USD',
  'ETH-USDT': 'GBP/USD',
  'LINK-USDT': 'USD/JPY',
  'XRP-USDT': 'NZD/USD',
  'ADA-USDT': 'USD/CAD',
  'SOL-USDT': 'AUD/USD',
  'DOGE-USDT': 'EUR/GBP',
  'LTC-USDT': 'GBP/JPY',
  
  // OKX format
  'BTC-USDT': 'EUR/USD',
  'ETH-USDT': 'GBP/USD',
  'BNB-USDT': 'USD/JPY',
  'XRP-USDT': 'NZD/USD',
  'ADA-USDT': 'USD/CAD',
  'SOL-USDT': 'AUD/USD',
  'DOGE-USDT': 'EUR/GBP',
  'LTC-USDT': 'GBP/JPY'
};

/**
 * Convert a cryptocurrency symbol to simple Forex format
 * E.g., BTCUSDT → BTC/USDT, ETHUSDT → ETH/USDT
 * @param {string} symbol - The crypto symbol (e.g., 'BTCUSDT', 'ETHUSDT')
 * @returns {string} - Simple Forex format (e.g., 'BTC/USDT')
 */
export const convertSymbolToSimpleForex = (symbol) => {
  if (!symbol) {
    console.warn('[SymbolConverter] Symbol is empty or undefined');
    return 'BTC/USDT'; // Default fallback
  }

  // If already in forex format with /, return as-is
  if (symbol.includes('/')) {
    return symbol;
  }

  // Handle Binance format (BTCUSDT, ETHUSDT, etc.)
  if (symbol.endsWith('USDT')) {
    const asset = symbol.slice(0, -4); // Remove 'USDT'
    return `${asset}/USDT`;
  }

  // Handle Binance format (BTCUSDC, ETHUSDC, etc.)
  if (symbol.endsWith('USDC')) {
    const asset = symbol.slice(0, -4); // Remove 'USDC'
    return `${asset}/USDC`;
  }

  // Handle Coinbase format (BTC-USD, ETH-USD, etc.)
  if (symbol.includes('-')) {
    return symbol.replace('-', '/');
  }

  // Handle Kraken format (XXBTZUSD → BTC/USD)
  // Common Kraken mappings
  const krakenMap = {
    'XXBTZUSD': 'BTC/USD',
    'XETHZUSD': 'ETH/USD',
    'XXRPZUSD': 'XRP/USD',
    'XLTCZUSD': 'LTC/USD',
    'XZECZUSD': 'ZEC/USD',
    'DOTUSD': 'DOT/USD'
  };

  if (krakenMap[symbol]) {
    return krakenMap[symbol];
  }

  // If no pattern matches, add /USDT as default
  return `${symbol}/USDT`;
};

/**
 * Convert a cryptocurrency symbol to its correlated Forex pair
 * @param {string} symbol - The crypto symbol (e.g., 'BTCUSDT', 'ETHUSDT')
 * @returns {string} - The Forex pair (e.g., 'EUR/USD', 'GBP/USD')
 */
export const convertSymbolToForex = (symbol) => {
  if (!symbol) {
    console.warn('[SymbolConverter] Symbol is empty or undefined');
    return 'EUR/USD'; // Default fallback
  }

  const forex = symbolMap[symbol];
  
  if (forex) {
    console.log(`[SymbolConverter] ✅ Converted: ${symbol} → ${forex}`);
    return forex;
  }

  // If symbol not in map, return as-is (might already be Forex)
  if (symbol.includes('/')) {
    console.log(`[SymbolConverter] ℹ️ Symbol already in Forex format: ${symbol}`);
    return symbol;
  }

  console.warn(`[SymbolConverter] ⚠️ Unknown symbol: ${symbol}, using default EUR/USD`);
  return 'EUR/USD';
};

/**
 * Reverse mapping: Get crypto symbol from Forex pair
 * Useful for logging/debugging
 * @param {string} forexPair - The Forex pair (e.g., 'EUR/USD')
 * @returns {string|null} - The crypto symbol or null if not found
 */
export const getOriginalSymbol = (forexPair) => {
  for (const [crypto, forex] of Object.entries(symbolMap)) {
    if (forex === forexPair) {
      return crypto;
    }
  }
  return null;
};

/**
 * Get all available mappings as an array
 * @returns {Array} - Array of {crypto, forex} objects
 */
export const getAllMappings = () => {
  return Object.entries(symbolMap).map(([crypto, forex]) => ({
    crypto,
    forex
  }));
};

/**
 * Get all unique Forex pairs across all exchanges
 * @returns {Array} - Unique forex pairs (e.g., ['EUR/USD', 'GBP/USD', ...])
 */
export const getAllForexPairs = () => {
  const allPairs = new Set();
  [kraken_symbolMap, binance_symbolMap, coinbase_symbolMap, okx_symbolMap].forEach(map => {
    Object.values(map).forEach(forexPair => allPairs.add(forexPair));
  });
  return Array.from(allPairs).sort();
};

/**
 * Get all currencies (forex pairs) available from a specific exchange
 * @param {string} exchange - Exchange name (kraken, binance, coinbase, okx)
 * @returns {Object} - { symbol -> forexPair } mapping for that exchange
 */
export const getExchangeMapping = (exchange) => {
  switch (exchange.toLowerCase()) {
    case 'kraken':
      return kraken_symbolMap;
    case 'binance':
      return binance_symbolMap;
    case 'coinbase':
      return coinbase_symbolMap;
    case 'okx':
      return okx_symbolMap;
    default:
      return symbolMap;
  }
};

/**
 * Get all mappings grouped by exchange
 * @returns {Object} - { exchangeName -> { symbol -> forexPair } }
 */
export const getAllExchangeMappings = () => {
  return {
    kraken: kraken_symbolMap,
    binance: binance_symbolMap,
    coinbase: coinbase_symbolMap,
    okx: okx_symbolMap
  };
};

/**
 * Get all unique forex pairs with their count across exchanges
 * @returns {Object} - { forexPair -> count, ... }
 */
export const getForexPairFrequency = () => {
  const frequency = {};
  [kraken_symbolMap, binance_symbolMap, coinbase_symbolMap, okx_symbolMap].forEach(map => {
    Object.values(map).forEach(forexPair => {
      frequency[forexPair] = (frequency[forexPair] || 0) + 1;
    });
  });
  return frequency;
};

/**
 * Get all crypto symbols available from a specific exchange
 * @param {string} exchange - Exchange name (kraken, binance, coinbase, okx)
 * @returns {Array} - Array of crypto symbols
 */
export const getExchangeSymbols = (exchange) => {
  const mapping = getExchangeMapping(exchange);
  return Object.keys(mapping);
};

export default {
  symbolMap,
  kraken_symbolMap,
  binance_symbolMap,
  coinbase_symbolMap,
  okx_symbolMap,
  convertSymbolToSimpleForex,
  convertSymbolToForex,
  getOriginalSymbol,
  getAllMappings,
  getAllForexPairs,
  getExchangeMapping,
  getAllExchangeMappings,
  getForexPairFrequency,
  getExchangeSymbols
};