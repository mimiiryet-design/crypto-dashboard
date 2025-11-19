export class OscillationDetectionService {
  constructor() {
    this.oscillationHistory = new Map();
    this.swingDetectionWindow = 20;
    this.minSwingSize = 5;
  }

  detectOscillation(priceData, symbol) {
    if (!priceData || priceData.length < 20) {
      return {
        isOscillating: false,
        oscillationStrength: 0,
        swingCount: 0,
        throttleWindow: 60000,
        recommendation: 'insufficient_data'
      };
    }

    const closes = priceData.map(c => c.close);
    const swings = this.detectSwings(closes.slice(-this.swingDetectionWindow));
    const oscillationStrength = this.calculateOscillationStrength(closes, swings);
    const isOscillating = swings.length >= 2 && oscillationStrength > 0.3;

    const throttleWindow = this.calculateDynamicThrottleWindow(isOscillating, swings, oscillationStrength);
    const recommendation = this.getRecommendation(isOscillating, oscillationStrength);

    this.recordOscillationPattern(symbol, {
      isOscillating,
      strength: oscillationStrength,
      swingCount: swings.length,
      timestamp: Date.now()
    });

    return {
      isOscillating,
      oscillationStrength,
      swingCount: swings.length,
      throttleWindow,
      recommendation,
      swingData: swings,
      priceRange: Math.max(...closes.slice(-this.swingDetectionWindow)) - Math.min(...closes.slice(-this.swingDetectionWindow))
    };
  }

  detectSwings(prices) {
    if (prices.length < 3) return [];

    const swings = [];
    let direction = null;

    for (let i = 1; i < prices.length - 1; i++) {
      const isHigh = prices[i] > prices[i - 1] && prices[i] > prices[i + 1];
      const isLow = prices[i] < prices[i - 1] && prices[i] < prices[i + 1];

      if (isHigh) {
        if (direction !== 'high') {
          swings.push({
            type: 'high',
            price: prices[i],
            index: i,
            time: Date.now()
          });
          direction = 'high';
        }
      } else if (isLow) {
        if (direction !== 'low') {
          swings.push({
            type: 'low',
            price: prices[i],
            index: i,
            time: Date.now()
          });
          direction = 'low';
        }
      }
    }

    return swings;
  }

  calculateOscillationStrength(prices, swings) {
    if (swings.length < 2) return 0;

    const priceRange = Math.max(...prices) - Math.min(...prices);
    if (priceRange === 0) return 0;

    let swingRange = 0;
    for (let i = 1; i < swings.length; i++) {
      swingRange += Math.abs(swings[i].price - swings[i - 1].price);
    }

    const avgSwingSize = swingRange / (swings.length - 1);
    const swingRatio = avgSwingSize / priceRange;

    return Math.min(1, swingRatio * swings.length / 2);
  }

  calculateDynamicThrottleWindow(isOscillating, swings, strength) {
    if (!isOscillating) {
      return 60000;
    }

    if (swings.length >= 4 && strength > 0.7) {
      return 10000;
    } else if (swings.length >= 3 && strength > 0.5) {
      return 15000;
    } else if (strength > 0.3) {
      return 20000;
    }

    return 30000;
  }

  getRecommendation(isOscillating, strength) {
    if (!isOscillating) {
      return 'trend_following_mode';
    }

    if (strength > 0.7) {
      return 'aggressive_scalping_mode';
    } else if (strength > 0.5) {
      return 'moderate_scalping_mode';
    }

    return 'cautious_scalping_mode';
  }

  detectReversal(priceData) {
    if (!priceData || priceData.length < 10) return false;

    const closes = priceData.map(c => c.close);
    const recent = closes.slice(-5);
    const older = closes.slice(-10, -5);

    const recentTrend = recent[recent.length - 1] - recent[0];
    const olderTrend = older[older.length - 1] - older[0];

    return recentTrend * olderTrend < 0;
  }

  detectConsolidation(priceData, periodLength = 10) {
    if (!priceData || priceData.length < periodLength) return false;

    const recentData = priceData.slice(-periodLength);
    const opens = recentData.map(c => c.open);
    const closes = recentData.map(c => c.close);
    const highs = recentData.map(c => c.high);
    const lows = recentData.map(c => c.low);

    const priceRange = Math.max(...highs) - Math.min(...lows);
    const avgBodySize = closes.reduce((sum, close, i) => sum + Math.abs(close - opens[i]), 0) / periodLength;

    return priceRange < avgBodySize * 5;
  }

  recordOscillationPattern(symbol, pattern) {
    if (!this.oscillationHistory.has(symbol)) {
      this.oscillationHistory.set(symbol, []);
    }

    const history = this.oscillationHistory.get(symbol);
    history.push(pattern);

    if (history.length > 50) {
      history.shift();
    }
  }

  getOscillationHistory(symbol) {
    return this.oscillationHistory.get(symbol) || [];
  }

  getAverageOscillationStrength(symbol, lookback = 10) {
    const history = this.getOscillationHistory(symbol);
    if (history.length === 0) return 0;

    const recent = history.slice(-lookback);
    const sum = recent.reduce((acc, pattern) => acc + pattern.strength, 0);
    return sum / recent.length;
  }

  predictOscillationTrend(symbol) {
    const history = this.getOscillationHistory(symbol);
    if (history.length < 5) return 'stable';

    const recent = history.slice(-5);
    const older = history.slice(-10, -5);

    if (older.length === 0) return 'stable';

    const recentAvg = recent.reduce((a, b) => a + b.strength, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b.strength, 0) / older.length;

    if (recentAvg > olderAvg + 0.2) return 'increasing';
    if (recentAvg < olderAvg - 0.2) return 'decreasing';
    return 'stable';
  }

  isInOscillatingMarket(symbol) {
    const history = this.getOscillationHistory(symbol);
    if (history.length < 3) return false;

    const recent = history.slice(-3);
    const oscillatingCount = recent.filter(p => p.isOscillating).length;

    return oscillatingCount >= 2;
  }
}
