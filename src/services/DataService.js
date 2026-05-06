/**
 * Unified Data Service for Crypto Dashboard
 * Consolidates all API requests and provides shared data management
 * Replaces redundant API calls found in App.jsx and other components
 */

import axios from 'axios';
import { 
  errorHandler, 
  NetworkError, 
  APIError, 
  WebSocketError, 
  DataProcessingError,
  ErrorTypes,
  ErrorSeverity 
} from './ErrorHandler.js';
import { apiConfig } from '../utils/ApiConfig.js';

class DataService {
  constructor() {
    this.cache = new Map();
    this.subscribers = new Map();
    this.websockets = new Map();
    this.requestQueue = new Map();
    this.lastUpdate = new Map();
    this.retryAttempts = new Map();
    
    // Configuration
    this.config = {
      cacheTimeout: 30000, // 30 seconds
      retryDelay: 2000,
      maxRetries: 3,
      requestTimeout: 15000,
      batchDelay: 100, // Batch requests within 100ms
    };

    // Symbol mapping for CoinGecko
    this.coinMapping = {
      BTCUSDT: 'bitcoin',
      ETHUSDT: 'ethereum',
      BNBUSDT: 'binancecoin',
      SOLUSDT: 'solana',
      XRPUSDT: 'ripple',
      ADAUSDT: 'cardano',
      DOTUSDT: 'polkadot',
      LINKUSDT: 'chainlink',
      LTCUSDT: 'litecoin',
      UNIUSDT: 'uniswap',
      MATICUSDT: 'matic-network',
      AVAXUSDT: 'avalanche-2',
      ATOMUSDT: 'cosmos',
      ALGOUSDT: 'algorand',
      VETUSDT: 'vechain'
    };

    // Initialize axios with default config
    this.axiosInstance = axios.create({
      timeout: this.config.requestTimeout,
      headers: {
        'Content-Type': 'application/json',
      }
    });

    // Add request interceptor for rate limiting
    this.setupRequestInterceptor();
  }

  setupRequestInterceptor() {
    this.axiosInstance.interceptors.request.use(
      (config) => {
        // Add timestamp to track request timing
        config.metadata = { startTime: new Date() };
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.axiosInstance.interceptors.response.use(
      (response) => {
        const endTime = new Date();
        const duration = endTime - response.config.metadata.startTime;
        console.log(`API Request completed in ${duration}ms: ${response.config.url}`);
        return response;
      },
      (error) => {
        // Transform axios errors to our error types
        let appError;
        
        if (error.response) {
          appError = new APIError(
            error.response.data?.message || error.message,
            error.response.status,
            {
              url: error.config?.url,
              method: error.config?.method,
              data: error.response.data
            }
          );
        } else if (error.request) {
          appError = new NetworkError(
            'Network request failed',
            {
              url: error.config?.url,
              method: error.config?.method,
              timeout: error.code === 'ECONNABORTED'
            }
          );
        } else {
          appError = new DataProcessingError(
            `Request setup error: ${error.message}`,
            { url: error.config?.url }
          );
        }
        
        return Promise.reject(appError);
      }
    );
  }

  /**
   * Subscribe to data updates for a specific symbol
   */
  subscribe(symbol, callback, dataTypes = ['market', 'binance', 'orderbook']) {
    const key = `${symbol}_${dataTypes.join('_')}`;
    
    if (!this.subscribers.has(key)) {
      this.subscribers.set(key, new Set());
    }
    
    this.subscribers.get(key).add(callback);

    // Return unsubscribe function
    return () => {
      const subscribers = this.subscribers.get(key);
      if (subscribers) {
        subscribers.delete(callback);
        if (subscribers.size === 0) {
          this.subscribers.delete(key);
          this.cleanup(symbol, dataTypes);
        }
      }
    };
  }

  /**
   * Notify all subscribers of data updates
   */
  notifySubscribers(symbol, dataType, data) {
    const keys = Array.from(this.subscribers.keys()).filter(key => 
      key.startsWith(symbol) && key.includes(dataType)
    );

    keys.forEach(key => {
      const subscribers = this.subscribers.get(key);
      if (subscribers) {
        subscribers.forEach(callback => {
          try {
            callback({ type: dataType, symbol, data });
          } catch (error) {
            errorHandler.handleError(
              new DataProcessingError(
                `Error in data subscriber callback`,
                { symbol, dataType, error: error.message }
              ),
              { showToast: false }
            );
          }
        });
      }
    });
  }

  /**
   * Get cached data or fetch if not available/expired
   */
  async getData(symbol, dataTypes = ['market', 'binance', 'orderbook']) {
    const cacheKey = `${symbol}_${dataTypes.join('_')}`;
    const cached = this.cache.get(cacheKey);
    const lastUpdate = this.lastUpdate.get(cacheKey);

    // Return cached data if still valid
    if (cached && lastUpdate && (Date.now() - lastUpdate < this.config.cacheTimeout)) {
      return cached;
    }

    // Fetch fresh data
    return this.fetchData(symbol, dataTypes);
  }

  /**
   * Fetch data for multiple types in parallel
   */
  async fetchData(symbol, dataTypes = ['market', 'binance', 'orderbook']) {
    const cacheKey = `${symbol}_${dataTypes.join('_')}`;
    
    // Check if request is already in progress
    if (this.requestQueue.has(cacheKey)) {
      return this.requestQueue.get(cacheKey);
    }

    const fetchPromise = this._performFetch(symbol, dataTypes);
    this.requestQueue.set(cacheKey, fetchPromise);

    try {
      const result = await fetchPromise;
      this.cache.set(cacheKey, result);
      this.lastUpdate.set(cacheKey, Date.now());
      this.retryAttempts.delete(cacheKey);
      
      // Notify subscribers
      dataTypes.forEach(type => {
        if (result[type]) {
          this.notifySubscribers(symbol, type, result[type]);
        }
      });

      return result;
    } catch (error) {
      console.error(`Error fetching data for ${symbol}:`, error);
      throw error;
    } finally {
      this.requestQueue.delete(cacheKey);
    }
  }

  /**
   * Perform the actual data fetching
   */
  async _performFetch(symbol, dataTypes) {
    const requests = [];
    const result = {};

    // Market data from CoinGecko
    if (dataTypes.includes('market')) {
      const coinId = this.coinMapping[symbol];
      if (coinId) {
        requests.push(
          this.axiosInstance.get(
            apiConfig.getCoinGeckoUrl(`/api/v3/coins/${coinId}?sparkline=true&include_24hr_vol=true&include_24hr_change=true`)
          ).then(response => {
            result.market = response.data;
          }).catch(error => {
            console.error(`CoinGecko API error for ${symbol}:`, error);
            result.market = null;
          })
        );
      }
    }

    // Binance ticker data
    if (dataTypes.includes('binance')) {
      requests.push(
        this.axiosInstance.get(
          apiConfig.getBinanceUrl(`/v3/ticker/24hr?symbol=${symbol}`)
        ).then(response => {
          result.binance = response.data;
        }).catch(error => {
          console.error(`Binance ticker API error for ${symbol}:`, error);
          result.binance = null;
        })
      );
    }

    // Binance kline data
    if (dataTypes.includes('klines')) {
      requests.push(
        this.axiosInstance.get(
          apiConfig.getBinanceUrl(`/v3/klines?symbol=${symbol}&interval=1h&limit=24`)
        ).then(response => {
          result.klines = response.data;
        }).catch(error => {
          console.error(`Binance klines API error for ${symbol}:`, error);
          result.klines = null;
        })
      );
    }

    // Order book data
    if (dataTypes.includes('orderbook')) {
      requests.push(
        this.axiosInstance.get(
          apiConfig.getBinanceUrl(`/v3/depth?symbol=${symbol}&limit=20`)
        ).then(response => {
          result.orderbook = response.data;
        }).catch(error => {
          console.error(`Binance orderbook API error for ${symbol}:`, error);
          result.orderbook = null;
        })
      );
    }

    // Historical data for backtesting
    if (dataTypes.includes('historical')) {
      requests.push(
        this.fetchHistoricalData(symbol).then(data => {
          result.historical = data;
        }).catch(error => {
          console.error(`Historical data error for ${symbol}:`, error);
          result.historical = null;
        })
      );
    }

    // Wait for all requests to complete
    await Promise.allSettled(requests);

    return result;
  }

  /**
   * Fetch historical data for backtesting
   */
  async fetchHistoricalData(symbol, interval = '1h', limit = 1000) {
    try {
      const response = await this.axiosInstance.get(
        apiConfig.getBinanceUrl(`/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`)
      );

      return response.data.map(kline => ({
        timestamp: new Date(kline[0]),
        open: parseFloat(kline[1]),
        high: parseFloat(kline[2]),
        low: parseFloat(kline[3]),
        close: parseFloat(kline[4]),
        volume: parseFloat(kline[5]),
        closeTime: new Date(kline[6]),
        quoteVolume: parseFloat(kline[7]),
        trades: parseInt(kline[8]),
        takerBuyBaseVolume: parseFloat(kline[9]),
        takerBuyQuoteVolume: parseFloat(kline[10])
      }));
    } catch (error) {
      console.error(`Error fetching historical data for ${symbol}:`, error);
      return [];
    }
  }

  /**
   * Setup WebSocket connection for real-time data
   */
  setupWebSocket(symbol, callback) {
    const wsKey = symbol.toLowerCase();
    
    // Close existing connection if any
    if (this.websockets.has(wsKey)) {
      this.websockets.get(wsKey).close();
    }

    const streamName = `${wsKey}@ticker`;
    const ws = new WebSocket(`ws://localhost:3001/ws/tunnel?stream=${encodeURIComponent(streamName)}`);
    
    ws.onopen = () => {
      console.log(`WebSocket connected for ${symbol}`);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        callback(data);
        this.notifySubscribers(symbol, 'websocket', data);
      } catch (error) {
        console.error('WebSocket message parsing error:', error);
      }
    };

    ws.onerror = (error) => {
      console.error(`WebSocket error for ${symbol}:`, error);
    };

    ws.onclose = () => {
      console.log(`WebSocket closed for ${symbol}`);
      // Auto-reconnect after delay
      setTimeout(() => {
        if (this.websockets.has(wsKey)) {
          this.setupWebSocket(symbol, callback);
        }
      }, this.config.retryDelay);
    };

    this.websockets.set(wsKey, ws);

    // Return cleanup function
    return () => {
      if (this.websockets.has(wsKey)) {
        this.websockets.get(wsKey).close();
        this.websockets.delete(wsKey);
      }
    };
  }

  /**
   * Batch multiple symbol requests
   */
  async batchFetch(symbols, dataTypes = ['market', 'binance']) {
    const requests = symbols.map(symbol => 
      this.getData(symbol, dataTypes).catch(error => ({
        symbol,
        error: error.message
      }))
    );

    const results = await Promise.allSettled(requests);
    
    return results.reduce((acc, result, index) => {
      acc[symbols[index]] = result.status === 'fulfilled' ? result.value : result.reason;
      return acc;
    }, {});
  }

  /**
   * Test symbol availability across APIs
   */
  async testSymbol(symbol) {
    const results = {
      symbol,
      coingecko: { available: false, error: null },
      binance: { available: false, error: null }
    };

    // Test CoinGecko
    const coinId = this.coinMapping[symbol];
    if (coinId) {
      try {
        await this.axiosInstance.get(
          apiConfig.getCoinGeckoUrl(`/api/v3/coins/${coinId}?sparkline=false`)
        );
        results.coingecko.available = true;
      } catch (error) {
        results.coingecko.error = error.message;
      }
    } else {
      results.coingecko.error = 'Symbol not found in mapping';
    }

    // Test Binance
    try {
      await this.axiosInstance.get(
        apiConfig.getBinanceUrl(`/api/v3/ticker/24hr?symbol=${symbol}`)
      );
      results.binance.available = true;
    } catch (error) {
      results.binance.error = error.message;
    }

    return results;
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      cacheSize: this.cache.size,
      activeSubscribers: Array.from(this.subscribers.values()).reduce(
        (total, set) => total + set.size, 0
      ),
      activeWebSockets: this.websockets.size,
      pendingRequests: this.requestQueue.size
    };
  }

  /**
   * Clear cache for specific symbol or all
   */
  clearCache(symbol = null) {
    if (symbol) {
      const keysToDelete = Array.from(this.cache.keys()).filter(key => 
        key.startsWith(symbol)
      );
      keysToDelete.forEach(key => {
        this.cache.delete(key);
        this.lastUpdate.delete(key);
      });
    } else {
      this.cache.clear();
      this.lastUpdate.clear();
    }
  }

  /**
   * Cleanup resources for symbol
   */
  cleanup(symbol, dataTypes) {
    const cacheKey = `${symbol}_${dataTypes.join('_')}`;
    this.cache.delete(cacheKey);
    this.lastUpdate.delete(cacheKey);
    this.requestQueue.delete(cacheKey);
    
    // Close WebSocket if no more subscribers
    const hasSubscribers = Array.from(this.subscribers.keys()).some(key => 
      key.startsWith(symbol)
    );
    
    if (!hasSubscribers) {
      const wsKey = symbol.toLowerCase();
      if (this.websockets.has(wsKey)) {
        this.websockets.get(wsKey).close();
        this.websockets.delete(wsKey);
      }
    }
  }

  /**
   * Destroy the service and cleanup all resources
   */
  destroy() {
    // Close all WebSocket connections
    this.websockets.forEach(ws => ws.close());
    this.websockets.clear();
    
    // Clear all caches and subscribers
    this.cache.clear();
    this.subscribers.clear();
    this.requestQueue.clear();
    this.lastUpdate.clear();
    this.retryAttempts.clear();
  }
}

// Create singleton instance
const dataService = new DataService();

export default dataService;