/**
 * 🧠 REALTIME ML PREDICTOR FOR SCALP TRADING
 * 
 * Advanced machine learning system that learns in real-time which signals work best:
 * - Tracks signal performance for each indicator combination
 * - Learns market-condition-specific patterns
 * - Adapts signal weights dynamically
 * - Predicts success probability BEFORE execution
 * - Detects anomalies and non-profitable patterns
 * 
 * Learning happens through:
 * - Recording signal outcomes (win/loss/break-even)
 * - Calculating performance metrics per signal type
 * - Adjusting weights based on market conditions
 * - Building correlation matrices
 */

export class RealtimeMLPredictor {
  constructor(config = {}) {
    this.config = {
      learningRate: config.learningRate || 0.05,
      decayFactor: config.decayFactor || 0.95, // Older data weighted less
      minSamples: config.minSamples || 10,
      maxHistorySize: config.maxHistorySize || 500,
      adaptationThreshold: config.adaptationThreshold || 0.02, // 2% improvement
      debug: config.debug || false,
      ...config
    };

    // Signal performance database
    this.signalDatabase = new Map();
    
    // Market regime specific learning
    this.regimeDatabase = new Map();
    
    // Historical trades for pattern analysis
    this.tradeHistory = [];
    
    // Model weights (learned)
    this.modelWeights = new Map();
    
    // Correlation matrix for signal combinations
    this.correlationMatrix = new Map();

    // Statistics
    this.stats = {
      totalSignalsProcessed: 0,
      totalSuccessfulTrades: 0,
      totalFailedTrades: 0,
      totalNeutralTrades: 0,
      currentAccuracy: 0,
      profitFactor: 1.0,
      sharpeRatio: 0,
      adaptationCount: 0,
      lastUpdate: Date.now()
    };

    this.initialize();
  }

  /**
   * Initialize signal tracking for all known signal types
   */
  initialize() {
    const signalTypes = [
      'stochastic_oversold',
      'stochastic_overbought',
      'williams_oversold',
      'williams_overbought',
      'cci_extreme_low',
      'cci_extreme_high',
      'pin_bar_hammer',
      'pin_bar_inverted',
      'engulfing_bullish',
      'engulfing_bearish',
      'inside_bar',
      'volume_spike',
      'adx_breakout',
      'two_bar_reversal',
      'momentum_exhaustion',
      'trend_reversal'
    ];

    for (const type of signalTypes) {
      this.signalDatabase.set(type, {
        type,
        trades: [],
        totalCount: 0,
        wins: 0,
        losses: 0,
        neutrals: 0,
        totalProfit: 0,
        totalLoss: 0,
        avgWin: 0,
        avgLoss: 0,
        winRate: 0,
        profitFactor: 0,
        weight: 0.5, // Initial weight
        lastUpdated: Date.now()
      });

      this.modelWeights.set(type, 0.5);
    }

    // Market regimes
    const regimes = ['trending_up', 'trending_down', 'ranging', 'volatile'];
    for (const regime of regimes) {
      this.regimeDatabase.set(regime, new Map());
    }
  }

  /**
   * Record a signal and its outcome
   * Call this when a trade based on a signal is completed
   */
  recordSignalOutcome(signalType, won, profit, loss, entryPrice, exitPrice, marketRegime) {
    if (!this.signalDatabase.has(signalType)) {
      console.warn(`[🧠 ML Predictor] Unknown signal type: ${signalType}`);
      return;
    }

    const record = this.signalDatabase.get(signalType);
    record.totalCount++;
    this.stats.totalSignalsProcessed++;

    // Track outcome
    let outcome = 'neutral';
    if (won) {
      record.wins++;
      record.totalProfit += profit;
      record.avgWin = record.totalProfit / record.wins;
      this.stats.totalSuccessfulTrades++;
      outcome = 'win';
    } else if (loss > 0) {
      record.losses++;
      record.totalLoss += loss;
      record.avgLoss = record.totalLoss / record.losses;
      this.stats.totalFailedTrades++;
      outcome = 'loss';
    } else {
      record.neutrals++;
      this.stats.totalNeutralTrades++;
    }

    // Store trade details
    const trade = {
      signal: signalType,
      outcome,
      profit: won ? profit : -loss,
      entryPrice,
      exitPrice,
      regime: marketRegime,
      timestamp: Date.now()
    };
    
    record.trades.push(trade);
    
    // Keep history manageable
    if (record.trades.length > this.config.maxHistorySize) {
      record.trades.shift();
    }

    this.tradeHistory.push(trade);
    if (this.tradeHistory.length > this.config.maxHistorySize) {
      this.tradeHistory.shift();
    }

    // Update performance metrics
    this.updatePerformanceMetrics(signalType);

    // Update regime-specific learning
    if (marketRegime) {
      this.updateRegimeDatabase(signalType, marketRegime, outcome, profit, loss);
    }

    // Check if adaptation needed
    if (this.stats.totalSignalsProcessed % 10 === 0) {
      this.adaptWeights();
    }
  }

  /**
   * Update performance metrics for a signal type
   */
  updatePerformanceMetrics(signalType) {
    const record = this.signalDatabase.get(signalType);
    
    if (record.totalCount === 0) return;

    // Calculate metrics
    record.winRate = record.wins / record.totalCount;
    record.profitFactor = record.totalLoss === 0 
      ? record.totalProfit > 0 ? 1000 : 0
      : record.totalProfit / record.totalLoss;

    // Update weight based on performance
    // Higher win rate and profit factor = higher weight
    const performance = (record.winRate * 0.6) + (Math.min(record.profitFactor / 2, 1) * 0.4);
    record.weight = Math.max(0.2, Math.min(performance, 1.0));

    record.lastUpdated = Date.now();
  }

  /**
   * Update regime-specific database
   */
  updateRegimeDatabase(signalType, regime, outcome, profit, loss) {
    if (!this.regimeDatabase.has(regime)) {
      this.regimeDatabase.set(regime, new Map());
    }

    const regimeData = this.regimeDatabase.get(regime);
    
    if (!regimeData.has(signalType)) {
      regimeData.set(signalType, {
        trades: [],
        wins: 0,
        losses: 0,
        totalProfit: 0,
        winRate: 0
      });
    }

    const data = regimeData.get(signalType);
    data.trades.push({ outcome, profit: outcome === 'win' ? profit : -loss });
    
    if (outcome === 'win') data.wins++;
    else if (outcome === 'loss') data.losses++;
    
    if (data.trades.length > 0) {
      data.winRate = data.wins / data.trades.length;
      data.totalProfit = data.trades.reduce((sum, t) => sum + t.profit, 0);
    }
  }

  /**
   * Adapt weights based on current performance
   */
  adaptWeights() {
    let changed = false;

    for (const [type, record] of this.signalDatabase.entries()) {
      if (record.totalCount < this.config.minSamples) continue;

      const oldWeight = record.weight;
      const performance = (record.winRate * 0.6) + (Math.min(record.profitFactor / 2, 1) * 0.4);
      const newWeight = Math.max(0.2, Math.min(performance, 1.0));

      // Apply learning rate
      record.weight = oldWeight + (newWeight - oldWeight) * this.config.learningRate;

      if (Math.abs(newWeight - oldWeight) > this.config.adaptationThreshold) {
        changed = true;
      }

      this.modelWeights.set(type, record.weight);
    }

    if (changed) {
      this.stats.adaptationCount++;
    }
  }

  /**
   * Predict success probability of a signal
   * Returns: { predictedSuccess (0-1), confidence, reasoning }
   */
  predictSignalSuccess(signalType, marketRegime, indicators) {
    const baseRecord = this.signalDatabase.get(signalType);
    
    if (!baseRecord) {
      return {
        predictedSuccess: 0.5,
        confidence: 0.1,
        reasoning: 'Unknown signal type',
        anomaly: true
      };
    }

    // If insufficient data, use historical weight as prior
    if (baseRecord.totalCount < this.config.minSamples) {
      return {
        predictedSuccess: baseRecord.weight,
        confidence: 0.3 + (baseRecord.totalCount / this.config.minSamples) * 0.4,
        reasoning: 'Insufficient samples, using initial estimate',
        anomaly: false
      };
    }

    // Calculate base prediction from signal performance
    let prediction = baseRecord.winRate;
    let confidence = 0.7;

    // Apply regime-specific adjustment
    if (marketRegime && this.regimeDatabase.has(marketRegime)) {
      const regimeData = this.regimeDatabase.get(marketRegime).get(signalType);
      if (regimeData && regimeData.trades.length > this.config.minSamples) {
        prediction = (prediction * 0.6) + (regimeData.winRate * 0.4);
        confidence += 0.15;
      }
    }

    // Boost prediction if profit factor is strong
    if (baseRecord.profitFactor > 1.3) {
      prediction += 0.1;
      confidence += 0.1;
    }

    // Penalty if profit factor is weak
    if (baseRecord.profitFactor < 0.8) {
      prediction -= 0.15;
      confidence -= 0.05;
    }

    // Detect anomalies (unusual performance)
    const anomaly = this.detectAnomaly(baseRecord);

    return {
      predictedSuccess: Math.min(Math.max(prediction, 0), 1),
      confidence: Math.min(confidence, 1),
      weight: baseRecord.weight,
      winRate: baseRecord.winRate,
      profitFactor: baseRecord.profitFactor,
      reasoning: this.generateReasoning(signalType, baseRecord),
      anomaly,
      sampleSize: baseRecord.totalCount
    };
  }

  /**
   * Generate human-readable reasoning for prediction
   */
  generateReasoning(signalType, record) {
    const winRate = (record.winRate * 100).toFixed(1);
    const pf = record.profitFactor.toFixed(2);

    if (record.totalCount < 5) {
      return `Early learning phase (${record.totalCount} samples)`;
    }

    if (record.profitFactor > 1.5) {
      return `Strong performer: ${winRate}% win rate, ${pf} PF`;
    }

    if (record.winRate > 0.6) {
      return `Reliable signal: ${winRate}% win rate`;
    }

    if (record.profitFactor < 0.8) {
      return `Warning: Weak profit factor (${pf})`;
    }

    return `Mixed performance: ${winRate}% wins, ${pf} PF`;
  }

  /**
   * Detect anomalous signals
   */
  detectAnomaly(record) {
    if (record.totalCount < 5) return false;

    // Recent performance dramatically different from historical
    const recentTrades = record.trades.slice(-10);
    const recentWins = recentTrades.filter(t => t.outcome === 'win').length;
    const recentWinRate = recentWins / recentTrades.length;

    const deviation = Math.abs(recentWinRate - record.winRate);
    return deviation > 0.3; // More than 30% deviation is anomalous
  }

  /**
   * Get top performing signals
   */
  getTopSignals(limit = 5) {
    const sorted = Array.from(this.signalDatabase.values())
      .filter(r => r.totalCount >= this.config.minSamples)
      .sort((a, b) => b.winRate - a.winRate)
      .slice(0, limit);

    return sorted.map(r => ({
      type: r.type,
      winRate: (r.winRate * 100).toFixed(1),
      profitFactor: r.profitFactor.toFixed(2),
      totalTrades: r.totalCount,
      avgWin: r.avgWin.toFixed(4),
      avgLoss: r.avgLoss.toFixed(4)
    }));
  }

  /**
   * Get bottom performing signals
   */
  getBottomSignals(limit = 5) {
    const sorted = Array.from(this.signalDatabase.values())
      .filter(r => r.totalCount >= this.config.minSamples)
      .sort((a, b) => a.winRate - b.winRate)
      .slice(0, limit);

    return sorted.map(r => ({
      type: r.type,
      winRate: (r.winRate * 100).toFixed(1),
      profitFactor: r.profitFactor.toFixed(2),
      totalTrades: r.totalCount,
      avgWin: r.avgWin.toFixed(4),
      avgLoss: r.avgLoss.toFixed(4)
    }));
  }

  /**
   * Get overall system statistics
   */
  getSystemStats() {
    const totalTrades = this.stats.totalSuccessfulTrades + this.stats.totalFailedTrades;
    const accuracy = totalTrades === 0 ? 0 : this.stats.totalSuccessfulTrades / totalTrades;

    // Calculate profit factor across all trades
    let totalProfit = 0;
    let totalLoss = 0;

    for (const record of this.signalDatabase.values()) {
      totalProfit += record.totalProfit;
      totalLoss += record.totalLoss;
    }

    const profitFactor = totalLoss === 0 ? (totalProfit > 0 ? 999 : 0) : totalProfit / totalLoss;

    return {
      totalSignalsProcessed: this.stats.totalSignalsProcessed,
      totalTrades,
      successfulTrades: this.stats.totalSuccessfulTrades,
      failedTrades: this.stats.totalFailedTrades,
      neutralTrades: this.stats.totalNeutralTrades,
      accuracy: (accuracy * 100).toFixed(1),
      profitFactor: profitFactor.toFixed(2),
      totalProfit: totalProfit.toFixed(2),
      adaptationCount: this.stats.adaptationCount,
      lastUpdate: new Date(this.stats.lastUpdate).toLocaleTimeString()
    };
  }

  /**
   * Export model for persistence
   */
  exportModel() {
    const exported = {
      timestamp: Date.now(),
      version: '1.0',
      signalDatabase: {},
      stats: this.stats,
      regimeDatabase: {}
    };

    // Export signal database
    for (const [key, value] of this.signalDatabase.entries()) {
      exported.signalDatabase[key] = {
        totalCount: value.totalCount,
        wins: value.wins,
        losses: value.losses,
        totalProfit: value.totalProfit,
        totalLoss: value.totalLoss,
        weight: value.weight
      };
    }

    // Export regime database
    for (const [regime, data] of this.regimeDatabase.entries()) {
      exported.regimeDatabase[regime] = {};
      for (const [signalType, regimeStats] of data.entries()) {
        exported.regimeDatabase[regime][signalType] = {
          wins: regimeStats.wins,
          losses: regimeStats.losses,
          totalProfit: regimeStats.totalProfit,
          winRate: regimeStats.winRate
        };
      }
    }

    return exported;
  }

  /**
   * Import model
   */
  importModel(exported) {
    try {
      if (exported.signalDatabase) {
        for (const [key, data] of Object.entries(exported.signalDatabase)) {
          const record = this.signalDatabase.get(key);
          if (record) {
            record.totalCount = data.totalCount;
            record.wins = data.wins;
            record.losses = data.losses;
            record.totalProfit = data.totalProfit;
            record.totalLoss = data.totalLoss;
            record.weight = data.weight;
            this.updatePerformanceMetrics(key);
          }
        }
      }

      if (exported.stats) {
        this.stats = { ...this.stats, ...exported.stats };
      }

      return true;
    } catch (error) {
      console.error('[🧠 ML Predictor] Import error:', error);
      return false;
    }
  }

  /**
   * Reset learning
   */
  resetLearning() {
    this.initialize();
    this.stats = {
      totalSignalsProcessed: 0,
      totalSuccessfulTrades: 0,
      totalFailedTrades: 0,
      totalNeutralTrades: 0,
      currentAccuracy: 0,
      profitFactor: 1.0,
      sharpeRatio: 0,
      adaptationCount: 0,
      lastUpdate: Date.now()
    };
  }
}