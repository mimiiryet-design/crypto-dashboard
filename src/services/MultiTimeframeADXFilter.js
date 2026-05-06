export class MultiTimeframeADXFilter {
  constructor(marketDataService, config = {}) {
    this.marketDataService = marketDataService;
    this.debug = config.debug !== false;
    
    this.config = {
      checkTimeframes: ['3m', '5m'],
      cacheUpdateInterval: 30000,
      adxThreshold: 25,
      enabled: config.enabled !== false
    };

    this.cache = new Map();
    this.stats = {
      checksPerformed: 0,
      confirmed: 0,
      rejected: 0,
      confirmationRate: 0,
      lastUpdate: null
    };

    this.cacheTimestamps = new Map();
  }

  async updateCache(symbol) {
    const now = Date.now();
    const lastUpdate = this.cacheTimestamps.get(symbol) || 0;

    if (now - lastUpdate < this.config.cacheUpdateInterval) {
      return this.cache.get(symbol) || { '3m': null, '5m': null };
    }

    try {
      const cacheData = {};

      for (const timeframe of this.config.checkTimeframes) {
        const data = await this.marketDataService.getHistoricalDataOptimized(
          symbol,
          timeframe,
          50
        );

        if (data && data.length >= 30) {
          const adx = this.calculateADX(data, 14);
          if (adx) {
            cacheData[timeframe] = adx;
          }
        }
      }

      this.cache.set(symbol, cacheData);
      this.cacheTimestamps.set(symbol, now);

      if (this.debug) {
        console.log(`[📊 MTF] Updated ADX cache for ${symbol}`);
      }

      return cacheData;
    } catch (error) {
      console.warn(`[📊 MTF] Cache update failed for ${symbol}:`, error.message);
      return this.cache.get(symbol) || { '3m': null, '5m': null };
    }
  }

  async confirmSignal(signal, symbol) {
    if (!this.config.enabled) {
      return { confirmed: true, reason: 'Filter disabled' };
    }

    this.stats.checksPerformed++;

    const cachedData = await this.updateCache(symbol);
    const adx3m = cachedData['3m'];
    const adx5m = cachedData['5m'];

    if (!adx3m || !adx5m) {
      return {
        confirmed: true,
        reason: 'Insufficient MTF data',
        adx3m: null,
        adx5m: null,
        alignment: {}
      };
    }

    const direction3m = adx3m.diPlus > adx3m.diMinus ? 'buy' : 'sell';
    const direction5m = adx5m.diPlus > adx5m.diMinus ? 'buy' : 'sell';

    const aligned3m = signal.direction === direction3m;
    const aligned5m = signal.direction === direction5m;
    const aligned3m5m = direction3m === direction5m;

    const isAligned = aligned3m && aligned5m && aligned3m5m;

    if (isAligned) {
      this.stats.confirmed++;
    } else {
      this.stats.rejected++;
    }

    this.stats.confirmationRate = this.stats.checksPerformed > 0
      ? (this.stats.confirmed / this.stats.checksPerformed * 100).toFixed(1)
      : 0;

    const result = {
      confirmed: isAligned,
      reason: isAligned
        ? `✅ Aligned: Signal=${signal.direction.toUpperCase()} | 3m=${direction3m.toUpperCase()} | 5m=${direction5m.toUpperCase()}`
        : `❌ Misaligned: Signal=${signal.direction.toUpperCase()} | 3m=${direction3m.toUpperCase()} | 5m=${direction5m.toUpperCase()}`,
      direction3m,
      direction5m,
      adx3m: adx3m.adx.toFixed(1),
      adx5m: adx5m.adx.toFixed(1),
      alignment: {
        signal_3m: aligned3m,
        signal_5m: aligned5m,
        _3m_5m: aligned3m5m,
        allAligned: isAligned
      }
    };

    if (this.debug && !isAligned) {
      console.log(`[📊 MTF] ${result.reason}`);
    }

    return result;
  }

  calculateADX(data, period = 14) {
    if (!data || data.length < period + 1) return null;

    const closes = data.map(d => d.close);
    const highs = data.map(d => d.high);
    const lows = data.map(d => d.low);

    const trueRanges = [];
    const plusDM = [];
    const minusDM = [];

    for (let i = 1; i < data.length; i++) {
      const tr = Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      );
      trueRanges.push(tr);

      const upMove = highs[i] - highs[i - 1];
      const downMove = lows[i - 1] - lows[i];

      plusDM.push(
        upMove > downMove && upMove > 0 ? upMove : 0
      );
      minusDM.push(
        downMove > upMove && downMove > 0 ? downMove : 0
      );
    }

    const atrSum = trueRanges.slice(-period).reduce((a, b) => a + b, 0);
    const atr = atrSum / period;

    const plusDMSum = plusDM.slice(-period).reduce((a, b) => a + b, 0);
    const minusDMSum = minusDM.slice(-period).reduce((a, b) => a + b, 0);

    const diPlus = (plusDMSum / atr) * 100;
    const diMinus = (minusDMSum / atr) * 100;

    const adxValue = Math.abs(diPlus - diMinus) / (diPlus + diMinus) * 100;

    return {
      adx: Math.max(0, Math.min(100, adxValue)),
      diPlus,
      diMinus,
      strength: adxValue > 25 ? 'strong' : adxValue > 20 ? 'medium' : 'weak'
    };
  }

  getStats() {
    return { ...this.stats };
  }

  clearCache() {
    this.cache.clear();
    this.cacheTimestamps.clear();
  }

  setEnabled(enabled) {
    this.config.enabled = enabled;
    if (this.debug) {
      console.log(`[📊 MTF] Filter ${enabled ? 'enabled' : 'disabled'}`);
    }
  }

  isEnabled() {
    return this.config.enabled;
  }
}
