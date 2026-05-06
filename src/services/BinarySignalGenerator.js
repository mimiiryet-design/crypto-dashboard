export class BinarySignalGenerator {
  constructor(config = {}) {
    this.config = {
      rsiPeriod: config.rsiPeriod || 14,
      rsiOversold: config.rsiOversold || 30,
      rsiOverbought: config.rsiOverbought || 70,
      stochasticPeriod: config.stochasticPeriod || 14,
      stochasticOversold: config.stochasticOversold || 20,
      stochasticOverbought: config.stochasticOverbought || 80,
      debug: config.debug || false
    };
  }

  getAdaptiveConfig(timeframe) {
    const configs = {
      '1m': {
        rsiPeriod: 7,
        stochasticPeriod: 10,
        rsiOversold: 28,
        rsiOverbought: 72,
        stochasticOversold: 15,
        stochasticOverbought: 85,
        minCandles: 30,
        emaPeriod: 9,
        requireTrendConfirm: false,
        confidenceMultiplier: 0.85
      },
      '3m': {
        rsiPeriod: 9,
        stochasticPeriod: 12,
        rsiOversold: 29,
        rsiOverbought: 71,
        stochasticOversold: 18,
        stochasticOverbought: 82,
        minCandles: 40,
        emaPeriod: 9,
        requireTrendConfirm: false,
        confidenceMultiplier: 0.90
      },
      '5m': {
        rsiPeriod: 10,
        stochasticPeriod: 14,
        rsiOversold: 30,
        rsiOverbought: 70,
        stochasticOversold: 20,
        stochasticOverbought: 80,
        minCandles: 50,
        emaPeriod: 12,
        requireTrendConfirm: false,
        confidenceMultiplier: 0.95
      },
      '15m': {
        rsiPeriod: 12,
        stochasticPeriod: 14,
        rsiOversold: 32,
        rsiOverbought: 68,
        stochasticOversold: 22,
        stochasticOverbought: 78,
        minCandles: 60,
        emaPeriod: 50,
        requireTrendConfirm: true,
        confidenceMultiplier: 0.98
      },
      '30m': {
        rsiPeriod: 14,
        stochasticPeriod: 16,
        rsiOversold: 35,
        rsiOverbought: 65,
        stochasticOversold: 25,
        stochasticOverbought: 75,
        minCandles: 70,
        emaPeriod: 50,
        requireTrendConfirm: true,
        confidenceMultiplier: 0.98
      },
      '1h': {
        rsiPeriod: 14,
        stochasticPeriod: 18,
        rsiOversold: 35,
        rsiOverbought: 65,
        stochasticOversold: 25,
        stochasticOverbought: 75,
        minCandles: 80,
        emaPeriod: 50,
        requireTrendConfirm: true,
        confidenceMultiplier: 0.99
      },
      '4h': {
        rsiPeriod: 21,
        stochasticPeriod: 21,
        rsiOversold: 40,
        rsiOverbought: 60,
        stochasticOversold: 30,
        stochasticOverbought: 70,
        minCandles: 100,
        emaPeriod: 50,
        requireTrendConfirm: true,
        confidenceMultiplier: 1.0,
        minConfidence: 0.90
      }
    };

    return configs[timeframe] || configs['1m'];
  }

  analyze(priceData, timeframe = '1m') {
    const adaptiveConfig = this.getAdaptiveConfig(timeframe);
    
    if (!priceData || priceData.length < adaptiveConfig.minCandles) {
      console.warn(`⚠️ [BinarySignal] ${timeframe}: Insufficient candles - need ${adaptiveConfig.minCandles}, have ${priceData?.length || 0}. This is why signals show 0% strength.`);
      return {
        signal: null,
        confidence: 0,
        reasoning: `Insufficient data (need ${adaptiveConfig.minCandles}, have ${priceData?.length || 0})`,
        timeframe,
        adaptive: true
      };
    }

    const closes = priceData.map(d => d.close);
    const highs = priceData.map(d => d.high);
    const lows = priceData.map(d => d.low);

    const rsi = this.calculateRSI(closes, adaptiveConfig.rsiPeriod);
    const stochasticK = this.calculateStochasticK(highs, lows, closes, adaptiveConfig.stochasticPeriod);
    const stochasticD = this.calculateStochasticD(highs, lows, closes, adaptiveConfig.stochasticPeriod);
    const prevStochasticK = this.calculateStochasticK(
      highs.slice(0, -1),
      lows.slice(0, -1),
      closes.slice(0, -1),
      adaptiveConfig.stochasticPeriod
    );

    const crossoverUp = prevStochasticK <= stochasticD && stochasticK > stochasticD;
    const crossoverDown = prevStochasticK >= stochasticD && stochasticK < stochasticD;

    const oversold = stochasticK < adaptiveConfig.stochasticOversold;
    const overbought = stochasticK > adaptiveConfig.stochasticOverbought;
    const rsiOversold = rsi < adaptiveConfig.rsiOversold;
    const rsiOverbought = rsi > adaptiveConfig.rsiOverbought;

    let signal = null;
    let confidence = 0;
    let reasoning = '';
    let trendConfirmationPassed = true;
    let isStrongCrossover = false;

    if (crossoverUp && oversold && rsiOversold) {
      signal = 'BUY';
      confidence = 0.95;
      isStrongCrossover = true;
      reasoning = `Stochastic crossover at ${stochasticK.toFixed(1)} (oversold) + RSI ${rsi.toFixed(1)} (oversold)`;

      if (adaptiveConfig.requireTrendConfirm) {
        const ema = this.calculateEMA(closes, adaptiveConfig.emaPeriod);
        const currentPrice = closes[closes.length - 1];
        trendConfirmationPassed = currentPrice > ema;
        if (!trendConfirmationPassed) {
          signal = null;
          confidence = 0;
          isStrongCrossover = false;
          reasoning = `BUY signal rejected: Price below EMA${adaptiveConfig.emaPeriod} (${currentPrice.toFixed(4)} < ${ema.toFixed(4)})`;
        } else {
          reasoning += ` + Trend confirmed (Price above EMA${adaptiveConfig.emaPeriod})`;
        }
      }
    } else if (crossoverDown && overbought && rsiOverbought) {
      signal = 'SELL';
      confidence = 0.95;
      isStrongCrossover = true;
      reasoning = `Stochastic crossover at ${stochasticK.toFixed(1)} (overbought) + RSI ${rsi.toFixed(1)} (overbought)`;

      if (adaptiveConfig.requireTrendConfirm) {
        const ema = this.calculateEMA(closes, adaptiveConfig.emaPeriod);
        const currentPrice = closes[closes.length - 1];
        trendConfirmationPassed = currentPrice < ema;
        if (!trendConfirmationPassed) {
          signal = null;
          confidence = 0;
          isStrongCrossover = false;
          reasoning = `SELL signal rejected: Price above EMA${adaptiveConfig.emaPeriod} (${currentPrice.toFixed(4)} > ${ema.toFixed(4)})`;
        } else {
          reasoning += ` + Trend confirmed (Price below EMA${adaptiveConfig.emaPeriod})`;
        }
      }
    }

    if (signal && confidence > 0) {
      if (!isStrongCrossover) {
        confidence = this.calculateDynamicConfidence(confidence, adaptiveConfig);
      } else {
        confidence = Math.min(confidence * 0.99, 0.99);
      }
      if (adaptiveConfig.minConfidence && confidence < adaptiveConfig.minConfidence) {
        signal = null;
        confidence = 0;
        reasoning = `Signal confidence ${(confidence * 100).toFixed(0)}% below minimum ${(adaptiveConfig.minConfidence * 100).toFixed(0)}%`;
      }
    }

    if (this.config.debug && signal) {
      console.log(`🎯 [Binary Signal - Adaptive] @ ${timeframe}:`, {
        signal,
        confidence: `${(confidence * 100).toFixed(0)}%`,
        RSI: rsi.toFixed(1),
        Stochastic: stochasticK.toFixed(1),
        StochasticD: stochasticD.toFixed(1),
        adaptive: true,
        reasoning
      });
    }

    return {
      signal,
      confidence,
      reasoning,
      metrics: {
        rsi,
        stochasticK,
        stochasticD,
        crossoverUp,
        crossoverDown,
        trendConfirmationPassed
      },
      timeframe,
      adaptive: true,
      adaptiveConfig: {
        rsiPeriod: adaptiveConfig.rsiPeriod,
        stochasticPeriod: adaptiveConfig.stochasticPeriod,
        rsiOversold: adaptiveConfig.rsiOversold,
        rsiOverbought: adaptiveConfig.rsiOverbought
      }
    };
  }

  calculateRSI(closes, period = null) {
    const p = period || this.config.rsiPeriod;
    if (closes.length < p) return 50;

    let gains = 0;
    let losses = 0;

    for (let i = closes.length - p; i < closes.length; i++) {
      const change = closes[i] - closes[i - 1];
      if (change > 0) gains += change;
      else losses += Math.abs(change);
    }

    const avgGain = gains / p;
    const avgLoss = losses / p;

    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  calculateStochasticK(highs, lows, closes, period = null) {
    const p = period || this.config.stochasticPeriod;
    if (closes.length < p) return 50;

    const recentHigh = Math.max(...highs.slice(-p));
    const recentLow = Math.min(...lows.slice(-p));
    const close = closes[closes.length - 1];

    if (recentHigh === recentLow) return 50;
    return ((close - recentLow) / (recentHigh - recentLow)) * 100;
  }

  calculateStochasticD(highs, lows, closes, period = null) {
    const p = period || this.config.stochasticPeriod;
    if (closes.length < p * 2) return 50;

    const kValues = [];
    for (let i = closes.length - p; i < closes.length; i++) {
      const k = this.calculateStochasticK(
        highs.slice(0, i + 1),
        lows.slice(0, i + 1),
        closes.slice(0, i + 1),
        p
      );
      kValues.push(k);
    }

    return kValues.reduce((a, b) => a + b, 0) / kValues.length;
  }

  calculateEMA(closes, period) {
    if (closes.length < period) return closes[closes.length - 1];

    let ema = closes[0];
    const multiplier = 2 / (period + 1);

    for (let i = 1; i < closes.length; i++) {
      ema = closes[i] * multiplier + ema * (1 - multiplier);
    }

    return ema;
  }

  calculateDynamicConfidence(baseConfidence, adaptiveConfig) {
    return Math.min(baseConfidence * adaptiveConfig.confidenceMultiplier, 0.99);
  }
}
