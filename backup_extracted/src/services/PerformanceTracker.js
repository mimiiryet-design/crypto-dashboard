// Performance Tracker Service
// Tracks and analyzes trading performance metrics

export class PerformanceTracker {
  constructor() {
    // All trades
    this.trades = [];
    
    // Performance metrics
    this.metrics = {
      overall: this.initializeMetrics(),
      daily: {},
      weekly: {},
      monthly: {},
      byStrategy: {},
      byAsset: {},
      byTimeframe: {}
    };
    
    // Equity curve
    this.equityCurve = {
      daily: [],
      weekly: [],
      monthly: []
    };
    
    // Drawdown data
    this.drawdown = {
      current: 0,
      max: 0,
      periods: []
    };
    
    // Streaks
    this.streaks = {
      currentWin: 0,
      currentLoss: 0,
      maxWin: 0,
      maxLoss: 0,
      history: []
    };
    
    // Journal entries
    this.journalEntries = [];
    
    // Learning data
    this.learningData = {
      patternRecognition: {},
      marketConditionPerformance: {},
      timeOfDayPerformance: {},
      dayOfWeekPerformance: {},
      emotionPerformance: {},
      improvementAreas: []
    };
    
    // Improvement suggestions
    this.improvementSuggestions = [];
  }
  
  // Initialize metrics object
  initializeMetrics() {
    return {
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      breakEvenTrades: 0,
      winRate: 0,
      netProfit: 0,
      totalProfit: 0,
      totalLoss: 0,
      profitFactor: 0,
      averageProfit: 0,
      averageLoss: 0,
      largestProfit: 0,
      largestLoss: 0,
      averageHoldingTime: 0,
      expectancy: 0,
      sharpeRatio: 0,
      sortinoRatio: 0,
      calmarRatio: 0,
      maxDrawdown: 0,
      recoveryFactor: 0,
      riskRewardRatio: 0
    };
  }
  
  // Add a new trade
  addTrade(trade) {
    if (!trade || !trade.id) {
      return { success: false, error: 'Invalid trade data' };
    }
    
    // Check if trade already exists
    const existingIndex = this.trades.findIndex(t => t.id === trade.id);
    if (existingIndex >= 0) {
      // Update existing trade
      this.trades[existingIndex] = { ...this.trades[existingIndex], ...trade };
      
      // Recalculate metrics
      this.calculateMetrics();
      
      return { success: true, trade: this.trades[existingIndex] };
    }
    
    // Add new trade
    this.trades.push(trade);
    
    // Recalculate metrics
    this.calculateMetrics();
    
    // Generate improvement suggestions
    this.generateImprovementSuggestions();
    
    return { success: true, trade };
  }
  
  // Update an existing trade
  updateTrade(tradeUpdate) {
    if (!tradeUpdate || !tradeUpdate.id) {
      return { success: false, error: 'Invalid trade data' };
    }
    
    // Find trade
    const index = this.trades.findIndex(t => t.id === tradeUpdate.id);
    if (index === -1) {
      return { success: false, error: 'Trade not found' };
    }
    
    // Update trade
    this.trades[index] = { ...this.trades[index], ...tradeUpdate };
    
    // Recalculate metrics
    this.calculateMetrics();
    
    // Generate improvement suggestions
    this.generateImprovementSuggestions();
    
    return { success: true, trade: this.trades[index] };
  }
  
  // Delete a trade
  deleteTrade(tradeId) {
    if (!tradeId) {
      return { success: false, error: 'Invalid trade ID' };
    }
    
    // Find trade
    const index = this.trades.findIndex(t => t.id === tradeId);
    if (index === -1) {
      return { success: false, error: 'Trade not found' };
    }
    
    // Remove trade
    this.trades.splice(index, 1);
    
    // Recalculate metrics
    this.calculateMetrics();
    
    return { success: true };
  }
  
  // Get all trades
  getTrades(filters = {}) {
    let filteredTrades = [...this.trades];
    
    // Apply filters
    if (filters.startDate) {
      filteredTrades = filteredTrades.filter(t => new Date(t.entryTime) >= new Date(filters.startDate));
    }
    
    if (filters.endDate) {
      filteredTrades = filteredTrades.filter(t => new Date(t.entryTime) <= new Date(filters.endDate));
    }
    
    if (filters.asset) {
      filteredTrades = filteredTrades.filter(t => t.asset === filters.asset);
    }
    
    if (filters.direction) {
      filteredTrades = filteredTrades.filter(t => t.direction === filters.direction);
    }
    
    if (filters.strategy) {
      filteredTrades = filteredTrades.filter(t => t.strategy === filters.strategy);
    }
    
    if (filters.result) {
      if (filters.result === 'winning') {
        filteredTrades = filteredTrades.filter(t => t.pnl > 0);
      } else if (filters.result === 'losing') {
        filteredTrades = filteredTrades.filter(t => t.pnl < 0);
      } else if (filters.result === 'breakeven') {
        filteredTrades = filteredTrades.filter(t => t.pnl === 0);
      }
    }
    
    // Sort trades
    if (filters.sortBy) {
      filteredTrades.sort((a, b) => {
        if (filters.sortBy === 'entryTime') {
          return new Date(a.entryTime) - new Date(b.entryTime);
        } else if (filters.sortBy === 'exitTime') {
          return new Date(a.exitTime || 0) - new Date(b.exitTime || 0);
        } else if (filters.sortBy === 'pnl') {
          return (a.pnl || 0) - (b.pnl || 0);
        } else if (filters.sortBy === 'duration') {
          const aDuration = a.exitTime ? new Date(a.exitTime) - new Date(a.entryTime) : 0;
          const bDuration = b.exitTime ? new Date(b.exitTime) - new Date(b.entryTime) : 0;
          return aDuration - bDuration;
        } else {
          return 0;
        }
      });
      
      if (filters.sortDirection === 'desc') {
        filteredTrades.reverse();
      }
    } else {
      // Default sort by entry time (newest first)
      filteredTrades.sort((a, b) => new Date(b.entryTime) - new Date(a.entryTime));
    }
    
    return filteredTrades;
  }
  
  // Get a specific trade
  getTrade(tradeId) {
    return this.trades.find(t => t.id === tradeId);
  }
  
  // Calculate performance metrics
  calculateMetrics() {
    // Reset metrics
    this.metrics = {
      overall: this.initializeMetrics(),
      daily: {},
      weekly: {},
      monthly: {},
      byStrategy: {},
      byAsset: {},
      byTimeframe: {}
    };
    
    // Reset equity curve
    this.equityCurve = {
      daily: [],
      weekly: [],
      monthly: []
    };
    
    // Reset drawdown
    this.drawdown = {
      current: 0,
      max: 0,
      periods: []
    };
    
    // Reset streaks
    this.streaks = {
      currentWin: 0,
      currentLoss: 0,
      maxWin: 0,
      maxLoss: 0,
      history: []
    };
    
    // Process completed trades
    const completedTrades = this.trades.filter(t => t.exitTime && t.pnl !== undefined);
    if (completedTrades.length === 0) {
      return;
    }
    
    // Sort trades by exit time
    completedTrades.sort((a, b) => new Date(a.exitTime) - new Date(b.exitTime));
    
    // Calculate overall metrics
    let runningEquity = 0;
    let peakEquity = 0;
    let dailyEquity = {};
    let weeklyEquity = {};
    let monthlyEquity = {};
    let returns = [];
    let negativeReturns = [];
    
    completedTrades.forEach(trade => {
      // Update overall metrics
      this.metrics.overall.totalTrades++;
      
      if (trade.pnl > 0) {
        this.metrics.overall.winningTrades++;
        this.metrics.overall.totalProfit += trade.pnl;
        this.metrics.overall.largestProfit = Math.max(this.metrics.overall.largestProfit, trade.pnl);
        
        // Update win streak
        this.streaks.currentWin++;
        this.streaks.currentLoss = 0;
        this.streaks.maxWin = Math.max(this.streaks.maxWin, this.streaks.currentWin);
        this.streaks.history.push('W');
      } else if (trade.pnl < 0) {
        this.metrics.overall.losingTrades++;
        this.metrics.overall.totalLoss += Math.abs(trade.pnl);
        this.metrics.overall.largestLoss = Math.max(this.metrics.overall.largestLoss, Math.abs(trade.pnl));
        
        // Update loss streak
        this.streaks.currentLoss++;
        this.streaks.currentWin = 0;
        this.streaks.maxLoss = Math.max(this.streaks.maxLoss, this.streaks.currentLoss);
        this.streaks.history.push('L');
      } else {
        this.metrics.overall.breakEvenTrades++;
        this.streaks.currentWin = 0;
        this.streaks.currentLoss = 0;
        this.streaks.history.push('B');
      }
      
      // Update net profit
      this.metrics.overall.netProfit += trade.pnl;
      
      // Update equity curve and drawdown
      runningEquity += trade.pnl;
      peakEquity = Math.max(peakEquity, runningEquity);
      const currentDrawdown = (peakEquity - runningEquity) / peakEquity;
      this.drawdown.current = currentDrawdown;
      this.drawdown.max = Math.max(this.drawdown.max, currentDrawdown);
      
      // Record drawdown period
      this.drawdown.periods.push({
        date: trade.exitTime,
        equity: runningEquity,
        peak: peakEquity,
        drawdown: currentDrawdown
      });
      
      // Update daily equity
      const exitDate = new Date(trade.exitTime).toISOString().split('T')[0];
      if (!dailyEquity[exitDate]) {
        dailyEquity[exitDate] = 0;
      }
      dailyEquity[exitDate] += trade.pnl;
      
      // Update weekly equity
      const exitWeek = this.getWeekNumber(new Date(trade.exitTime));
      const weekKey = `${exitWeek[0]}-${exitWeek[1]}`;
      if (!weeklyEquity[weekKey]) {
        weeklyEquity[weekKey] = 0;
      }
      weeklyEquity[weekKey] += trade.pnl;
      
      // Update monthly equity
      const exitMonth = new Date(trade.exitTime).toISOString().substring(0, 7); // YYYY-MM
      if (!monthlyEquity[exitMonth]) {
        monthlyEquity[exitMonth] = 0;
      }
      monthlyEquity[exitMonth] += trade.pnl;
      
      // Update strategy metrics
      if (trade.strategy) {
        if (!this.metrics.byStrategy[trade.strategy]) {
          this.metrics.byStrategy[trade.strategy] = {
            totalTrades: 0,
            winningTrades: 0,
            losingTrades: 0,
            netProfit: 0,
            metrics: this.initializeMetrics()
          };
        }
        
        this.metrics.byStrategy[trade.strategy].totalTrades++;
        this.metrics.byStrategy[trade.strategy].netProfit += trade.pnl;
        
        if (trade.pnl > 0) {
          this.metrics.byStrategy[trade.strategy].winningTrades++;
        } else if (trade.pnl < 0) {
          this.metrics.byStrategy[trade.strategy].losingTrades++;
        }
      }
      
      // Update asset metrics
      if (trade.asset) {
        if (!this.metrics.byAsset[trade.asset]) {
          this.metrics.byAsset[trade.asset] = {
            totalTrades: 0,
            winningTrades: 0,
            losingTrades: 0,
            netProfit: 0,
            metrics: this.initializeMetrics()
          };
        }
        
        this.metrics.byAsset[trade.asset].totalTrades++;
        this.metrics.byAsset[trade.asset].netProfit += trade.pnl;
        
        if (trade.pnl > 0) {
          this.metrics.byAsset[trade.asset].winningTrades++;
        } else if (trade.pnl < 0) {
          this.metrics.byAsset[trade.asset].losingTrades++;
        }
      }
      
      // Update timeframe metrics
      if (trade.timeframe) {
        if (!this.metrics.byTimeframe[trade.timeframe]) {
          this.metrics.byTimeframe[trade.timeframe] = {
            totalTrades: 0,
            winningTrades: 0,
            losingTrades: 0,
            netProfit: 0,
            metrics: this.initializeMetrics()
          };
        }
        
        this.metrics.byTimeframe[trade.timeframe].totalTrades++;
        this.metrics.byTimeframe[trade.timeframe].netProfit += trade.pnl;
        
        if (trade.pnl > 0) {
          this.metrics.byTimeframe[trade.timeframe].winningTrades++;
        } else if (trade.pnl < 0) {
          this.metrics.byTimeframe[trade.timeframe].losingTrades++;
        }
      }
      
      // Calculate holding time
      if (trade.entryTime && trade.exitTime) {
        const holdingTime = new Date(trade.exitTime) - new Date(trade.entryTime);
        this.metrics.overall.averageHoldingTime += holdingTime;
      }
      
      // Calculate returns for Sharpe and Sortino ratios
      const tradeReturn = trade.pnl / (trade.positionSize || 1);
      returns.push(tradeReturn);
      
      if (tradeReturn < 0) {
        negativeReturns.push(tradeReturn);
      }
    });
    
    // Calculate derived metrics
    this.metrics.overall.winRate = this.metrics.overall.winningTrades / this.metrics.overall.totalTrades;
    
    this.metrics.overall.averageProfit = this.metrics.overall.winningTrades > 0
      ? this.metrics.overall.totalProfit / this.metrics.overall.winningTrades
      : 0;
    
    this.metrics.overall.averageLoss = this.metrics.overall.losingTrades > 0
      ? this.metrics.overall.totalLoss / this.metrics.overall.losingTrades
      : 0;
    
    this.metrics.overall.profitFactor = this.metrics.overall.totalLoss > 0
      ? this.metrics.overall.totalProfit / this.metrics.overall.totalLoss
      : this.metrics.overall.totalProfit > 0 ? 999 : 0;
    
    this.metrics.overall.expectancy = (this.metrics.overall.winRate * this.metrics.overall.averageProfit) -
      ((1 - this.metrics.overall.winRate) * this.metrics.overall.averageLoss);
    
    this.metrics.overall.averageHoldingTime = this.metrics.overall.averageHoldingTime / this.metrics.overall.totalTrades;
    
    this.metrics.overall.maxDrawdown = this.drawdown.max;
    
    this.metrics.overall.recoveryFactor = this.metrics.overall.netProfit > 0 && this.metrics.overall.maxDrawdown > 0
      ? this.metrics.overall.netProfit / (this.metrics.overall.maxDrawdown * peakEquity)
      : 0;
    
    this.metrics.overall.riskRewardRatio = this.metrics.overall.averageLoss > 0
      ? this.metrics.overall.averageProfit / this.metrics.overall.averageLoss
      : this.metrics.overall.averageProfit > 0 ? 999 : 0;
    
    // Calculate Sharpe Ratio
    if (returns.length > 0) {
      const meanReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
      const variance = returns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / returns.length;
      const stdDev = Math.sqrt(variance);
      
      this.metrics.overall.sharpeRatio = stdDev > 0 ? meanReturn / stdDev : 0;
    }
    
    // Calculate Sortino Ratio
    if (negativeReturns.length > 0) {
      const meanReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
      const negativeVariance = negativeReturns.reduce((sum, r) => sum + Math.pow(r, 2), 0) / negativeReturns.length;
      const negativeStdDev = Math.sqrt(negativeVariance);
      
      this.metrics.overall.sortinoRatio = negativeStdDev > 0 ? meanReturn / negativeStdDev : 0;
    }
    
    // Calculate Calmar Ratio
    this.metrics.overall.calmarRatio = this.metrics.overall.maxDrawdown > 0
      ? this.metrics.overall.netProfit / (this.metrics.overall.maxDrawdown * peakEquity)
      : 0;
    
    // Build equity curves
    let cumulativeEquity = 0;
    
    // Daily equity curve
    Object.keys(dailyEquity).sort().forEach(date => {
      cumulativeEquity += dailyEquity[date];
      this.equityCurve.daily.push({
        date,
        equity: cumulativeEquity,
        change: dailyEquity[date]
      });
    });
    
    // Weekly equity curve
    cumulativeEquity = 0;
    Object.keys(weeklyEquity).sort().forEach(week => {
      cumulativeEquity += weeklyEquity[week];
      this.equityCurve.weekly.push({
        week,
        equity: cumulativeEquity,
        change: weeklyEquity[week]
      });
    });
    
    // Monthly equity curve
    cumulativeEquity = 0;
    Object.keys(monthlyEquity).sort().forEach(month => {
      cumulativeEquity += monthlyEquity[month];
      this.equityCurve.monthly.push({
        month,
        equity: cumulativeEquity,
        change: monthlyEquity[month]
      });
      
      // Add to monthly metrics
      this.metrics.monthly[month] = {
        netProfit: monthlyEquity[month],
        equity: cumulativeEquity,
        metrics: {} // Additional metrics can be calculated here
      };
    });
    
    // Calculate metrics for strategies, assets, and timeframes
    this.calculateSegmentMetrics(this.metrics.byStrategy);
    this.calculateSegmentMetrics(this.metrics.byAsset);
    this.calculateSegmentMetrics(this.metrics.byTimeframe);
    
    // Update learning data
    this.updateLearningData();
  }
  
  // Calculate metrics for a segment (strategy, asset, timeframe)
  calculateSegmentMetrics(segment) {
    Object.keys(segment).forEach(key => {
      const data = segment[key];
      
      // Calculate win rate
      data.metrics.winRate = data.totalTrades > 0 ? data.winningTrades / data.totalTrades : 0;
      
      // Other metrics can be calculated here
      data.metrics.netProfit = data.netProfit;
      data.metrics.totalTrades = data.totalTrades;
    });
  }
  
  // Get week number from date
  getWeekNumber(d) {
    d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return [d.getUTCFullYear(), weekNo];
  }
  
  // Get performance metrics
  getPerformanceMetrics(period = 'all') {
    // Filter metrics by period if needed
    if (period === 'all') {
      return this.metrics;
    }
    
    // TODO: Implement period filtering
    return this.metrics;
  }
  
  // Get equity curve
  getEquityCurve(interval = 'daily') {
    return this.equityCurve[interval] || [];
  }
  
  // Get drawdown curve
  getDrawdownCurve(interval = 'daily') {
    // Convert drawdown periods to the requested interval
    if (interval === 'daily') {
      return this.drawdown.periods.map(period => ({
        date: new Date(period.date).toISOString().split('T')[0],
        drawdown: period.drawdown * 100 // Convert to percentage
      }));
    }
    
    // TODO: Implement weekly and monthly intervals
    return this.drawdown.periods.map(period => ({
      date: new Date(period.date).toISOString().split('T')[0],
      drawdown: period.drawdown * 100
    }));
  }
  
  // Get performance by strategy
  getPerformanceByStrategy() {
    return this.metrics.byStrategy;
  }
  
  // Get performance by asset
  getPerformanceByAsset() {
    return this.metrics.byAsset;
  }
  
  // Get performance by timeframe
  getPerformanceByTimeframe() {
    return this.metrics.byTimeframe;
  }
  
  // Add journal entry
  addJournalEntry(tradeId, entry) {
    if (!tradeId || !entry) {
      return { success: false, error: 'Invalid journal entry data' };
    }
    
    // Add entry
    const journalEntry = {
      id: Date.now().toString(),
      tradeId,
      timestamp: new Date().toISOString(),
      ...entry
    };
    
    this.journalEntries.push(journalEntry);
    
    // Update learning data
    this.updateLearningData();
    
    return { success: true, entry: journalEntry };
  }
  
  // Get journal entries
  getJournalEntries(tradeId = null) {
    if (tradeId) {
      return this.journalEntries.filter(entry => entry.tradeId === tradeId);
    }
    
    return this.journalEntries;
  }
  
  // Update learning data
  updateLearningData() {
    // Skip if not enough trades
    if (this.trades.length < 5) {
      return;
    }
    
    // Analyze market conditions
    this.analyzeMarketConditions();
    
    // Analyze time of day
    this.analyzeTimeOfDay();
    
    // Analyze day of week
    this.analyzeDayOfWeek();
    
    // Analyze emotions
    this.analyzeEmotions();
    
    // Identify improvement areas
    this.identifyImprovementAreas();
  }
  
  // Analyze market conditions
  analyzeMarketConditions() {
    // Get completed trades with journal entries
    const tradesWithJournal = this.trades.filter(trade => 
      trade.exitTime && 
      trade.pnl !== undefined && 
      this.journalEntries.some(entry => entry.tradeId === trade.id)
    );
    
    // Group by market condition
    const conditionPerformance = {};
    
    tradesWithJournal.forEach(trade => {
      // Get journal entries for this trade
      const entries = this.journalEntries.filter(entry => entry.tradeId === trade.id);
      
      // Process market conditions
      entries.forEach(entry => {
        if (entry.marketConditions && entry.marketConditions.length > 0) {
          entry.marketConditions.forEach(condition => {
            if (!conditionPerformance[condition]) {
              conditionPerformance[condition] = {
                totalTrades: 0,
                winningTrades: 0,
                totalPnl: 0,
                averagePnl: 0,
                winRate: 0
              };
            }
            
            conditionPerformance[condition].totalTrades++;
            conditionPerformance[condition].totalPnl += trade.pnl;
            
            if (trade.pnl > 0) {
              conditionPerformance[condition].winningTrades++;
            }
          });
        }
      });
    });
    
    // Calculate derived metrics
    Object.keys(conditionPerformance).forEach(condition => {
      const data = conditionPerformance[condition];
      
      data.winRate = data.totalTrades > 0 ? data.winningTrades / data.totalTrades : 0;
      data.averagePnl = data.totalTrades > 0 ? data.totalPnl / data.totalTrades : 0;
    });
    
    this.learningData.marketConditionPerformance = conditionPerformance;
  }
  
  // Analyze time of day
  analyzeTimeOfDay() {
    // Get completed trades
    const completedTrades = this.trades.filter(trade => 
      trade.exitTime && trade.pnl !== undefined
    );
    
    // Group by hour of day
    const hourPerformance = {};
    
    completedTrades.forEach(trade => {
      const entryHour = new Date(trade.entryTime).getHours();
      
      if (!hourPerformance[entryHour]) {
        hourPerformance[entryHour] = {
          totalTrades: 0,
          winningTrades: 0,
          totalPnl: 0,
          averagePnl: 0,
          winRate: 0
        };
      }
      
      hourPerformance[entryHour].totalTrades++;
      hourPerformance[entryHour].totalPnl += trade.pnl;
      
      if (trade.pnl > 0) {
        hourPerformance[entryHour].winningTrades++;
      }
    });
    
    // Calculate derived metrics
    Object.keys(hourPerformance).forEach(hour => {
      const data = hourPerformance[hour];
      
      data.winRate = data.totalTrades > 0 ? data.winningTrades / data.totalTrades : 0;
      data.averagePnl = data.totalTrades > 0 ? data.totalPnl / data.totalTrades : 0;
    });
    
    this.learningData.timeOfDayPerformance = hourPerformance;
  }
  
  // Analyze day of week
  analyzeDayOfWeek() {
    // Get completed trades
    const completedTrades = this.trades.filter(trade => 
      trade.exitTime && trade.pnl !== undefined
    );
    
    // Group by day of week
    const dayPerformance = {
      0: { name: 'Sunday', totalTrades: 0, winningTrades: 0, totalPnl: 0, averagePnl: 0, winRate: 0 },
      1: { name: 'Monday', totalTrades: 0, winningTrades: 0, totalPnl: 0, averagePnl: 0, winRate: 0 },
      2: { name: 'Tuesday', totalTrades: 0, winningTrades: 0, totalPnl: 0, averagePnl: 0, winRate: 0 },
      3: { name: 'Wednesday', totalTrades: 0, winningTrades: 0, totalPnl: 0, averagePnl: 0, winRate: 0 },
      4: { name: 'Thursday', totalTrades: 0, winningTrades: 0, totalPnl: 0, averagePnl: 0, winRate: 0 },
      5: { name: 'Friday', totalTrades: 0, winningTrades: 0, totalPnl: 0, averagePnl: 0, winRate: 0 },
      6: { name: 'Saturday', totalTrades: 0, winningTrades: 0, totalPnl: 0, averagePnl: 0, winRate: 0 }
    };
    
    completedTrades.forEach(trade => {
      const entryDay = new Date(trade.entryTime).getDay();
      
      dayPerformance[entryDay].totalTrades++;
      dayPerformance[entryDay].totalPnl += trade.pnl;
      
      if (trade.pnl > 0) {
        dayPerformance[entryDay].winningTrades++;
      }
    });
    
    // Calculate derived metrics
    Object.keys(dayPerformance).forEach(day => {
      const data = dayPerformance[day];
      
      data.winRate = data.totalTrades > 0 ? data.winningTrades / data.totalTrades : 0;
      data.averagePnl = data.totalTrades > 0 ? data.totalPnl / data.totalTrades : 0;
    });
    
    this.learningData.dayOfWeekPerformance = dayPerformance;
  }
  
  // Analyze emotions
  analyzeEmotions() {
    // Get completed trades with journal entries
    const tradesWithJournal = this.trades.filter(trade => 
      trade.exitTime && 
      trade.pnl !== undefined && 
      this.journalEntries.some(entry => entry.tradeId === trade.id)
    );
    
    // Group by emotion
    const emotionPerformance = {};
    
    tradesWithJournal.forEach(trade => {
      // Get journal entries for this trade
      const entries = this.journalEntries.filter(entry => entry.tradeId === trade.id);
      
      // Process emotions
      entries.forEach(entry => {
        if (entry.emotions && entry.emotions.length > 0) {
          entry.emotions.forEach(emotion => {
            if (!emotionPerformance[emotion]) {
              emotionPerformance[emotion] = {
                totalTrades: 0,
                winningTrades: 0,
                totalPnl: 0,
                averagePnl: 0,
                winRate: 0
              };
            }
            
            emotionPerformance[emotion].totalTrades++;
            emotionPerformance[emotion].totalPnl += trade.pnl;
            
            if (trade.pnl > 0) {
              emotionPerformance[emotion].winningTrades++;
            }
          });
        }
      });
    });
    
    // Calculate derived metrics
    Object.keys(emotionPerformance).forEach(emotion => {
      const data = emotionPerformance[emotion];
      
      data.winRate = data.totalTrades > 0 ? data.winningTrades / data.totalTrades : 0;
      data.averagePnl = data.totalTrades > 0 ? data.totalPnl / data.totalTrades : 0;
    });
    
    this.learningData.emotionPerformance = emotionPerformance;
  }
  
  // Identify improvement areas
  identifyImprovementAreas() {
    const areas = [];
    
    // Check win rate
    if (this.metrics.overall.winRate < 0.4 && this.metrics.overall.totalTrades >= 10) {
      areas.push({
        id: 'low-win-rate',
        name: 'Low Win Rate',
        description: 'Your win rate is below 40%. Consider reviewing your entry criteria and risk management.',
        metric: 'winRate',
        value: this.metrics.overall.winRate,
        threshold: 0.4,
        priority: 'high'
      });
    }
    
    // Check profit factor
    if (this.metrics.overall.profitFactor < 1.2 && this.metrics.overall.totalTrades >= 10) {
      areas.push({
        id: 'low-profit-factor',
        name: 'Low Profit Factor',
        description: 'Your profit factor is below 1.2. Focus on increasing your average profit or reducing your average loss.',
        metric: 'profitFactor',
        value: this.metrics.overall.profitFactor,
        threshold: 1.2,
        priority: 'high'
      });
    }
    
    // Check max drawdown
    if (this.metrics.overall.maxDrawdown > 0.2) {
      areas.push({
        id: 'high-drawdown',
        name: 'High Drawdown',
        description: 'Your maximum drawdown is above 20%. Consider reducing position sizes or improving your stop loss strategy.',
        metric: 'maxDrawdown',
        value: this.metrics.overall.maxDrawdown,
        threshold: 0.2,
        priority: 'medium'
      });
    }
    
    // Check risk-reward ratio
    if (this.metrics.overall.riskRewardRatio < 1.5 && this.metrics.overall.totalTrades >= 10) {
      areas.push({
        id: 'low-risk-reward',
        name: 'Low Risk-Reward Ratio',
        description: 'Your risk-reward ratio is below 1.5. Consider setting wider profit targets or tighter stop losses.',
        metric: 'riskRewardRatio',
        value: this.metrics.overall.riskRewardRatio,
        threshold: 1.5,
        priority: 'medium'
      });
    }
    
    // Check losing streaks
    if (this.streaks.maxLoss > 5) {
      areas.push({
        id: 'long-losing-streak',
        name: 'Long Losing Streak',
        description: `You've had a losing streak of ${this.streaks.maxLoss} trades. Consider taking a break after multiple losses or reducing position size.`,
        metric: 'maxLoss',
        value: this.streaks.maxLoss,
        threshold: 5,
        priority: 'medium'
      });
    }
    
    // Check market conditions
    const marketConditions = this.learningData.marketConditionPerformance;
    Object.keys(marketConditions).forEach(condition => {
      const data = marketConditions[condition];
      
      if (data.totalTrades >= 5 && data.winRate < 0.3) {
        areas.push({
          id: `poor-performance-${condition.toLowerCase().replace(/\\s+/g, '-')}`,
          name: `Poor Performance in ${condition}`,
          description: `Your win rate in ${condition} conditions is only ${(data.winRate * 100).toFixed(1)}%. Consider avoiding trades in this condition or adjusting your strategy.`,
          metric: 'marketCondition',
          value: data.winRate,
          threshold: 0.3,
          priority: 'medium'
        });
      }
    });
    
    // Check time of day
    const hourPerformance = this.learningData.timeOfDayPerformance;
    Object.keys(hourPerformance).forEach(hour => {
      const data = hourPerformance[hour];
      
      if (data.totalTrades >= 5 && data.winRate < 0.3) {
        const hourFormatted = parseInt(hour) < 12 ? `${hour}AM` : `${parseInt(hour) - 12}PM`;
        
        areas.push({
          id: `poor-performance-hour-${hour}`,
          name: `Poor Performance at ${hourFormatted}`,
          description: `Your win rate for trades entered at ${hourFormatted} is only ${(data.winRate * 100).toFixed(1)}%. Consider avoiding trading during this hour.`,
          metric: 'timeOfDay',
          value: data.winRate,
          threshold: 0.3,
          priority: 'low'
        });
      }
    });
    
    // Check emotions
    const emotionPerformance = this.learningData.emotionPerformance;
    Object.keys(emotionPerformance).forEach(emotion => {
      const data = emotionPerformance[emotion];
      
      if (data.totalTrades >= 5 && data.winRate < 0.3) {
        areas.push({
          id: `poor-performance-${emotion.toLowerCase().replace(/\\s+/g, '-')}`,
          name: `Poor Performance when ${emotion}`,
          description: `Your win rate when feeling ${emotion} is only ${(data.winRate * 100).toFixed(1)}%. Consider avoiding trading when experiencing this emotion.`,
          metric: 'emotion',
          value: data.winRate,
          threshold: 0.3,
          priority: 'high'
        });
      }
    });
    
    this.learningData.improvementAreas = areas;
  }
  
  // Generate improvement suggestions
  generateImprovementSuggestions() {
    // Skip if not enough trades
    if (this.trades.length < 5) {
      return;
    }
    
    const suggestions = [];
    
    // Add suggestions based on improvement areas
    this.learningData.improvementAreas.forEach(area => {
      suggestions.push({
        id: `suggestion-${area.id}`,
        type: area.name,
        message: area.description,
        priority: area.priority,
        implemented: false,
        timestamp: new Date().toISOString()
      });
    });
    
    // Add general suggestions
    if (this.metrics.overall.totalTrades >= 10) {
      // Suggestion for position sizing
      if (this.metrics.overall.maxDrawdown > 0.1) {
        suggestions.push({
          id: 'suggestion-position-sizing',
          type: 'Position Sizing',
          message: 'Consider using a position sizing method based on volatility or fixed percentage risk per trade.',
          priority: 'medium',
          implemented: false,
          timestamp: new Date().toISOString()
        });
      }
      
      // Suggestion for journaling
      const tradesWithJournal = this.trades.filter(trade => 
        this.journalEntries.some(entry => entry.tradeId === trade.id)
      );
      
      const journalPercentage = tradesWithJournal.length / this.trades.length;
      
      if (journalPercentage < 0.5) {
        suggestions.push({
          id: 'suggestion-journaling',
          type: 'Trade Journaling',
          message: 'You\'re only journaling about ' + (journalPercentage * 100).toFixed(0) + '% of your trades. Consider journaling all trades to improve learning.',
          priority: 'high',
          implemented: false,
          timestamp: new Date().toISOString()
        });
      }
      
      // Suggestion for stop loss
      if (this.metrics.overall.largestLoss > this.metrics.overall.averageLoss * 2) {
        suggestions.push({
          id: 'suggestion-stop-loss',
          type: 'Stop Loss Management',
          message: 'Your largest loss is significantly higher than your average loss. Consider using strict stop losses on all trades.',
          priority: 'high',
          implemented: false,
          timestamp: new Date().toISOString()
        });
      }
    }
    
    // Merge with existing suggestions
    this.improvementSuggestions = [
      ...this.improvementSuggestions.filter(s => s.implemented),
      ...suggestions.filter(s => !this.improvementSuggestions.some(existing => existing.id === s.id))
    ];
  }
  
  // Get improvement suggestions
  getImprovementSuggestions(filters = {}) {
    let filteredSuggestions = [...this.improvementSuggestions];
    
    // Apply filters
    if (filters.implemented !== undefined) {
      filteredSuggestions = filteredSuggestions.filter(s => s.implemented === filters.implemented);
    }
    
    if (filters.priority) {
      filteredSuggestions = filteredSuggestions.filter(s => s.priority === filters.priority);
    }
    
    if (filters.type) {
      filteredSuggestions = filteredSuggestions.filter(s => s.type === filters.type);
    }
    
    // Sort by priority and timestamp
    filteredSuggestions.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      
      if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      }
      
      return new Date(b.timestamp) - new Date(a.timestamp);
    });
    
    return filteredSuggestions;
  }
  
  // Implement a suggestion
  implementSuggestion(suggestionId) {
    const index = this.improvementSuggestions.findIndex(s => s.id === suggestionId);
    
    if (index === -1) {
      return { success: false, error: 'Suggestion not found' };
    }
    
    this.improvementSuggestions[index].implemented = true;
    this.improvementSuggestions[index].implementedAt = new Date().toISOString();
    
    return { success: true };
  }
  
  // Get learning data
  getLearningData() {
    return this.learningData;
  }
  
  // Export data
  exportData() {
    return {
      trades: this.trades,
      metrics: this.metrics,
      equityCurve: this.equityCurve,
      drawdown: this.drawdown,
      streaks: this.streaks,
      journalEntries: this.journalEntries,
      learningData: this.learningData,
      improvementSuggestions: this.improvementSuggestions
    };
  }
  
  // Import data
  importData(data) {
    if (!data) {
      return { success: false, error: 'Invalid data' };
    }
    
    if (data.trades) this.trades = data.trades;
    if (data.metrics) this.metrics = data.metrics;
    if (data.equityCurve) this.equityCurve = data.equityCurve;
    if (data.drawdown) this.drawdown = data.drawdown;
    if (data.streaks) this.streaks = data.streaks;
    if (data.journalEntries) this.journalEntries = data.journalEntries;
    if (data.learningData) this.learningData = data.learningData;
    if (data.improvementSuggestions) this.improvementSuggestions = data.improvementSuggestions;
    
    return { success: true };
  }
  
  // Reset data
  resetData() {
    this.trades = [];
    this.metrics = {
      overall: this.initializeMetrics(),
      daily: {},
      weekly: {},
      monthly: {},
      byStrategy: {},
      byAsset: {},
      byTimeframe: {}
    };
    this.equityCurve = {
      daily: [],
      weekly: [],
      monthly: []
    };
    this.drawdown = {
      current: 0,
      max: 0,
      periods: []
    };
    this.streaks = {
      currentWin: 0,
      currentLoss: 0,
      maxWin: 0,
      maxLoss: 0,
      history: []
    };
    this.journalEntries = [];
    this.learningData = {
      patternRecognition: {},
      marketConditionPerformance: {},
      timeOfDayPerformance: {},
      dayOfWeekPerformance: {},
      emotionPerformance: {},
      improvementAreas: []
    };
    this.improvementSuggestions = [];
    
    return { success: true };
  }
}

// Create singleton instance
export const performanceTracker = new PerformanceTracker();