/**
 * Unified Data Utilities
 * Consolidates all data transformation and formatting functions
 * Eliminates duplication across components and services
 */

// ===========================
// FORMATTING UTILITIES
// ===========================

/**
 * Format currency values with proper locale and precision
 */
export const formatCurrency = (value, options = {}) => {
  const {
    currency = 'USDT',
    locale = 'en-US',
    minimumFractionDigits = 2,
    maximumFractionDigits = 2,
    compact = false
  } = options;

  if (value === null || value === undefined || isNaN(value)) {
    return '$0.00';
  }

  const formatOptions = {
    style: 'currency',
    currency,
    minimumFractionDigits,
    maximumFractionDigits
  };

  if (compact && Math.abs(value) >= 1000) {
    formatOptions.notation = 'compact';
    formatOptions.compactDisplay = 'short';
  }

  return new Intl.NumberFormat(locale, formatOptions).format(value);
};

/**
 * Format percentage values with proper sign and precision
 */
export const formatPercent = (value, options = {}) => {
  const {
    precision = 2,
    showSign = true,
    showPercent = true
  } = options;

  if (value === null || value === undefined || isNaN(value)) {
    return '0.00%';
  }

  const sign = showSign && value >= 0 ? '+' : '';
  const percent = showPercent ? '%' : '';
  
  return `${sign}${value.toFixed(precision)}${percent}`;
};

/**
 * Format large numbers with appropriate suffixes (K, M, B)
 */
export const formatNumber = (value, options = {}) => {
  const {
    precision = 2,
    compact = true,
    locale = 'en-US'
  } = options;

  if (value === null || value === undefined || isNaN(value)) {
    return '0';
  }

  if (!compact) {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: precision
    }).format(value);
  }

  const formatOptions = {
    notation: 'compact',
    compactDisplay: 'short',
    minimumFractionDigits: 0,
    maximumFractionDigits: precision
  };

  return new Intl.NumberFormat(locale, formatOptions).format(value);
};

/**
 * Format volume with appropriate units
 */
export const formatVolume = (value, options = {}) => {
  const { showUnit = true } = options;
  
  if (value === null || value === undefined || isNaN(value)) {
    return '0';
  }

  const formatted = formatNumber(value, { compact: true, precision: 1 });
  return showUnit ? `${formatted} Vol` : formatted;
};

/**
 * Format timestamp to readable date/time
 */
export const formatDateTime = (timestamp, options = {}) => {
  const {
    locale = 'en-US',
    dateStyle = 'short',
    timeStyle = 'short',
    showTime = true
  } = options;

  if (!timestamp) return 'N/A';

  const date = new Date(timestamp);
  
  if (isNaN(date.getTime())) return 'Invalid Date';

  const formatOptions = { dateStyle };
  if (showTime) {
    formatOptions.timeStyle = timeStyle;
  }

  return new Intl.DateTimeFormat(locale, formatOptions).format(date);
};

// ===========================
// DATA TRANSFORMATION UTILITIES
// ===========================

/**
 * Transform Binance WebSocket/API data to unified format
 */
export const transformBinanceData = (data) => {
  if (!data) return null;

  try {
    return {
      symbol: data.s || data.symbol,
      price: parseFloat(data.c || data.lastPrice || data.price || 0),
      change24h: parseFloat(data.P || data.priceChangePercent || 0),
      changeAmount: parseFloat(data.p || data.priceChange || 0),
      volume: parseFloat(data.v || data.volume || 0),
      high24h: parseFloat(data.h || data.highPrice || 0),
      low24h: parseFloat(data.l || data.lowPrice || 0),
      timestamp: Date.now(),
      lastUpdate: new Date(),
      // Additional fields that might be present
      openPrice: parseFloat(data.o || data.openPrice || 0),
      quoteVolume: parseFloat(data.q || data.quoteVolume || 0),
      trades: parseInt(data.count || data.trades || 0),
      weightedAvgPrice: parseFloat(data.w || data.weightedAvgPrice || 0)
    };
  } catch (error) {
    console.error('Error transforming Binance data:', error);
    return null;
  }
};

/**
 * Transform historical kline data to unified format
 */
export const transformKlineData = (klineArray) => {
  if (!Array.isArray(klineArray)) return [];

  return klineArray.map((kline, index) => {
    try {
      return {
        timestamp: parseInt(kline[0]),
        open: parseFloat(kline[1]),
        high: parseFloat(kline[2]),
        low: parseFloat(kline[3]),
        close: parseFloat(kline[4]),
        volume: parseFloat(kline[5]),
        closeTime: parseInt(kline[6]),
        quoteVolume: parseFloat(kline[7]),
        trades: parseInt(kline[8]),
        takerBuyBaseVolume: parseFloat(kline[9]),
        takerBuyQuoteVolume: parseFloat(kline[10]),
        date: new Date(parseInt(kline[0])),
        index
      };
    } catch (error) {
      console.error(`Error transforming kline data at index ${index}:`, error);
      return null;
    }
  }).filter(Boolean); // Remove null entries
};

/**
 * Transform CoinGecko data to unified format
 */
export const transformCoinGeckoData = (data) => {
  if (!data) return null;

  try {
    const marketData = data.market_data || {};
    const currentPrice = marketData.current_price?.usd || 0;
    const priceChange24h = marketData.price_change_percentage_24h || 0;

    return {
      symbol: data.symbol?.toUpperCase(),
      name: data.name,
      price: currentPrice,
      change24h: priceChange24h,
      changeAmount: marketData.price_change_24h || 0,
      volume: marketData.total_volume?.usd || 0,
      high24h: marketData.high_24h?.usd || 0,
      low24h: marketData.low_24h?.usd || 0,
      marketCap: marketData.market_cap?.usd || 0,
      marketCapRank: data.market_cap_rank || 0,
      circulatingSupply: marketData.circulating_supply || 0,
      totalSupply: marketData.total_supply || 0,
      maxSupply: marketData.max_supply || 0,
      ath: marketData.ath?.usd || 0,
      atl: marketData.atl?.usd || 0,
      timestamp: Date.now(),
      lastUpdate: new Date()
    };
  } catch (error) {
    console.error('Error transforming CoinGecko data:', error);
    return null;
  }
};

// ===========================
// DATA VALIDATION UTILITIES
// ===========================

/**
 * Validate and sanitize numeric input
 */
export const sanitizeNumber = (value, options = {}) => {
  const {
    min = -Infinity,
    max = Infinity,
    defaultValue = 0,
    precision = null
  } = options;

  if (value === null || value === undefined || value === '') {
    return defaultValue;
  }

  let num = typeof value === 'string' ? parseFloat(value) : Number(value);
  
  if (isNaN(num)) {
    return defaultValue;
  }

  // Apply bounds
  num = Math.max(min, Math.min(max, num));

  // Apply precision
  if (precision !== null && precision >= 0) {
    num = parseFloat(num.toFixed(precision));
  }

  return num;
};

/**
 * Validate market data structure
 */
export const validateMarketData = (data) => {
  if (!data || typeof data !== 'object') {
    return false;
  }

  const requiredFields = ['symbol', 'price'];
  const numericFields = ['price', 'change24h', 'volume', 'high24h', 'low24h'];

  // Check required fields
  for (const field of requiredFields) {
    if (!(field in data)) {
      return false;
    }
  }

  // Validate numeric fields
  for (const field of numericFields) {
    if (field in data && (isNaN(data[field]) || data[field] === null)) {
      return false;
    }
  }

  return true;
};

// ===========================
// SYMBOL UTILITIES
// ===========================

/**
 * Normalize symbol names for consistency
 */
export const normalizeSymbol = (symbol, symbolMap = {}) => {
  if (!symbol) return '';

  const defaultSymbolMap = {
    'bitcoin': 'BTC-USDT',
    'ethereum': 'ETH-USDT',
    'dogecoin': 'DOGE-USDT',
    'doge': 'DOGE-USDT',
    'shiba': 'SHIB-USDT',
    'cardano': 'ADA-USDT',
    'solana': 'SOL-USDT',
    'ripple': 'XRP-USDT',
    'binance': 'BNB-USDT',
    'polygon': 'MATIC-USDT',
    'avalanche': 'AVAX-USDT',
    'chainlink': 'LINK-USDT'
  };

  const combinedMap = { ...defaultSymbolMap, ...symbolMap };
  const normalized = symbol.toLowerCase().replace(/[^a-z]/g, '');
  
  return combinedMap[normalized] || symbol.toUpperCase();
};

/**
 * Extract base and quote currencies from symbol
 */
export const parseSymbol = (symbol) => {
  if (!symbol) return { base: '', quote: '' };

  const upperSymbol = symbol.toUpperCase();
  
  // Common quote currencies
  const quoteCurrencies = ['USDT', 'BUSD', 'USD', 'BTC', 'ETH', 'BNB'];
  
  for (const quote of quoteCurrencies) {
    if (upperSymbol.endsWith(quote)) {
      return {
        base: upperSymbol.slice(0, -quote.length),
        quote: quote
      };
    }
  }

  // Fallback: assume last 4 characters are quote
  if (upperSymbol.length > 4) {
    return {
      base: upperSymbol.slice(0, -4),
      quote: upperSymbol.slice(-4)
    };
  }

  return { base: upperSymbol, quote: '' };
};

// ===========================
// CALCULATION UTILITIES
// ===========================

/**
 * Calculate percentage change between two values
 */
export const calculatePercentageChange = (oldValue, newValue) => {
  if (!oldValue || oldValue === 0) return 0;
  return ((newValue - oldValue) / oldValue) * 100;
};

/**
 * Calculate moving average
 */
export const calculateMovingAverage = (data, period) => {
  if (!Array.isArray(data) || data.length < period) return [];

  const result = [];
  for (let i = period - 1; i < data.length; i++) {
    const slice = data.slice(i - period + 1, i + 1);
    const average = slice.reduce((sum, val) => sum + val, 0) / period;
    result.push(average);
  }
  return result;
};

/**
 * Calculate volatility (standard deviation of returns)
 */
export const calculateVolatility = (prices) => {
  if (!Array.isArray(prices) || prices.length < 2) return 0;

  const returns = [];
  for (let i = 1; i < prices.length; i++) {
    if (prices[i - 1] !== 0) {
      returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
    }
  }

  if (returns.length === 0) return 0;

  const mean = returns.reduce((sum, ret) => sum + ret, 0) / returns.length;
  const variance = returns.reduce((sum, ret) => sum + Math.pow(ret - mean, 2), 0) / returns.length;
  
  return Math.sqrt(variance);
};

// ===========================
// CACHE UTILITIES
// ===========================

/**
 * Create cache key from parameters
 */
export const createCacheKey = (...params) => {
  return params
    .filter(param => param !== null && param !== undefined)
    .map(param => String(param))
    .join('_');
};

/**
 * Check if cached data is still valid
 */
export const isCacheValid = (cachedItem, maxAge = 30000) => {
  if (!cachedItem || !cachedItem.timestamp) return false;
  return (Date.now() - cachedItem.timestamp) < maxAge;
};

// ===========================
// ERROR HANDLING UTILITIES
// ===========================

/**
 * Safe data access with fallback
 */
export const safeGet = (obj, path, defaultValue = null) => {
  try {
    const keys = path.split('.');
    let result = obj;
    
    for (const key of keys) {
      if (result === null || result === undefined) {
        return defaultValue;
      }
      result = result[key];
    }
    
    return result !== undefined ? result : defaultValue;
  } catch (error) {
    return defaultValue;
  }
};

/**
 * Retry function with exponential backoff
 */
export const withRetry = async (fn, options = {}) => {
  const {
    maxRetries = 3,
    baseDelay = 1000,
    maxDelay = 10000,
    retryCondition = () => true
  } = options;

  let lastError;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      if (attempt === maxRetries || !retryCondition(error)) {
        throw error;
      }
      
      const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
};

// Export all utilities as default object for convenience
export default {
  // Formatting
  formatCurrency,
  formatPercent,
  formatNumber,
  formatVolume,
  formatDateTime,
  
  // Data transformation
  transformBinanceData,
  transformKlineData,
  transformCoinGeckoData,
  
  // Data validation
  sanitizeNumber,
  validateMarketData,
  
  // Symbol utilities
  normalizeSymbol,
  parseSymbol,
  
  // Calculations
  calculatePercentageChange,
  calculateMovingAverage,
  calculateVolatility,
  
  // Cache utilities
  createCacheKey,
  isCacheValid,
  
  // Error handling
  safeGet,
  withRetry
};