// Signal History Service
// Tracks the performance history (wins/losses) of trading signals

export class SignalHistoryService {
  constructor() {
    this.signalHistory = new Map(); // signal symbol -> array of outcomes
    this.loadFromLocalStorage();
  }

  /**
   * Add a trade outcome for a signal
   * @param {string} symbol - Cryptocurrency symbol (e.g., 'BTC/USDT')
   * @param {number} entryPrice - Price at entry
   * @param {number} exitPrice - Price at exit
   * @param {string} direction - 'buy' or 'sell'
   * @param {number} pnl - Profit/Loss amount
   * @param {number} pnlPercent - Profit/Loss percentage
   * @param {string} notes - Additional notes
   */
  addOutcome(symbol, entryPrice, exitPrice, direction, pnl, pnlPercent = 0, notes = '') {
    if (!symbol) return;

    if (!this.signalHistory.has(symbol)) {
      this.signalHistory.set(symbol, []);
    }

    const outcome = {
      timestamp: Date.now(),
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      entryPrice,
      exitPrice,
      direction,
      pnl,
      pnlPercent,
      notes,
      isWin: pnl > 0,
      isLoss: pnl < 0,
      isNeutral: pnl === 0
    };

    const history = this.signalHistory.get(symbol);
    history.push(outcome);

    // Keep only last 50 outcomes per symbol to prevent storage bloat
    if (history.length > 50) {
      history.shift();
    }

    this.saveToLocalStorage();
    return outcome;
  }

  /**
   * Get all outcomes for a signal
   */
  getOutcomes(symbol) {
    return this.signalHistory.get(symbol) || [];
  }

  /**
   * Get statistics for a signal
   */
  getStats(symbol) {
    const outcomes = this.getOutcomes(symbol);

    if (outcomes.length === 0) {
      return {
        totalTrades: 0,
        winCount: 0,
        lossCount: 0,
        neutralCount: 0,
        winRate: 0,
        totalPnL: 0,
        avgPnL: 0,
        largestWin: 0,
        largestLoss: 0,
        avgWinPercent: 0,
        avgLossPercent: 0
      };
    }

    const wins = outcomes.filter(o => o.isWin);
    const losses = outcomes.filter(o => o.isLoss);
    const neutral = outcomes.filter(o => o.isNeutral);

    const totalPnL = outcomes.reduce((sum, o) => sum + o.pnl, 0);
    const avgPnL = totalPnL / outcomes.length;

    let largestWin = 0;
    let largestLoss = 0;
    let winPnlPercents = [];
    let lossPnlPercents = [];

    outcomes.forEach(o => {
      if (o.isWin) {
        largestWin = Math.max(largestWin, o.pnl);
        winPnlPercents.push(o.pnlPercent);
      }
      if (o.isLoss) {
        largestLoss = Math.min(largestLoss, o.pnl);
        lossPnlPercents.push(o.pnlPercent);
      }
    });

    const avgWinPercent = winPnlPercents.length > 0 
      ? winPnlPercents.reduce((a, b) => a + b, 0) / winPnlPercents.length 
      : 0;

    const avgLossPercent = lossPnlPercents.length > 0 
      ? lossPnlPercents.reduce((a, b) => a + b, 0) / lossPnlPercents.length 
      : 0;

    return {
      totalTrades: outcomes.length,
      winCount: wins.length,
      lossCount: losses.length,
      neutralCount: neutral.length,
      winRate: (wins.length / outcomes.length * 100).toFixed(1),
      totalPnL: totalPnL.toFixed(2),
      avgPnL: avgPnL.toFixed(2),
      largestWin: largestWin.toFixed(2),
      largestLoss: largestLoss.toFixed(2),
      avgWinPercent: avgWinPercent.toFixed(2),
      avgLossPercent: avgLossPercent.toFixed(2)
    };
  }

  /**
   * Clear history for a specific symbol
   */
  clearSymbolHistory(symbol) {
    this.signalHistory.delete(symbol);
    this.saveToLocalStorage();
  }

  /**
   * Clear all history
   */
  clearAllHistory() {
    this.signalHistory.clear();
    this.saveToLocalStorage();
  }

  /**
   * Save to localStorage
   */
  saveToLocalStorage() {
    try {
      const data = Object.fromEntries(this.signalHistory);
      localStorage.setItem('signalHistory', JSON.stringify(data));
    } catch (error) {
      console.error('Error saving signal history:', error);
    }
  }

  /**
   * Load from localStorage
   */
  loadFromLocalStorage() {
    try {
      const data = localStorage.getItem('signalHistory');
      if (data) {
        const parsed = JSON.parse(data);
        this.signalHistory = new Map(Object.entries(parsed));
      }
    } catch (error) {
      console.error('Error loading signal history:', error);
    }
  }
}

// Singleton instance
export const signalHistoryService = new SignalHistoryService();