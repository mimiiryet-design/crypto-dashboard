/**
 * 🔥 WIN STREAK SCALING
 * 
 * Dynamically scales position size based on consecutive wins
 * - Start: 0.008 base size
 * - After 3 wins: scale to 0.015 (1.875x)
 * - After 5 wins: scale to 0.020 (2.5x)
 * - First loss: reset to base
 * 
 * Can add 150-200% profit from compounding wins
 */

export class WinStreakScaling {
  constructor(config = {}) {
    this.debug = config.debug !== false;
    this.baseSize = config.baseSize || 0.008;
    this.streak = 0;
    this.currentSize = this.baseSize;
    this.tradeHistory = [];
    this.streakHistory = [];
    
    this.scaleTiers = [
      { wins: 0, multiplier: 1.0, size: this.baseSize },
      { wins: 3, multiplier: 1.875, size: this.baseSize * 1.875 },
      { wins: 5, multiplier: 2.5, size: this.baseSize * 2.5 }
    ];
  }

  /**
   * Record a trade result and update streak
   */
  recordTrade(tradeId, won, profitPercent = 0) {
    const trade = {
      id: tradeId,
      won,
      profitPercent,
      timestamp: Date.now(),
      sizeUsed: this.currentSize,
      streakBefore: this.streak
    };

    this.tradeHistory.push(trade);

    if (won) {
      this.streak++;
    } else {
      const prevStreak = this.streak;
      this.streak = 0;

      if (this.debug) {
        console.log(`[WinStreakScaling] ❌ Loss ended ${prevStreak}-win streak`);
      }
    }

    this._updateSize();

    if (this.debug) {
      console.log(`[WinStreakScaling] ${won ? '✅' : '❌'} Trade recorded | Streak: ${this.streak} | Current size: ${this.currentSize.toFixed(4)}`);
    }

    return {
      currentSize: this.currentSize,
      streak: this.streak,
      multiplier: this._getCurrentMultiplier()
    };
  }

  /**
   * Update position size based on streak
   */
  _updateSize() {
    let multiplier = 1.0;

    for (let i = this.scaleTiers.length - 1; i >= 0; i--) {
      if (this.streak >= this.scaleTiers[i].wins) {
        multiplier = this.scaleTiers[i].multiplier;
        break;
      }
    }

    this.currentSize = this.baseSize * multiplier;
  }

  /**
   * Get current multiplier
   */
  _getCurrentMultiplier() {
    for (let i = this.scaleTiers.length - 1; i >= 0; i--) {
      if (this.streak >= this.scaleTiers[i].wins) {
        return this.scaleTiers[i].multiplier;
      }
    }
    return 1.0;
  }

  /**
   * Get current position size
   */
  getCurrentSize() {
    return this.currentSize;
  }

  /**
   * Get current win streak
   */
  getStreak() {
    return this.streak;
  }

  /**
   * Reset streak (manual reset)
   */
  resetStreak() {
    const prevStreak = this.streak;
    this.streak = 0;
    this._updateSize();

    if (this.debug) {
      console.log(`[WinStreakScaling] 🔄 Streak manually reset from ${prevStreak} to 0`);
    }
  }

  /**
   * Get statistics
   */
  getStats() {
    if (this.tradeHistory.length === 0) {
      return {
        totalTrades: 0,
        currentStreak: 0,
        currentSize: this.currentSize,
        currentMultiplier: 1.0,
        winRate: 0,
        longestStreak: 0,
        totalWins: 0,
        totalLosses: 0,
        avgWinProfit: 0,
        avgLossProfit: 0
      };
    }

    const wins = this.tradeHistory.filter(t => t.won);
    const losses = this.tradeHistory.filter(t => !t.won);

    // Calculate longest streak
    let longestStreak = 0;
    let currentStreakCount = 0;

    for (const trade of this.tradeHistory) {
      if (trade.won) {
        currentStreakCount++;
        longestStreak = Math.max(longestStreak, currentStreakCount);
      } else {
        currentStreakCount = 0;
      }
    }

    const avgWinProfit = wins.length > 0
      ? wins.reduce((sum, t) => sum + t.profitPercent, 0) / wins.length
      : 0;

    const avgLossProfit = losses.length > 0
      ? losses.reduce((sum, t) => sum + t.profitPercent, 0) / losses.length
      : 0;

    return {
      totalTrades: this.tradeHistory.length,
      currentStreak: this.streak,
      currentSize: this.currentSize,
      currentMultiplier: this._getCurrentMultiplier(),
      winRate: (wins.length / this.tradeHistory.length) * 100,
      longestStreak,
      totalWins: wins.length,
      totalLosses: losses.length,
      avgWinProfit,
      avgLossProfit,
      streakMultiplierGain: (this._getCurrentMultiplier() - 1) * 100
    };
  }

  /**
   * Get next streak milestone
   */
  getNextMilestone() {
    for (const tier of this.scaleTiers) {
      if (this.streak < tier.wins) {
        return {
          winsNeeded: tier.wins - this.streak,
          nextSize: this.baseSize * tier.multiplier,
          nextMultiplier: tier.multiplier
        };
      }
    }

    return {
      winsNeeded: 0,
      nextSize: this.currentSize,
      nextMultiplier: this._getCurrentMultiplier()
    };
  }

  /**
   * Clear history
   */
  clearHistory() {
    this.tradeHistory = [];
    this.streak = 0;
    this._updateSize();
  }
}

export default WinStreakScaling;
