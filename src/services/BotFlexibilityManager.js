/**
 * Bot Flexibility Manager
 * Orchestrates flexible bot operation with multiple strategies, dynamic configuration,
 * and adaptive learning
 */

import { botConfigurationManager } from './BotConfigurationManager';
import { strategyEngine } from './StrategyEngine';

export class BotFlexibilityManager {
  constructor(autoTradingBot) {
    this.bot = autoTradingBot;
    this.configManager = botConfigurationManager;
    this.strategyEngine = strategyEngine;
    this.listeners = new Set();
    
    // Multi-strategy execution state
    this.strategyExecutors = new Map();
    this.performanceTrackers = new Map();
    this.adaptiveParameters = new Map();
    
    // Market state cache
    this.marketStates = new Map();
    this.strategySignals = new Map();
    
    // Learning state
    this.performanceHistory = [];
    this.parameterAdjustmentLog = [];
    
    this.initialize();
  }

  /**
   * Initialize manager
   */
  initialize() {
    // Setup configuration listener
    this.configManager.addListener((event) => {
      this.onConfigurationChanged(event);
    });

    // Setup strategy listener
    this.strategyEngine.addListener((event) => {
      this.onStrategyChanged(event);
    });

    console.log('✅ Bot Flexibility Manager initialized');
  }

  /**
   * Load and activate a preset configuration
   */
  loadPreset(presetName) {
    const config = this.configManager.loadPreset(presetName);
    this.configManager.setActive(config.name);
    
    // Update bot strategies based on configuration
    this.strategyEngine.setActiveStrategies(config.tradingStrategies);
    
    // Update bot parameters
    this.applyConfiguration(config);
    
    this.notifyListeners('preset_loaded', {
      preset: presetName,
      config: config.name
    });
    
    console.log(`🎯 Loaded preset: ${presetName}`);
    return config;
  }

  /**
   * Create custom configuration
   */
  createCustomConfiguration(name, baseConfig = null) {
    const config = this.configManager.createConfiguration(name, baseConfig);
    this.notifyListeners('custom_configuration_created', config);
    return config;
  }

  /**
   * Apply configuration to bot
   */
  applyConfiguration(config) {
    if (!config) {
      console.warn('No configuration provided');
      return;
    }

    try {
      // Apply trading parameters
      if (config.trading) {
        this.bot.CONFIDENCE_THRESHOLD = config.trading.confidenceThreshold;
        if (config.trading.minTradeAmount) {
          this.bot.minTradeAmount = config.trading.minTradeAmount;
        }
      }

      // Apply risk management
      if (config.riskManagement) {
        this.bot.tradeAllocation = config.riskManagement.riskPerTrade * 100;
        if (this.bot.riskManager) {
          this.bot.riskManager.updateSettings({
            maxAccountDrawdown: config.riskManagement.maxAccountDrawdown,
            maxPositionSize: config.riskManagement.maxPositionSize,
            baseStopLossPercent: config.riskManagement.stopLossPercent,
            defaultRiskPerTrade: config.riskManagement.riskPerTrade
          });
        }
      }

      // Apply execution settings
      if (config.execution) {
        this.bot.executionBuffer = config.execution.orderTimeout;
      }

      this.notifyListeners('configuration_applied', { config: config.name });
      console.log(`⚙️ Configuration applied: ${config.name}`);
    } catch (error) {
      console.error('Error applying configuration:', error);
      this.notifyListeners('configuration_error', { error: error.message });
    }
  }

  /**
   * Update configuration in real-time
   */
  updateConfigurationParameter(configName, path, value) {
    const config = this.configManager.getConfiguration(configName);
    if (!config) {
      throw new Error(`Configuration "${configName}" not found`);
    }

    // Navigate to nested path and update
    const keys = path.split('.');
    let obj = config;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!obj[keys[i]]) obj[keys[i]] = {};
      obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;

    // Apply immediately if this is the active configuration
    if (this.configManager.getActive() === config) {
      this.applyConfiguration(config);
    }

    this.configManager.saveToStorage();
    this.notifyListeners('parameter_updated', { configName, path, value });
    console.log(`📝 Updated ${path}: ${value}`);
  }

  /**
   * Switch between configurations without restarting
   */
  switchConfiguration(configName) {
    const config = this.configManager.setActive(configName);
    this.applyConfiguration(config);
    this.notifyListeners('configuration_switched', { configName });
    console.log(`🔄 Switched to configuration: ${configName}`);
    return config;
  }

  /**
   * Update strategy weights in real-time
   */
  updateStrategyWeight(strategyName, weight) {
    this.strategyEngine.setStrategyWeight(strategyName, weight);
    this.notifyListeners('strategy_weight_updated', { strategy: strategyName, weight });
  }

  /**
   * Toggle strategy without restarting bot
   */
  toggleStrategy(strategyName, enabled) {
    this.strategyEngine.toggleStrategy(strategyName, enabled);
    this.notifyListeners('strategy_toggled', { strategy: strategyName, enabled });
    console.log(`${enabled ? '✅' : '❌'} Strategy ${strategyName} ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Generate combined signal using multiple strategies
   */
  generateSignal(symbol, marketData) {
    const signal = this.strategyEngine.generateCombinedSignal(symbol, marketData);
    
    // Cache the signal for tracking
    this.strategySignals.set(symbol, signal);
    
    // Apply confidence threshold from active config
    const config = this.configManager.getActive();
    const confidenceThreshold = config?.trading.confidenceThreshold || 0.70;
    
    return {
      ...signal,
      meetsThreshold: signal.confidence >= confidenceThreshold,
      threshold: confidenceThreshold
    };
  }

  /**
   * Execute trade with flexibility checks
   */
  async executeTradeWithFlexibility(direction, symbol, config = null) {
    const activeConfig = config || this.configManager.getActive();
    
    if (!activeConfig) {
      console.warn('No active configuration');
      return { error: 'No active configuration' };
    }

    try {
      // Check execution mode
      if (activeConfig.execution.executionMode === 'manual') {
        return { skipped: true, reason: 'Manual mode - waiting for user confirmation' };
      }

      // Check concurrent trades limit
      const activeTrades = this.bot.activeTrades?.size || 0;
      if (activeTrades >= activeConfig.trading.maxConcurrentTrades) {
        return { skipped: true, reason: `Max concurrent trades (${activeConfig.trading.maxConcurrentTrades}) reached` };
      }

      // Check daily loss limit
      const dailyLoss = this.calculateDailyLoss();
      if (Math.abs(dailyLoss) >= activeConfig.riskManagement.maxDailyLosses * 100) {
        return { skipped: true, reason: 'Daily loss limit reached' };
      }

      // Execute trade with bot
      const tradeSize = activeConfig.riskManagement.riskPerTrade * 100;
      const result = await this.bot.executeTrade(direction, symbol, tradeSize, 300);

      // Record performance
      this.recordTradeExecution(symbol, direction, result, activeConfig);

      return result;
    } catch (error) {
      console.error('Error executing trade with flexibility:', error);
      return { error: error.message };
    }
  }

  /**
   * Record trade execution for learning
   */
  recordTradeExecution(symbol, direction, result, config) {
    const execution = {
      timestamp: Date.now(),
      symbol,
      direction,
      result: result.status === 'success' ? 'win' : 'loss',
      profit: result.profit || 0,
      config: config.name,
      strategies: this.strategySignals.get(symbol)?.strategies || []
    };

    this.performanceHistory.push(execution);

    // Keep only last 1000 executions
    if (this.performanceHistory.length > 1000) {
      this.performanceHistory.shift();
    }

    // Update strategy success rates
    if (execution.strategies) {
      execution.strategies.forEach(sig => {
        this.strategyEngine.updateStrategySuccessRate(sig.strategy, result.status === 'success');
      });
    }
  }

  /**
   * Adaptive parameter adjustment based on performance
   */
  adaptParameters() {
    const config = this.configManager.getActive();
    if (!config || !config.learning.autoAdjustParameters) {
      return;
    }

    // Calculate recent performance
    const recentTrades = this.performanceHistory.slice(-config.learning.adjustmentFrequency);
    if (recentTrades.length < 10) return;

    const winRate = recentTrades.filter(t => t.result === 'win').length / recentTrades.length;
    const avgProfit = recentTrades.reduce((sum, t) => sum + t.profit, 0) / recentTrades.length;

    console.log(`📊 Performance: Win Rate ${(winRate * 100).toFixed(1)}%, Avg Profit ${avgProfit.toFixed(2)}`);

    // Adjust parameters if performance is below threshold
    if (winRate < config.learning.performanceThreshold) {
      this.adjustRiskParameters(config, winRate);
    }

    // Increase risk if performance is good
    if (winRate > 0.65 && config.learning.adaptationSpeed > 0.3) {
      this.increaseRiskParameters(config, winRate);
    }
  }

  /**
   * Adjust risk parameters downward
   */
  adjustRiskParameters(config, winRate) {
    const reduction = (1 - winRate) * config.learning.adaptationSpeed;
    const newRiskPerTrade = config.riskManagement.riskPerTrade * (1 - reduction);

    this.configManager.updateConfiguration(config.name, {
      riskManagement: {
        ...config.riskManagement,
        riskPerTrade: Math.max(newRiskPerTrade, 0.005) // Min 0.5%
      }
    });

    this.parameterAdjustmentLog.push({
      timestamp: Date.now(),
      type: 'risk_reduction',
      from: config.riskManagement.riskPerTrade,
      to: newRiskPerTrade,
      reason: `Win rate ${(winRate * 100).toFixed(1)}%`
    });

    console.log(`⚠️ Risk adjusted: ${(config.riskManagement.riskPerTrade * 100).toFixed(1)}% → ${(newRiskPerTrade * 100).toFixed(1)}%`);
  }

  /**
   * Increase risk parameters if performance is good
   */
  increaseRiskParameters(config, winRate) {
    const increase = (winRate - 0.5) * config.learning.adaptationSpeed;
    const newRiskPerTrade = Math.min(
      config.riskManagement.riskPerTrade * (1 + increase),
      config.riskManagement.maxRiskPerTrade
    );

    if (newRiskPerTrade > config.riskManagement.riskPerTrade) {
      this.configManager.updateConfiguration(config.name, {
        riskManagement: {
          ...config.riskManagement,
          riskPerTrade: newRiskPerTrade
        }
      });

      console.log(`📈 Risk increased: ${(config.riskManagement.riskPerTrade * 100).toFixed(1)}% → ${(newRiskPerTrade * 100).toFixed(1)}%`);
    }
  }

  /**
   * Calculate daily loss
   */
  calculateDailyLoss() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return this.performanceHistory
      .filter(t => new Date(t.timestamp) >= today)
      .reduce((sum, t) => sum + (t.profit || 0), 0);
  }

  /**
   * Get current performance metrics
   */
  getPerformanceMetrics() {
    if (this.performanceHistory.length === 0) {
      return {
        totalTrades: 0,
        winRate: 0,
        totalProfit: 0,
        dailyProfit: 0,
        strategies: {}
      };
    }

    const totalTrades = this.performanceHistory.length;
    const wins = this.performanceHistory.filter(t => t.result === 'win').length;
    const losses = this.performanceHistory.filter(t => t.result === 'loss').length;
    const totalProfit = this.performanceHistory.reduce((sum, t) => sum + (t.profit || 0), 0);
    const dailyProfit = this.calculateDailyLoss();

    // Strategy performance breakdown
    const strategyStats = {};
    this.strategyEngine.getAvailableStrategies().forEach(strategy => {
      const trades = this.performanceHistory.filter(t =>
        t.strategies?.some(s => s.strategy === strategy.id)
      );
      if (trades.length > 0) {
        strategyStats[strategy.id] = {
          trades: trades.length,
          winRate: trades.filter(t => t.result === 'win').length / trades.length,
          totalProfit: trades.reduce((sum, t) => sum + (t.profit || 0), 0)
        };
      }
    });

    return {
      totalTrades,
      wins,
      losses,
      winRate: wins / totalTrades,
      profitFactor: losses > 0 ? Math.abs(totalProfit / (losses * 10)) : 0,
      totalProfit,
      dailyProfit,
      strategies: strategyStats
    };
  }

  /**
   * Get configuration summary
   */
  getConfigurationSummary() {
    const config = this.configManager.getActive();
    if (!config) return null;

    return {
      ...this.configManager.getConfigurationSummary(config.name),
      strategies: this.strategyEngine.getActiveStrategies().map(s => ({
        name: s.name,
        weight: this.strategyEngine.getStrategyWeight(s.id),
        successRate: s.successRate
      })),
      performance: this.getPerformanceMetrics()
    };
  }

  /**
   * Export complete configuration and history
   */
  exportState() {
    return {
      activeConfig: this.configManager.getActive(),
      allConfigs: this.configManager.listConfigurations(),
      strategies: this.strategyEngine.getStrategyStats(),
      performanceHistory: this.performanceHistory,
      parameterAdjustments: this.parameterAdjustmentLog,
      timestamp: Date.now()
    };
  }

  /**
   * Handle configuration changes
   */
  onConfigurationChanged(event) {
    if (event.type === 'configuration_updated') {
      const config = this.configManager.getActive();
      if (config && event.data.configName === config.name) {
        this.applyConfiguration(config);
      }
    }
  }

  /**
   * Handle strategy changes
   */
  onStrategyChanged(event) {
    this.notifyListeners('strategy_event', event);
  }

  /**
   * Add listener for flexibility manager events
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
        console.error('Error in flexibility manager listener:', error);
      }
    });
  }
}

// Export singleton helper
export function createFlexibilityManager(autoTradingBot) {
  return new BotFlexibilityManager(autoTradingBot);
}