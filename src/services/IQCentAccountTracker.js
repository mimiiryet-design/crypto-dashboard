/**
 * IQCent Account Tracker Service
 * Tracks real and demo account balances, trades, and performance metrics
 */
export class IQCentAccountTracker {
  constructor() {
    // Account balances
    this.balances = {
      demo: {
        current: 0,
        initial: 0,
        history: [], // Array of { timestamp, balance, change }
        maxBalance: 0,
        minBalance: 0
      },
      real: {
        current: 0,
        initial: 0,
        history: [], // Array of { timestamp, balance, change }
        maxBalance: 0,
        minBalance: 0
      }
    };

    // Trade metrics
    this.trades = {
      total: 0,
      wins: 0,
      losses: 0,
      breakeven: 0,
      history: [] // Array of { timestamp, symbol, result, pnl, type }
    };

    // Performance metrics
    this.performance = {
      totalProfit: 0,
      totalLoss: 0,
      netProfit: 0,
      winRate: 0,
      profitPercentage: 0,
      currentStreak: 0,
      longestWinStreak: 0,
      longestLoseStreak: 0
    };

    // Balance update listeners
    this.listeners = [];

    // Active account type (demo or real)
    this.activeAccount = 'demo';

    // Logging
    this.debug = false;
  }

  /**
   * Set debug mode
   */
  setDebug(debug) {
    this.debug = debug;
  }

  /**
   * Update account balance
   */
  updateBalance(accountType, balance, initialBalance = null) {
    if (!['demo', 'real'].includes(accountType)) {
      console.warn('[IQCentAccountTracker] Invalid account type:', accountType);
      return;
    }

    // Convert balance to number and validate
    const numBalance = Number(balance);
    if (isNaN(numBalance)) {
      console.warn('[IQCentAccountTracker] Invalid balance value:', balance, 'for', accountType);
      return;
    }

    const prevBalance = this.balances[accountType].current;
    const change = numBalance - prevBalance;

    // Update current balance
    this.balances[accountType].current = numBalance;

    // Set initial balance if first update
    if (initialBalance !== null && this.balances[accountType].initial === 0) {
      const numInitialBalance = Number(initialBalance);
      if (!isNaN(numInitialBalance)) {
        this.balances[accountType].initial = numInitialBalance;
      }
    }

    // Update max/min balance
    this.balances[accountType].maxBalance = Math.max(
      this.balances[accountType].maxBalance,
      numBalance
    );
    this.balances[accountType].minBalance = Math.min(
      this.balances[accountType].minBalance || numBalance,
      numBalance
    );

    // Add to history
    this.balances[accountType].history.push({
      timestamp: Date.now(),
      balance: numBalance,
      change,
      changePercent: prevBalance > 0 ? ((change / prevBalance) * 100).toFixed(2) : 0
    });

    // Keep only last 1000 entries
    if (this.balances[accountType].history.length > 1000) {
      this.balances[accountType].history.shift();
    }

    if (this.debug) {
      console.log(
        `[IQCentAccountTracker] ${accountType.toUpperCase()} balance updated: $${numBalance.toFixed(2)} (${change > 0 ? '+' : ''}${change.toFixed(2)})`
      );
    }

    // Notify listeners
    this.notifyListeners('balance_updated', {
      accountType,
      balance: numBalance,
      change,
      timestamp: Date.now()
    });
  }

  /**
   * Record a trade
   */
  recordTrade(symbol, result, pnl, tradeType = 'auto') {
    if (!['win', 'loss', 'breakeven'].includes(result)) {
      console.warn('[IQCentAccountTracker] Invalid trade result:', result);
      return;
    }

    this.trades.total++;

    if (result === 'win') {
      this.trades.wins++;
      this.trades.currentStreak = Math.max(0, this.trades.currentStreak) + 1;
      this.trades.longestWinStreak = Math.max(this.trades.longestWinStreak, this.trades.currentStreak);
      this.performance.totalProfit += Math.abs(pnl);
    } else if (result === 'loss') {
      this.trades.losses++;
      this.trades.currentStreak = Math.min(0, this.trades.currentStreak) - 1;
      this.trades.longestLoseStreak = Math.max(
        this.trades.longestLoseStreak,
        Math.abs(this.trades.currentStreak)
      );
      this.performance.totalLoss += Math.abs(pnl);
    } else {
      this.trades.breakeven++;
      this.trades.currentStreak = 0;
    }

    // Update net profit
    this.performance.netProfit += pnl;

    // Calculate win rate
    this.performance.winRate =
      this.trades.total > 0
        ? ((this.trades.wins / this.trades.total) * 100).toFixed(2)
        : 0;

    // Calculate profit percentage
    if (this.balances[this.activeAccount].initial > 0) {
      this.performance.profitPercentage = (
        (this.performance.netProfit / this.balances[this.activeAccount].initial) *
        100
      ).toFixed(2);
    }

    // Add to history
    this.trades.history.push({
      timestamp: Date.now(),
      symbol,
      result,
      pnl,
      type: tradeType,
      totalTradesAtTime: this.trades.total,
      winRateAtTime: this.performance.winRate
    });

    // Keep only last 500 trades
    if (this.trades.history.length > 500) {
      this.trades.history.shift();
    }

    if (this.debug) {
      console.log(
        `[IQCentAccountTracker] Trade recorded: ${symbol} - ${result} - PnL: ${pnl.toFixed(2)} - Win Rate: ${this.performance.winRate}%`
      );
    }

    // Notify listeners
    this.notifyListeners('trade_recorded', {
      symbol,
      result,
      pnl,
      timestamp: Date.now(),
      winRate: this.performance.winRate
    });
  }

  /**
   * Get account summary
   */
  getAccountSummary(accountType = null) {
    const account = accountType || this.activeAccount;

    return {
      accountType: account,
      current: this.balances[account].current,
      initial: this.balances[account].initial,
      maxBalance: this.balances[account].maxBalance,
      minBalance: this.balances[account].minBalance,
      change:
        this.balances[account].current - this.balances[account].initial,
      changePercent:
        this.balances[account].initial > 0
          ? (
              ((this.balances[account].current -
                this.balances[account].initial) /
                this.balances[account].initial) *
              100
            ).toFixed(2)
          : 0,
      historicalData: this.getBalanceHistory(account, 100)
    };
  }

  /**
   * Get trade summary
   */
  getTradeSummary() {
    return {
      totalTrades: this.trades.total,
      wins: this.trades.wins,
      losses: this.trades.losses,
      breakeven: this.trades.breakeven,
      winRate: this.performance.winRate,
      winRatePercent: `${this.performance.winRate}%`,
      totalProfit: this.performance.totalProfit.toFixed(2),
      totalLoss: this.performance.totalLoss.toFixed(2),
      netProfit: this.performance.netProfit.toFixed(2),
      profitPercentage: `${this.performance.profitPercentage}%`,
      currentStreak: this.trades.currentStreak,
      longestWinStreak: this.trades.longestWinStreak,
      longestLoseStreak: this.trades.longestLoseStreak,
      recentTrades: this.trades.history.slice(-10).reverse()
    };
  }

  /**
   * Get balance history
   */
  getBalanceHistory(accountType = null, limit = 100) {
    const account = accountType || this.activeAccount;
    const history = this.balances[account].history;

    if (limit > 0) {
      return history.slice(-limit);
    }

    return history;
  }

  /**
   * Get trade history
   */
  getTradeHistory(limit = 50) {
    if (limit > 0) {
      return this.trades.history.slice(-limit).reverse();
    }

    return this.trades.history.reverse();
  }

  /**
   * Set active account
   */
  setActiveAccount(accountType) {
    if (!['demo', 'real'].includes(accountType)) {
      console.warn('[IQCentAccountTracker] Invalid account type:', accountType);
      return;
    }

    this.activeAccount = accountType;
    this.notifyListeners('active_account_changed', {
      accountType
    });
  }

  /**
   * Reset metrics
   */
  reset() {
    this.balances = {
      demo: { current: 0, initial: 0, history: [], maxBalance: 0, minBalance: 0 },
      real: { current: 0, initial: 0, history: [], maxBalance: 0, minBalance: 0 }
    };

    this.trades = {
      total: 0,
      wins: 0,
      losses: 0,
      breakeven: 0,
      history: []
    };

    this.performance = {
      totalProfit: 0,
      totalLoss: 0,
      netProfit: 0,
      winRate: 0,
      profitPercentage: 0,
      currentStreak: 0,
      longestWinStreak: 0,
      longestLoseStreak: 0
    };

    if (this.debug) {
      console.log('[IQCentAccountTracker] Metrics reset');
    }

    this.notifyListeners('metrics_reset');
  }

  /**
   * Add listener
   */
  subscribe(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  /**
   * Notify listeners
   */
  notifyListeners(eventType, data = {}) {
    this.listeners.forEach(listener => {
      try {
        listener({
          type: eventType,
          ...data
        });
      } catch (error) {
        console.error('[IQCentAccountTracker] Listener error:', error);
      }
    });
  }

  /**
   * Export data for persistence
   */
  exportData() {
    return {
      balances: this.balances,
      trades: this.trades,
      performance: this.performance,
      activeAccount: this.activeAccount,
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Import data
   */
  importData(data) {
    if (data.balances) this.balances = data.balances;
    if (data.trades) this.trades = data.trades;
    if (data.performance) this.performance = data.performance;
    if (data.activeAccount) this.activeAccount = data.activeAccount;

    if (this.debug) {
      console.log('[IQCentAccountTracker] Data imported');
    }

    this.notifyListeners('data_imported');
  }
}

// Singleton instance
let instance = null;

export const getAccountTracker = () => {
  if (!instance) {
    instance = new IQCentAccountTracker();
  }
  return instance;
};