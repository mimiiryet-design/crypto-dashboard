/**
 * ⚡ INFINITE MONITOR SIGNAL LOGGER ⚡
 * 
 * Tracks all signals emitted by Infinite Monitor
 * Enables signal history, performance analysis, and learning
 * 
 * Features:
 * - Real-time signal logging
 * - Signal performance tracking
 * - Win/loss rate calculation
 * - Confidence threshold optimization
 * - Historical analysis
 * - Export capabilities
 */

export class InfiniteMonitorSignalLogger {
  constructor() {
    this.signals = [];
    this.signalResults = new Map(); // signal ID -> { entry, exit, pnl, outcome }
    this.statistics = {
      totalSignals: 0,
      successfulSignals: 0,
      failedSignals: 0,
      pendingSignals: 0,
      totalPnL: 0,
      winRate: 0,
      averageConfidence: 0,
      averageStrength: 0,
      bestTrade: null,
      worstTrade: null
    };

    this.loadFromLocalStorage();
    console.log('✅ [InfiniteMonitorSignalLogger] Initialized');
  }

  /**
   * Log a signal emission
   */
  logSignal(signal) {
    const signalRecord = {
      id: `sig_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      ...signal,
      status: 'pending', // pending, executing, completed, failed
      executedAt: null,
      result: null,
      trades: []
    };

    this.signals.push(signalRecord);
    this.statistics.totalSignals++;
    this.statistics.pendingSignals++;
    this.updateAverages();
    this.persistToLocalStorage();

    console.log(`📊 [SignalLogger] Signal logged:`, {
      symbol: signal.symbol,
      direction: signal.direction,
      confidence: signal.confidence,
      id: signalRecord.id
    });

    return signalRecord.id;
  }

  /**
   * Record signal execution
   */
  recordExecution(signalId, tradeData) {
    const signal = this.signals.find(s => s.id === signalId);
    if (!signal) return;

    signal.status = 'executing';
    signal.executedAt = Date.now();
    signal.trades.push(tradeData);

    this.persistToLocalStorage();

    console.log(`✅ [SignalLogger] Signal executed:`, { signalId, trades: signal.trades.length });
  }

  /**
   * Record signal result (win/loss)
   */
  recordResult(signalId, result) {
    const signal = this.signals.find(s => s.id === signalId);
    if (!signal) return;

    signal.status = result.outcome === 'win' ? 'completed' : result.outcome === 'loss' ? 'completed' : 'failed';
    signal.result = result;
    signal.pendingSignals = Math.max(0, this.statistics.pendingSignals - 1);

    // Update statistics
    if (result.outcome === 'win') {
      this.statistics.successfulSignals++;
      this.statistics.pendingSignals--;
      this.statistics.totalPnL += result.pnl || 0;
    } else if (result.outcome === 'loss') {
      this.statistics.failedSignals++;
      this.statistics.pendingSignals--;
      this.statistics.totalPnL -= result.loss || 0;
    }

    // Update best/worst trades
    const pnl = result.pnl !== undefined ? result.pnl : -result.loss || 0;
    if (!this.statistics.bestTrade || pnl > this.statistics.bestTrade.pnl) {
      this.statistics.bestTrade = { signalId, pnl, ...result };
    }
    if (!this.statistics.worstTrade || pnl < this.statistics.worstTrade.pnl) {
      this.statistics.worstTrade = { signalId, pnl, ...result };
    }

    this.updateAverages();
    this.persistToLocalStorage();

    console.log(`📈 [SignalLogger] Result recorded:`, { signalId, outcome: result.outcome, pnl: result.pnl });
  }

  /**
   * Update average statistics
   */
  updateAverages() {
    const total = this.statistics.totalSignals;
    if (total === 0) return;

    this.statistics.winRate = total > 0 
      ? ((this.statistics.successfulSignals / (this.statistics.successfulSignals + this.statistics.failedSignals || 1)) * 100).toFixed(2)
      : 0;

    const signals = this.signals.filter(s => s.status !== 'pending');
    if (signals.length > 0) {
      this.statistics.averageConfidence = (signals.reduce((sum, s) => sum + (s.confidence || 0), 0) / signals.length * 100).toFixed(2);
      this.statistics.averageStrength = (signals.reduce((sum, s) => sum + (s.strength || 0), 0) / signals.length * 100).toFixed(2);
    }
  }

  /**
   * Get signal history with filtering
   */
  getSignalHistory(options = {}) {
    let results = [...this.signals];

    // Filter by symbol
    if (options.symbol) {
      results = results.filter(s => s.symbol === options.symbol);
    }

    // Filter by direction
    if (options.direction) {
      results = results.filter(s => s.direction === options.direction);
    }

    // Filter by status
    if (options.status) {
      results = results.filter(s => s.status === options.status);
    }

    // Filter by confidence
    if (options.minConfidence) {
      results = results.filter(s => s.confidence >= options.minConfidence);
    }

    // Sort by timestamp descending
    results.sort((a, b) => b.timestamp - a.timestamp);

    // Limit results
    if (options.limit) {
      results = results.slice(0, options.limit);
    }

    return results;
  }

  /**
   * Get performance metrics by symbol
   */
  getSymbolPerformance(symbol) {
    const symbolSignals = this.signals.filter(s => s.symbol === symbol && s.status !== 'pending');
    
    const wins = symbolSignals.filter(s => s.result?.outcome === 'win').length;
    const losses = symbolSignals.filter(s => s.result?.outcome === 'loss').length;
    const total = wins + losses;

    return {
      symbol,
      totalSignals: total,
      wins,
      losses,
      winRate: total > 0 ? ((wins / total) * 100).toFixed(2) : 0,
      totalPnL: symbolSignals.reduce((sum, s) => sum + (s.result?.pnl || 0), 0),
      averageConfidence: total > 0 
        ? (symbolSignals.reduce((sum, s) => sum + (s.confidence || 0), 0) / total * 100).toFixed(2)
        : 0,
      signals: symbolSignals
    };
  }

  /**
   * Get performance by confidence threshold
   */
  getConfidenceAnalysis() {
    const thresholds = [0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95];
    
    return thresholds.map(threshold => {
      const signals = this.signals.filter(s => s.confidence >= threshold && s.status !== 'pending');
      const wins = signals.filter(s => s.result?.outcome === 'win').length;
      const losses = signals.filter(s => s.result?.outcome === 'loss').length;
      const total = wins + losses;

      return {
        threshold: (threshold * 100).toFixed(0),
        total,
        wins,
        losses,
        winRate: total > 0 ? ((wins / total) * 100).toFixed(2) : 0,
        avgPnL: total > 0 
          ? (signals.reduce((sum, s) => sum + (s.result?.pnl || 0), 0) / total).toFixed(2)
          : 0
      };
    });
  }

  /**
   * Clear old signals (keep last N)
   */
  clearOldSignals(keepLast = 1000) {
    if (this.signals.length > keepLast) {
      this.signals = this.signals.slice(-keepLast);
      this.persistToLocalStorage();
      console.log(`🗑️ [SignalLogger] Cleared old signals, keeping ${keepLast}`);
    }
  }

  /**
   * Export signals as JSON
   */
  exportSignals(format = 'json') {
    if (format === 'json') {
      return JSON.stringify({
        timestamp: new Date().toISOString(),
        statistics: this.statistics,
        signals: this.signals
      }, null, 2);
    }

    if (format === 'csv') {
      const headers = ['ID', 'Timestamp', 'Symbol', 'Direction', 'Confidence', 'Strength', 'Status', 'Result', 'PnL'];
      const rows = this.signals.map(s => [
        s.id,
        new Date(s.timestamp).toISOString(),
        s.symbol,
        s.direction,
        (s.confidence * 100).toFixed(2),
        (s.strength * 100).toFixed(2),
        s.status,
        s.result?.outcome || 'pending',
        s.result?.pnl || 0
      ]);

      return [headers, ...rows].map(row => row.join(',')).join('\n');
    }

    return null;
  }

  /**
   * Get statistics
   */
  getStatistics() {
    return { ...this.statistics };
  }

  /**
   * Persist to localStorage
   */
  persistToLocalStorage() {
    try {
      localStorage.setItem('infinite-monitor-signals', JSON.stringify({
        signals: this.signals,
        statistics: this.statistics,
        timestamp: Date.now()
      }));
    } catch (err) {
      console.warn('Failed to persist signals to localStorage:', err);
    }
  }

  /**
   * Load from localStorage
   */
  loadFromLocalStorage() {
    try {
      const data = localStorage.getItem('infinite-monitor-signals');
      if (data) {
        const parsed = JSON.parse(data);
        this.signals = parsed.signals || [];
        this.statistics = parsed.statistics || this.statistics;
        console.log(`📂 [SignalLogger] Loaded ${this.signals.length} signals from localStorage`);
      }
    } catch (err) {
      console.warn('Failed to load signals from localStorage:', err);
    }
  }

  /**
   * Clear all signals
   */
  clearAllSignals() {
    this.signals = [];
    this.statistics = {
      totalSignals: 0,
      successfulSignals: 0,
      failedSignals: 0,
      pendingSignals: 0,
      totalPnL: 0,
      winRate: 0,
      averageConfidence: 0,
      averageStrength: 0,
      bestTrade: null,
      worstTrade: null
    };
    localStorage.removeItem('infinite-monitor-signals');
    console.log('🗑️ [SignalLogger] All signals cleared');
  }
}

// Singleton instance
let loggerInstance = null;

export function getSignalLogger() {
  if (!loggerInstance) {
    loggerInstance = new InfiniteMonitorSignalLogger();
  }
  return loggerInstance;
}