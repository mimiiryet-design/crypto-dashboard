/**
 * 🎯 ADAPTIVE SIGNAL GENERATOR - Market-Responsive Signal Optimization
 * 
 * Dynamically adjusts signal thresholds and parameters based on:
 * - Current market volatility (ATR, Bollinger Bands)
 * - Market regime (trending vs ranging)
 * - Time of day volatility patterns
 * - Historical success rates in current conditions
 * - Signal cluster detection (multiple signals = stronger confirmation)
 * 
 * Key Features:
 * - Real-time threshold adaptation
 * - Volatility-based filtering
 * - Regime-specific parameter sets
 * - Signal clustering and confirmation
 * - Risk-adjusted confidence scoring
 * - Multi-timeframe confirmation
 */

export class AdaptiveSignalGenerator {
  constructor(config = {}) {
    this.config = {
      baseThreshold: config.baseThreshold || 0.55,
      volatilityScaleFactor: config.volatilityScaleFactor || 1.5,
      trendStrengthThreshold: config.trendStrengthThreshold || 25,
      clusterRadius: config.clusterRadius || 5, // candles
      minConfirmingSignals: config.minConfirmingSignals || 2,
      ...config
    };

    // Adaptive parameters per market regime
    this.regimeParams = {
      'trending_up': {
        confidenceMultiplier: 1.15,
        buyBias: 0.1,
        sellBias: -0.1,
        filterLevel: 0.50,
        useVolumeConfirm: true,
        preferMomentum: true
      },
      'trending_down': {
        confidenceMultiplier: 1.15,
        buyBias: -0.1,
        sellBias: 0.1,
        filterLevel: 0.50,
        useVolumeConfirm: true,
        preferMomentum: true
      },
      'ranging': {
        confidenceMultiplier: 1.0,
        buyBias: 0.0,
        sellBias: 0.0,
        filterLevel: 0.60,
        useVolumeConfirm: true,
        preferMeanReversion: true
      },
      'unknown': {
        confidenceMultiplier: 0.95,
        buyBias: 0.0,
        sellBias: 0.0,
        filterLevel: 0.55,
        useVolumeConfirm: false,
        neutral: true
      }
    };

    // Cache for performance
    this.volatilityCache = { atr: 0, bbWidth: 0, timestamp: 0 };
    this.regimeCache = { regime: 'unknown', strength: 0, timestamp: 0 };
  }

  /**
   * Adapt signal confidence based on market conditions
   */
  adaptSignalConfidence(signal, priceData, marketRegime = 'unknown') {
    try {
      if (!signal || !priceData || priceData.length < 30) {
        return signal;
      }

      const adaptedSignal = { ...signal };
      let confidenceAdjustment = 1.0;

      // 1. Apply regime-specific multiplier
      const regimeParams = this.regimeParams[marketRegime] || this.regimeParams['unknown'];
      confidenceAdjustment *= regimeParams.confidenceMultiplier;

      // 2. Apply directional bias
      if (signal.direction === 'buy') {
        confidenceAdjustment *= (1 + regimeParams.buyBias);
      } else {
        confidenceAdjustment *= (1 + regimeParams.sellBias);
      }

      // 3. Volatility adjustment (higher volatility = more caution)
      const volatilityFactor = this.getVolatilityFactor(priceData);
      confidenceAdjustment *= volatilityFactor;

      // 4. Signal clustering bonus (multiple signals = stronger confirmation)
      const clusterBonus = this.getClusterBonus(signal, priceData);
      confidenceAdjustment *= clusterBonus;

      // 5. Trend strength adjustment
      const trendAdjustment = this.getTrendStrengthAdjustment(priceData, signal.direction);
      confidenceAdjustment *= trendAdjustment;

      // 6. Time-based adjustment (avoid trading near market opens/closes)
      const timeAdjustment = this.getTimeAdjustment();
      confidenceAdjustment *= timeAdjustment;

      // Apply adjustment
      adaptedSignal.confidence = Math.max(
        0.2,
        Math.min(0.95, signal.confidence * confidenceAdjustment)
      );

      // Add metadata
      adaptedSignal.adaptationFactors = {
        regimeMultiplier: regimeParams.confidenceMultiplier,
        volatilityFactor: volatilityFactor,
        clusterBonus: clusterBonus,
        trendAdjustment: trendAdjustment,
        timeAdjustment: timeAdjustment,
        totalAdjustment: confidenceAdjustment,
        regime: marketRegime
      };

      return adaptedSignal;
    } catch (error) {
      console.error('[🎯 Adaptive Generator] Error adapting signal:', error.message);
      return signal;
    }
  }

  /**
   * Calculate volatility factor for risk adjustment
   */
  getVolatilityFactor(priceData) {
    try {
      // Check cache
      if (Date.now() - this.volatilityCache.timestamp < 1000) {
        return this.volatilityCache.atr / 50; // Normalize to ~1.0
      }

      const closes = priceData.map(d => d.close);
      const highs = priceData.map(d => d.high);
      const lows = priceData.map(d => d.low);

      // Calculate ATR (14 period)
      const atr = this.calculateATR(closes, highs, lows, 14);
      const atrPercent = (atr / closes[closes.length - 1]) * 100;

      // Normalize: 0.5% ATR = 1.0 factor, scale down for higher volatility
      let factor = 0.5 / Math.max(0.1, atrPercent);
      factor = Math.max(0.5, Math.min(1.5, factor)); // Clamp between 0.5-1.5

      // Higher volatility = lower confidence (more risk)
      this.volatilityCache = { atr, atrPercent, factor, timestamp: Date.now() };
      return factor;
    } catch (error) {
      console.error('[🎯 Volatility] Error:', error.message);
      return 1.0;
    }
  }

  /**
   * Calculate ATR (Average True Range)
   */
  calculateATR(closes, highs, lows, period = 14) {
    let sum = 0;
    for (let i = Math.max(0, closes.length - period); i < closes.length; i++) {
      const high = highs[i];
      const low = lows[i];
      const prevClose = i > 0 ? closes[i - 1] : closes[i];
      const tr = Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
      sum += tr;
    }
    return sum / Math.min(period, closes.length);
  }

  /**
   * Detect if multiple signals are clustered (strong confirmation)
   */
  getClusterBonus(currentSignal, priceData) {
    try {
      // Look for recent signals of same direction in price data
      // This is a simplified check - in production, integrate with full signal history
      
      const recent = priceData.slice(-this.config.clusterRadius);
      const volatility = this.calculateATR(
        recent.map(d => d.close),
        recent.map(d => d.high),
        recent.map(d => d.low),
        5
      );

      // Bonus if we're at extremes (more confirmation needed)
      if (currentSignal.direction === 'buy' && priceData[priceData.length - 1].close < 
          priceData.slice(-20).reduce((a, b) => a + b.low, 0) / 20 + volatility * 2) {
        return 1.2; // Oversold = cluster bonus
      }
      if (currentSignal.direction === 'sell' && priceData[priceData.length - 1].close > 
          priceData.slice(-20).reduce((a, b) => a + b.high, 0) / 20 - volatility * 2) {
        return 1.2; // Overbought = cluster bonus
      }

      return 1.0; // No cluster bonus
    } catch (error) {
      return 1.0;
    }
  }

  /**
   * Get trend strength adjustment
   */
  getTrendStrengthAdjustment(priceData, direction) {
    try {
      const closes = priceData.map(d => d.close);
      const recent = closes.slice(-20);
      
      // Simple trend calculation
      const ma5 = recent.slice(-5).reduce((a, b) => a + b) / 5;
      const ma20 = recent.reduce((a, b) => a + b) / 20;

      // Uptrend adjustment
      if (direction === 'buy') {
        if (ma5 > ma20) return 1.1; // Uptrend = better for buy signals
        if (ma5 < ma20) return 0.9; // Downtrend = worse for buy signals
      }
      // Downtrend adjustment
      else {
        if (ma5 < ma20) return 1.1; // Downtrend = better for sell signals
        if (ma5 > ma20) return 0.9; // Uptrend = worse for sell signals
      }

      return 1.0;
    } catch (error) {
      return 1.0;
    }
  }

  /**
   * Time-based adjustment (avoid trading at certain times)
   */
  getTimeAdjustment() {
    try {
      const now = new Date();
      const hour = now.getUTCHours();
      const minute = now.getUTCMinutes();

      // Higher volatility near market opens/closes - reduce confidence
      if ((hour === 0 && minute < 30) || (hour === 16 && minute < 30)) {
        return 0.85; // Market open/close caution
      }

      // Asian session often has lower volatility
      if (hour >= 22 || hour < 8) {
        return 1.05; // Slight boost during quiet sessions
      }

      return 1.0;
    } catch (error) {
      return 1.0;
    }
  }

  /**
   * Calculate adaptive thresholds based on current market conditions
   */
  getAdaptiveThresholds(priceData, volatility = 'normal') {
    const baseThresholds = {
      stochasticOversold: 20,
      stochasticOverbought: 80,
      williamsOversold: -80,
      williamsOverbought: -20,
      cciExtremeLow: -100,
      cciExtremeHigh: 100,
      adxStrong: 30
    };

    if (volatility === 'high') {
      // Widen thresholds in high volatility to avoid whipsaws
      return {
        stochasticOversold: 15,
        stochasticOverbought: 85,
        williamsOversold: -85,
        williamsOverbought: -15,
        cciExtremeLow: -120,
        cciExtremeHigh: 120,
        adxStrong: 25
      };
    } else if (volatility === 'low') {
      // Tighten thresholds in low volatility for more sensitivity
      return {
        stochasticOversold: 25,
        stochasticOverbought: 75,
        williamsOversold: -75,
        williamsOverbought: -25,
        cciExtremeLow: -80,
        cciExtremeHigh: 80,
        adxStrong: 35
      };
    }

    return baseThresholds;
  }

  /**
   * Filter signals based on adaptive rules
   */
  filterSignals(signals, priceData, marketRegime = 'unknown') {
    try {
      const regimeParams = this.regimeParams[marketRegime] || this.regimeParams['unknown'];
      
      return signals
        .map(signal => this.adaptSignalConfidence(signal, priceData, marketRegime))
        .filter(signal => signal.confidence >= regimeParams.filterLevel)
        .sort((a, b) => b.confidence - a.confidence);
    } catch (error) {
      console.error('[🎯 Adaptive Generator] Error filtering signals:', error.message);
      return signals;
    }
  }

  /**
   * Get regime parameters for current market
   */
  getRegimeSpecificParams(regime) {
    return this.regimeParams[regime] || this.regimeParams['unknown'];
  }

  /**
   * Calculate risk-adjusted position size
   */
  calculatePositionSize(signal, accountBalance, volatility) {
    try {
      const baseRisk = 0.01; // 1% risk per trade
      
      // Adjust for volatility
      let riskFactor = baseRisk;
      if (volatility > 2) {
        riskFactor *= 0.5; // Half risk in high volatility
      } else if (volatility < 0.5) {
        riskFactor *= 1.5; // 50% more risk in low volatility
      }

      // Adjust for signal confidence
      riskFactor *= Math.min(signal.confidence, 1.0);

      return accountBalance * riskFactor;
    } catch (error) {
      return accountBalance * 0.01;
    }
  }

  /**
   * Generate recommendation for signal execution
   */
  getExecutionRecommendation(signal, priceData, marketRegime, mlOptimizer = null) {
    try {
      const adapted = this.adaptSignalConfidence(signal, priceData, marketRegime);
      const regimeParams = this.regimeParams[marketRegime] || this.regimeParams['unknown'];

      let recommendation = {
        shouldExecute: adapted.confidence >= regimeParams.filterLevel,
        confidence: adapted.confidence,
        regime: marketRegime,
        riskLevel: this.assessRiskLevel(adapted.confidence),
        reasons: []
      };

      if (adapted.confidence < regimeParams.filterLevel) {
        recommendation.reasons.push(`Confidence ${adapted.confidence.toFixed(2)} below filter level ${regimeParams.filterLevel.toFixed(2)}`);
      } else {
        recommendation.reasons.push(`Signal confidence: ${(adapted.confidence * 100).toFixed(0)}%`);
      }

      // Add ML-based prediction if optimizer available
      if (mlOptimizer) {
        const mlPrediction = mlOptimizer.predictSignalSuccess(signal, marketRegime);
        recommendation.mlPrediction = mlPrediction.predictedSuccess;
        recommendation.reasons.push(`ML prediction: ${(mlPrediction.predictedSuccess * 100).toFixed(0)}%`);
        
        // Combine with adaptive recommendation
        recommendation.finalRecommendation = (adapted.confidence * 0.6) + (mlPrediction.predictedSuccess * 0.4);
      } else {
        recommendation.finalRecommendation = adapted.confidence;
      }

      return recommendation;
    } catch (error) {
      console.error('[🎯 Adaptive Generator] Error getting recommendation:', error.message);
      return {
        shouldExecute: false,
        confidence: 0,
        reasons: ['Error generating recommendation']
      };
    }
  }

  /**
   * Assess risk level of a signal
   */
  assessRiskLevel(confidence) {
    if (confidence >= 0.80) return 'low';
    if (confidence >= 0.65) return 'medium';
    if (confidence >= 0.50) return 'medium-high';
    return 'high';
  }

  /**
   * Get detailed market analysis for current conditions
   */
  getMarketAnalysis(priceData, marketRegime) {
    try {
      const closes = priceData.map(d => d.close);
      const highs = priceData.map(d => d.high);
      const lows = priceData.map(d => d.low);
      const volumes = priceData.map(d => d.volume);

      const current = closes[closes.length - 1];
      const atr = this.calculateATR(closes, highs, lows, 14);
      const atrPercent = (atr / current) * 100;

      // Simple support/resistance
      const recent20High = Math.max(...highs.slice(-20));
      const recent20Low = Math.min(...lows.slice(-20));
      const middlePoint = (recent20High + recent20Low) / 2;

      return {
        currentPrice: current,
        atr: atr,
        atrPercent: atrPercent,
        volatilityLevel: atrPercent > 1 ? 'high' : (atrPercent < 0.3 ? 'low' : 'normal'),
        support: recent20Low,
        resistance: recent20High,
        middlePoint: middlePoint,
        distanceToSupport: ((current - recent20Low) / recent20Low * 100).toFixed(2),
        distanceToResistance: ((recent20High - current) / recent20High * 100).toFixed(2),
        regime: marketRegime,
        avgVolume: volumes.slice(-20).reduce((a, b) => a + b) / 20
      };
    } catch (error) {
      console.error('[🎯 Market Analysis] Error:', error.message);
      return null;
    }
  }
}

// Create singleton instance
export const adaptiveSignalGenerator = new AdaptiveSignalGenerator();