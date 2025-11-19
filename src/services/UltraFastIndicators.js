/**
 * ⚡ ULTRA-FAST INDICATORS FOR SCALPING
 * 
 * Production-grade implementation of 4 core indicators optimized for 5-30 second trades:
 * - Stochastic Oscillator (K/D crossovers & extremes)
 * - Williams %R (Overbought/Oversold detection)
 * - Commodity Channel Index - CCI (Cyclical extremes)
 * - Average Directional Index - ADX (Trend strength)
 * 
 * All calculations optimized for <10ms execution on 100-candle dataset
 */

export class UltraFastIndicators {
  constructor(config = {}) {
    this.config = {
      stochasticPeriod: config.stochasticPeriod || 14,
      stochasticK: config.stochasticK || 3,
      stochasticD: config.stochasticD || 3,
      cciPeriod: config.cciPeriod || 20,
      adxPeriod: config.adxPeriod || 14,
      williamsPeriod: config.williamsPeriod || 14,
      atrPeriod: config.atrPeriod || 14,
      debug: config.debug || false,
      ...config
    };

    this.cache = new Map();
    this.lastCalculationTime = 0;
  }

  /**
   * Calculate all indicators in one shot
   * Returns: { stochastic, williams, cci, adx, atr, timestamps }
   */
  calculateAll(candles) {
    const start = performance.now();

    try {
      if (!candles || candles.length < Math.max(50, this.config.adxPeriod + 20)) {
        return null;
      }

      const results = {
        stochastic: this.calculateStochastic(candles),
        williams: this.calculateWilliams(candles),
        cci: this.calculateCCI(candles),
        adx: this.calculateADX(candles),
        atr: this.calculateATR(candles),
        calculationTime: performance.now() - start,
        timestamp: Date.now()
      };

      // Cache for repeat calls
      this.lastCalculationTime = results.calculationTime;
      this.cache.set('all', results);

      return results;
    } catch (error) {
      console.error('[⚡ UltraFastIndicators] Calculation error:', error.message);
      return null;
    }
  }

  /**
   * Stochastic Oscillator (14,3,3)
   * Returns: { K, D, signal (K>D=bullish, K<D=bearish), isOversold, isOverbought, crossover }
   */
  calculateStochastic(candles, period = this.config.stochasticPeriod) {
    const k_period = this.config.stochasticK;
    const d_period = this.config.stochasticD;

    // Find highest high and lowest low
    const lows = [];
    const highs = [];
    const closes = [];
    const k_values = [];

    for (let i = period - 1; i < candles.length; i++) {
      const slice = candles.slice(i - period + 1, i + 1);
      const high = Math.max(...slice.map(c => c.high));
      const low = Math.min(...slice.map(c => c.low));
      const close = slice[slice.length - 1].close;

      highs.push(high);
      lows.push(low);
      closes.push(close);

      // Calculate raw K
      const range = high - low;
      const k_raw = range === 0 ? 50 : ((close - low) / range) * 100;
      k_values.push(k_raw);
    }

    // Smooth K with SMA
    const k_smooth = this.calculateSMA(k_values, k_period);
    // Smooth D (SMA of K)
    const d_smooth = this.calculateSMA(k_smooth, d_period);

    const current_k = k_smooth[k_smooth.length - 1] || 50;
    const current_d = d_smooth[d_smooth.length - 1] || 50;
    const prev_k = k_smooth.length > 1 ? k_smooth[k_smooth.length - 2] : current_k;

    return {
      K: current_k,
      D: current_d,
      signal: current_k > current_d ? 'bullish' : current_k < current_d ? 'bearish' : 'neutral',
      crossover: prev_k <= current_d && current_k > current_d ? 'bullish' : 
                 prev_k >= current_d && current_k < current_d ? 'bearish' : 'none',
      isOversold: current_k < 20,
      isOverbought: current_k > 80,
      extremeOversold: current_k < 10,
      extremeOverbought: current_k > 90,
      histogram: current_k - current_d,
      trend: current_k > 50 ? 'uptrend' : current_k < 50 ? 'downtrend' : 'neutral',
      fullHistory: { K: k_smooth, D: d_smooth, raw_K: k_values }
    };
  }

  /**
   * Williams %R (14-period)
   * Returns: { value, signal, isOversold, isOverbought, extreme levels }
   */
  calculateWilliams(candles, period = this.config.williamsPeriod) {
    const values = [];

    for (let i = period - 1; i < candles.length; i++) {
      const slice = candles.slice(i - period + 1, i + 1);
      const high = Math.max(...slice.map(c => c.high));
      const low = Math.min(...slice.map(c => c.low));
      const close = slice[slice.length - 1].close;

      const range = high - low;
      const williams = range === 0 ? -50 : ((close - high) / range) * -100;
      values.push(williams);
    }

    const current = values[values.length - 1] || -50;
    const prev = values.length > 1 ? values[values.length - 2] : current;

    return {
      value: current,
      signal: current < -80 ? 'oversold_bullish' : 
              current > -20 ? 'overbought_bearish' : 
              'neutral',
      isOversold: current < -80,
      isOverbought: current > -20,
      extremeOversold: current < -90,
      extremeOverbought: current > -10,
      direction: current > prev ? 'rising' : current < prev ? 'falling' : 'stable',
      strength: Math.abs(current), // How extreme (0-100)
      fullHistory: values
    };
  }

  /**
   * Commodity Channel Index (20-period)
   * Returns: { value, signal, isExtreme, trend }
   */
  calculateCCI(candles, period = this.config.cciPeriod) {
    const values = [];
    const typicalPrices = [];

    // Calculate typical price (high + low + close) / 3
    for (let i = 0; i < candles.length; i++) {
      const typical = (candles[i].high + candles[i].low + candles[i].close) / 3;
      typicalPrices.push(typical);
    }

    // Calculate CCI
    for (let i = period - 1; i < typicalPrices.length; i++) {
      const slice = typicalPrices.slice(i - period + 1, i + 1);
      const sma = this.calculateSimpleAverage(slice);
      
      // Calculate mean deviation
      const meanDev = this.calculateMeanDeviation(slice, sma);
      const cci = meanDev === 0 ? 0 : (slice[slice.length - 1] - sma) / (0.015 * meanDev);
      
      values.push(cci);
    }

    const current = values[values.length - 1] || 0;
    const prev = values.length > 1 ? values[values.length - 2] : current;

    return {
      value: current,
      signal: current > 100 ? 'overbought' : 
              current < -100 ? 'oversold' : 
              current > 0 ? 'bullish' : 
              current < 0 ? 'bearish' : 
              'neutral',
      isExtremeLow: current < -100,
      isExtremeHigh: current > 100,
      direction: current > prev ? 'rising' : current < prev ? 'falling' : 'stable',
      crossoverZero: (prev <= 0 && current > 0) ? 'bullish' : 
                     (prev >= 0 && current < 0) ? 'bearish' : 
                     'none',
      magnitude: Math.abs(current),
      fullHistory: values
    };
  }

  /**
   * Average Directional Index (14-period)
   * Returns: { ADX (0-100), +DI, -DI, signal, trend strength }
   */
  calculateADX(candles, period = this.config.adxPeriod) {
    const trueRanges = [];
    const plusDI = [];
    const minusDI = [];

    // Calculate True Range and Directional Movements
    for (let i = 1; i < candles.length; i++) {
      const curr = candles[i];
      const prev = candles[i - 1];

      // True Range
      const tr = Math.max(
        curr.high - curr.low,
        Math.abs(curr.high - prev.close),
        Math.abs(curr.low - prev.close)
      );
      trueRanges.push(tr);

      // Directional Movements
      const upMove = curr.high - prev.high;
      const downMove = prev.low - curr.low;

      let plusDM = 0;
      let minusDM = 0;

      if (upMove > 0 && upMove > downMove) plusDM = upMove;
      if (downMove > 0 && downMove > upMove) minusDM = downMove;

      plusDI.push(plusDM);
      minusDI.push(minusDM);
    }

    // Calculate smoothed averages (using Wilder's method)
    const atr = this.calculateWildersMA(trueRanges, period);
    const plusDI_smooth = this.calculateWildersMA(plusDI, period);
    const minusDI_smooth = this.calculateWildersMA(minusDI, period);

    // Calculate DI values
    const diPlus = atr === 0 ? 0 : (plusDI_smooth / atr) * 100;
    const diMinus = atr === 0 ? 0 : (minusDI_smooth / atr) * 100;

    // Calculate DX and ADX
    const dx = (diPlus + diMinus) === 0 ? 0 : Math.abs(diPlus - diMinus) / (diPlus + diMinus) * 100;
    const adx = this.calculateWildersMA([dx], period);

    return {
      ADX: Math.min(adx, 100), // ADX is 0-100
      plusDI: diPlus,
      minusDI: diMinus,
      DX: dx,
      ATR: atr,
      signal: diPlus > diMinus ? 'uptrend' : diPlus < diMinus ? 'downtrend' : 'neutral',
      trendStrength: Math.min(adx, 100), // Same as ADX
      isWeakTrend: adx < 20,
      isStrongTrend: adx > 30,
      isVeryStrongTrend: adx > 40,
      crossover: 'none', // Can be calculated from history
      fullHistory: { ADX: [adx], plusDI: [diPlus], minusDI: [diMinus] }
    };
  }

  /**
   * Average True Range (14-period)
   */
  calculateATR(candles, period = this.config.atrPeriod) {
    const trueRanges = [];

    for (let i = 1; i < candles.length; i++) {
      const curr = candles[i];
      const prev = candles[i - 1];

      const tr = Math.max(
        curr.high - curr.low,
        Math.abs(curr.high - prev.close),
        Math.abs(curr.low - prev.close)
      );
      trueRanges.push(tr);
    }

    const atr = this.calculateWildersMA(trueRanges, period);
    
    return {
      value: atr,
      percentage: candles[candles.length - 1].close > 0 
        ? (atr / candles[candles.length - 1].close * 100).toFixed(2)
        : 0,
      isHighVolatility: atr > this.calculateSimpleAverage(trueRanges) * 1.3,
      isLowVolatility: atr < this.calculateSimpleAverage(trueRanges) * 0.7,
      fullHistory: trueRanges
    };
  }

  /**
   * Helper: Simple Moving Average
   */
  calculateSMA(values, period = 5) {
    const result = [];
    for (let i = period - 1; i < values.length; i++) {
      const slice = values.slice(i - period + 1, i + 1);
      const avg = this.calculateSimpleAverage(slice);
      result.push(avg);
    }
    return result;
  }

  /**
   * Helper: Simple Average
   */
  calculateSimpleAverage(values) {
    if (values.length === 0) return 0;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }

  /**
   * Helper: Wilder's Smoothing (for ADX/ATR)
   */
  calculateWildersMA(values, period) {
    if (values.length < period) return 0;

    let sum = 0;
    for (let i = 0; i < period; i++) {
      sum += values[i];
    }
    let ma = sum / period;

    // Continue smoothing for rest of values
    for (let i = period; i < values.length; i++) {
      ma = (ma * (period - 1) + values[i]) / period;
    }

    return ma;
  }

  /**
   * Helper: Mean Deviation (for CCI)
   */
  calculateMeanDeviation(values, average) {
    if (values.length === 0) return 0;
    const sumDeviation = values.reduce((sum, val) => sum + Math.abs(val - average), 0);
    return sumDeviation / values.length;
  }

  /**
   * Generate consensus signal from all indicators
   */
  getConsensusSignal(allIndicators) {
    if (!allIndicators) return null;

    const { stochastic, williams, cci, adx } = allIndicators;

    const signals = {
      stochastic: stochastic.signal,
      williams: williams.signal.includes('oversold') ? 'bullish' : williams.signal.includes('overbought') ? 'bearish' : 'neutral',
      cci: cci.signal === 'oversold' ? 'bullish' : cci.signal === 'overbought' ? 'bearish' : cci.signal,
      adx: adx.signal
    };

    // Count votes
    let bullishVotes = 0;
    let bearishVotes = 0;

    Object.values(signals).forEach(signal => {
      if (signal === 'bullish') bullishVotes++;
      else if (signal === 'bearish') bearishVotes++;
    });

    // Consensus with confidence
    let consensus = 'neutral';
    let confidence = 0;

    if (bullishVotes >= 3) {
      consensus = 'bullish';
      confidence = (bullishVotes / 4) * 100;
    } else if (bearishVotes >= 3) {
      consensus = 'bearish';
      confidence = (bearishVotes / 4) * 100;
    }

    // Boost confidence if ADX shows strong trend
    if (adx.isStrongTrend || adx.isVeryStrongTrend) {
      confidence = Math.min(confidence * 1.2, 100);
    }

    return {
      consensus,
      confidence,
      votes: signals,
      strongSignal: confidence >= 80
    };
  }

  /**
   * Get performance stats
   */
  getPerformanceStats() {
    return {
      lastCalculationTime: this.lastCalculationTime,
      cached: this.cache.size,
      timestamp: Date.now()
    };
  }
}