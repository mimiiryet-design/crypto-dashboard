import { MomentumTrendAnalysisService } from './MomentumTrendAnalysisService.js';

export class MultiTimeframeAnalysisService {
  constructor() {
    this.momentumAnalyzer = new MomentumTrendAnalysisService();
    this.analysisCache = new Map();
    this.cacheExpiry = 30000;
  }

  async analyzeMultiTimeframe(candles1m, candles5m, symbol) {
    const cacheKey = `mtf_${symbol}_${candles1m[candles1m.length - 1].time}`;
    const cached = this.analysisCache.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < this.cacheExpiry) {
      return cached.analysis;
    }

    if (!candles1m || candles1m.length < 50 || !candles5m || candles5m.length < 20) {
      console.warn(`⚠️ [MultiTimeframe] Insufficient data for ${symbol}: 1m=${candles1m?.length}, 5m=${candles5m?.length}`);
      return null;
    }

    try {
      const analysis1m = this.analyzeTrendOn1m(candles1m);
      const analysis5m = this.analyzeTrendOn5m(candles5m);

      const result = {
        symbol,
        timeframe1m: analysis1m,
        timeframe5m: analysis5m,
        confirmation: this.getConfirmation(analysis1m, analysis5m),
        timestamp: Date.now(),
        recommendation: this.getRecommendation(analysis1m, analysis5m)
      };

      this.analysisCache.set(cacheKey, { analysis: result, timestamp: Date.now() });
      return result;
    } catch (error) {
      console.error(`❌ [MultiTimeframe] Error analyzing ${symbol}:`, error.message);
      return null;
    }
  }

  analyzeTrendOn1m(candles) {
    if (!candles || candles.length < 50) {
      return { signal: null, strength: 0, direction: 'UNKNOWN' };
    }

    const closes = candles.map(c => c.close);
    const sma9 = this.calculateSMA(closes, 9);
    const sma20 = this.calculateSMA(closes, 20);
    const rsi = this.calculateRSI(closes, 7);

    const latestClose = closes[closes.length - 1];
    const latestSMA9 = sma9[sma9.length - 1];
    const latestSMA20 = sma20[sma20.length - 1];
    const latestRSI = rsi[rsi.length - 1];

    let direction = 'NEUTRAL';
    let signal = 'NONE';
    let strength = 50;

    if (latestSMA9 > latestSMA20 && latestClose > latestSMA9) {
      direction = 'UP';
      strength = Math.min(100, 60 + (latestRSI > 50 ? 20 : 0));
      if (latestRSI < 30) {
        signal = 'STRONG_BUY';
      } else if (latestRSI < 50) {
        signal = 'BUY';
      }
    } else if (latestSMA9 < latestSMA20 && latestClose < latestSMA9) {
      direction = 'DOWN';
      strength = Math.min(100, 60 + (latestRSI < 50 ? 20 : 0));
      if (latestRSI > 70) {
        signal = 'STRONG_SELL';
      } else if (latestRSI > 50) {
        signal = 'SELL';
      }
    } else {
      direction = 'NEUTRAL';
      strength = 40;
    }

    return {
      direction,
      signal,
      strength,
      sma9: latestSMA9,
      sma20: latestSMA20,
      rsi: latestRSI,
      close: latestClose
    };
  }

  analyzeTrendOn5m(candles) {
    if (!candles || candles.length < 20) {
      return { signal: null, strength: 0, direction: 'UNKNOWN' };
    }

    const closes = candles.map(c => c.close);
    const sma20 = this.calculateSMA(closes, 20);
    const sma50 = this.calculateSMA(closes, Math.min(50, closes.length - 1));
    const adx = this.calculateADX(candles, 14);

    const latestClose = closes[closes.length - 1];
    const latestSMA20 = sma20[sma20.length - 1];
    const latestSMA50 = sma50[sma50.length - 1];
    const latestADX = adx[adx.length - 1] || 20;

    let direction = 'NEUTRAL';
    let signal = 'NONE';
    let strength = 50;
    let trendStrength = latestADX;

    if (trendStrength > 25) {
      if (latestSMA20 > latestSMA50 && latestClose > latestSMA20) {
        direction = 'STRONG_UP';
        strength = Math.min(100, 70 + (trendStrength / 30) * 15);
        signal = 'UPTREND';
      } else if (latestSMA20 < latestSMA50 && latestClose < latestSMA20) {
        direction = 'STRONG_DOWN';
        strength = Math.min(100, 70 + (trendStrength / 30) * 15);
        signal = 'DOWNTREND';
      }
    } else {
      if (latestSMA20 > latestSMA50) {
        direction = 'UP';
        strength = 55;
        signal = 'WEAK_UP';
      } else if (latestSMA20 < latestSMA50) {
        direction = 'DOWN';
        strength = 55;
        signal = 'WEAK_DOWN';
      }
    }

    return {
      direction,
      signal,
      strength,
      sma20: latestSMA20,
      sma50: latestSMA50,
      adx: latestADX,
      close: latestClose
    };
  }

  getConfirmation(analysis1m, analysis5m) {
    let confirmationScore = 0;
    let confirmationReason = [];

    if (!analysis1m || !analysis5m) {
      return { score: 0, confirmed: false, reason: 'Incomplete analysis data' };
    }

    const direction1m = analysis1m.direction;
    const direction5m = analysis5m.direction;

    const directionMatch = 
      (direction1m === 'UP' && (direction5m === 'UP' || direction5m === 'STRONG_UP')) ||
      (direction1m === 'DOWN' && (direction5m === 'DOWN' || direction5m === 'STRONG_DOWN'));

    if (directionMatch) {
      confirmationScore += 50;
      confirmationReason.push('Direction alignment');
    }

    const strengthBoost = (analysis1m.strength + analysis5m.strength) / 2;
    confirmationScore += (strengthBoost / 100) * 30;
    
    if (strengthBoost > 70) {
      confirmationReason.push('High combined strength');
    }

    const signalBoost = this.getSignalBoost(analysis1m.signal, analysis5m.signal);
    confirmationScore += signalBoost;
    
    if (signalBoost > 10) {
      confirmationReason.push('Signal agreement');
    }

    return {
      score: Math.min(100, confirmationScore),
      confirmed: confirmationScore >= 60,
      direction: directionMatch ? direction1m : null,
      reason: confirmationReason.join(', ') || 'Weak confirmation'
    };
  }

  getSignalBoost(signal1m, signal5m) {
    const strongSignals = ['STRONG_BUY', 'STRONG_SELL', 'UPTREND', 'DOWNTREND'];
    const normalSignals = ['BUY', 'SELL', 'WEAK_UP', 'WEAK_DOWN'];

    let boost = 0;

    if (strongSignals.includes(signal1m) && strongSignals.includes(signal5m)) {
      boost = 20;
    } else if (normalSignals.includes(signal1m) && normalSignals.includes(signal5m)) {
      boost = 15;
    } else if (signal1m === signal5m) {
      boost = 10;
    }

    return boost;
  }

  getRecommendation(analysis1m, analysis5m) {
    const confirmation = this.getConfirmation(analysis1m, analysis5m);

    if (!confirmation.confirmed) {
      return {
        action: 'WAIT',
        reason: confirmation.reason,
        confidence: confirmation.score,
        entrySignal: null
      };
    }

    const direction = confirmation.direction;
    if (!direction) {
      return {
        action: 'WAIT',
        reason: 'No confirmed direction',
        confidence: confirmation.score,
        entrySignal: null
      };
    }

    const confidence = confirmation.score / 100;

    return {
      action: 'ENTER',
      direction,
      reason: `Multi-timeframe confirmed: ${confirmation.reason}`,
      confidence,
      entrySignal: direction === 'UP' ? 'BUY' : 'SELL',
      timeframe1m: analysis1m,
      timeframe5m: analysis5m
    };
  }

  calculateSMA(closes, period) {
    const sma = [];
    for (let i = 0; i < closes.length; i++) {
      if (i < period - 1) {
        sma.push(null);
      } else {
        const sum = closes.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
        sma.push(sum / period);
      }
    }
    return sma;
  }

  calculateRSI(closes, period) {
    const rsi = [];
    let gains = 0, losses = 0;

    for (let i = 0; i < closes.length; i++) {
      if (i === 0) {
        rsi.push(50);
        continue;
      }

      const change = closes[i] - closes[i - 1];
      if (change > 0) {
        gains += change;
      } else {
        losses += Math.abs(change);
      }

      if (i < period) {
        rsi.push(50);
      } else {
        const avgGain = gains / period;
        const avgLoss = losses / period;
        const rs = avgGain / (avgLoss || 1);
        const rsiValue = 100 - (100 / (1 + rs));
        rsi.push(rsiValue);

        if (change > 0) {
          gains -= closes[i - period];
        } else {
          losses -= Math.abs(closes[i - period] - (closes[i - period - 1] || closes[i - period]));
        }
      }
    }

    return rsi;
  }

  calculateADX(candles, period) {
    const adx = [];

    for (let i = 0; i < candles.length; i++) {
      if (i < period) {
        adx.push(20);
        continue;
      }

      const highs = candles.slice(i - period, i + 1).map(c => c.high);
      const lows = candles.slice(i - period, i + 1).map(c => c.low);

      let upMoves = 0, downMoves = 0;
      for (let j = 1; j < highs.length; j++) {
        const upMove = highs[j] - highs[j - 1];
        const downMove = lows[j - 1] - lows[j];

        if (upMove > downMove && upMove > 0) {
          upMoves += upMove;
        } else if (downMove > upMove && downMove > 0) {
          downMoves += downMove;
        }
      }

      const totalMove = upMoves + downMoves;
      const adxValue = totalMove > 0 ? ((Math.abs(upMoves - downMoves) / totalMove) * 100) : 20;
      adx.push(Math.min(100, Math.max(0, adxValue)));
    }

    return adx;
  }

  cleanup() {
    this.analysisCache.clear();
  }
}
