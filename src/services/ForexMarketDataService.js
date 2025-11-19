import axios from 'axios';

export class ForexMarketDataService {
  constructor(config = {}) {
    this.dataCache = new Map();
    this.cacheExpiry = 55000;
    this.backendUrl = config.backendUrl || 'http://localhost:3001';
    this.useBackend = config.useBackend !== false;
    
    this.forexPairs = [
      'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD',
      'NZDUSD', 'EURGBP', 'EURJPY', 'GBPJPY',
      'AUDJPY', 'EURCHF', 'GBPCHF', 'AUDCHF',
      'CADCHF', 'USDCAD', 'AUDCAD'
    ];
    
    this.popularPairs = [
      'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD',
      'NZDUSD', 'EURGBP', 'EURJPY', 'GBPJPY', 'USDCAD'
    ];
  }

  getAvailableForexPairs() {
    return this.forexPairs;
  }

  getPopularForexPairs() {
    return this.popularPairs;
  }

  getCachedData(key) {
    const cached = this.dataCache.get(key);
    if (cached && Date.now() - cached.timestamp < this.cacheExpiry) {
      return cached.data;
    }
    return null;
  }

  setCachedData(key, data) {
    this.dataCache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  async getHistoricalData(pair, timeframe = '1m', limit = 100) {
    try {
      if (!this.forexPairs.includes(pair)) {
        console.warn(`⚠️ [Forex] Invalid pair: ${pair}`);
        return [];
      }

      const cacheKey = `forex_historical_${pair}_${timeframe}`;
      const cachedData = this.getCachedData(cacheKey);
      if (cachedData) {
        return cachedData;
      }

      if (this.useBackend) {
        const interval = this.convertTimeframeToInterval(timeframe);
        const response = await axios.get(`${this.backendUrl}/api/forex/${pair}`, {
          params: { interval, limit },
          timeout: 10000
        });

        if (response.data.success && response.data.data) {
          const source = response.data.source || 'Unknown';
          console.log(`✅ [Forex] Real data from ${source} for ${pair}`);
          this.setCachedData(cacheKey, response.data.data);
          return response.data.data;
        }
      }

      console.error(`❌ [Forex] No data available for ${pair}. Backend may be offline.`);
      return [];
    } catch (error) {
      if (error.code === 'ECONNABORTED') {
        console.error(`❌ [Forex] Request timeout for ${pair}`);
      } else {
        console.error(`❌ [Forex] Failed to fetch data for ${pair}:`, error.message);
      }
      return [];
    }
  }

  convertTimeframeToInterval(timeframe) {
    const mapping = {
      '1m': '1min',
      '5m': '5min',
      '15m': '15min',
      '30m': '30min',
      '1h': '1h',
      '4h': '4h',
      '1d': '1day'
    };
    return mapping[timeframe] || '5min';
  }

  async getCurrentPrice(pair) {
    try {
      const cacheKey = `forex_price_${pair}`;
      const cached = this.getCachedData(cacheKey);
      
      if (cached) {
        return cached;
      }

      const historicalData = await this.getHistoricalData(pair, '1m', 1);
      if (historicalData && historicalData.length > 0) {
        const price = historicalData[historicalData.length - 1].close;
        this.setCachedData(cacheKey, price);
        return price;
      }
      
      return null;
    } catch (error) {
      console.error(`Error fetching current price for ${pair}:`, error);
      return null;
    }
  }

  async getQuote(pair) {
    try {
      if (!this.forexPairs.includes(pair)) {
        console.warn(`⚠️ [Forex] Invalid pair for quote: ${pair}`);
        return null;
      }

      const cacheKey = `forex_quote_${pair}`;
      const cachedQuote = this.getCachedData(cacheKey);
      if (cachedQuote) {
        return cachedQuote;
      }

      if (this.useBackend) {
        const response = await axios.get(`${this.backendUrl}/api/forex/quote/${pair}`, {
          timeout: 5000
        });

        if (response.data.success && response.data.quote) {
          console.log(`✅ [Forex Quote] ${pair}: bid=${response.data.quote.bid.toFixed(5)}, ask=${response.data.quote.ask.toFixed(5)}, spread=${(response.data.quote.spread * 10000).toFixed(1)}pips`);
          this.setCachedData(cacheKey, response.data.quote);
          return response.data.quote;
        }
      }

      console.error(`❌ [Forex Quote] No quote available for ${pair}`);
      return null;
    } catch (error) {
      if (error.code === 'ECONNABORTED') {
        console.error(`❌ [Forex Quote] Request timeout for ${pair}`);
      } else {
        console.error(`❌ [Forex Quote] Failed to fetch quote for ${pair}:`, error.message);
      }
      return null;
    }
  }

  async getMultipleForexPrices(pairs) {
    try {
      const pricePromises = pairs.map(pair => 
        this.getCurrentPrice(pair).then(price => ({ pair, price }))
      );
      
      const results = await Promise.all(pricePromises);
      const prices = {};
      results.forEach(({ pair, price }) => {
        prices[pair] = price;
      });
      
      return prices;
    } catch (error) {
      console.error('Error fetching multiple forex prices:', error);
      return {};
    }
  }

  async getMultiTimeframeData(pair, limit1m = 100, limit5m = 50) {
    try {
      if (!this.forexPairs.includes(pair)) {
        console.warn(`⚠️ [Forex MTF] Invalid pair: ${pair}`);
        return null;
      }

      const [data1m, data5m] = await Promise.all([
        this.getHistoricalData(pair, '1m', limit1m),
        this.getHistoricalData(pair, '5m', limit5m)
      ]);

      if (!data1m || !data5m || data1m.length === 0 || data5m.length === 0) {
        console.error(`❌ [Forex MTF] Incomplete data for ${pair}`);
        return null;
      }

      return {
        pair,
        candles1m: data1m,
        candles5m: data5m,
        timestamp: Date.now()
      };
    } catch (error) {
      console.error(`❌ [Forex MTF] Error fetching multi-timeframe data for ${pair}:`, error.message);
      return null;
    }
  }

  normalizeForexPair(pair) {
    return pair.toUpperCase().replace(/[\/\-\s]/g, '');
  }

  cleanup() {
    this.dataCache.clear();
  }
}
