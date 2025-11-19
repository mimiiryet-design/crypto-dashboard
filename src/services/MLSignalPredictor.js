/**
 * ML Signal Predictor - Learns which signals work best in real-time
 * 
 * Features:
 * - Tracks win/loss rates for each signal type
 * - Learns signal combinations that work best together
 * - Adapts to changing market conditions
 * - Predicts trade success before execution
 * - Personalizes signal generation based on trading profile
 */

export class MLSignalPredictor {
  constructor(maxHistorySize = 500) {
    this.maxHistorySize = maxHistorySize;
    this.tradeHistory = [];
    
    // Per-signal-type performance
    this.signalPerformance = {};
    
    // Signal combinations that work together
    this.combinationPatterns = new Map();
    
    // Market regime detection
    this.marketRegimes = {
      trending_up: { winRate: 0.50, sampleSize: 0 },
      trending_down: { winRate: 0.50, sampleSize: 0 },
      ranging: { winRate: 0.50, sampleSize: 0 }
    };
    
    // Time-based patterns
    this.timeBasedPerformance = {};
    
    // Current predicted win rate
    this.predictedWinRate = 0.50;
  }

  /**
   * Record a trade result for ML learning
   */
  recordTrade(signal, result, metadata = {}) {
    const tradeRecord = {
      timestamp: Date.now(),
      signalType: signal.type,
      signalDirection: signal.direction,
      confidence: signal.confidence,
      wasWin: result.wasWin,
      pnl: result.pnl || 0,
      entryPrice: result.entryPrice,
      exitPrice: result.exitPrice,
      holdTime: result.holdTime || 0,
      marketRegime: metadata.marketRegime || 'unknown',
      volatility: metadata.volatility || 0,
      volume: metadata.volume || 0,
      hour: new Date().getHours(),
      dayOfWeek: new Date().getDay()
    };

    this.tradeHistory.push(tradeRecord);

    // Keep history size manageable
    if (this.tradeHistory.length > this.maxHistorySize) {
      this.tradeHistory.shift();
    }

    // Update learning models
    this.updateSignalPerformance(tradeRecord);
    this.updateCombinationPatterns(tradeRecord);
    this.updateMarketRegimes(tradeRecord);
    this.updateTimeBasedPatterns(tradeRecord);

    return {
      learned: true,
      totalTrades: this.tradeHistory.length,
      winRate: this.getOverallWinRate()
    };
  }

  /**
   * Predict success rate for a signal BEFORE execution
   */
  predictSignalSuccess(signal, marketContext = {}) {
    let prediction = {
      expectedWinRate: 0.50,
      confidence: 0.5,
      reasoning: [],
      recommendation: 'NEUTRAL',
      factors: {}
    };

    // Factor 1: Historical signal type performance
    const signalTypePerf = this.signalPerformance[signal.type];
    if (signalTypePerf && signalTypePerf.trades > 5) {
      prediction.factors.signalTypeWinRate = signalTypePerf.winRate;
      prediction.expectedWinRate += (signalTypePerf.winRate - 0.50) * 0.3;
      prediction.confidence += 0.2;
      
      if (signalTypePerf.winRate > 0.55) {
        prediction.reasoning.push(`Signal type "${signal.type}" has ${(signalTypePerf.winRate * 100).toFixed(1)}% win rate`);
      }
    }

    // Factor 2: Market regime alignment
    const regime = marketContext.regime || 'unknown';
    if (this.marketRegimes[regime] && this.marketRegimes[regime].sampleSize > 10) {
      const regimeWinRate = this.marketRegimes[regime].winRate;
      prediction.factors.marketRegimeWinRate = regimeWinRate;
      prediction.expectedWinRate += (regimeWinRate - 0.50) * 0.2;
      prediction.confidence += 0.1;
    }

    // Factor 3: Time of day performance
    const hour = new Date().getHours();
    const timeKey = `hour_${hour}`;
    if (this.timeBasedPerformance[timeKey] && this.timeBasedPerformance[timeKey].trades > 5) {
      const timeWinRate = this.timeBasedPerformance[timeKey].winRate;
      prediction.factors.timeOfDayWinRate = timeWinRate;
      prediction.expectedWinRate += (timeWinRate - 0.50) * 0.15;
      prediction.confidence += 0.1;
    }

    // Factor 4: Current volatility alignment
    if (marketContext.volatility) {
      prediction.factors.volatility = marketContext.volatility;
      // High volatility signals might perform differently
      if (marketContext.volatility > 2.0 && signal.type === 'stochastic_oversold') {
        prediction.expectedWinRate += 0.05;
        prediction.reasoning.push('High volatility favors mean reversion signals');
      }
    }

    // Clamp win rate between 0.40 and 0.70
    prediction.expectedWinRate = Math.max(0.40, Math.min(0.70, prediction.expectedWinRate));

    // Determine recommendation
    if (prediction.expectedWinRate > 0.58) {
      prediction.recommendation = 'STRONG_BUY';
    } else if (prediction.expectedWinRate > 0.55) {
      prediction.recommendation = 'BUY';
    } else if (prediction.expectedWinRate < 0.45) {
      prediction.recommendation = 'SELL';
    } else {
      prediction.recommendation = 'NEUTRAL';
    }

    prediction.expectedWinRate = Math.round(prediction.expectedWinRate * 10000) / 10000;
    prediction.confidence = Math.round(prediction.confidence * 100);

    return prediction;
  }

  /**
   * Get best performing signal types
   */
  getBestSignalTypes(limit = 5) {
    const sorted = Object.entries(this.signalPerformance)
      .filter(([_, perf]) => perf.trades >= 5)
      .sort((a, b) => b[1].winRate - a[1].winRate)
      .slice(0, limit);

    return sorted.map(([type, perf]) => ({
      type,
      winRate: (perf.winRate * 100).toFixed(1) + '%',
      trades: perf.trades,
      avgPnL: perf.avgPnL.toFixed(4),
      profitFactor: (perf.wins / Math.max(1, perf.losses)).toFixed(2)
    }));
  }

  /**
   * Get worst performing signal types
   */
  getWorstSignalTypes(limit = 5) {
    const sorted = Object.entries(this.signalPerformance)
      .filter(([_, perf]) => perf.trades >= 5)
      .sort((a, b) => a[1].winRate - b[1].winRate)
      .slice(0, limit);

    return sorted.map(([type, perf]) => ({
      type,
      winRate: (perf.winRate * 100).toFixed(1) + '%',
      trades: perf.trades,
      avgPnL: perf.avgPnL.toFixed(4),
      profitFactor: (perf.wins / Math.max(1, perf.losses)).toFixed(2)
    }));
  }

  /**
   * Get optimal signal combinations
   */
  getBestCombinations(limit = 10) {
    const sorted = Array.from(this.combinationPatterns.values())
      .sort((a, b) => b.winRate - a.winRate)
      .slice(0, limit);

    return sorted.map(combo => ({
      signals: combo.signals,
      winRate: (combo.winRate * 100).toFixed(1) + '%',
      occurrences: combo.count,
      totalPnL: combo.totalPnL.toFixed(2)
    }));
  }

  /**
   * Get market regime performance
   */
  getRegimePerformance() {
    return {
      trending_up: {
        winRate: (this.marketRegimes.trending_up.winRate * 100).toFixed(1) + '%',
        trades: this.marketRegimes.trending_up.sampleSize
      },
      trending_down: {
        winRate: (this.marketRegimes.trending_down.winRate * 100).toFixed(1) + '%',
        trades: this.marketRegimes.trending_down.sampleSize
      },
      ranging: {
        winRate: (this.marketRegimes.ranging.winRate * 100).toFixed(1) + '%',
        trades: this.marketRegimes.ranging.sampleSize
      }
    };
  }

  /**
   * Get time-of-day performance
   */
  getTimeOfDayPerformance() {
    const hours = {};
    for (let h = 0; h < 24; h++) {
      const key = `hour_${h}`;
      if (this.timeBasedPerformance[key]) {
        hours[h] = {
          winRate: (this.timeBasedPerformance[key].winRate * 100).toFixed(1) + '%',
          trades: this.timeBasedPerformance[key].trades
        };
      }
    }
    return hours;
  }

  /**
   * Get overall statistics
   */
  getStats() {
    return {
      totalTrades: this.tradeHistory.length,
      overallWinRate: (this.getOverallWinRate() * 100).toFixed(1) + '%',
      averagePnL: this.getAveragePnL().toFixed(6),
      profitFactor: this.getProfitFactor().toFixed(2),
      bestSignalType: this.getBestSignalTypes(1)[0]?.type || 'N/A',
      bestHour: this.getBestTradingHour(),
      bestRegime: this.getBestRegime()
    };
  }

  // ============================================
  // PRIVATE HELPER METHODS
  // ============================================

  updateSignalPerformance(trade) {
    const type = trade.signalType;

    if (!this.signalPerformance[type]) {
      this.signalPerformance[type] = {
        wins: 0,
        losses: 0,
        trades: 0,
        totalPnL: 0,
        avgPnL: 0,
        winRate: 0.50,
        buyWins: 0,
        buyLosses: 0,
        sellWins: 0,
        sellLosses: 0
      };
    }

    const perf = this.signalPerformance[type];
    perf.trades++;
    perf.totalPnL += trade.pnl;
    perf.avgPnL = perf.totalPnL / perf.trades;

    if (trade.wasWin) {
      perf.wins++;
      if (trade.signalDirection === 'buy') perf.buyWins++;
      else perf.sellWins++;
    } else {
      perf.losses++;
      if (trade.signalDirection === 'buy') perf.buyLosses++;
      else perf.sellLosses++;
    }

    perf.winRate = perf.wins / perf.trades;
  }

  updateCombinationPatterns(trade) {
    // Look for signal combinations in recent trades
    if (this.tradeHistory.length < 2) return;

    const recentTypes = this.tradeHistory
      .slice(-5)
      .map(t => t.signalType);

    const combo = recentTypes.sort().join('+');

    if (!this.combinationPatterns.has(combo)) {
      this.combinationPatterns.set(combo, {
        signals: recentTypes,
        wins: 0,
        losses: 0,
        count: 0,
        totalPnL: 0,
        winRate: 0.50
      });
    }

    const pattern = this.combinationPatterns.get(combo);
    pattern.count++;
    pattern.totalPnL += trade.pnl;

    if (trade.wasWin) {
      pattern.wins++;
    } else {
      pattern.losses++;
    }

    pattern.winRate = pattern.wins / (pattern.wins + pattern.losses);
  }

  updateMarketRegimes(trade) {
    const regime = trade.marketRegime;
    if (!this.marketRegimes[regime]) return;

    const regimeData = this.marketRegimes[regime];
    const newWins = trade.wasWin ? 1 : 0;
    
    const totalTrades = regimeData.sampleSize + 1;
    regimeData.winRate = (regimeData.winRate * regimeData.sampleSize + newWins) / totalTrades;
    regimeData.sampleSize = totalTrades;
  }

  updateTimeBasedPatterns(trade) {
    const timeKey = `hour_${trade.hour}`;

    if (!this.timeBasedPerformance[timeKey]) {
      this.timeBasedPerformance[timeKey] = {
        wins: 0,
        losses: 0,
        trades: 0,
        winRate: 0.50
      };
    }

    const perf = this.timeBasedPerformance[timeKey];
    perf.trades++;

    if (trade.wasWin) {
      perf.wins++;
    } else {
      perf.losses++;
    }

    perf.winRate = perf.wins / perf.trades;
  }

  getOverallWinRate() {
    if (this.tradeHistory.length === 0) return 0.50;
    const wins = this.tradeHistory.filter(t => t.wasWin).length;
    return wins / this.tradeHistory.length;
  }

  getAveragePnL() {
    if (this.tradeHistory.length === 0) return 0;
    const totalPnL = this.tradeHistory.reduce((sum, t) => sum + t.pnl, 0);
    return totalPnL / this.tradeHistory.length;
  }

  getProfitFactor() {
    const wins = this.tradeHistory.filter(t => t.wasWin).length;
    const losses = this.tradeHistory.filter(t => !t.wasWin).length;
    return wins / Math.max(1, losses);
  }

  getBestTradingHour() {
    let bestHour = 0;
    let bestWinRate = 0;

    for (let h = 0; h < 24; h++) {
      const key = `hour_${h}`;
      if (this.timeBasedPerformance[key] && this.timeBasedPerformance[key].winRate > bestWinRate) {
        bestWinRate = this.timeBasedPerformance[key].winRate;
        bestHour = h;
      }
    }

    return bestHour;
  }

  getBestRegime() {
    let bestRegime = 'unknown';
    let bestWinRate = 0;

    Object.entries(this.marketRegimes).forEach(([regime, data]) => {
      if (data.winRate > bestWinRate && data.sampleSize > 5) {
        bestWinRate = data.winRate;
        bestRegime = regime;
      }
    });

    return bestRegime;
  }

  /**
   * Reset all learning (start fresh)
   */
  reset() {
    this.tradeHistory = [];
    this.signalPerformance = {};
    this.combinationPatterns.clear();
    this.marketRegimes = {
      trending_up: { winRate: 0.50, sampleSize: 0 },
      trending_down: { winRate: 0.50, sampleSize: 0 },
      ranging: { winRate: 0.50, sampleSize: 0 }
    };
    this.timeBasedPerformance = {};
  }
}