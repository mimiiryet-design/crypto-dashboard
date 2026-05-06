export class BinaryOptionsStrategy {
  constructor(config = {}) {
    this.debug = config.debug !== false;
    
    this.config = {
      minConfidenceThreshold: 0.60,
      finalConfirmationThreshold: 0.55,
      binaryExpiry: 60000,
      entryWindow: 2000,
      exitWindow: 5000,
      decisionPoint: 55000,
      confirmationPeriod: 10000,
      maxDrawdown: 0.02,
      dailyLossLimit: 0.10
    };

    this.activeTrades = new Map();
    this.tradeHistory = [];
    this.dailyStats = {
      tradesExecuted: 0,
      wins: 0,
      losses: 0,
      totalProfit: 0,
      winRate: 0,
      resetTime: Date.now()
    };

    this.candleCache = new Map();
  }

  validateSignalForBinary(signal) {
    if (!signal) return null;

    const validation = {
      isValid: false,
      confidence: signal.confidence || 0,
      reason: '',
      originalSignal: signal
    };

    if (validation.confidence < this.config.minConfidenceThreshold) {
      validation.reason = `Confidence ${(validation.confidence * 100).toFixed(1)}% below minimum ${(this.config.minConfidenceThreshold * 100).toFixed(0)}%`;
      return validation;
    }

    if (!['buy', 'sell'].includes(signal.direction)) {
      validation.reason = `Invalid direction: ${signal.direction}`;
      return validation;
    }

    if (this.dailyStats.totalProfit <= -this.config.dailyLossLimit) {
      validation.reason = 'Daily loss limit reached';
      return validation;
    }

    validation.isValid = true;
    validation.reason = `Valid signal: ${signal.type} (${signal.direction.toUpperCase()})`;

    return validation;
  }

  createBinaryTrade(signal, entryPrice, currentTime, symbol) {
    const tradeId = `BIN-${symbol}-${currentTime}-${Math.random().toString(36).substring(7)}`;

    const trade = {
      id: tradeId,
      symbol,
      direction: signal.direction,
      entryPrice,
      entryTime: currentTime,
      expiryTime: currentTime + this.config.binaryExpiry,
      signalType: signal.type,
      signalConfidence: signal.confidence,
      status: 'active',
      exitPrice: null,
      exitTime: null,
      result: null,
      profitLoss: null,
      priceHistory: [{ time: currentTime, price: entryPrice }],
      confirmationSignals: [],
      shouldExit: false,
      exitReason: null
    };

    this.activeTrades.set(tradeId, trade);
    
    if (this.debug) {
      console.log(`[📊 Binary] New trade: ${tradeId}`);
      console.log(`  Direction: ${signal.direction.toUpperCase()}`);
      console.log(`  Entry: $${entryPrice.toFixed(2)} | Confidence: ${(signal.confidence * 100).toFixed(0)}%`);
      console.log(`  Expiry: ${new Date(trade.expiryTime).toLocaleTimeString()}`);
    }

    return trade;
  }

  updateTradeWithPrice(tradeId, currentPrice, currentTime) {
    const trade = this.activeTrades.get(tradeId);
    if (!trade) return null;

    trade.priceHistory.push({ time: currentTime, price: currentPrice });

    const timeElapsed = currentTime - trade.entryTime;

    if (timeElapsed >= this.config.decisionPoint - this.config.confirmationPeriod) {
      if (timeElapsed >= this.config.decisionPoint) {
        trade.shouldExit = true;
        trade.exitReason = 'Candle close approaching';
      }
    }

    if (currentTime >= trade.expiryTime) {
      return this.closeBinaryTrade(tradeId, currentPrice, currentTime);
    }

    return trade;
  }

  addFinalConfirmation(tradeId, confirmationSignal) {
    const trade = this.activeTrades.get(tradeId);
    if (!trade) return false;

    const timeElapsed = Date.now() - trade.entryTime;
    
    if (timeElapsed < this.config.decisionPoint - this.config.confirmationPeriod) {
      if (this.debug) {
        console.log(`[⏳ Binary] Confirmation too early (${timeElapsed}ms)`);
      }
      return false;
    }

    trade.confirmationSignals.push({
      signal: confirmationSignal,
      time: Date.now(),
      confidence: confirmationSignal.confidence
    });

    const avgConfidence = trade.confirmationSignals.reduce((sum, s) => sum + s.signal.confidence, 0) / 
                          trade.confirmationSignals.length;

    if (this.debug) {
      console.log(`[✓ Binary] Added confirmation: ${confirmationSignal.type}`);
      console.log(`  Avg Confidence: ${(avgConfidence * 100).toFixed(0)}%`);
    }

    return true;
  }

  closeBinaryTrade(tradeId, exitPrice, exitTime) {
    const trade = this.activeTrades.get(tradeId);
    if (!trade) return null;

    trade.exitPrice = exitPrice;
    trade.exitTime = exitTime;
    trade.status = 'closed';

    const profitLoss = trade.direction === 'buy' 
      ? (exitPrice - trade.entryPrice) / trade.entryPrice
      : (trade.entryPrice - exitPrice) / trade.entryPrice;

    trade.result = profitLoss > 0 ? 'WIN' : profitLoss < 0 ? 'LOSS' : 'BREAK_EVEN';
    trade.profitLoss = profitLoss;

    this.activeTrades.delete(tradeId);
    this.tradeHistory.push(trade);
    
    this.dailyStats.tradesExecuted++;
    if (trade.result === 'WIN') {
      this.dailyStats.wins++;
      this.dailyStats.totalProfit += profitLoss;
    } else if (trade.result === 'LOSS') {
      this.dailyStats.losses++;
      this.dailyStats.totalProfit += profitLoss;
    }
    
    this.dailyStats.winRate = this.dailyStats.wins / Math.max(this.dailyStats.tradesExecuted, 1);

    if (this.debug) {
      console.log(`[${trade.result === 'WIN' ? '✅' : trade.result === 'LOSS' ? '❌' : '⚪'} Binary] Trade closed: ${tradeId}`);
      console.log(`  Result: ${trade.result} | P&L: ${(profitLoss * 100).toFixed(2)}%`);
      console.log(`  Entry: $${trade.entryPrice.toFixed(2)} → Exit: $${exitPrice.toFixed(2)}`);
      console.log(`  Daily: ${this.dailyStats.wins}W/${this.dailyStats.losses}L (${(this.dailyStats.winRate * 100).toFixed(1)}%)`);
    }

    return trade;
  }

  getActiveTrades() {
    return Array.from(this.activeTrades.values());
  }

  getRecentTrades(limit = 10) {
    return this.tradeHistory.slice(-limit);
  }

  getDailyStats() {
    return { ...this.dailyStats };
  }

  resetDailyStats() {
    this.dailyStats = {
      tradesExecuted: 0,
      wins: 0,
      losses: 0,
      totalProfit: 0,
      winRate: 0,
      resetTime: Date.now()
    };
  }

  predictCandle(priceData, signal, lookaheadBars = 3) {
    if (!priceData || priceData.length < 2) return null;

    const closes = priceData.map(d => d.close);
    const currentClose = closes[closes.length - 1];
    const prevClose = closes[closes.length - 2];

    const momentum = currentClose > prevClose ? 'up' : 'down';
    const priceChange = Math.abs(currentClose - prevClose) / prevClose;

    const prediction = {
      direction: signal.direction,
      currentPrice: currentClose,
      momentum,
      priceChange,
      expectedClosedirection: momentum === 'up' ? 'higher' : 'lower',
      confidence: signal.confidence,
      alignsWithSignal: (signal.direction === 'buy' && momentum === 'up') || 
                       (signal.direction === 'sell' && momentum === 'down'),
      strength: priceChange > 0.005 ? 'strong' : priceChange > 0.002 ? 'medium' : 'weak'
    };

    return prediction;
  }

  getSignalQualityScore(signal) {
    let score = signal.confidence * 100;

    if (signal.strength === 'very_high') score += 5;
    else if (signal.strength === 'high') score += 2;

    if (signal.type.includes('trend_reversal')) score += 3;
    if (signal.type.includes('oversold') || signal.type.includes('overbought')) score += 2;

    return Math.min(score, 100);
  }

  shouldAutoExit(tradeId, currentPrice, currentTime) {
    const trade = this.activeTrades.get(tradeId);
    if (!trade) return false;

    const timeElapsed = currentTime - trade.entryTime;
    const priceChange = Math.abs((currentPrice - trade.entryPrice) / trade.entryPrice);

    if (timeElapsed >= this.config.decisionPoint) {
      return true;
    }

    if (priceChange > 0.015 && timeElapsed > 30000) {
      return true;
    }

    return false;
  }

  generateBinaryReport() {
    const totalTrades = this.dailyStats.tradesExecuted;
    const totalWins = this.dailyStats.wins;
    const totalLosses = this.dailyStats.losses;
    const winRate = this.dailyStats.winRate;
    const profitLoss = this.dailyStats.totalProfit;

    const avgWin = totalWins > 0 
      ? this.tradeHistory.filter(t => t.result === 'WIN').reduce((sum, t) => sum + t.profitLoss, 0) / totalWins 
      : 0;

    const avgLoss = totalLosses > 0 
      ? Math.abs(this.tradeHistory.filter(t => t.result === 'LOSS').reduce((sum, t) => sum + t.profitLoss, 0) / totalLosses)
      : 0;

    const profitFactor = avgLoss > 0 ? avgWin / avgLoss : (avgWin > 0 ? 999 : 0);

    return {
      totalTrades,
      totalWins,
      totalLosses,
      winRate: (winRate * 100).toFixed(1),
      totalProfitLoss: (profitLoss * 100).toFixed(2),
      avgWinPercent: (avgWin * 100).toFixed(3),
      avgLossPercent: (avgLoss * 100).toFixed(3),
      profitFactor: profitFactor.toFixed(2),
      expectancy: ((avgWin * winRate - avgLoss * (1 - winRate)) * 100).toFixed(3),
      activeTrades: this.activeTrades.size,
      resetTime: this.dailyStats.resetTime
    };
  }
}
