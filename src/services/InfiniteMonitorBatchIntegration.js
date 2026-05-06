/**
 * ⚡ INFINITE MONITOR BATCH INTEGRATION ⚡
 * 
 * Bridges BatchSymbolAnalyzer with Infinite Monitor components
 * Enables high-speed multi-symbol monitoring with minimal API overhead
 * 
 * Integrates:
 * - BatchSymbolAnalyzer: Fast multi-symbol analysis
 * - InfiniteMonitorSignalLogger: Signal logging and performance tracking
 * - InfiniteMonitorRealTimeAlerts: Real-time notifications
 * - InfiniteMonitorBacktestingEngine: Strategy validation
 */

import { getBatchSymbolAnalyzer } from './BatchSymbolAnalyzer.js';
import { getSignalLogger } from './InfiniteMonitorSignalLogger.js';
import { getRealTimeAlerts } from './InfiniteMonitorRealTimeAlerts.js';
import { getBacktestingEngine } from './InfiniteMonitorBacktestingEngine.js';

export class InfiniteMonitorBatchIntegration {
  constructor(config = {}) {
    this.batchAnalyzer = getBatchSymbolAnalyzer(config.batchAnalyzerConfig);
    this.signalLogger = getSignalLogger();
    this.realTimeAlerts = getRealTimeAlerts();
    this.backtestEngine = getBacktestingEngine();

    this.config = {
      enableLogging: config.enableLogging !== false,
      enableAlerts: config.enableAlerts !== false,
      enableBacktesting: config.enableBacktesting !== false,
      batchInterval: config.batchInterval || 5000,
      minConfidenceForAlert: config.minConfidenceForAlert || 0.65,
      maxSymbolsPerBatch: config.maxSymbolsPerBatch || 50,
      autoStart: config.autoStart !== false,
      ...config
    };

    this.monitoredSymbols = new Set();
    this.monitoringActive = false;
    this.monitoringInterval = null;
    this.signalCache = new Map();
    this.lastSignalCache = new Map();
    this.maxCacheSize = 500;
    this.failureCount = 0;
    this.maxRetries = 2;
    this.stats = {
      batchesProcessed: 0,
      signalsGenerated: 0,
      alertsSent: 0,
      averageProcessingTime: 0,
      processingTimes: []
    };

    if (this.config.autoStart) {
      this.start();
    }

    console.log('✅ [InfiniteMonitorBatchIntegration] Initialized');
  }

  /**
   * Add symbols to monitor
   */
  addSymbols(symbols) {
    const newSymbols = Array.isArray(symbols) ? symbols : [symbols];
    let addedCount = 0;

    for (const symbol of newSymbols) {
      if (!this.monitoredSymbols.has(symbol)) {
        this.monitoredSymbols.add(symbol);
        addedCount++;
      }
    }

    if (addedCount > 0) {
      console.log(`📍 [Integration] Added ${addedCount} symbols. Total: ${this.monitoredSymbols.size}`);
    }

    return addedCount;
  }

  /**
   * Remove symbols from monitoring
   */
  removeSymbols(symbols) {
    const toRemove = Array.isArray(symbols) ? symbols : [symbols];
    let removedCount = 0;

    for (const symbol of toRemove) {
      if (this.monitoredSymbols.has(symbol)) {
        this.monitoredSymbols.delete(symbol);
        this.signalCache.delete(symbol);
        this.lastSignalCache.delete(symbol);
        removedCount++;
      }
    }

    if (removedCount > 0) {
      console.log(`🗑️ [Integration] Removed ${removedCount} symbols. Remaining: ${this.monitoredSymbols.size}`);
      if (this.monitoredSymbols.size === 0) {
        this.failureCount = 0;
      }
    }

    return removedCount;
  }

  /**
   * Start continuous monitoring
   */
  start() {
    if (this.monitoringActive) {
      console.warn('⚠️ Monitoring already active');
      return;
    }

    this.monitoringActive = true;
    console.log(`▶️ [Integration] Starting monitoring (interval: ${this.config.batchInterval}ms)`);

    this.monitoringInterval = setInterval(async () => {
      await this.processMonitoredSymbols();
    }, this.config.batchInterval);

    if (this.monitoredSymbols.size > 0) {
      this.processMonitoredSymbols();
    }
  }

  /**
   * Stop monitoring
   */
  stop() {
    if (!this.monitoringActive) {
      console.warn('⚠️ Monitoring not active');
      return;
    }

    this.monitoringActive = false;
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    console.log('⏹️ [Integration] Monitoring stopped');
  }

  /**
   * Process all monitored symbols in batch with retry logic
   */
  async processMonitoredSymbols(retryCount = 0) {
    if (this.monitoredSymbols.size === 0) {
      return;
    }

    const startTime = Date.now();
    const symbols = Array.from(this.monitoredSymbols);

    try {
      const { results, metrics } = await this.batchAnalyzer.analyzeBatch(symbols, {
        dataTypes: ['binance', 'klines'],
        includeIndicators: true,
        includeSignals: true,
        useCache: true,
        forceRefresh: false
      });

      await this.processBatchResults(results);
      this.failureCount = 0;

      const processingTime = Date.now() - startTime;
      this.recordStats(processingTime, metrics);
    } catch (error) {
      console.error('❌ [Integration] Batch processing failed:', error);
      
      if (retryCount < this.maxRetries) {
        this.failureCount++;
        console.warn(`⚠️ [Integration] Retrying batch analysis (${retryCount + 1}/${this.maxRetries})...`);
        await new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1)));
        await this.processMonitoredSymbols(retryCount + 1);
      } else {
        console.error(`❌ [Integration] Batch analysis failed after ${this.maxRetries} retries`);
      }
    }
  }

  /**
   * Process results from batch analysis with deduplication and safety checks
   */
  async processBatchResults(results) {
    const signals = [];

    for (const [symbol, analysis] of Object.entries(results)) {
      if (analysis.error) {
        console.warn(`⚠️ [Integration] Error analyzing ${symbol}: ${analysis.error}`);
        continue;
      }

      if (analysis.signals && typeof analysis.signals === 'object') {
        const signals_arr = analysis.signals.signals;
        if (!Array.isArray(signals_arr)) {
          console.warn(`⚠️ [Integration] Invalid signals structure for ${symbol}`);
          continue;
        }

        const signal = {
          symbol: analysis.symbol || symbol,
          timestamp: analysis.timestamp || Date.now(),
          direction: analysis.signals.direction || 'NEUTRAL',
          confidence: analysis.signals.confidence ?? 0,
          strength: analysis.signals.strength ?? 0,
          signalCount: analysis.signals.signalCount ?? 0,
          price: analysis.signals.price ?? 0,
          sources: signals_arr.map(s => s?.type || 'unknown').filter(Boolean),
          rawSignal: analysis.signals
        };

        const lastSignal = this.lastSignalCache.get(symbol);
        if (lastSignal && lastSignal.timestamp === signal.timestamp && lastSignal.direction === signal.direction) {
          console.log(`⚠️ [Integration] Duplicate signal detected for ${symbol}, skipping`);
          continue;
        }

        signals.push(signal);
        this.signalCache.set(symbol, signal);
        this.lastSignalCache.set(symbol, { timestamp: signal.timestamp, direction: signal.direction });
        this.maintainCacheSize();

        if (this.config.enableLogging) {
          const logId = this.signalLogger.logSignal(signal);
          if (logId) signal.logId = logId;
        }

        if (this.config.enableAlerts && signal.confidence >= this.config.minConfidenceForAlert) {
          const alertId = this.realTimeAlerts.sendSignalAlert(signal);
          if (alertId) {
            this.stats.alertsSent++;
            signal.alertId = alertId;
          }
        }
      }
    }

    this.stats.signalsGenerated += signals.length;

    if (signals.length > 0) {
      console.log(`📊 [Integration] Generated ${signals.length} signals from batch analysis`);
    }

    return signals;
  }

  /**
   * Maintain bounded cache size
   */
  maintainCacheSize() {
    if (this.signalCache.size > this.maxCacheSize) {
      const entriesToDelete = this.signalCache.size - this.maxCacheSize + 50;
      let deleted = 0;
      for (const [key] of this.signalCache.entries()) {
        if (deleted >= entriesToDelete) break;
        this.signalCache.delete(key);
        this.lastSignalCache.delete(key);
        deleted++;
      }
      console.log(`🧹 [Integration] Cleared ${deleted} cached signals, cache size: ${this.signalCache.size}`);
    }
  }

  /**
   * Record performance statistics
   */
  recordStats(processingTime, batchMetrics) {
    this.stats.batchesProcessed++;
    this.stats.processingTimes.push(processingTime);

    const lastTen = this.stats.processingTimes.slice(-10);
    this.stats.averageProcessingTime = 
      lastTen.reduce((a, b) => a + b, 0) / lastTen.length;

    if (this.stats.batchesProcessed % 10 === 0) {
      console.log(`📈 [Integration] Stats:`, {
        batches: this.stats.batchesProcessed,
        signals: this.stats.signalsGenerated,
        alerts: this.stats.alertsSent,
        avgProcessingTime: `${this.stats.averageProcessingTime.toFixed(2)}ms`,
        cacheEfficiency: batchMetrics.cacheEfficiency,
        apiCallsSaved: batchMetrics.apiCallsSaved
      });
    }
  }

  /**
   * Get current signals for symbol
   */
  getSignalForSymbol(symbol) {
    return this.signalCache.get(symbol) || null;
  }

  /**
   * Get all current signals
   */
  getAllSignals() {
    return Array.from(this.signalCache.values());
  }

  /**
   * Get integration statistics
   */
  getStats() {
    return {
      ...this.stats,
      monitoredSymbols: this.monitoredSymbols.size,
      isMonitoring: this.monitoringActive,
      cachedSignals: this.signalCache.size,
      batchMetrics: this.batchAnalyzer.getPerformanceMetrics()
    };
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.stats = {
      batchesProcessed: 0,
      signalsGenerated: 0,
      alertsSent: 0,
      averageProcessingTime: 0,
      processingTimes: []
    };
  }

  /**
   * Get high-confidence signals (for trading)
   */
  getHighConfidenceSignals(threshold = 0.7) {
    return this.getAllSignals().filter(s => s.confidence >= threshold);
  }

  /**
   * Get signals by direction
   */
  getSignalsByDirection(direction) {
    return this.getAllSignals().filter(s => s.direction === direction);
  }

  /**
   * Manually trigger batch analysis
   */
  async triggerBatchAnalysis(symbols = null) {
    const toAnalyze = symbols || Array.from(this.monitoredSymbols);
    return this.batchAnalyzer.analyzeBatch(toAnalyze, {
      dataTypes: ['binance', 'klines'],
      includeIndicators: true,
      includeSignals: true
    });
  }

  /**
   * Get analyzer instance for direct access
   */
  getAnalyzer() {
    return this.batchAnalyzer;
  }

  /**
   * Get logger instance for direct access
   */
  getLogger() {
    return this.signalLogger;
  }

  /**
   * Get alerts instance for direct access
   */
  getAlerts() {
    return this.realTimeAlerts;
  }

  /**
   * Cleanup and shutdown
   */
  shutdown() {
    this.stop();
    this.batchAnalyzer.clearCache();
    this.signalCache.clear();
    this.lastSignalCache.clear();
    this.monitoredSymbols.clear();
    console.log('🛑 [Integration] Shutdown complete');
  }
}

let integrationInstance = null;

export function getInfiniteMonitorBatchIntegration(config = {}) {
  if (!integrationInstance) {
    integrationInstance = new InfiniteMonitorBatchIntegration(config);
  }
  return integrationInstance;
}
