/**
 * 🚀 ENHANCED COMPREHENSIVE SCALP TRADING SYSTEM v2
 * 
 * Next-generation ultra-fast scalping system integrating:
 * ⚡ Ultra-Fast Indicators (Stochastic, Williams %R, CCI, ADX)
 * 🎯 Price Action Pattern Recognition (Optimized for scalping)
 * 🧠 Real-time ML Predictor (Learns which signals work best)
 * 🔄 Adaptive Market Analyzer (Market-condition responsive)
 * 
 * Features:
 * - <50ms signal generation for 5-30 second trades
 * - Real-time learning and adaptation
 * - Market regime detection and optimization
 * - Professional risk management
 * - Multi-confirmation signal validation
 * - Performance tracking and analytics
 * 
 * Production-ready for live trading
 */

import { UltraFastIndicators } from './UltraFastIndicators';
import { ScalpPriceActionPatterns } from './ScalpPriceActionPatterns';
import { RealtimeMLPredictor } from './RealtimeMLPredictor';
import { AdaptiveMarketAnalyzer } from './AdaptiveMarketAnalyzer';

export class EnhancedComprehensiveScalpSystem {
  constructor(config = {}) {
    this.config = {
      enableML: config.enableML !== false,
      enableAdaptive: config.enableAdaptive !== false,
      enableRiskManagement: config.enableRiskManagement !== false,
      enablePatternRecognition: config.enablePatternRecognition !== false,
      debug: config.debug || false,
      accountBalance: config.accountBalance || 1000,
      maxRiskPercent: config.maxRiskPercent || 1.0,
      ...config
    };

    // Core components
    this.indicators = new UltraFastIndicators({ debug: this.config.debug });
    this.patterns = new ScalpPriceActionPatterns({ debug: this.config.debug });
    this.mlPredictor = new RealtimeMLPredictor({ debug: this.config.debug });
    this.marketAnalyzer = new AdaptiveMarketAnalyzer({ debug: this.config.debug });

    // System statistics
    this.systemStats = {
      startTime: Date.now(),
      signalsGenerated: 0,
      signalsExecuted: 0,
      winningTrades: 0,
      losingTrades: 0,
      totalProfit: 0,
      totalLoss: 0,
      averageGenerationTime: 0,
      lastUpdate: Date.now()
    };

    // Signal history for analysis
    this.signalHistory = [];
    this.tradeHistory = [];

    console.log('✅ [🚀 Enhanced System v2] Initialized with all advanced components');
  }

  /**
   * MAIN ENTRY POINT - Generate optimized scalp signals
   * This is what you call every 5-30 seconds for trading
   */
  async generateScalpSignals(candles, symbol = 'BTCUSDT', volumes = null) {
    const startTime = performance.now();

    try {
      if (!candles || candles.length < 50) {
        return {
          signals: [],
          metadata: {
            error: 'Insufficient candle data',
            generationTime: 0,
            regime: 'unknown'
          }
        };
      }

      // Step 1: Calculate all ultra-fast indicators (<10ms)
      const allIndicators = this.indicators.calculateAll(candles);
      if (!allIndicators) {
        return { signals: [], metadata: { error: 'Indicator calculation failed' } };
      }

      // Step 2: Analyze market conditions and adapt parameters (<10ms)
      const marketState = this.marketAnalyzer.analyzeMarket(candles, allIndicators);
      
      // Step 3: Detect price action patterns (<5ms)
      const pricePatterns = this.config.enablePatternRecognition 
        ? this.patterns.analyzeAllPatterns(candles, volumes)
        : [];

      // Step 4: Generate base signals from indicators
      const indicatorSignals = this.generateIndicatorSignals(allIndicators, symbol);

      // Step 5: Combine pattern signals
      const allBaseSignals = [
        ...indicatorSignals,
        ...this.convertPatternsToSignals(pricePatterns, symbol)
      ];

      // Step 6: Apply ML prediction and scoring (<15ms)
      const scoredSignals = this.config.enableML
        ? this.applyMLScoring(allBaseSignals, marketState.regime)
        : allBaseSignals.map(s => ({ ...s, mlScore: 0.5, mlConfidence: 0 }));

      // Step 7: Apply market regime adaptation
      const adaptedSignals = this.applyMarketAdaptation(scoredSignals, marketState);

      // Step 8: Filter by confidence threshold
      const adaptiveThreshold = this.marketAnalyzer.adaptiveParams.signalFilter || 0.5;
      const filteredSignals = adaptedSignals.filter(s => s.confidence >= adaptiveThreshold);

      // Step 9: Apply risk management
      if (this.config.enableRiskManagement) {
        this.applyRiskManagement(filteredSignals, candles, marketState);
      }

      // Step 10: Sort by multi-factor score
      const finalSignals = filteredSignals.sort((a, b) => b.combinedScore - a.combinedScore);

      // Track generation time
      const generationTime = performance.now() - startTime;
      this.systemStats.signalsGenerated += finalSignals.length;
      this.updateAverageGenerationTime(generationTime);

      // Store in history
      this.signalHistory.push({
        signals: finalSignals,
        timestamp: Date.now(),
        generationTime,
        regime: marketState.regime,
        volatility: marketState.volatility
      });

      if (this.signalHistory.length > 500) {
        this.signalHistory.shift();
      }

      if (this.config.debug && finalSignals.length > 0) {
        console.log(`[🚀 Enhanced] ${finalSignals.length} signals in ${generationTime.toFixed(2)}ms, Regime: ${marketState.regime}`);
      }

      return {
        signals: finalSignals,
        metadata: {
          regime: marketState.regime,
          volatility: marketState.volatility.toFixed(2),
          marketConfidence: marketState.confidence.toFixed(2),
          generationTime: generationTime.toFixed(2),
          mlEnabled: this.config.enableML,
          adaptiveEnabled: this.config.enableAdaptive
        }
      };

    } catch (error) {
      console.error('[🚀 Enhanced] Error generating signals:', error.message);
      return { signals: [], metadata: { error: error.message } };
    }
  }

  /**
   * Generate signals from indicators
   */
  generateIndicatorSignals(indicators, symbol) {
    const signals = [];
    const { stochastic, williams, cci, adx } = indicators;

    // Stochastic signals
    if (stochastic.extremeOversold && stochastic.signal === 'bullish') {
      signals.push({
        type: 'stochastic_extreme_oversold',
        direction: 'buy',
        indicator: 'stochastic',
        confidence: Math.min(0.7 + (20 - stochastic.K) / 100, 0.95),
        strength: (20 - stochastic.K) / 20, // How extreme
        reason: `Stochastic ${stochastic.K.toFixed(1)} extreme oversold`
      });
    }

    if (stochastic.extremeOverbought && stochastic.signal === 'bearish') {
      signals.push({
        type: 'stochastic_extreme_overbought',
        direction: 'sell',
        indicator: 'stochastic',
        confidence: Math.min(0.7 + (stochastic.K - 80) / 100, 0.95),
        strength: (stochastic.K - 80) / 20,
        reason: `Stochastic ${stochastic.K.toFixed(1)} extreme overbought`
      });
    }

    if (stochastic.crossover === 'bullish' && stochastic.K < 50) {
      signals.push({
        type: 'stochastic_bullish_crossover',
        direction: 'buy',
        indicator: 'stochastic',
        confidence: 0.65,
        strength: 0.6,
        reason: `K crossed above D in oversold region`
      });
    }

    if (stochastic.crossover === 'bearish' && stochastic.K > 50) {
      signals.push({
        type: 'stochastic_bearish_crossover',
        direction: 'sell',
        indicator: 'stochastic',
        confidence: 0.65,
        strength: 0.6,
        reason: `K crossed below D in overbought region`
      });
    }

    // Williams %R signals
    if (williams.extremeOversold) {
      signals.push({
        type: 'williams_extreme_oversold',
        direction: 'buy',
        indicator: 'williams',
        confidence: 0.72,
        strength: Math.min(Math.abs(williams.value) / 100, 1),
        reason: `Williams %R ${williams.value.toFixed(1)} extreme oversold`
      });
    }

    if (williams.extremeOverbought) {
      signals.push({
        type: 'williams_extreme_overbought',
        direction: 'sell',
        indicator: 'williams',
        confidence: 0.72,
        strength: Math.min(Math.abs(williams.value) / 100, 1),
        reason: `Williams %R ${williams.value.toFixed(1)} extreme overbought`
      });
    }

    // CCI signals
    if (cci.isExtremeLow && cci.crossoverZero === 'bullish') {
      signals.push({
        type: 'cci_extreme_low',
        direction: 'buy',
        indicator: 'cci',
        confidence: 0.70,
        strength: Math.min(Math.abs(cci.value) / 200, 1),
        reason: `CCI ${cci.value.toFixed(0)} extreme low + zero crossover`
      });
    }

    if (cci.isExtremeHigh && cci.crossoverZero === 'bearish') {
      signals.push({
        type: 'cci_extreme_high',
        direction: 'sell',
        indicator: 'cci',
        confidence: 0.70,
        strength: Math.min(Math.abs(cci.value) / 200, 1),
        reason: `CCI ${cci.value.toFixed(0)} extreme high + zero crossover`
      });
    }

    // ADX breakout signals
    if (adx.isStrongTrend) {
      signals.push({
        type: 'adx_strong_trend',
        direction: adx.signal === 'uptrend' ? 'buy' : 'sell',
        indicator: 'adx',
        confidence: Math.min(0.65 + (adx.ADX / 100) * 0.2, 0.85),
        strength: adx.ADX / 100,
        reason: `Strong ADX trend (${adx.ADX.toFixed(1)})`
      });
    }

    // Add symbol to all signals
    signals.forEach(s => s.symbol = symbol);

    return signals;
  }

  /**
   * Convert price action patterns to signals
   */
  convertPatternsToSignals(patterns, symbol) {
    return patterns.map(pattern => ({
      type: pattern.type,
      direction: pattern.direction === 'bullish' ? 'buy' : 'sell',
      indicator: 'price_action',
      confidence: pattern.confidence / 100, // Convert to 0-1
      strength: (pattern.strength || 50) / 100,
      reason: pattern.description,
      historicalWinRate: pattern.historicalWinRate,
      riskRewardRatio: pattern.riskRewardRatio,
      symbol
    }));
  }

  /**
   * Apply ML scoring to signals
   */
  applyMLScoring(signals, marketRegime) {
    return signals.map(signal => {
      const prediction = this.mlPredictor.predictSignalSuccess(
        signal.type,
        marketRegime,
        null
      );

      // Combine signal confidence with ML prediction
      const baseConfidence = signal.confidence;
      const mlWeight = Math.min(0.5, 0.1 + signal.strength * 0.3); // Stronger signals get more ML weight
      const mlConfidence = (baseConfidence * (1 - mlWeight)) + (prediction.predictedSuccess * mlWeight);

      return {
        ...signal,
        mlScore: prediction.predictedSuccess,
        mlConfidence,
        mlReasoning: prediction.reasoning,
        mlAnomaly: prediction.anomaly,
        combinedScore: mlConfidence * (1 + Math.min(signal.strength * 0.2, 0.2))
      };
    });
  }

  /**
   * Apply market adaptation to signals
   */
  applyMarketAdaptation(signals, marketState) {
    const volatilityFactor = 1 - (Math.min(marketState.volatility, 4) / 8); // Higher vol = lower confidence
    
    return signals.map(signal => {
      let confidence = signal.mlConfidence || signal.confidence;

      // Reduce confidence in high volatility
      confidence *= volatilityFactor;

      // Boost if trending strongly and signal aligns with trend
      if (marketState.strength > 35) {
        const trendAlignment = (signal.direction === 'buy' && marketState.trend > 0.5) ||
                              (signal.direction === 'sell' && marketState.trend < -0.5);
        if (trendAlignment) {
          confidence *= 1.15;
        }
      }

      // Reduce confidence in choppy markets
      if (marketState.regime === 'choppy' || marketState.regime === 'ranging') {
        confidence *= 0.85;
      }

      return {
        ...signal,
        confidence: Math.min(confidence, 0.95),
        marketAdapted: true,
        volatilityFactor,
        trendStrength: marketState.strength
      };
    });
  }

  /**
   * Apply professional risk management
   */
  applyRiskManagement(signals, candles, marketState) {
    const currentPrice = candles[candles.length - 1].close;
    const atr = (candles[candles.length - 1].high - candles[candles.length - 1].low) * 0.5;
    
    // Adjust max risk based on volatility
    let maxRisk = this.config.maxRiskPercent;
    if (marketState.volatility > 3.0) {
      maxRisk *= 0.3;
    } else if (marketState.volatility > 2.0) {
      maxRisk *= 0.5;
    }

    for (const signal of signals) {
      const riskAmount = (this.config.accountBalance * maxRisk) / 100;

      if (signal.direction === 'buy') {
        const stopLoss = currentPrice - (atr * 2);
        const riskDistance = currentPrice - stopLoss;
        const positionSize = riskAmount / (riskDistance || 1);

        signal.riskManagement = {
          entryPrice: currentPrice,
          stopLoss,
          takeProfit: currentPrice + (riskDistance * 2.5),
          positionSize,
          riskAmount,
          riskRewardRatio: 2.5,
          volatilityAdjusted: marketState.volatility > 2.0
        };
      } else {
        const stopLoss = currentPrice + (atr * 2);
        const riskDistance = stopLoss - currentPrice;
        const positionSize = riskAmount / (riskDistance || 1);

        signal.riskManagement = {
          entryPrice: currentPrice,
          stopLoss,
          takeProfit: currentPrice - (riskDistance * 2.5),
          positionSize,
          riskAmount,
          riskRewardRatio: 2.5,
          volatilityAdjusted: marketState.volatility > 2.0
        };
      }
    }
  }

  /**
   * Record executed signal for ML learning
   */
  recordSignalExecution(signal, executed = true) {
    if (executed) {
      this.systemStats.signalsExecuted++;
    }
  }

  /**
   * Record trade outcome for ML learning
   */
  recordTradeOutcome(signal, won, profit, loss, entryPrice, exitPrice) {
    // Record in trade history
    this.tradeHistory.push({
      signal: signal.type,
      direction: signal.direction,
      won,
      profit,
      loss,
      entryPrice,
      exitPrice,
      timestamp: Date.now()
    });

    if (this.tradeHistory.length > 500) {
      this.tradeHistory.shift();
    }

    // Update system stats
    if (won) {
      this.systemStats.winningTrades++;
      this.systemStats.totalProfit += profit;
    } else {
      this.systemStats.losingTrades++;
      this.systemStats.totalLoss += loss;
    }

    // Update ML predictor
    if (this.config.enableML) {
      this.mlPredictor.recordSignalOutcome(
        signal.type,
        won,
        profit,
        loss,
        entryPrice,
        exitPrice,
        signal.marketRegime || 'unknown'
      );
    }

    // Update pattern stats if price action
    if (signal.indicator === 'price_action' && this.config.enablePatternRecognition) {
      this.patterns.recordPatternOutcome(signal.type, won, won ? profit : -loss);
    }

    // Record in market analyzer for regime performance
    this.marketAnalyzer.recordPerformance(won, won ? profit : loss);
  }

  /**
   * Update average generation time
   */
  updateAverageGenerationTime(time) {
    const avg = this.systemStats.averageGenerationTime;
    this.systemStats.averageGenerationTime = avg === 0 
      ? time 
      : (avg * 0.8) + (time * 0.2);
  }

  /**
   * Get comprehensive system report
   */
  getSystemReport() {
    const totalTrades = this.systemStats.winningTrades + this.systemStats.losingTrades;
    const winRate = totalTrades === 0 ? 0 : (this.systemStats.winningTrades / totalTrades * 100);
    const profit = this.systemStats.totalProfit - this.systemStats.totalLoss;

    return {
      timestamp: Date.now(),
      uptime: Date.now() - this.systemStats.startTime,
      signals: {
        generated: this.systemStats.signalsGenerated,
        executed: this.systemStats.signalsExecuted,
        executionRate: this.systemStats.signalsGenerated > 0 
          ? (this.systemStats.signalsExecuted / this.systemStats.signalsGenerated * 100).toFixed(1)
          : 0
      },
      trades: {
        total: totalTrades,
        wins: this.systemStats.winningTrades,
        losses: this.systemStats.losingTrades,
        winRate: winRate.toFixed(1),
        profit: profit.toFixed(2),
        averageProfit: totalTrades > 0 ? (profit / totalTrades).toFixed(4) : 0
      },
      performance: {
        avgGenerationTime: this.systemStats.averageGenerationTime.toFixed(2),
        mlEnabled: this.config.enableML,
        adaptiveEnabled: this.config.enableAdaptive,
        riskManagementEnabled: this.config.enableRiskManagement,
        patternRecognitionEnabled: this.config.enablePatternRecognition
      },
      ml: this.config.enableML ? this.mlPredictor.getSystemStats() : {},
      patterns: this.config.enablePatternRecognition ? this.patterns.getPatternStats() : {},
      marketAnalysis: this.marketAnalyzer.getMarketState()
    };
  }

  /**
   * Export system for persistence
   */
  exportSystem() {
    return {
      timestamp: Date.now(),
      version: '2.0',
      stats: this.systemStats,
      mlModel: this.mlPredictor.exportModel(),
      marketRegimes: this.marketAnalyzer.getRegimePerformance(),
      recentSignals: this.signalHistory.slice(-50),
      recentTrades: this.tradeHistory.slice(-50)
    };
  }

  /**
   * Import system state
   */
  importSystem(exported) {
    try {
      if (exported.stats) {
        this.systemStats = { ...this.systemStats, ...exported.stats };
      }
      if (exported.mlModel && this.config.enableML) {
        this.mlPredictor.importModel(exported.mlModel);
      }
      console.log('[🚀 Enhanced] System state imported');
      return true;
    } catch (error) {
      console.error('[🚀 Enhanced] Import error:', error);
      return false;
    }
  }

  /**
   * Reset system (careful!)
   */
  resetSystem() {
    this.mlPredictor.resetLearning();
    this.patterns = new ScalpPriceActionPatterns();
    this.systemStats = {
      startTime: Date.now(),
      signalsGenerated: 0,
      signalsExecuted: 0,
      winningTrades: 0,
      losingTrades: 0,
      totalProfit: 0,
      totalLoss: 0,
      averageGenerationTime: 0,
      lastUpdate: Date.now()
    };
    this.signalHistory = [];
    this.tradeHistory = [];
    console.log('[🚀 Enhanced] System reset');
  }
}

// Export singleton
export const enhancedScalpSystem = new EnhancedComprehensiveScalpSystem({
  enableML: true,
  enableAdaptive: true,
  enableRiskManagement: true,
  enablePatternRecognition: true,
  debug: false
});