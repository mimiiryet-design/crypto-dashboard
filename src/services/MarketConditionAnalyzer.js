/**
 * Market Condition Analyzer
 * Analyzes market conditions for selected symbol and provides:
 * - Trading condition status (Favorable/Unfavorable)
 * - Optimal timeframe profile recommendations
 * - Real-time alerts on condition changes
 */

import { RiskAssessment } from './RiskAssessment';
import { TechnicalIndicators } from './TechnicalIndicators';

const TIMEFRAME_PROFILES = {
  SCALP: {
    name: 'Scalp',
    timeframes: ['1m', '3m', '5m'],
    description: 'High frequency, low latency trades',
    minVolatility: 0.01,
    maxVolatility: 0.5,
    minRiskScore: 0,
    maxRiskScore: 0.4
  },
  FAST_SWING: {
    name: 'FastSwing',
    timeframes: ['5m', '15m', '30m'],
    description: 'Fast swing trades, moderate timeframes',
    minVolatility: 0.3,
    maxVolatility: 0.7,
    minRiskScore: 0.2,
    maxRiskScore: 0.6
  },
  SWING: {
    name: 'Swing',
    timeframes: ['15m', '1h', '4h'],
    description: 'Swing trades, wide timeframes',
    minVolatility: 0.5,
    maxVolatility: 1.0,
    minRiskScore: 0.3,
    maxRiskScore: 0.8
  },
  POSITION: {
    name: 'Position',
    timeframes: ['1h', '4h', '1d'],
    description: 'Position trades, very wide timeframes',
    minVolatility: 0.6,
    maxVolatility: 2.0,
    minRiskScore: 0.4,
    maxRiskScore: 1.0
  }
};

class MarketConditionAnalyzer {
  constructor() {
    this.riskAssessment = new RiskAssessment();
    this.technicalIndicators = new TechnicalIndicators();
    this.conditionCache = new Map(); // symbol -> condition state
    this.updateInterval = null;
    this.listeners = new Map(); // symbol -> callback functions
    this.previousConditions = new Map(); // Track for change detection
  }

  /**
   * Start monitoring market conditions for a symbol
   */
  startMonitoring(symbol, callback, updateIntervalMs = 5000) {
    if (!this.listeners.has(symbol)) {
      this.listeners.set(symbol, []);
    }
    this.listeners.get(symbol).push(callback);

    // Set up periodic monitoring
    if (!this.updateInterval) {
      this.updateInterval = setInterval(() => {
        this.updateAllConditions();
      }, updateIntervalMs);
    }
  }

  /**
   * Stop monitoring a symbol
   */
  stopMonitoring(symbol, callback) {
    if (this.listeners.has(symbol)) {
      const callbacks = this.listeners.get(symbol);
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
      if (callbacks.length === 0) {
        this.listeners.delete(symbol);
      }
    }

    if (this.listeners.size === 0 && this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }

  /**
   * Analyze market conditions for a symbol
   */
  async analyzeConditions(symbol, marketData, technicalData, candles = []) {
    try {
      // Calculate risk score
      const riskAssessment = this.riskAssessment.assessRisk(marketData, technicalData);

      // Calculate volatility
      const volatility = this.calculateVolatility(candles, marketData);

      // Calculate trend strength
      const trendStrength = this.calculateTrendStrength(candles, technicalData);

      // Determine trading condition
      const tradingCondition = this.determineTradingCondition(
        riskAssessment.score,
        volatility,
        trendStrength
      );

      // Suggest optimal profile
      const suggestedProfile = this.suggestProfile(
        riskAssessment.score,
        volatility,
        trendStrength,
        tradingCondition
      );

      const condition = {
        symbol,
        timestamp: Date.now(),
        tradingCondition,
        riskScore: riskAssessment.score,
        riskLevel: riskAssessment.level,
        volatility,
        trendStrength,
        suggestedProfile,
        reason: this.getConditionReason(riskAssessment, volatility, trendStrength),
        metrics: {
          volatility,
          trendStrength,
          rsi: technicalData.rsi,
          macd: technicalData.macd,
          momentum: technicalData.momentum || 0,
          volume: marketData.volume || 0
        }
      };

      // Check if condition changed
      this.checkConditionChange(symbol, condition);

      // Cache the condition
      this.conditionCache.set(symbol, condition);

      return condition;
    } catch (error) {
      console.warn(`[MarketConditionAnalyzer] Error analyzing ${symbol}:`, error.message);
      return {
        symbol,
        timestamp: Date.now(),
        tradingCondition: 'UNKNOWN',
        error: error.message
      };
    }
  }

  /**
   * Calculate volatility from candles and market data
   */
  calculateVolatility(candles, marketData) {
    // Ensure candles is an array
    const candleArray = Array.isArray(candles) ? candles : [];
    
    if (!candleArray || candleArray.length === 0) {
      // Use 24h change as fallback
      return Math.abs(marketData.change24h || 0) / 100;
    }

    // Calculate standard deviation of returns
    const returns = [];
    for (let i = 1; i < Math.min(candleArray.length, 20); i++) {
      const ret = (candleArray[i].close - candleArray[i - 1].close) / candleArray[i - 1].close;
      returns.push(ret);
    }

    if (returns.length === 0) return 0;

    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / returns.length;
    const stdDev = Math.sqrt(variance);

    // Annualize volatility (rough estimate)
    return stdDev * Math.sqrt(252 * 24); // 252 trading days * 24 hours
  }

  /**
   * Calculate trend strength
   */
  calculateTrendStrength(candles, technicalData) {
    // Ensure candles is an array
    const candleArray = Array.isArray(candles) ? candles : [];
    
    if (!candleArray || candleArray.length < 5) {
      return 0.5; // Neutral
    }

    let strength = 0;

    // Check RSI extremes (strong trends)
    if (technicalData.rsi > 70) {
      strength += 0.3; // Strong uptrend
    } else if (technicalData.rsi < 30) {
      strength += 0.3; // Strong downtrend (still strong)
    } else if (technicalData.rsi > 50) {
      strength += 0.2; // Mild uptrend
    } else {
      strength += 0.2; // Mild downtrend
    }

    // Check MACD
    if (technicalData.macd && technicalData.signal) {
      if (Math.abs(technicalData.macd - technicalData.signal) > 0.1) {
        strength += 0.3; // Strong momentum
      } else {
        strength += 0.15; // Weak momentum
      }
    }

    // Check price action consistency (higher closes = uptrend strength)
    const last5Candles = candleArray.slice(-5);
    const upCount = last5Candles.filter((c, i) => i === 0 || c.close > last5Candles[i - 1].close).length;
    const trendConsistency = upCount / 5;
    strength += trendConsistency * 0.4;

    return Math.min(1, strength);
  }

  /**
   * Determine trading condition based on metrics
   */
  determineTradingCondition(riskScore, volatility, trendStrength) {
    // Favorable conditions: Low-Medium risk, good volatility for strategy, strong trend
    if (riskScore < 0.6 && volatility > 0.05 && trendStrength > 0.4) {
      return 'FAVORABLE';
    }

    // Unfavorable: High risk or no trend
    if (riskScore > 0.75 || trendStrength < 0.3) {
      return 'UNFAVORABLE';
    }

    return 'NEUTRAL';
  }

  /**
   * Suggest optimal timeframe profile
   */
  suggestProfile(riskScore, volatility, trendStrength, condition) {
    if (condition === 'UNFAVORABLE') {
      return {
        name: 'AVOID',
        description: 'Market conditions unfavorable for trading'
      };
    }

    // Select based on volatility and risk
    if (volatility < 0.3 && riskScore < 0.4) {
      return TIMEFRAME_PROFILES.SCALP;
    }

    if (volatility < 0.5 && riskScore < 0.6) {
      return TIMEFRAME_PROFILES.FAST_SWING;
    }

    if (volatility < 0.8) {
      return TIMEFRAME_PROFILES.SWING;
    }

    return TIMEFRAME_PROFILES.POSITION;
  }

  /**
   * Get human-readable reason for condition
   */
  getConditionReason(riskAssessment, volatility, trendStrength) {
    const reasons = [];

    if (riskAssessment.score > 0.75) {
      reasons.push(`⚠️ High risk (${(riskAssessment.score * 100).toFixed(0)}%)`);
    }

    if (volatility > 1.0) {
      reasons.push(`📈 Extreme volatility (${(volatility * 100).toFixed(1)}%)`);
    } else if (volatility > 0.5) {
      reasons.push(`📊 High volatility (${(volatility * 100).toFixed(1)}%)`);
    } else if (volatility < 0.1) {
      reasons.push(`➡️ Low volatility (${(volatility * 100).toFixed(1)}%)`);
    }

    if (trendStrength > 0.7) {
      reasons.push('💪 Strong trend detected');
    } else if (trendStrength < 0.3) {
      reasons.push('❌ Weak/no trend');
    }

    return reasons.join(' | ') || 'Conditions stable';
  }

  /**
   * Check if condition changed and notify listeners
   */
  checkConditionChange(symbol, newCondition) {
    const previousCondition = this.previousConditions.get(symbol);

    if (!previousCondition || previousCondition.tradingCondition !== newCondition.tradingCondition) {
      // Condition changed
      const callbacks = this.listeners.get(symbol) || [];
      callbacks.forEach(callback => {
        try {
          callback({
            ...newCondition,
            changed: true,
            previousCondition: previousCondition?.tradingCondition
          });
        } catch (error) {
          console.warn(`[MarketConditionAnalyzer] Callback error for ${symbol}:`, error);
        }
      });
    }

    this.previousConditions.set(symbol, newCondition);
  }

  /**
   * Get all profiles
   */
  getAllProfiles() {
    return Object.values(TIMEFRAME_PROFILES);
  }

  /**
   * Get profile by name
   */
  getProfile(profileName) {
    return TIMEFRAME_PROFILES[profileName] || null;
  }

  /**
   * Update all monitored symbols
   * Note: Called periodically, but conditions are updated via analyzeConditions()
   */
  async updateAllConditions() {
    // Conditions are updated when analyzeConditions() is called with market data
    // This method serves as a periodic trigger point if needed
  }

  /**
   * Get cached condition for symbol
   */
  getCondition(symbol) {
    return this.conditionCache.get(symbol) || null;
  }

  /**
   * Clear all caches
   */
  clearCache() {
    this.conditionCache.clear();
    this.previousConditions.clear();
  }
}

export const marketConditionAnalyzer = new MarketConditionAnalyzer();
