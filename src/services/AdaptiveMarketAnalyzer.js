/**
 * 🔄 ADAPTIVE MARKET ANALYZER FOR SCALPING
 * 
 * Dynamically adapts signal generation based on real-time market conditions:
 * - Identifies market regime (trending, ranging, volatile, choppy)
 * - Adjusts signal sensitivity based on volatility
 * - Tunes indicator parameters for current conditions
 * - Recommends optimal timeframe and risk per trade
 * - Detects market changes and re-adapts
 * 
 * Key Features:
 * - <20ms adaptation time
 * - Real-time market regime detection
 * - Parameter optimization per regime
 * - Volatility-adjusted risk sizing
 * - Performance tracking per regime
 */

export class AdaptiveMarketAnalyzer {
  constructor(config = {}) {
    this.config = {
      adaptationWindow: config.adaptationWindow || 100, // Candles to analyze
      volatilityWindow: config.volatilityWindow || 20,
      regimeChangeThreshold: config.regimeChangeThreshold || 0.15,
      adaptationRate: config.adaptationRate || 0.1,
      debug: config.debug || false,
      ...config
    };

    // Current market state
    this.marketState = {
      regime: 'unknown',
      volatility: 0, // ATR percentage
      trend: 0, // -1 to +1
      strength: 0, // 0-100
      confidence: 0, // 0-1
      lastUpdate: Date.now()
    };

    // Adaptive parameters (changes based on regime)
    this.adaptiveParams = {
      stochasticPeriod: 14,
      stochasticOverbought: 80,
      stochasticOversold: 20,
      williamsPeriod: 14,
      cciPeriod: 20,
      adxThreshold: 25,
      maxRiskPercent: 1.0,
      timeframeSeconds: 15,
      signalFilter: 0.5 // Minimum confidence to generate signal
    };

    // Regime-specific parameters
    this.regimeParams = {
      'trending_up': {
        stochasticOversold: 25, // Less extreme
        cciThreshold: 80,
        adxThreshold: 20,
        maxRiskPercent: 1.2,
        timeframeSeconds: 20,
        signalFilter: 0.45
      },
      'trending_down': {
        stochasticOverbought: 75, // Less extreme
        cciThreshold: -80,
        adxThreshold: 20,
        maxRiskPercent: 1.2,
        timeframeSeconds: 20,
        signalFilter: 0.45
      },
      'ranging': {
        stochasticOversold: 15, // More extreme
        stochasticOverbought: 85,
        cciThreshold: 150,
        adxThreshold: 30,
        maxRiskPercent: 0.6,
        timeframeSeconds: 10,
        signalFilter: 0.60
      },
      'volatile': {
        stochasticOversold: 10,
        stochasticOverbought: 90,
        cciThreshold: 200,
        adxThreshold: 40,
        maxRiskPercent: 0.3,
        timeframeSeconds: 5,
        signalFilter: 0.70
      },
      'choppy': {
        stochasticOversold: 20,
        stochasticOverbought: 80,
        cciThreshold: 120,
        adxThreshold: 35,
        maxRiskPercent: 0.4,
        timeframeSeconds: 8,
        signalFilter: 0.65
      }
    };

    // Performance tracking per regime
    this.regimePerformance = new Map();
    for (const regime of Object.keys(this.regimeParams)) {
      this.regimePerformance.set(regime, {
        trades: 0,
        wins: 0,
        losses: 0,
        totalProfit: 0,
        efficiency: 0.5
      });
    }

    this.history = [];
  }

  /**
   * Analyze current market and update state
   */
  analyzeMarket(candles, indicators) {
    if (!candles || candles.length < 20 || !indicators) {
      return this.marketState;
    }

    const start = performance.now();

    try {
      // Analyze different aspects
      const volatility = this.analyzeVolatility(candles);
      const trend = this.analyzeTrend(candles, indicators);
      const strength = this.analyzeTrendStrength(indicators);
      const regime = this.detectRegime(volatility, trend, strength, indicators);

      // Update market state
      const oldRegime = this.marketState.regime;
      this.marketState = {
        regime,
        volatility,
        trend,
        strength,
        confidence: this.calculateConfidence(volatility, trend, strength),
        lastUpdate: Date.now()
      };

      // If regime changed, trigger adaptation
      if (oldRegime !== regime && oldRegime !== 'unknown') {
        this.adaptToRegime(regime);
      }

      // Track in history
      this.history.push({ ...this.marketState, timestamp: Date.now() });
      if (this.history.length > 1000) {
        this.history.shift();
      }

      if (this.config.debug) {
        console.log(`[🔄 Analyzer] Regime: ${regime}, Vol: ${volatility.toFixed(2)}%, Trend: ${trend.toFixed(2)}`);
      }

      return this.marketState;
    } catch (error) {
      console.error('[🔄 Analyzer] Error:', error.message);
      return this.marketState;
    }
  }

  /**
   * Calculate volatility (ATR percentage)
   */
  analyzeVolatility(candles) {
    const atrPeriod = 14;
    const trueRanges = [];

    for (let i = 1; i < candles.length; i++) {
      const tr = Math.max(
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - candles[i - 1].close),
        Math.abs(candles[i].low - candles[i - 1].close)
      );
      trueRanges.push(tr);
    }

    // Calculate ATR
    let atr = 0;
    if (trueRanges.length >= atrPeriod) {
      let sum = trueRanges.slice(0, atrPeriod).reduce((a, b) => a + b, 0);
      atr = sum / atrPeriod;

      for (let i = atrPeriod; i < trueRanges.length; i++) {
        atr = (atr * (atrPeriod - 1) + trueRanges[i]) / atrPeriod;
      }
    }

    // Convert to percentage
    const currentPrice = candles[candles.length - 1].close;
    return currentPrice > 0 ? (atr / currentPrice * 100) : 0;
  }

  /**
   * Analyze trend direction
   */
  analyzeTrend(candles, indicators) {
    let trend = 0;

    // Method 1: Simple moving averages
    const ma5 = this.calculateSMA(candles.map(c => c.close), 5);
    const ma20 = this.calculateSMA(candles.map(c => c.close), 20);

    if (ma5[ma5.length - 1] > ma20[ma20.length - 1]) {
      trend += 0.3; // Bullish
    } else {
      trend -= 0.3; // Bearish
    }

    // Method 2: ADX direction
    if (indicators && indicators.adx) {
      if (indicators.adx.signal === 'uptrend') {
        trend += 0.4;
      } else if (indicators.adx.signal === 'downtrend') {
        trend -= 0.4;
      }
    }

    // Method 3: Price position (recent vs past)
    const recent = candles.slice(-5);
    const older = candles.slice(-20, -5);
    const recentAvg = recent.reduce((s, c) => s + c.close, 0) / recent.length;
    const olderAvg = older.reduce((s, c) => s + c.close, 0) / older.length;

    if (recentAvg > olderAvg) {
      trend += 0.3; // Bullish
    } else {
      trend -= 0.3; // Bearish
    }

    return Math.max(-1, Math.min(trend, 1)); // Clamp to -1 to 1
  }

  /**
   * Analyze trend strength (0-100)
   */
  analyzeTrendStrength(indicators) {
    if (!indicators || !indicators.adx) {
      return 50;
    }

    // ADX provides direct trend strength
    return Math.min(indicators.adx.ADX || 0, 100);
  }

  /**
   * Detect current market regime
   */
  detectRegime(volatility, trend, strength, indicators) {
    let regime = 'unknown';

    // High volatility = volatile regime
    if (volatility > 3.0) {
      regime = 'volatile';
    }
    // Weak trend strength with moderate volatility = ranging
    else if (strength < 20 && volatility < 1.5) {
      regime = 'ranging';
    }
    // Strong trend = trending
    else if (strength > 30) {
      regime = trend > 0 ? 'trending_up' : 'trending_down';
    }
    // Moderate conditions, changing direction frequently = choppy
    else if (strength > 20 && strength < 30 && volatility > 1.5) {
      regime = 'choppy';
    }
    // Default to current regime if ambiguous
    else {
      regime = this.marketState.regime === 'unknown' ? 'ranging' : this.marketState.regime;
    }

    return regime;
  }

  /**
   * Calculate confidence in regime identification
   */
  calculateConfidence(volatility, trend, strength) {
    // Higher confidence with:
    // - Moderate volatility (not extreme)
    // - Clear trend (near -1 or +1)
    // - Strong trend strength indicator

    let confidence = 0.5;

    // Volatility confidence
    if (volatility > 0.5 && volatility < 4.0) {
      confidence += 0.15;
    }

    // Trend clarity
    if (Math.abs(trend) > 0.6) {
      confidence += 0.2;
    } else if (Math.abs(trend) > 0.3) {
      confidence += 0.1;
    }

    // Strength clarity
    if (strength > 35 || strength < 15) {
      confidence += 0.15;
    }

    return Math.min(confidence, 1);
  }

  /**
   * Adapt parameters to current regime
   */
  adaptToRegime(regime) {
    if (!this.regimeParams[regime]) {
      console.warn(`[🔄 Analyzer] Unknown regime: ${regime}`);
      return;
    }

    const params = this.regimeParams[regime];
    const oldParams = { ...this.adaptiveParams };

    // Smoothly adapt parameters using adaptation rate
    for (const key in params) {
      const newValue = params[key];
      const oldValue = this.adaptiveParams[key];

      if (typeof oldValue === 'number') {
        this.adaptiveParams[key] = oldValue + 
          (newValue - oldValue) * this.config.adaptationRate;
      } else {
        this.adaptiveParams[key] = newValue;
      }
    }

    if (this.config.debug) {
      console.log(`[🔄 Analyzer] Adapted to ${regime}:`, this.adaptiveParams);
    }
  }

  /**
   * Get recommended parameters for current market
   */
  getAdaptiveParameters() {
    return { ...this.adaptiveParams };
  }

  /**
   * Get risk recommendation based on volatility
   */
  getRiskRecommendation(accountBalance = 1000) {
    const volatility = this.marketState.volatility;
    const baseRisk = this.adaptiveParams.maxRiskPercent || 1.0;

    // Reduce risk in high volatility
    let adjustedRisk = baseRisk;
    if (volatility > 4.0) {
      adjustedRisk = baseRisk * 0.3;
    } else if (volatility > 3.0) {
      adjustedRisk = baseRisk * 0.5;
    } else if (volatility > 2.0) {
      adjustedRisk = baseRisk * 0.7;
    }

    return {
      riskPercent: adjustedRisk,
      riskAmount: (accountBalance * adjustedRisk) / 100,
      volatilityAdjustment: volatility > 2.0 ? 'reduced' : 'normal',
      recommendation: volatility > 3.0 ? 'Conservative - High volatility' : 'Normal'
    };
  }

  /**
   * Get timeframe recommendation
   */
  getTimeframeRecommendation() {
    const regime = this.marketState.regime;
    const baseTimeframe = this.adaptiveParams.timeframeSeconds || 15;

    // Adjust based on volatility
    const volatility = this.marketState.volatility;
    if (volatility > 3.0) {
      return Math.max(5, baseTimeframe - 5); // Shorter in volatile
    } else if (volatility < 1.0) {
      return Math.min(30, baseTimeframe + 5); // Longer in stable
    }

    return baseTimeframe;
  }

  /**
   * Record regime performance
   */
  recordPerformance(won, profit) {
    const regime = this.marketState.regime;
    const perf = this.regimePerformance.get(regime);

    if (!perf) return;

    perf.trades++;
    if (won) {
      perf.wins++;
      perf.totalProfit += profit;
    } else {
      perf.losses++;
      perf.totalProfit -= profit;
    }

    // Update efficiency
    if (perf.trades > 0) {
      perf.efficiency = perf.wins / perf.trades;
    }
  }

  /**
   * Get regime performance summary
   */
  getRegimePerformance() {
    const summary = {};

    for (const [regime, perf] of this.regimePerformance.entries()) {
      if (perf.trades > 0) {
        summary[regime] = {
          trades: perf.trades,
          wins: perf.wins,
          losses: perf.losses,
          winRate: ((perf.wins / perf.trades) * 100).toFixed(1),
          totalProfit: perf.totalProfit.toFixed(4),
          avgProfit: (perf.totalProfit / perf.trades).toFixed(4)
        };
      }
    }

    return summary;
  }

  /**
   * Calculate SMA helper
   */
  calculateSMA(values, period) {
    const result = [];
    for (let i = period - 1; i < values.length; i++) {
      const slice = values.slice(i - period + 1, i + 1);
      const avg = slice.reduce((a, b) => a + b, 0) / slice.length;
      result.push(avg);
    }
    return result;
  }

  /**
   * Get market state summary
   */
  getMarketState() {
    return {
      ...this.marketState,
      volatilityLevel: this.marketState.volatility > 3.0 ? 'High' : 
                       this.marketState.volatility > 1.5 ? 'Medium' : 'Low',
      regimePerformance: this.getRegimePerformance(),
      recommendedParams: this.getAdaptiveParameters()
    };
  }
}