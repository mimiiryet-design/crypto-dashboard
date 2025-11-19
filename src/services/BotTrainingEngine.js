/**
 * Bot Training Engine
 * Trains bot from historical balance/trade data
 * Optimizes strategies and position sizing based on past performance
 */

export class BotTrainingEngine {
  constructor(balanceHistoryManager, performanceTracker) {
    this.balanceHistoryManager = balanceHistoryManager;
    this.performanceTracker = performanceTracker;
    this.debug = false;
    
    // Training configuration
    this.config = {
      minTradesForAnalysis: 10,
      minDaysForAnalysis: 5,
      profitThreshold: 0.02, // 2% minimum for "good" trade
      winRateThreshold: 0.55, // 55% for profitable signal
    };

    // Training results
    this.training = {
      trainingStartTime: null,
      trainingEndTime: null,
      trainessDuration: 0,
      analysisComplete: false,
      recommendations: [],
      signalOptimization: {},
      positionSizingOptimization: {},
    };

    // Historical patterns
    this.patterns = {
      bestTradingHours: [],
      bestTradingDays: [],
      profitableSignals: [],
      unprofitableSignals: [],
      timeframePerformance: {},
    };
  }

  /**
   * Set debug mode
   */
  setDebug(debug) {
    this.debug = debug;
  }

  /**
   * Run full training analysis
   */
  async trainBot() {
    try {
      this.training.trainingStartTime = new Date();
      console.log('[BotTrainingEngine] 🤖 Starting bot training...');

      // Validate data
      const validation = this.validateTrainingData();
      if (!validation.isValid) {
        console.warn('[BotTrainingEngine] ⚠️ Training data validation failed:', validation.errors);
        return {
          success: false,
          errors: validation.errors
        };
      }

      // Analyze balance history
      await this.analyzeBalanceHistory();

      // Analyze signal performance
      await this.analyzeSignalPerformance();

      // Analyze time patterns
      await this.analyzeTimePatterns();

      // Generate recommendations
      this.generateRecommendations();

      // Optimize parameters
      this.optimizeParameters();

      this.training.trainingEndTime = new Date();
      this.training.trainessDuration = 
        (this.training.trainingEndTime - this.training.trainingStartTime) / 1000;
      this.training.analysisComplete = true;

      console.log('[BotTrainingEngine] ✅ Training complete in ' + 
        this.training.trainessDuration.toFixed(1) + 's');

      return {
        success: true,
        training: this.training,
        patterns: this.patterns,
        summary: this.getTrainingSummary()
      };

    } catch (error) {
      console.error('[BotTrainingEngine] Error during training:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Validate training data
   */
  validateTrainingData() {
    const errors = [];

    if (!this.balanceHistoryManager || this.balanceHistoryManager.history.length === 0) {
      errors.push('No balance history available');
    }

    if (!this.performanceTracker) {
      errors.push('No performance tracker available');
    } else {
      const tradeCount = this.performanceTracker.allTrades?.length || 0;
      if (tradeCount < this.config.minTradesForAnalysis) {
        errors.push(`Minimum ${this.config.minTradesForAnalysis} trades required (found ${tradeCount})`);
      }
    }

    const history = this.balanceHistoryManager?.history || [];
    const span = history.length > 0
      ? (history[history.length - 1].timestampMs - history[0].timestampMs) / (1000 * 60 * 60 * 24)
      : 0;

    if (span < this.config.minDaysForAnalysis) {
      errors.push(`Minimum ${this.config.minDaysForAnalysis} days data required (found ${span.toFixed(1)})`);
    }

    return {
      isValid: errors.length === 0,
      errors: errors,
      tradeCount: this.performanceTracker?.allTrades?.length || 0,
      daySpan: span.toFixed(1)
    };
  }

  /**
   * Analyze balance history
   */
  async analyzeBalanceHistory() {
    const analysis = this.balanceHistoryManager.getAnalysis();
    const daily = this.balanceHistoryManager.getDailyReturns();

    if (this.debug) {
      console.log('[BotTrainingEngine] Analyzing balance history...');
      console.log('  Win Rate:', analysis.winRate + '%');
      console.log('  Profit Factor:', analysis.profitFactor);
      console.log('  Max Consecutive Wins:', analysis.maxConsecutiveWins);
    }

    // Analyze daily performance patterns
    let bestDay = null;
    let worstDay = null;
    let avgDailyChange = 0;

    for (const [date, data] of Object.entries(daily)) {
      avgDailyChange += data.change;

      if (!bestDay || data.change > bestDay.change) {
        bestDay = { date, ...data };
      }
      if (!worstDay || data.change < worstDay.change) {
        worstDay = { date, ...data };
      }
    }

    avgDailyChange /= Object.keys(daily).length;

    this.training.recommendations.push({
      category: 'Performance',
      finding: `Average daily change: ${avgDailyChange.toFixed(2)}`,
      recommendation: avgDailyChange > 0
        ? 'Increase position size - strategy is profitable'
        : 'Review position sizing - strategy needs improvement'
    });
  }

  /**
   * Analyze signal performance
   */
  async analyzeSignalPerformance() {
    if (!this.performanceTracker) return;

    const trades = this.performanceTracker.allTrades || [];
    if (trades.length === 0) return;

    // Group by signal
    const signalStats = {};

    for (const trade of trades) {
      const signal = trade.signal || 'UNKNOWN';
      
      if (!signalStats[signal]) {
        signalStats[signal] = {
          signal: signal,
          total: 0,
          wins: 0,
          losses: 0,
          totalPnL: 0,
          avgProfit: 0,
          winRate: 0,
          profitFactor: 0
        };
      }

      signalStats[signal].total++;
      if (trade.pnl > this.config.profitThreshold) {
        signalStats[signal].wins++;
      } else if (trade.pnl < -this.config.profitThreshold) {
        signalStats[signal].losses++;
      }
      signalStats[signal].totalPnL += trade.pnl;
    }

    // Classify signals
    for (const [signal, stats] of Object.entries(signalStats)) {
      stats.winRate = stats.total > 0 ? (stats.wins / stats.total) * 100 : 0;
      stats.avgProfit = stats.total > 0 ? stats.totalPnL / stats.total : 0;

      if (stats.winRate >= this.config.winRateThreshold * 100) {
        this.patterns.profitableSignals.push({
          signal: signal,
          ...stats
        });
      } else {
        this.patterns.unprofitableSignals.push({
          signal: signal,
          ...stats
        });
      }
    }

    this.patterns.signalOptimization = signalStats;

    if (this.debug) {
      console.log('[BotTrainingEngine] Signal analysis complete');
      console.log('  Profitable signals:', this.patterns.profitableSignals.length);
      console.log('  Unprofitable signals:', this.patterns.unprofitableSignals.length);
    }
  }

  /**
   * Analyze time patterns
   */
  async analyzeTimePatterns() {
    if (!this.performanceTracker) return;

    const trades = this.performanceTracker.allTrades || [];
    if (trades.length === 0) return;

    // Analyze by hour of day
    const hourStats = {};
    const dayStats = {};

    for (const trade of trades) {
      const date = new Date(trade.timestamp);
      const hour = date.getHours();
      const day = date.getDay(); // 0 = Sunday, 6 = Saturday

      // Hour analysis
      if (!hourStats[hour]) {
        hourStats[hour] = { wins: 0, losses: 0, total: 0 };
      }
      hourStats[hour].total++;
      if (trade.pnl > 0) hourStats[hour].wins++;
      else if (trade.pnl < 0) hourStats[hour].losses++;

      // Day analysis
      if (!dayStats[day]) {
        dayStats[day] = { wins: 0, losses: 0, total: 0 };
      }
      dayStats[day].total++;
      if (trade.pnl > 0) dayStats[day].wins++;
      else if (trade.pnl < 0) dayStats[day].losses++;
    }

    // Find best/worst hours
    this.patterns.bestTradingHours = Object.entries(hourStats)
      .map(([hour, stats]) => ({
        hour: parseInt(hour),
        winRate: (stats.wins / stats.total * 100).toFixed(1),
        trades: stats.total
      }))
      .sort((a, b) => b.winRate - a.winRate)
      .slice(0, 5);

    // Find best/worst days
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    this.patterns.bestTradingDays = Object.entries(dayStats)
      .map(([day, stats]) => ({
        day: dayNames[parseInt(day)],
        dayNum: parseInt(day),
        winRate: (stats.wins / stats.total * 100).toFixed(1),
        trades: stats.total
      }))
      .sort((a, b) => b.winRate - a.winRate);

    if (this.debug) {
      console.log('[BotTrainingEngine] Time pattern analysis complete');
      console.log('  Best trading hours:', this.patterns.bestTradingHours.length);
    }
  }

  /**
   * Generate recommendations
   */
  generateRecommendations() {
    // Signal recommendations
    if (this.patterns.profitableSignals.length > 0) {
      this.training.recommendations.push({
        category: 'Signals',
        finding: `${this.patterns.profitableSignals.length} profitable signals identified`,
        recommendation: 'Focus trading on these high-confidence signals',
        signals: this.patterns.profitableSignals.map(s => s.signal)
      });
    }

    if (this.patterns.unprofitableSignals.length > 0) {
      this.training.recommendations.push({
        category: 'Signals',
        finding: `${this.patterns.unprofitableSignals.length} unprofitable signals identified`,
        recommendation: 'Skip or reduce position sizing for these signals',
        signals: this.patterns.unprofitableSignals.map(s => s.signal)
      });
    }

    // Time-based recommendations
    if (this.patterns.bestTradingHours.length > 0) {
      const topHour = this.patterns.bestTradingHours[0];
      this.training.recommendations.push({
        category: 'Timing',
        finding: `Best trading hour: ${topHour.hour}:00 (${topHour.winRate}% win rate)`,
        recommendation: 'Concentrate trading during peak hours'
      });
    }

    if (this.patterns.bestTradingDays.length > 0) {
      const topDay = this.patterns.bestTradingDays[0];
      this.training.recommendations.push({
        category: 'Timing',
        finding: `Best trading day: ${topDay.day} (${topDay.winRate}% win rate)`,
        recommendation: 'Increase position size on best trading days'
      });
    }
  }

  /**
   * Optimize parameters
   */
  optimizeParameters() {
    const analysis = this.balanceHistoryManager.getAnalysis();

    // Optimize position sizing
    const profitFactor = parseFloat(analysis.profitFactor);
    let positionMultiplier = 1.0;

    if (profitFactor > 2) {
      positionMultiplier = 1.5; // Increase by 50%
    } else if (profitFactor > 1.5) {
      positionMultiplier = 1.2; // Increase by 20%
    } else if (profitFactor > 1) {
      positionMultiplier = 1.0; // Keep current
    } else if (profitFactor > 0.8) {
      positionMultiplier = 0.8; // Reduce by 20%
    } else {
      positionMultiplier = 0.5; // Reduce by 50%
    }

    this.training.positionSizingOptimization = {
      currentProfitFactor: profitFactor,
      recommendation: `Position size multiplier: ${positionMultiplier}x`,
      rationale: this.getPositionSizingRationale(profitFactor)
    };
  }

  /**
   * Get position sizing rationale
   */
  getPositionSizingRationale(profitFactor) {
    if (profitFactor > 2) return 'Strategy is highly profitable, can increase risk';
    if (profitFactor > 1.5) return 'Strategy is profitable, can slightly increase risk';
    if (profitFactor > 1) return 'Strategy is marginally profitable, keep current sizing';
    if (profitFactor > 0.8) return 'Strategy has mixed results, reduce position size';
    return 'Strategy is unprofitable, significantly reduce position size';
  }

  /**
   * Get training summary
   */
  getTrainingSummary() {
    return {
      analysisComplete: this.training.analysisComplete,
      trainingDuration: this.training.trainessDuration,
      totalRecommendations: this.training.recommendations.length,
      profitableSignals: this.patterns.profitableSignals.length,
      unprofitableSignals: this.patterns.unprofitableSignals.length,
      bestTradingHours: this.patterns.bestTradingHours.length,
      bestTradingDays: this.patterns.bestTradingDays.length,
      nextSteps: [
        '1. Review recommendations in console',
        '2. Update position sizing strategy',
        '3. Filter unprofitable signals',
        '4. Run backtesting with optimized parameters',
        '5. Deploy to live trading'
      ]
    };
  }

  /**
   * Export training results
   */
  exportTrainingResults() {
    return {
      training: this.training,
      patterns: this.patterns,
      recommendations: this.training.recommendations,
      summary: this.getTrainingSummary(),
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Get recommendations as readable text
   */
  getRecommendationsText() {
    let text = '=== BOT TRAINING RECOMMENDATIONS ===\n\n';

    for (const rec of this.training.recommendations) {
      text += `📊 ${rec.category}\n`;
      text += `   Finding: ${rec.finding}\n`;
      text += `   Recommendation: ${rec.recommendation}\n\n`;
    }

    text += '=== POSITION SIZING OPTIMIZATION ===\n';
    text += `${this.training.positionSizingOptimization.recommendation}\n`;
    text += `Rationale: ${this.training.positionSizingOptimization.rationale}\n`;

    return text;
  }
}

export default BotTrainingEngine;