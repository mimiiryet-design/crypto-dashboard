/**
 * Bot Configuration Manager
 * Handles persistent storage and management of trading bot configurations
 * Supports multiple profiles, presets, and real-time parameter adjustments
 */

export class BotConfigurationManager {
  constructor() {
    this.configurations = new Map();
    this.activeConfiguration = null;
    this.presets = this.initializePresets();
    this.listeners = new Set();
    this.loadFromStorage();
  }

  /**
   * Initialize preset configurations
   */
  initializePresets() {
    return {
      conservative: {
        name: 'Conservative',
        description: 'Low risk, steady profit focus',
        tradingStrategies: ['moving_average_crossover', 'support_resistance'],
        confidenceThreshold: 0.80,
        riskPerTrade: 0.01, // 1% per trade
        maxPositionSize: 0.10, // 10% max per position
        maxAccountDrawdown: 0.08, // 8% max drawdown
        stopLossPercent: 0.03, // 3% stop loss
        takeProfitPercent: 0.06, // 6% take profit
        maxDailyLosses: 0.05, // Stop trading after 5% daily loss
        timeframesEnabled: ['1m', '5m', '15m'],
        pairsLimit: 5,
        maxConcurrentTrades: 2,
        executionMode: 'selective', // only high confidence signals
        learningAdaptation: 0.3 // 30% adaptation speed
      },
      moderate: {
        name: 'Moderate',
        description: 'Balanced risk and reward',
        tradingStrategies: ['moving_average_crossover', 'support_resistance', 'rsi_divergence'],
        confidenceThreshold: 0.70,
        riskPerTrade: 0.02, // 2% per trade
        maxPositionSize: 0.15, // 15% max per position
        maxAccountDrawdown: 0.12, // 12% max drawdown
        stopLossPercent: 0.05, // 5% stop loss
        takeProfitPercent: 0.10, // 10% take profit
        maxDailyLosses: 0.08, // Stop trading after 8% daily loss
        timeframesEnabled: ['1m', '5m', '15m', '30m'],
        pairsLimit: 10,
        maxConcurrentTrades: 3,
        executionMode: 'automatic', // execute all valid signals
        learningAdaptation: 0.5 // 50% adaptation speed
      },
      aggressive: {
        name: 'Aggressive',
        description: 'High risk, maximum profit potential',
        tradingStrategies: ['moving_average_crossover', 'support_resistance', 'rsi_divergence', 'macd_cross'],
        confidenceThreshold: 0.60,
        riskPerTrade: 0.03, // 3% per trade
        maxPositionSize: 0.25, // 25% max per position
        maxAccountDrawdown: 0.20, // 20% max drawdown
        stopLossPercent: 0.08, // 8% stop loss
        takeProfitPercent: 0.15, // 15% take profit
        maxDailyLosses: 0.15, // Stop trading after 15% daily loss
        timeframesEnabled: ['1m', '5m', '15m', '30m', '1h'],
        pairsLimit: 20,
        maxConcurrentTrades: 5,
        executionMode: 'aggressive', // execute all signals
        learningAdaptation: 0.7 // 70% adaptation speed
      }
    };
  }

  /**
   * Create a new configuration
   */
  createConfiguration(name, baseConfig = null) {
    const defaultConfig = {
      name,
      timestamp: Date.now(),
      enabled: false,
      
      // Trading Parameters
      trading: {
        tradingStrategies: ['moving_average_crossover', 'support_resistance'],
        confidenceThreshold: 0.70,
        enabledPairs: [],
        pairsLimit: 10,
        timeframesEnabled: ['1m', '5m', '15m'],
        minTradeAmount: 1,
        maxConcurrentTrades: 3,
        executionMode: 'automatic' // automatic, selective, manual
      },

      // Risk Management
      riskManagement: {
        riskPerTrade: 0.02, // 2% of account
        maxPositionSize: 0.15, // 15% max per position
        maxAccountDrawdown: 0.12, // 12% max drawdown
        stopLossPercent: 0.05, // 5% stop loss
        takeProfitPercent: 0.10, // 10% take profit
        trailingStopPercent: 0.03, // 3% trailing stop
        maxDailyLosses: 0.08, // Stop after 8% daily loss
        recoveryMode: {
          enabled: true,
          threshold: 0.10, // Enter recovery at 10% drawdown
          riskReduction: 0.5 // Reduce risk by 50%
        }
      },

      // Market Conditions
      marketConditions: {
        adaptToVolatility: true,
        adaptToTrend: true,
        volatilityMultiplier: 1.5, // Increase stop loss in high volatility
        trendDetectionPeriod: 20,
        minVolumeTrade: 1000 // Minimum volume required
      },

      // Learning and Adaptation
      learning: {
        adaptationSpeed: 0.5, // 0-1, how fast to adapt to market
        recordResults: true,
        autoAdjustParameters: true,
        performanceThreshold: 0.55, // Win rate threshold to adjust params
        adjustmentFrequency: 100 // Number of trades before adjustment
      },

      // Execution Settings
      execution: {
        slippageAllowance: 0.005, // 0.5% slippage allowance
        orderTimeout: 30000, // 30 seconds
        retryFailedTrades: true,
        maxRetries: 3,
        delayBetweenTrades: 1000 // 1 second between trades
      },

      // Notifications and Logging
      notifications: {
        enableTradeNotifications: true,
        enableSignalNotifications: true,
        enableErrorNotifications: true,
        logAllTrades: true,
        debugLogging: false
      }
    };

    const config = baseConfig ? { ...defaultConfig, ...baseConfig } : defaultConfig;
    this.configurations.set(name, config);
    this.saveToStorage();
    this.notifyListeners('configuration_created', config);
    return config;
  }

  /**
   * Get configuration by name
   */
  getConfiguration(name) {
    return this.configurations.get(name);
  }

  /**
   * Load preset configuration
   */
  loadPreset(presetName) {
    const preset = this.presets[presetName];
    if (!preset) {
      throw new Error(`Preset "${presetName}" not found`);
    }

    const configName = `${presetName}_${Date.now()}`;
    const config = this.createConfiguration(configName, preset);
    this.activeConfiguration = config;
    this.notifyListeners('preset_loaded', { preset: presetName, config });
    return config;
  }

  /**
   * Update configuration parameters in real-time
   */
  updateConfiguration(configName, updates) {
    const config = this.configurations.get(configName);
    if (!config) {
      throw new Error(`Configuration "${configName}" not found`);
    }

    // Deep merge updates
    this.deepMerge(config, updates);
    config.lastModified = Date.now();
    this.saveToStorage();
    this.notifyListeners('configuration_updated', { configName, updates, config });
    return config;
  }

  /**
   * Set active configuration
   */
  setActive(configName) {
    const config = this.configurations.get(configName);
    if (!config) {
      throw new Error(`Configuration "${configName}" not found`);
    }
    this.activeConfiguration = config;
    config.enabled = true;
    this.notifyListeners('configuration_activated', config);
    return config;
  }

  /**
   * Get active configuration
   */
  getActive() {
    return this.activeConfiguration;
  }

  /**
   * List all configurations
   */
  listConfigurations() {
    return Array.from(this.configurations.values());
  }

  /**
   * Delete configuration
   */
  deleteConfiguration(configName) {
    if (this.activeConfiguration?.name === configName) {
      this.activeConfiguration = null;
    }
    this.configurations.delete(configName);
    this.saveToStorage();
    this.notifyListeners('configuration_deleted', { configName });
  }

  /**
   * Clone configuration
   */
  cloneConfiguration(sourceName, newName) {
    const source = this.configurations.get(sourceName);
    if (!source) {
      throw new Error(`Configuration "${sourceName}" not found`);
    }
    const cloned = JSON.parse(JSON.stringify(source));
    cloned.name = newName;
    cloned.timestamp = Date.now();
    this.configurations.set(newName, cloned);
    this.saveToStorage();
    this.notifyListeners('configuration_cloned', { source: sourceName, clone: newName });
    return cloned;
  }

  /**
   * Export configuration to JSON
   */
  exportConfiguration(configName) {
    const config = this.configurations.get(configName);
    if (!config) {
      throw new Error(`Configuration "${configName}" not found`);
    }
    return JSON.stringify(config, null, 2);
  }

  /**
   * Import configuration from JSON
   */
  importConfiguration(jsonString) {
    try {
      const config = JSON.parse(jsonString);
      if (!config.name) {
        throw new Error('Configuration must have a name property');
      }
      this.configurations.set(config.name, config);
      this.saveToStorage();
      this.notifyListeners('configuration_imported', config);
      return config;
    } catch (error) {
      throw new Error(`Failed to import configuration: ${error.message}`);
    }
  }

  /**
   * Get preset configurations
   */
  getPresets() {
    return this.presets;
  }

  /**
   * Add listener for configuration changes
   */
  addListener(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * Notify all listeners of changes
   */
  notifyListeners(type, data) {
    this.listeners.forEach(callback => {
      try {
        callback({ type, data, timestamp: Date.now() });
      } catch (error) {
        console.error('Error in configuration listener:', error);
      }
    });
  }

  /**
   * Save configurations to localStorage
   */
  saveToStorage() {
    try {
      const data = {
        configurations: Array.from(this.configurations.entries()),
        activeConfigName: this.activeConfiguration?.name
      };
      localStorage.setItem('botConfigurations', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save configurations to storage:', error);
    }
  }

  /**
   * Load configurations from localStorage
   */
  loadFromStorage() {
    try {
      const data = localStorage.getItem('botConfigurations');
      if (data) {
        const parsed = JSON.parse(data);
        this.configurations = new Map(parsed.configurations);
        const activeConfigName = parsed.activeConfigName;
        if (activeConfigName) {
          this.activeConfiguration = this.configurations.get(activeConfigName);
        }
      }
    } catch (error) {
      console.error('Failed to load configurations from storage:', error);
    }
  }

  /**
   * Deep merge objects
   */
  deepMerge(target, source) {
    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        if (!target[key] || typeof target[key] !== 'object') {
          target[key] = {};
        }
        this.deepMerge(target[key], source[key]);
      } else {
        target[key] = source[key];
      }
    }
  }

  /**
   * Get configuration summary for display
   */
  getConfigurationSummary(configName) {
    const config = this.configurations.get(configName);
    if (!config) return null;

    return {
      name: config.name,
      enabled: config.enabled,
      riskProfile: this.getRiskProfile(config),
      strategies: config.trading.tradingStrategies.length,
      pairs: config.trading.enabledPairs.length,
      maxConcurrentTrades: config.trading.maxConcurrentTrades,
      confidenceThreshold: `${(config.trading.confidenceThreshold * 100).toFixed(0)}%`,
      riskPerTrade: `${(config.riskManagement.riskPerTrade * 100).toFixed(1)}%`,
      maxDrawdown: `${(config.riskManagement.maxAccountDrawdown * 100).toFixed(1)}%`
    };
  }

  /**
   * Determine risk profile based on configuration
   */
  getRiskProfile(config) {
    const riskPerTrade = config.riskManagement.riskPerTrade;
    if (riskPerTrade <= 0.01) return 'Very Conservative';
    if (riskPerTrade <= 0.015) return 'Conservative';
    if (riskPerTrade <= 0.025) return 'Moderate';
    if (riskPerTrade <= 0.035) return 'Aggressive';
    return 'Very Aggressive';
  }
}

// Export singleton instance
export const botConfigurationManager = new BotConfigurationManager();