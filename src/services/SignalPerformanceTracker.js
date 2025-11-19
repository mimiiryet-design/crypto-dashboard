/**
 * Signal Performance Tracker
 * Tracks win/loss history per signal for intelligent position sizing
 * and signal quality filtering to improve profitability
 */

export class SignalPerformanceTracker {
  constructor() {
    this.performanceHistory = new Map();  // symbol → performance data
    this.maxHistoryPerSymbol = 50;        // Keep last 50 trades per signal
    this.loadFromLocalStorage();
  }
  
  /**
   * Record outcome of a trade
   */
  recordOutcome(symbol, direction, entryPrice, exitPrice, pnl, pnlPercent = 0) {
    if (!symbol) return;
    
    if (!this.performanceHistory.has(symbol)) {
      this.performanceHistory.set(symbol, {
        symbol,
        wins: 0,
        losses: 0,
        neutrals: 0,
        recentTrades: [],
        totalPnL: 0,
        totalTrades: 0,
        bestTrade: 0,
        worstTrade: 0,
        lastTradeTime: null,
        consecutiveLosses: 0,
        maxConsecutiveLosses: 0
      });
    }
    
    const perf = this.performanceHistory.get(symbol);
    const isWin = pnl > 0;
    const isLoss = pnl < 0;
    const isNeutral = pnl === 0;
    
    // Track outcome
    if (isWin) {
      perf.wins++;
      perf.consecutiveLosses = 0;
    }
    if (isLoss) {
      perf.losses++;
      perf.consecutiveLosses++;
      if (perf.consecutiveLosses > perf.maxConsecutiveLosses) {
        perf.maxConsecutiveLosses = perf.consecutiveLosses;
      }
    }
    if (isNeutral) perf.neutrals++;
    
    perf.totalTrades++;
    perf.totalPnL += pnl;
    perf.lastTradeTime = Date.now();
    perf.bestTrade = Math.max(perf.bestTrade, pnl);
    perf.worstTrade = Math.min(perf.worstTrade, pnl);
    
    // Add to recent trades
    perf.recentTrades.push({
      direction,
      entryPrice,
      exitPrice,
      pnl,
      pnlPercent,
      isWin,
      isLoss,
      isNeutral,
      timestamp: Date.now()
    });
    
    // Keep only last N trades
    if (perf.recentTrades.length > this.maxHistoryPerSymbol) {
      perf.recentTrades.shift();
    }
    
    this.saveToLocalStorage();
  }
  
  /**
   * Get signal quality assessment
   */
  getSignalQuality(symbol) {
    const perf = this.performanceHistory.get(symbol);
    
    if (!perf || perf.totalTrades === 0) {
      return {
        symbol,
        confidence: 0.5,          // Neutral for new signals
        winRate: 0.5,
        totalTrades: 0,
        recentWinRate: 0.5,
        profitFactor: 0,
        totalPnL: 0,
        avgPnL: 0,
        recommendation: 'NEUTRAL',
        tier: 'UNPROVEN',
        consecutiveLosses: 0,
        status: 'New Signal - Insufficient History'
      };
    }
    
    const winRate = perf.wins / perf.totalTrades;
    const recentWinRate = this.getRecentWinRate(symbol, 10);
    const profitFactor = perf.losses > 0 ? perf.wins / perf.losses : perf.wins;
    const avgPnL = perf.totalPnL / perf.totalTrades;
    
    // Determine confidence tier
    let confidence = 0.5;
    let tier = 'MODERATE';
    let recommendation = 'MODERATE';
    let status = '';
    
    if (perf.totalTrades < 5) {
      tier = 'UNPROVEN';
      confidence = 0.5;
      recommendation = 'MONITOR';
      status = 'Insufficient trades to assess';
    } else if (recentWinRate >= 0.70) {
      tier = 'ELITE';
      confidence = 0.95;
      recommendation = 'STRONG';
      status = '🔥 Top performer - trade aggressively';
    } else if (recentWinRate >= 0.65) {
      tier = 'HIGH';
      confidence = 0.85;
      recommendation = 'STRONG';
      status = '⚡ Excellent - increase size';
    } else if (recentWinRate >= 0.60) {
      tier = 'GOOD';
      confidence = 0.75;
      recommendation = 'STRONG';
      status = '✅ Above average - trade normally';
    } else if (recentWinRate >= 0.55) {
      tier = 'MODERATE';
      confidence = 0.65;
      recommendation = 'MODERATE';
      status = '➖ Slightly positive - trade smaller';
    } else if (recentWinRate >= 0.50) {
      tier = 'WEAK';
      confidence = 0.50;
      recommendation = 'CAUTION';
      status = '⚠️  Breakeven area - trade small or skip';
    } else if (recentWinRate >= 0.40) {
      tier = 'POOR';
      confidence = 0.30;
      recommendation = 'WEAK';
      status = '❌ Negative win rate - consider skipping';
    } else {
      tier = 'BROKEN';
      confidence = 0.0;
      recommendation = 'BLOCKED';
      status = '🚫 Consistently losing - DO NOT TRADE';
    }
    
    return {
      symbol,
      confidence,
      winRate: parseFloat((winRate * 100).toFixed(1)),
      totalTrades: perf.totalTrades,
      recentWinRate: parseFloat((recentWinRate * 100).toFixed(1)),
      profitFactor: parseFloat(profitFactor.toFixed(2)),
      totalPnL: parseFloat(perf.totalPnL.toFixed(2)),
      avgPnL: parseFloat(avgPnL.toFixed(2)),
      bestTrade: parseFloat(perf.bestTrade.toFixed(2)),
      worstTrade: parseFloat(perf.worstTrade.toFixed(2)),
      consecutiveLosses: perf.consecutiveLosses,
      maxConsecutiveLosses: perf.maxConsecutiveLosses,
      recommendation,
      tier,
      status
    };
  }
  
  /**
   * Get win rate for last N trades
   */
  getRecentWinRate(symbol, lastNTrades = 10) {
    const perf = this.performanceHistory.get(symbol);
    if (!perf || perf.recentTrades.length === 0) return 0.5;
    
    const recent = perf.recentTrades.slice(-lastNTrades);
    const wins = recent.filter(t => t.isWin).length;
    return wins / recent.length;
  }
  
  /**
   * Get consecutive losses
   */
  getConsecutiveLosses(symbol) {
    const perf = this.performanceHistory.get(symbol);
    if (!perf) return 0;
    return perf.consecutiveLosses;
  }
  
  /**
   * Determine if signal should be traded
   * Returns: { shouldTrade: boolean, reason: string }
   */
  shouldTradeSignal(symbol) {
    const quality = this.getSignalQuality(symbol);
    
    // Blocked signals - never trade
    if (quality.recommendation === 'BLOCKED') {
      return { 
        shouldTrade: false, 
        reason: `${quality.status} (Win rate: ${quality.recentWinRate}%)`,
        quality 
      };
    }
    
    // Strong signals - always trade
    if (quality.recommendation === 'STRONG') {
      return { 
        shouldTrade: true, 
        reason: 'Strong signal',
        quality 
      };
    }
    
    // Moderate signals - trade with 80% probability
    if (quality.recommendation === 'MODERATE') {
      const shouldTrade = Math.random() < 0.8;
      return { 
        shouldTrade,
        reason: shouldTrade ? 'Trading moderate signal' : 'Skipped moderate signal (random)',
        quality 
      };
    }
    
    // Weak signals - trade with 50% probability
    if (quality.recommendation === 'WEAK') {
      const shouldTrade = Math.random() < 0.5;
      return { 
        shouldTrade,
        reason: shouldTrade ? 'Trading weak signal (risky)' : 'Skipped weak signal',
        quality 
      };
    }
    
    // Default for new signals
    return { 
      shouldTrade: true, 
      reason: 'New signal - monitoring',
      quality 
    };
  }
  
  /**
   * Get all performance data
   */
  getAllPerformance() {
    const metrics = [];
    for (const [symbol, perf] of this.performanceHistory) {
      const quality = this.getSignalQuality(symbol);
      metrics.push(quality);
    }
    return metrics.sort((a, b) => b.recentWinRate - a.recentWinRate);
  }
  
  /**
   * Get overall portfolio metrics
   */
  getPortfolioMetrics() {
    let totalWins = 0;
    let totalLosses = 0;
    let totalNeutrals = 0;
    let totalPnL = 0;
    let totalTrades = 0;
    
    for (const perf of this.performanceHistory.values()) {
      totalWins += perf.wins;
      totalLosses += perf.losses;
      totalNeutrals += perf.neutrals;
      totalPnL += perf.totalPnL;
      totalTrades += perf.totalTrades;
    }
    
    const winRate = totalTrades > 0 ? totalWins / totalTrades : 0;
    const profitFactor = totalLosses > 0 ? totalWins / totalLosses : (totalWins > 0 ? 99 : 0);
    
    return {
      totalTrades,
      totalWins,
      totalLosses,
      totalNeutrals,
      winRate: parseFloat((winRate * 100).toFixed(1)),
      profitFactor: parseFloat(profitFactor.toFixed(2)),
      totalPnL: parseFloat(totalPnL.toFixed(2)),
      avgPnL: totalTrades > 0 ? parseFloat((totalPnL / totalTrades).toFixed(2)) : 0,
      symbolCount: this.performanceHistory.size,
      topPerformers: this.getAllPerformance().slice(0, 5)
    };
  }
  
  /**
   * Clear history (for testing)
   */
  clearHistory() {
    this.performanceHistory.clear();
    localStorage.removeItem('signalPerformanceHistory');
  }
  
  /**
   * Save to localStorage
   */
  saveToLocalStorage() {
    try {
      if (typeof localStorage === 'undefined') return;
      const data = {};
      for (const [symbol, perf] of this.performanceHistory) {
        data[symbol] = perf;
      }
      localStorage.setItem('signalPerformanceHistory', JSON.stringify(data));
    } catch (e) {
      console.warn('Could not save to localStorage:', e.message);
    }
  }
  
  /**
   * Load from localStorage
   */
  loadFromLocalStorage() {
    try {
      if (typeof localStorage === 'undefined') return;
      const data = localStorage.getItem('signalPerformanceHistory');
      if (data) {
        const parsed = JSON.parse(data);
        for (const [symbol, perf] of Object.entries(parsed)) {
          this.performanceHistory.set(symbol, perf);
        }
      }
    } catch (e) {
      console.warn('Could not load from localStorage:', e.message);
    }
  }
}

export default SignalPerformanceTracker;