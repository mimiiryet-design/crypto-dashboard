/**
 * Adaptive Session Integration
 * 
 * Seamlessly integrates AdaptiveTimeoutManager and SessionPerformanceMonitor
 * into the Puppeteer bot for smooth, self-learning sessions
 * 
 * Usage:
 *   const integration = new AdaptiveSessionIntegration(botClient);
 *   integration.startMonitoredSession('bot-startup');
 *   integration.recordOperation('accountValidation', 1500);
 *   const report = integration.endMonitoredSession();
 */

import AdaptiveTimeoutManager from './AdaptiveTimeoutManager.js';
import SessionPerformanceMonitor from './SessionPerformanceMonitor.js';

export class AdaptiveSessionIntegration {
  constructor(botClient, options = {}) {
    this.botClient = botClient;
    
    // Initialize managers
    this.timeoutManager = new AdaptiveTimeoutManager({
      minTimeout: options.minTimeout || 2000,
      maxTimeout: options.maxTimeout || 60000,
      percentile: options.percentile || 95,
      smoothingFactor: options.smoothingFactor || 0.3
    });

    this.sessionMonitor = new SessionPerformanceMonitor({
      enableDetailedLogging: options.enableDetailedLogging !== false
    });

    // Settings
    this.options = {
      enableAutomaticTimeoutAdjustment: options.enableAutomaticTimeoutAdjustment !== false,
      enableAlertingOnDegradation: options.enableAlertingOnDegradation !== false,
      degradationThresholdMs: options.degradationThresholdMs || 5000,
      reportInterval: options.reportInterval || 60000 // Generate report every 60s
    };

    // Tracking
    this.activeSession = null;
    this.reportIntervalId = null;
    this.operationTimers = new Map();
  }

  /**
   * ====== SESSION MANAGEMENT ======
   */

  /**
   * Start a monitored session with adaptive timeouts
   */
  startMonitoredSession(sessionName = 'default-session') {
    const sessionId = this.sessionMonitor.startSession(sessionName);
    this.activeSession = sessionId;

    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`🎯 [AdaptiveSession] STARTED: ${sessionName}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);

    // Start periodic reporting
    this.startPeriodicReporting();

    return sessionId;
  }

  /**
   * End monitored session and get report
   */
  endMonitoredSession(sessionStatus = 'completed') {
    if (!this.activeSession) {
      console.warn('⚠️ No active session to end');
      return null;
    }

    // Stop reporting
    if (this.reportIntervalId) {
      clearInterval(this.reportIntervalId);
      this.reportIntervalId = null;
    }

    // End session
    const report = this.sessionMonitor.endSession(sessionStatus);
    this.activeSession = null;

    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`✅ [AdaptiveSession] ENDED`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(this.formatSessionReport(report));

    return report;
  }

  /**
   * ====== OPERATION TRACKING ======
   */

  /**
   * Start tracking an operation (returns handle for endOperation)
   */
  startOperation(operationName, metadata = {}) {
    const operationId = `${operationName}-${Date.now()}-${Math.random()}`;
    
    this.operationTimers.set(operationId, {
      name: operationName,
      startTime: Date.now(),
      metadata
    });

    // Record phase if active session
    if (this.activeSession) {
      this.sessionMonitor.recordPhaseEvent(`${operationName}:started`, metadata);
    }

    return operationId;
  }

  /**
   * End operation and record metrics
   */
  endOperation(operationId, success = true, errorInfo = null) {
    const timerData = this.operationTimers.get(operationId);
    if (!timerData) {
      console.warn(`⚠️ Operation not found: ${operationId}`);
      return null;
    }

    const duration = Date.now() - timerData.startTime;
    this.operationTimers.delete(operationId);

    // Record in adaptive timeout manager
    const result = this.timeoutManager.recordOperation(
      timerData.name,
      duration,
      { success, error: errorInfo }
    );

    // Record in session monitor
    if (this.activeSession) {
      this.sessionMonitor.recordPhaseEvent(`${timerData.name}:ended`, {
        duration,
        success,
        error: errorInfo
      });
    }

    // Check for degradation
    if (this.options.enableAlertingOnDegradation && duration > this.options.degradationThresholdMs) {
      console.warn(`⚠️ [AdaptiveSession] DEGRADATION DETECTED: ${timerData.name} took ${duration}ms (threshold: ${this.options.degradationThresholdMs}ms)`);
    }

    return result;
  }

  /**
   * ====== TIMEOUT MANAGEMENT ======
   */

  /**
   * Get timeout for operation (with automatic adjustment)
   */
  getOperationTimeout(operationName, baselineTimeout) {
    if (!this.options.enableAutomaticTimeoutAdjustment) {
      return baselineTimeout;
    }

    return this.timeoutManager.getTimeout(operationName, baselineTimeout);
  }

  /**
   * Override timeout for specific operation
   */
  setOperationTimeout(operationName, newTimeout) {
    const record = this.timeoutManager.metrics.get(operationName);
    if (!record) {
      this.timeoutManager.metrics.set(operationName, {
        samples: [],
        adjusted: newTimeout,
        degraded: false,
        anomalies: 0,
        lastUpdated: Date.now()
      });
    } else {
      record.adjusted = newTimeout;
    }
  }

  /**
   * ====== PHASE MANAGEMENT ======
   */

  /**
   * Start a phase (e.g., 'initialization', 'trading', 'recovery')
   */
  startPhase(phaseName) {
    if (!this.activeSession) return;
    this.sessionMonitor.startPhase(phaseName);
  }

  /**
   * End a phase
   */
  endPhase(phaseName, status = 'completed') {
    if (!this.activeSession) return;
    this.sessionMonitor.endPhase(phaseName, status);
  }

  /**
   * ====== REPORTING & ANALYTICS ======
   */

  /**
   * Get timeout statistics for operation
   */
  getOperationStats(operationName) {
    return this.timeoutManager.getStatistics(operationName);
  }

  /**
   * Get full timeout report
   */
  getTimeoutReport() {
    return this.timeoutManager.getReport();
  }

  /**
   * Get session comparison
   */
  getSessionComparison(count = 5) {
    return this.sessionMonitor.compareWithPreviousSessions(count);
  }

  /**
   * Get failure pattern analysis
   */
  getFailureAnalysis() {
    return this.sessionMonitor.analyzeFailurePatterns();
  }

  /**
   * Get current health status
   */
  getHealthStatus() {
    return this.sessionMonitor.getHealthStatus();
  }

  /**
   * ====== UTILITIES ======
   */

  /**
   * Start periodic reporting
   */
  startPeriodicReporting() {
    this.reportIntervalId = setInterval(() => {
      const health = this.getHealthStatus();
      if (health.status === 'active') {
        console.log(`\n📊 [Periodic Report] Active session: ${health.currentPhase} (${health.elapsed}ms elapsed)`);
      }
    }, this.options.reportInterval);
  }

  /**
   * Format session report for display
   */
  formatSessionReport(report) {
    if (!report) return 'No report available';

    const lines = [
      '\n📋 SESSION REPORT:',
      `   Duration: ${report.totalDuration}ms`,
      `   Phases: ${report.phaseCount} (Success: ${report.successfulPhases}, Failed: ${report.failedPhases})`,
      `   Efficiency: ${(report.efficiency.successRate * 100).toFixed(1)}%`,
      `   Connection Reuse: ${(report.efficiency.connectionReuseRatio * 100).toFixed(1)}%`,
      `   Avg Phase Time: ${report.efficiency.avgPhaseTime.toFixed(0)}ms`
    ];

    if (report.bottlenecks && report.bottlenecks.length > 0) {
      lines.push(`\n   🚧 BOTTLENECKS (${report.bottlenecks.length}):`);
      report.bottlenecks.forEach(b => {
        lines.push(`      • ${b.phase}: ${b.duration}ms`);
      });
    }

    if (report.phasesByDuration) {
      lines.push(`\n   📈 PHASES BY DURATION:`);
      report.phasesByDuration.slice(0, 5).forEach((p, i) => {
        lines.push(`      ${i + 1}. ${p.phase}: ${p.duration}ms [${p.status}]`);
      });
    }

    return lines.join('\n');
  }

  /**
   * Export all metrics to file
   */
  exportMetrics() {
    return {
      timeout: this.timeoutManager.export(),
      sessions: this.sessionMonitor.exportMetrics(),
      timestamp: Date.now()
    };
  }

  /**
   * Get summary report for dashboard
   */
  getSummaryReport() {
    const timeoutStats = this.timeoutManager.getReport();
    const sessionComparison = this.sessionMonitor.compareWithPreviousSessions(10);
    const failureAnalysis = this.sessionMonitor.analyzeFailurePatterns();

    return {
      operations: timeoutStats.operations,
      sessionTrend: sessionComparison,
      failures: failureAnalysis,
      health: this.getHealthStatus(),
      timestamp: Date.now()
    };
  }

  /**
   * Clear all metrics (start fresh)
   */
  resetMetrics() {
    console.log('🔄 [AdaptiveSession] Resetting all metrics...');
    this.timeoutManager.clear();
    this.sessionMonitor.clearHistory();
  }
}

export default AdaptiveSessionIntegration;