import axios from 'axios';

export class TwelvedataService {
  constructor(apiKeysString) {
    this.apiKeys = this.parseApiKeys(apiKeysString);
    this.currentKeyIndex = 0;
    this.baseUrl = 'https://api.twelvedata.com';
    this.cache = new Map();
    this.cacheExpiry = 300000;
    
    this.keyStats = new Map();
    this.initializeKeyStats();
    
    this.dailyResetTime = this.getDailyResetTime();
    this.requestTimestamps = new Map();
    this.rateLimit = { calls: 8, period: 60000 };
    
    if (this.apiKeys.length > 0) {
      console.log(`🔑 [Twelvedata] Initialized with ${this.apiKeys.length} API key(s)`);
    } else {
      console.warn('⚠️  [Twelvedata] No API keys configured, using demo mode');
    }
  }

  parseApiKeys(apiKeysString) {
    if (!apiKeysString) return [];
    return apiKeysString
      .split(',')
      .map(key => key.trim())
      .filter(key => key && key !== 'demo');
  }

  initializeKeyStats() {
    this.apiKeys.forEach(key => {
      this.keyStats.set(key, {
        requestCount: 0,
        limitReached: false,
        lastUsed: null
      });
    });
  }

  checkAndEnforceRateLimit(key) {
    const now = Date.now();
    if (!this.requestTimestamps.has(key)) {
      this.requestTimestamps.set(key, []);
    }
    
    const timestamps = this.requestTimestamps.get(key);
    const recentCalls = timestamps.filter(t => now - t < this.rateLimit.period);
    
    if (recentCalls.length >= this.rateLimit.calls) {
      const oldestCall = Math.min(...recentCalls);
      const waitTime = this.rateLimit.period - (now - oldestCall);
      return { rateLimited: true, waitTime };
    }
    
    recentCalls.push(now);
    this.requestTimestamps.set(key, recentCalls);
    return { rateLimited: false, waitTime: 0 };
  }

  getCurrentApiKey() {
    if (this.apiKeys.length === 0) return 'demo';
    
    const currentKey = this.apiKeys[this.currentKeyIndex];
    return currentKey;
  }

  formatPairForAPI(pair) {
    if (pair.includes('/')) {
      return pair;
    }
    if (pair.length === 6) {
      return pair.substring(0, 3) + '/' + pair.substring(3);
    }
    return pair;
  }

  getDateRangeForInterval(interval, limit) {
    const now = new Date();
    
    const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const endDate = now.toISOString().split('T')[0];
    const startDate = start.toISOString().split('T')[0];
    
    console.log(`📅 [Twelvedata] Date range: ${startDate} to ${endDate} (7 days back)`);
    
    return {
      start_date: startDate,
      end_date: endDate
    };
  }

  switchToNextKey() {
    if (this.apiKeys.length <= 1) {
      console.warn('⚠️  [Twelvedata] Only one API key available, cannot switch');
      return false;
    }

    const previousIndex = this.currentKeyIndex;
    this.currentKeyIndex = (this.currentKeyIndex + 1) % this.apiKeys.length;
    const newKey = this.apiKeys[this.currentKeyIndex];
    
    console.log(`🔄 [Twelvedata] Switched from key[${previousIndex}] to key[${this.currentKeyIndex}]`);
    return true;
  }

  getKeyStats(key) {
    return this.keyStats.get(key) || { requestCount: 0, limitReached: false };
  }

  incrementKeyCount(key) {
    const stats = this.keyStats.get(key);
    if (stats) {
      stats.requestCount++;
      stats.lastUsed = Date.now();
      
      if (stats.requestCount >= 800) {
        stats.limitReached = true;
        console.warn(`⚠️  [Twelvedata] Key[${this.currentKeyIndex}] reached daily limit (800 calls)`);
        this.switchToNextKey();
      }
    }
  }

  getDailyResetTime() {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    tomorrow.setUTCHours(0, 0, 0, 0);
    return tomorrow.getTime();
  }

  resetDailyCountIfNeeded() {
    const now = Date.now();
    if (now >= this.dailyResetTime) {
      this.initializeKeyStats();
      this.currentKeyIndex = 0;
      this.dailyResetTime = this.getDailyResetTime();
      console.log('📊 [Twelvedata] Daily request counters reset, using first key');
    }
  }

  getCacheKey(pair, interval) {
    return `forex_${pair}_${interval}`;
  }

  getCachedData(key) {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.cacheExpiry) {
      return cached.data;
    }
    this.cache.delete(key);
    return null;
  }

  setCachedData(key, data) {
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  async getHistoricalData(pair, interval = '5min', limit = 100) {
    try {
      this.resetDailyCountIfNeeded();

      const cacheKey = this.getCacheKey(pair, interval);
      const cached = this.getCachedData(cacheKey);
      
      if (cached) {
        console.log(`📦 [Twelvedata] Cache hit for ${pair} ${interval}`);
        return cached;
      }

      let currentKey = this.getCurrentApiKey();
      
      if (currentKey === 'demo' || !currentKey) {
        console.error('❌ [Twelvedata] No API key configured');
        return [];
      }

      const rateCheck = this.checkAndEnforceRateLimit(currentKey);
      if (rateCheck.rateLimited) {
        console.warn(`⚠️  [Twelvedata] Rate limited on Key[${this.currentKeyIndex}], switching key...`);
        if (!this.switchToNextKey()) {
          console.error('❌ [Twelvedata] No keys available');
          return [];
        }
        currentKey = this.getCurrentApiKey();
      }

      const keyStats = this.getKeyStats(currentKey);
      const keyIndex = this.currentKeyIndex;
      console.log(`📊 [Twelvedata] Fetching ${pair} ${interval} (Key[${keyIndex}]: ${keyStats.requestCount}/800 calls)`);

      const url = `${this.baseUrl}/time_series`;
      const apiPair = this.formatPairForAPI(pair);
      const dateRange = this.getDateRangeForInterval(interval, limit);
      
      const response = await axios.get(url, {
        params: {
          symbol: apiPair,
          interval: interval,
          start_date: dateRange.start_date,
          end_date: dateRange.end_date,
          apikey: currentKey,
          format: 'JSON'
        },
        timeout: 10000
      });

      this.incrementKeyCount(currentKey);

      if (response.data.status === 'error') {
        throw new Error(response.data.message || 'Twelvedata API error');
      }

      const timeseries = response.data.values || [];
      
      if (!timeseries.length) {
        console.error(`❌ [Twelvedata] No data returned for ${pair}`);
        return [];
      }

      const formatted = timeseries.slice(0, limit).map(candle => ({
        time: new Date(candle.datetime).getTime(),
        open: parseFloat(candle.open),
        high: parseFloat(candle.high),
        low: parseFloat(candle.low),
        close: parseFloat(candle.close),
        volume: parseInt(candle.volume) || 0
      }));

      this.setCachedData(cacheKey, formatted);
      return formatted;
    } catch (error) {
      console.error(`❌ [Twelvedata] Error for ${pair}:`, error.message);
      return [];
    }
  }

  async getCurrentPrice(pair) {
    try {
      const data = await this.getHistoricalData(pair, '1min', 1);
      if (data && data.length > 0) {
        return data[data.length - 1].close;
      }
      return null;
    } catch (error) {
      console.error(`❌ [Twelvedata] Error getting current price for ${pair}:`, error.message);
      return null;
    }
  }

  async getQuote(pair) {
    try {
      this.resetDailyCountIfNeeded();

      const cacheKey = `quote_${pair}`;
      const cached = this.getCachedData(cacheKey);
      if (cached) {
        console.log(`📦 [Twelvedata] Quote cache hit for ${pair}`);
        return cached;
      }

      let currentKey = this.getCurrentApiKey();
      
      if (currentKey === 'demo' || !currentKey) {
        console.error('❌ [Twelvedata] No API key configured for quote');
        return this.generateMockQuote(pair);
      }

      const rateCheck = this.checkAndEnforceRateLimit(currentKey);
      if (rateCheck.rateLimited) {
        console.warn(`⚠️  [Twelvedata] Rate limited on quote, switching key...`);
        if (!this.switchToNextKey()) {
          console.error('❌ [Twelvedata] No keys available for quote');
          return this.generateMockQuote(pair);
        }
        currentKey = this.getCurrentApiKey();
      }

      const apiPair = this.formatPairForAPI(pair);
      console.log(`📊 [Twelvedata] Fetching quote for ${pair} (${apiPair})`);

      const response = await axios.get(`${this.baseUrl}/quote`, {
        params: {
          symbol: apiPair,
          fields: 'last_price,bid,ask,volume',
          apikey: currentKey
        },
        timeout: 5000
      });

      this.incrementKeyCount(currentKey);

      if (response.data.status === 'error') {
        throw new Error(response.data.message || 'Quote API error');
      }

      const quote = {
        symbol: pair,
        last: parseFloat(response.data.last_price) || 0,
        bid: parseFloat(response.data.bid) || 0,
        ask: parseFloat(response.data.ask) || 0,
        spread: Math.abs(parseFloat(response.data.ask) - parseFloat(response.data.bid)) || 0,
        volume: parseInt(response.data.volume) || 0,
        timestamp: Date.now()
      };

      this.setCachedData(cacheKey, quote);
      return quote;
    } catch (error) {
      console.error(`❌ [Twelvedata] Error fetching quote for ${pair}:`, error.message);
      return this.generateMockQuote(pair);
    }
  }

  generateMockQuote(pair) {
    const basePrice = this.getBasePriceForPair(pair);
    const spread = basePrice * 0.00001;
    
    return {
      symbol: pair,
      last: basePrice,
      bid: basePrice - (spread / 2),
      ask: basePrice + (spread / 2),
      spread: spread,
      volume: Math.floor(Math.random() * 5000000) + 1000000,
      timestamp: Date.now()
    };
  }

  generateMockData(pair, interval = '5min', limit = 100) {
    const data = [];
    const now = Date.now();
    const intervalMs = this.getIntervalMs(interval);
    
    let basePrice = this.getBasePriceForPair(pair);
    const volatility = interval === '1min' ? 0.0008 : 0.0005;
    
    for (let i = limit; i > 0; i--) {
      const timestamp = now - (i * intervalMs);
      
      const changePercent = (Math.random() - 0.5) * volatility;
      const open = basePrice;
      const close = basePrice * (1 + changePercent);
      const high = Math.max(open, close) * (1 + Math.random() * 0.0002);
      const low = Math.min(open, close) * (1 - Math.random() * 0.0002);
      const volume = Math.floor(Math.random() * 1000000) + 500000;
      
      data.push({
        time: timestamp,
        open,
        high,
        low,
        close,
        volume
      });
      
      basePrice = close;
    }
    
    return data;
  }

  getBasePriceForPair(pair) {
    const basePrices = {
      'EURUSD': 1.0850,
      'GBPUSD': 1.2700,
      'USDJPY': 149.50,
      'USDCHF': 0.8850,
      'AUDUSD': 0.6650,
      'NZDUSD': 0.6150,
      'EURGBP': 0.8550,
      'EURJPY': 162.50,
      'GBPJPY': 189.20,
      'USDCAD': 1.3650,
      'EURCHF': 0.9600,
      'AUDCHF': 0.5900,
      'CADCHF': 0.6500,
      'GBPCHF': 1.1250
    };
    
    return basePrices[pair] || 1.0;
  }

  getIntervalMs(interval) {
    const intervals = {
      '1min': 60000,
      '5min': 300000,
      '15min': 900000,
      '30min': 1800000,
      '1h': 3600000,
      '4h': 14400000,
      '1day': 86400000
    };
    
    return intervals[interval] || 300000;
  }

  getStats() {
    const keyStats = [];
    this.apiKeys.forEach((key, index) => {
      const stats = this.keyStats.get(key);
      keyStats.push({
        keyIndex: index,
        active: index === this.currentKeyIndex,
        requestCount: stats.requestCount,
        limitReached: stats.limitReached,
        remaining: Math.max(0, 800 - stats.requestCount),
        lastUsed: stats.lastUsed ? new Date(stats.lastUsed).toISOString() : null
      });
    });

    return {
      totalKeys: this.apiKeys.length,
      currentKeyIndex: this.currentKeyIndex,
      keys: keyStats,
      cacheSize: this.cache.size,
      nextReset: new Date(this.dailyResetTime).toISOString()
    };
  }

  cleanup() {
    this.cache.clear();
  }
}
