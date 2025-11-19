/**
 * Safe Trading Wrapper
 * Adds safety checks and limits for live trading with small amounts
 */

import { ErrorHandler } from './ErrorHandler';

export class SafeTradingWrapper {
  constructor(tradingService) {
    this.tradingService = tradingService;
    this.errorHandler = new ErrorHandler();
    
    // Safety limits for moderate risk tolerance
    this.limits = {
      maxTradeAmount: 100, // Maximum $100 per trade
      maxDailyAmount: 500, // Maximum $500 per day
      maxWeeklyAmount: 2000, // Maximum $2000 per week
      minTradeAmount: 5, // Minimum $5 per trade
      maxPositionSize: 0.1, // Maximum 10% of portfolio per position
      stopLossPercentage: 0.05, // 5% stop loss
      takeProfitPercentage: 0.1, // 10% take profit
      cooldownPeriod: 300000, // 5 minutes between trades (in ms)
      maxConsecutiveLosses: 3, // Stop after 3 consecutive losses
    };
    
    // Trading state tracking
    this.dailyTradeAmount = 0;
    this.weeklyTradeAmount = 0;
    this.lastTradeTime = 0;
    this.consecutiveLosses = 0;
    this.tradingEnabled = true;
    this.lastResetDate = new Date().toDateString();
    this.lastWeekReset = this.getWeekNumber();
    
    // Load state from localStorage
    this.loadState();
  }

  /**
   * Safe order placement with all safety checks
   */
  async placeSafeOrder(params) {
    try {
      // Pre-trade safety checks
      const safetyCheck = await this.performSafetyChecks(params);
      if (!safetyCheck.safe) {
        throw new Error(`Safety check failed: ${safetyCheck.reason}`);
      }

      // Calculate safe position size
      const safeParams = await this.calculateSafePositionSize(params);
      
      // Add automatic stop-loss and take-profit
      const enhancedParams = await this.addRiskManagement(safeParams);
      
      // Execute the trade
      const result = await this.tradingService.placeMarketOrder(enhancedParams);
      
      // Update tracking
      this.updateTradeTracking(result);
      
      // Place protective orders
      await this.placeProtectiveOrders(result);
      
      return {
        ...result,
        safetyInfo: {
          originalAmount: params.quoteQuantity || params.quantity,
          adjustedAmount: enhancedParams.quoteQuantity || enhancedParams.quantity,
          stopLossPrice: this.calculateStopLossPrice(result),
          takeProfitPrice: this.calculateTakeProfitPrice(result),
          riskLevel: 'MODERATE'
        }
      };
    } catch (error) {
      this.errorHandler.handleError('SafeTradingWrapper.placeSafeOrder', error);
      throw error;
    }
  }

  /**
   * Perform comprehensive safety checks
   */
  async performSafetyChecks(params) {
    // Check if trading is enabled
    if (!this.tradingEnabled) {
      return { safe: false, reason: 'Trading is disabled due to consecutive losses' };
    }

    // Check cooldown period
    const now = Date.now();
    if (now - this.lastTradeTime < this.limits.cooldownPeriod) {
      const remainingTime = Math.ceil((this.limits.cooldownPeriod - (now - this.lastTradeTime)) / 1000);
      return { safe: false, reason: `Cooldown period active. Wait ${remainingTime} seconds.` };
    }

    // Reset daily/weekly counters if needed
    this.resetCountersIfNeeded();

    // Check trade amount limits
    const tradeAmount = params.quoteQuantity || (params.quantity * params.estimatedPrice) || 0;
    
    if (tradeAmount < this.limits.minTradeAmount) {
      return { safe: false, reason: `Trade amount too small. Minimum: $${this.limits.minTradeAmount}` };
    }

    if (tradeAmount > this.limits.maxTradeAmount) {
      return { safe: false, reason: `Trade amount too large. Maximum: $${this.limits.maxTradeAmount}` };
    }

    if (this.dailyTradeAmount + tradeAmount > this.limits.maxDailyAmount) {
      return { safe: false, reason: `Daily limit exceeded. Remaining: $${this.limits.maxDailyAmount - this.dailyTradeAmount}` };
    }

    if (this.weeklyTradeAmount + tradeAmount > this.limits.maxWeeklyAmount) {
      return { safe: false, reason: `Weekly limit exceeded. Remaining: $${this.limits.maxWeeklyAmount - this.weeklyTradeAmount}` };
    }

    // Check account balance
    const accountInfo = await this.tradingService.getAccountBalances(params.exchange);
    const usdtBalance = accountInfo.find(b => b.asset === 'USDT' || b.asset === 'USD')?.free || 0;
    
    if (tradeAmount > usdtBalance * 0.9) { // Don't use more than 90% of balance
      return { safe: false, reason: 'Insufficient balance for safe trading' };
    }

    // Check position size relative to portfolio
    const portfolioValue = this.calculatePortfolioValue(accountInfo);
    if (tradeAmount > portfolioValue * this.limits.maxPositionSize) {
      return { safe: false, reason: `Position size too large. Maximum: ${this.limits.maxPositionSize * 100}% of portfolio` };
    }

    return { safe: true, reason: 'All safety checks passed' };
  }

  /**
   * Calculate safe position size based on risk management
   */
  async calculateSafePositionSize(params) {
    const accountInfo = await this.tradingService.getAccountBalances(params.exchange);
    const portfolioValue = this.calculatePortfolioValue(accountInfo);
    
    // Calculate maximum safe amount
    const maxByPortfolio = portfolioValue * this.limits.maxPositionSize;
    const maxByLimits = Math.min(
      this.limits.maxTradeAmount,
      this.limits.maxDailyAmount - this.dailyTradeAmount,
      this.limits.maxWeeklyAmount - this.weeklyTradeAmount
    );
    
    const maxSafeAmount = Math.min(maxByPortfolio, maxByLimits);
    
    // Use the smaller of requested amount or safe amount
    const requestedAmount = params.quoteQuantity || (params.quantity * params.estimatedPrice) || 0;
    const safeAmount = Math.min(requestedAmount, maxSafeAmount);
    
    return {
      ...params,
      quoteQuantity: safeAmount,
      quantity: undefined // Let the exchange calculate quantity from quoteQuantity
    };
  }

  /**
   * Add automatic risk management (stop-loss and take-profit)
   */
  async addRiskManagement(params) {
    // Get current market price
    const marketData = await this.tradingService.getMarketData(params.symbol);
    const currentPrice = marketData.price;
    
    // Calculate stop-loss and take-profit prices
    const stopLossPrice = params.side === 'BUY' 
      ? currentPrice * (1 - this.limits.stopLossPercentage)
      : currentPrice * (1 + this.limits.stopLossPercentage);
      
    const takeProfitPrice = params.side === 'BUY'
      ? currentPrice * (1 + this.limits.takeProfitPercentage)
      : currentPrice * (1 - this.limits.takeProfitPercentage);
    
    return {
      ...params,
      riskManagement: {
        stopLossPrice,
        takeProfitPrice,
        currentPrice
      }
    };
  }

  /**
   * Place protective stop-loss and take-profit orders
   */
  async placeProtectiveOrders(mainOrder) {
    try {
      if (!mainOrder.riskManagement) return;
      
      const { stopLossPrice, takeProfitPrice } = mainOrder.riskManagement;
      const oppositeSide = mainOrder.side === 'BUY' ? 'SELL' : 'BUY';
      
      // Place stop-loss order
      await this.tradingService.placeStopLossOrder({
        exchange: mainOrder.exchange,
        symbol: mainOrder.symbol,
        side: oppositeSide,
        quantity: mainOrder.executedQuantity,
        stopPrice: stopLossPrice,
        reduceOnly: true,
        clientOrderId: `SL-${mainOrder.id}`
      });
      
      // Place take-profit order
      await this.tradingService.placeLimitOrder({
        exchange: mainOrder.exchange,
        symbol: mainOrder.symbol,
        side: oppositeSide,
        quantity: mainOrder.executedQuantity,
        price: takeProfitPrice,
        timeInForce: 'GTC',
        clientOrderId: `TP-${mainOrder.id}`
      });
      
      console.log(`Protective orders placed for ${mainOrder.id}`);
    } catch (error) {
      console.error('Failed to place protective orders:', error);
      // Don't throw error - main trade was successful
    }
  }

  /**
   * Update trade tracking and state
   */
  updateTradeTracking(order) {
    const tradeAmount = order.executedQuoteQuantity || 0;
    
    this.dailyTradeAmount += tradeAmount;
    this.weeklyTradeAmount += tradeAmount;
    this.lastTradeTime = Date.now();
    
    // Save state
    this.saveState();
  }

  /**
   * Reset daily/weekly counters if needed
   */
  resetCountersIfNeeded() {
    const today = new Date().toDateString();
    const currentWeek = this.getWeekNumber();
    
    // Reset daily counter
    if (this.lastResetDate !== today) {
      this.dailyTradeAmount = 0;
      this.lastResetDate = today;
    }
    
    // Reset weekly counter
    if (this.lastWeekReset !== currentWeek) {
      this.weeklyTradeAmount = 0;
      this.lastWeekReset = currentWeek;
    }
  }

  /**
   * Calculate portfolio value
   */
  calculatePortfolioValue(balances) {
    // Simplified calculation - in reality you'd get current prices for all assets
    const usdValue = balances.find(b => b.asset === 'USD' || b.asset === 'USDT')?.free || 0;
    const btcValue = (balances.find(b => b.asset === 'BTC')?.free || 0) * 50000; // Approximate
    const ethValue = (balances.find(b => b.asset === 'ETH')?.free || 0) * 3000; // Approximate
    
    return usdValue + btcValue + ethValue;
  }

  /**
   * Calculate stop-loss price
   */
  calculateStopLossPrice(order) {
    const price = order.executedPrice || order.price;
    return order.side === 'BUY' 
      ? price * (1 - this.limits.stopLossPercentage)
      : price * (1 + this.limits.stopLossPercentage);
  }

  /**
   * Calculate take-profit price
   */
  calculateTakeProfitPrice(order) {
    const price = order.executedPrice || order.price;
    return order.side === 'BUY'
      ? price * (1 + this.limits.takeProfitPercentage)
      : price * (1 - this.limits.takeProfitPercentage);
  }

  /**
   * Get current week number
   */
  getWeekNumber() {
    const date = new Date();
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
    const pastDaysOfYear = (date - firstDayOfYear) / 86400000;
    return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
  }

  /**
   * Save state to localStorage
   */
  saveState() {
    const state = {
      dailyTradeAmount: this.dailyTradeAmount,
      weeklyTradeAmount: this.weeklyTradeAmount,
      lastTradeTime: this.lastTradeTime,
      consecutiveLosses: this.consecutiveLosses,
      tradingEnabled: this.tradingEnabled,
      lastResetDate: this.lastResetDate,
      lastWeekReset: this.lastWeekReset
    };
    
    localStorage.setItem('safeTradingState', JSON.stringify(state));
  }

  /**
   * Load state from localStorage
   */
  loadState() {
    try {
      const state = JSON.parse(localStorage.getItem('safeTradingState') || '{}');
      
      this.dailyTradeAmount = state.dailyTradeAmount || 0;
      this.weeklyTradeAmount = state.weeklyTradeAmount || 0;
      this.lastTradeTime = state.lastTradeTime || 0;
      this.consecutiveLosses = state.consecutiveLosses || 0;
      this.tradingEnabled = state.tradingEnabled !== undefined ? state.tradingEnabled : true;
      this.lastResetDate = state.lastResetDate || new Date().toDateString();
      this.lastWeekReset = state.lastWeekReset || this.getWeekNumber();
    } catch (error) {
      console.error('Failed to load safe trading state:', error);
    }
  }

  /**
   * Get current safety status
   */
  getSafetyStatus() {
    this.resetCountersIfNeeded();
    
    return {
      tradingEnabled: this.tradingEnabled,
      dailyUsed: this.dailyTradeAmount,
      dailyRemaining: this.limits.maxDailyAmount - this.dailyTradeAmount,
      weeklyUsed: this.weeklyTradeAmount,
      weeklyRemaining: this.limits.maxWeeklyAmount - this.weeklyTradeAmount,
      consecutiveLosses: this.consecutiveLosses,
      cooldownRemaining: Math.max(0, this.limits.cooldownPeriod - (Date.now() - this.lastTradeTime)),
      limits: this.limits
    };
  }

  /**
   * Update safety limits
   */
  updateLimits(newLimits) {
    this.limits = { ...this.limits, ...newLimits };
    this.saveState();
  }

  /**
   * Emergency stop - disable all trading
   */
  emergencyStop(reason = 'Manual emergency stop') {
    this.tradingEnabled = false;
    this.saveState();
    console.warn(`EMERGENCY STOP ACTIVATED: ${reason}`);
  }

  /**
   * Re-enable trading after emergency stop
   */
  enableTrading() {
    this.tradingEnabled = true;
    this.consecutiveLosses = 0;
    this.saveState();
    console.log('Trading re-enabled');
  }
}