/**
 * Trade History Manager
 * Tracks, stores, and analyzes all trades executed by the Puppeteer bot
 * 
 * Features:
 * - In-memory trade history with persistence
 * - Automatic trade logging on execution
 * - Performance metrics and statistics
 * - Export/import capabilities
 * - Query and filtering
 */

export class TradeHistoryManager {
  constructor(options = {}) {
    this.trades = [];
    this.maxHistorySize = options.maxHistorySize || 10000; // Max trades to keep
    this.enableLocalStorage = options.enableLocalStorage !== false; // Default true
    this.storageKey = options.storageKey || 'puppeteer_bot_trades';
    this.enablePersistence = options.enablePersistence !== false;
    
    // Load from storage if available
    if (this.enableLocalStorage && this.enablePersistence) {
      this._loadFromStorage();
    }
    
    console.log('[TradeHistoryManager] ✅ Initialized');
  }

  /**
   * Log a new trade
   */
  logTrade(tradeData) {
    const trade = {
      id: this._generateTradeId(),
      timestamp: new Date().toISOString(),
      direction: tradeData.direction?.toUpperCase(),
      symbol: tradeData.symbol?.toUpperCase(),
      tradeSize: tradeData.tradeSize,
      confidence: tradeData.confidence,
      accountType: tradeData.accountType || 'demo',
      status: tradeData.status || 'pending', // pending, executed, closed, failed
      entryTime: tradeData.entryTime ? new Date(tradeData.entryTime).toISOString() : null,
      exitTime: tradeData.exitTime ? new Date(tradeData.exitTime).toISOString() : null,
      result: tradeData.result || null, // 'WIN', 'LOSS', 'BREAK_EVEN', null
      profitLoss: tradeData.profitLoss || 0,
      profitLossPercent: tradeData.profitLossPercent || 0,
      comments: tradeData.comments || '',
      backendResponse: tradeData.backendResponse || null,
      error: tradeData.error || null,
      // Retry tracking (NEW)
      attempts: 1,        // Total number of execution attempts
      retries: 0,         // Number of times retried (attempts - 1)
      retryDetails: []    // Array of retry events with timestamps
    };

    this.trades.push(trade);
    
    // Maintain max size
    if (this.trades.length > this.maxHistorySize) {
      this.trades = this.trades.slice(-this.maxHistorySize);
    }

    // Persist to storage
    if (this.enableLocalStorage && this.enablePersistence) {
      this._saveToStorage();
    }

    console.log(`[TradeHistoryManager] 📝 Trade logged: ${trade.id} - ${trade.direction} ${trade.symbol} (${trade.status})`);
    return trade;
  }

  /**
   * Update an existing trade (e.g., when it closes)
   */
  updateTrade(tradeId, updates) {
    const trade = this.trades.find(t => t.id === tradeId);
    if (!trade) {
      console.warn(`[TradeHistoryManager] ⚠️  Trade not found: ${tradeId}`);
      return null;
    }

    Object.assign(trade, updates);
    
    if (this.enableLocalStorage && this.enablePersistence) {
      this._saveToStorage();
    }

    console.log(`[TradeHistoryManager] 🔄 Trade updated: ${tradeId} - Status: ${updates.status}`);
    return trade;
  }

  /**
   * Mark a trade as executed
   */
  markTradeExecuted(tradeId, backendResponse) {
    return this.updateTrade(tradeId, {
      status: 'executed',
      entryTime: new Date().toISOString(),
      backendResponse
    });
  }

  /**
   * Mark a trade as failed
   */
  markTradeFailed(tradeId, error) {
    return this.updateTrade(tradeId, {
      status: 'failed',
      error: error.message || String(error)
    });
  }

  /**
   * Close a trade with result
   */
  closeTradeWithResult(tradeId, result, profitLoss, profitLossPercent = 0) {
    return this.updateTrade(tradeId, {
      status: 'closed',
      exitTime: new Date().toISOString(),
      result: result.toUpperCase(), // WIN, LOSS, BREAK_EVEN
      profitLoss,
      profitLossPercent
    });
  }

  /**
   * Get a specific trade by ID
   */
  getTradeById(tradeId) {
    return this.trades.find(t => t.id === tradeId) || null;
  }

  /**
   * Get all trades
   */
  getAllTrades() {
    return [...this.trades];
  }

  /**
   * Filter trades by criteria
   */
  filterTrades(criteria = {}) {
    let filtered = this.trades;

    if (criteria.symbol) {
      filtered = filtered.filter(t => t.symbol === criteria.symbol.toUpperCase());
    }

    if (criteria.direction) {
      filtered = filtered.filter(t => t.direction === criteria.direction.toUpperCase());
    }

    if (criteria.accountType) {
      filtered = filtered.filter(t => t.accountType === criteria.accountType);
    }

    if (criteria.status) {
      filtered = filtered.filter(t => t.status === criteria.status);
    }

    if (criteria.result) {
      filtered = filtered.filter(t => t.result === criteria.result.toUpperCase());
    }

    if (criteria.minConfidence !== undefined) {
      filtered = filtered.filter(t => t.confidence >= criteria.minConfidence);
    }

    if (criteria.startDate) {
      const start = new Date(criteria.startDate);
      filtered = filtered.filter(t => new Date(t.timestamp) >= start);
    }

    if (criteria.endDate) {
      const end = new Date(criteria.endDate);
      filtered = filtered.filter(t => new Date(t.timestamp) <= end);
    }

    return filtered;
  }

  /**
   * Get recent trades
   */
  getRecentTrades(count = 10) {
    return this.trades.slice(-count).reverse();
  }

  /**
   * Get trades by symbol
   */
  getTradesBySymbol(symbol) {
    return this.filterTrades({ symbol });
  }

  /**
   * Get trades by direction
   */
  getTradesByDirection(direction) {
    return this.filterTrades({ direction });
  }

  /**
   * Get executed trades only
   */
  getExecutedTrades() {
    return this.filterTrades({ status: 'executed' });
  }

  /**
   * Get closed trades only
   */
  getClosedTrades() {
    return this.filterTrades({ status: 'closed' });
  }

  /**
   * Get failed trades
   */
  getFailedTrades() {
    return this.filterTrades({ status: 'failed' });
  }

  /**
   * Calculate performance statistics
   */
  getPerformanceStats(criteria = {}) {
    const closedTrades = this.getClosedTrades().filter(t => {
      // Apply optional filters
      if (criteria.symbol && t.symbol !== criteria.symbol.toUpperCase()) return false;
      if (criteria.startDate && new Date(t.timestamp) < new Date(criteria.startDate)) return false;
      if (criteria.endDate && new Date(t.timestamp) > new Date(criteria.endDate)) return false;
      return true;
    });

    if (closedTrades.length === 0) {
      return {
        totalTrades: 0,
        totalWins: 0,
        totalLosses: 0,
        totalBreakEven: 0,
        winRate: 0,
        profitLoss: 0,
        profitLossPercent: 0,
        avgProfitPerTrade: 0,
        largestWin: 0,
        largestLoss: 0,
        consecutiveWins: 0,
        consecutiveLosses: 0
      };
    }

    let totalWins = 0;
    let totalLosses = 0;
    let totalBreakEven = 0;
    let totalProfitLoss = 0;
    let largestWin = 0;
    let largestLoss = 0;
    let maxConsecutiveWins = 0;
    let maxConsecutiveLosses = 0;
    let currentWinStreak = 0;
    let currentLossStreak = 0;

    closedTrades.forEach(trade => {
      const pl = trade.profitLoss || 0;
      totalProfitLoss += pl;

      if (trade.result === 'WIN') {
        totalWins++;
        largestWin = Math.max(largestWin, pl);
        currentWinStreak++;
        currentLossStreak = 0;
        maxConsecutiveWins = Math.max(maxConsecutiveWins, currentWinStreak);
      } else if (trade.result === 'LOSS') {
        totalLosses++;
        largestLoss = Math.min(largestLoss, pl);
        currentLossStreak++;
        currentWinStreak = 0;
        maxConsecutiveLosses = Math.max(maxConsecutiveLosses, currentLossStreak);
      } else if (trade.result === 'BREAK_EVEN') {
        totalBreakEven++;
        currentWinStreak = 0;
        currentLossStreak = 0;
      }
    });

    const winRate = closedTrades.length > 0 ? (totalWins / closedTrades.length) * 100 : 0;

    return {
      totalTrades: closedTrades.length,
      totalWins,
      totalLosses,
      totalBreakEven,
      winRate: Math.round(winRate * 100) / 100,
      profitLoss: Math.round(totalProfitLoss * 100) / 100,
      profitLossPercent: closedTrades.length > 0 ? Math.round((totalProfitLoss / closedTrades.length) * 100) / 100 : 0,
      avgProfitPerTrade: closedTrades.length > 0 ? Math.round((totalProfitLoss / closedTrades.length) * 100) / 100 : 0,
      largestWin: Math.round(largestWin * 100) / 100,
      largestLoss: Math.round(largestLoss * 100) / 100,
      consecutiveWins: maxConsecutiveWins,
      consecutiveLosses: maxConsecutiveLosses
    };
  }

  /**
   * Get per-symbol statistics
   */
  getSymbolStats() {
    const symbolMap = new Map();

    this.getClosedTrades().forEach(trade => {
      if (!symbolMap.has(trade.symbol)) {
        symbolMap.set(trade.symbol, {
          symbol: trade.symbol,
          totalTrades: 0,
          wins: 0,
          losses: 0,
          breakEven: 0,
          profitLoss: 0,
          winRate: 0
        });
      }

      const stats = symbolMap.get(trade.symbol);
      stats.totalTrades++;
      stats.profitLoss += trade.profitLoss || 0;

      if (trade.result === 'WIN') stats.wins++;
      else if (trade.result === 'LOSS') stats.losses++;
      else if (trade.result === 'BREAK_EVEN') stats.breakEven++;

      stats.winRate = Math.round((stats.wins / stats.totalTrades) * 10000) / 100; // 2 decimals
    });

    return Array.from(symbolMap.values());
  }

  /**
   * Get trades grouped by direction
   */
  getDirectionStats() {
    const buyStats = this._getDirectionStats('BUY');
    const sellStats = this._getDirectionStats('SELL');

    return {
      BUY: buyStats,
      SELL: sellStats
    };
  }

  _getDirectionStats(direction) {
    const trades = this.getClosedTrades().filter(t => t.direction === direction);
    
    if (trades.length === 0) {
      return { direction, totalTrades: 0, wins: 0, losses: 0, winRate: 0, profitLoss: 0 };
    }

    let wins = 0;
    let profitLoss = 0;
    trades.forEach(t => {
      if (t.result === 'WIN') wins++;
      profitLoss += t.profitLoss || 0;
    });

    return {
      direction,
      totalTrades: trades.length,
      wins,
      losses: trades.length - wins,
      winRate: Math.round((wins / trades.length) * 10000) / 100,
      profitLoss: Math.round(profitLoss * 100) / 100
    };
  }

  /**
   * Export trade history as JSON
   */
  exportAsJSON() {
    return JSON.stringify({
      exportDate: new Date().toISOString(),
      totalTrades: this.trades.length,
      trades: this.trades,
      stats: this.getPerformanceStats()
    }, null, 2);
  }

  /**
   * Export trade history as CSV
   */
  exportAsCSV() {
    const closedTrades = this.getClosedTrades();
    
    if (closedTrades.length === 0) {
      return 'No closed trades to export';
    }

    const headers = [
      'Trade ID',
      'Timestamp',
      'Direction',
      'Symbol',
      'Trade Size',
      'Confidence',
      'Account Type',
      'Entry Time',
      'Exit Time',
      'Result',
      'Profit/Loss',
      'Profit/Loss %'
    ];

    const rows = closedTrades.map(t => [
      t.id,
      t.timestamp,
      t.direction,
      t.symbol,
      t.tradeSize,
      t.confidence,
      t.accountType,
      t.entryTime || '',
      t.exitTime || '',
      t.result,
      t.profitLoss,
      t.profitLossPercent
    ]);

    const csv = [
      headers.join(','),
      ...rows.map(row => row.map(cell => {
        // Escape cells with commas or quotes
        if (typeof cell === 'string' && (cell.includes(',') || cell.includes('"'))) {
          return `"${cell.replace(/"/g, '""')}"`;
        }
        return cell;
      }).join(','))
    ].join('\n');

    return csv;
  }

  /**
   * Import trades from JSON
   */
  importFromJSON(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (!Array.isArray(data.trades)) {
        throw new Error('Invalid JSON format: trades array not found');
      }

      this.trades = data.trades;
      if (this.enableLocalStorage && this.enablePersistence) {
        this._saveToStorage();
      }

      console.log(`[TradeHistoryManager] ✅ Imported ${this.trades.length} trades`);
      return true;
    } catch (error) {
      console.error('[TradeHistoryManager] ❌ Import failed:', error.message);
      return false;
    }
  }

  /**
   * Clear all trade history
   */
  clearHistory() {
    const count = this.trades.length;
    this.trades = [];
    
    if (this.enableLocalStorage && this.enablePersistence) {
      this._saveToStorage();
    }

    console.log(`[TradeHistoryManager] 🗑️  Cleared ${count} trades from history`);
    return count;
  }

  /**
   * Get summary string for logging
   */
  getSummary() {
    const stats = this.getPerformanceStats();
    return `
📊 Trade History Summary:
   Total Trades: ${stats.totalTrades}
   Wins: ${stats.totalWins} | Losses: ${stats.totalLosses} | Break Even: ${stats.totalBreakEven}
   Win Rate: ${stats.winRate}%
   Total P/L: ${stats.profitLoss > 0 ? '+' : ''}${stats.profitLoss}
   Avg P/L per Trade: ${stats.avgProfitPerTrade > 0 ? '+' : ''}${stats.avgProfitPerTrade}
   Largest Win: ${stats.largestWin > 0 ? '+' : ''}${stats.largestWin}
   Largest Loss: ${stats.largestLoss}
   Max Consecutive Wins: ${stats.consecutiveWins}
   Max Consecutive Losses: ${stats.consecutiveLosses}
    `.trim();
  }

  /**
   * Record a retry attempt for a trade
   * Called when a trade is retried
   */
  recordRetryAttempt(tradeId, retryInfo = {}) {
    const trade = this.trades.find(t => t.id === tradeId);
    if (!trade) {
      console.warn(`[TradeHistoryManager] ⚠️  Trade not found for retry: ${tradeId}`);
      return null;
    }

    trade.retries = (trade.retries || 0) + 1;
    trade.attempts = (trade.attempts || 1) + 1;
    
    trade.retryDetails.push({
      timestamp: new Date().toISOString(),
      attempt: trade.attempts,
      error: retryInfo.error || '',
      category: retryInfo.category || 'UNKNOWN_ERROR',
      reason: retryInfo.reason || ''
    });

    if (this.enableLocalStorage && this.enablePersistence) {
      this._saveToStorage();
    }

    console.log(`[TradeHistoryManager] 🔄 Retry recorded for ${tradeId}: Attempt ${trade.attempts} (Retry #${trade.retries})`);
    return trade;
  }

  /**
   * Update trade with retry tracking info
   * Called when a trade operation completes (successfully or after exhausting retries)
   */
  updateWithRetryInfo(tradeId, retryTrackingInfo = {}) {
    const trade = this.trades.find(t => t.id === tradeId);
    if (!trade) {
      console.warn(`[TradeHistoryManager] ⚠️  Trade not found for retry update: ${tradeId}`);
      return null;
    }

    // Update attempts and retries from tracking info
    if (retryTrackingInfo.attempts !== undefined) {
      trade.attempts = retryTrackingInfo.attempts;
    }
    if (retryTrackingInfo.retries !== undefined) {
      trade.retries = retryTrackingInfo.retries;
    }
    if (retryTrackingInfo.duration !== undefined) {
      trade.retryDuration = retryTrackingInfo.duration;
    }
    if (retryTrackingInfo.error !== undefined) {
      trade.retryError = retryTrackingInfo.error;
    }

    if (this.enableLocalStorage && this.enablePersistence) {
      this._saveToStorage();
    }

    return trade;
  }

  /**
   * Get retry statistics
   */
  getRetryStats() {
    let totalRetries = 0;
    let retriedTrades = 0;
    let tradesWithMultipleAttempts = 0;
    const retrysByReason = {};

    this.trades.forEach(trade => {
      if (trade.retries > 0) {
        totalRetries += trade.retries;
        retriedTrades++;
      }
      if (trade.attempts > 1) {
        tradesWithMultipleAttempts++;
      }
      
      // Count retries by reason
      trade.retryDetails.forEach(detail => {
        retrysByReason[detail.category] = (retrysByReason[detail.category] || 0) + 1;
      });
    });

    return {
      totalRetries,
      retriedTrades,
      tradesWithMultipleAttempts,
      retriedPercent: this.trades.length > 0 
        ? ((retriedTrades / this.trades.length) * 100).toFixed(2) + '%'
        : '0%',
      retrysByReason,
      avgRetriesPerTrade: retriedTrades > 0 
        ? (totalRetries / retriedTrades).toFixed(2)
        : '0'
    };
  }

  /**
   * Generate unique trade ID
   */
  _generateTradeId() {
    return `TRD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Save trades to browser localStorage
   */
  _saveToStorage() {
    try {
      if (typeof localStorage === 'undefined') {
        return; // localStorage not available
      }

      localStorage.setItem(this.storageKey, JSON.stringify(this.trades));
      console.log(`[TradeHistoryManager] 💾 Saved ${this.trades.length} trades to storage`);
    } catch (error) {
      console.warn('[TradeHistoryManager] ⚠️  Failed to save to localStorage:', error.message);
    }
  }

  /**
   * Load trades from browser localStorage
   */
  _loadFromStorage() {
    try {
      if (typeof localStorage === 'undefined') {
        return; // localStorage not available
      }

      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        this.trades = JSON.parse(stored);
        console.log(`[TradeHistoryManager] 📂 Loaded ${this.trades.length} trades from storage`);
      }
    } catch (error) {
      console.warn('[TradeHistoryManager] ⚠️  Failed to load from localStorage:', error.message);
    }
  }
}

/**
 * Singleton instance for shared access across the app
 */
let sharedInstance = null;

export function getSharedTradeHistoryManager(options = {}) {
  if (!sharedInstance) {
    sharedInstance = new TradeHistoryManager(options);
  }
  return sharedInstance;
}