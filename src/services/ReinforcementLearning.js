// Reinforcement Learning Service
// Implements reinforcement learning for trading strategy optimization

export class ReinforcementLearning {
  constructor() {
    // Initialize RL model
    this.model = {
      // Q-table: maps state-action pairs to expected rewards
      qTable: {},
      
      // State features and their possible values
      stateFeatures: {
        trend: ['strong_uptrend', 'uptrend', 'sideways', 'downtrend', 'strong_downtrend'],
        volatility: ['very_low', 'low', 'medium', 'high', 'very_high'],
        rsi: ['oversold', 'low', 'neutral', 'high', 'overbought'],
        macdSignal: ['strong_bullish', 'bullish', 'neutral', 'bearish', 'strong_bearish'],
        bollingerPosition: ['below_lower', 'near_lower', 'middle', 'near_upper', 'above_upper'],
        volume: ['very_low', 'low', 'average', 'high', 'very_high'],
        timeOfDay: ['early_session', 'mid_session', 'late_session', 'after_hours'],
        dayOfWeek: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'weekend']
      },
      
      // Possible actions
      actions: ['strong_buy', 'buy', 'hold', 'sell', 'strong_sell'],
      
      // Position sizing actions
      positionSizingActions: ['very_small', 'small', 'medium', 'large', 'very_large']
    };
    
    // Learning parameters
    this.params = {
      learningRate: 0.1,
      discountFactor: 0.9,
      explorationRate: 0.2,
      minExplorationRate: 0.01,
      explorationDecay: 0.995,
      batchSize: 32,
      updateFrequency: 10,
      rewardScaling: 1.0
    };
    
    // Training data
    this.trainingData = {
      episodes: 0,
      transitions: [],
      rewards: [],
      performance: []
    };
    
    // Current state
    this.currentState = null;
    this.lastAction = null;
    this.lastReward = 0;
    
    // Performance tracking
    this.performance = {
      totalReward: 0,
      episodeRewards: [],
      winRate: 0,
      profitFactor: 0,
      sharpeRatio: 0
    };
  }
  
  // Initialize Q-table
  initializeQTable() {
    // Generate all possible state combinations
    const stateFeatures = this.model.stateFeatures;
    const featureNames = Object.keys(stateFeatures);
    
    // Helper function to generate all state combinations recursively
    const generateStateCombinations = (index, currentState) => {
      if (index === featureNames.length) {
        // Base case: all features assigned, initialize Q-values for all actions
        const stateKey = this.getStateKey(currentState);
        this.model.qTable[stateKey] = {};
        
        // Initialize Q-values for trading actions
        this.model.actions.forEach(action => {
          this.model.qTable[stateKey][action] = 0;
        });
        
        // Initialize Q-values for position sizing actions
        this.model.positionSizingActions.forEach(action => {
          this.model.qTable[stateKey][`size_${action}`] = 0;
        });
        
        return;
      }
      
      // Recursive case: assign values to current feature
      const feature = featureNames[index];
      const values = stateFeatures[feature];
      
      values.forEach(value => {
        const newState = { ...currentState, [feature]: value };
        generateStateCombinations(index + 1, newState);
      });
    };
    
    // Start recursive generation with empty state
    generateStateCombinations(0, {});
    
    return this.model.qTable;
  }
  
  // Get state key (for Q-table lookup)
  getStateKey(state) {
    return Object.entries(state)
      .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
      .map(([key, value]) => `${key}:${value}`)
      .join('|');
  }
  
  // Convert market data to state
  getStateFromMarketData(marketData) {
    if (!marketData) {
      return null;
    }
    
    // Extract relevant features from market data
    const state = {
      trend: this.classifyTrend(marketData.trend),
      volatility: this.classifyVolatility(marketData.volatility),
      rsi: this.classifyRSI(marketData.indicators.rsi),
      macdSignal: this.classifyMACD(marketData.indicators.macd),
      bollingerPosition: this.classifyBollingerPosition(marketData.indicators.bollingerBands, marketData.price),
      volume: this.classifyVolume(marketData.indicators.volume),
      timeOfDay: this.classifyTimeOfDay(marketData.timestamp),
      dayOfWeek: this.classifyDayOfWeek(marketData.timestamp)
    };
    
    return state;
  }
  
  // Classify trend
  classifyTrend(trendData) {
    if (!trendData) return 'sideways';
    
    if (trendData.trend === 'STRONG_UPTREND') return 'strong_uptrend';
    if (trendData.trend === 'UPTREND') return 'uptrend';
    if (trendData.trend === 'SIDEWAYS') return 'sideways';
    if (trendData.trend === 'DOWNTREND') return 'downtrend';
    if (trendData.trend === 'STRONG_DOWNTREND') return 'strong_downtrend';
    
    // Fallback based on slope and strength
    if (trendData.slope > 0.01 && trendData.strength > 0.7) return 'strong_uptrend';
    if (trendData.slope > 0.005 && trendData.strength > 0.5) return 'uptrend';
    if (trendData.slope < -0.01 && trendData.strength > 0.7) return 'strong_downtrend';
    if (trendData.slope < -0.005 && trendData.strength > 0.5) return 'downtrend';
    
    return 'sideways';
  }
  
  // Classify volatility
  classifyVolatility(volatility) {
    if (volatility === undefined || volatility === null) return 'medium';
    
    if (volatility < 0.01) return 'very_low';
    if (volatility < 0.02) return 'low';
    if (volatility < 0.03) return 'medium';
    if (volatility < 0.05) return 'high';
    return 'very_high';
  }
  
  // Classify RSI
  classifyRSI(rsi) {
    if (rsi === undefined || rsi === null) return 'neutral';
    
    if (rsi < 30) return 'oversold';
    if (rsi < 40) return 'low';
    if (rsi < 60) return 'neutral';
    if (rsi < 70) return 'high';
    return 'overbought';
  }
  
  // Classify MACD
  classifyMACD(macd) {
    if (!macd) return 'neutral';
    
    const histogram = macd.histogram;
    const signal = macd.signal;
    
    if (histogram > 0 && histogram > signal * 0.2) return 'strong_bullish';
    if (histogram > 0) return 'bullish';
    if (histogram < 0 && histogram < signal * -0.2) return 'strong_bearish';
    if (histogram < 0) return 'bearish';
    
    return 'neutral';
  }
  
  // Classify Bollinger Bands position
  classifyBollingerPosition(bb, price) {
    if (!bb || price === undefined) return 'middle';
    
    const { upper, middle, lower } = bb;
    
    if (price >= upper) return 'above_upper';
    if (price >= middle + (upper - middle) * 0.5) return 'near_upper';
    if (price <= lower) return 'below_lower';
    if (price <= middle - (middle - lower) * 0.5) return 'near_lower';
    
    return 'middle';
  }
  
  // Classify volume
  classifyVolume(volume) {
    if (!volume) return 'average';
    
    const ratio = volume.volumeRatio;
    
    if (ratio < 0.5) return 'very_low';
    if (ratio < 0.8) return 'low';
    if (ratio < 1.2) return 'average';
    if (ratio < 2.0) return 'high';
    return 'very_high';
  }
  
  // Classify time of day
  classifyTimeOfDay(timestamp) {
    if (!timestamp) return 'mid_session';
    
    const hour = new Date(timestamp).getHours();
    
    if (hour < 10) return 'early_session';
    if (hour < 14) return 'mid_session';
    if (hour < 16) return 'late_session';
    return 'after_hours';
  }
  
  // Classify day of week
  classifyDayOfWeek(timestamp) {
    if (!timestamp) return 'monday';
    
    const day = new Date(timestamp).getDay();
    
    switch (day) {
      case 0: return 'weekend'; // Sunday
      case 1: return 'monday';
      case 2: return 'tuesday';
      case 3: return 'wednesday';
      case 4: return 'thursday';
      case 5: return 'friday';
      case 6: return 'weekend'; // Saturday
      default: return 'monday';
    }
  }
  
  // Choose action using epsilon-greedy policy
  chooseAction(state) {
    if (!state) return { action: 'hold', positionSize: 'medium' };
    
    const stateKey = this.getStateKey(state);
    
    // Initialize Q-values for this state if not exists
    if (!this.model.qTable[stateKey]) {
      this.model.qTable[stateKey] = {};
      this.model.actions.forEach(action => {
        this.model.qTable[stateKey][action] = 0;
      });
      this.model.positionSizingActions.forEach(action => {
        this.model.qTable[stateKey][`size_${action}`] = 0;
      });
    }
    
    // Exploration: random action
    if (Math.random() < this.params.explorationRate) {
      const randomActionIndex = Math.floor(Math.random() * this.model.actions.length);
      const randomSizeIndex = Math.floor(Math.random() * this.model.positionSizingActions.length);
      
      return {
        action: this.model.actions[randomActionIndex],
        positionSize: this.model.positionSizingActions[randomSizeIndex],
        isExploration: true
      };
    }
    
    // Exploitation: best action
    const qValues = this.model.qTable[stateKey];
    
    // Find best trading action
    let bestAction = this.model.actions[0];
    let bestActionValue = qValues[bestAction] || 0;
    
    this.model.actions.forEach(action => {
      const actionValue = qValues[action] || 0;
      if (actionValue > bestActionValue) {
        bestAction = action;
        bestActionValue = actionValue;
      }
    });
    
    // Find best position sizing action
    let bestSizeAction = this.model.positionSizingActions[0];
    let bestSizeValue = qValues[`size_${bestSizeAction}`] || 0;
    
    this.model.positionSizingActions.forEach(sizeAction => {
      const sizeValue = qValues[`size_${sizeAction}`] || 0;
      if (sizeValue > bestSizeValue) {
        bestSizeAction = sizeAction;
        bestSizeValue = sizeValue;
      }
    });
    
    return {
      action: bestAction,
      positionSize: bestSizeAction,
      isExploration: false,
      qValue: bestActionValue,
      sizeQValue: bestSizeValue
    };
  }
  
  // Update Q-value for state-action pair
  updateQValue(state, action, reward, nextState) {
    if (!state || !nextState) return;
    
    const stateKey = this.getStateKey(state);
    const nextStateKey = this.getStateKey(nextState);
    
    // Initialize Q-values if not exists
    if (!this.model.qTable[stateKey]) {
      this.model.qTable[stateKey] = {};
      this.model.actions.forEach(a => {
        this.model.qTable[stateKey][a] = 0;
      });
      this.model.positionSizingActions.forEach(a => {
        this.model.qTable[stateKey][`size_${a}`] = 0;
      });
    }
    
    if (!this.model.qTable[nextStateKey]) {
      this.model.qTable[nextStateKey] = {};
      this.model.actions.forEach(a => {
        this.model.qTable[nextStateKey][a] = 0;
      });
      this.model.positionSizingActions.forEach(a => {
        this.model.qTable[nextStateKey][`size_${a}`] = 0;
      });
    }
    
    // Get current Q-value
    const currentQ = this.model.qTable[stateKey][action.action] || 0;
    const currentSizeQ = this.model.qTable[stateKey][`size_${action.positionSize}`] || 0;
    
    // Find max Q-value for next state
    let maxNextQ = -Infinity;
    this.model.actions.forEach(a => {
      const nextQ = this.model.qTable[nextStateKey][a] || 0;
      maxNextQ = Math.max(maxNextQ, nextQ);
    });
    
    let maxNextSizeQ = -Infinity;
    this.model.positionSizingActions.forEach(a => {
      const nextSizeQ = this.model.qTable[nextStateKey][`size_${a}`] || 0;
      maxNextSizeQ = Math.max(maxNextSizeQ, nextSizeQ);
    });
    
    // Q-learning update rule
    const newQ = currentQ + this.params.learningRate * (reward + this.params.discountFactor * maxNextQ - currentQ);
    const newSizeQ = currentSizeQ + this.params.learningRate * (reward + this.params.discountFactor * maxNextSizeQ - currentSizeQ);
    
    // Update Q-values
    this.model.qTable[stateKey][action.action] = newQ;
    this.model.qTable[stateKey][`size_${action.positionSize}`] = newSizeQ;
    
    return { newQ, newSizeQ };
  }
  
  // Calculate reward for a trade
  calculateReward(trade) {
    if (!trade) return 0;
    
    // Base reward on profit/loss
    let reward = trade.pnl;
    
    // Scale reward
    reward *= this.params.rewardScaling;
    
    // Additional rewards/penalties
    if (trade.exitReason === 'STOP_LOSS') {
      reward *= 0.8; // Penalty for stop loss
    } else if (trade.exitReason === 'TAKE_PROFIT') {
      reward *= 1.2; // Bonus for take profit
    }
    
    // Risk-adjusted reward
    if (trade.riskRewardRatio) {
      reward *= (1 + Math.min(trade.riskRewardRatio, 5) / 10);
    }
    
    return reward;
  }
  
  // Process market update (online learning)
  processMarketUpdate(marketData, action = null, trade = null) {
    // Convert market data to state
    const newState = this.getStateFromMarketData(marketData);
    
    // If we have a previous state and action, and now a trade result, update Q-values
    if (this.currentState && this.lastAction && trade) {
      const reward = this.calculateReward(trade);
      this.updateQValue(this.currentState, this.lastAction, reward, newState);
      
      // Record reward
      this.lastReward = reward;
      this.performance.totalReward += reward;
      
      // Add to training data
      this.trainingData.transitions.push({
        state: this.currentState,
        action: this.lastAction,
        reward,
        nextState: newState,
        done: true
      });
      
      // Reset last action since we've processed the result
      this.lastAction = null;
    }
    
    // If an action was taken, record it
    if (action) {
      this.lastAction = action;
      
      // Add to training data (without reward yet)
      this.trainingData.transitions.push({
        state: newState,
        action,
        reward: null, // Will be updated when we get the trade result
        nextState: null,
        done: false
      });
    }
    
    // Update current state
    this.currentState = newState;
    
    return newState;
  }
  
  // Train model on historical data
  trainOnHistoricalData(historicalData, trades) {
    if (!historicalData || !trades || trades.length === 0) {
      return { error: 'Invalid training data' };
    }
    
    // Reset training data
    this.trainingData.episodes++;
    this.trainingData.transitions = [];
    this.trainingData.rewards = [];
    
    // Process each trade
    let totalReward = 0;
    let correctPredictions = 0;
    
    trades.forEach(trade => {
      // Get market data at entry
      const entryData = this.getMarketDataAtTime(historicalData, trade.entryTime);
      if (!entryData) return;
      
      // Get state from entry data
      const entryState = this.getStateFromMarketData(entryData);
      
      // Determine action from trade
      const action = this.getActionFromTrade(trade);
      
      // Get market data at exit
      const exitData = this.getMarketDataAtTime(historicalData, trade.exitTime);
      if (!exitData) return;
      
      // Get state from exit data
      const exitState = this.getStateFromMarketData(exitData);
      
      // Calculate reward
      const reward = this.calculateReward(trade);
      totalReward += reward;
      this.trainingData.rewards.push(reward);
      
      // Update Q-value
      this.updateQValue(entryState, action, reward, exitState);
      
      // Check if model would have predicted this action
      const predictedAction = this.chooseAction(entryState);
      if (predictedAction.action === action.action) {
        correctPredictions++;
      }
      
      // Add to training data
      this.trainingData.transitions.push({
        state: entryState,
        action,
        reward,
        nextState: exitState,
        done: true
      });
    });
    
    // Update performance metrics
    const accuracy = trades.length > 0 ? correctPredictions / trades.length : 0;
    const avgReward = trades.length > 0 ? totalReward / trades.length : 0;
    
    this.performance.episodeRewards.push(totalReward);
    this.performance.totalReward += totalReward;
    
    // Decay exploration rate
    this.params.explorationRate = Math.max(
      this.params.minExplorationRate,
      this.params.explorationRate * this.params.explorationDecay
    );
    
    // Record performance
    this.trainingData.performance.push({
      episode: this.trainingData.episodes,
      totalReward,
      avgReward,
      accuracy,
      explorationRate: this.params.explorationRate
    });
    
    return {
      episode: this.trainingData.episodes,
      totalReward,
      avgReward,
      accuracy,
      explorationRate: this.params.explorationRate
    };
  }
  
  // Get market data at a specific time
  getMarketDataAtTime(historicalData, timestamp) {
    if (!historicalData || !timestamp) return null;
    
    // Find closest data point
    const targetTime = new Date(timestamp).getTime();
    let closestData = null;
    let minTimeDiff = Infinity;
    
    historicalData.forEach(dataPoint => {
      const dataTime = new Date(dataPoint.timestamp).getTime();
      const timeDiff = Math.abs(dataTime - targetTime);
      
      if (timeDiff < minTimeDiff) {
        minTimeDiff = timeDiff;
        closestData = dataPoint;
      }
    });
    
    return closestData;
  }
  
  // Convert trade to action
  getActionFromTrade(trade) {
    if (!trade) return { action: 'hold', positionSize: 'medium' };
    
    // Determine action from trade direction
    let action;
    if (trade.direction === 'LONG') {
      action = trade.signalStrength > 0.7 ? 'strong_buy' : 'buy';
    } else if (trade.direction === 'SHORT') {
      action = trade.signalStrength > 0.7 ? 'strong_sell' : 'sell';
    } else {
      action = 'hold';
    }
    
    // Determine position size
    let positionSize;
    const normalizedSize = trade.positionSize / 10000; // Assuming 10000 is base account size
    
    if (normalizedSize < 0.01) {
      positionSize = 'very_small';
    } else if (normalizedSize < 0.02) {
      positionSize = 'small';
    } else if (normalizedSize < 0.04) {
      positionSize = 'medium';
    } else if (normalizedSize < 0.06) {
      positionSize = 'large';
    } else {
      positionSize = 'very_large';
    }
    
    return { action, positionSize };
  }
  
  // Get position size multiplier from position size action
  getPositionSizeMultiplier(positionSizeAction) {
    switch (positionSizeAction) {
      case 'very_small': return 0.5;
      case 'small': return 0.75;
      case 'medium': return 1.0;
      case 'large': return 1.5;
      case 'very_large': return 2.0;
      default: return 1.0;
    }
  }
  
  // Convert RL action to trading signal
  convertActionToSignal(action) {
    if (!action) return { signal: 'NEUTRAL', positionSizeMultiplier: 1.0 };
    
    let signal;
    switch (action.action) {
      case 'strong_buy': signal = 'STRONG_BUY'; break;
      case 'buy': signal = 'BUY'; break;
      case 'hold': signal = 'NEUTRAL'; break;
      case 'sell': signal = 'SELL'; break;
      case 'strong_sell': signal = 'STRONG_SELL'; break;
      default: signal = 'NEUTRAL';
    }
    
    const positionSizeMultiplier = this.getPositionSizeMultiplier(action.positionSize);
    
    return {
      signal,
      positionSizeMultiplier,
      isExploration: action.isExploration || false,
      confidence: action.qValue ? Math.min(Math.abs(action.qValue) / 10, 1) : 0.5
    };
  }
  
  // Get model performance
  getPerformance() {
    return {
      totalReward: this.performance.totalReward,
      episodeRewards: this.performance.episodeRewards,
      trainingEpisodes: this.trainingData.episodes,
      explorationRate: this.params.explorationRate,
      lastPerformance: this.trainingData.performance.length > 0 
        ? this.trainingData.performance[this.trainingData.performance.length - 1] 
        : null
    };
  }
  
  // Get model parameters
  getParameters() {
    return this.params;
  }
  
  // Update model parameters
  updateParameters(newParams) {
    this.params = { ...this.params, ...newParams };
    return this.params;
  }
  
  // Save model
  saveModel() {
    return {
      qTable: this.model.qTable,
      params: this.params,
      performance: this.performance,
      trainingData: {
        episodes: this.trainingData.episodes,
        performance: this.trainingData.performance
      }
    };
  }
  
  // Load model
  loadModel(savedModel) {
    if (!savedModel || !savedModel.qTable) {
      return false;
    }
    
    this.model.qTable = savedModel.qTable;
    
    if (savedModel.params) {
      this.params = savedModel.params;
    }
    
    if (savedModel.performance) {
      this.performance = savedModel.performance;
    }
    
    if (savedModel.trainingData) {
      this.trainingData.episodes = savedModel.trainingData.episodes || 0;
      this.trainingData.performance = savedModel.trainingData.performance || [];
    }
    
    return true;
  }
  
  // Reset model
  resetModel() {
    this.model.qTable = {};
    this.currentState = null;
    this.lastAction = null;
    this.lastReward = 0;
    
    this.performance = {
      totalReward: 0,
      episodeRewards: [],
      winRate: 0,
      profitFactor: 0,
      sharpeRatio: 0
    };
    
    this.trainingData = {
      episodes: 0,
      transitions: [],
      rewards: [],
      performance: []
    };
    
    // Reset exploration rate
    this.params.explorationRate = 0.2;
    
    return true;
  }
}

// Create singleton instance
export const reinforcementLearning = new ReinforcementLearning();