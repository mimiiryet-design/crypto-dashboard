// Strategy Optimizer with Multi-Timeframe Analysis and Adaptive Position Sizing
import { portfolioManager } from './PortfolioManager';

export class StrategyOptimizer {
  constructor() {
    // Default optimization settings
    this.settings = {
      // Timeframe settings
      availableTimeframes: ['1m', '5m', '15m', '30m', '1h', '4h', '12h', '1d', '3d', '1w'],
      primaryTimeframes: ['1h', '4h', '1d'],
      secondaryTimeframes: ['15m', '1h'],
      
      // Position sizing settings
      minRiskPerTrade: 0.005, // 0.5%
      maxRiskPerTrade: 0.03, // 3%
      riskStepSize: 0.005, // 0.5% increments
      
      // Optimization settings
      optimizationMetric: 'sharpeRatio', // Default metric to optimize
      availableMetrics: [
        'totalReturn', 
        'sharpeRatio', 
        'sortino', 
        'maxDrawdown', 
        'winRate', 
        'profitFactor'
      ],
      
      // Backtest settings
      defaultBacktestPeriod: {
        start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // 90 days ago
        end: new Date() // Now
      },
      
      // Multi-timeframe weights
      timeframeWeights: {
        '1m': 0.05,
        '5m': 0.10,
        '15m': 0.15,
        '30m': 0.20,
        '1h': 0.30,
        '4h': 0.50,
        '12h': 0.60,
        '1d': 0.70,
        '3d': 0.80,
        '1w': 0.90
      },
      
      // Adaptive position sizing parameters
      adaptivePositionSizing: {
        enabled: true,
        volatilityMultiplier: 1.0,
        trendStrengthMultiplier: 1.0,
        signalStrengthMultiplier: 1.0,
        maxPositionSizeMultiplier: 2.0,
        minPositionSizeMultiplier: 0.5
      }
    };
    
    // Optimization results
    this.optimizationResults = {
      bestParameters: null,
      allResults: [],
      metrics: {},
      timeframeAnalysis: {},
      positionSizingAnalysis: {}
    };
    
    // Current status
    this.status = {
      isOptimizing: false,
      progress: 0,
      currentTest: null,
      startTime: null,
      endTime: null,
      error: null
    };
  }
  
  // Update optimizer settings
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    return this.settings;
  }
  
  // Get current status
  getStatus() {
    return { ...this.status };
  }
  
  // Get optimization results
  getResults() {
    return { ...this.optimizationResults };
  }
  
  // Start optimization process
  async startOptimization(strategy, parameters, marketData, options = {}) {
    try {
      // Set status to optimizing
      this.status.isOptimizing = true;
      this.status.progress = 0;
      this.status.startTime = new Date();
      this.status.error = null;
      
      // Clear previous results
      this.optimizationResults = {
        bestParameters: null,
        allResults: [],
        metrics: {},
        timeframeAnalysis: {},
        positionSizingAnalysis: {}
      };
      
      // Get options with defaults
      const optimizationOptions = {
        metric: options.metric || this.settings.optimizationMetric,
        period: options.period || this.settings.defaultBacktestPeriod,
        maxIterations: options.maxIterations || 100,
        timeframes: options.timeframes || this.settings.primaryTimeframes,
        secondaryTimeframes: options.secondaryTimeframes || this.settings.secondaryTimeframes,
        adaptivePositionSizing: options.adaptivePositionSizing !== undefined 
          ? options.adaptivePositionSizing 
          : this.settings.adaptivePositionSizing.enabled
      };
      
      // Generate parameter combinations to test
      const parameterCombinations = this.generateParameterCombinations(parameters);
      
      // Generate timeframe combinations to test
      const timeframeCombinations = this.generateTimeframeCombinations(
        optimizationOptions.timeframes,
        optimizationOptions.secondaryTimeframes
      );
      
      // Generate position sizing parameters to test
      const positionSizingParameters = this.generatePositionSizingParameters();
      
      // Calculate total tests
      const totalTests = parameterCombinations.length * 
                         timeframeCombinations.length * 
                         (optimizationOptions.adaptivePositionSizing ? positionSizingParameters.length : 1);
      
      let testCount = 0;
      let bestResult = null;
      let bestScore = optimizationOptions.metric === 'maxDrawdown' ? Infinity : -Infinity;
      
      // Run tests for each combination
      for (const params of parameterCombinations) {
        for (const timeframes of timeframeCombinations) {
          for (const positionSizing of (optimizationOptions.adaptivePositionSizing ? positionSizingParameters : [null])) {
            // Update status
            testCount++;
            this.status.progress = (testCount / totalTests) * 100;
            this.status.currentTest = {
              parameters: params,
              timeframes,
              positionSizing,
              testNumber: testCount,
              totalTests
            };
            
            // Run backtest with current parameters
            const result = await this.runBacktest(
              strategy,
              params,
              timeframes,
              positionSizing,
              marketData,
              optimizationOptions.period
            );
            
            // Store result
            this.optimizationResults.allResults.push(result);
            
            // Check if this is the best result
            const score = result.metrics[optimizationOptions.metric];
            const isBetter = optimizationOptions.metric === 'maxDrawdown' 
              ? score < bestScore 
              : score > bestScore;
            
            if (isBetter) {
              bestScore = score;
              bestResult = result;
              this.optimizationResults.bestParameters = {
                parameters: params,
                timeframes,
                positionSizing,
                score,
                metrics: result.metrics
              };
            }
            
            // Update timeframe analysis
            this.updateTimeframeAnalysis(timeframes, result);
            
            // Update position sizing analysis
            if (positionSizing) {
              this.updatePositionSizingAnalysis(positionSizing, result);
            }
          }
        }
      }
      
      // Calculate aggregate metrics
      this.calculateAggregateMetrics();
      
      // Set status to complete
      this.status.isOptimizing = false;
      this.status.progress = 100;
      this.status.endTime = new Date();
      
      return this.optimizationResults;
    } catch (error) {
      // Set error status
      this.status.isOptimizing = false;
      this.status.error = error.message;
      console.error('Optimization error:', error);
      throw error;
    }
  }
  
  // Generate all possible parameter combinations to test
  generateParameterCombinations(parameters) {
    // If no parameters to optimize, return empty object
    if (!parameters || Object.keys(parameters).length === 0) {
      return [{}];
    }
    
    const paramNames = Object.keys(parameters);
    const combinations = [];
    
    // Helper function to generate combinations recursively
    const generateCombination = (index, currentCombination) => {
      if (index === paramNames.length) {
        combinations.push({ ...currentCombination });
        return;
      }
      
      const paramName = paramNames[index];
      const paramValues = parameters[paramName];
      
      for (const value of paramValues) {
        currentCombination[paramName] = value;
        generateCombination(index + 1, currentCombination);
      }
    };
    
    generateCombination(0, {});
    return combinations;
  }
  
  // Generate timeframe combinations to test
  generateTimeframeCombinations(primaryTimeframes, secondaryTimeframes) {
    const combinations = [];
    
    // Add single primary timeframe combinations
    for (const primary of primaryTimeframes) {
      combinations.push({
        primary: [primary],
        secondary: []
      });
    }
    
    // Add primary + secondary combinations
    for (const primary of primaryTimeframes) {
      for (const secondary of secondaryTimeframes) {
        if (primary !== secondary) {
          combinations.push({
            primary: [primary],
            secondary: [secondary]
          });
        }
      }
    }
    
    // Add multi-primary combinations
    if (primaryTimeframes.length >= 2) {
      for (let i = 0; i < primaryTimeframes.length; i++) {
        for (let j = i + 1; j < primaryTimeframes.length; j++) {
          combinations.push({
            primary: [primaryTimeframes[i], primaryTimeframes[j]],
            secondary: []
          });
          
          // Add with secondary
          for (const secondary of secondaryTimeframes) {
            if (secondary !== primaryTimeframes[i] && secondary !== primaryTimeframes[j]) {
              combinations.push({
                primary: [primaryTimeframes[i], primaryTimeframes[j]],
                secondary: [secondary]
              });
            }
          }
        }
      }
    }
    
    // Add triple primary combinations for more complex strategies
    if (primaryTimeframes.length >= 3) {
      for (let i = 0; i < primaryTimeframes.length; i++) {
        for (let j = i + 1; j < primaryTimeframes.length; j++) {
          for (let k = j + 1; k < primaryTimeframes.length; k++) {
            combinations.push({
              primary: [primaryTimeframes[i], primaryTimeframes[j], primaryTimeframes[k]],
              secondary: []
            });
          }
        }
      }
    }
    
    return combinations;
  }
  
  // Generate position sizing parameters to test
  generatePositionSizingParameters() {
    const parameters = [];
    
    // Generate risk per trade values
    for (let risk = this.settings.minRiskPerTrade; 
         risk <= this.settings.maxRiskPerTrade; 
         risk += this.settings.riskStepSize) {
      
      // Generate volatility multiplier values
      for (let volMult = 0.5; volMult <= 1.5; volMult += 0.5) {
        
        // Generate trend strength multiplier values
        for (let trendMult = 0.5; trendMult <= 1.5; trendMult += 0.5) {
          
          // Generate signal strength multiplier values
          for (let signalMult = 0.5; signalMult <= 1.5; signalMult += 0.5) {
            parameters.push({
              baseRiskPerTrade: risk,
              volatilityMultiplier: volMult,
              trendStrengthMultiplier: trendMult,
              signalStrengthMultiplier: signalMult,
              maxPositionSizeMultiplier: this.settings.adaptivePositionSizing.maxPositionSizeMultiplier,
              minPositionSizeMultiplier: this.settings.adaptivePositionSizing.minPositionSizeMultiplier
            });
          }
        }
      }
    }
    
    return parameters;
  }
  
  // Run backtest with given parameters
  async runBacktest(strategy, parameters, timeframes, positionSizing, marketData, period) {
    // Create strategy instance with parameters
    const strategyInstance = new strategy(parameters);
    
    // Set up backtest configuration
    const config = {
      timeframes: timeframes,
      positionSizing: positionSizing,
      period: period
    };
    
    // Run backtest
    const backtestResult = await this.executeBacktest(strategyInstance, config, marketData);
    
    // Return result with parameters
    return {
      parameters,
      timeframes,
      positionSizing,
      trades: backtestResult.trades,
      metrics: backtestResult.metrics,
      equity: backtestResult.equity
    };
  }
  
  // Execute backtest
  async executeBacktest(strategy, config, marketData) {
    // This is a simplified backtest implementation
    // In a real system, you would implement a more sophisticated backtesting engine
    
    // Initialize results with real portfolio data
    const portfolioSummary = portfolioManager.getPortfolioSummary();
    const initialCapital = portfolioSummary.totalPortfolioValue || 1000; // Minimum $1000 if no portfolio
    
    const trades = [];
    const equity = [{ timestamp: config.period.start, value: initialCapital }];
    let currentEquity = initialCapital;
    
    // Get market data for each timeframe
    const timeframeData = {};
    const allTimeframes = [...config.timeframes.primary, ...(config.timeframes.secondary || [])];
    
    for (const timeframe of allTimeframes) {
      timeframeData[timeframe] = this.getTimeframeData(marketData, timeframe, config.period);
    }
    
    // Process each candle in the primary timeframe
    const primaryTimeframe = config.timeframes.primary[0]; // Use first primary timeframe for iteration
    const candles = timeframeData[primaryTimeframe];
    
    for (let i = 50; i < candles.length; i++) { // Start after enough data for indicators
      const currentTime = candles[i].timestamp;
      
      // Skip if before start period
      if (currentTime < config.period.start) continue;
      
      // Stop if after end period
      if (currentTime > config.period.end) break;
      
      // Get current data for all timeframes
      const currentData = {};
      for (const timeframe of allTimeframes) {
        currentData[timeframe] = this.getCurrentTimeframeData(timeframeData[timeframe], currentTime);
      }
      
      // Generate signals for each timeframe
      const signals = {};
      for (const timeframe of allTimeframes) {
        signals[timeframe] = strategy.generateSignal(currentData[timeframe], timeframe);
      }
      
      // Combine signals from multiple timeframes
      const combinedSignal = this.combineTimeframeSignals(
        signals, 
        config.timeframes.primary, 
        config.timeframes.secondary
      );
      
      // Calculate position size if signal exists
      let positionSize = 0;
      if (combinedSignal.signal !== 'NEUTRAL') {
        positionSize = this.calculatePositionSize(
          combinedSignal,
          currentData[primaryTimeframe],
          config.positionSizing,
          currentEquity
        );
      }
      
      // Check for trade entry
      if (combinedSignal.signal === 'BUY' || combinedSignal.signal === 'STRONG_BUY') {
        // Enter long position
        const entryPrice = candles[i].close;
        const stopLoss = entryPrice * (1 - 0.05); // 5% stop loss
        const takeProfit = entryPrice * (1 + 0.1); // 10% take profit
        
        trades.push({
          type: 'ENTRY',
          direction: 'LONG',
          entryTime: currentTime,
          entryPrice,
          stopLoss,
          takeProfit,
          positionSize,
          timeframes: config.timeframes,
          signalStrength: combinedSignal.strength
        });
      } else if (combinedSignal.signal === 'SELL' || combinedSignal.signal === 'STRONG_SELL') {
        // Enter short position
        const entryPrice = candles[i].close;
        const stopLoss = entryPrice * (1 + 0.05); // 5% stop loss
        const takeProfit = entryPrice * (1 - 0.1); // 10% take profit
        
        trades.push({
          type: 'ENTRY',
          direction: 'SHORT',
          entryTime: currentTime,
          entryPrice,
          stopLoss,
          takeProfit,
          positionSize,
          timeframes: config.timeframes,
          signalStrength: combinedSignal.strength
        });
      }
      
      // Check for trade exit (simplified)
      const openTrades = trades.filter(t => 
        t.type === 'ENTRY' && !t.exitTime && 
        t.entryTime < currentTime
      );
      
      for (const trade of openTrades) {
        const currentPrice = candles[i].close;
        
        // Check for stop loss hit
        if (trade.direction === 'LONG' && currentPrice <= trade.stopLoss) {
          trade.exitTime = currentTime;
          trade.exitPrice = trade.stopLoss;
          trade.pnl = (trade.exitPrice - trade.entryPrice) / trade.entryPrice * trade.positionSize;
          trade.exitReason = 'STOP_LOSS';
          currentEquity += trade.pnl;
        } 
        // Check for take profit hit
        else if (trade.direction === 'LONG' && currentPrice >= trade.takeProfit) {
          trade.exitTime = currentTime;
          trade.exitPrice = trade.takeProfit;
          trade.pnl = (trade.exitPrice - trade.entryPrice) / trade.entryPrice * trade.positionSize;
          trade.exitReason = 'TAKE_PROFIT';
          currentEquity += trade.pnl;
        }
        // Check for stop loss hit (short)
        else if (trade.direction === 'SHORT' && currentPrice >= trade.stopLoss) {
          trade.exitTime = currentTime;
          trade.exitPrice = trade.stopLoss;
          trade.pnl = (trade.entryPrice - trade.exitPrice) / trade.entryPrice * trade.positionSize;
          trade.exitReason = 'STOP_LOSS';
          currentEquity += trade.pnl;
        }
        // Check for take profit hit (short)
        else if (trade.direction === 'SHORT' && currentPrice <= trade.takeProfit) {
          trade.exitTime = currentTime;
          trade.exitPrice = trade.takeProfit;
          trade.pnl = (trade.entryPrice - trade.exitPrice) / trade.entryPrice * trade.positionSize;
          trade.exitReason = 'TAKE_PROFIT';
          currentEquity += trade.pnl;
        }
        // Check for signal reversal
        else if ((trade.direction === 'LONG' && 
                 (combinedSignal.signal === 'SELL' || combinedSignal.signal === 'STRONG_SELL')) ||
                 (trade.direction === 'SHORT' && 
                 (combinedSignal.signal === 'BUY' || combinedSignal.signal === 'STRONG_BUY'))) {
          trade.exitTime = currentTime;
          trade.exitPrice = currentPrice;
          trade.pnl = trade.direction === 'LONG' 
            ? (trade.exitPrice - trade.entryPrice) / trade.entryPrice * trade.positionSize
            : (trade.entryPrice - trade.exitPrice) / trade.entryPrice * trade.positionSize;
          trade.exitReason = 'SIGNAL_REVERSAL';
          currentEquity += trade.pnl;
        }
      }
      
      // Record equity
      equity.push({
        timestamp: currentTime,
        value: currentEquity
      });
    }
    
    // Calculate performance metrics
    const metrics = this.calculatePerformanceMetrics(trades, equity);
    
    return {
      trades,
      equity,
      metrics
    };
  }
  
  // Get market data for a specific timeframe
  getTimeframeData(marketData, timeframe, period) {
    // In a real implementation, you would aggregate data to the requested timeframe
    // This is a simplified version that assumes marketData already contains the timeframe
    
    if (!marketData[timeframe]) {
      throw new Error(`Market data for timeframe ${timeframe} not found`);
    }
    
    // Filter by period
    return marketData[timeframe].filter(candle => 
      candle.timestamp >= period.start && candle.timestamp <= period.end
    );
  }
  
  // Get current data for a timeframe at a specific time
  getCurrentTimeframeData(timeframeData, currentTime) {
    // Find the latest candle before or at the current time
    const currentIndex = timeframeData.findIndex(candle => candle.timestamp > currentTime);
    
    if (currentIndex === -1) {
      // If no candle is after current time, use the last candle
      return timeframeData.slice(0, timeframeData.length);
    } else if (currentIndex === 0) {
      // If the first candle is after current time, no data is available
      return [];
    } else {
      // Return all candles up to the current time
      return timeframeData.slice(0, currentIndex);
    }
  }
  
  // Combine signals from multiple timeframes
  combineTimeframeSignals(signals, primaryTimeframes, secondaryTimeframes) {
    // Calculate weighted score for primary timeframes
    let primaryScore = 0;
    let primaryWeight = 0;
    
    for (const timeframe of primaryTimeframes) {
      const weight = this.settings.timeframeWeights[timeframe] || 0.5;
      primaryWeight += weight;
      
      // Convert signal to numeric score
      const signalScore = this.signalToScore(signals[timeframe].signal);
      primaryScore += signalScore * weight;
    }
    
    // Normalize primary score
    primaryScore = primaryWeight > 0 ? primaryScore / primaryWeight : 0;
    
    // Calculate weighted score for secondary timeframes
    let secondaryScore = 0;
    let secondaryWeight = 0;
    
    for (const timeframe of secondaryTimeframes || []) {
      const weight = (this.settings.timeframeWeights[timeframe] || 0.5) * 0.5; // Secondary timeframes have half the weight
      secondaryWeight += weight;
      
      // Convert signal to numeric score
      const signalScore = this.signalToScore(signals[timeframe].signal);
      secondaryScore += signalScore * weight;
    }
    
    // Normalize secondary score
    secondaryScore = secondaryWeight > 0 ? secondaryScore / secondaryWeight : 0;
    
    // Combine primary and secondary scores
    const totalWeight = primaryWeight + secondaryWeight;
    const combinedScore = totalWeight > 0 
      ? (primaryScore * primaryWeight + secondaryScore * secondaryWeight) / totalWeight
      : 0;
    
    // Convert combined score back to signal
    const signal = this.scoreToSignal(combinedScore);
    
    return {
      signal,
      strength: Math.abs(combinedScore),
      score: combinedScore,
      primaryScore,
      secondaryScore
    };
  }
  
  // Convert signal to numeric score
  signalToScore(signal) {
    switch (signal) {
      case 'STRONG_BUY': return 1.0;
      case 'BUY': return 0.5;
      case 'NEUTRAL': return 0.0;
      case 'SELL': return -0.5;
      case 'STRONG_SELL': return -1.0;
      default: return 0.0;
    }
  }
  
  // Convert numeric score to signal
  scoreToSignal(score) {
    if (score >= 0.7) return 'STRONG_BUY';
    if (score >= 0.3) return 'BUY';
    if (score <= -0.7) return 'STRONG_SELL';
    if (score <= -0.3) return 'SELL';
    return 'NEUTRAL';
  }
  
  // Calculate position size based on signal and position sizing parameters
  calculatePositionSize(signal, marketData, positionSizing, equity) {
    if (!positionSizing) {
      // Default position sizing: 2% risk per trade
      return equity * 0.02;
    }
    
    // Base position size
    let positionSize = equity * positionSizing.baseRiskPerTrade;
    
    // Adjust for signal strength
    positionSize *= 1 + (signal.strength - 0.5) * positionSizing.signalStrengthMultiplier;
    
    // Adjust for volatility (simplified)
    const volatility = marketData.volatility || 0.02; // Default 2% volatility
    const normalizedVolatility = volatility / 0.02; // Normalize to 1.0 at 2% volatility
    positionSize *= 1 + (1 - normalizedVolatility) * positionSizing.volatilityMultiplier;
    
    // Adjust for trend strength (simplified)
    const trendStrength = marketData.trendStrength || 0.5; // Default 0.5 trend strength
    positionSize *= 1 + (trendStrength - 0.5) * positionSizing.trendStrengthMultiplier;
    
    // Apply min/max constraints
    const baseSize = equity * positionSizing.baseRiskPerTrade;
    const minSize = baseSize * positionSizing.minPositionSizeMultiplier;
    const maxSize = baseSize * positionSizing.maxPositionSizeMultiplier;
    
    return Math.max(minSize, Math.min(maxSize, positionSize));
  }
  
  // Calculate performance metrics
  calculatePerformanceMetrics(trades, equity) {
    // Filter completed trades
    const completedTrades = trades.filter(t => t.exitTime);
    
    if (completedTrades.length === 0) {
      return {
        totalReturn: 0,
        sharpeRatio: 0,
        sortino: 0,
        maxDrawdown: 0,
        winRate: 0,
        profitFactor: 0,
        averageTrade: 0,
        tradeCount: 0
      };
    }
    
    // Calculate total return
    const initialEquity = equity[0].value;
    const finalEquity = equity[equity.length - 1].value;
    const totalReturn = (finalEquity - initialEquity) / initialEquity;
    
    // Calculate win rate
    const winningTrades = completedTrades.filter(t => t.pnl > 0);
    const winRate = winningTrades.length / completedTrades.length;
    
    // Calculate profit factor
    const grossProfit = winningTrades.reduce((sum, t) => sum + t.pnl, 0);
    const losingTrades = completedTrades.filter(t => t.pnl <= 0);
    const grossLoss = Math.abs(losingTrades.reduce((sum, t) => sum + t.pnl, 0));
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;
    
    // Calculate average trade
    const averageTrade = completedTrades.reduce((sum, t) => sum + t.pnl, 0) / completedTrades.length;
    
    // Calculate max drawdown
    let maxDrawdown = 0;
    let peak = initialEquity;
    
    for (const point of equity) {
      if (point.value > peak) {
        peak = point.value;
      } else {
        const drawdown = (peak - point.value) / peak;
        maxDrawdown = Math.max(maxDrawdown, drawdown);
      }
    }
    
    // Calculate daily returns for Sharpe ratio
    const dailyReturns = [];
    for (let i = 1; i < equity.length; i++) {
      const dailyReturn = (equity[i].value - equity[i-1].value) / equity[i-1].value;
      dailyReturns.push(dailyReturn);
    }
    
    // Calculate Sharpe ratio (simplified)
    const meanReturn = dailyReturns.reduce((sum, r) => sum + r, 0) / dailyReturns.length;
    const stdDev = Math.sqrt(
      dailyReturns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / dailyReturns.length
    );
    const sharpeRatio = stdDev > 0 ? meanReturn / stdDev * Math.sqrt(252) : 0; // Annualized
    
    // Calculate Sortino ratio (simplified)
    const negativeReturns = dailyReturns.filter(r => r < 0);
    const downDev = Math.sqrt(
      negativeReturns.reduce((sum, r) => sum + Math.pow(r, 2), 0) / 
      (negativeReturns.length || 1)
    );
    const sortino = downDev > 0 ? meanReturn / downDev * Math.sqrt(252) : 0; // Annualized
    
    return {
      totalReturn,
      sharpeRatio,
      sortino,
      maxDrawdown,
      winRate,
      profitFactor,
      averageTrade,
      tradeCount: completedTrades.length
    };
  }
  
  // Update timeframe analysis
  updateTimeframeAnalysis(timeframes, result) {
    // Create key for this timeframe combination
    const key = [...timeframes.primary, ...(timeframes.secondary || [])].join(',');
    
    if (!this.optimizationResults.timeframeAnalysis[key]) {
      this.optimizationResults.timeframeAnalysis[key] = {
        timeframes,
        results: [],
        averageMetrics: {}
      };
    }
    
    // Add result
    this.optimizationResults.timeframeAnalysis[key].results.push(result);
    
    // Update average metrics
    const metrics = Object.keys(result.metrics);
    const resultCount = this.optimizationResults.timeframeAnalysis[key].results.length;
    
    for (const metric of metrics) {
      const total = this.optimizationResults.timeframeAnalysis[key].results.reduce(
        (sum, r) => sum + r.metrics[metric], 
        0
      );
      this.optimizationResults.timeframeAnalysis[key].averageMetrics[metric] = total / resultCount;
    }
  }
  
  // Update position sizing analysis
  updatePositionSizingAnalysis(positionSizing, result) {
    // Create key for base risk
    const key = positionSizing.baseRiskPerTrade.toFixed(3);
    
    if (!this.optimizationResults.positionSizingAnalysis[key]) {
      this.optimizationResults.positionSizingAnalysis[key] = {
        baseRiskPerTrade: positionSizing.baseRiskPerTrade,
        results: [],
        averageMetrics: {}
      };
    }
    
    // Add result
    this.optimizationResults.positionSizingAnalysis[key].results.push(result);
    
    // Update average metrics
    const metrics = Object.keys(result.metrics);
    const resultCount = this.optimizationResults.positionSizingAnalysis[key].results.length;
    
    for (const metric of metrics) {
      const total = this.optimizationResults.positionSizingAnalysis[key].results.reduce(
        (sum, r) => sum + r.metrics[metric], 
        0
      );
      this.optimizationResults.positionSizingAnalysis[key].averageMetrics[metric] = total / resultCount;
    }
  }
  
  // Calculate aggregate metrics
  calculateAggregateMetrics() {
    const allResults = this.optimizationResults.allResults;
    if (allResults.length === 0) return;
    
    const metrics = Object.keys(allResults[0].metrics);
    
    for (const metric of metrics) {
      // Calculate min, max, avg
      const values = allResults.map(r => r.metrics[metric]);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
      
      this.optimizationResults.metrics[metric] = { min, max, avg };
    }
  }
  
  // Get best timeframe combination
  getBestTimeframeCombination(metric = 'sharpeRatio') {
    const timeframeAnalysis = this.optimizationResults.timeframeAnalysis;
    let bestKey = null;
    let bestScore = metric === 'maxDrawdown' ? Infinity : -Infinity;
    
    for (const key in timeframeAnalysis) {
      const score = timeframeAnalysis[key].averageMetrics[metric];
      const isBetter = metric === 'maxDrawdown' 
        ? score < bestScore 
        : score > bestScore;
      
      if (isBetter) {
        bestScore = score;
        bestKey = key;
      }
    }
    
    return bestKey ? timeframeAnalysis[bestKey] : null;
  }
  
  // Get best position sizing parameters
  getBestPositionSizingParameters(metric = 'sharpeRatio') {
    const positionSizingAnalysis = this.optimizationResults.positionSizingAnalysis;
    let bestKey = null;
    let bestScore = metric === 'maxDrawdown' ? Infinity : -Infinity;
    
    for (const key in positionSizingAnalysis) {
      const score = positionSizingAnalysis[key].averageMetrics[metric];
      const isBetter = metric === 'maxDrawdown' 
        ? score < bestScore 
        : score > bestScore;
      
      if (isBetter) {
        bestScore = score;
        bestKey = key;
      }
    }
    
    return bestKey ? positionSizingAnalysis[bestKey] : null;
  }
}

// Create singleton instance
export const strategyOptimizer = new StrategyOptimizer();