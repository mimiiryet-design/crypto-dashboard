/**
 * Strategy Engine
 * Manages multiple trading strategies that can be enabled/disabled and switched dynamically
 * Supports strategy voting and weighted signal generation
 */

export class StrategyEngine {
  constructor() {
    this.strategies = new Map();
    this.activeStrategies = new Set();
    this.strategyWeights = new Map();
    this.listeners = new Set();
    this.signalCache = new Map();
    this.initializeDefaultStrategies();
  }

  /**
   * Initialize built-in trading strategies
   */
  initializeDefaultStrategies() {
    this.registerStrategy('moving_average_crossover', {
      name: 'Moving Average Crossover',
      description: 'Trades on MA(9) crossing MA(21)',
      indicators: ['MA_9', 'MA_21'],
      generateSignal: this.movingAverageCrossover,
      parameters: {
        shortPeriod: 9,
        longPeriod: 21,
        signalStrength: 0.8
      }
    });

    this.registerStrategy('support_resistance', {
      name: 'Support & Resistance',
      description: 'Trades price bounces at key levels',
      indicators: ['resistance_level', 'support_level', 'price'],
      generateSignal: this.supportResistance,
      parameters: {
        lookback: 50,
        tolerance: 0.005,
        signalStrength: 0.75
      }
    });

    this.registerStrategy('rsi_divergence', {
      name: 'RSI Divergence',
      description: 'Trades RSI divergence patterns',
      indicators: ['RSI_14', 'price'],
      generateSignal: this.rsiDivergence,
      parameters: {
        rsiPeriod: 14,
        oversoldLevel: 30,
        overboughtLevel: 70,
        signalStrength: 0.7
      }
    });

    this.registerStrategy('macd_cross', {
      name: 'MACD Crossover',
      description: 'Trades on MACD line/signal crossovers',
      indicators: ['MACD', 'MACD_signal', 'MACD_histogram'],
      generateSignal: this.macdCross,
      parameters: {
        fastPeriod: 12,
        slowPeriod: 26,
        signalPeriod: 9,
        signalStrength: 0.72
      }
    });

    this.registerStrategy('bollinger_bands', {
      name: 'Bollinger Bands',
      description: 'Trades price mean reversion at bands',
      indicators: ['BB_upper', 'BB_lower', 'BB_middle', 'price'],
      generateSignal: this.bollingerBands,
      parameters: {
        period: 20,
        stdDev: 2,
        signalStrength: 0.68
      }
    });

    this.registerStrategy('volume_breakout', {
      name: 'Volume Breakout',
      description: 'Trades breakouts on high volume',
      indicators: ['volume', 'price', 'resistance_level'],
      generateSignal: this.volumeBreakout,
      parameters: {
        volumeMultiplier: 1.5,
        breakoutPercent: 0.01,
        signalStrength: 0.7
      }
    });

    // Set initial active strategies and weights
    this.setActiveStrategies(['moving_average_crossover', 'support_resistance']);
    this.setStrategyWeight('moving_average_crossover', 0.35);
    this.setStrategyWeight('support_resistance', 0.35);
    this.setStrategyWeight('rsi_divergence', 0.3);
  }

  /**
   * Register a new strategy
   */
  registerStrategy(name, strategy) {
    this.strategies.set(name, {
      ...strategy,
      id: name,
      enabled: false,
      lastSignal: null,
      signalCount: 0,
      successRate: 0.5
    });
  }

  /**
   * Set active strategies
   */
  setActiveStrategies(strategyNames) {
    this.activeStrategies.clear();
    strategyNames.forEach(name => {
      if (this.strategies.has(name)) {
        this.activeStrategies.add(name);
        const strategy = this.strategies.get(name);
        strategy.enabled = true;
      }
    });
    this.notifyListeners('active_strategies_changed', Array.from(this.activeStrategies));
  }

  /**
   * Enable/disable a strategy
   */
  toggleStrategy(name, enabled) {
    const strategy = this.strategies.get(name);
    if (strategy) {
      strategy.enabled = enabled;
      if (enabled) {
        this.activeStrategies.add(name);
      } else {
        this.activeStrategies.delete(name);
      }
      this.notifyListeners('strategy_toggled', { strategy: name, enabled });
    }
  }

  /**
   * Set strategy weight for signal voting
   */
  setStrategyWeight(name, weight) {
    if (weight >= 0 && weight <= 1) {
      this.strategyWeights.set(name, weight);
      this.notifyListeners('strategy_weight_changed', { strategy: name, weight });
    }
  }

  /**
   * Get strategy weight
   */
  getStrategyWeight(name) {
    return this.strategyWeights.get(name) || 0.5;
  }

  /**
   * Get all available strategies
   */
  getAvailableStrategies() {
    return Array.from(this.strategies.values());
  }

  /**
   * Get active strategies
   */
  getActiveStrategies() {
    return Array.from(this.activeStrategies).map(name => this.strategies.get(name));
  }

  /**
   * Generate combined signal from all active strategies
   * Returns: { direction: 'UP'|'DOWN'|'NEUTRAL', confidence: 0-1, votes: {}, strategies: [] }
   */
  generateCombinedSignal(symbol, marketData) {
    const votes = {};
    const votes_detailed = {};
    let totalWeight = 0;
    const strategySignals = [];

    // Collect signals from all active strategies
    for (const strategyName of this.activeStrategies) {
      const strategy = this.strategies.get(strategyName);
      if (!strategy || !strategy.enabled) continue;

      try {
        const signal = strategy.generateSignal.call(this, marketData, strategy.parameters);
        if (signal) {
          const weight = this.getStrategyWeight(strategyName);
          votes[signal.direction] = (votes[signal.direction] || 0) + (weight * signal.strength);
          votes_detailed[strategyName] = signal;
          strategySignals.push({
            strategy: strategyName,
            ...signal,
            weight
          });
          totalWeight += weight;
          strategy.lastSignal = signal;
          strategy.signalCount++;
        }
      } catch (error) {
        console.error(`Error generating signal from strategy ${strategyName}:`, error);
      }
    }

    // Calculate final signal
    if (Object.keys(votes).length === 0) {
      return {
        direction: 'NEUTRAL',
        confidence: 0,
        votes: {},
        votes_detailed: {},
        strategies: [],
        totalWeight: 0
      };
    }

    // Normalize votes
    const normalizedVotes = {};
    const upVote = votes['UP'] || 0;
    const downVote = votes['DOWN'] || 0;
    
    if (totalWeight > 0) {
      normalizedVotes['UP'] = upVote / totalWeight;
      normalizedVotes['DOWN'] = downVote / totalWeight;
    }

    // Determine final direction and confidence
    let direction = 'NEUTRAL';
    let confidence = 0;

    if (normalizedVotes['UP'] > normalizedVotes['DOWN']) {
      direction = 'UP';
      confidence = normalizedVotes['UP'];
    } else if (normalizedVotes['DOWN'] > normalizedVotes['UP']) {
      direction = 'DOWN';
      confidence = normalizedVotes['DOWN'];
    } else if (normalizedVotes['UP'] > 0.5) {
      direction = 'UP';
      confidence = normalizedVotes['UP'];
    } else if (normalizedVotes['DOWN'] > 0.5) {
      direction = 'DOWN';
      confidence = normalizedVotes['DOWN'];
    }

    return {
      direction,
      confidence: Math.min(confidence, 1),
      votes: normalizedVotes,
      votes_detailed,
      strategies: strategySignals,
      totalWeight,
      timestamp: Date.now()
    };
  }

  /**
   * Moving Average Crossover Strategy
   */
  movingAverageCrossover(marketData, params) {
    if (!marketData.ma9 || !marketData.ma21) return null;

    const prevMA9 = marketData.prevMA9;
    const prevMA21 = marketData.prevMA21;
    const currMA9 = marketData.ma9;
    const currMA21 = marketData.ma21;

    if (!prevMA9 || !prevMA21) return null;

    const bullish = prevMA9 <= prevMA21 && currMA9 > currMA21;
    const bearish = prevMA9 >= prevMA21 && currMA9 < currMA21;

    if (bullish) {
      return { direction: 'UP', strength: params.signalStrength };
    } else if (bearish) {
      return { direction: 'DOWN', strength: params.signalStrength };
    }
    return null;
  }

  /**
   * Support & Resistance Strategy
   */
  supportResistance(marketData, params) {
    if (!marketData.price || !marketData.resistance_level || !marketData.support_level) {
      return null;
    }

    const price = marketData.price;
    const resistance = marketData.resistance_level;
    const support = marketData.support_level;
    const tolerance = params.tolerance;

    // Price bouncing off support
    if (Math.abs(price - support) / support < tolerance && marketData.trend === 'UP') {
      return { direction: 'UP', strength: params.signalStrength };
    }

    // Price bouncing off resistance
    if (Math.abs(price - resistance) / resistance < tolerance && marketData.trend === 'DOWN') {
      return { direction: 'DOWN', strength: params.signalStrength };
    }

    return null;
  }

  /**
   * RSI Divergence Strategy
   */
  rsiDivergence(marketData, params) {
    if (!marketData.rsi || !marketData.price) return null;

    const rsi = marketData.rsi;
    const prevRsi = marketData.prevRsi;
    const price = marketData.price;
    const prevPrice = marketData.prevPrice;

    if (!prevRsi || !prevPrice) return null;

    // Bullish divergence: price lower but RSI higher
    if (price < prevPrice && rsi > prevRsi && prevRsi < params.oversoldLevel) {
      return { direction: 'UP', strength: params.signalStrength };
    }

    // Bearish divergence: price higher but RSI lower
    if (price > prevPrice && rsi < prevRsi && prevRsi > params.overboughtLevel) {
      return { direction: 'DOWN', strength: params.signalStrength };
    }

    return null;
  }

  /**
   * MACD Crossover Strategy
   */
  macdCross(marketData, params) {
    if (!marketData.macd || !marketData.macdSignal) return null;

    const prevMACD = marketData.prevMACD;
    const prevSignal = marketData.prevSignal;
    const currMACD = marketData.macd;
    const currSignal = marketData.macdSignal;

    if (!prevMACD || !prevSignal) return null;

    // MACD crosses above signal line
    if (prevMACD <= prevSignal && currMACD > currSignal) {
      return { direction: 'UP', strength: params.signalStrength };
    }

    // MACD crosses below signal line
    if (prevMACD >= prevSignal && currMACD < currSignal) {
      return { direction: 'DOWN', strength: params.signalStrength };
    }

    return null;
  }

  /**
   * Bollinger Bands Strategy
   */
  bollingerBands(marketData, params) {
    if (!marketData.bbUpper || !marketData.bbLower || !marketData.price) return null;

    const price = marketData.price;
    const upper = marketData.bbUpper;
    const lower = marketData.bbLower;

    // Price at lower band - buy signal
    if (price <= lower * (1 + params.stdDev * 0.01)) {
      return { direction: 'UP', strength: params.signalStrength };
    }

    // Price at upper band - sell signal
    if (price >= upper * (1 - params.stdDev * 0.01)) {
      return { direction: 'DOWN', strength: params.signalStrength };
    }

    return null;
  }

  /**
   * Volume Breakout Strategy
   */
  volumeBreakout(marketData, params) {
    if (!marketData.volume || !marketData.avgVolume) return null;

    const volumeRatio = marketData.volume / marketData.avgVolume;

    if (volumeRatio > params.volumeMultiplier) {
      if (marketData.priceChange > 0) {
        return { direction: 'UP', strength: params.signalStrength };
      } else if (marketData.priceChange < 0) {
        return { direction: 'DOWN', strength: params.signalStrength };
      }
    }

    return null;
  }

  /**
   * Get strategy statistics
   */
  getStrategyStats() {
    const stats = {};
    for (const [name, strategy] of this.strategies) {
      stats[name] = {
        name: strategy.name,
        enabled: strategy.enabled,
        signalCount: strategy.signalCount,
        successRate: strategy.successRate,
        lastSignal: strategy.lastSignal
      };
    }
    return stats;
  }

  /**
   * Update strategy success rate
   */
  updateStrategySuccessRate(strategyName, result) {
    const strategy = this.strategies.get(strategyName);
    if (strategy) {
      // Moving average of success rate
      strategy.successRate = (strategy.successRate * 0.9) + (result ? 0.1 : 0);
    }
  }

  /**
   * Add listener for strategy changes
   */
  addListener(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * Notify listeners
   */
  notifyListeners(type, data) {
    this.listeners.forEach(callback => {
      try {
        callback({ type, data, timestamp: Date.now() });
      } catch (error) {
        console.error('Error in strategy listener:', error);
      }
    });
  }

  /**
   * Reset all strategies
   */
  reset() {
    this.strategies.forEach(strategy => {
      strategy.lastSignal = null;
      strategy.signalCount = 0;
      strategy.successRate = 0.5;
    });
    this.signalCache.clear();
  }
}

// Export singleton instance
export const strategyEngine = new StrategyEngine();