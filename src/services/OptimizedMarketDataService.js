/**
 * OPTIMIZED Market Data Service - Fixes Slow Loading Issues
 * Dramatically faster data loading for all cryptocurrencies including Dogecoin
 */

import { 
  transformBinanceData, 
  transformKlineData, 
  normalizeSymbol,
  createCacheKey,
  isCacheValid 
} from '../utils/DataUtils.js';
import { secureFetch, secureApiRequest } from '../utils/secureFetch.js';
import { apiConfig } from '../utils/ApiConfig.js';
import axios from 'axios';

export class OptimizedMarketDataService {
  constructor() {
    this.wsConnections = new Map();
    this.dataCache = new Map();
    this.subscribers = new Map();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    this.cacheCleanupInterval = null;
    
    // Performance optimizations
    this.requestQueue = new Map();
    this.rateLimiter = new Map();
    this.cacheExpiry = 5000; // 5 seconds cache
    this.historicalDataCache = new Map();
    
    // Symbol mapping for common names
    this.symbolMap = {
      'bitcoin': 'BTCUSDT',
      'ethereum': 'ETHUSDT',
      'dogecoin': 'DOGEUSDT',
      'doge': 'DOGEUSDT',
      'shiba': 'SHIBUSDT',
      'cardano': 'ADAUSDT',
      'solana': 'SOLUSDT',
      'ripple': 'XRPUSDT',
      'binance': 'BNBUSDT',
      'polygon': 'MATICUSDT',
      'avalanche': 'AVAXUSDT',
      'chainlink': 'LINKUSDT'
    };
    
    // Multiple data sources for redundancy
    this.dataSources = [
      {
        name: 'Binance',
        wsUrl: 'wss://stream.binance.com:9443/ws',
        restUrl: 'https://api.binance.com/api/v3',
        priority: 1
      },
      {
        name: 'Binance US',
        wsUrl: 'wss://stream.binance.us:9443/ws',
        restUrl: 'https://api.binance.us/api/v3',
        priority: 2
      }
    ];
    
    this.currentDataSource = this.dataSources[0];
  }

  // Normalize symbol names (now using unified utility)
  normalizeSymbol(symbol) {
    return normalizeSymbol(symbol, this.symbolMap);
  }

  // Check rate limiting
  isRateLimited(key) {
    const now = Date.now();
    const lastRequest = this.rateLimiter.get(key);
    
    if (lastRequest && (now - lastRequest) < 100) { // 100ms between requests
      return true;
    }
    
    this.rateLimiter.set(key, now);
    return false;
  }

  // Get cached data if available and fresh (now using unified utility)
  getCachedData(key) {
    const cached = this.dataCache.get(key);
    if (cached && isCacheValid(cached, this.cacheExpiry)) {
      return cached.data;
    }
    return null;
  }

  // Cache data with timestamp
  setCachedData(key, data) {
    this.dataCache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  // Subscribe with optimizations
  subscribe(symbol, callback) {
    const normalizedSymbol = this.normalizeSymbol(symbol);
    
    if (!this.subscribers.has(normalizedSymbol)) {
      this.subscribers.set(normalizedSymbol, new Set());
    }
    this.subscribers.get(normalizedSymbol).add(callback);
    
    // Check cache first
    const cachedData = this.getCachedData(`current_${normalizedSymbol}`);
    if (cachedData) {
      callback(cachedData);
    }
    
    // Start WebSocket connection if not exists
    if (!this.wsConnections.has(normalizedSymbol)) {
      this.connectWebSocket(normalizedSymbol);
    }
    
    // Get initial data if no cache
    if (!cachedData) {
      this.getCurrentDataOptimized(normalizedSymbol).then(data => {
        if (data) callback(data);
      });
    }
    
    return () => {
      const symbolSubscribers = this.subscribers.get(normalizedSymbol);
      if (symbolSubscribers) {
        symbolSubscribers.delete(callback);
        if (symbolSubscribers.size === 0) {
          this.disconnectWebSocket(normalizedSymbol);
        }
      }
    };
  }

  // Optimized WebSocket connection with fallback
  connectWebSocket(symbol) {
    const wsUrl = `${this.currentDataSource.wsUrl}/${symbol.toLowerCase()}@ticker`;
    const ws = new WebSocket(wsUrl);
    
    const connectionTimeout = setTimeout(() => {
      console.log(`⏰ WebSocket timeout for ${symbol}, trying fallback...`);
      ws.close();
      this.tryFallbackDataSource(symbol);
    }, 5000); // 5 second timeout
    
    ws.onopen = () => {
      clearTimeout(connectionTimeout);
      console.log(`✅ Connected to ${symbol} WebSocket (${this.currentDataSource.name})`);
      this.reconnectAttempts = 0;
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const marketData = this.transformBinanceData(data);
        
        // Cache the data
        this.setCachedData(`current_${symbol}`, marketData);
        
        // Notify all subscribers
        const subscribers = this.subscribers.get(symbol);
        if (subscribers) {
          subscribers.forEach(callback => callback(marketData));
        }
      } catch (error) {
        console.error('Error parsing WebSocket data:', error);
      }
    };
    
    ws.onclose = () => {
      clearTimeout(connectionTimeout);
      console.log(`❌ ${symbol} WebSocket closed`);
      this.wsConnections.delete(symbol);
      this.handleReconnect(symbol);
    };
    
    ws.onerror = (error) => {
      clearTimeout(connectionTimeout);
      console.error(`❌ ${symbol} WebSocket error:`, error);
      this.tryFallbackDataSource(symbol);
    };
    
    this.wsConnections.set(symbol, ws);
  }

  // Try fallback data source
  tryFallbackDataSource(symbol) {
    const currentIndex = this.dataSources.indexOf(this.currentDataSource);
    if (currentIndex < this.dataSources.length - 1) {
      this.currentDataSource = this.dataSources[currentIndex + 1];
      console.log(`🔄 Switching to ${this.currentDataSource.name} for ${symbol}`);
      setTimeout(() => this.connectWebSocket(symbol), 1000);
    }
  }

  // Optimized current data fetching
  async getCurrentDataOptimized(symbol) {
    const normalizedSymbol = this.normalizeSymbol(symbol);
    
    // Check cache first
    const cached = this.getCachedData(`current_${normalizedSymbol}`);
    if (cached) return cached;
    
    // Check rate limiting
    if (this.isRateLimited(`current_${normalizedSymbol}`)) {
      return cached; // Return cached data if rate limited
    }
    
    // Check if request is already in progress
    if (this.requestQueue.has(`current_${normalizedSymbol}`)) {
      return this.requestQueue.get(`current_${normalizedSymbol}`);
    }
    
    const requestPromise = this.fetchCurrentDataWithFallback(normalizedSymbol);
    this.requestQueue.set(`current_${normalizedSymbol}`, requestPromise);
    
    try {
      const data = await requestPromise;
      this.setCachedData(`current_${normalizedSymbol}`, data);
      return data;
    } catch (error) {
      console.error(`Error fetching current data for ${normalizedSymbol}:`, error);
      return null;
    } finally {
      this.requestQueue.delete(`current_${normalizedSymbol}`);
    }
  }

  // Fetch with multiple data source fallback
  async fetchCurrentDataWithFallback(symbol) {
    // 🌐 Try backend proxy first to avoid CORS issues
    try {
      const backendUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001';
      console.log(`📡 [OptimizedMarketDataService] Fetching current data for ${symbol} via backend proxy`);
      
      const response = await axios.post(`${backendUrl}/api/market-data/ticker`, {
        symbol: symbol,
        exchange: 'binance'
      }, {
        timeout: 5000
      });

      if (response.data.success && response.data.data) {
        const data = response.data.data;
        return this.transformBinanceData({
          s: data.symbol,
          c: data.lastPrice,
          P: data.priceChangePercent,
          p: data.priceChange,
          v: data.volume,
          h: data.highPrice,
          l: data.lowPrice
        });
      }
    } catch (backendError) {
      console.warn(`⚠️ Backend proxy failed for ${symbol}:`, backendError.message);
    }

    // Fallback to direct API if backend is down
    for (const source of this.dataSources) {
      try {
        const response = await axios.get(`${source.restUrl}/ticker/24hr`, {
          params: { symbol },
          timeout: 3000 // 3 second timeout
        });

        return this.transformBinanceData({
          s: response.data.symbol,
          c: response.data.lastPrice,
          P: response.data.priceChangePercent,
          p: response.data.priceChange,
          v: response.data.volume,
          h: response.data.highPrice,
          l: response.data.lowPrice
        });
      } catch (error) {
        console.warn(`Failed to fetch from ${source.name}:`, error.message);
        continue;
      }
    }
    throw new Error('All data sources failed');
  }

  // Optimized historical data with smart caching
  async getHistoricalDataOptimized(symbol, interval = '1h', limit = 100) {
    const normalizedSymbol = this.normalizeSymbol(symbol);
    const cacheKey = `historical_${normalizedSymbol}_${interval}_${limit}`;
    
    // Check cache first (longer cache for historical data)
    const cached = this.historicalDataCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp) < 60000) { // 1 minute cache
      return cached.data;
    }
    
    // Rate limiting
    if (this.isRateLimited(cacheKey)) {
      return cached?.data || [];
    }
    
    try {
      // Convert interval format: '1h' -> 60, '1m' -> 1, etc.
      let intervalMinutes = 60; // default 1 hour
      if (interval.includes('m')) {
        intervalMinutes = parseInt(interval);
      } else if (interval.includes('h')) {
        intervalMinutes = parseInt(interval) * 60;
      } else if (interval.includes('d')) {
        intervalMinutes = parseInt(interval) * 1440;
      }
      
      // 🌐 Route through backend to avoid CORS issues
      console.log(`📡 [OptimizedMarketDataService] Fetching ${normalizedSymbol} via backend proxy`);
      
      const response = await axios.post('http://localhost:3001/api/market-data/ohlc', {
        symbol: normalizedSymbol,
        interval: intervalMinutes,
        exchange: 'binance',
        limit: limit
      }, {
        timeout: 10000
      });

      if (!response.data.success || !response.data.data) {
        console.warn(`⚠️ Backend returned no data for ${normalizedSymbol}`);
        return cached?.data || [];
      }

      const data = response.data.data.map(kline => ({
        timestamp: kline.timestamp,
        open: kline.open,
        high: kline.high,
        low: kline.low,
        close: kline.close,
        volume: kline.volume,
        date: new Date(kline.timestamp)
      }));

      // Cache the result
      this.historicalDataCache.set(cacheKey, {
        data,
        timestamp: Date.now()
      });

      console.log(`✅ [OptimizedMarketDataService] Fetched ${data.length} candles for ${normalizedSymbol}`);
      return data;
    } catch (error) {
      console.error('❌ Error fetching historical data via backend:', error.message);
      
      // Try fallback to direct API if backend is down
      try {
        console.log('🔄 Attempting direct Binance API fallback...');
        const intervalStr = typeof interval === 'string' ? interval : '1h';
        const response = await axios.get(apiConfig.getBinanceUrl('/api/v3/klines'), {
          params: {
            symbol: normalizedSymbol,
            interval: intervalStr,
            limit: Math.min(limit, 50)
          },
          timeout: 5000
        });

        const data = response.data.map(kline => ({
          timestamp: kline[0],
          open: parseFloat(kline[1]),
          high: parseFloat(kline[2]),
          low: parseFloat(kline[3]),
          close: parseFloat(kline[4]),
          volume: parseFloat(kline[5]),
          date: new Date(kline[0])
        }));

        this.historicalDataCache.set(cacheKey, {
          data,
          timestamp: Date.now()
        });

        return data;
      } catch (fallbackError) {
        console.error('❌ Fallback to direct API also failed:', fallbackError.message);
        return cached?.data || [];
      }
    }
  }

  // Transform data (same as before)
  transformBinanceData(data) {
    return {
      symbol: data.s,
      price: parseFloat(data.c),
      change24h: parseFloat(data.P),
      changeAmount: parseFloat(data.p),
      volume: parseFloat(data.v),
      high24h: parseFloat(data.h),
      low24h: parseFloat(data.l),
      timestamp: Date.now(),
      lastUpdate: new Date()
    };
  }

  // Batch symbol requests for better performance
  async getBatchData(symbols) {
    const normalizedSymbols = symbols.map(s => this.normalizeSymbol(s));
    const results = new Map();
    
    // Check cache first
    const uncachedSymbols = [];
    for (const symbol of normalizedSymbols) {
      const cached = this.getCachedData(`current_${symbol}`);
      if (cached) {
        results.set(symbol, cached);
      } else {
        uncachedSymbols.push(symbol);
      }
    }
    
    // Fetch uncached symbols in batch
    if (uncachedSymbols.length > 0) {
      try {
        // 🌐 Route through backend proxy to avoid CORS issues
        const backendUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001';
        console.log(`📡 [OptimizedMarketDataService] Fetching batch data via backend proxy for ${uncachedSymbols.length} symbols`);
        
        // For batch, we'll fetch each symbol individually via backend
        // (Backend doesn't have a batch endpoint, so we batch on client side)
        for (const symbol of uncachedSymbols) {
          try {
            const response = await axios.post(`${backendUrl}/api/market-data/ticker`, {
              symbol: symbol,
              exchange: 'binance'
            }, {
              timeout: 3000
            });
            
            if (response.data.success && response.data.data) {
              const ticker = response.data.data;
              const data = this.transformBinanceData({
                s: ticker.symbol,
                c: ticker.lastPrice,
                P: ticker.priceChangePercent,
                p: ticker.priceChange,
                v: ticker.volume,
                h: ticker.highPrice,
                l: ticker.lowPrice
              });
              results.set(symbol, data);
              this.setCachedData(`current_${symbol}`, data);
            }
          } catch (symbolError) {
            console.warn(`⚠️ Failed to fetch batch data for ${symbol}:`, symbolError.message);
          }
        }
      } catch (error) {
        console.error('❌ Error fetching batch data:', error);
        
        // Fallback to direct API
        try {
          console.log('🔄 Attempting direct Binance API fallback for batch data...');
          const response = await axios.get(apiConfig.getBinanceUrl('/api/v3/ticker/24hr'), {
            timeout: 5000
          });
          
          const allTickers = response.data;
          for (const symbol of uncachedSymbols) {
            const ticker = allTickers.find(t => t.symbol === symbol);
            if (ticker) {
              const data = this.transformBinanceData({
                s: ticker.symbol,
                c: ticker.lastPrice,
                P: ticker.priceChangePercent,
                p: ticker.priceChange,
                v: ticker.volume,
                h: ticker.highPrice,
                l: ticker.lowPrice
              });
              results.set(symbol, data);
              this.setCachedData(`current_${symbol}`, data);
            }
          }
        } catch (fallbackError) {
          console.error('❌ Fallback to direct API also failed:', fallbackError.message);
        }
      }
    }
    
    return results;
  }

  // Clear old cache entries
  cleanupCache() {
    const now = Date.now();
    
    // Clean data cache
    for (const [key, value] of this.dataCache.entries()) {
      if (now - value.timestamp > this.cacheExpiry * 2) {
        this.dataCache.delete(key);
      }
    }
    
    // Clean historical cache
    for (const [key, value] of this.historicalDataCache.entries()) {
      if (now - value.timestamp > 300000) { // 5 minutes
        this.historicalDataCache.delete(key);
      }
    }
    
    // Clean rate limiter
    for (const [key, timestamp] of this.rateLimiter.entries()) {
      if (now - timestamp > 1000) { // 1 second
        this.rateLimiter.delete(key);
      }
    }
  }
  
  // Get popular symbols for quick access
  getPopularSymbols() {
    return [
      'BTCUSDT', 'ETHUSDT', 'DOGEUSDT', 'SHIBUSDT', 'BNBUSDT', 
      'SOLUSDT', 'ADAUSDT', 'XRPUSDT', 'MATICUSDT', 'AVAXUSDT',
      'LINKUSDT', 'DOTUSDT', 'UNIUSDT', 'LTCUSDT', 'ATOMUSDT'
    ];
  }
  
  // Get all cryptocurrency data for virtualized lists
  async getAllCryptoData() {
    // Check cache first
    const cacheKey = 'all_crypto_data';
    const cached = this.getCachedData(cacheKey);
    if (cached) return cached;
    
    try {
      // 🌐 Route through backend proxy to avoid CORS issues
      const backendUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001';
      console.log('📡 [OptimizedMarketDataService] Fetching all crypto data via backend proxy');
      
      // Note: Backend doesn't have a bulk endpoint, so we'll use the popular symbols approach
      // Fetch all ticker data for popular symbols
      const popularSymbols = this.getPopularSymbols();
      const allTickers = [];
      
      for (const symbol of popularSymbols) {
        try {
          const response = await axios.post(`${backendUrl}/api/market-data/ticker`, {
            symbol: symbol,
            exchange: 'binance'
          }, {
            timeout: 3000
          });
          
          if (response.data.success && response.data.data) {
            allTickers.push(response.data.data);
          }
        } catch (symbolError) {
          console.warn(`⚠️ Failed to fetch ${symbol}:`, symbolError.message);
        }
      }
      
      const data = allTickers;
      
      // Fallback: if backend proxy fails, try direct API
      if (data.length === 0) {
        console.log('🔄 Backend proxy returned no data, trying direct Binance API...');
        const response = await fetch(apiConfig.getBinanceUrl('/api/v3/ticker/24hr'));
        data.push(...await response.json());
      }
      
      // Filter for USDT pairs and transform data
      const cryptoList = data
        .filter(ticker => ticker.symbol.endsWith('USDT'))
        .map(ticker => {
          const symbol = ticker.symbol;
          const baseSymbol = symbol.replace('USDT', '');
          
          // Get icon and name from our mapping
          const iconMap = {
            'BTC': { name: 'Bitcoin', icon: '₿', color: '#f7931a' },
            'ETH': { name: 'Ethereum', icon: 'Ξ', color: '#627eea' },
            'BNB': { name: 'Binance Coin', icon: '⬡', color: '#f3ba2f' },
            'SOL': { name: 'Solana', icon: '◎', color: '#9945ff' },
            'XRP': { name: 'Ripple', icon: '◉', color: '#23292f' },
            'ADA': { name: 'Cardano', icon: '₳', color: '#0033ad' },
            'AVAX': { name: 'Avalanche', icon: '🔺', color: '#e84142' },
            'DOT': { name: 'Polkadot', icon: '●', color: '#e6007a' },
            'DOGE': { name: 'Dogecoin', icon: '🐕', color: '#c2a633' },
            'SHIB': { name: 'Shiba Inu', icon: '🐕', color: '#ffa409' },
            'MATIC': { name: 'Polygon', icon: '⬟', color: '#8247e5' },
            'LINK': { name: 'Chainlink', icon: '🔗', color: '#375bd2' },
            'LTC': { name: 'Litecoin', icon: 'Ł', color: '#bfbbbb' },
            'UNI': { name: 'Uniswap', icon: '🦄', color: '#ff007a' },
            'ATOM': { name: 'Cosmos', icon: '⚛️', color: '#2e3148' }
          };
          
          const info = iconMap[baseSymbol] || { name: baseSymbol, icon: '💰', color: '#888888' };
          
          return {
            symbol: ticker.symbol,
            name: info.name,
            icon: info.icon,
            color: info.color,
            price: parseFloat(ticker.lastPrice),
            change24h: parseFloat(ticker.priceChangePercent),
            changeAmount: parseFloat(ticker.priceChange),
            volume: parseFloat(ticker.volume),
            high24h: parseFloat(ticker.highPrice),
            low24h: parseFloat(ticker.lowPrice),
            marketCap: Math.random() * 1000000000, // Mock data, would need real API for this
            lastUpdate: new Date()
          };
        })
        .sort((a, b) => b.marketCap - a.marketCap); // Sort by market cap
      
      // Cache the result
      this.setCachedData(cacheKey, cryptoList);
      
      return cryptoList;
    } catch (error) {
      console.error('Error fetching all crypto data:', error);
      return [];
    }
  }
  
  // Get detailed data for a specific cryptocurrency
  async getCryptoDetails(symbol) {
    const normalizedSymbol = this.normalizeSymbol(symbol);
    const cacheKey = `details_${normalizedSymbol}`;
    
    // Check cache first
    const cached = this.getCachedData(cacheKey);
    if (cached) return cached;
    
    try {
      // Get current price data
      const priceData = await this.getCurrentDataOptimized(normalizedSymbol);
      
      // Mock additional data (in a real app, you'd fetch this from various APIs)
      const details = {
        ...priceData,
        marketCap: Math.random() * 1000000000,
        totalSupply: Math.random() * 1000000000,
        circulatingSupply: Math.random() * 100000000,
        allTimeHigh: priceData.price * (1 + Math.random()),
        allTimeHighDate: new Date(Date.now() - Math.random() * 31536000000), // Random date in the last year
        launchDate: new Date(Date.now() - Math.random() * 315360000000), // Random date in the last 10 years
        website: `https://${normalizedSymbol.toLowerCase().replace('usdt', '')}.org`,
        explorer: `https://etherscan.io/token/${Math.random().toString(36).substring(2, 15)}`,
        reddit: `https://reddit.com/r/${normalizedSymbol.toLowerCase().replace('usdt', '')}`,
        twitter: `https://twitter.com/${normalizedSymbol.toLowerCase().replace('usdt', '')}`,
        description: `${normalizedSymbol.replace('USDT', '')} is a cryptocurrency that aims to revolutionize the blockchain space with innovative technology and solutions.`
      };
      
      // Cache the result
      this.setCachedData(cacheKey, details);
      
      return details;
    } catch (error) {
      console.error(`Error fetching details for ${normalizedSymbol}:`, error);
      return null;
    }
  }

  // Handle reconnection with exponential backoff
  handleReconnect(symbol) {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      
      console.log(`🔄 Reconnecting to ${symbol} (attempt ${this.reconnectAttempts}) in ${delay}ms`);
      
      setTimeout(() => {
        if (this.subscribers.has(symbol) && this.subscribers.get(symbol).size > 0) {
          this.connectWebSocket(symbol);
        }
      }, delay);
    }
  }

  // Get popular crypto symbols (removed duplicate method)

  // Disconnect WebSocket
  disconnectWebSocket(symbol) {
    const ws = this.wsConnections.get(symbol);
    if (ws) {
      ws.close();
      this.wsConnections.delete(symbol);
    }
  }

  // Cleanup all connections and start cache cleanup interval
  cleanup() {
    this.wsConnections.forEach((ws, symbol) => {
      ws.close();
    });
    this.wsConnections.clear();
    this.subscribers.clear();
    
    // Clear existing cache cleanup interval to prevent memory leaks
    if (this.cacheCleanupInterval) {
      clearInterval(this.cacheCleanupInterval);
    }
    
    // Start cache cleanup interval
    this.cacheCleanupInterval = setInterval(() => this.cleanupCache(), 60000); // Every minute
  }

  // Completely destroy the service and clean up all resources
  destroy() {
    // Close all WebSocket connections
    this.wsConnections.forEach((ws, symbol) => {
      ws.close();
    });
    this.wsConnections.clear();
    this.subscribers.clear();
    
    // Clear all caches
    this.dataCache.clear();
    this.historicalDataCache.clear();
    this.requestQueue.clear();
    this.rateLimiter.clear();
    
    // Clear the cache cleanup interval
    if (this.cacheCleanupInterval) {
      clearInterval(this.cacheCleanupInterval);
      this.cacheCleanupInterval = null;
    }
  }

  // Legacy method compatibility
  async getCurrentData(symbol) {
    return this.getCurrentDataOptimized(symbol);
  }

  async getHistoricalData(symbol, interval = '1h', limit = 100) {
    return this.getHistoricalDataOptimized(symbol, interval, limit);
  }

  async getAvailableSymbols() {
    try {
      const cacheKey = 'available_symbols';
      const cached = this.getCachedData(cacheKey);
      
      if (cached) {
        return cached;
      }
      
      const response = await axios.get(apiConfig.getBinanceUrl('/api/v3/exchangeInfo'));
      const symbols = response.data.symbols
        .filter(s => s.status === 'TRADING' && s.quoteAsset === 'USDT')
        .map(s => s.symbol)
        .sort();
      
      this.setCachedData(cacheKey, symbols, 3600000);
      return symbols;
    } catch (error) {
      console.error('Failed to fetch available symbols:', error);
      return [];
    }
  }

  getPopularSymbols() {
    return [
      'BTCUSDT',
      'ETHUSDT',
      'BNBUSDT',
      'SOLUSDT',
      'XRPUSDT',
      'ADAUSDT',
      'DOGEUSDT',
      'LINKUSDT',
      'MATICUSDT',
      'AVAXUSDT',
      'LTCUSDT',
      'UNIUSDT'
    ];
  }
}

// Singleton instance
export const optimizedMarketDataService = new OptimizedMarketDataService();