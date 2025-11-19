/**
 * Portfolio Management System
 * Essential for personal trading and analysis
 */

export class PortfolioManager {
  constructor() {
    this.positions = new Map();
    this.trades = [];
    this.totalValue = 0;
    this.totalInvested = 0;
    this.totalPnL = 0;
    this.listeners = new Set();
    
    // Balance management
    this.cashBalance = 0; // Available cash balance
    this.botAllocation = 0; // Funds allocated to bot trading
    this.totalDeposited = 0; // Total funds deposited
    this.balanceHistory = []; // Track balance changes
  }

  // Add a position
  addPosition(symbol, quantity, averagePrice, timestamp = Date.now()) {
    const position = {
      symbol,
      quantity,
      averagePrice,
      currentPrice: averagePrice,
      value: quantity * averagePrice,
      pnl: 0,
      pnlPercent: 0,
      timestamp,
      lastUpdate: timestamp
    };

    this.positions.set(symbol, position);
    this.addTrade('BUY', symbol, quantity, averagePrice, timestamp);
    this.calculateTotals();
    this.notifyListeners();
  }

  // Update position with current market price
  updatePosition(symbol, currentPrice) {
    const position = this.positions.get(symbol);
    if (!position) return;

    position.currentPrice = currentPrice;
    position.value = position.quantity * currentPrice;
    position.pnl = (currentPrice - position.averagePrice) * position.quantity;
    position.pnlPercent = ((currentPrice - position.averagePrice) / position.averagePrice) * 100;
    position.lastUpdate = Date.now();

    this.calculateTotals();
    this.notifyListeners();
  }

  // Close position
  closePosition(symbol, price = null, timestamp = Date.now()) {
    const position = this.positions.get(symbol);
    if (!position) return;

    const closePrice = price || position.currentPrice;
    this.addTrade('SELL', symbol, position.quantity, closePrice, timestamp);
    this.positions.delete(symbol);
    this.calculateTotals();
    this.notifyListeners();
  }

  // Add trade to history
  addTrade(type, symbol, quantity, price, timestamp = Date.now()) {
    const trade = {
      id: `${timestamp}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      symbol,
      quantity,
      price,
      value: quantity * price,
      timestamp,
      date: new Date(timestamp)
    };

    this.trades.push(trade);
    
    // Keep only last 1000 trades
    if (this.trades.length > 1000) {
      this.trades = this.trades.slice(-1000);
    }
  }

  // Balance Management Methods
  
  // Deposit funds to portfolio
  depositFunds(amount, description = 'Deposit') {
    if (amount <= 0) return false;
    
    this.cashBalance += amount;
    this.totalDeposited += amount;
    
    this.addBalanceHistory('DEPOSIT', amount, description);
    this.notifyListeners();
    return true;
  }
  
  // Withdraw funds from portfolio
  withdrawFunds(amount, description = 'Withdrawal') {
    if (amount <= 0 || amount > this.cashBalance) return false;
    
    this.cashBalance -= amount;
    
    this.addBalanceHistory('WITHDRAWAL', -amount, description);
    this.notifyListeners();
    return true;
  }
  
  // Allocate funds to bot trading
  allocateToBot(amount) {
    if (amount <= 0 || amount > this.cashBalance) return false;
    
    this.cashBalance -= amount;
    this.botAllocation += amount;
    
    this.addBalanceHistory('BOT_ALLOCATION', amount, 'Allocated to trading bot');
    this.notifyListeners();
    return true;
  }
  
  // Deallocate funds from bot trading
  deallocateFromBot(amount) {
    if (amount <= 0 || amount > this.botAllocation) return false;
    
    this.botAllocation -= amount;
    this.cashBalance += amount;
    
    this.addBalanceHistory('BOT_DEALLOCATION', -amount, 'Deallocated from trading bot');
    this.notifyListeners();
    return true;
  }
  
  // Add balance history entry
  addBalanceHistory(type, amount, description, timestamp = Date.now()) {
    const entry = {
      id: `${timestamp}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      amount,
      description,
      timestamp,
      date: new Date(timestamp),
      balanceAfter: this.cashBalance,
      botAllocationAfter: this.botAllocation
    };
    
    this.balanceHistory.push(entry);
    
    // Keep only last 500 balance entries
    if (this.balanceHistory.length > 500) {
      this.balanceHistory = this.balanceHistory.slice(-500);
    }
  }

  // Calculate portfolio totals
  calculateTotals() {
    this.totalValue = 0;
    this.totalInvested = 0;
    this.totalPnL = 0;

    for (const position of this.positions.values()) {
      this.totalValue += position.value;
      this.totalInvested += position.quantity * position.averagePrice;
      this.totalPnL += position.pnl;
    }
  }

  // Get portfolio summary
  getPortfolioSummary() {
    const totalPnLPercent = this.totalInvested > 0 ? (this.totalPnL / this.totalInvested) * 100 : 0;
    const totalPortfolioValue = this.cashBalance + this.botAllocation + this.totalValue;
    
    return {
      // Crypto positions
      totalValue: this.totalValue,
      totalInvested: this.totalInvested,
      totalPnL: this.totalPnL,
      totalPnLPercent,
      positionCount: this.positions.size,
      
      // Balance information
      cashBalance: this.cashBalance,
      botAllocation: this.botAllocation,
      totalDeposited: this.totalDeposited,
      totalPortfolioValue,
      
      // Allocation percentages
      cashPercentage: totalPortfolioValue > 0 ? (this.cashBalance / totalPortfolioValue) * 100 : 0,
      botPercentage: totalPortfolioValue > 0 ? (this.botAllocation / totalPortfolioValue) * 100 : 0,
      cryptoPercentage: totalPortfolioValue > 0 ? (this.totalValue / totalPortfolioValue) * 100 : 0,
      
      lastUpdate: Date.now()
    };
  }

  // Get all positions
  getPositions() {
    return Array.from(this.positions.values());
  }

  // Get position by symbol
  getPosition(symbol) {
    return this.positions.get(symbol);
  }

  // Get recent trades
  getRecentTrades(limit = 50) {
    return this.trades.slice(-limit).reverse();
  }
  
  // Get balance history
  getBalanceHistory(limit = 50) {
    return this.balanceHistory.slice(-limit).reverse();
  }

  // Get trading statistics
  getTradingStats() {
    const buyTrades = this.trades.filter(t => t.type === 'BUY');
    const sellTrades = this.trades.filter(t => t.type === 'SELL');
    
    const totalBuyValue = buyTrades.reduce((sum, t) => sum + t.value, 0);
    const totalSellValue = sellTrades.reduce((sum, t) => sum + t.value, 0);
    
    return {
      totalTrades: this.trades.length,
      buyTrades: buyTrades.length,
      sellTrades: sellTrades.length,
      totalBuyValue,
      totalSellValue,
      averageBuyPrice: buyTrades.length > 0 ? totalBuyValue / buyTrades.length : 0,
      averageSellPrice: sellTrades.length > 0 ? totalSellValue / sellTrades.length : 0
    };
  }

  // Subscribe to portfolio updates
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // Notify all listeners
  notifyListeners() {
    this.listeners.forEach(listener => {
      try {
        listener(this.getPortfolioSummary());
      } catch (error) {
        console.error('Error notifying portfolio listener:', error);
      }
    });
  }

  // Export portfolio data
  exportData() {
    return {
      positions: Array.from(this.positions.entries()),
      trades: this.trades,
      balanceHistory: this.balanceHistory,
      cashBalance: this.cashBalance,
      botAllocation: this.botAllocation,
      totalDeposited: this.totalDeposited,
      summary: this.getPortfolioSummary(),
      stats: this.getTradingStats(),
      exportDate: new Date().toISOString()
    };
  }

  // Import portfolio data
  importData(data) {
    try {
      this.positions = new Map(data.positions || []);
      this.trades = data.trades || [];
      this.balanceHistory = data.balanceHistory || [];
      this.cashBalance = data.cashBalance || 0;
      this.botAllocation = data.botAllocation || 0;
      this.totalDeposited = data.totalDeposited || 0;
      this.calculateTotals();
      this.notifyListeners();
      return true;
    } catch (error) {
      console.error('Error importing portfolio data:', error);
      return false;
    }
  }

  // Save to localStorage
  saveToStorage() {
    try {
      const data = this.exportData();
      localStorage.setItem('crypto-portfolio', JSON.stringify(data));
      return true;
    } catch (error) {
      console.error('Error saving portfolio to storage:', error);
      return false;
    }
  }

  // Load from localStorage
  loadFromStorage() {
    try {
      const data = localStorage.getItem('crypto-portfolio');
      if (data) {
        return this.importData(JSON.parse(data));
      }
      return false;
    } catch (error) {
      console.error('Error loading portfolio from storage:', error);
      return false;
    }
  }
}

// Singleton instance
export const portfolioManager = new PortfolioManager();