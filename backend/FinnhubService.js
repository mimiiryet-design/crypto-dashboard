import axios from 'axios';

export class FinnhubService {
  constructor(apiKeysString) {
    this.apiKeys = this.parseApiKeys(apiKeysString);
    this.currentKeyIndex = 0;
    this.baseUrl = 'https://finnhub.io/api/v1';
    this.cache = new Map();
    this.cacheExpiry = 300000;
    
    this.keyStats = new Map();
    this.initializeKeyStats();
    
    this.dailyResetTime = this.getDailyResetTime();
    
    if (this.apiKeys.length > 0) {
      console.log(`🔑 [Finnhub] Initialized with ${this.apiKeys.length} API key(s)`);
    } else {
      console.warn('⚠️  [Finnhub] No API keys configured');
    }
  }

  parseApiKeys(apiKeysString) {
    if (!apiKeysString) return [];
    return apiKeysString
      .split(',')
      .map(key => key.trim())
      .filter(key => key);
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

  getCurrentApiKey() {
    if (this.apiKeys.length === 0) return null;
    return this.apiKeys[this.currentKeyIndex];
  }

  switchToNextKey() {
    if (this.apiKeys.length <= 1) {
      return false;
    }

    const previousIndex = this.currentKeyIndex;
    this.currentKeyIndex = (this.currentKeyIndex + 1) % this.apiKeys.length;
    
    console.log(`🔄 [Finnhub] Switched from key[${previousIndex}] to key[${this.currentKeyIndex}]`);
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
      
      if (stats.requestCount >= 3600) {
        stats.limitReached = true;
        console.warn(`⚠️  [Finnhub] Key[${this.currentKeyIndex}] approaching hourly limit`);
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
      console.log('📊 [Finnhub] Daily request counters reset, using first key');
    }
  }

  getCacheKey(pair, resolution) {
    return `finnhub_${pair}_${resolution}`;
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

  convertResolution(interval) {
    const mapping = {
      '1min': '1',
      '5min': '5',
      '15min': '15',
      '30min': '30',
      '1h': '60',
      '4h': '240',
      '1day': 'D'
    };
    return mapping[interval] || '5';
  }

  async getHistoricalData(pair, interval = '5min', limit = 100) {
    try {
      this.resetDailyCountIfNeeded();

      const cacheKey = this.getCacheKey(pair, interval);
      const cached = this.getCachedData(cacheKey);
      
      if (cached) {
        console.log(`📦 [Finnhub] Cache hit for ${pair} ${interval}`);
        return cached;
      }

      const currentKey = this.getCurrentApiKey();
      
      if (!currentKey) {
        console.warn('⚠️  [Finnhub] No API key configured');
        return null;
      }

      const keyStats = this.getKeyStats(currentKey);
      const keyIndex = this.currentKeyIndex;
      
      console.log(`📊 [Finnhub] Fetching ${pair} ${interval} (Key[${keyIndex}]: ${keyStats.requestCount}/3600 calls)`);

      const resolution = this.convertResolution(interval);
      const now = Math.floor(Date.now() / 1000);
      const from = now - (limit * this.getIntervalSeconds(interval));

      const url = `${this.baseUrl}/forex/candle`;
      const response = await axios.get(url, {
        params: {
          symbol: pair,
          resolution: resolution,
          from: from,
          to: now,
          token: currentKey
        },
        timeout: 10000
      });

      this.incrementKeyCount(currentKey);

      if (response.data.s === 'no_data') {
        console.warn(`⚠️  [Finnhub] No data returned for ${pair}`);
        return null;
      }

      if (!response.data.o || !response.data.c) {
        console.warn(`⚠️  [Finnhub] Incomplete data for ${pair}`);
        return null;
      }

      const candles = response.data;
      const formatted = [];
      
      for (let i = 0; i < candles.o.length && i < limit; i++) {
        formatted.push({
          time: (candles.t[i] || 0) * 1000,
          open: parseFloat(candles.o[i]),
          high: parseFloat(candles.h[i]),
          low: parseFloat(candles.l[i]),
          close: parseFloat(candles.c[i]),
          volume: parseInt(candles.v[i]) || 0
        });
      }

      if (formatted.length > 0) {
        this.setCachedData(cacheKey, formatted);
        return formatted;
      }

      return null;
    } catch (error) {
      if (error.response && error.response.status === 403) {
        console.error(`❌ [Finnhub] 403 Forbidden for ${pair} - API key may not have forex access or insufficient permissions`);
      } else if (error.response && error.response.status === 401) {
        console.error(`❌ [Finnhub] 401 Unauthorized for ${pair} - API key invalid or expired`);
      } else if (error.code === 'ECONNABORTED') {
        console.error(`❌ [Finnhub] Timeout for ${pair} - request exceeded 10s timeout`);
      } else {
        console.error(`❌ [Finnhub] Error for ${pair}:`, error.message);
      }
      return null;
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
      console.error(`❌ [Finnhub] Error getting current price for ${pair}:`, error.message);
      return null;
    }
  }

  getIntervalSeconds(interval) {
    const intervals = {
      '1min': 60,
      '5min': 300,
      '15min': 900,
      '30min': 1800,
      '1h': 3600,
      '4h': 14400,
      '1day': 86400
    };
    return intervals[interval] || 300;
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
        remaining: Math.max(0, 3600 - stats.requestCount),
        lastUsed: stats.lastUsed ? new Date(stats.lastUsed).toISOString() : null
      });
    });

    return {
      totalKeys: this.apiKeys.length,
      currentKeyIndex: this.currentKeyIndex,
      keys: keyStats,
      cacheSize: this.cache.size,
      nextReset: new Date(this.dailyResetTime).toISOString(),
      hourlyLimit: 3600
    };
  }

  cleanup() {
    this.cache.clear();
  }
}
