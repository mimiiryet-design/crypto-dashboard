// Enhanced Trading Bot with Advanced Risk Management
import { enhancedRiskManagement } from '../services/EnhancedRiskManagement';
import { NeuralPricePrediction } from './NeuralPricePrediction';
import { AdvancedSentimentAnalysis } from './AdvancedSentimentAnalysis';

export class EnhancedTradingBot {
  constructor() {
    this.neuralPricePrediction = new NeuralPricePrediction();
    this.sentimentAnalysis = new AdvancedSentimentAnalysis();
    
    this.status = {
      isActive: false,
      lastAnalysis: null,
      activePositions: [],
      tradingHistory: [],
      profitLoss: {
        total: 0,
        daily: 0,
        weekly: 0,
        monthly: 0
      },
      winRate: 0,
      averageProfit: 0,
      averageLoss: 0
    };
    
    this.settings = {
      // Trading settings
      timeframes: ['1h', '4h', '1d'],
      primaryTimeframe: '4h',
      maxPositionsPerSymbol: 1,
      maxTotalPositions: 5,
      
      // Signal thresholds
      strongBuyThreshold: 0.8,
      buyThreshold: 0.6,
      sellThreshold: 0.4,
      strongSellThreshold: 0.2,
      
      // Position management
      takeProfitLevels: [
        { percent: 0.05, size: 0.3 }, // Take 30% profit at 5% gain
        { percent: 0.10, size: 0.3 }, // Take 30% profit at 10% gain
        { percent: 0.20, size: 0.4 }  // Take 40% profit at 20% gain
      ],
      
      // Trading frequency limits
      minTimeBetweenTrades: 3600000, // 1 hour in milliseconds
      maxDailyTrades: 5,
      
      // Risk management integration
      useEnhancedRiskManagement: true,
      defaultStopLossPercent: 0.05,
      trailingStopEnabled: true,
      trailingStopPercent: 0.5
    };
    
    this.lastTradeTime = 0;
    this.dailyTradeCount = 0;
    this.dailyTradeReset = null;
  }
  
  // Get current bot status
  getStatus() {
    return {
      ...this.status,
      settings: this.settings
    };
  }
  
  // Update bot settings
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    return this.settings;
  }
  
  // Analyze market data and generate trading signal
  async analyzeMarket(symbol, marketData, technicalData) {
    // Record analysis time
    const analysisTime = new Date();
    this.status.lastAnalysis = analysisTime;
    
    try {
      // Get neural price prediction
      const pricePrediction = await this.neuralPricePrediction.predictPrice(symbol, marketData);
      
      // Get sentiment analysis
      const sentimentData = this.sentimentAnalysis.analyzeSentiment(
        marketData, 
        { ratio: technicalData.volumeRatio || 1 }
      );
      
      // Combine signals
      const combinedScore = this.combineSignals(pricePrediction, sentimentData, technicalData);
      
      // Determine trading signal
      const signal = this.determineSignal(combinedScore);
      
      // Calculate position sizing if signal is actionable
      let positionSizing = null;
      if (signal !== 'NEUTRAL') {
        positionSizing = this.calculatePositionSizing(symbol, signal, marketData);
      }
      
      // Check for position management recommendations
      const positionManagement = this.checkPositionManagement(symbol, marketData, technicalData);
      
      // Construct final signal
      const tradingSignal = {
        symbol,
        signal,
        score: combinedScore,
        timestamp: analysisTime,
        pricePrediction,
        sentiment: sentimentData,
        technicalIndicators: {
          rsi: technicalData.rsi,
          macd: technicalData.macdHistogram,
          movingAverageTrend: technicalData.movingAverageTrend
        },
        positionSizing,
        positionManagement
      };
      
      return tradingSignal;
    } catch (error) {
      console.error('Error analyzing market:', error);
      throw error;
    }
  }
  
  // Combine signals from different sources
  combineSignals(pricePrediction, sentimentData, technicalData) {
    // Convert price prediction to score (0-1)
    const predictionScore = pricePrediction.confidence;
    const predictionDirection = pricePrediction.signal.includes('Buy') ? 1 : 
                               pricePrediction.signal.includes('Sell') ? -1 : 0;
    
    // Convert sentiment to score (-1 to 1)
    const sentimentScore = this.sentimentAnalysis.weightedScore || 0;
    
    // Convert technical indicators to score (-1 to 1)
    const rsiScore = (technicalData.rsi - 50) / 50; // -1 to 1
    const macdScore = technicalData.macdHistogram > 0 ? 
                     Math.min(technicalData.macdHistogram / 0.01, 1) : 
                     Math.max(technicalData.macdHistogram / 0.01, -1);
    
    // Trend score
    const trendScore = technicalData.movingAverageTrend === 'Bullish' ? 0.5 :
                      technicalData.movingAverageTrend === 'Strongly Bullish' ? 1 :
                      technicalData.movingAverageTrend === 'Bearish' ? -0.5 :
                      technicalData.movingAverageTrend === 'Strongly Bearish' ? -1 : 0;
    
    // Combine scores with weights
    const combinedScore = (
      predictionScore * predictionDirection * 0.3 +
      sentimentScore * 0.2 +
      rsiScore * 0.15 +
      macdScore * 0.15 +
      trendScore * 0.2
    );
    
    // Normalize to 0-1 range
    return (combinedScore + 1) / 2;
  }
  
  // Determine trading signal based on combined score
  determineSignal(score) {
    if (score >= this.settings.strongBuyThreshold) return 'STRONG_BUY';
    if (score >= this.settings.buyThreshold) return 'BUY';
    if (score <= this.settings.strongSellThreshold) return 'STRONG_SELL';
    if (score <= this.settings.sellThreshold) return 'SELL';
    return 'NEUTRAL';
  }
  
  // Calculate position sizing
  calculatePositionSizing(symbol, signal, marketData) {
    // Mock account balance for demonstration
    const accountBalance = 10000; // $10,000 USDT
    
    // Get current price
    const currentPrice = marketData.price || marketData.market_data?.current_price?.usd || 50000;
    
    // Calculate dynamic stop loss price
    const isBuy = signal.includes('BUY');
    const stopLossPercent = enhancedRiskManagement.calculateDynamicStopLoss(symbol, marketData);
    const stopLossPrice = isBuy 
      ? currentPrice * (1 - stopLossPercent) 
      : currentPrice * (1 + stopLossPercent);
    
    // Calculate position size using risk management
    const positionSize = enhancedRiskManagement.calculatePositionSize({
      symbol,
      entryPrice: currentPrice,
      stopLossPrice,
      accountBalance,
      marketData
    });
    
    return {
      positionSize: positionSize.positionSize,
      positionValue: positionSize.positionValue,
      stopLossPrice: positionSize.stopLossPrice,
      stopLossPercent: positionSize.stopLossPercent,
      takeProfitLevels: this.calculateTakeProfitLevels(currentPrice, isBuy)
    };
  }
  
  // Calculate take profit levels
  calculateTakeProfitLevels(entryPrice, isLong) {
    return this.settings.takeProfitLevels.map(level => {
      const price = isLong 
        ? entryPrice * (1 + level.percent) 
        : entryPrice * (1 - level.percent);
      
      return {
        percent: level.percent,
        size: level.size,
        price
      };
    });
  }
  
  // Check for position management recommendations
  checkPositionManagement(symbol, marketData, technicalData) {
    // Check if we have an active position for this symbol
    const position = this.findActivePosition(symbol);
    if (!position) return null;
    
    const currentPrice = marketData.price || marketData.market_data?.current_price?.usd || 0;
    
    // If no current price, can't make recommendations
    if (!currentPrice) return null;
    
    // Calculate current P&L
    const isLong = position.side === 'BUY';
    const pnlPercent = isLong 
      ? (currentPrice - position.entryPrice) / position.entryPrice 
      : (position.entryPrice - currentPrice) / position.entryPrice;
    
    // Check for stop loss hit
    if ((isLong && currentPrice <= position.stopLossPrice) || 
        (!isLong && currentPrice >= position.stopLossPrice)) {
      return {
        action: 'CLOSE_POSITION',
        reason: 'Stop loss hit',
        pnlPercent
      };
    }
    
    // Check for take profit hit
    for (const tp of position.takeProfitLevels || []) {
      if ((isLong && currentPrice >= tp.price) || 
          (!isLong && currentPrice <= tp.price)) {
        return {
          action: 'PARTIAL_CLOSE',
          reason: `Take profit level hit (${(tp.percent * 100).toFixed(1)}%)`,
          size: tp.size,
          pnlPercent
        };
      }
    }
    
    // Check for trend reversal
    if ((isLong && technicalData.movingAverageTrend?.includes('Bearish')) || 
        (!isLong && technicalData.movingAverageTrend?.includes('Bullish'))) {
      return {
        action: 'CONSIDER_CLOSE',
        reason: 'Trend reversal detected',
        pnlPercent
      };
    }
    
    // Check for trailing stop adjustment
    const stopAdjustment = enhancedRiskManagement.adjustStopLoss({
      symbol,
      entryPrice: position.entryPrice,
      currentPrice,
      currentStopLoss: position.stopLossPrice,
      trailingPercent: this.settings.trailingStopPercent
    });
    
    if (stopAdjustment.isAdjusted) {
      return {
        action: 'ADJUST_STOP_LOSS',
        reason: stopAdjustment.reason,
        newStopLoss: stopAdjustment.newStopLoss,
        pnlPercent
      };
    }
    
    // Default - hold position
    return {
      action: 'HOLD',
      reason: 'No action needed',
      pnlPercent
    };
  }
  
  // Find active position for a symbol
  findActivePosition(symbol) {
    return this.status.activePositions.find(p => p.symbol === symbol);
  }
  
  // Execute trade based on signal
  async executeTrade(symbol, signal, options = {}) {
    // Check if trading is allowed
    if (!this.canTrade()) {
      return {
        success: false,
        message: 'Trading frequency limits exceeded',
        warnings: [
          `Minimum time between trades: ${this.settings.minTimeBetweenTrades / 60000} minutes`,
          `Maximum daily trades: ${this.settings.maxDailyTrades}`
        ]
      };
    }
    
    // Check if signal is actionable
    if (!signal || signal.signal === 'NEUTRAL') {
      return {
        success: false,
        message: 'No actionable trading signal',
        signal: signal?.signal || 'NONE'
      };
    }
    
    // Check if we already have a position for this symbol
    const existingPosition = this.findActivePosition(symbol);
    if (existingPosition) {
      return {
        success: false,
        message: `Position already exists for ${symbol}`,
        position: existingPosition
      };
    }
    
    // Get market data
    const marketData = options.marketData || {};
    
    // Determine trade direction
    const isBuy = signal.signal.includes('BUY');
    const side = isBuy ? 'BUY' : 'SELL';
    
    // Get position sizing from signal or calculate it
    const positionSizing = signal.positionSizing || this.calculatePositionSizing(symbol, signal.signal, marketData);
    
    // Validate trade risk
    const riskValidation = enhancedRiskManagement.validateTradeRisk({
      symbol,
      side,
      quantity: positionSizing.positionSize,
      entryPrice: marketData.price,
      stopLossPrice: positionSizing.stopLossPrice,
      accountBalance: 10000 // Mock account balance
    });
    
    // If trade doesn't pass risk validation, don't execute
    if (!riskValidation.isValid) {
      return {
        success: false,
        message: 'Trade failed risk validation',
        validations: riskValidation.validations
      };
    }
    
    // Mock trade execution
    const newPosition = {
      symbol,
      side,
      entryPrice: marketData.price,
      quantity: positionSizing.positionSize,
      value: positionSizing.positionValue,
      stopLossPrice: positionSizing.stopLossPrice,
      takeProfitLevels: positionSizing.takeProfitLevels,
      openTime: new Date(),
      signalScore: signal.score
    };
    
    // Add position to active positions
    this.status.activePositions.push(newPosition);
    
    // Update trading frequency trackers
    this.lastTradeTime = Date.now();
    this.dailyTradeCount++;
    this.ensureDailyTradeReset();
    
    return {
      success: true,
      message: `Successfully executed ${side} for ${symbol}`,
      position: newPosition,
      riskAssessment: riskValidation
    };
  }
  
  // Close position
  async closePosition(symbol, reason, currentPrice) {
    // Find position
    const positionIndex = this.status.activePositions.findIndex(p => p.symbol === symbol);
    if (positionIndex === -1) {
      return {
        success: false,
        message: `No active position found for ${symbol}`
      };
    }
    
    const position = this.status.activePositions[positionIndex];
    
    // Calculate P&L
    const isLong = position.side === 'BUY';
    const pnlPercent = isLong 
      ? (currentPrice - position.entryPrice) / position.entryPrice 
      : (position.entryPrice - currentPrice) / position.entryPrice;
    
    const pnlValue = position.value * pnlPercent;
    
    // Create trade record
    const tradeRecord = {
      symbol,
      side: position.side,
      entryPrice: position.entryPrice,
      exitPrice: currentPrice,
      quantity: position.quantity,
      pnlPercent,
      pnlValue,
      openTime: position.openTime,
      closeTime: new Date(),
      duration: new Date() - position.openTime,
      reason
    };
    
    // Add to trading history
    this.status.tradingHistory.push(tradeRecord);
    
    // Update profit/loss stats
    this.status.profitLoss.total += pnlValue;
    
    // Remove from active positions
    this.status.activePositions.splice(positionIndex, 1);
    
    // Update win rate
    this.updateStats();
    
    return {
      success: true,
      message: `Successfully closed ${position.side} position for ${symbol}`,
      trade: tradeRecord
    };
  }
  
  // Partially close position
  async partialClosePosition(symbol, percentage, reason, currentPrice) {
    // Find position
    const position = this.findActivePosition(symbol);
    if (!position) {
      return {
        success: false,
        message: `No active position found for ${symbol}`
      };
    }
    
    // Calculate amount to close
    const closeQuantity = position.quantity * percentage;
    const remainingQuantity = position.quantity - closeQuantity;
    
    // Calculate P&L for closed portion
    const isLong = position.side === 'BUY';
    const pnlPercent = isLong 
      ? (currentPrice - position.entryPrice) / position.entryPrice 
      : (position.entryPrice - currentPrice) / position.entryPrice;
    
    const closedValue = position.value * percentage;
    const pnlValue = closedValue * pnlPercent;
    
    // Create trade record for closed portion
    const tradeRecord = {
      symbol,
      side: position.side,
      entryPrice: position.entryPrice,
      exitPrice: currentPrice,
      quantity: closeQuantity,
      pnlPercent,
      pnlValue,
      openTime: position.openTime,
      closeTime: new Date(),
      duration: new Date() - position.openTime,
      reason: `Partial close: ${reason}`,
      isPartial: true
    };
    
    // Add to trading history
    this.status.tradingHistory.push(tradeRecord);
    
    // Update profit/loss stats
    this.status.profitLoss.total += pnlValue;
    
    // Update position
    position.quantity = remainingQuantity;
    position.value = remainingQuantity * currentPrice;
    
    // Update win rate
    this.updateStats();
    
    return {
      success: true,
      message: `Successfully closed ${(percentage * 100).toFixed(0)}% of ${position.side} position for ${symbol}`,
      trade: tradeRecord,
      remainingPosition: position
    };
  }
  
  // Update trading statistics
  updateStats() {
    const trades = this.status.tradingHistory;
    if (trades.length === 0) return;
    
    // Calculate win rate
    const winningTrades = trades.filter(t => t.pnlValue > 0);
    this.status.winRate = winningTrades.length / trades.length;
    
    // Calculate average profit and loss
    const profits = winningTrades.map(t => t.pnlValue);
    const losses = trades.filter(t => t.pnlValue <= 0).map(t => t.pnlValue);
    
    this.status.averageProfit = profits.length > 0 
      ? profits.reduce((sum, val) => sum + val, 0) / profits.length 
      : 0;
    
    this.status.averageLoss = losses.length > 0 
      ? losses.reduce((sum, val) => sum + val, 0) / losses.length 
      : 0;
    
    // Calculate daily, weekly, monthly P&L
    const now = new Date();
    const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const oneWeekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);
    
    this.status.profitLoss.daily = trades
      .filter(t => t.closeTime >= oneDayAgo)
      .reduce((sum, t) => sum + t.pnlValue, 0);
    
    this.status.profitLoss.weekly = trades
      .filter(t => t.closeTime >= oneWeekAgo)
      .reduce((sum, t) => sum + t.pnlValue, 0);
    
    this.status.profitLoss.monthly = trades
      .filter(t => t.closeTime >= oneMonthAgo)
      .reduce((sum, t) => sum + t.pnlValue, 0);
  }
  
  // Check if trading is allowed based on frequency limits
  canTrade() {
    const now = Date.now();
    
    // Check minimum time between trades
    if (now - this.lastTradeTime < this.settings.minTimeBetweenTrades) {
      return false;
    }
    
    // Check daily trade limit
    if (this.dailyTradeCount >= this.settings.maxDailyTrades) {
      return false;
    }
    
    return true;
  }
  
  // Ensure daily trade count resets at midnight
  ensureDailyTradeReset() {
    if (this.dailyTradeReset) return;
    
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    
    const timeUntilMidnight = tomorrow - now;
    
    this.dailyTradeReset = setTimeout(() => {
      this.dailyTradeCount = 0;
      this.dailyTradeReset = null;
      this.ensureDailyTradeReset();
    }, timeUntilMidnight);
  }
}

// Create singleton instance
export const enhancedTradingBot = new EnhancedTradingBot();