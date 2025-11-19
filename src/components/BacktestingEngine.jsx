import React, { useState, useEffect, useMemo } from 'react';

/* -------------------------------
   Advanced Backtesting Engine
---------------------------------*/

class BacktestingEngine {
  constructor() {
    this.strategies = new Map();
    this.results = new Map();
    this.historicalData = [];
    this.commission = 0.001; // 0.1% commission
    this.slippage = 0.0005; // 0.05% slippage
  }

  // Register a trading strategy
  registerStrategy(name, strategy) {
    this.strategies.set(name, strategy);
  }

  // Load historical data for backtesting
  async loadHistoricalData(symbol, timeframe = '1h', days = 365) {
    try {
      // Simulate historical data loading (in real implementation, fetch from API)
      const data = this.generateMockHistoricalData(days * 24); // hourly data
      this.historicalData = data;
      return data;
    } catch (error) {
      console.error('Error loading historical data:', error);
      return [];
    }
  }

  // Generate mock historical data for demonstration
  generateMockHistoricalData(periods) {
    const data = [];
    let price = 50000; // Starting price
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - periods / 24);

    for (let i = 0; i < periods; i++) {
      const timestamp = new Date(startDate.getTime() + i * 60 * 60 * 1000);
      
      // Generate realistic price movement
      const volatility = 0.02;
      const trend = Math.sin(i / 100) * 0.001;
      const randomChange = (Math.random() - 0.5) * volatility + trend;
      
      price = price * (1 + randomChange);
      
      const high = price * (1 + Math.random() * 0.01);
      const low = price * (1 - Math.random() * 0.01);
      const volume = 1000000 + Math.random() * 5000000;

      data.push({
        timestamp,
        open: price,
        high,
        low,
        close: price,
        volume,
        rsi: 30 + Math.random() * 40, // Mock RSI
        macd: (Math.random() - 0.5) * 100, // Mock MACD
        sma20: price * (0.98 + Math.random() * 0.04),
        sma50: price * (0.96 + Math.random() * 0.08),
        bollinger_upper: price * 1.02,
        bollinger_lower: price * 0.98,
        atr: price * 0.02,
        obv: volume * (Math.random() - 0.5)
      });
    }

    return data;
  }

  // Run backtest for a specific strategy
  async runBacktest(strategyName, parameters = {}) {
    const strategy = this.strategies.get(strategyName);
    if (!strategy) {
      throw new Error(`Strategy ${strategyName} not found`);
    }

    if (this.historicalData.length === 0) {
      throw new Error('No historical data loaded');
    }

    const portfolio = {
      cash: parameters.initialCapital || 10000,
      position: 0,
      totalValue: parameters.initialCapital || 10000,
      trades: [],
      equity: [],
      drawdowns: [],
      maxDrawdown: 0,
      winRate: 0,
      profitFactor: 0,
      sharpeRatio: 0,
      maxConsecutiveLosses: 0,
      maxConsecutiveWins: 0
    };

    let currentStreak = 0;
    let streakType = null;
    let maxDrawdownValue = 0;
    let peakValue = portfolio.totalValue;

    // Initialize strategy
    strategy.initialize(parameters);

    // Run through historical data
    for (let i = 1; i < this.historicalData.length; i++) {
      const currentBar = this.historicalData[i];
      const previousBars = this.historicalData.slice(0, i + 1);
      
      // Get strategy signal
      const signal = strategy.getSignal(currentBar, previousBars, portfolio);
      
      // Execute trades based on signal
      if (signal.action === 'BUY' && portfolio.position <= 0) {
        const price = this.getExecutionPrice(currentBar.close, 'BUY');
        const quantity = Math.floor((portfolio.cash * signal.size) / price);
        
        if (quantity > 0) {
          const cost = quantity * price * (1 + this.commission);
          
          if (cost <= portfolio.cash) {
            portfolio.cash -= cost;
            portfolio.position += quantity;
            
            portfolio.trades.push({
              timestamp: currentBar.timestamp,
              action: 'BUY',
              price,
              quantity,
              cost,
              reason: signal.reason || 'Strategy signal'
            });
          }
        }
      } else if (signal.action === 'SELL' && portfolio.position > 0) {
        const price = this.getExecutionPrice(currentBar.close, 'SELL');
        const quantity = Math.floor(portfolio.position * signal.size);
        
        if (quantity > 0) {
          const proceeds = quantity * price * (1 - this.commission);
          
          portfolio.cash += proceeds;
          portfolio.position -= quantity;
          
          portfolio.trades.push({
            timestamp: currentBar.timestamp,
            action: 'SELL',
            price,
            quantity,
            proceeds,
            reason: signal.reason || 'Strategy signal'
          });
        }
      }

      // Calculate portfolio value
      const currentPrice = currentBar.close;
      portfolio.totalValue = portfolio.cash + (portfolio.position * currentPrice);
      
      // Track equity curve
      portfolio.equity.push({
        timestamp: currentBar.timestamp,
        value: portfolio.totalValue,
        cash: portfolio.cash,
        position: portfolio.position,
        price: currentPrice
      });

      // Calculate drawdown
      if (portfolio.totalValue > peakValue) {
        peakValue = portfolio.totalValue;
      }
      
      const drawdown = (peakValue - portfolio.totalValue) / peakValue;
      portfolio.drawdowns.push(drawdown);
      
      if (drawdown > maxDrawdownValue) {
        maxDrawdownValue = drawdown;
      }
    }

    // Calculate performance metrics
    const metrics = this.calculatePerformanceMetrics(portfolio, parameters.initialCapital || 10000);
    
    const result = {
      strategyName,
      parameters,
      portfolio,
      metrics,
      startDate: this.historicalData[0].timestamp,
      endDate: this.historicalData[this.historicalData.length - 1].timestamp,
      totalBars: this.historicalData.length
    };

    this.results.set(`${strategyName}_${Date.now()}`, result);
    return result;
  }

  getExecutionPrice(marketPrice, side) {
    // Apply slippage
    const slippageMultiplier = side === 'BUY' ? (1 + this.slippage) : (1 - this.slippage);
    return marketPrice * slippageMultiplier;
  }

  calculatePerformanceMetrics(portfolio, initialCapital) {
    const trades = portfolio.trades;
    const equity = portfolio.equity;
    
    if (trades.length === 0 || equity.length === 0) {
      return {
        totalReturn: 0,
        annualizedReturn: 0,
        winRate: 0,
        profitFactor: 0,
        sharpeRatio: 0,
        maxDrawdown: 0,
        totalTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
        averageWin: 0,
        averageLoss: 0,
        largestWin: 0,
        largestLoss: 0
      };
    }

    // Calculate returns
    const finalValue = portfolio.totalValue;
    const totalReturn = (finalValue - initialCapital) / initialCapital;
    
    // Calculate time period in years
    const startDate = equity[0].timestamp;
    const endDate = equity[equity.length - 1].timestamp;
    const years = (endDate - startDate) / (365.25 * 24 * 60 * 60 * 1000);
    const annualizedReturn = Math.pow(1 + totalReturn, 1 / years) - 1;

    // Analyze trades
    const completedTrades = this.getCompletedTrades(trades);
    const winningTrades = completedTrades.filter(t => t.pnl > 0);
    const losingTrades = completedTrades.filter(t => t.pnl < 0);
    
    const winRate = completedTrades.length > 0 ? winningTrades.length / completedTrades.length : 0;
    
    const totalWins = winningTrades.reduce((sum, t) => sum + t.pnl, 0);
    const totalLosses = Math.abs(losingTrades.reduce((sum, t) => sum + t.pnl, 0));
    const profitFactor = totalLosses > 0 ? totalWins / totalLosses : totalWins > 0 ? Infinity : 0;

    const averageWin = winningTrades.length > 0 ? totalWins / winningTrades.length : 0;
    const averageLoss = losingTrades.length > 0 ? totalLosses / losingTrades.length : 0;
    
    const largestWin = winningTrades.length > 0 ? Math.max(...winningTrades.map(t => t.pnl)) : 0;
    const largestLoss = losingTrades.length > 0 ? Math.min(...losingTrades.map(t => t.pnl)) : 0;

    // Calculate Sharpe ratio
    const returns = equity.map((e, i) => i > 0 ? (e.value - equity[i-1].value) / equity[i-1].value : 0);
    const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const returnStd = Math.sqrt(returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length);
    const sharpeRatio = returnStd > 0 ? (avgReturn / returnStd) * Math.sqrt(252) : 0; // Annualized

    // Max drawdown
    const maxDrawdown = Math.max(...portfolio.drawdowns);

    return {
      totalReturn: totalReturn * 100,
      annualizedReturn: annualizedReturn * 100,
      winRate: winRate * 100,
      profitFactor,
      sharpeRatio,
      maxDrawdown: maxDrawdown * 100,
      totalTrades: completedTrades.length,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      averageWin,
      averageLoss,
      largestWin,
      largestLoss,
      finalValue,
      initialCapital
    };
  }

  getCompletedTrades(trades) {
    const completed = [];
    let position = 0;
    let entryPrice = 0;
    let entryTime = null;

    for (const trade of trades) {
      if (trade.action === 'BUY') {
        if (position === 0) {
          entryPrice = trade.price;
          entryTime = trade.timestamp;
        }
        position += trade.quantity;
      } else if (trade.action === 'SELL' && position > 0) {
        const exitPrice = trade.price;
        const quantity = Math.min(trade.quantity, position);
        const pnl = (exitPrice - entryPrice) * quantity;
        
        completed.push({
          entryTime,
          exitTime: trade.timestamp,
          entryPrice,
          exitPrice,
          quantity,
          pnl,
          returnPercent: (exitPrice - entryPrice) / entryPrice * 100
        });

        position -= quantity;
        if (position === 0) {
          entryPrice = 0;
          entryTime = null;
        }
      }
    }

    return completed;
  }

  // Get all backtest results
  getAllResults() {
    return Array.from(this.results.values());
  }

  // Compare multiple strategies
  compareStrategies(resultIds) {
    const results = resultIds.map(id => this.results.get(id)).filter(r => r);
    
    return results.map(result => ({
      name: result.strategyName,
      totalReturn: result.metrics.totalReturn,
      sharpeRatio: result.metrics.sharpeRatio,
      maxDrawdown: result.metrics.maxDrawdown,
      winRate: result.metrics.winRate,
      profitFactor: result.metrics.profitFactor,
      totalTrades: result.metrics.totalTrades
    }));
  }
}

/* -------------------------------
   Pre-built Trading Strategies
---------------------------------*/

// Simple Moving Average Crossover Strategy
class SMAStrategy {
  constructor() {
    this.name = 'SMA Crossover';
    this.shortPeriod = 20;
    this.longPeriod = 50;
    this.positionSize = 1.0;
  }

  initialize(params) {
    this.shortPeriod = params.shortPeriod || 20;
    this.longPeriod = params.longPeriod || 50;
    this.positionSize = params.positionSize || 1.0;
  }

  getSignal(currentBar, historicalData, portfolio) {
    if (historicalData.length < this.longPeriod) {
      return { action: 'HOLD', size: 0 };
    }

    const shortSMA = this.calculateSMA(historicalData, this.shortPeriod);
    const longSMA = this.calculateSMA(historicalData, this.longPeriod);
    const prevShortSMA = this.calculateSMA(historicalData.slice(0, -1), this.shortPeriod);
    const prevLongSMA = this.calculateSMA(historicalData.slice(0, -1), this.longPeriod);

    // Golden cross (bullish signal)
    if (shortSMA > longSMA && prevShortSMA <= prevLongSMA) {
      return {
        action: 'BUY',
        size: this.positionSize,
        reason: `Golden Cross: SMA${this.shortPeriod} crossed above SMA${this.longPeriod}`
      };
    }

    // Death cross (bearish signal)
    if (shortSMA < longSMA && prevShortSMA >= prevLongSMA) {
      return {
        action: 'SELL',
        size: this.positionSize,
        reason: `Death Cross: SMA${this.shortPeriod} crossed below SMA${this.longPeriod}`
      };
    }

    return { action: 'HOLD', size: 0 };
  }

  calculateSMA(data, period) {
    if (data.length < period) return 0;
    const slice = data.slice(-period);
    return slice.reduce((sum, bar) => sum + bar.close, 0) / period;
  }
}

// RSI Mean Reversion Strategy
class RSIStrategy {
  constructor() {
    this.name = 'RSI Mean Reversion';
    this.period = 14;
    this.oversoldLevel = 30;
    this.overboughtLevel = 70;
    this.positionSize = 0.5;
  }

  initialize(params) {
    this.period = params.period || 14;
    this.oversoldLevel = params.oversoldLevel || 30;
    this.overboughtLevel = params.overboughtLevel || 70;
    this.positionSize = params.positionSize || 0.5;
  }

  getSignal(currentBar, historicalData, portfolio) {
    if (historicalData.length < this.period + 1) {
      return { action: 'HOLD', size: 0 };
    }

    const rsi = this.calculateRSI(historicalData, this.period);
    const prevRSI = this.calculateRSI(historicalData.slice(0, -1), this.period);

    // Buy when RSI crosses above oversold level
    if (rsi > this.oversoldLevel && prevRSI <= this.oversoldLevel) {
      return {
        action: 'BUY',
        size: this.positionSize,
        reason: `RSI Oversold Recovery: RSI ${rsi.toFixed(2)} crossed above ${this.oversoldLevel}`
      };
    }

    // Sell when RSI crosses below overbought level
    if (rsi < this.overboughtLevel && prevRSI >= this.overboughtLevel) {
      return {
        action: 'SELL',
        size: this.positionSize,
        reason: `RSI Overbought Correction: RSI ${rsi.toFixed(2)} crossed below ${this.overboughtLevel}`
      };
    }

    return { action: 'HOLD', size: 0 };
  }

  calculateRSI(data, period) {
    if (data.length < period + 1) return 50;

    let gains = 0;
    let losses = 0;

    for (let i = data.length - period; i < data.length; i++) {
      const change = data[i].close - data[i - 1].close;
      if (change > 0) {
        gains += change;
      } else {
        losses += Math.abs(change);
      }
    }

    const avgGain = gains / period;
    const avgLoss = losses / period;

    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }
}

// MACD Strategy
class MACDStrategy {
  constructor() {
    this.name = 'MACD Crossover';
    this.fastPeriod = 12;
    this.slowPeriod = 26;
    this.signalPeriod = 9;
    this.positionSize = 0.8;
  }

  initialize(params) {
    this.fastPeriod = params.fastPeriod || 12;
    this.slowPeriod = params.slowPeriod || 26;
    this.signalPeriod = params.signalPeriod || 9;
    this.positionSize = params.positionSize || 0.8;
  }

  getSignal(currentBar, historicalData, portfolio) {
    if (historicalData.length < this.slowPeriod + this.signalPeriod) {
      return { action: 'HOLD', size: 0 };
    }

    const macd = this.calculateMACD(historicalData);
    const prevMACD = this.calculateMACD(historicalData.slice(0, -1));

    // Bullish crossover
    if (macd.macd > macd.signal && prevMACD.macd <= prevMACD.signal) {
      return {
        action: 'BUY',
        size: this.positionSize,
        reason: `MACD Bullish Crossover: MACD ${macd.macd.toFixed(4)} crossed above Signal ${macd.signal.toFixed(4)}`
      };
    }

    // Bearish crossover
    if (macd.macd < macd.signal && prevMACD.macd >= prevMACD.signal) {
      return {
        action: 'SELL',
        size: this.positionSize,
        reason: `MACD Bearish Crossover: MACD ${macd.macd.toFixed(4)} crossed below Signal ${macd.signal.toFixed(4)}`
      };
    }

    return { action: 'HOLD', size: 0 };
  }

  calculateMACD(data) {
    const fastEMA = this.calculateEMA(data, this.fastPeriod);
    const slowEMA = this.calculateEMA(data, this.slowPeriod);
    const macd = fastEMA - slowEMA;
    
    // For signal line, we'd need to calculate EMA of MACD values
    // Simplified version using current MACD as signal
    const signal = macd * 0.9; // Simplified signal line
    
    return { macd, signal, histogram: macd - signal };
  }

  calculateEMA(data, period) {
    if (data.length < period) return data[data.length - 1]?.close || 0;
    
    const multiplier = 2 / (period + 1);
    let ema = data.slice(0, period).reduce((sum, bar) => sum + bar.close, 0) / period;
    
    for (let i = period; i < data.length; i++) {
      ema = (data[i].close * multiplier) + (ema * (1 - multiplier));
    }
    
    return ema;
  }
}

export { BacktestingEngine, SMAStrategy, RSIStrategy, MACDStrategy };