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
 * - Profile-aware tracking (separate signals per trading profile)
 */

import { getSelectedProfile } from './MultiTimeframeSettingsProvider';

export class InfiniteMonitorSignalLogger {
  constructor(profileId = null) {
    this.currentProfile = profileId || (typeof window !== 'undefined' ? getSelectedProfile() : 'SCALP');
    this.signals = [];
    this.signalResults = new Map();
    this.signalHashes = new Set();
    this.processingLock = new Map();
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
    
    this.startPeriodicCleanup();
    console.log(`✅ [InfiniteMonitorSignalLogger] Initialized for profile: ${this.currentProfile}`);
  }

  /**
   * Start periodic cleanup of stale pending signals
   */
  startPeriodicCleanup() {
    if (typeof window === 'undefined') return;
    
    if (!window.__infiniteMonitorCleanupIntervals) {
      window.__infiniteMonitorCleanupIntervals = new Map();
    }
    
    const existingInterval = window.__infiniteMonitorCleanupIntervals.get(this.currentProfile);
    if (existingInterval) {
      clearInterval(existingInterval);
    }
    
    const interval = setInterval(() => {
      this.cleanupStalePendingSignals(60 * 60 * 1000);
      this.cleanupStaleProcessingLocks();
    }, 30 * 60 * 1000);
    
    window.__infiniteMonitorCleanupIntervals.set(this.currentProfile, interval);
  }

  /**
   * Cleanup processing locks that are older than 5 minutes
   */
  cleanupStaleProcessingLocks() {
    const now = Date.now();
    const staleThreshold = 5 * 60 * 1000;
    let cleanedCount = 0;
    
    for (const [key, timestamp] of this.processingLock.entries()) {
      if (now - timestamp > staleThreshold) {
        this.processingLock.delete(key);
        cleanedCount++;
      }
    }
    
    if (cleanedCount > 0) {
      console.log(`🧹 [SignalLogger] Cleaned up ${cleanedCount} stale processing locks`);
    }
  }

  setProfile(profileId) {
    this.currentProfile = profileId;
    this.signals = [];
    this.signalHashes.clear();
    this.processingLock.clear();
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
    this.startPeriodicCleanup();
    console.log(`🔄 [SignalLogger] Switched to profile: ${profileId}`);
  }

  getStorageKey() {
    return `infinite-monitor-signals-${this.currentProfile}`;
  }

  generateSignalHash(signal) {
    return `${signal.symbol}_${signal.direction}_${signal.timestamp}_${signal.confidence}`;
  }

  logSignal(signal) {
    const hash = this.generateSignalHash(signal);
    const lockKey = `${signal.symbol}_${signal.direction}`;
    const now = Date.now();
    
    if (this.signalHashes.has(hash)) {
      console.log(`⚠️ [SignalLogger] Duplicate signal BLOCKED (exact match):`, { 
        symbol: signal.symbol, 
        direction: signal.direction,
        timestamp: new Date(signal.timestamp).toISOString()
      });
      return null;
    }

    const lockTimestamp = this.processingLock.get(lockKey);
    if (lockTimestamp && (now - lockTimestamp) < 100) {
      console.warn(`⚠️ [SignalLogger] Duplicate signal BLOCKED (processing lock - race condition detected):`, { 
        symbol: signal.symbol, 
        direction: signal.direction,
        lockAgeMs: now - lockTimestamp
      });
      return null;
    }
    this.processingLock.set(lockKey, now);

    const recentSignalsForSymbol = this.signals.filter(s => 
      s.symbol === signal.symbol && 
      s.direction === signal.direction &&
      (now - s.timestamp) < 5000
    );
    
    if (recentSignalsForSymbol.length > 0) {
      console.warn(`⚠️ [SignalLogger] Duplicate signal BLOCKED (within 5sec window):`, { 
        symbol: signal.symbol, 
        direction: signal.direction,
        lastSignalAt: new Date(recentSignalsForSymbol[0].timestamp).toISOString(),
        newSignalAt: new Date(signal.timestamp).toISOString()
      });
      return null;
    }

    const signalRecord = {
      id: `sig_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      ...signal,
      status: 'pending',
      executedAt: null,
      result: null,
      trades: []
    };

    this.signalHashes.add(hash);
    this.signals.push(signalRecord);
    this.statistics.totalSignals++;
    this.statistics.pendingSignals++;
    this.updateAverages();
    this.persistToLocalStorage();

    console.log(`✅ [SignalLogger] Signal ACCEPTED and logged:`, {
      symbol: signal.symbol,
      direction: signal.direction,
      confidence: signal.confidence,
      id: signalRecord.id,
      timestamp: new Date(signalRecord.timestamp).toISOString()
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

    const wasPending = signal.status === 'pending' || signal.status === 'executing';
    signal.status = result.outcome === 'win' ? 'completed' : result.outcome === 'loss' ? 'completed' : 'failed';
    signal.result = result;

    if (!wasPending) {
      console.warn(`⚠️ [SignalLogger] Result already recorded for signal ${signalId}`);
      return;
    }

    if (wasPending) {
      this.statistics.pendingSignals = Math.max(0, this.statistics.pendingSignals - 1);
    }

    if (result.outcome === 'win') {
      this.statistics.successfulSignals++;
      this.statistics.totalPnL += result.pnl || 0;
    } else if (result.outcome === 'loss') {
      this.statistics.failedSignals++;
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
   * Update average statistics (delegates to recalculate to prevent sync issues)
   */
  updateAverages() {
    this.recalculateStatisticsFromSignals();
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
   * Persist to localStorage with retry logic
   */
  persistToLocalStorage(retries = 2) {
    try {
      localStorage.setItem(this.getStorageKey(), JSON.stringify({
        signals: this.signals,
        statistics: this.statistics,
        timestamp: Date.now()
      }));
    } catch (err) {
      if (err.name === 'QuotaExceededError' && retries > 0) {
        console.warn('⚠️ localStorage quota exceeded, clearing old signals...');
        this.clearOldSignals(Math.max(100, Math.floor(this.signals.length / 2)));
        this.persistToLocalStorage(retries - 1);
      } else {
        console.warn('❌ Failed to persist signals to localStorage:', err);
      }
    }
  }

  /**
   * Load from localStorage
   */
  loadFromLocalStorage() {
    try {
      const data = localStorage.getItem(this.getStorageKey());
      if (data) {
        const parsed = JSON.parse(data);
        this.signals = parsed.signals || [];
        this.signalHashes.clear();
        for (const signal of this.signals) {
          const hash = this.generateSignalHash(signal);
          this.signalHashes.add(hash);
        }
        
        this.recalculateStatisticsFromSignals();
        console.log(`📂 [SignalLogger] Loaded ${this.signals.length} signals from localStorage for profile: ${this.currentProfile}`);
        console.log(`📊 [SignalLogger] Recalculated statistics - Wins: ${this.statistics.successfulSignals}, Losses: ${this.statistics.failedSignals}, Win Rate: ${this.statistics.winRate}%`);
      }
    } catch (err) {
      console.warn('Failed to load signals from localStorage:', err);
    }
  }

  /**
   * Recalculate all statistics based on actual signals (healing method)
   * Fixes any out-of-sync issues between statistics and signal data
   */
  recalculateStatisticsFromSignals() {
    const allSignals = this.signals;
    const completedSignals = allSignals.filter(s => s.status !== 'pending');
    const successfulSignals = completedSignals.filter(s => s.result?.outcome === 'win');
    const failedSignals = completedSignals.filter(s => s.result?.outcome === 'loss');
    const pendingSignals = allSignals.filter(s => s.status === 'pending');
    
    this.statistics.totalSignals = allSignals.length;
    this.statistics.successfulSignals = successfulSignals.length;
    this.statistics.failedSignals = failedSignals.length;
    this.statistics.pendingSignals = pendingSignals.length;
    
    const totalCompleted = successfulSignals.length + failedSignals.length;
    this.statistics.winRate = totalCompleted > 0 
      ? parseFloat(((successfulSignals.length / totalCompleted) * 100).toFixed(2))
      : 0;
    
    this.statistics.totalPnL = completedSignals.reduce((sum, s) => {
      if (s.result?.outcome === 'win') {
        return sum + (s.result?.pnl || 0);
      } else if (s.result?.outcome === 'loss') {
        return sum - (s.result?.loss || 0);
      }
      return sum;
    }, 0);
    
    if (completedSignals.length > 0) {
      this.statistics.averageConfidence = parseFloat((completedSignals.reduce((sum, s) => sum + (s.confidence || 0), 0) / completedSignals.length * 100).toFixed(2));
      this.statistics.averageStrength = parseFloat((completedSignals.reduce((sum, s) => sum + (s.strength || 0), 0) / completedSignals.length * 100).toFixed(2));
    } else {
      this.statistics.averageConfidence = 0;
      this.statistics.averageStrength = 0;
    }
    
    this.updateBestWorstTrades(completedSignals);
  }

  /**
   * Update best and worst trades from completed signals
   */
  updateBestWorstTrades(completedSignals) {
    this.statistics.bestTrade = null;
    this.statistics.worstTrade = null;
    
    for (const signal of completedSignals) {
      if (!signal.result) continue;
      
      const pnl = signal.result.pnl !== undefined ? signal.result.pnl : -signal.result.loss || 0;
      
      if (!this.statistics.bestTrade || pnl > (this.statistics.bestTrade.pnl || 0)) {
        this.statistics.bestTrade = { signalId: signal.id, pnl, ...signal.result };
      }
      if (!this.statistics.worstTrade || pnl < (this.statistics.worstTrade.pnl || 0)) {
        this.statistics.worstTrade = { signalId: signal.id, pnl, ...signal.result };
      }
    }
  }

  /**
   * Clean up pending signals older than specified time (default 1 hour)
   * Prevents stale pending signals from affecting statistics
   */
  cleanupStalePendingSignals(maxAgeMs = 60 * 60 * 1000) {
    const now = Date.now();
    const staleSignals = this.signals.filter(s => 
      s.status === 'pending' && (now - s.timestamp) > maxAgeMs
    );
    
    if (staleSignals.length > 0) {
      console.warn(`⚠️ [SignalLogger] Cleaning up ${staleSignals.length} stale pending signals (age > ${maxAgeMs / 1000}s)`);
      
      for (const signal of staleSignals) {
        const hash = this.generateSignalHash(signal);
        this.signalHashes.delete(hash);
        this.signals = this.signals.filter(s => s.id !== signal.id);
      }
      
      this.recalculateStatisticsFromSignals();
      this.persistToLocalStorage();
    }
  }

  /**
   * Clear all signals
   */
  clearAllSignals() {
    this.signals = [];
    this.signalHashes.clear();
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
    localStorage.removeItem(this.getStorageKey());
    console.log(`🗑️ [SignalLogger] All signals cleared for profile: ${this.currentProfile}`);
  }
}

// Singleton instances per profile
const loggerInstances = new Map();

export function getSignalLogger(profileId = null) {
  const profile = profileId || (typeof window !== 'undefined' ? getSelectedProfile() : 'SCALP');
  
  if (!loggerInstances.has(profile)) {
    loggerInstances.set(profile, new InfiniteMonitorSignalLogger(profile));
  }
  return loggerInstances.get(profile);
}