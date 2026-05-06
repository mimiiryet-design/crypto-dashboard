/**
 * Unified Market Data Service
 * Uses API Key Manager for secure, multi-provider data fetching
 * Automatic fallback and load balancing across providers
 */

import axios from 'axios';
import { apiKeyManager } from './ApiKeyManager.js';
import { 
  errorHandler, 
  NetworkError, 
  APIError, 
  DataProcessingError 
} from './ErrorHandler.js';

export class UnifiedMarketDataService {
  constructor() {
    this.wsConnections = new Map();
    this.dataCache = new Map();
    this.subscribers = new Map();
    this.cacheExpiry = 30000; // 30 seconds
    this.requestQueue = new Map();
    
    // Provider-specific transformers
    this.dataTransformers = {
      coingecko: this.transformCoinGeckoData.bind(this),
      coinapi: this.transformCoinAPIData.bind(this),
      binance: this.transformBinanceData.bind(this),
      binance_us: this.transformBinanceData.bind(this)
    };

    // Symbol mapping for different providers
    this.symbolMappings = {
      coingecko: {
        'BTCUSDT': 'bitcoin',
        'ETHUSDT': 'ethereum',
        'DOGEUSDT': 'dogecoin',
        'ADAUSDT': 'cardano',
        'SOLUSDT': 'solana',
        'XRPUSDT': 'ripple',
        'BNBUSDT': 'binancecoin',
        'MATICUSDT': 'matic-network',
        'AVAXUSDT': 'avalanche-2',
        'LINKUSDT': 'chainlink',
        'SHIBUSDT': 'shiba-inu',
        'LTCUSDT': 'litecoin',
        'UNIUSDT': 'uniswap',
        'ATOMUSDT': 'cosmos'
      },
      coinapi: {
        'BTCUSDT': 'BTC/USDT',
        'ETHUSDT': 'ETH/USDT',
        'DOGEUSDT': 'DOGE/USDT',
        'ADAUSDT': 'ADA/USDT',
        'SOLUSDT': 'SOL/USDT',
        'XRPUSDT': 'XRP/USDT'
      },
      binance: {
        // Direct mapping - no transformation needed
      },
      binance_us: {
        // Direct mapping - no transformation needed
      }
    };

    this.initializeHealthMonitoring();
  }

  /**
   * Subscribe to real-time price updates with automatic provider selection
   */
  subscribe(symbol, callback) {
    const normalizedSymbol = this.normalizeSymbol(symbol);
    
    if (!this.subscribers.has(normalizedSymbol)) {
      this.subscribers.set(normalizedSymbol, new Set());
    }
    this.subscribers.get(normalizedSymbol).add(callback);
    
    // Try to get cached data first
    const cachedData = this.getCachedData(`current_${normalizedSymbol}`);
    if (cachedData) {
      callback(cachedData);
    }
    
    // Start real-time connection
    this.startRealTimeConnection(normalizedSymbol);
    
    // Get initial data if no cache
    if (!cachedData) {
      this.getCurrentData(normalizedSymbol).then(data => {
        if (data) callback(data);
      }).catch(error => {
        console.warn('Failed to get initial data:', error);
      });
    }
    
    return () => {
      const symbolSubscribers = this.subscribers.get(normalizedSymbol);
      if (symbolSubscribers) {
        symbolSubscribers.delete(callback);
        if (symbolSubscribers.size === 0) {
          this.stopRealTimeConnection(normalizedSymbol);
        }
      }
    };
  }

  /**
   * Get current market data with automatic provider fallback
   */
  async getCurrentData(symbol) {
    const normalizedSymbol = this.normalizeSymbol(symbol);
    
    // Check cache first
    const cached = this.getCachedData(`current_${normalizedSymbol}`);
    if (cached) return cached;
    
    // Check if request is already in progress
    const requestKey = `current_${normalizedSymbol}`;
    if (this.requestQueue.has(requestKey)) {
      return this.requestQueue.get(requestKey);
    }
    
    const requestPromise = this.fetchCurrentDataWithFallback(normalizedSymbol);
    this.requestQueue.set(requestKey, requestPromise);
    
    try {
      const data = await requestPromise;
      if (data) {
        this.setCachedData(`current_${normalizedSymbol}`, data);
      }
      return data;
    } finally {
      this.requestQueue.delete(requestKey);
    }
  }

  /**
   * Fetch current data with automatic provider fallback
   */
  async fetchCurrentDataWithFallback(symbol) {
    const providers = apiKeyManager.getAvailableProviders();
    let lastError = null;
    
    for (const provider of providers) {
      if (!provider.features.includes('market_data')) continue;
      
      // Check rate limiting
      if (!apiKeyManager.checkRateLimit(provider.id)) {
        console.warn(`Rate limit exceeded for ${provider.name}`);
        continue;
      }
      
      try {
        const data = await this.fetchFromProvider(provider.id, 'current', symbol);
        if (data) {
          console.log(`✅ Successfully fetched current data from ${provider.name}`);
          return data;
        }
      } catch (error) {
        lastError = error;
        console.warn(`❌ Failed to fetch from ${provider.name}:`, error.message);
        
        // Update provider health status
        apiKeyManager.updateHealthStatus(provider.id, {
          status: 'error',
          lastCheck: Date.now(),
          error: error.message,
          responseTime: null
        });
        
        continue;
      }
    }
    
    throw lastError || new Error('All providers failed to fetch current data');
  }

  /**
   * Get historical data with provider fallback
   */
  async getHistoricalData(symbol, interval = '1h', limit = 100) {
    const normalizedSymbol = this.normalizeSymbol(symbol);
    const cacheKey = `historical_${normalizedSymbol}_${interval}_${limit}`;
    
    // Check cache first (longer cache for historical data)
    const cached = this.getCachedData(cacheKey, 300000); // 5 minutes cache
    if (cached) return cached;
    
    const providers = apiKeyManager.getAvailableProviders()
      .filter(p => p.features.includes('historical'));
    
    let lastError = null;
    
    for (const provider of providers) {
      if (!apiKeyManager.checkRateLimit(provider.id)) continue;
      
      try {
        const data = await this.fetchFromProvider(provider.id, 'historical', normalizedSymbol, { interval, limit });
        if (data && data.length > 0) {
          this.setCachedData(cacheKey, data, 300000); // 5 minutes cache
          console.log(`✅ Successfully fetched historical data from ${provider.name}`);
          return data;
        }
      } catch (error) {
        lastError = error;
        console.warn(`❌ Failed to fetch historical data from ${provider.name}:`, error.message);
        continue;
      }
    }
    
    throw lastError || new Error('All providers failed to fetch historical data');
  }

  /**
   * Fetch data from a specific provider
   */
  async fetchFromProvider(providerId, dataType, symbol, options = {}) {
    const provider = apiKeyManager.providers[providerId];
    const keyData = apiKeyManager.getApiKey(providerId);
    
    if (!provider) {
      throw new Error(`Unknown provider: ${providerId}`);
    }
    
    const headers = this.buildHeaders(providerId, keyData);
    const url = this.buildUrl(providerId, dataType, symbol, options);
    
    const startTime = Date.now();
    
    try {
      const response = await axios.get(url, {
        headers,
        timeout: 10000
      });
      
      const responseTime = Date.now() - startTime;
      
      // Update provider health
      apiKeyManager.updateHealthStatus(providerId, {
        status: 'healthy',
        lastCheck: Date.now(),
        error: null,
        responseTime
      });
      
      // Transform data based on provider
      const transformer = this.dataTransformers[providerId];
      if (transformer) {
        return transformer(response.data, dataType, symbol, options);
      }
      
      return response.data;
      
    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      // Update provider health
      apiKeyManager.updateHealthStatus(providerId, {
        status: 'error',
        lastCheck: Date.now(),
        error: error.message,
        responseTime
      });
      
      if (error.response) {
        throw new APIError(
          `${provider.name} API error: ${error.response.data?.message || error.message}`,
          error.response.status,
          { provider: providerId, url, symbol }
        );
      } else if (error.request) {
        throw new NetworkError(
          `Network error with ${provider.name}`,
          { provider: providerId, url, symbol, timeout: error.code === 'ECONNABORTED' }
        );
      }
      
      throw error;
    }
  }

  /**
   * Build headers for API requests
   */
  buildHeaders(providerId, keyData) {
    const headers = {
      'Content-Type': 'application/json',
      'User-Agent': 'CryptoDashboard/1.0'
    };
    
    if (keyData && keyData.apiKey) {
      switch (providerId) {
        case 'coinapi':
          headers['X-CoinAPI-Key'] = keyData.apiKey;
          break;
        case 'coingecko':
          if (keyData.apiKey !== 'free') {
            headers['x-cg-pro-api-key'] = keyData.apiKey;
          }
          break;
        case 'binance':
        case 'binance_us':
          // For public endpoints, no key needed
          // For private endpoints, would need signature
          break;
      }
    }
    
    return headers;
  }

  /**
   * Build URL for API requests
   */
  buildUrl(providerId, dataType, symbol, options = {}) {
    const provider = apiKeyManager.providers[providerId];
    const baseUrl = provider.baseUrl;
    
    // Map symbol for provider
    const mappedSymbol = this.mapSymbolForProvider(providerId, symbol);
    
    switch (providerId) {
      case 'coingecko':
        if (dataType === 'current') {
          return `${baseUrl}/simple/price?ids=${mappedSymbol}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true`;
        } else if (dataType === 'historical') {
          const days = Math.min(options.limit || 30, 365);
          return `${baseUrl}/coins/${mappedSymbol}/market_chart?vs_currency=usd&days=${days}&interval=${options.interval || 'hourly'}`;
        }
        break;
        
      case 'coinapi':
        if (dataType === 'current') {
          return `${baseUrl}/exchangerate/${mappedSymbol.split('/')[0]}/USD`;
        } else if (dataType === 'historical') {
          const period = this.mapIntervalToCoinAPI(options.interval || '1h');
          return `${baseUrl}/ohlcv/${mappedSymbol}/history?period_id=${period}&limit=${options.limit || 100}`;
        }
        break;
        
      case 'binance':
      case 'binance_us':
        if (dataType === 'current') {
          return `${baseUrl}/ticker/24hr?symbol=${mappedSymbol}`;
        } else if (dataType === 'historical') {
          return `${baseUrl}/klines?symbol=${mappedSymbol}&interval=${options.interval || '1h'}&limit=${options.limit || 100}`;
        }
        break;
    }
    
    throw new Error(`Unsupported data type ${dataType} for provider ${providerId}`);
  }

  /**
   * Map symbol for specific provider
   */
  mapSymbolForProvider(providerId, symbol) {
    const mapping = this.symbolMappings[providerId];
    return mapping?.[symbol] || symbol;
  }

  /**
   * Map interval to CoinAPI format
   */
  mapIntervalToCoinAPI(interval) {
    const mapping = {
      '1m': '1MIN',
      '5m': '5MIN',
      '15m': '15MIN',
      '30m': '30MIN',
      '1h': '1HRS',
      '4h': '4HRS',
      '1d': '1DAY'
    };
    return mapping[interval] || '1HRS';
  }

  /**
   * Data transformers for different providers
   */
  transformCoinGeckoData(data, dataType, symbol, options) {
    if (dataType === 'current') {
      const coinId = this.mapSymbolForProvider('coingecko', symbol);
      const coinData = data[coinId];
      
      if (!coinData) return null;
      
      return {
        symbol: symbol,
        price: coinData.usd,
        change24h: coinData.usd_24h_change || 0,
        volume24h: coinData.usd_24h_vol || 0,
        timestamp: Date.now(),
        provider: 'coingecko'
      };
    } else if (dataType === 'historical') {
      return data.prices?.map((price, index) => ({
        timestamp: price[0],
        open: price[1],
        high: price[1],
        low: price[1],
        close: price[1],
        volume: data.total_volumes?.[index]?.[1] || 0,
        date: new Date(price[0])
      })) || [];
    }
    
    return data;
  }

  transformCoinAPIData(data, dataType, symbol, options) {
    if (dataType === 'current') {
      return {
        symbol: symbol,
        price: data.rate,
        change24h: 0, // CoinAPI doesn't provide 24h change in this endpoint
        volume24h: 0,
        timestamp: Date.now(),
        provider: 'coinapi'
      };
    } else if (dataType === 'historical') {
      return data.map(item => ({
        timestamp: new Date(item.time_period_start).getTime(),
        open: item.price_open,
        high: item.price_high,
        low: item.price_low,
        close: item.price_close,
        volume: item.volume_traded,
        date: new Date(item.time_period_start)
      }));
    }
    
    return data;
  }

  transformBinanceData(data, dataType, symbol, options) {
    if (dataType === 'current') {
      return {
        symbol: data.symbol,
        price: parseFloat(data.lastPrice),
        change24h: parseFloat(data.priceChangePercent),
        changeAmount: parseFloat(data.priceChange),
        volume24h: parseFloat(data.volume),
        high24h: parseFloat(data.highPrice),
        low24h: parseFloat(data.lowPrice),
        timestamp: Date.now(),
        provider: 'binance'
      };
    } else if (dataType === 'historical') {
      return data.map(kline => ({
        timestamp: kline[0],
        open: parseFloat(kline[1]),
        high: parseFloat(kline[2]),
        low: parseFloat(kline[3]),
        close: parseFloat(kline[4]),
        volume: parseFloat(kline[5]),
        date: new Date(kline[0])
      }));
    }
    
    return data;
  }

  /**
   * Start real-time connection for a symbol
   */
  startRealTimeConnection(symbol) {
    // Try to find a provider that supports real-time data
    const provider = apiKeyManager.getBestProvider('real_time');
    
    if (!provider) {
      console.warn('No provider available for real-time data');
      return;
    }
    
    if (provider.id === 'binance' || provider.id === 'binance_us') {
      this.startBinanceWebSocket(symbol, provider);
    }
    // Add other real-time providers as needed
  }

  /**
   * Start Binance WebSocket connection
   */
  startBinanceWebSocket(symbol, provider) {
    if (this.wsConnections.has(symbol)) return;
    
    const streamName = `${symbol.toLowerCase()}@ticker`;
    const wsUrl = `ws://localhost:3001/ws/tunnel?stream=${encodeURIComponent(streamName)}`;
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      console.log(`✅ Connected to ${symbol} WebSocket via ${provider.name}`);
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const marketData = this.transformBinanceData(data, 'current', symbol);
        
        // Cache the data
        this.setCachedData(`current_${symbol}`, marketData);
        
        // Notify subscribers
        const subscribers = this.subscribers.get(symbol);
        if (subscribers) {
          subscribers.forEach(callback => callback(marketData));
        }
      } catch (error) {
        console.error('Error parsing WebSocket data:', error);
      }
    };
    
    ws.onclose = () => {
      console.log(`❌ ${symbol} WebSocket closed`);
      this.wsConnections.delete(symbol);
    };
    
    ws.onerror = (error) => {
      console.error(`❌ ${symbol} WebSocket error:`, error);
    };
    
    this.wsConnections.set(symbol, ws);
  }

  /**
   * Stop real-time connection for a symbol
   */
  stopRealTimeConnection(symbol) {
    const ws = this.wsConnections.get(symbol);
    if (ws) {
      ws.close();
      this.wsConnections.delete(symbol);
    }
  }

  /**
   * Normalize symbol name
   */
  normalizeSymbol(symbol) {
    return symbol.toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  /**
   * Cache management
   */
  getCachedData(key, maxAge = this.cacheExpiry) {
    const cached = this.dataCache.get(key);
    if (cached && (Date.now() - cached.timestamp) < maxAge) {
      return cached.data;
    }
    return null;
  }

  setCachedData(key, data, maxAge = this.cacheExpiry) {
    this.dataCache.set(key, {
      data,
      timestamp: Date.now(),
      maxAge
    });
  }

  /**
   * Initialize health monitoring
   */
  initializeHealthMonitoring() {
    // Listen for API health changes
    if (typeof window !== 'undefined') {
      window.addEventListener('apiHealthChange', (event) => {
        const { provider, status } = event.detail;
        console.log(`🏥 Provider ${provider} health changed to ${status.status}`);
        
        if (status.status === 'error') {
          // Maybe switch to a different provider for active connections
          this.handleProviderError(provider);
        }
      });
    }
  }

  /**
   * Handle provider errors
   */
  handleProviderError(providerId) {
    // For now, just log the error
    // In the future, could implement automatic provider switching
    console.warn(`Provider ${providerId} is experiencing issues`);
  }

  /**
   * Get service statistics
   */
  getServiceStats() {
    return {
      providers: apiKeyManager.getProviderStats(),
      cache: {
        size: this.dataCache.size,
        keys: Array.from(this.dataCache.keys())
      },
      connections: {
        websockets: this.wsConnections.size,
        subscribers: this.subscribers.size
      }
    };
  }

  /**
   * Cleanup all connections
   */
  cleanup() {
    this.wsConnections.forEach((ws) => ws.close());
    this.wsConnections.clear();
    this.subscribers.clear();
    this.dataCache.clear();
    this.requestQueue.clear();
  }
}

// Singleton instance
export const unifiedMarketDataService = new UnifiedMarketDataService();