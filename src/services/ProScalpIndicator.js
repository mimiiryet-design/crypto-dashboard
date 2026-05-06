/**
 * Pro Scalper Indicator
 * 
 * Professional-grade scalping indicator combining multiple technical signals
 * optimized for quick entry/exit on 1m-5m timeframes
 * 
 * Components:
 * - RSI-based momentum detection (oversold/overbought)
 * - Moving Average trend confirmation
 * - Stochastic oscillator for precise entry/exit
 * - Volume surge confirmation
 * - Support/Resistance levels for TP/SL
 */

export class ProScalpIndicator {
  constructor(config = {}) {
    this.config = {
      rsiPeriod: config.rsiPeriod || 14,
      rsiOversold: config.rsiOversold || 30,
      rsiOverbought: config.rsiOverbought || 70,
      stochasticPeriod: config.stochasticPeriod || 14,
      stochasticOversold: config.stochasticOversold || 20,
      stochasticOverbought: config.stochasticOverbought || 80,
      maFastPeriod: config.maFastPeriod || 9,
      maSlowPeriod: config.maSlowPeriod || 21,
      volumeSurgeMultiplier: config.volumeSurgeMultiplier || 1.5,
      debug: config.debug || false,
      binaryMode: config.binaryMode || false
    };

    this.currentTimeframe = null;

    this.metrics = {
      rsi: 0,
      stochasticK: 0,
      stochasticD: 0,
      maFast: 0,
      maSlowEMA: 0,
      volumeRatio: 0,
      atr: 0
    };

    this.signals = [];
  }

  /**
   * Get adaptive periods based on timeframe for optimal signal responsiveness
   * Shorter timeframes use shorter periods for quicker signals
   * Longer timeframes use longer periods for stability
   */
  getAdaptiveConfig(timeframe) {
    const configs = {
      '1m': {
        rsiPeriod: 7,
        stochasticPeriod: 10,
        maFastPeriod: 5,
        maSlowPeriod: 12,
        volumeSurgeMultiplier: 1.5
      },
      '3m': {
        rsiPeriod: 9,
        stochasticPeriod: 12,
        maFastPeriod: 7,
        maSlowPeriod: 14,
        volumeSurgeMultiplier: 1.4
      },
      '5m': {
        rsiPeriod: 10,
        stochasticPeriod: 12,
        maFastPeriod: 8,
        maSlowPeriod: 17,
        volumeSurgeMultiplier: 1.3
      },
      '15m': {
        rsiPeriod: 12,
        stochasticPeriod: 14,
        maFastPeriod: 9,
        maSlowPeriod: 20,
        volumeSurgeMultiplier: 1.2
      },
      '1h': {
        rsiPeriod: 14,
        stochasticPeriod: 14,
        maFastPeriod: 12,
        maSlowPeriod: 26,
        volumeSurgeMultiplier: 1.1
      },
      '4h': {
        rsiPeriod: 14,
        stochasticPeriod: 14,
        maFastPeriod: 12,
        maSlowPeriod: 26,
        volumeSurgeMultiplier: 1.0
      },
      '1d': {
        rsiPeriod: 14,
        stochasticPeriod: 14,
        maFastPeriod: 12,
        maSlowPeriod: 26,
        volumeSurgeMultiplier: 1.0
      }
    };

    return configs[timeframe] || configs['1m'];
  }

  /**
   * Main analysis method - returns comprehensive scalp signal
   */
  analyze(priceData, volumeData = null, timeframe = '1m') {
    this.currentTimeframe = timeframe;
    const adaptiveConfig = this.getAdaptiveConfig(timeframe);
    
    if (!priceData || priceData.length < 50) {
      return {
        signal: null,
        strength: 0,
        confidence: 0,
        reasoning: 'Insufficient data for analysis',
        metrics: this.metrics,
        components: {},
        timeframe
      };
    }

    const closes = priceData.map(d => d.close);
    const highs = priceData.map(d => d.high);
    const lows = priceData.map(d => d.low);
    let volumes = priceData.map(d => d.volume);
    
    if (volumeData && Array.isArray(volumeData)) {
      volumes = volumeData;
    }

    // Calculate all components using adaptive periods
    this.metrics.rsi = this.calculateRSI(closes, adaptiveConfig.rsiPeriod);
    this.metrics.stochasticK = this.calculateStochasticK(highs, lows, closes, adaptiveConfig.stochasticPeriod);
    this.metrics.stochasticD = this.calculateStochasticD(highs, lows, closes, adaptiveConfig.stochasticPeriod);
    this.metrics.maFast = this.calculateEMA(closes, adaptiveConfig.maFastPeriod);
    this.metrics.maSlowEMA = this.calculateEMA(closes, adaptiveConfig.maSlowPeriod);
    this.metrics.volumeRatio = this.calculateVolumeRatio(volumes);
    this.metrics.atr = this.calculateATR(highs, lows, closes);

    // Generate component signals
    const rsiSignal = this.getRSISignal();
    const stochasticSignal = this.getStochasticSignal();
    const trendSignal = this.getTrendSignal(closes);
    const volumeSignal = this.getVolumeSignal();

    // Combine signals
    const finalSignal = this.combineSignals(
      rsiSignal,
      stochasticSignal,
      trendSignal,
      volumeSignal
    );

    // Calculate support/resistance for TP/SL
    const supportResistance = this.calculateSupportResistance(highs, lows);

    const result = {
      signal: finalSignal.direction,
      strength: finalSignal.strength,
      confidence: finalSignal.confidence,
      reasoning: finalSignal.reasoning,
      metrics: this.metrics,
      components: {
        rsi: rsiSignal,
        stochastic: stochasticSignal,
        trend: trendSignal,
        volume: volumeSignal
      },
      supportResistance,
      entryLevel: closes[closes.length - 1],
      stopLoss: finalSignal.direction === 'BUY' 
        ? supportResistance.support 
        : supportResistance.resistance,
      takeProfit: finalSignal.direction === 'BUY'
        ? supportResistance.resistance + (this.metrics.atr * 1.5)
        : supportResistance.support - (this.metrics.atr * 1.5),
      timeframe,
      adaptiveConfig
    };

    if (this.config.debug) {
      console.log('🎯 [Pro Scalper] Analysis @ ' + timeframe + ':', {
        signal: result.signal,
        strength: result.strength,
        confidence: result.confidence,
        RSI: this.metrics.rsi.toFixed(2) + ` (Period: ${adaptiveConfig.rsiPeriod})`,
        Stochastic: this.metrics.stochasticK.toFixed(2) + ` (Period: ${adaptiveConfig.stochasticPeriod})`,
        VolumeRatio: this.metrics.volumeRatio.toFixed(2),
        Entry: result.entryLevel?.toFixed(4),
        SL: result.stopLoss?.toFixed(4),
        TP: result.takeProfit?.toFixed(4)
      });
    }

    if (this.config.binaryMode) {
      return this.convertToBinarySignal(result);
    }

    return result;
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

  calculateVolumeRatio(volumes) {
    if (volumes.length < 20) return 1;

    const avgVolume = volumes.slice(-20).reduce((a, b) => a + b, 0) / 20;
    return volumes[volumes.length - 1] / avgVolume;
  }

  calculateATR(highs, lows, closes, period = 14) {
    if (highs.length < period) return 0;

    const trueRanges = [];
    for (let i = 1; i < highs.length; i++) {
      const tr = Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      );
      trueRanges.push(tr);
    }

    const avgTR = trueRanges.slice(-period).reduce((a, b) => a + b, 0) / period;
    return avgTR;
  }

  getRSISignal() {
    const rsi = this.metrics.rsi;
    let signal = 'NEUTRAL';
    let strength = 0;
    let confidence = 0;

    if (rsi < this.config.rsiOversold) {
      signal = 'STRONG_BUY';
      strength = (this.config.rsiOversold - rsi) / this.config.rsiOversold;
      confidence = Math.min(strength + 0.2, 1);
    } else if (rsi >= this.config.rsiOversold && rsi < this.config.rsiOversold + 10) {
      signal = 'BUY';
      strength = 0.6;
      confidence = 0.6;
    } else if (rsi > this.config.rsiOverbought) {
      signal = 'STRONG_SELL';
      strength = (rsi - this.config.rsiOverbought) / (100 - this.config.rsiOverbought);
      confidence = Math.min(strength + 0.2, 1);
    } else if (rsi <= this.config.rsiOverbought && rsi > this.config.rsiOverbought - 10) {
      signal = 'SELL';
      strength = 0.6;
      confidence = 0.6;
    }

    return {
      signal,
      strength,
      confidence,
      rsiValue: rsi
    };
  }

  getStochasticSignal() {
    const k = this.metrics.stochasticK;
    const d = this.metrics.stochasticD;
    let signal = 'NEUTRAL';
    let strength = 0;
    let confidence = 0;

    const crossover = k > d;
    const oversold = k < this.config.stochasticOversold;
    const overbought = k > this.config.stochasticOverbought;
    const midrange = k >= this.config.stochasticOversold && k <= this.config.stochasticOverbought;

    if (crossover && oversold) {
      signal = 'STRONG_BUY';
      strength = 0.8;
      confidence = 0.85;
    } else if (crossover && midrange && k < 50) {
      signal = 'BUY';
      strength = 0.6;
      confidence = 0.65;
    } else if (!crossover && overbought) {
      signal = 'STRONG_SELL';
      strength = 0.8;
      confidence = 0.85;
    } else if (!crossover && midrange && k > 50) {
      signal = 'SELL';
      strength = 0.6;
      confidence = 0.65;
    }

    return {
      signal,
      strength,
      confidence,
      k,
      d
    };
  }

  getTrendSignal(closes) {
    const maFast = this.metrics.maFast;
    const maSlow = this.metrics.maSlowEMA;
    const currentPrice = closes[closes.length - 1];

    let signal = 'NEUTRAL';
    let strength = 0;
    let confidence = 0;

    if (maFast > maSlow && currentPrice > maFast) {
      signal = 'STRONG_BUY';
      strength = 0.7;
      confidence = 0.75;
    } else if (maFast > maSlow) {
      signal = 'BUY';
      strength = 0.5;
      confidence = 0.5;
    } else if (maFast < maSlow && currentPrice < maFast) {
      signal = 'STRONG_SELL';
      strength = 0.7;
      confidence = 0.75;
    } else if (maFast < maSlow) {
      signal = 'SELL';
      strength = 0.5;
      confidence = 0.5;
    }

    return {
      signal,
      strength,
      confidence,
      maFast,
      maSlow,
      priceTrend: currentPrice > maFast ? 'above' : 'below'
    };
  }

  getVolumeSignal() {
    const volumeRatio = this.metrics.volumeRatio;
    let signal = 'NEUTRAL';
    let confidence = 0;

    if (volumeRatio > this.config.volumeSurgeMultiplier * 1.5) {
      signal = 'STRONG_CONFIRMATION';
      confidence = 0.9;
    } else if (volumeRatio > this.config.volumeSurgeMultiplier) {
      signal = 'CONFIRMATION';
      confidence = 0.7;
    } else if (volumeRatio < 0.5) {
      signal = 'WEAK';
      confidence = 0.3;
    }

    return {
      signal,
      confidence,
      volumeRatio
    };
  }

  combineSignals(rsiSignal, stochasticSignal, trendSignal, volumeSignal) {
    const weights = {
      rsi: 0.25,
      stochastic: 0.35,
      trend: 0.25,
      volume: 0.15
    };

    // Convert signal strings to numerical values
    const signalScores = {
      'STRONG_BUY': 1,
      'BUY': 0.5,
      'NEUTRAL': 0,
      'SELL': -0.5,
      'STRONG_SELL': -1,
      'STRONG_CONFIRMATION': 0.1,
      'CONFIRMATION': 0.05,
      'WEAK': -0.1
    };

    const rsiScore = signalScores[rsiSignal.signal] || 0;
    const stochasticScore = signalScores[stochasticSignal.signal] || 0;
    const trendScore = signalScores[trendSignal.signal] || 0;

    const combinedScore =
      rsiScore * weights.rsi +
      stochasticScore * weights.stochastic +
      trendScore * weights.trend;

    const volumeBoost = volumeSignal.signal === 'STRONG_CONFIRMATION' ? 0.15 : 
                       volumeSignal.signal === 'CONFIRMATION' ? 0.05 : 
                       volumeSignal.signal === 'WEAK' ? -0.1 : 0;

    const finalScore = combinedScore + volumeBoost;

    const confidenceBase = (
      rsiSignal.confidence * weights.rsi +
      stochasticSignal.confidence * weights.stochastic +
      trendSignal.confidence * weights.trend +
      volumeSignal.confidence * weights.volume
    );

    const confidence = Math.min(confidenceBase, 1);
    const strength = Math.abs(finalScore);

    let direction = 'BUY';
    let reasoning = '';

    if (finalScore > 0.2) {
      direction = 'BUY';
      reasoning = `RSI: ${rsiSignal.signal}, Stochastic: ${stochasticSignal.signal}, Trend: ${trendSignal.signal}, Volume: ${volumeSignal.signal}`;
    } else if (finalScore < -0.2) {
      direction = 'SELL';
      reasoning = `RSI: ${rsiSignal.signal}, Stochastic: ${stochasticSignal.signal}, Trend: ${trendSignal.signal}, Volume: ${volumeSignal.signal}`;
    } else {
      direction = null;
      reasoning = `Insufficient signal strength - conditions too balanced`;
    }

    if (this.config.debug) {
      console.log(`[ProScalper] Score: ${finalScore.toFixed(3)}, Confidence: ${confidence.toFixed(2)}, Direction: ${direction}`);
    }

    return {
      direction,
      strength,
      confidence,
      reasoning,
      score: finalScore,
      componentScores: {
        rsi: rsiScore,
        stochastic: stochasticScore,
        trend: trendScore
      }
    };
  }

  convertToBinarySignal(result) {
    const binaryResult = {
      signal: result.signal ? true : false,
      direction: result.signal,
      confidence: result.confidence,
      strength: result.strength,
      isBinarySignal: true,
      timeframe: result.timeframe,
      reasoning: result.reasoning,
      components: result.components,
      metrics: result.metrics,
      entryLevel: result.entryLevel,
      stopLoss: result.stopLoss,
      takeProfit: result.takeProfit,
      supportResistance: result.supportResistance,
      adaptiveConfig: result.adaptiveConfig
    };

    if (this.config.debug) {
      console.log('🔹 [Pro Scalper - Binary Mode] Signal:', {
        direction: binaryResult.direction,
        signal: binaryResult.signal,
        confidence: (binaryResult.confidence * 100).toFixed(0) + '%',
        timeframe: binaryResult.timeframe,
        entryLevel: binaryResult.entryLevel?.toFixed(4),
        sl: binaryResult.stopLoss?.toFixed(4),
        tp: binaryResult.takeProfit?.toFixed(4)
      });
    }

    return binaryResult;
  }

  setBinaryMode(enabled = true) {
    this.config.binaryMode = enabled;
    if (this.config.debug) {
      console.log(`🔄 [Pro Scalper] Binary Mode ${enabled ? 'ENABLED' : 'DISABLED'}`);
    }
  }

  calculateSupportResistance(highs, lows, period = 20) {
    const recentHighs = highs.slice(-period);
    const recentLows = lows.slice(-period);

    const resistance = Math.max(...recentHighs);
    const support = Math.min(...recentLows);
    const midpoint = (resistance + support) / 2;

    return {
      resistance,
      support,
      midpoint,
      range: resistance - support
    };
  }
}
