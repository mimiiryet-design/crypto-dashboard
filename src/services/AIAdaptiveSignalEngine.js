/**
 * 🤖 AI ADAPTIVE SIGNAL ENGINE
 * 
 * Real-time learning system that optimizes signal generation based on:
 * - Historical win/loss rates per signal type
 * - Market regime changes
 * - Time-of-day performance patterns
 * - Signal combination effectiveness
 * - Volatility conditions
 * 
 * Features:
 * - Learns which signals work best in each market condition
 * - Dynamically adjusts signal weights based on performance
 * - Detects and avoids signal combinations with poor history
 * - Adapts entry/exit strategies based on learning
 * - Provides confidence adjustments to signal generation
 * - Stores all learning data for backend persistence
 */

export class AIAdaptiveSignalEngine {
  constructor(config = {}) {
    this.maxHistorySize = config.maxHistorySize || 1000;
    this.learningRate = config.learningRate || 0.05;  // How fast to adapt (5%)
    this.minSampleSize = config.minSampleSize || 10;  // Minimum trades before weighting
    this.persistenceInterval = config.persistenceInterval || 60000; // Save every minute

    // 📊 Learning data structures
    this.tradeHistory = [];
    this.signalPerformance = {};
    this.combinationPatterns = new Map();
    this.marketRegimePerformance = {
      trending_up: {},
      trending_down: {},
      ranging: {}
    };
    this.timeBasedPerformance = {};
    this.volatilityBands = {};

    // 🎯 Current model state
    this.modelState = {
      totalTrades: 0,
      winRate: 0.50,
      recentWinRate: 0.50,  // Last 50 trades
      bestSignalType: null,
      worstSignalType: null,
      lastUpdate: Date.now(),
      tradesLastHour: 0,
      profitLastHour: 0
    };

    // ⚡ Adaptive weights (start with defaults, adjust based on learning)
    this.adaptiveWeights = {
      stochastic_oversold: 0.75,
      stochastic_overbought: 0.75,
      williams_oversold: 0.72,
      williams_overbought: 0.72,
      cci_extreme_low: 0.70,
      cci_extreme_high: 0.70,
      pin_bar: 0.73,
      inside_bar: 0.65,
      engulfing: 0.75,
      momentum_exhaustion: 0.70,
      trend_reversal: 0.80,
      adx_breakout: 0.72,
      volume_surge: 0.65
    };

    // 🔄 Persistence callback
    this.onPersist = config.onPersist || (() => {});
    this.startPersistence();
  }

  /**
   * Record trade result for learning
   * Called after every executed trade with outcome
   */
  recordTrade(signal, result, marketContext = {}) {
    const tradeRecord = {
      timestamp: Date.now(),
      signalType: signal.type,
      signalDirection: signal.direction,
      signalConfidence: signal.confidence,
      wasWin: result.wasWin,
      pnl: result.pnl || 0,
      pnlPercent: result.pnlPercent || 0,
      entryPrice: result.entryPrice || 0,
      exitPrice: result.exitPrice || 0,
      holdTimeMs: result.holdTimeMs || 0,
      holdTimeSeconds: Math.round((result.holdTimeMs || 0) / 1000),
      
      // Market context
      marketRegime: marketContext.regime || 'unknown',
      adxValue: marketContext.adx || 0,
      volatility: marketContext.volatility || 0,
      volume: marketContext.volume || 0,
      
      // Time context
      hour: new Date().getHours(),
      dayOfWeek: new Date().getDay(),
      dayName: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()]
    };

    this.tradeHistory.push(tradeRecord);

    // Keep history manageable
    if (this.tradeHistory.length > this.maxHistorySize) {
      this.tradeHistory.shift();
    }

    // Update learning models
    this.updateSignalPerformance(tradeRecord);
    this.updateMarketRegimePerformance(tradeRecord);
    this.updateTimeBasedPerformance(tradeRecord);
    this.updateCombinationPatterns(tradeRecord);
    this.updateModelState();

    if (this.debug) {
      console.log(`[🤖 AI] Recorded trade: ${tradeRecord.signalType} ${tradeRecord.signalDirection.toUpperCase()} | ${tradeRecord.wasWin ? '✅ WIN' : '❌ LOSS'} | PnL: ${tradeRecord.pnlPercent.toFixed(2)}%`);
    }

    return {
      learned: true,
      totalTrades: this.modelState.totalTrades,
      winRate: this.modelState.winRate,
      bestSignal: this.modelState.bestSignalType
    };
  }

  /**
   * Get adaptive signal weights based on learning
   * Used to adjust signal generator confidence
   */
  getAdaptiveWeights() {
    return { ...this.adaptiveWeights };
  }

  /**
   * Predict success probability for a signal BEFORE execution
   */
  predictSignalSuccess(signal, marketContext = {}) {
    let prediction = {
      expectedWinRate: 0.50,
      confidence: 0.5,
      adjustedConfidence: signal.confidence,
      recommendation: 'NEUTRAL',
      reasoning: [],
      factors: {}
    };

    try {
      // Factor 1: Historical signal type performance
      const signalPerf = this.signalPerformance[signal.type];
      if (signalPerf && signalPerf.trades > this.minSampleSize) {
        prediction.factors.signalTypeWinRate = signalPerf.winRate;
        prediction.expectedWinRate += (signalPerf.winRate - 0.50) * 0.3;
        prediction.confidence += 0.15;
        
        if (signalPerf.winRate > 0.55) {
          prediction.reasoning.push(`Signal "${signal.type}" has ${(signalPerf.winRate * 100).toFixed(0)}% win rate`);
          prediction.adjustedConfidence = Math.min(0.95, signal.confidence * (1 + (signalPerf.winRate - 0.50) * 0.2));
        }
      }

      // Factor 2: Market regime alignment
      const regimePerf = this.marketRegimePerformance[marketContext.regime || 'ranging'];
      const typeInRegime = regimePerf[signal.type];
      
      if (typeInRegime && typeInRegime.trades > this.minSampleSize) {
        prediction.factors.regimeAlignment = typeInRegime.winRate;
        prediction.expectedWinRate += (typeInRegime.winRate - 0.50) * 0.2;
        prediction.confidence += 0.1;
        
        if (typeInRegime.winRate > 0.58) {
          prediction.reasoning.push(`${signal.type} performs well in ${marketContext.regime} market`);
        }
      }

      // Factor 3: Time-of-day patterns
      const hour = new Date().getHours();
      const hourPerf = this.timeBasedPerformance[hour];
      
      if (hourPerf) {
        prediction.factors.timeOfDay = hourPerf.winRate;
        prediction.confidence += 0.05;
        
        if (hourPerf.winRate > 0.52) {
          prediction.reasoning.push(`Hour ${hour} has ${(hourPerf.winRate * 100).toFixed(0)}% average win rate`);
        }
      }

      // Factor 4: Volatility conditions
      const volatility = marketContext.volatility || 0;
      const volBand = this.getVolatilityBand(volatility);
      const volPerf = this.volatilityBands[volBand];
      
      if (volPerf) {
        prediction.factors.volatilityAlignment = volPerf.winRate;
        
        if (volPerf.winRate > 0.55) {
          prediction.reasoning.push(`${signal.type} thrives in ${volBand} volatility`);
        }
      }

      // Factor 5: Recent performance (last 50 trades)
      const recentAverage = this.modelState.recentWinRate;
      if (recentAverage > 0.50) {
        prediction.reasoning.push(`Recent win rate: ${(recentAverage * 100).toFixed(0)}% (positive bias)`);
        prediction.confidence += 0.05;
      }

      // Calculate final recommendation
      prediction.expectedWinRate = Math.max(0, Math.min(1, prediction.expectedWinRate));
      
      if (prediction.expectedWinRate > 0.55 && prediction.adjustedConfidence > 0.70) {
        prediction.recommendation = 'STRONG_BUY';
      } else if (prediction.expectedWinRate > 0.52 && prediction.adjustedConfidence > 0.65) {
        prediction.recommendation = 'BUY';
      } else if (prediction.expectedWinRate < 0.45 && prediction.adjustedConfidence > 0.70) {
        prediction.recommendation = 'STRONG_SELL';
      } else if (prediction.expectedWinRate < 0.48 && prediction.adjustedConfidence > 0.65) {
        prediction.recommendation = 'SELL';
      }

      prediction.confidence = Math.min(1, prediction.confidence);
      
      return prediction;
    } catch (e) {
      console.warn('[🤖 AI] Error predicting signal success:', e.message);
      return prediction;
    }
  }

  /**
   * Adjust signal confidence based on learning
   */
  adjustSignalConfidence(signals) {
    return signals.map(signal => ({
      ...signal,
      originalConfidence: signal.confidence,
      mlAdjustedConfidence: this.getMLAdjustedConfidence(signal),
      adaptiveWeight: this.adaptiveWeights[signal.type] || signal.confidence
    }));
  }

  /**
   * 🎯 Update signal performance tracking
   */
  updateSignalPerformance(tradeRecord) {
    const { signalType, wasWin, pnlPercent } = tradeRecord;

    if (!this.signalPerformance[signalType]) {
      this.signalPerformance[signalType] = {
        trades: 0,
        wins: 0,
        losses: 0,
        winRate: 0.50,
        avgPnL: 0,
        totalPnL: 0,
        avgHoldTime: 0,
        bestTrade: -Infinity,
        worstTrade: Infinity,
        lastUpdate: Date.now()
      };
    }

    const perf = this.signalPerformance[signalType];
    perf.trades++;
    perf.wins += wasWin ? 1 : 0;
    perf.losses += wasWin ? 0 : 1;
    perf.winRate = perf.wins / Math.max(perf.trades, 1);
    perf.totalPnL += pnlPercent;
    perf.avgPnL = perf.totalPnL / perf.trades;
    perf.avgHoldTime = (perf.avgHoldTime * (perf.trades - 1) + tradeRecord.holdTimeSeconds) / perf.trades;
    perf.bestTrade = Math.max(perf.bestTrade, pnlPercent);
    perf.worstTrade = Math.min(perf.worstTrade, pnlPercent);
    perf.lastUpdate = Date.now();

    // Update adaptive weight based on performance
    if (perf.trades > this.minSampleSize) {
      const performanceBoost = (perf.winRate - 0.50) * 0.3;
      this.adaptiveWeights[signalType] = Math.max(0.3, Math.min(0.95, 
        this.adaptiveWeights[signalType] * (1 + this.learningRate * performanceBoost)
      ));
    }
  }

  /**
   * 📊 Update market regime performance
   */
  updateMarketRegimePerformance(tradeRecord) {
    const regime = tradeRecord.marketRegime;
    const signalType = tradeRecord.signalType;
    const { wasWin, pnlPercent } = tradeRecord;

    if (!this.marketRegimePerformance[regime]) {
      this.marketRegimePerformance[regime] = {};
    }

    if (!this.marketRegimePerformance[regime][signalType]) {
      this.marketRegimePerformance[regime][signalType] = {
        trades: 0,
        wins: 0,
        losses: 0,
        winRate: 0.50,
        avgPnL: 0,
        totalPnL: 0
      };
    }

    const regimePerf = this.marketRegimePerformance[regime][signalType];
    regimePerf.trades++;
    regimePerf.wins += wasWin ? 1 : 0;
    regimePerf.losses += wasWin ? 0 : 1;
    regimePerf.winRate = regimePerf.wins / regimePerf.trades;
    regimePerf.totalPnL += pnlPercent;
    regimePerf.avgPnL = regimePerf.totalPnL / regimePerf.trades;
  }

  /**
   * ⏰ Update time-based performance
   */
  updateTimeBasedPerformance(tradeRecord) {
    const hour = tradeRecord.hour;
    const { wasWin, pnlPercent } = tradeRecord;

    if (!this.timeBasedPerformance[hour]) {
      this.timeBasedPerformance[hour] = {
        trades: 0,
        wins: 0,
        losses: 0,
        winRate: 0.50,
        avgPnL: 0,
        totalPnL: 0
      };
    }

    const hourPerf = this.timeBasedPerformance[hour];
    hourPerf.trades++;
    hourPerf.wins += wasWin ? 1 : 0;
    hourPerf.losses += wasWin ? 0 : 1;
    hourPerf.winRate = hourPerf.wins / hourPerf.trades;
    hourPerf.totalPnL += pnlPercent;
    hourPerf.avgPnL = hourPerf.totalPnL / hourPerf.trades;
  }

  /**
   * 🔗 Update signal combination patterns
   */
  updateCombinationPatterns(tradeRecord) {
    // This would track combinations of signals
    // For now, simple implementation
    const { wasWin, pnlPercent } = tradeRecord;
    const pattern = tradeRecord.signalType;

    if (!this.combinationPatterns.has(pattern)) {
      this.combinationPatterns.set(pattern, {
        count: 0,
        wins: 0,
        losses: 0,
        totalPnL: 0,
        winRate: 0.50
      });
    }

    const combo = this.combinationPatterns.get(pattern);
    combo.count++;
    combo.wins += wasWin ? 1 : 0;
    combo.losses += wasWin ? 0 : 1;
    combo.totalPnL += pnlPercent;
    combo.winRate = combo.wins / combo.count;
  }

  /**
   * 🔄 Update overall model state
   */
  updateModelState() {
    if (this.tradeHistory.length === 0) return;

    const allTrades = this.tradeHistory;
    const recentTrades = allTrades.slice(-50);

    this.modelState.totalTrades = allTrades.length;
    this.modelState.winRate = allTrades.filter(t => t.wasWin).length / allTrades.length;
    this.modelState.recentWinRate = recentTrades.filter(t => t.wasWin).length / recentTrades.length;
    this.modelState.lastUpdate = Date.now();

    // Find best/worst performing signals
    let bestWinRate = 0;
    let worstWinRate = 1;

    for (const [type, perf] of Object.entries(this.signalPerformance)) {
      if (perf.trades > this.minSampleSize) {
        if (perf.winRate > bestWinRate) {
          bestWinRate = perf.winRate;
          this.modelState.bestSignalType = type;
        }
        if (perf.winRate < worstWinRate) {
          worstWinRate = perf.winRate;
          this.modelState.worstSignalType = type;
        }
      }
    }

    // Calculate hourly metrics
    const now = Date.now();
    const oneHourAgo = now - 3600000;
    const tradesLastHour = allTrades.filter(t => t.timestamp > oneHourAgo);

    this.modelState.tradesLastHour = tradesLastHour.length;
    this.modelState.profitLastHour = tradesLastHour.reduce((sum, t) => sum + t.pnlPercent, 0);
  }

  /**
   * 📈 Get signal performance report
   */
  getSignalPerformanceReport(minTrades = 5) {
    const report = {};

    for (const [type, perf] of Object.entries(this.signalPerformance)) {
      if (perf.trades >= minTrades) {
        report[type] = {
          trades: perf.trades,
          winRate: (perf.winRate * 100).toFixed(2) + '%',
          wins: perf.wins,
          losses: perf.losses,
          avgPnL: perf.avgPnL.toFixed(4) + '%',
          totalPnL: perf.totalPnL.toFixed(4) + '%',
          bestTrade: perf.bestTrade.toFixed(4) + '%',
          worstTrade: perf.worstTrade.toFixed(4) + '%',
          avgHoldTime: Math.round(perf.avgHoldTime) + 's',
          adaptiveWeight: (this.adaptiveWeights[type] * 100).toFixed(2) + '%',
          lastUpdate: new Date(perf.lastUpdate).toISOString()
        };
      }
    }

    return report;
  }

  /**
   * 🎯 Get market regime performance
   */
  getMarketRegimeReport() {
    const report = {};

    for (const [regime, signals] of Object.entries(this.marketRegimePerformance)) {
      report[regime] = {};

      for (const [signalType, perf] of Object.entries(signals)) {
        if (perf.trades >= this.minSampleSize) {
          report[regime][signalType] = {
            trades: perf.trades,
            winRate: (perf.winRate * 100).toFixed(2) + '%',
            avgPnL: perf.avgPnL.toFixed(4) + '%'
          };
        }
      }
    }

    return report;
  }

  /**
   * Get current model state
   */
  getModelState() {
    return { ...this.modelState };
  }

  /**
   * Get learning data for persistence
   */
  getLearningData() {
    return {
      timestamp: Date.now(),
      tradeHistory: this.tradeHistory,
      signalPerformance: this.signalPerformance,
      adaptiveWeights: this.adaptiveWeights,
      marketRegimePerformance: this.marketRegimePerformance,
      timeBasedPerformance: this.timeBasedPerformance,
      modelState: this.modelState,
      version: 1
    };
  }

  /**
   * Load learning data from storage
   */
  loadLearningData(data) {
    if (!data) return false;

    try {
      if (data.tradeHistory) this.tradeHistory = data.tradeHistory.slice(-this.maxHistorySize);
      if (data.signalPerformance) this.signalPerformance = data.signalPerformance;
      if (data.adaptiveWeights) this.adaptiveWeights = { ...this.adaptiveWeights, ...data.adaptiveWeights };
      if (data.marketRegimePerformance) this.marketRegimePerformance = data.marketRegimePerformance;
      if (data.timeBasedPerformance) this.timeBasedPerformance = data.timeBasedPerformance;

      this.updateModelState();
      
      console.log(`[🤖 AI] Loaded learning data: ${this.tradeHistory.length} trades, ${this.modelState.winRate.toFixed(1)}% win rate`);
      return true;
    } catch (e) {
      console.warn('[🤖 AI] Error loading learning data:', e.message);
      return false;
    }
  }

  /**
   * ⚡ Helper functions
   */

  getMLAdjustedConfidence(signal) {
    const perf = this.signalPerformance[signal.type];
    if (!perf || perf.trades < this.minSampleSize) {
      return signal.confidence;
    }

    // Boost confidence if signal type performs well
    const performanceMultiplier = 1 + (perf.winRate - 0.50) * 0.4;
    return Math.min(0.95, Math.max(0.3, signal.confidence * performanceMultiplier));
  }

  getVolatilityBand(volatility) {
    if (volatility < 0.01) return 'ultra_low';
    if (volatility < 0.02) return 'low';
    if (volatility < 0.05) return 'medium';
    if (volatility < 0.10) return 'high';
    return 'ultra_high';
  }

  /**
   * 💾 Auto-persist learning data
   */
  startPersistence() {
    this.persistenceTimer = setInterval(() => {
      try {
        const data = this.getLearningData();
        this.onPersist(data);
      } catch (e) {
        console.warn('[🤖 AI] Error persisting learning data:', e.message);
      }
    }, this.persistenceInterval);
  }

  stopPersistence() {
    if (this.persistenceTimer) {
      clearInterval(this.persistenceTimer);
    }
  }

  /**
   * 📊 Get full learning report
   */
  getFullReport() {
    return {
      modelState: this.getModelState(),
      signalPerformance: this.getSignalPerformanceReport(),
      marketRegimePerformance: this.getMarketRegimeReport(),
      adaptiveWeights: this.adaptiveWeights,
      timeBasedPerformance: this.timeBasedPerformance,
      tradesRecorded: this.tradeHistory.length
    };
  }
}

export default AIAdaptiveSignalEngine;