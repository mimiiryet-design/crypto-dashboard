/**
 * Adaptive Timeout Manager
 * 
 * Learns from actual response times and dynamically adjusts timeouts
 * Features:
 * - Tracks percentile-based response times (P50, P95, P99)
 * - Adjusts timeouts based on historical data
 * - Implements exponential smoothing for trending
 * - Detects anomalies and degraded performance
 * - Persistent storage of performance metrics
 */

export class AdaptiveTimeoutManager {
  constructor(options = {}) {
    this.options = {
      minTimeout: options.minTimeout || 2000,        // Minimum timeout floor
      maxTimeout: options.maxTimeout || 60000,       // Maximum timeout ceiling
      percentile: options.percentile || 95,          // Use P95 for safety margin
      smoothingFactor: options.smoothingFactor || 0.3, // Exponential smoothing
      sampleWindowSize: options.sampleWindowSize || 100, // Keep last N samples
      degradationThreshold: options.degradationThreshold || 0.2, // +20% = degraded
      enablePersistence: options.enablePersistence !== false,
      storageKey: options.storageKey || 'adaptiveTimeouts'
    };

    // Performance metrics by operation
    this.metrics = new Map(); // operationName -> { samples: [], adjusted: timeoutMs }

    // Load persisted metrics
    if (this.options.enablePersistence) {
      this.loadMetrics();
    }
  }

  /**
   * Record a completed operation with its actual duration
   */
  recordOperation(operationName, durationMs, metadata = {}) {
    if (!this.metrics.has(operationName)) {
      this.metrics.set(operationName, {
        samples: [],
        adjusted: null,
        degraded: false,
        anomalies: 0,
        lastUpdated: Date.now()
      });
    }

    const record = this.metrics.get(operationName);
    
    // Add sample and maintain window size
    record.samples.push({
      duration: durationMs,
      timestamp: Date.now(),
      metadata
    });

    if (record.samples.length > this.options.sampleWindowSize) {
      record.samples.shift();
    }

    // Recalculate timeout based on new data
    this.updateAdaptiveTimeout(operationName);
    record.lastUpdated = Date.now();

    // Persist metrics
    if (this.options.enablePersistence) {
      this.saveMetrics();
    }

    return {
      operation: operationName,
      recordedDuration: durationMs,
      adjustedTimeout: record.adjusted,
      isDegraded: record.degraded,
      sampleCount: record.samples.length
    };
  }

  /**
   * Get recommended timeout for operation
   * Falls back to baselineTimeout if no history
   */
  getTimeout(operationName, baselineTimeout) {
    const record = this.metrics.get(operationName);
    
    if (!record || record.samples.length === 0) {
      return baselineTimeout;
    }

    // Return adaptive timeout with safety margin
    return record.adjusted || baselineTimeout;
  }

  /**
   * Recalculate timeout based on percentile analysis
   */
  updateAdaptiveTimeout(operationName) {
    const record = this.metrics.get(operationName);
    if (!record || record.samples.length < 3) return; // Need minimum samples

    const durations = record.samples.map(s => s.duration).sort((a, b) => a - b);
    
    // Calculate percentile
    const percentileIndex = Math.ceil((this.options.percentile / 100) * durations.length) - 1;
    const percentileValue = durations[Math.max(0, percentileIndex)];
    
    // Add safety margin (20%)
    const timeoutWithMargin = Math.ceil(percentileValue * 1.2);
    
    // Clamp to configured ranges
    const newTimeout = Math.max(
      this.options.minTimeout,
      Math.min(this.options.maxTimeout, timeoutWithMargin)
    );

    // Apply exponential smoothing to avoid sudden jumps
    if (record.adjusted === null) {
      record.adjusted = newTimeout;
    } else {
      record.adjusted = Math.round(
        this.options.smoothingFactor * newTimeout + 
        (1 - this.options.smoothingFactor) * record.adjusted
      );
    }

    // Detect performance degradation
    const median = durations[Math.floor(durations.length / 2)];
    const baseline = record.adjusted / 1.2; // Reverse the safety margin
    const degradation = (baseline - median) / baseline;
    record.degraded = degradation > this.options.degradationThreshold;

    return record.adjusted;
  }

  /**
   * Detect anomalies (outliers)
   */
  detectAnomalies(operationName) {
    const record = this.metrics.get(operationName);
    if (!record || record.samples.length < 5) return [];

    const durations = record.samples.map(s => s.duration);
    const mean = durations.reduce((a, b) => a + b, 0) / durations.length;
    const variance = durations.reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) / durations.length;
    const stdDev = Math.sqrt(variance);

    // Identify outliers (> 2 std deviations)
    return record.samples
      .map((sample, idx) => ({
        ...sample,
        index: idx,
        zScore: Math.abs((sample.duration - mean) / stdDev)
      }))
      .filter(s => s.zScore > 2);
  }

  /**
   * Get performance statistics for operation
   */
  getStatistics(operationName) {
    const record = this.metrics.get(operationName);
    if (!record || record.samples.length === 0) {
      return null;
    }

    const durations = record.samples.map(s => s.duration).sort((a, b) => a - b);
    const count = durations.length;
    const min = durations[0];
    const max = durations[count - 1];
    const sum = durations.reduce((a, b) => a + b, 0);
    const avg = sum / count;
    const median = durations[Math.floor(count / 2)];
    const p95 = durations[Math.ceil(0.95 * count) - 1];
    const p99 = durations[Math.ceil(0.99 * count) - 1];

    return {
      operation: operationName,
      sampleCount: count,
      min,
      max,
      avg: Math.round(avg),
      median,
      p95,
      p99,
      adjustedTimeout: record.adjusted,
      isDegraded: record.degraded,
      anomalyCount: record.anomalies
    };
  }

  /**
   * Get performance report for all operations
   */
  getReport() {
    const report = {
      timestamp: Date.now(),
      operations: {}
    };

    for (const [opName, record] of this.metrics.entries()) {
      if (record.samples.length > 0) {
        report.operations[opName] = this.getStatistics(opName);
      }
    }

    return report;
  }

  /**
   * Reset metrics for operation (fresh start)
   */
  resetOperation(operationName) {
    const record = this.metrics.get(operationName);
    if (record) {
      record.samples = [];
      record.adjusted = null;
      record.degraded = false;
      record.anomalies = 0;
    }
    if (this.options.enablePersistence) {
      this.saveMetrics();
    }
  }

  /**
   * Save metrics to localStorage
   */
  saveMetrics() {
    if (typeof window === 'undefined') return;

    try {
      const data = {};
      for (const [key, value] of this.metrics.entries()) {
        data[key] = {
          adjusted: value.adjusted,
          sampleCount: value.samples.length,
          lastUpdated: value.lastUpdated,
          isDegraded: value.degraded,
          // Keep last 10 samples for recovery
          recentSamples: value.samples.slice(-10)
        };
      }
      localStorage.setItem(this.options.storageKey, JSON.stringify(data));
    } catch (err) {
      console.warn('Failed to save timeout metrics:', err);
    }
  }

  /**
   * Load metrics from localStorage
   */
  loadMetrics() {
    if (typeof window === 'undefined') return;

    try {
      const data = localStorage.getItem(this.options.storageKey);
      if (!data) return;

      const parsed = JSON.parse(data);
      for (const [key, value] of Object.entries(parsed)) {
        this.metrics.set(key, {
          samples: value.recentSamples || [],
          adjusted: value.adjusted,
          degraded: value.isDegraded,
          anomalies: 0,
          lastUpdated: value.lastUpdated
        });
      }
      console.log(`✅ [AdaptiveTimeoutManager] Loaded ${Object.keys(parsed).length} operation baselines`);
    } catch (err) {
      console.warn('Failed to load timeout metrics:', err);
    }
  }

  /**
   * Export for debugging/analysis
   */
  export() {
    const data = {};
    for (const [key, value] of this.metrics.entries()) {
      data[key] = {
        adjusted: value.adjusted,
        sampleCount: value.samples.length,
        samples: value.samples
      };
    }
    return data;
  }

  /**
   * Clear all metrics
   */
  clear() {
    this.metrics.clear();
    if (this.options.enablePersistence && typeof window !== 'undefined') {
      localStorage.removeItem(this.options.storageKey);
    }
  }
}

export default AdaptiveTimeoutManager;