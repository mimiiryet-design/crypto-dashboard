/**
 * 🚀 COMPREHENSIVE SCALP TRADING SYSTEM - Complete Integration
 * 
 * Brings together all components:
 * - UltraFastScalpSignals: Ultra-fast indicators
 * - MLSignalOptimizer: Real-time ML learning
 * - AdaptiveSignalGenerator: Market-responsive adaptation
 * 
 * This is the main orchestrator for professional-grade scalp trading
 * 
 * Features:
 * - <50ms signal generation
 * - Real-time ML optimization
 * - Adaptive parameter tuning
 * - Risk management
 * - Performance tracking
 * - Multi-timeframe confirmation
 */

import { UltraFastScalpSignals } from './UltraFastScalpSignals';
import { MLSignalOptimizer, mlOptimizer } from './MLSignalOptimizer';
import { AdaptiveSignalGenerator } from './AdaptiveSignalGenerator';

export class ComprehensiveScalpSystem {
  constructor(config = {}) {
    this.config = {
      enableML: config.enableML !== false,
      enableAdaptive: config.enableAdaptive !== false,
      enableRiskManagement: config.enableRiskManagement !== false,
      debug: config.debug || false,
      ...config
    };

    // Core signal generators
    this.ultraFastSignals = new UltraFastScalpSignals({
      debug: this.config.debug
    });

    this.mlOptimizer = config.mlOptimizer || mlOptimizer;
    this.adaptiveGenerator = new AdaptiveSignalGenerator();

    // System state
    this.systemStats = {
      signalsGenerated: 0,
      signalsExecuted: 0,
      profitableTrades: 0,
      losingTrades: 0,
      totalProfit: 0,
      systemStartTime: Date.now(),
      lastSignalTime: 0,
      sessionDuration: 0,
      averageGenerationTime: 0
    };

    // Configuration history for adaptation
    this.configHistory = [];
    this.performanceHistory = [];

    console.log('✅ [🚀 Comprehensive System] Initialized with all components');
  }

  /**
   * Main entry point - Generate optimized signals
   * This is what you call to get the best possible signals
   */
  async generateOptimizedSignals(priceData, symbol = 'BTCUSDT', marketContext = {}) {
    const startTime = performance.now();
    
    try {
      if (!priceData || priceData.length < 50) {
        console.warn('[🚀 System] Insufficient price data');
        return [];
      }

      // Step 1: Generate ultra-fast base signals
      const baseSignals = this.ultraFastSignals.generateAllSignals(priceData, symbol);
      this.systemStats.signalsGenerated += baseSignals.length;

      if (baseSignals.length === 0) {
        return [];
      }

      // Step 2: Adapt signals based on market conditions
      const marketRegime = this.ultraFastSignals.marketRegime.trend;
      let adaptedSignals = baseSignals.map(signal => 
        this.adaptiveGenerator.adaptSignalConfidence(signal, priceData, marketRegime)
      );

      // Step 3: Apply ML optimization (predict success probability)
      if (this.config.enableML) {
        adaptedSignals = this.applyMLOptimization(adaptedSignals, marketRegime);
      }

      // Step 4: Filter signals based on adaptive rules
      const filteredSignals = this.adaptiveGenerator.filterSignals(
        adaptedSignals,
        priceData,
        marketRegime
      );

      // Step 5: Apply risk management
      if (this.config.enableRiskManagement) {
        this.applyRiskManagement(filteredSignals, priceData, marketContext);
      }

      // Step 6: Sort by combined confidence score
      const finalSignals = filteredSignals.sort((a, b) => {
        const scoreA = this.calculateCombinedScore(a);
        const scoreB = this.calculateCombinedScore(b);
        return scoreB - scoreA;
      });

      // Step 7: Add execution recommendations and adaptive time windows
      const recommendedSignals = finalSignals.map(signal => {
        const timeWindow = this.calculateAdaptiveTimeWindow(signal, priceData, marketContext);
        return {
          ...signal,
          durationSeconds: timeWindow.durationSeconds,
          timeWindowTier: timeWindow.tier,
          timeWindowReason: timeWindow.reason,
          executionRecommendation: this.adaptiveGenerator.getExecutionRecommendation(
            signal,
            priceData,
            marketRegime,
            this.mlOptimizer
          )
        };
      });

      // Track performance
      const generationTime = performance.now() - startTime;
      this.updateSystemStats(recommendedSignals, generationTime);

      if (this.config.debug) {
        console.log(`[🚀 System] Generated ${recommendedSignals.length} optimized signals in ${generationTime.toFixed(2)}ms`);
      }

      return recommendedSignals;

    } catch (error) {
      console.error('[🚀 System] Error generating optimized signals:', error.message);
      return [];
    }
  }

  /**
   * Apply ML optimization to signals
   */
  applyMLOptimization(signals, marketRegime) {
    return signals.map(signal => {
      const prediction = this.mlOptimizer.predictSignalSuccess(signal, marketRegime);
      
      return {
        ...signal,
        mlPrediction: {
          predictedSuccess: prediction.predictedSuccess,
          learnedWeight: prediction.learnedWeight,
          isAnomaly: prediction.isAnomaly,
          reasoning: prediction.reasoning
        },
        // Adjust confidence based on ML prediction
        originalConfidence: signal.confidence,
        confidence: (signal.confidence * 0.6) + (prediction.predictedSuccess * 0.4)
      };
    });
  }

  /**
   * Calculate combined confidence score
   */
  calculateCombinedScore(signal) {
    let score = signal.confidence || 0;

    // Boost score if ML is very confident
    if (signal.mlPrediction && signal.mlPrediction.predictedSuccess > 0.75) {
      score = (score * 0.7) + (signal.mlPrediction.predictedSuccess * 0.3);
    }

    // Consider adaptation factors
    if (signal.adaptationFactors) {
      const totalAdjustment = signal.adaptationFactors.totalAdjustment || 1;
      if (totalAdjustment > 1.1) {
        score *= 1.05; // Small boost for positive adaptations
      }
    }

    return Math.min(score, 0.95);
  }

  /**
   * Apply risk management rules
   */
  applyRiskManagement(signals, priceData, context = {}) {
    const accountBalance = context.accountBalance || 1000;
    const maxRiskPerTrade = context.maxRiskPerTrade || 0.01; // 1%

    for (let signal of signals) {
      // Calculate position size
      const volatility = this.adaptiveGenerator.getVolatilityFactor(priceData);
      const riskAmount = accountBalance * maxRiskPerTrade;
      
      // Adjust for signal confidence
      const positionSize = (riskAmount * signal.confidence) / volatility;

      signal.riskManagement = {
        positionSize: positionSize,
        accountRiskPercent: (riskAmount / accountBalance * 100).toFixed(2),
        volatilityAdjustment: volatility.toFixed(2),
        maxLossAmount: riskAmount
      };

      // Add stop loss and take profit levels
      if (signal.direction === 'buy') {
        const supportLevel = this.findSupportLevel(priceData);
        const riskDistance = (priceData[priceData.length - 1].close - supportLevel) * 1.5;
        signal.riskManagement.stopLoss = supportLevel - riskDistance;
        signal.riskManagement.takeProfit = priceData[priceData.length - 1].close + (riskDistance * 2);
      } else {
        const resistanceLevel = this.findResistanceLevel(priceData);
        const riskDistance = (resistanceLevel - priceData[priceData.length - 1].close) * 1.5;
        signal.riskManagement.stopLoss = resistanceLevel + riskDistance;
        signal.riskManagement.takeProfit = priceData[priceData.length - 1].close - (riskDistance * 2);
      }
    }
  }

  /**
   * Find support level
   */
  findSupportLevel(priceData) {
    const lows = priceData.slice(-50).map(d => d.low);
    return Math.min(...lows);
  }

  /**
   * Find resistance level
   */
  findResistanceLevel(priceData) {
    const highs = priceData.slice(-50).map(d => d.high);
    return Math.max(...highs);
  }

  /**
   * IQCent available time options for scalp trading
   * These are the ONLY durations the platform supports
   */
  getAvailableIQCentDurations() {
    return [5, 10, 15, 30]; // IQCent dropdown: 5s, 10s, 15s, 30s
  }

  /**
   * Snap calculated duration to nearest available IQCent option
   * @param {number} calculatedSeconds - The theoretically ideal duration
   * @returns {object} { duration, snappedFrom, reason }
   */
  snapToAvailableDuration(calculatedSeconds) {
    const available = this.getAvailableIQCentDurations();
    
    // Find closest available duration
    let closestDuration = available[0];
    let minDistance = Math.abs(calculatedSeconds - available[0]);
    
    for (let duration of available) {
      const distance = Math.abs(calculatedSeconds - duration);
      if (distance < minDistance) {
        minDistance = distance;
        closestDuration = duration;
      }
    }
    
    // Log the snapping
    let snapReason = '';
    if (closestDuration !== calculatedSeconds) {
      snapReason = ` (snapped from ${calculatedSeconds}s to available option)`;
    }
    
    return {
      duration: closestDuration,
      snappedFrom: calculatedSeconds,
      reason: snapReason
    };
  }

  /**
   * Calculate adaptive time window based on signal confidence and market conditions
   * ⏱️ Automatically selects optimal duration for each signal
   * 🔧 Maps to IQCent available options: 5s, 10s, 15s, 30s
   */
  calculateAdaptiveTimeWindow(signal, priceData, marketContext = {}) {
    // Default time windows based on confidence tier
    const confidencePercent = Math.min(100, Math.max(0, signal.confidence * 100));
    
    let baseDuration, tier, reason;
    
    // Determine tier based on confidence
    if (confidencePercent >= 80) {
      baseDuration = 30; // HIGH confidence - 30 seconds
      tier = 'HIGH';
      reason = `High confidence signal (${confidencePercent.toFixed(0)}%)`;
    } else if (confidencePercent >= 60) {
      baseDuration = 15; // MEDIUM confidence - 15 seconds (IQCent available)
      tier = 'MEDIUM';
      reason = `Medium confidence signal (${confidencePercent.toFixed(0)}%)`;
    } else {
      baseDuration = 10; // LOW confidence - 10 seconds (IQCent available)
      tier = 'LOW';
      reason = `Low confidence signal (${confidencePercent.toFixed(0)}%)`;
    }

    // Adjust based on market volatility (if available)
    let volatilityAdjustment = 1.0;
    if (marketContext.volatility !== undefined) {
      // High volatility = shorter trades (reduce exposure)
      if (marketContext.volatility > 0.03) {
        volatilityAdjustment = 0.8; // Reduce by 20%
        reason += ' | High volatility → reduced duration';
      } else if (marketContext.volatility < 0.01) {
        volatilityAdjustment = 1.2; // Increase by 20%
        reason += ' | Low volatility → extended duration';
      }
    }

    // Adjust based on market regime (if available in marketContext or ultraFastSignals)
    let regimeAdjustment = 1.0;
    const regime = marketContext.regime || this.ultraFastSignals.marketRegime?.trend;
    
    if (regime) {
      switch(regime) {
        case 'strong_trend':
          regimeAdjustment = 1.3; // Trending markets = hold longer
          reason += ' | Strong trend detected';
          break;
        case 'ranging':
          regimeAdjustment = 0.7; // Ranging = shorter duration
          reason += ' | Ranging market → quick exits';
          break;
        case 'choppy':
          regimeAdjustment = 0.8; // Choppy = be defensive
          reason += ' | Choppy market → defensive';
          break;
        case 'extreme_volatility':
          regimeAdjustment = 0.6; // Very risky = get out quick
          reason += ' | Extreme volatility';
          break;
      }
    }

    // Calculate theoretical duration
    let theoreticalDuration = Math.round(baseDuration * volatilityAdjustment * regimeAdjustment);
    
    // 🔧 IMPORTANT: Snap to IQCent available options
    const snapResult = this.snapToAvailableDuration(theoreticalDuration);
    let durationSeconds = snapResult.duration;
    
    if (this.config.debug) {
      console.log(`⏱️  [AdaptiveTime] ${signal.symbol} ${signal.direction.toUpperCase()} → ${durationSeconds}s (${tier})${snapResult.reason}`);
      console.log(`   ${reason}`);
    }

    return {
      durationSeconds,
      tier,
      reason,
      baselineSeconds: baseDuration,
      volatilityMultiplier: volatilityAdjustment,
      regimeMultiplier: regimeAdjustment,
      theoreticalDuration,
      snappedFrom: snapResult.snappedFrom
    };
  }

  /**
   * Record signal execution for ML learning
   */
  recordSignalExecution(signal, executed = true) {
    if (executed) {
      this.systemStats.signalsExecuted++;
      this.mlOptimizer.recordSignal(signal);
    }
  }

  /**
   * Record trade outcome for ML learning
   */
  recordTradeOutcome(signalType, outcome, profitLoss, entryPrice, exitPrice) {
    this.mlOptimizer.recordOutcome(signalType, outcome, profitLoss, entryPrice, exitPrice);

    if (outcome === 'win') {
      this.systemStats.profitableTrades++;
      this.systemStats.totalProfit += profitLoss;
    } else if (outcome === 'loss') {
      this.systemStats.losingTrades++;
      this.systemStats.totalProfit += profitLoss;
    }
  }

  /**
   * Update system statistics
   */
  updateSystemStats(signals, generationTime) {
    this.systemStats.lastSignalTime = Date.now();
    this.systemStats.sessionDuration = Date.now() - this.systemStats.systemStartTime;
    
    // Update average generation time
    if (this.systemStats.averageGenerationTime === 0) {
      this.systemStats.averageGenerationTime = generationTime;
    } else {
      this.systemStats.averageGenerationTime = 
        (this.systemStats.averageGenerationTime * 0.7) + (generationTime * 0.3);
    }
  }

  /**
   * Get comprehensive system report
   */
  getSystemReport() {
    const mlPerformance = this.mlOptimizer.getPerformanceSummary();
    const currentRegime = this.ultraFastSignals.marketRegime;

    return {
      timestamp: Date.now(),
      systemUptime: this.systemStats.sessionDuration,
      signalsGenerated: this.systemStats.signalsGenerated,
      signalsExecuted: this.systemStats.signalsExecuted,
      executionRate: (this.systemStats.signalsExecuted / Math.max(1, this.systemStats.signalsGenerated) * 100).toFixed(1),
      profitableTrades: this.systemStats.profitableTrades,
      losingTrades: this.systemStats.losingTrades,
      totalProfit: this.systemStats.totalProfit.toFixed(2),
      winRate: (this.systemStats.profitableTrades / Math.max(1, this.systemStats.profitableTrades + this.systemStats.losingTrades) * 100).toFixed(1),
      averageGenerationTime: this.systemStats.averageGenerationTime.toFixed(2),
      marketRegime: currentRegime.trend,
      marketStrength: currentRegime.strength.toFixed(1),
      mlOptimization: {
        totalSignalsProcessed: mlPerformance.totalSignals,
        accuracy: (mlPerformance.accuracy * 100).toFixed(1),
        profitFactor: mlPerformance.profitFactor.toFixed(2),
        bestSignalType: mlPerformance.bestSignalType,
        worstSignalType: mlPerformance.worstSignalType,
        topPerformers: mlPerformance.topPerformers
      },
      components: {
        ultraFastSignalsActive: true,
        mlOptimizationEnabled: this.config.enableML,
        adaptiveGeneratorEnabled: this.config.enableAdaptive,
        riskManagementEnabled: this.config.enableRiskManagement
      }
    };
  }

  /**
   * Get market analysis
   */
  getMarketAnalysis(priceData) {
    const regime = this.ultraFastSignals.marketRegime.trend;
    return this.adaptiveGenerator.getMarketAnalysis(priceData, regime);
  }

  /**
   * Get optimized signal for specific symbol
   */
  async getTopSignal(symbol, priceData) {
    const signals = await this.generateOptimizedSignals(priceData, symbol);
    return signals.length > 0 ? signals[0] : null;
  }

  /**
   * Export system state
   */
  exportSystemState() {
    return {
      timestamp: Date.now(),
      systemStats: this.systemStats,
      mlModel: this.mlOptimizer.exportModel(),
      ultraFastThresholds: this.ultraFastSignals.thresholds,
      regimeParams: this.adaptiveGenerator.regimeParams
    };
  }

  /**
   * Import system state
   */
  importSystemState(state) {
    try {
      if (state.systemStats) {
        this.systemStats = { ...this.systemStats, ...state.systemStats };
      }
      if (state.mlModel) {
        this.mlOptimizer.importModel(state.mlModel);
      }
      console.log('[🚀 System] State imported successfully');
      return true;
    } catch (error) {
      console.error('[🚀 System] Error importing state:', error.message);
      return false;
    }
  }

  /**
   * Reset system (careful with this!)
   */
  resetSystem() {
    this.ultraFastSignals = new UltraFastScalpSignals({ debug: this.config.debug });
    this.mlOptimizer.resetLearning();
    this.systemStats = {
      signalsGenerated: 0,
      signalsExecuted: 0,
      profitableTrades: 0,
      losingTrades: 0,
      totalProfit: 0,
      systemStartTime: Date.now(),
      lastSignalTime: 0,
      sessionDuration: 0,
      averageGenerationTime: 0
    };
    console.log('[🚀 System] Reset complete');
  }

  /**
   * Health check
   */
  healthCheck() {
    return {
      ultraFastSignalsReady: this.ultraFastSignals !== null,
      mlOptimizerReady: this.mlOptimizer !== null,
      adaptiveGeneratorReady: this.adaptiveGenerator !== null,
      systemRuntime: Date.now() - this.systemStats.systemStartTime,
      lastSignalAge: Date.now() - this.systemStats.lastSignalTime,
      status: 'healthy'
    };
  }
}

// Create singleton instance for easy access
export const comprehensiveScalpSystem = new ComprehensiveScalpSystem({
  enableML: true,
  enableAdaptive: true,
  enableRiskManagement: true,
  debug: false
});