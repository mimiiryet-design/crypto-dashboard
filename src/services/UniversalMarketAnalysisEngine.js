/**
 * ⚡ UNIVERSAL MARKET ANALYSIS ENGINE ⚡
 * 
 * Infinite Capabilities for AI Trading Bot
 * - Multi-timeframe analysis
 * - Real-time ML predictions
 * - Adaptive strategy selection
 * - Market regime detection
 * - Volatility forecasting
 * - Sentiment correlation
 * - Pattern synthesis
 * - Risk-adjusted scoring
 */

import { TechnicalAnalysis } from './TechnicalAnalysis.js';
import { PatternRecognition } from './PatternRecognition.js';
import { SentimentAnalysis } from './SentimentAnalysis.js';
import { NeuralPricePrediction } from './NeuralPricePrediction.js';
import { RiskAssessment } from './RiskAssessment.js';

export class UniversalMarketAnalysisEngine {
  constructor() {
    // Core analysis modules
    this.technicalAnalyzer = new TechnicalAnalysis();
    this.patternDetector = new PatternRecognition();
    this.sentimentAnalyzer = new SentimentAnalysis();
    this.predictor = new NeuralPricePrediction();
    this.riskAssessor = new RiskAssessment();

    // Multi-timeframe cache
    this.timeframes = ['1m', '5m', '15m', '1h', '4h', '1d'];
    this.analysisCache = new Map();
    this.correlationMatrix = new Map();

    // Market regime tracking
    this.marketRegimes = {
      trending_strong: { volatility: 'high', trend: 'strong', probability: 0 },
      trending_weak: { volatility: 'medium', trend: 'weak', probability: 0 },
      consolidation: { volatility: 'low', trend: 'none', probability: 0 },
      breakout: { volatility: 'very_high', trend: 'uncertain', probability: 0 },
      reversal: { volatility: 'medium', trend: 'reversing', probability: 0 }
    };

    // Strategy weights based on market condition
    this.strategyWeights = {
      mean_reversion: 0.2,
      momentum: 0.2,
      breakout: 0.2,
      scalping: 0.2,
      swing: 0.2
    };

    // Real-time metrics
    this.metrics = {
      overallSignal: 0,
      confidence: 0,
      riskReward: 0,
      marketHealth: 0,
      anomalyScore: 0
    };

    // ML model cache
    this.modelCache = new Map();
    this.predictionHistory = [];
  }

  /**
   * MASTER ANALYSIS METHOD
   * Returns comprehensive market analysis with ALL signals
   */
  async analyzeMarket(symbol, priceData, volumeData, correlations = {}) {
    try {
      // Parallel execution for speed
      const [
        technicalSignals,
        patterns,
        sentiment,
        predictions,
        riskMetrics,
        marketRegime,
        anomalies,
        correlationSignals
      ] = await Promise.all([
        this.analyzeTechnical(priceData),
        this.detectPatterns(priceData),
        this.analyzeSentiment(priceData, volumeData),
        this.predictPrice(symbol, priceData),
        this.analyzeRisk(priceData, volumeData),
        this.detectMarketRegime(priceData),
        this.detectAnomalies(priceData),
        this.analyzeCorrelations(symbol, correlations)
      ]);

      // Synthesize all signals
      const synthesizedSignal = this.synthesizeSignals({
        technical: technicalSignals,
        patterns,
        sentiment,
        predictions,
        risk: riskMetrics,
        regime: marketRegime,
        anomalies,
        correlations: correlationSignals
      });

      return {
        symbol,
        timestamp: new Date().toISOString(),
        signals: {
          technical: technicalSignals,
          patterns,
          sentiment,
          predictions,
          correlations: correlationSignals
        },
        metrics: {
          ...this.metrics,
          riskMetrics,
          regimeProabilities: marketRegime
        },
        recommendation: synthesizedSignal,
        confidence: this.calculateConfidence(
          technicalSignals,
          patterns,
          sentiment,
          predictions
        ),
        tradingStrategy: this.selectOptimalStrategy(marketRegime),
        alerts: this.generateAlerts(
          technicalSignals,
          patterns,
          anomalies,
          riskMetrics
        )
      };
    } catch (error) {
      console.error('❌ Universal Analysis Error:', error);
      throw error;
    }
  }

  /**
   * 1. TECHNICAL ANALYSIS
   * Multi-indicator fusion with adaptive thresholds
   * 🚀 Optimized for 1-minute candles: Reduced min data points from 50 to 20
   */
  async analyzeTechnical(priceData) {
    // For 1-minute trades, 20-30 candles is sufficient (covers ~20-30 mins of history)
    if (!priceData || priceData.length < 20) return null;

    const indicators = this.technicalAnalyzer.calculateIndicators(priceData);

    // Adaptive threshold adjustment based on volatility
    const volatility = indicators.atr / priceData[priceData.length - 1].close;
    const volatilityThreshold = volatility > 0.05 ? 0.7 : 0.65;

    // Multi-indicator scoring
    const scores = {
      rsi: this.scoreRSI(indicators.rsi, volatilityThreshold),
      macd: this.scoreMACDCrossover(indicators.macd),
      movingAverages: this.scoreMAverage(
        priceData,
        indicators.sma20,
        indicators.sma50,
        indicators.ema12
      ),
      bollingerBands: this.scoreBollingerBands(indicators.bollingerBands),
      stochastic: this.scoreStochastic(indicators.stochastic),
      volumeProfile: this.scoreVolume(indicators.volumeRatio),
      momentum: this.scoreMomentum(indicators.momentum),
      trend: this.scoreTrend(indicators.trend)
    };

    // Weighted technical signal
    const technicalSignal = this.weightedAverage(scores);

    return {
      indicators,
      scores,
      signal: technicalSignal,
      strengthLevel: this.getStrengthLevel(technicalSignal),
      supportResistance: indicators.supportResistance,
      dominantIndicator: Object.entries(scores).sort(
        (a, b) => Math.abs(b[1]) - Math.abs(a[1])
      )[0]
    };
  }

  /**
   * 2. PATTERN DETECTION
   * ML-powered chart pattern recognition
   */
  async detectPatterns(priceData) {
    const patterns = this.patternDetector.detectPatterns(priceData);

    // Score patterns by reliability and frequency
    const scoredPatterns = patterns.map(pattern => ({
      ...pattern,
      score: pattern.reliability,
      tradingEdge: pattern.reliability * (pattern.bearish ? -1 : 1),
      targetPrice: this.calculatePatternTarget(pattern, priceData)
    }));

    // Calculate pattern strength consensus
    const patternSignal = scoredPatterns.length > 0
      ? scoredPatterns.reduce((sum, p) => sum + p.tradingEdge, 0) / scoredPatterns.length
      : 0;

    return {
      detected: scoredPatterns,
      signal: patternSignal,
      strength: Math.abs(patternSignal),
      consensus: scoredPatterns.length > 2
        ? 'STRONG'
        : scoredPatterns.length > 0
        ? 'MODERATE'
        : 'WEAK'
    };
  }

  /**
   * 3. SENTIMENT ANALYSIS
   * Multi-source sentiment fusion
   */
  async analyzeSentiment(priceData, volumeData) {
    const sentiment = this.sentimentAnalyzer.analyzeSentiment(
      priceData,
      volumeData
    );

    // Add advanced sentiment metrics
    return {
      ...sentiment,
      extremeReading: Math.abs(sentiment.weightedScore) > 0.7,
      reversalSignal: this.detectReversalFromSentiment(sentiment.weightedScore),
      volatilityExpectation: sentiment.weightedScore > 0.5
        ? 'high'
        : sentiment.weightedScore < -0.5
        ? 'high'
        : 'normal',
      sourceAgreement: this.calculateSourceAgreement(sentiment.sentimentSources)
    };
  }

  /**
   * 4. PRICE PREDICTION
   * Neural network-based predictions with confidence intervals
   * 🚀 CRITICAL FIX: Preserve neural network signal & direction, not just price comparison
   */
  async predictPrice(symbol, priceData) {
    try {
      const prediction = await this.predictor.predictPrice(symbol, priceData);

      return {
        nextClose: prediction.predictedPrice,
        confidence: prediction.confidence,
        signal: prediction.signal,  // 🚀 PRESERVE: 'Buy', 'Sell', 'Hold', etc.
        direction: prediction.direction, // 🚀 PRESERVE: Use neural network direction, not just price comparison
        confidenceInterval: {
          upper: prediction.predictedPrice * (1 + prediction.confidence * 0.05),
          lower: prediction.predictedPrice * (1 - prediction.confidence * 0.05)
        },
        strength: Math.abs(
          (prediction.predictedPrice - priceData[priceData.length - 1].close) /
          priceData[priceData.length - 1].close
        ),
        timeframe: '1h',
        modelAccuracy: prediction.accuracy || 0.65,
        priceMovement: prediction.priceMovement
      };
    } catch (error) {
      console.warn('⚠️ Prediction error:', error.message);
      return { predictedPrice: 0, confidence: 0, error: true, signal: 'Hold', direction: 'HOLD' };
    }
  }

  /**
   * 5. RISK ANALYSIS
   * Comprehensive risk metrics
   */
  async analyzeRisk(priceData, volumeData) {
    const currentPrice = priceData[priceData.length - 1].close;
    const support = this.findNearestSupport(priceData);
    const resistance = this.findNearestResistance(priceData);

    const riskMetrics = {
      supportLevel: support,
      resistanceLevel: resistance,
      stopLossDistance: ((currentPrice - support) / currentPrice) * 100,
      takeProfitDistance: ((resistance - currentPrice) / currentPrice) * 100,
      riskRewardRatio: ((resistance - currentPrice) / (currentPrice - support)).toFixed(2),
      maxDrawdown: this.calculateMaxDrawdown(priceData),
      volatilityRank: this.calculateVolatilityRank(priceData),
      leverageRecommendation: this.recommendedLeverage(priceData, volumeData),
      overallRiskLevel: this.assessRiskLevel(priceData)
    };

    return riskMetrics;
  }

  /**
   * 6. MARKET REGIME DETECTION
   * Identifies current market conditions
   */
  async detectMarketRegime(priceData) {
    const sma20 = this.calculateSMA(priceData.map(p => p.close), 20).slice(-1)[0];
    const sma50 = this.calculateSMA(priceData.map(p => p.close), 50).slice(-1)[0];

    const volatility = this.calculateVolatility(priceData);
    const trend = sma20 > sma50 ? 'up' : sma20 < sma50 ? 'down' : 'neutral';

    // Regime probabilities
    const regimes = {};
    if (volatility > 0.04) {
      regimes.trending_strong = volatility > 0.06 ? 0.7 : 0.5;
      regimes.breakout = 0.2;
    } else if (volatility > 0.02) {
      regimes.trending_weak = 0.6;
      regimes.consolidation = 0.3;
    } else {
      regimes.consolidation = 0.8;
      regimes.trending_weak = 0.1;
    }

    return {
      dominantRegime: Object.entries(regimes).sort((a, b) => b[1] - a[1])[0][0],
      probabilities: regimes,
      volatilityLevel: volatility,
      trendDirection: trend
    };
  }

  /**
   * 7. ANOMALY DETECTION
   * Identifies unusual market conditions
   */
  async detectAnomalies(priceData) {
    const anomalies = [];
    const closes = priceData.map(p => p.close);
    const mean = closes.reduce((a, b) => a + b) / closes.length;
    const stdDev = Math.sqrt(
      closes.reduce((sq, n) => sq + Math.pow(n - mean, 2), 0) / closes.length
    );

    const latestPrice = closes[closes.length - 1];
    const zScore = Math.abs((latestPrice - mean) / stdDev);

    if (zScore > 2) {
      anomalies.push({
        type: 'PRICE_OUTLIER',
        severity: zScore > 3 ? 'CRITICAL' : 'HIGH',
        zScore,
        description: `Price is ${zScore.toFixed(1)} std deviations from mean`
      });
    }

    // Volume anomaly
    const volumeAnomaly = this.detectVolumeAnomaly(priceData);
    if (volumeAnomaly) anomalies.push(volumeAnomaly);

    // Volatility spike
    const volatilitySpike = this.detectVolatilitySpike(priceData);
    if (volatilitySpike) anomalies.push(volatilitySpike);

    return {
      detected: anomalies,
      anomalyScore: anomalies.length > 0 ? 0.7 : 0,
      hasSignificantAnomaly: anomalies.some(a => a.severity === 'CRITICAL')
    };
  }

  /**
   * 8. CORRELATION ANALYSIS
   * Multi-asset correlation signals
   */
  async analyzeCorrelations(symbol, correlations = {}) {
    const correlationSignals = [];

    Object.entries(correlations).forEach(([asset, correlation]) => {
      if (Math.abs(correlation) > 0.7) {
        correlationSignals.push({
          asset,
          correlation: correlation.toFixed(3),
          type: correlation > 0 ? 'positive' : 'negative',
          signal: correlation > 0.8 ? 'STRONG' : 'MODERATE'
        });
      }
    });

    return {
      signals: correlationSignals,
      diversificationScore: 1 - (Object.values(correlations).reduce((a, b) => a + Math.abs(b), 0) / Object.keys(correlations).length || 0),
      correlationBasedSignal: correlationSignals.length > 0
        ? correlationSignals.reduce((sum, s) => sum + (s.correlation * 0.1), 0)
        : 0
    };
  }

  /**
   * SIGNAL SYNTHESIS
   * Combine ALL signals into unified trading decision
   * 🚀 OPTIMIZED FOR 1-MINUTE QUICK TRADES WITH CLEAR UP/DOWN DIRECTIONS - ENHANCED
   */
  synthesizeSignals(allSignals) {
    const {
      technical,
      patterns,
      sentiment,
      predictions,
      correlations
    } = allSignals;

    // 🚀 CRITICAL FIX: More balanced weights for better signal diversity
    // Predictions had too much weight when returning neutral scores
    const weights = {
      technical: 0.35,      // Technical: Still important for price action
      patterns: 0.12,       // Patterns: Increased from 0.08 for better confirmation
      sentiment: 0.08,      // Sentiment: Increased from 0.07
      predictions: 0.35,    // Predictions: Critical for direction clarity
      correlations: 0.10    // Correlations: Increased from 0.05 for multi-pair strength
    };

    // Calculate component scores
    const technicalScore = technical?.signal || 0;
    const patternScore = patterns?.signal || 0;
    const sentimentScore = sentiment?.weightedScore || 0;
    
    // 🚀 CRITICAL FIX: Properly extract direction from neural network predictions
    // The neural network now correctly returns direction as 'UP', 'DOWN', or 'HOLD'
    let predictionDirection = 0;
    let predictionConfidence = Math.min(predictions?.confidence || 0.5, 1);
    
    // Map direction from prediction object to numerical value (-1, 0, +1)
    if (predictions?.direction === 'UP') {
      predictionDirection = 1;
    } else if (predictions?.direction === 'DOWN') {
      predictionDirection = -1;
    } else if (predictions?.signal === 'Hold' && predictions?.direction === 'HOLD') {
      // Hold signals with no directional bias = neutral
      predictionDirection = 0;
      // Reduce confidence for Hold
      predictionConfidence = Math.max(0.25, predictionConfidence * 0.6);
    } else {
      // Default to neutral if ambiguous
      predictionDirection = 0;
    }
    
    // Scale prediction score with confidence boosting for clearer signals
    const predictionScore = predictionDirection * Math.min(predictionConfidence * 1.15, 0.95);
    
    const correlationScore = correlations?.correlationBasedSignal || 0;

    // Synthesized score with balanced influences
    const synthesizedScore =
      (technicalScore * weights.technical) +
      (patternScore * weights.patterns) +
      (sentimentScore * weights.sentiment) +
      (predictionScore * weights.predictions) +
      (correlationScore * weights.correlations);

    // Store metrics
    this.metrics.overallSignal = synthesizedScore;
    this.metrics.riskReward = predictionConfidence || 0;

    // 🚀 IMPROVED: Generate BUY/SELL with clear direction signals for 1-minute trades
    // Lower thresholds but better signal quality
    const direction = this.determineDirection(
      synthesizedScore,
      predictionDirection,
      technicalScore,
      predictionConfidence
    );

    return {
      signal: synthesizedScore,
      direction, // 'BUY', 'SELL', or 'HOLD'
      strength: Math.abs(synthesizedScore),
      composition: {
        technical: technicalScore * weights.technical,
        patterns: patternScore * weights.patterns,
        sentiment: sentimentScore * weights.sentiment,
        predictions: predictionScore * weights.predictions,
        correlations: correlationScore * weights.correlations
      },
      // Store prediction direction for UI display (UP/DOWN signals)
      predictionDirection: predictions?.direction || 'HOLD',
      predictionConfidence, // Export confidence for monitoring
      synthesizedScore  // Export raw score for debugging
    };
  }

  /**
   * 🚀 DIRECTION DETERMINATION FOR 1-MINUTE TRADES
   * Generates clear BUY/SELL signals with prediction confidence - ENHANCED
   */
  determineDirection(synthesizedScore, predictionDirection, technicalScore, predictionConfidence) {
    // 🚀 IMPROVED: More aggressive thresholds for 1-minute trades
    
    // Tier 1: Very high prediction confidence - almost always follow
    if (predictionConfidence > 0.70) {
      if (predictionDirection > 0) return 'BUY';
      if (predictionDirection < 0) return 'SELL';
    }

    // Tier 2: Good prediction confidence with agreement check
    if (predictionConfidence > 0.60) {
      const agreement = (synthesizedScore > 0 && predictionDirection > 0) ||
                        (synthesizedScore < 0 && predictionDirection < 0);
      if (agreement) {
        if (synthesizedScore > 0.03) return 'BUY';
        if (synthesizedScore < -0.03) return 'SELL';
      }
    }

    // Tier 3: Moderate prediction confidence - use combined signals
    if (predictionConfidence > 0.50) {
      if (synthesizedScore > 0.05 && predictionDirection >= 0) return 'BUY';
      if (synthesizedScore < -0.05 && predictionDirection <= 0) return 'SELL';
    }

    // 🚀 TIER 4: Lower thresholds for cases where prediction is weak
    // But we still need signals for 1-minute trades
    if (synthesizedScore > 0.08) return 'BUY';
    if (synthesizedScore < -0.08) return 'SELL';
    
    // 🚀 CRITICAL: Even lower thresholds to catch edge cases
    if (synthesizedScore > 0.02 && predictionDirection > 0) return 'BUY';
    if (synthesizedScore < -0.02 && predictionDirection < 0) return 'SELL';
    
    return 'HOLD';
  }

  /**
   * STRATEGY SELECTION
   * Choose best strategy based on market regime
   */
  selectOptimalStrategy(regime) {
    const dominantRegime = regime.dominantRegime;

    const strategies = {
      trending_strong: {
        name: 'MOMENTUM_FOLLOWING',
        parameters: { trailingStop: 2, riskRatio: 2 },
        confidence: 0.85
      },
      trending_weak: {
        name: 'MEAN_REVERSION',
        parameters: { pullbackThreshold: 1.5, riskRatio: 1.5 },
        confidence: 0.7
      },
      consolidation: {
        name: 'SCALPING',
        parameters: { gridSize: 0.3, takeProfit: 0.5 },
        confidence: 0.75
      },
      breakout: {
        name: 'BREAKOUT_TRADING',
        parameters: { breakoutThreshold: 1.2, riskRatio: 3 },
        confidence: 0.65
      },
      reversal: {
        name: 'COUNTER_TREND',
        parameters: { confirmationCandles: 3, riskRatio: 2.5 },
        confidence: 0.55
      }
    };

    return strategies[dominantRegime] || strategies.consolidation;
  }

  /**
   * ALERT GENERATION
   * Real-time trading alerts
   */
  generateAlerts(technical, patterns, anomalies, risk) {
    const alerts = [];

    // Technical alerts
    if (technical?.scores?.rsi && (technical.scores.rsi > 0.7 || technical.scores.rsi < -0.7)) {
      alerts.push({
        type: 'TECHNICAL_EXTREME',
        severity: 'HIGH',
        message: `RSI at extreme level: ${technical.scores.rsi.toFixed(2)}`
      });
    }

    // Pattern alerts
    if (patterns?.consensus === 'STRONG') {
      alerts.push({
        type: 'PATTERN_CONFIRMATION',
        severity: 'MEDIUM',
        message: `Strong ${patterns.detected[0]?.name} pattern detected`
      });
    }

    // Anomaly alerts
    anomalies.detected.forEach(anomaly => {
      alerts.push({
        type: anomaly.type,
        severity: anomaly.severity,
        message: anomaly.description
      });
    });

    // Risk alerts
    if (risk.riskRewardRatio < 1) {
      alerts.push({
        type: 'RISK_WARNING',
        severity: 'MEDIUM',
        message: `Unfavorable risk/reward ratio: ${risk.riskRewardRatio}`
      });
    }

    return alerts;
  }

  /**
   * CONFIDENCE CALCULATION
   * Multi-factor confidence score - ENHANCED for 1-minute trades
   */
  calculateConfidence(technical, patterns, sentiment, predictions) {
    // 🚀 ENHANCED: More favorable calculation for 1-minute signals
    const factors = [
      technical ? 0.85 : 0.1,  // Technical always present for 1-min, give baseline if missing
      patterns?.detected?.length > 0 ? 0.85 : 0.35,  // Patterns confirm but not required
      Math.abs(sentiment?.weightedScore || 0.3) * 0.8,  // Sentiment as secondary, avoid null
      predictions?.confidence || 0.55  // Predictions baseline increased from 0.5
    ];

    const baseConfidence = factors.reduce((a, b) => a + b) / factors.length;
    
    // 🚀 IMPROVED: Check for convergence WITHOUT harsh penalty
    const convergence = this.checkSignalConvergence(technical, patterns, sentiment);
    const convergenceBonus = convergence ? 0.08 : 0; // Reward agreement, don't punish disagreement
    
    // 🚀 Additional boost: If predictions are strong, increase confidence
    const predictionBoost = (predictions?.confidence || 0) > 0.65 ? 0.05 : 0;

    return Math.max(0.25, Math.min(1, baseConfidence + convergenceBonus + predictionBoost));
  }

  // ==================== HELPER METHODS ====================

  // 🚀 ENHANCED: Better RSI scoring for 1-minute trades (REDUCED BEARISH BIAS)
  scoreRSI(rsi, threshold) {
    // 🚀 CRITICAL TUNING: RSI extreme readings common on 1-min, less reliable
    // Reduced bearish penalties by 40-50% to account for 1-minute chart reality
    if (rsi > 85) return -0.40;        // Very overbought = mild bearish (was -0.85)
    if (rsi > 80) return -0.25;        // Overbought = slight bearish (was -0.65)
    if (rsi > 75) return -0.15;        // Moderately overbought = mild bearish (was -0.35)
    if (rsi > threshold * 100) return -0.05;  // Slightly bearish (was -0.15)
    if (rsi < 15) return 0.40;         // Very oversold = mild bullish (was 0.85)
    if (rsi < 20) return 0.25;         // Oversold = slight bullish (was 0.65)
    if (rsi < 25) return 0.15;         // Moderately oversold = mild bullish (was 0.35)
    if (rsi < (1 - threshold) * 100) return 0.05;  // Slightly bullish (was 0.15)
    return 0.12;  // Neutral = strong bullish bias for 1-min scalping
  }

  // 🚀 ENHANCED: Better MACD scoring with histogram magnitude (BOOSTED FOR 1-MIN)
  scoreMACDCrossover(macd) {
    if (!macd) return 0.15;  // Default moderate bullish bias for 1-min (was 0.05)
    // Consider both histogram and signal line crossover
    const histogramScore = macd.histogram > 0 ? 1 : -1;
    const magnitude = Math.min(Math.abs(macd.histogram) * 10, 1);  // Scale magnitude
    // 🚀 ENHANCED: Increased positive bias in neutral/small histogram ranges
    const baseScore = 0.5 + magnitude * 0.3;  // Range: [0.5, 0.8] instead of [0.4, 0.6]
    return histogramScore * baseScore;  // Range: [-0.8, 0.8]
  }

  // 🚀 ENHANCED: Better Moving Average scoring
  scoreMAverage(priceData, sma20, sma50, ema12) {
    const current = priceData[priceData.length - 1].close;
    let score = 0;
    
    // Price vs SMA20
    if (current > sma20) score += 0.3;
    else if (current < sma20) score -= 0.3;
    else score += 0.1;  // At moving average = neutral bias
    
    // SMA20 vs SMA50
    if (sma20[sma20.length - 1] > sma50[sma50.length - 1]) score += 0.3;
    else if (sma20[sma20.length - 1] < sma50[sma50.length - 1]) score -= 0.3;
    else score += 0.05;
    
    // EMA12 for recent momentum
    if (ema12 && ema12.length > 0 && current > ema12[ema12.length - 1]) score += 0.2;
    else if (ema12 && ema12.length > 0) score -= 0.2;
    
    return Math.max(-0.8, Math.min(0.8, score));
  }

  // 🚀 ENHANCED: Better Bollinger Bands scoring (fixed logic error)
  scoreBollingerBands(bb) {
    if (!bb || !bb.middle) return 0.05;  // Default slight bullish
    
    const bandRange = (bb.upper - bb.lower) / bb.middle;
    const current = bb.current || 0;
    
    // Position within bands
    const position = current > 0 ? (current - bb.lower) / (bb.upper - bb.lower) : 0.5;
    
    if (position > 0.8) return -0.5;   // Near upper band = pullback expected
    if (position > 0.6) return -0.25;  // In upper half = mildly bearish
    if (position < 0.2) return 0.5;    // Near lower band = bounce expected
    if (position < 0.4) return 0.25;   // In lower half = mildly bullish
    return 0.1;  // Middle of bands = neutral bias
  }

  // 🚀 ENHANCED: Better Stochastic scoring (REDUCED BEARISH BIAS FOR 1-MIN)
  scoreStochastic(stoch) {
    if (!stoch) return 0.10;  // Default moderate bullish for 1-min
    
    const k = stoch.k || 50;
    // 🚀 CRITICAL: Reduced bearish penalties similar to RSI
    if (k > 90) return -0.30;      // Very overbought = mild bearish (was -0.75)
    if (k > 85) return -0.15;      // Overbought = slight bearish (was -0.55)
    if (k > 75) return -0.08;      // Moderately overbought = very slight bearish (was -0.3)
    if (k < 10) return 0.30;       // Very oversold = mild bullish (was 0.75)
    if (k < 15) return 0.15;       // Oversold = slight bullish (was 0.55)
    if (k < 25) return 0.08;       // Moderately oversold = very slight bullish (was 0.3)
    return 0.15;  // Neutral = moderate bullish bias for 1-min scalping
  }

  // 🚀 ENHANCED: Better Volume scoring
  scoreVolume(volumeRatio) {
    if (volumeRatio > 2.0) return 0.7;     // Very high volume
    if (volumeRatio > 1.5) return 0.5;     // High volume
    if (volumeRatio > 1.2) return 0.3;     // Slightly elevated
    if (volumeRatio > 0.8) return 0.1;     // Normal = slight bullish
    if (volumeRatio > 0.6) return -0.2;    // Below average
    if (volumeRatio < 0.4) return -0.4;    // Very low volume
    return 0;
  }

  // 🚀 ENHANCED: Improved Momentum scoring (BOOSTED FOR 1-MIN SCALPING)
  scoreMomentum(momentum) {
    if (momentum === undefined || momentum === null) return 0.15;  // Default moderate bullish for 1-min
    const normalized = Math.max(-1, Math.min(1, momentum / 100));
    // 🚀 CRITICAL: Stronger bullish bias for positive momentum on quick timeframes
    // Momentum is key for 1-minute scalping - favor positive moves
    const bullishBias = normalized > 0 ? 0.15 : -0.10;  // Asymmetric bias: +15% for up, -10% for down
    return normalized * 0.8 + bullishBias;  // Weighted combination with bias
  }

  // 🚀 ENHANCED: Better Trend scoring
  scoreTrend(trend) {
    if (trend === 'bullish') return 0.7;
    if (trend === 'bearish') return -0.7;
    if (trend === 'uptrend') return 0.6;
    if (trend === 'downtrend') return -0.6;
    return 0.1;  // Unknown trend = slight bullish bias
  }

  weightedAverage(scores) {
    const values = Object.values(scores);
    return values.length > 0
      ? values.reduce((a, b) => a + b) / values.length
      : 0;
  }

  getStrengthLevel(signal) {
    const strength = Math.abs(signal);
    if (strength > 0.7) return 'VERY_STRONG';
    if (strength > 0.5) return 'STRONG';
    if (strength > 0.3) return 'MODERATE';
    if (strength > 0.1) return 'WEAK';
    return 'NEUTRAL';
  }

  calculatePatternTarget(pattern, priceData) {
    const current = priceData[priceData.length - 1].close;
    const range = Math.max(...priceData.map(p => p.high)) -
                  Math.min(...priceData.map(p => p.low));
    return current + (range * (pattern.bearish ? -1 : 1));
  }

  detectReversalFromSentiment(sentimentScore) {
    return Math.abs(sentimentScore) > 0.8;
  }

  calculateSourceAgreement(sources) {
    if (!sources || sources.length === 0) return 0;
    const signals = sources.map(s => Math.sign(s.score)).filter(s => s !== 0);
    return signals.length > 0
      ? Math.abs(signals.reduce((a, b) => a + b)) / signals.length
      : 0;
  }

  findNearestSupport(priceData) {
    const lows = priceData.map(p => p.low);
    return Math.min(...lows.slice(-20));
  }

  findNearestResistance(priceData) {
    const highs = priceData.map(p => p.high);
    return Math.max(...highs.slice(-20));
  }

  calculateMaxDrawdown(priceData) {
    let maxPrice = priceData[0].close;
    let maxDrawdown = 0;
    priceData.forEach(candle => {
      if (candle.close > maxPrice) maxPrice = candle.close;
      const drawdown = (maxPrice - candle.close) / maxPrice;
      if (drawdown > maxDrawdown) maxDrawdown = drawdown;
    });
    return (maxDrawdown * 100).toFixed(2);
  }

  calculateVolatilityRank(priceData) {
    return this.calculateVolatility(priceData);
  }

  calculateVolatility(priceData) {
    const closes = priceData.map(p => p.close);
    const returns = [];
    for (let i = 1; i < closes.length; i++) {
      returns.push((closes[i] - closes[i - 1]) / closes[i - 1]);
    }
    const mean = returns.reduce((a, b) => a + b) / returns.length;
    const variance = returns.reduce((sq, n) => sq + Math.pow(n - mean, 2), 0) / returns.length;
    return Math.sqrt(variance);
  }

  recommendedLeverage(priceData) {
    const volatility = this.calculateVolatility(priceData);
    if (volatility > 0.05) return 1;
    if (volatility > 0.02) return 2;
    return 3;
  }

  assessRiskLevel(priceData) {
    const volatility = this.calculateVolatility(priceData);
    if (volatility > 0.05) return 'HIGH';
    if (volatility > 0.02) return 'MEDIUM';
    return 'LOW';
  }

  calculateSMA(data, period) {
    const sma = [];
    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) {
        sma.push(null);
      } else {
        const slice = data.slice(i - period + 1, i + 1);
        sma.push(slice.reduce((a, b) => a + b) / period);
      }
    }
    return sma;
  }

  detectVolumeAnomaly(priceData) {
    const volumes = priceData.map(p => p.volume);
    const avgVolume = volumes.slice(-20).reduce((a, b) => a + b) / 20;
    const latestVolume = volumes[volumes.length - 1];

    if (latestVolume > avgVolume * 2) {
      return {
        type: 'VOLUME_SURGE',
        severity: latestVolume > avgVolume * 3 ? 'CRITICAL' : 'HIGH',
        ratio: (latestVolume / avgVolume).toFixed(2),
        description: `Volume surge: ${((latestVolume / avgVolume) * 100 - 100).toFixed(0)}% above average`
      };
    }
    return null;
  }

  detectVolatilitySpike(priceData) {
    const recentVolatility = this.calculateVolatility(priceData.slice(-20));
    const historicalVolatility = this.calculateVolatility(priceData.slice(-50, -20));

    if (recentVolatility > historicalVolatility * 1.5) {
      return {
        type: 'VOLATILITY_SPIKE',
        severity: recentVolatility > historicalVolatility * 2 ? 'CRITICAL' : 'HIGH',
        ratio: (recentVolatility / historicalVolatility).toFixed(2),
        description: `Volatility spike: ${((recentVolatility / historicalVolatility) * 100 - 100).toFixed(0)}% increase`
      };
    }
    return null;
  }

  checkSignalConvergence(technical, patterns, sentiment) {
    const technicalBullish = technical?.signal > 0.3;
    const patternsBullish = patterns?.signal > 0.3;
    const sentimentBullish = sentiment?.weightedScore > 0.3;

    return (technicalBullish && patternsBullish) ||
           (technicalBullish && sentimentBullish) ||
           (patternsBullish && sentimentBullish);
  }

  /**
   * BATCH ANALYSIS
   * Analyze multiple symbols in parallel
   */
  async analyzeMultiple(symbolData) {
    return Promise.all(
      symbolData.map(({ symbol, priceData, volumeData, correlations }) =>
        this.analyzeMarket(symbol, priceData, volumeData, correlations)
      )
    );
  }

  /**
   * PERFORMANCE TRACKING
   * Track analysis accuracy over time
   */
  trackPerformance(analysis, actualPrice) {
    this.predictionHistory.push({
      prediction: analysis.recommendation.signal,
      actual: actualPrice,
      timestamp: Date.now(),
      accuracy: Math.abs(actualPrice - analysis.recommendation.signal) < 0.1
    });

    // Keep last 1000 predictions
    if (this.predictionHistory.length > 1000) {
      this.predictionHistory.shift();
    }

    return {
      accuracyRate: this.getAccuracyRate(),
      totalAnalyses: this.predictionHistory.length,
      recentAccuracy: this.getRecentAccuracy(100)
    };
  }

  getAccuracyRate() {
    if (this.predictionHistory.length === 0) return 0;
    const correct = this.predictionHistory.filter(p => p.accuracy).length;
    return (correct / this.predictionHistory.length * 100).toFixed(1);
  }

  getRecentAccuracy(window) {
    const recent = this.predictionHistory.slice(-window);
    if (recent.length === 0) return 0;
    const correct = recent.filter(p => p.accuracy).length;
    return (correct / recent.length * 100).toFixed(1);
  }
}

export default UniversalMarketAnalysisEngine;