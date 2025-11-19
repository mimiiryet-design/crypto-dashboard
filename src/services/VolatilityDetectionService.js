export class VolatilityDetectionService {
  constructor() {
    this.volatilityHistory = new Map();
    this.maxHistoryLength = 100;
  }

  analyzeVolatility(priceData) {
    if (!priceData || priceData.length < 20) {
      return {
        regime: 'unknown',
        atr: 0,
        atrPercent: 0,
        volatilityTier: 1,
        pollingInterval: 5000
      };
    }

    const atr = this.calculateATR(priceData, 14);
    const currentATR = atr[atr.length - 1] || 0;
    const avgClose = priceData.slice(-14).reduce((sum, c) => sum + c.close, 0) / Math.min(14, priceData.length);
    const atrPercent = avgClose > 0 ? (currentATR / avgClose) * 100 : 0;

    const volatilityRegime = this.classifyVolatilityRegime(atrPercent);
    const volatilityTier = this.getVolatilityTier(atrPercent);
    const pollingInterval = this.calculateDynamicPollingInterval(volatilityTier);

    const analysis = {
      regime: volatilityRegime,
      atr: currentATR,
      atrPercent: atrPercent,
      volatilityTier,
      pollingInterval,
      atrHistory: atr.slice(-20)
    };

    return analysis;
  }

  classifyVolatilityRegime(atrPercent) {
    if (atrPercent < 0.3) return 'very_low';
    if (atrPercent < 0.5) return 'low';
    if (atrPercent < 0.8) return 'medium';
    if (atrPercent < 1.2) return 'high';
    return 'very_high';
  }

  getVolatilityTier(atrPercent) {
    if (atrPercent < 0.3) return 1;
    if (atrPercent < 0.5) return 2;
    if (atrPercent < 0.8) return 3;
    if (atrPercent < 1.2) return 4;
    return 5;
  }

  calculateDynamicPollingInterval(volatilityTier) {
    const intervals = {
      1: 10000,
      2: 8000,
      3: 5000,
      4: 3000,
      5: 2000
    };
    return intervals[volatilityTier] || 5000;
  }

  calculateATR(priceData, period = 14) {
    if (!priceData || priceData.length < period) {
      return [];
    }

    const trueRanges = [];
    for (let i = 1; i < priceData.length; i++) {
      const current = priceData[i];
      const previous = priceData[i - 1];

      const tr1 = current.high - current.low;
      const tr2 = Math.abs(current.high - previous.close);
      const tr3 = Math.abs(current.low - previous.close);

      const tr = Math.max(tr1, tr2, tr3);
      trueRanges.push(tr);
    }

    const atrValues = [];
    let atr = trueRanges.slice(0, period).reduce((a, b) => a + b, 0) / period;
    atrValues.push(atr);

    for (let i = period; i < trueRanges.length; i++) {
      atr = (atr * (period - 1) + trueRanges[i]) / period;
      atrValues.push(atr);
    }

    return atrValues;
  }

  detectVolatilitySpike(priceData, threshold = 1.5) {
    const atrValues = this.calculateATR(priceData, 14);
    if (atrValues.length < 10) return false;

    const recentATR = atrValues[atrValues.length - 1];
    const averageATR = atrValues.slice(-10).reduce((a, b) => a + b, 0) / 10;

    return recentATR > averageATR * threshold;
  }

  getHistoricalVolatility(symbol) {
    return this.volatilityHistory.get(symbol) || [];
  }

  recordVolatilityPoint(symbol, volatilityTier) {
    if (!this.volatilityHistory.has(symbol)) {
      this.volatilityHistory.set(symbol, []);
    }

    const history = this.volatilityHistory.get(symbol);
    history.push({
      tier: volatilityTier,
      timestamp: Date.now()
    });

    if (history.length > this.maxHistoryLength) {
      history.shift();
    }
  }

  getAverageVolatilityTier(symbol, lookback = 10) {
    const history = this.getHistoricalVolatility(symbol);
    if (history.length === 0) return 3;

    const recent = history.slice(-lookback);
    const sum = recent.reduce((acc, point) => acc + point.tier, 0);
    return Math.round(sum / recent.length);
  }

  predictVolatilityTrend(symbol) {
    const history = this.getHistoricalVolatility(symbol);
    if (history.length < 5) return 'stable';

    const recent = history.slice(-5);
    const older = history.slice(-10, -5);

    if (older.length === 0) return 'stable';

    const recentAvg = recent.reduce((a, b) => a + b.tier, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b.tier, 0) / older.length;

    if (recentAvg > olderAvg + 1) return 'increasing';
    if (recentAvg < olderAvg - 1) return 'decreasing';
    return 'stable';
  }
}
