/**
 * Balance History Manager
 * Manages persistent recording and analysis of account balance changes
 * Used for training bot and backtesting strategies
 */

export class BalanceHistoryManager {
  constructor(storageKey = 'balanceHistory') {
    this.storageKey = storageKey;
    this.history = [];
    this.analysis = {
      totalRecords: 0,
      gainDays: 0,
      lossDays: 0,
      breakEvenDays: 0,
      totalGains: 0,
      totalLosses: 0,
      netChange: 0,
      averageGain: 0,
      averageLoss: 0,
      largestGain: 0,
      largestLoss: 0,
      consecutiveWins: 0,
      consecutiveLosses: 0,
      maxConsecutiveWins: 0,
      maxConsecutiveLosses: 0,
    };
    this.debug = false;
    
    // Load from localStorage
    this.loadHistory();
  }

  /**
   * Set debug mode
   */
  setDebug(debug) {
    this.debug = debug;
  }

  /**
   * Record a balance update
   */
  recordBalance(balance, accountType = 'demo') {
    try {
      const now = new Date();
      const prevBalance = this.history.length > 0 
        ? this.history[this.history.length - 1].balance 
        : balance;

      const change = balance - prevBalance;
      const changePercent = prevBalance > 0 
        ? ((change / prevBalance) * 100).toFixed(2)
        : 0;

      const record = {
        timestamp: now.toISOString(),
        timestampMs: now.getTime(),
        balance: balance,
        change: change,
        changePercent: parseFloat(changePercent),
        accountType: accountType,
        recordIndex: this.history.length
      };

      this.history.push(record);
      this.updateAnalysis();

      if (this.debug) {
        console.log(
          `[BalanceHistoryManager] Balance recorded: $${balance.toFixed(2)} (${change > 0 ? '+' : ''}${changePercent}%)`
        );
      }

      // Auto-save to localStorage periodically (every 10 records)
      if (this.history.length % 10 === 0) {
        this.saveHistory();
      }

      return record;

    } catch (error) {
      console.error('[BalanceHistoryManager] Error recording balance:', error);
      return null;
    }
  }

  /**
   * Update analysis metrics
   */
  updateAnalysis() {
    if (this.history.length === 0) return;

    this.analysis.totalRecords = this.history.length;

    // Reset streak counters
    let currentWinStreak = 0;
    let currentLossStreak = 0;
    let gainCount = 0;
    let lossCount = 0;
    let totalGains = 0;
    let totalLosses = 0;
    let largestGain = 0;
    let largestLoss = 0;

    // Analyze changes
    for (let i = 1; i < this.history.length; i++) {
      const change = this.history[i].change;

      if (change > 0) {
        gainCount++;
        totalGains += change;
        largestGain = Math.max(largestGain, change);
        currentWinStreak++;
        currentLossStreak = 0;
        this.analysis.maxConsecutiveWins = Math.max(
          this.analysis.maxConsecutiveWins,
          currentWinStreak
        );
      } else if (change < 0) {
        lossCount++;
        totalLosses += Math.abs(change);
        largestLoss = Math.min(largestLoss, change);
        currentLossStreak++;
        currentWinStreak = 0;
        this.analysis.maxConsecutiveLosses = Math.max(
          this.analysis.maxConsecutiveLosses,
          currentLossStreak
        );
      }
    }

    // Calculate totals
    this.analysis.gainDays = gainCount;
    this.analysis.lossDays = lossCount;
    this.analysis.breakEvenDays = this.history.length - gainCount - lossCount;
    this.analysis.totalGains = totalGains;
    this.analysis.totalLosses = totalLosses;
    this.analysis.largestGain = largestGain;
    this.analysis.largestLoss = largestLoss;
    this.analysis.netChange = totalGains - totalLosses;
    this.analysis.averageGain = gainCount > 0 ? totalGains / gainCount : 0;
    this.analysis.averageLoss = lossCount > 0 ? totalLosses / lossCount : 0;
    this.analysis.consecutiveWins = currentWinStreak;
    this.analysis.consecutiveLosses = currentLossStreak;
  }

  /**
   * Get balance history (with optional filtering)
   */
  getHistory(options = {}) {
    const {
      limit = 100,
      accountType = null,
      startDate = null,
      endDate = null,
    } = options;

    let filtered = this.history;

    // Filter by account type
    if (accountType) {
      filtered = filtered.filter(r => r.accountType === accountType);
    }

    // Filter by date range
    if (startDate || endDate) {
      const start = startDate ? new Date(startDate).getTime() : 0;
      const end = endDate ? new Date(endDate).getTime() : Date.now();
      filtered = filtered.filter(r => r.timestampMs >= start && r.timestampMs <= end);
    }

    // Return last N records
    if (limit > 0 && filtered.length > limit) {
      return filtered.slice(-limit);
    }

    return filtered;
  }

  /**
   * Get analysis metrics
   */
  getAnalysis() {
    return {
      ...this.analysis,
      averageGain: this.analysis.averageGain.toFixed(2),
      averageLoss: this.analysis.averageLoss.toFixed(2),
      profitFactor: this.analysis.averageLoss > 0
        ? (this.analysis.averageGain / this.analysis.averageLoss).toFixed(2)
        : 'N/A',
      winRate: this.analysis.totalRecords > 1
        ? ((this.analysis.gainDays / (this.analysis.gainDays + this.analysis.lossDays)) * 100).toFixed(1)
        : 0,
    };
  }

  /**
   * Get balance at specific time
   */
  getBalanceAtTime(timestamp) {
    const target = new Date(timestamp).getTime();
    
    // Find closest record
    let closest = null;
    let minDiff = Infinity;

    for (const record of this.history) {
      const diff = Math.abs(record.timestampMs - target);
      if (diff < minDiff) {
        minDiff = diff;
        closest = record;
      }
    }

    return closest;
  }

  /**
   * Get balance change between two dates
   */
  getBalanceChange(startDate, endDate) {
    const start = this.getBalanceAtTime(startDate);
    const end = this.getBalanceAtTime(endDate);

    if (!start || !end) {
      return null;
    }

    const change = end.balance - start.balance;
    const changePercent = ((change / start.balance) * 100).toFixed(2);

    return {
      startBalance: start.balance,
      endBalance: end.balance,
      change: change,
      changePercent: changePercent,
      startTime: start.timestamp,
      endTime: end.timestamp,
      duration: end.timestampMs - start.timestampMs
    };
  }

  /**
   * Calculate daily returns
   */
  getDailyReturns() {
    const daily = {};

    for (const record of this.history) {
      const date = record.timestamp.split('T')[0]; // YYYY-MM-DD
      
      if (!daily[date]) {
        daily[date] = {
          date: date,
          records: [],
          startBalance: record.balance,
          endBalance: record.balance,
          change: 0,
          changePercent: 0,
        };
      }

      daily[date].records.push(record);
      daily[date].endBalance = record.balance;
    }

    // Calculate changes
    for (const day of Object.values(daily)) {
      day.change = day.endBalance - day.startBalance;
      day.changePercent = ((day.change / day.startBalance) * 100).toFixed(2);
      day.recordCount = day.records.length;
    }

    return daily;
  }

  /**
   * Get consecutive gains/losses streaks
   */
  getStreaks() {
    const streaks = {
      currentStreak: {
        type: this.analysis.consecutiveWins > 0 ? 'wins' : 'losses',
        count: Math.max(this.analysis.consecutiveWins, this.analysis.consecutiveLosses)
      },
      longestWinStreak: this.analysis.maxConsecutiveWins,
      longestLossStreak: this.analysis.maxConsecutiveLosses,
      allStreaks: []
    };

    // Find all streaks
    let currentType = null;
    let currentCount = 0;
    let streakStart = null;

    for (let i = 1; i < this.history.length; i++) {
      const change = this.history[i].change;
      const type = change > 0 ? 'win' : change < 0 ? 'loss' : null;

      if (type === currentType) {
        currentCount++;
      } else {
        if (currentType && currentCount > 0) {
          streaks.allStreaks.push({
            type: currentType + 's',
            count: currentCount,
            startTime: streakStart,
            endTime: this.history[i].timestamp
          });
        }
        currentType = type;
        currentCount = type ? 1 : 0;
        streakStart = this.history[i].timestamp;
      }
    }

    return streaks;
  }

  /**
   * Export data for backup
   */
  exportData() {
    return {
      history: this.history,
      analysis: this.analysis,
      exportedAt: new Date().toISOString(),
      recordCount: this.history.length
    };
  }

  /**
   * Import data from backup
   */
  importData(data) {
    try {
      if (data.history && Array.isArray(data.history)) {
        this.history = data.history;
        this.updateAnalysis();
        this.saveHistory();
        
        if (this.debug) {
          console.log(`[BalanceHistoryManager] Imported ${data.history.length} records`);
        }
        return true;
      }
    } catch (error) {
      console.error('[BalanceHistoryManager] Error importing data:', error);
    }
    return false;
  }

  /**
   * Save to localStorage
   */
  saveHistory() {
    try {
      // Check if localStorage is available (not in Node.js backend)
      if (typeof localStorage === 'undefined') {
        if (this.debug) {
          console.log('[BalanceHistoryManager] localStorage not available (Node.js environment) - skipping save');
        }
        return;
      }
      const data = this.exportData();
      localStorage.setItem(this.storageKey, JSON.stringify(data));
      if (this.debug) {
        console.log('[BalanceHistoryManager] Saved to localStorage');
      }
    } catch (error) {
      console.error('[BalanceHistoryManager] Error saving to localStorage:', error);
    }
  }

  /**
   * Load from localStorage
   */
  loadHistory() {
    try {
      // Check if localStorage is available (not in Node.js backend)
      if (typeof localStorage === 'undefined') {
        if (this.debug) {
          console.log('[BalanceHistoryManager] localStorage not available (Node.js environment)');
        }
        return;
      }
      const data = localStorage.getItem(this.storageKey);
      if (data) {
        const parsed = JSON.parse(data);
        this.importData(parsed);
        if (this.debug) {
          console.log(`[BalanceHistoryManager] Loaded ${this.history.length} records from localStorage`);
        }
      }
    } catch (error) {
      console.error('[BalanceHistoryManager] Error loading from localStorage:', error);
    }
  }

  /**
   * Clear all data
   */
  clear() {
    this.history = [];
    this.updateAnalysis();
    try {
      // Check if localStorage is available (not in Node.js backend)
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(this.storageKey);
      }
      if (this.debug) {
        console.log('[BalanceHistoryManager] All data cleared');
      }
    } catch (error) {
      console.error('[BalanceHistoryManager] Error clearing data:', error);
    }
  }

  /**
   * Get performance summary
   */
  getSummary() {
    const daily = this.getDailyReturns();
    const streaks = this.getStreaks();
    
    return {
      totalDays: Object.keys(daily).length,
      totalRecords: this.analysis.totalRecords,
      profitableDays: this.analysis.gainDays,
      lossDays: this.analysis.lossDays,
      breakEvenDays: this.analysis.breakEvenDays,
      netChange: this.analysis.netChange.toFixed(2),
      totalGains: this.analysis.totalGains.toFixed(2),
      totalLosses: this.analysis.totalLosses.toFixed(2),
      averageGain: this.analysis.averageGain.toFixed(2),
      averageLoss: this.analysis.averageLoss.toFixed(2),
      largestGain: this.analysis.largestGain.toFixed(2),
      largestLoss: this.analysis.largestLoss.toFixed(2),
      winRate: ((this.analysis.gainDays / (this.analysis.gainDays + this.analysis.lossDays)) * 100).toFixed(1),
      profitFactor: this.analysis.averageLoss > 0
        ? (this.analysis.averageGain / this.analysis.averageLoss).toFixed(2)
        : 'N/A',
      currentStreak: streaks.currentStreak,
      longestWinStreak: streaks.longestWinStreak,
      longestLossStreak: streaks.longestLossStreak,
    };
  }
}

export default BalanceHistoryManager;