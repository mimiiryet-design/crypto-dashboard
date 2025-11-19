/**
 * ⚡ INFINITE MONITOR BACKTESTING ENGINE ⚡
 * 
 * Backtests Infinite Monitor signals against historical data
 * Validates signal quality and provides performance insights
 */

export class InfiniteMonitorBacktestingEngine {
  constructor() {
    this.backtests = [];
    this.currentBacktest = null;
    console.log('✅ [InfiniteMonitorBacktestingEngine] Initialized');
  }

  /**
   * Run backtest on signals with historical data
   */
  async runBacktest(signals, historicalData, options = {}) {
    const {
      entryOffset = 1, // bars after signal
      exitOffset = 10, // bars to hold
      slippage = 0.001 // 0.1% slippage
    } = options;

    if (!signals || signals.length === 0) {
      console.warn('⚠️ No signals to backtest');
      return null;
    }

    if (!historicalData || historicalData.length < exitOffset + 10) {
      console.warn('⚠️ Insufficient historical data for backtest');
      return null;
    }

    const backtest = {
      id: `bt_${Date.now()}`,
      startTime: Date.now(),
      signals: [],
      statistics: {
        totalSignals: 0,
        winningTrades: 0,
        losingTrades: 0,
        totalPnL: 0,
        winRate: 0,
        averageWin: 0,
        averageLoss: 0,
        profitFactor: 0,
        maxDrawdown: 0,
        sharpeRatio: 0
      },
      priceHistory: historicalData
    };

    // Process each signal
    for (const signal of signals) {
      const signalIndex = historicalData.findIndex(d => Math.abs(d.timestamp - signal.timestamp) < 60000); // 1-minute tolerance

      if (signalIndex === -1 || signalIndex + exitOffset >= historicalData.length) {
        continue;
      }

      // Entry price (with slippage)
      const entryCandle = historicalData[signalIndex + entryOffset];
      const entryPrice = signal.direction === 'BUY'
        ? entryCandle.close * (1 + slippage)
        : entryCandle.close * (1 - slippage);

      // Exit price
      const exitCandle = historicalData[signalIndex + entryOffset + exitOffset];
      const exitPrice = signal.direction === 'BUY'
        ? exitCandle.close * (1 - slippage)
        : exitCandle.close * (1 + slippage);

      // Calculate PnL
      const pnl = signal.direction === 'BUY'
        ? (exitPrice - entryPrice) / entryPrice * 100
        : (entryPrice - exitPrice) / entryPrice * 100;

      const trade = {
        signalIndex,
        entryTime: entryCandle.timestamp,
        exitTime: exitCandle.timestamp,
        entryPrice,
        exitPrice,
        pnl,
        outcome: pnl > 0 ? 'win' : 'loss',
        confidenceMet: signal.confidence >= 0.65,
        signal
      };

      backtest.signals.push(trade);
      backtest.statistics.totalSignals++;

      if (pnl > 0) {
        backtest.statistics.winningTrades++;
        backtest.statistics.averageWin += pnl;
      } else {
        backtest.statistics.losingTrades++;
        backtest.statistics.averageLoss += Math.abs(pnl);
      }

      backtest.statistics.totalPnL += pnl;
    }

    // Calculate final statistics
    if (backtest.statistics.winningTrades > 0) {
      backtest.statistics.averageWin /= backtest.statistics.winningTrades;
    }

    if (backtest.statistics.losingTrades > 0) {
      backtest.statistics.averageLoss /= backtest.statistics.losingTrades;
    }

    if (backtest.statistics.totalSignals > 0) {
      backtest.statistics.winRate = (
        backtest.statistics.winningTrades / backtest.statistics.totalSignals * 100
      ).toFixed(2);
    }

    if (backtest.statistics.averageLoss > 0) {
      backtest.statistics.profitFactor = (
        backtest.statistics.averageWin / backtest.statistics.averageLoss
      ).toFixed(2);
    }

    backtest.statistics.maxDrawdown = this.calculateMaxDrawdown(backtest);
    backtest.statistics.sharpeRatio = this.calculateSharpeRatio(backtest);

    this.backtests.push(backtest);
    this.currentBacktest = backtest;

    console.log('📊 [BacktestEngine] Backtest completed:', {
      signals: backtest.statistics.totalSignals,
      winRate: backtest.statistics.winRate,
      totalPnL: backtest.statistics.totalPnL.toFixed(2),
      profitFactor: backtest.statistics.profitFactor
    });

    return backtest;
  }

  /**
   * Calculate maximum drawdown
   */
  calculateMaxDrawdown(backtest) {
    let cumulative = 0;
    let peak = 0;
    let maxDD = 0;

    for (const trade of backtest.signals) {
      cumulative += trade.pnl;
      if (cumulative > peak) {
        peak = cumulative;
      }
      const dd = peak - cumulative;
      if (dd > maxDD) {
        maxDD = dd;
      }
    }

    return maxDD.toFixed(2);
  }

  /**
   * Calculate Sharpe ratio
   */
  calculateSharpeRatio(backtest) {
    if (backtest.signals.length < 2) return 0;

    const returns = backtest.signals.map(t => t.pnl);
    const mean = returns.reduce((a, b) => a + b) / returns.length;
    const variance = returns.reduce((a, b) => a + Math.pow(b - mean, 2)) / returns.length;
    const stdDev = Math.sqrt(variance);

    if (stdDev === 0) return 0;

    // Assuming 252 trading days per year and daily returns
    const sharpeRatio = (mean / stdDev) * Math.sqrt(252);
    return sharpeRatio.toFixed(2);
  }

  /**
   * Compare two backtests
   */
  compareBacktests(backtest1Id, backtest2Id) {
    const bt1 = this.backtests.find(b => b.id === backtest1Id);
    const bt2 = this.backtests.find(b => b.id === backtest2Id);

    if (!bt1 || !bt2) return null;

    return {
      winRateDiff: (parseFloat(bt1.statistics.winRate) - parseFloat(bt2.statistics.winRate)).toFixed(2),
      pnlDiff: (bt1.statistics.totalPnL - bt2.statistics.totalPnL).toFixed(2),
      profitFactorDiff: (parseFloat(bt1.statistics.profitFactor) - parseFloat(bt2.statistics.profitFactor)).toFixed(2),
      sharpeRatioDiff: (parseFloat(bt1.statistics.sharpeRatio) - parseFloat(bt2.statistics.sharpeRatio)).toFixed(2),
      winner: bt1.statistics.totalPnL > bt2.statistics.totalPnL ? 'backtest1' : 'backtest2'
    };
  }

  /**
   * Get backtest by ID
   */
  getBacktest(id) {
    return this.backtests.find(b => b.id === id);
  }

  /**
   * Get all backtests
   */
  getAllBacktests() {
    return this.backtests.sort((a, b) => b.startTime - a.startTime);
  }

  /**
   * Delete backtest
   */
  deleteBacktest(id) {
    this.backtests = this.backtests.filter(b => b.id !== id);
    if (this.currentBacktest?.id === id) {
      this.currentBacktest = null;
    }
  }

  /**
   * Get performance by confidence threshold
   */
  getPerformanceByConfidence(backtest = this.currentBacktest) {
    if (!backtest) return null;

    const thresholds = [0.5, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9];
    const results = [];

    for (const threshold of thresholds) {
      const filteredTrades = backtest.signals.filter(t => t.signal.confidence >= threshold);
      if (filteredTrades.length === 0) continue;

      const wins = filteredTrades.filter(t => t.outcome === 'win').length;
      const losses = filteredTrades.filter(t => t.outcome === 'loss').length;
      const totalPnL = filteredTrades.reduce((sum, t) => sum + t.pnl, 0);

      results.push({
        confidenceThreshold: (threshold * 100).toFixed(0),
        totalTrades: filteredTrades.length,
        winRate: (wins / filteredTrades.length * 100).toFixed(2),
        totalPnL: totalPnL.toFixed(2),
        avgPnL: (totalPnL / filteredTrades.length).toFixed(4)
      });
    }

    return results;
  }

  /**
   * Export backtest results
   */
  exportBacktest(backtestId, format = 'json') {
    const backtest = this.getBacktest(backtestId);
    if (!backtest) return null;

    if (format === 'json') {
      return JSON.stringify({
        id: backtest.id,
        timestamp: new Date(backtest.startTime).toISOString(),
        statistics: backtest.statistics,
        trades: backtest.signals.map(s => ({
          entryPrice: s.entryPrice.toFixed(8),
          exitPrice: s.exitPrice.toFixed(8),
          pnl: s.pnl.toFixed(4),
          outcome: s.outcome,
          confidence: s.signal.confidence.toFixed(2)
        }))
      }, null, 2);
    }

    if (format === 'csv') {
      let csv = 'EntryPrice,ExitPrice,PnL,Outcome,Confidence,Direction\n';
      csv += backtest.signals.map(s => 
        `${s.entryPrice.toFixed(8)},${s.exitPrice.toFixed(8)},${s.pnl.toFixed(4)},${s.outcome},${s.signal.confidence.toFixed(2)},${s.signal.direction}`
      ).join('\n');
      return csv;
    }

    return null;
  }

  /**
   * Clear old backtests
   */
  clearOldBacktests(keepLast = 50) {
    if (this.backtests.length > keepLast) {
      this.backtests = this.backtests.sort((a, b) => b.startTime - a.startTime).slice(0, keepLast);
      console.log(`🗑️ Cleared old backtests, keeping ${keepLast}`);
    }
  }
}

// Singleton instance
let backtestInstance = null;

export function getBacktestingEngine() {
  if (!backtestInstance) {
    backtestInstance = new InfiniteMonitorBacktestingEngine();
  }
  return backtestInstance;
}