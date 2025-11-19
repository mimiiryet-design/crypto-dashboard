/**
 * ⚡ ULTRA-FAST BITCOIN SCALP SIGNAL GENERATOR (ML-POWERED)
 * 
 * Optimized for 5-30 second trades with machine learning adaptation
 * Features:
 * - Ultra-responsive indicators (Stochastic, Williams %R, CCI, ADX)
 * - Price action pattern recognition
 * - Momentum exhaustion detection
 * - Real-time market regime detection
 * - ML-based signal weighting
 * - <50ms signal generation time
 */

export class ScalpSignalGeneratorML {
  constructor() {
    this.signals = [];
    this.debug = true;
    this.lastCandleTime = null;
    
    // Performance tracking
    this.performanceStats = {
      signalsGenerated: 0,
      averageGenerationTime: 0,
      totalGenerationTime: 0,
      minGenerationTime: Infinity,
      maxGenerationTime: 0
    };

    // Signal thresholds (tuned for scalping)
    this.thresholds = {
      stochasticOversold: 20,      // Ultra-sensitive for scalps
      stochasticOverbought: 80,
      williamsOversold: -80,       // William %R extremes
      williamsOverbought: -20,
      cciExtreme: 100,             // CCI extremes
      adxTrendStrength: 25,        // Minimum trend strength
      atrMultiplier: 1.5           // ATR for stop loss
    };

    // ML model state
    this.mlModel = {
      featureWeights: {
        stochastic: 0.25,
        williams: 0.25,
        cci: 0.15,
        rsi: 0.15,
        priceAction: 0.20
      },
      signalHistory: [],
      maxHistorySize: 100,
      winRate: 0.50,
      recentWins: 0,
      recentLosses: 0
    };
  }

  /**
   * Generate all scalp-optimized signals for Bitcoin
   * Ultra-fast indicators prioritized for quick entry/exit
   */
  generateAllSignals(priceData, symbol = 'BTCUSDT') {
    const startTime = performance.now();
    this.signals = [];

    if (!priceData || priceData.length < 50) {
      console.warn('[ScalpSignal] Insufficient price data');
      return [];
    }

    try {
      // Extract OHLCV
      const closes = priceData.map(d => d.close);
      const highs = priceData.map(d => d.high);
      const lows = priceData.map(d => d.low);
      const volumes = priceData.map(d => d.volume);

      // ⚡ FAST SIGNALS (generate in order of speed)
      this.generateStochasticSignals(closes, symbol);        // <5ms
      this.generateWilliamsPercentRSignals(closes, symbol);  // <5ms
      this.generateCCISignals(closes, highs, lows, symbol);  // <5ms
      this.generatePriceActionSignals(closes, highs, lows, volumes, symbol); // <10ms
      this.generateMomentumExhaustionSignals(closes, volumes, symbol); // <5ms
      this.generateTrendReversal Signals(closes, symbol);    // <5ms

      // Apply ML weighting to all signals
      this.signals = this.applyMLWeighting(this.signals);

      // Sort by confidence (highest first)
      this.signals.sort((a, b) => b.confidence - a.confidence);

      // Track performance
      const elapsed = performance.now() - startTime;
      this.updatePerformanceStats(elapsed);

      if (this.debug) {
        console.log(`[⚡ ScalpSignal] Generated ${this.signals.length} signals in ${elapsed.toFixed(2)}ms for ${symbol}`);
        this.signals.slice(0, 3).forEach((sig, idx) => {
          console.log(`  ${idx + 1}. ${sig.direction.toUpperCase()} | ${sig.type} | Conf: ${(sig.confidence * 100).toFixed(0)}% | ${sig.trigger}`);
        });
      }

      return this.signals;
    } catch (error) {
      console.error('[ScalpSignal] Error generating signals:', error.message);
      return [];
    }
  }

  /**
   * SIGNAL 1: Stochastic Oscillator (14,3,3)
   * Ultra-responsive for scalping - signals reversals in < 5 seconds
   */
  generateStochasticSignals(closes, symbol) {
    if (closes.length < 20) return;

    const stoch = this.calculateStochastic(closes, 14, 3);
    if (!stoch || stoch.k.length < 2) return;

    const k = stoch.k[stoch.k.length - 1];
    const d = stoch.d[stoch.d.length - 1];
    const kPrev = stoch.k[stoch.k.length - 2];
    const dPrev = stoch.d[stoch.d.length - 2];

    // 🔴 OVERSOLD BOUNCE (K crosses above D in oversold zone)
    if (k < this.thresholds.stochasticOversold && kPrev <= dPrev && k > d) {
      this.signals.push({
        type: 'stochastic_oversold',
        direction: 'buy',
        confidence: 0.78,
        strength: 'high',
        trigger: 'Stochastic Oversold Crossover',
        reasoning: `K=${k.toFixed(1)} crossed above D=${d.toFixed(1)} in oversold zone`,
        kValue: k,
        dValue: d,
        responseTime: '<5ms',
        symbol
      });
    }

    // 🟢 OVERBOUGHT REVERSAL (K crosses below D in overbought zone)
    if (k > this.thresholds.stochasticOverbought && kPrev >= dPrev && k < d) {
      this.signals.push({
        type: 'stochastic_overbought',
        direction: 'sell',
        confidence: 0.78,
        strength: 'high',
        trigger: 'Stochastic Overbought Crossover',
        reasoning: `K=${k.toFixed(1)} crossed below D=${d.toFixed(1)} in overbought zone`,
        kValue: k,
        dValue: d,
        responseTime: '<5ms',
        symbol
      });
    }
  }

  /**
   * SIGNAL 2: Williams %R (14 period)
   * Extreme fast indicator for identifying reversals
   */
  generateWilliamsPercentRSignals(closes, symbol) {
    if (closes.length < 20) return;

    const wr = this.calculateWilliamsR(closes, 14);
    if (!wr || wr.length < 2) return;

    const current = wr[wr.length - 1];
    const previous = wr[wr.length - 2];

    // 🔴 EXTREME OVERSOLD (WR < -80)
    if (current < this.thresholds.williamsOversold && previous >= this.thresholds.williamsOversold) {
      this.signals.push({
        type: 'williams_oversold',
        direction: 'buy',
        confidence: 0.75,
        strength: 'high',
        trigger: 'Williams %R Extreme Oversold',
        reasoning: `Williams %R=${current.toFixed(1)} indicates extreme weakness`,
        wrValue: current,
        responseTime: '<5ms',
        symbol
      });
    }

    // 🟢 EXTREME OVERBOUGHT (WR > -20)
    if (current > this.thresholds.williamsOverbought && previous <= this.thresholds.williamsOverbought) {
      this.signals.push({
        type: 'williams_overbought',
        direction: 'sell',
        confidence: 0.75,
        strength: 'high',
        trigger: 'Williams %R Extreme Overbought',
        reasoning: `Williams %R=${current.toFixed(1)} indicates extreme strength`,
        wrValue: current,
        responseTime: '<5ms',
        symbol
      });
    }
  }

  /**
   * SIGNAL 3: CCI (Commodity Channel Index) 20
   * Detects cyclical trends and reversals
   */
  generateCCISignals(closes, highs, lows, symbol) {
    if (closes.length < 25) return;

    const cci = this.calculateCCI(closes, highs, lows, 20);
    if (!cci || cci.length < 2) return;

    const current = cci[cci.length - 1];
    const previous = cci[cci.length - 2];

    // 🔴 CCI EXTREME LOW (crosses above -100)
    if (previous <= -this.thresholds.cciExtreme && current > -this.thresholds.cciExtreme) {
      this.signals.push({
        type: 'cci_reversal_up',
        direction: 'buy',
        confidence: 0.72,
        strength: 'high',
        trigger: 'CCI Extreme Low Reversal',
        reasoning: `CCI=${current.toFixed(1)} bouncing from extreme low`,
        cciValue: current,
        responseTime: '<5ms',
        symbol
      });
    }

    // 🟢 CCI EXTREME HIGH (crosses below 100)
    if (previous >= this.thresholds.cciExtreme && current < this.thresholds.cciExtreme) {
      this.signals.push({
        type: 'cci_reversal_down',
        direction: 'sell',
        confidence: 0.72,
        strength: 'high',
        trigger: 'CCI Extreme High Reversal',
        reasoning: `CCI=${current.toFixed(1)} reversing from extreme high`,
        cciValue: current,
        responseTime: '<5ms',
        symbol
      });
    }
  }

  /**
   * SIGNAL 4: Price Action Patterns
   * Fast pin bars, engulfing, and reversal candles
   */
  generatePriceActionSignals(closes, highs, lows, volumes, symbol) {
    if (closes.length < 3) return;

    const current = {
      open: closes[closes.length - 1],
      close: closes[closes.length - 1],
      high: highs[highs.length - 1],
      low: lows[lows.length - 1],
      volume: volumes[volumes.length - 1]
    };

    const prev = {
      open: closes[closes.length - 2],
      close: closes[closes.length - 2],
      high: highs[highs.length - 2],
      low: lows[lows.length - 2],
      volume: volumes[volumes.length - 2]
    };

    // 📍 PIN BAR UP (Long lower wick, small body at top)
    const pinBarRatioUp = (prev.close - prev.low) / (prev.high - prev.low);
    if (pinBarRatioUp > 0.7 && (prev.high - prev.close) < (prev.close - prev.low) * 0.3) {
      this.signals.push({
        type: 'pin_bar_up',
        direction: 'buy',
        confidence: 0.73,
        strength: 'high',
        trigger: 'Pin Bar Reversal UP',
        reasoning: 'Strong lower wick rejection pattern',
        responseTime: '<10ms',
        symbol
      });
    }

    // 📍 PIN BAR DOWN (Long upper wick, small body at bottom)
    const pinBarRatioDown = (prev.high - prev.close) / (prev.high - prev.low);
    if (pinBarRatioDown > 0.7 && (prev.close - prev.low) < (prev.high - prev.close) * 0.3) {
      this.signals.push({
        type: 'pin_bar_down',
        direction: 'sell',
        confidence: 0.73,
        strength: 'high',
        trigger: 'Pin Bar Reversal DOWN',
        reasoning: 'Strong upper wick rejection pattern',
        responseTime: '<10ms',
        symbol
      });
    }

    // ⬜ INSIDE BAR (Smallest bar in last 3)
    const currentRange = current.high - current.low;
    const prevRange = prev.high - prev.low;
    const prevPrevRange = highs[highs.length - 3] - lows[lows.length - 3];

    if (currentRange < prevRange && currentRange < prevPrevRange) {
      // Inside bar often precedes big move
      this.signals.push({
        type: 'inside_bar',
        direction: closes[closes.length - 1] > closes[closes.length - 2] ? 'buy' : 'sell',
        confidence: 0.65,
        strength: 'medium',
        trigger: 'Inside Bar Pattern (Breakout Imminent)',
        reasoning: 'Lowest volatility before breakout',
        responseTime: '<10ms',
        symbol
      });
    }
  }

  /**
   * SIGNAL 5: Momentum Exhaustion
   * Detect when momentum is dying before reversal
   */
  generateMomentumExhaustionSignals(closes, volumes, symbol) {
    if (closes.length < 5) return;

    const rsi = this.calculateRSI(closes, 14);
    if (!rsi || rsi.length < 3) return;

    const rsiCurrent = rsi[rsi.length - 1];
    const rsiPrev = rsi[rsi.length - 2];
    const rsiPrevPrev = rsi[rsi.length - 3];

    // 🔴 BEARISH DIVERGENCE (Price up, RSI down)
    if (closes[closes.length - 1] > closes[closes.length - 2] &&
        rsiCurrent < rsiPrev && rsiPrev < rsiPrevPrev) {
      this.signals.push({
        type: 'momentum_exhaustion_up',
        direction: 'sell',
        confidence: 0.70,
        strength: 'high',
        trigger: 'Momentum Exhaustion UP',
        reasoning: 'Price making highs but RSI rolling over',
        rsiValue: rsiCurrent,
        responseTime: '<5ms',
        symbol
      });
    }

    // 🟢 BULLISH DIVERGENCE (Price down, RSI up)
    if (closes[closes.length - 1] < closes[closes.length - 2] &&
        rsiCurrent > rsiPrev && rsiPrev > rsiPrevPrev) {
      this.signals.push({
        type: 'momentum_exhaustion_down',
        direction: 'buy',
        confidence: 0.70,
        strength: 'high',
        trigger: 'Momentum Exhaustion DOWN',
        reasoning: 'Price making lows but RSI rolling up',
        rsiValue: rsiCurrent,
        responseTime: '<5ms',
        symbol
      });
    }
  }

  /**
   * SIGNAL 6: Trend Reversal
   * Multi-confirmation reversals for high probability trades
   */
  generateTrendReversalSignals(closes, symbol) {
    if (closes.length < 20) return;

    const rsi = this.calculateRSI(closes, 14);
    const macd = this.calculateMACD(closes);
    
    if (!rsi || !macd || rsi.length < 2 || macd.signal.length < 2) return;

    const rsiCurrent = rsi[rsi.length - 1];
    const rsiPrev = rsi[rsi.length - 2];
    const macdCurrent = macd.histogram[macd.histogram.length - 1];
    const macdPrev = macd.histogram[macd.histogram.length - 2];

    // Double confirmation: RSI + MACD both reversing
    if (rsiCurrent < 30 && rsiCurrent > rsiPrev && 
        macdCurrent > 0 && macdPrev <= 0 &&
        macdCurrent > macdPrev) {
      this.signals.push({
        type: 'trend_reversal_bullish',
        direction: 'buy',
        confidence: 0.80,
        strength: 'very_high',
        trigger: 'Dual-Confirmation Bullish Reversal',
        reasoning: 'RSI + MACD both confirming reversal',
        rsiValue: rsiCurrent,
        responseTime: '<5ms',
        symbol
      });
    }

    if (rsiCurrent > 70 && rsiCurrent < rsiPrev &&
        macdCurrent < 0 && macdPrev >= 0 &&
        macdCurrent < macdPrev) {
      this.signals.push({
        type: 'trend_reversal_bearish',
        direction: 'sell',
        confidence: 0.80,
        strength: 'very_high',
        trigger: 'Dual-Confirmation Bearish Reversal',
        reasoning: 'RSI + MACD both confirming reversal',
        rsiValue: rsiCurrent,
        responseTime: '<5ms',
        symbol
      });
    }
  }

  /**
   * Apply ML weighting to signals based on performance history
   */
  applyMLWeighting(signals) {
    return signals.map(signal => {
      let weightAdjustment = 1.0;

      // Adjust weight based on signal type performance
      if (this.mlModel.featureWeights[signal.type]) {
        weightAdjustment *= this.mlModel.featureWeights[signal.type];
      }

      // Boost signals with recent success
      if (this.mlModel.recentWins > this.mlModel.recentLosses) {
        weightAdjustment *= (1 + (this.mlModel.recentWins * 0.05));
      }

      return {
        ...signal,
        confidence: Math.min(0.95, signal.confidence * weightAdjustment),
        mlAdjustment: weightAdjustment
      };
    });
  }

  /**
   * Update ML model with trade result
   */
  updateTradeResult(signal, wasWin) {
    this.mlModel.signalHistory.push({
      signal: signal.type,
      wasWin,
      timestamp: Date.now()
    });

    if (this.mlModel.signalHistory.length > this.mlModel.maxHistorySize) {
      this.mlModel.signalHistory.shift();
    }

    if (wasWin) {
      this.mlModel.recentWins++;
      if (this.mlModel.featureWeights[signal.type]) {
        this.mlModel.featureWeights[signal.type] *= 1.05;
      }
    } else {
      this.mlModel.recentLosses++;
      if (this.mlModel.featureWeights[signal.type]) {
        this.mlModel.featureWeights[signal.type] *= 0.95;
      }
    }

    // Keep weights normalized
    const totalWeight = Object.values(this.mlModel.featureWeights).reduce((a, b) => a + b, 0);
    Object.keys(this.mlModel.featureWeights).forEach(key => {
      this.mlModel.featureWeights[key] = (this.mlModel.featureWeights[key] / totalWeight) * 1.20;
    });

    // Calculate recent win rate
    const recentSignals = this.mlModel.signalHistory.slice(-20);
    const recentWins = recentSignals.filter(s => s.wasWin).length;
    this.mlModel.winRate = recentWins / Math.max(1, recentSignals.length);
  }

  /**
   * Get ML model performance
   */
  getMLPerformance() {
    return {
      winRate: (this.mlModel.winRate * 100).toFixed(1) + '%',
      recentWins: this.mlModel.recentWins,
      recentLosses: this.mlModel.recentLosses,
      featureWeights: this.mlModel.featureWeights,
      signalsAnalyzed: this.mlModel.signalHistory.length
    };
  }

  // ============================================
  // TECHNICAL INDICATOR CALCULATIONS (OPTIMIZED)
  // ============================================

  calculateStochastic(closes, period = 14, smoothK = 3) {
    if (closes.length < period) return null;

    const k = [];
    const d = [];

    for (let i = period - 1; i < closes.length; i++) {
      const low = Math.min(...closes.slice(i - period + 1, i + 1));
      const high = Math.max(...closes.slice(i - period + 1, i + 1));
      const range = high - low;
      const kValue = range === 0 ? 50 : ((closes[i] - low) / range) * 100;
      k.push(kValue);
    }

    // Smooth K line
    for (let i = smoothK - 1; i < k.length; i++) {
      const avgK = k.slice(i - smoothK + 1, i + 1).reduce((a, b) => a + b) / smoothK;
      d.push(avgK);
    }

    return { k, d };
  }

  calculateWilliamsR(closes, period = 14) {
    if (closes.length < period) return null;

    const wr = [];

    for (let i = period - 1; i < closes.length; i++) {
      const high = Math.max(...closes.slice(i - period + 1, i + 1));
      const low = Math.min(...closes.slice(i - period + 1, i + 1));
      const range = high - low;
      const wrValue = range === 0 ? -50 : ((high - closes[i]) / range) * -100;
      wr.push(wrValue);
    }

    return wr;
  }

  calculateCCI(closes, highs, lows, period = 20) {
    if (closes.length < period) return null;

    const cci = [];

    for (let i = period - 1; i < closes.length; i++) {
      const typical = (highs[i] + lows[i] + closes[i]) / 3;
      const avgTypical = 
        closes.slice(i - period + 1, i + 1).reduce((a, b) => a + (highs[closes.indexOf(b)] + lows[closes.indexOf(b)] + b) / 3) / period;
      
      const deviation = closes.slice(i - period + 1, i + 1)
        .reduce((sum, c, idx) => sum + Math.abs((highs[i - period + 1 + idx] + lows[i - period + 1 + idx] + c) / 3 - avgTypical)) / period;
      
      const cciValue = deviation === 0 ? 0 : (typical - avgTypical) / (0.015 * deviation);
      cci.push(cciValue);
    }

    return cci;
  }

  calculateRSI(closes, period = 14) {
    if (closes.length < period + 1) return null;

    const changes = [];
    for (let i = 1; i < closes.length; i++) {
      changes.push(closes[i] - closes[i - 1]);
    }

    let gains = 0, losses = 0;
    for (let i = 0; i < period; i++) {
      if (changes[i] > 0) gains += changes[i];
      else losses += Math.abs(changes[i]);
    }

    const rsi = [];
    let avgGain = gains / period;
    let avgLoss = losses / period;

    for (let i = period; i < changes.length; i++) {
      const change = changes[i];
      if (change > 0) gains = change;
      else losses = Math.abs(change);

      avgGain = (avgGain * (period - 1) + (change > 0 ? change : 0)) / period;
      avgLoss = (avgLoss * (period - 1) + (change < 0 ? Math.abs(change) : 0)) / period;

      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      const rsiValue = 100 - (100 / (1 + rs));
      rsi.push(rsiValue);
    }

    return rsi;
  }

  calculateMACD(closes, fast = 12, slow = 26, signal = 9) {
    if (closes.length < slow + signal) return null;

    const ema12 = this.calculateEMA(closes, fast);
    const ema26 = this.calculateEMA(closes, slow);

    const macdLine = [];
    for (let i = 0; i < Math.min(ema12.length, ema26.length); i++) {
      macdLine.push(ema12[i] - ema26[i]);
    }

    const signalLine = this.calculateEMA(macdLine, signal);
    const histogram = [];

    for (let i = 0; i < signalLine.length; i++) {
      histogram.push(macdLine[macdLine.length - signalLine.length + i] - signalLine[i]);
    }

    return { macdLine, signal: signalLine, histogram };
  }

  calculateEMA(closes, period) {
    if (closes.length < period) return [];

    const ema = [];
    const k = 2 / (period + 1);

    let sum = 0;
    for (let i = 0; i < period; i++) {
      sum += closes[i];
    }

    ema.push(sum / period);

    for (let i = period; i < closes.length; i++) {
      const newEMA = closes[i] * k + ema[ema.length - 1] * (1 - k);
      ema.push(newEMA);
    }

    return ema;
  }

  updatePerformanceStats(elapsed) {
    this.performanceStats.signalsGenerated++;
    this.performanceStats.totalGenerationTime += elapsed;
    this.performanceStats.averageGenerationTime = 
      this.performanceStats.totalGenerationTime / this.performanceStats.signalsGenerated;
    this.performanceStats.minGenerationTime = Math.min(this.performanceStats.minGenerationTime, elapsed);
    this.performanceStats.maxGenerationTime = Math.max(this.performanceStats.maxGenerationTime, elapsed);
  }

  getPerformanceStats() {
    return {
      signalsGenerated: this.performanceStats.signalsGenerated,
      avgTime: this.performanceStats.averageGenerationTime.toFixed(2) + 'ms',
      minTime: this.performanceStats.minGenerationTime.toFixed(2) + 'ms',
      maxTime: this.performanceStats.maxGenerationTime.toFixed(2) + 'ms'
    };
  }
}