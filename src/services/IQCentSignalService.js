/**
 * IQCent Signal Service
 * 
 * Main entry point for live signal generation and filtering
 * Integrates LiveSignalGenerator + SignalWeightingEngine
 * Provides high-quality signals optimized for IQCent binary options
 */

import { LiveSignalGenerator } from './LiveSignalGenerator';
import { SignalWeightingEngine } from './SignalWeightingEngine';
import { SignalGenerator30Second } from './30SecondSignalGenerator';

export class IQCentSignalService {
  constructor() {
    this.signalGenerator = new LiveSignalGenerator();
    this.weighting = new SignalWeightingEngine();
    this.signalGenerator30s = new SignalGenerator30Second({ debug: false });
    this.signalHistory = [];
    this.maxHistorySize = 100;
    this.executedSignals = new Set();
    this.debug = false;

    // Signal performance tracking
    this.performanceStats = {
      totalGenerated: 0,
      totalFiltered: 0,
      avgConfidence: 0,
      byType: {},
      directionAccuracy: { buy: { wins: 0, total: 0 }, sell: { wins: 0, total: 0 } }
    };
    
    // 30-second specific stats
    this.stats30s = {
      totalGenerated: 0,
      avgConfidence: 0,
      byDirection: { buy: 0, sell: 0 }
    };
  }

  /**
   * Generate and filter signals for a symbol
   * Main entry point - returns best composite signal
   */
  generateSignalsForSymbol(priceData, symbol = 'UNKNOWN', marketContext = {}) {
    try {
      const startTime = performance.now();

      // Generate all raw signals
      const allSignals = this.signalGenerator.generateAllSignals(priceData, symbol);

      if (allSignals.length === 0) {
        return null;
      }

      // Log raw signals for debugging
      if (this.debug) {
        console.log(`[IQCentSignalService] Generated ${allSignals.length} raw signals for ${symbol}`);
      }

      // Process through weighting engine
      const compositeSignal = this.weighting.processSignals(allSignals, marketContext);

      if (!compositeSignal) {
        return null;
      }

      // Apply IQCent-specific filters
      const filteredSignal = this.applyIQCentFilters(compositeSignal, priceData);

      // Add symbol info
      filteredSignal.symbol = symbol;
      filteredSignal.priceData = {
        current: priceData[priceData.length - 1].close,
        high: Math.max(...priceData.map(d => d.high)),
        low: Math.min(...priceData.map(d => d.low))
      };

      // Track in history
      this.recordSignal(filteredSignal);

      // Performance tracking
      this.performanceStats.totalGenerated++;
      this.updateStatistics(filteredSignal);

      if (this.debug) {
        const elapsed = performance.now() - startTime;
        console.log(`[IQCentSignalService] Signal generated in ${elapsed.toFixed(2)}ms:`, {
          symbol,
          direction: filteredSignal.direction,
          confidence: filteredSignal.confidence,
          signalCount: filteredSignal.signalCount
        });
      }

      return filteredSignal;
    } catch (error) {
      console.error('[IQCentSignalService] Error generating signals:', error.message);
      return null;
    }
  }

  /**
   * Apply IQCent-specific filters
   * - Minimum confidence threshold
   * - Signal diversity check
   * - Expiry time optimization
   */
  applyIQCentFilters(signal, priceData) {
    const filtered = { ...signal };

    // Minimum confidence for IQCent (need higher confidence for short expiry)
    const MIN_CONFIDENCE = 0.65;
    if (filtered.confidence < MIN_CONFIDENCE) {
      filtered.filtered = true;
      filtered.filterReason = `Below minimum confidence (${MIN_CONFIDENCE})`;
      return filtered;
    }

    // Recommend optimal expiry based on signal strength
    filtered.recommendedExpiry = this.getOptimalExpiry(filtered);

    // Calculate potential profit zone
    filtered.profitZone = this.calculateProfitZone(priceData, filtered.direction);

    // Add signal quality indicators
    filtered.executionPriority = this.calculateExecutionPriority(filtered);

    return filtered;
  }

  /**
   * Recommend optimal expiry time based on signal strength
   * IQCent typically uses: 1m, 5m, 15m, 1h, etc.
   */
  getOptimalExpiry(signal) {
    if (signal.confidence > 0.85) {
      return '1m'; // Ultra strong - short expiry
    } else if (signal.confidence > 0.78) {
      return '5m'; // Strong - medium expiry
    } else if (signal.confidence > 0.72) {
      return '15m'; // Good - longer expiry for safety
    } else {
      return '30m'; // Weaker signal - give more time
    }
  }

  /**
   * Calculate profit zone (ideal entry/exit range)
   */
  calculateProfitZone(priceData, direction) {
    const closes = priceData.map(d => d.close);
    const currentPrice = closes[closes.length - 1];
    const atr = this.calculateATR(priceData);

    if (direction === 'buy') {
      return {
        direction: 'buy',
        entryMin: currentPrice,
        entryMax: currentPrice + atr * 0.3,
        targetMin: currentPrice + atr * 0.5,
        targetMax: currentPrice + atr * 1.2,
        stopLoss: currentPrice - atr * 0.5
      };
    } else {
      return {
        direction: 'sell',
        entryMin: currentPrice - atr * 0.3,
        entryMax: currentPrice,
        targetMin: currentPrice - atr * 1.2,
        targetMax: currentPrice - atr * 0.5,
        stopLoss: currentPrice + atr * 0.5
      };
    }
  }

  /**
   * Calculate ATR (Average True Range) for stop loss
   */
  calculateATR(priceData, period = 14) {
    if (priceData.length < period) {
      return 0.01 * priceData[0].close; // 1% default
    }

    let trueRanges = [];
    for (let i = 1; i < priceData.length; i++) {
      const high = priceData[i].high;
      const low = priceData[i].low;
      const close = priceData[i - 1].close;

      const tr = Math.max(
        high - low,
        Math.abs(high - close),
        Math.abs(low - close)
      );
      trueRanges.push(tr);
    }

    const atr = trueRanges.slice(-period).reduce((a, b) => a + b) / period;
    return atr;
  }

  /**
   * Calculate execution priority (0-100)
   * Used to prioritize which signals to execute first when multiple available
   */
  calculateExecutionPriority(signal) {
    let priority = 50; // Base priority

    // Confidence boost
    priority += (signal.confidence - 0.65) * 50;

    // Signal count boost
    if (signal.signalCount >= 4) priority += 15;
    else if (signal.signalCount >= 3) priority += 10;
    else if (signal.signalCount >= 2) priority += 5;

    // Strength boost
    if (signal.strength === 'very_strong') priority += 20;
    else if (signal.strength === 'strong') priority += 15;
    else if (signal.strength === 'medium_strong') priority += 10;

    // Pivot point signals get extra priority (most reliable)
    if (signal.signals && signal.signals.some(s => s.type === 'pivot_point')) {
      priority += 8;
    }

    return Math.min(100, Math.round(priority));
  }

  /**
   * Record signal to history for analysis
   */
  recordSignal(signal) {
    this.signalHistory.unshift({
      ...signal,
      receivedAt: Date.now(),
      id: `${signal.symbol}-${Date.now()}`
    });

    // Keep only recent history
    if (this.signalHistory.length > this.maxHistorySize) {
      this.signalHistory = this.signalHistory.slice(0, this.maxHistorySize);
    }
  }

  /**
   * Mark signal as executed and track result
   */
  recordExecution(signalId, result) {
    const signal = this.signalHistory.find(s => s.id === signalId);
    if (signal) {
      signal.executed = true;
      signal.executionTime = Date.now();
      signal.result = result; // 'win' | 'loss' | 'break_even'

      // Update performance stats
      if (result === 'win') {
        this.performanceStats.directionAccuracy[signal.direction].wins++;
      }
      this.performanceStats.directionAccuracy[signal.direction].total++;
    }
  }

  /**
   * Update statistics
   */
  updateStatistics(signal) {
    // Track by type
    for (const s of signal.signals) {
      if (!this.performanceStats.byType[s.type]) {
        this.performanceStats.byType[s.type] = { count: 0, avgConfidence: 0 };
      }
      this.performanceStats.byType[s.type].count++;
    }

    // Update average confidence
    const count = this.performanceStats.totalGenerated;
    const prev = this.performanceStats.avgConfidence * (count - 1);
    this.performanceStats.avgConfidence = (prev + signal.confidence) / count;
  }

  /**
   * Get recent signals for display
   */
  getRecentSignals(limit = 10) {
    return this.signalHistory.slice(0, limit);
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats() {
    return {
      ...this.performanceStats,
      winRateBuy: this.performanceStats.directionAccuracy.buy.total > 0
        ? (this.performanceStats.directionAccuracy.buy.wins / this.performanceStats.directionAccuracy.buy.total * 100).toFixed(1)
        : 'N/A',
      winRateSell: this.performanceStats.directionAccuracy.sell.total > 0
        ? (this.performanceStats.directionAccuracy.sell.wins / this.performanceStats.directionAccuracy.sell.total * 100).toFixed(1)
        : 'N/A'
    };
  }

  /**
   * Generate bulk signals for multiple symbols
   * Optimized for batch processing
   */
  generateBulkSignals(symbolPriceMap, marketContext = {}) {
    const signals = [];

    for (const [symbol, priceData] of Object.entries(symbolPriceMap)) {
      const signal = this.generateSignalsForSymbol(priceData, symbol, marketContext);
      if (signal) {
        signals.push(signal);
      }
    }

    // Rank by quality
    return this.weighting.rankSignalsByQuality(signals);
  }

  /**
   * Clear execution cache to allow same signal again
   */
  clearExecutionCache() {
    this.executedSignals.clear();
  }

  /**
   * Enable/disable debug logging
   */
  setDebug(enabled = true) {
    this.debug = enabled;
    this.signalGenerator.debug = enabled;
    this.weighting.debug = enabled;
  }
}

export default new IQCentSignalService();