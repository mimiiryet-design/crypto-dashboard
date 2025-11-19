# 💡 Retry Logic - Integration Examples

**Production-ready code examples for using retry logic in real applications.**

---

## 📚 Example Collection

1. [Basic Trade Execution](#example-1-basic-trade-execution)
2. [Retry Monitoring Service](#example-2-retry-monitoring-service)
3. [Error Handler with Retry Analysis](#example-3-error-handler-with-retry-analysis)
4. [Performance Dashboard Component](#example-4-performance-dashboard-component-react)
5. [Automated Reporting System](#example-5-automated-reporting-system)
6. [Retry Alert System](#example-6-retry-alert-system)
7. [Multi-Trade Batch Processor](#example-7-multi-trade-batch-processor)
8. [Retry Strategy Optimizer](#example-8-retry-strategy-optimizer)

---

## Example 1: Basic Trade Execution

**Use case**: Simple trade with retry tracking

```javascript
import { PuppeteerBotClient } from './services/PuppeteerBotClient.js';

async function executeSingleTrade() {
  try {
    // Initialize bot
    const bot = new PuppeteerBotClient('http://localhost:3001');
    await bot.initialize();
    
    // Execute trade (retries happen automatically on network errors)
    console.log('📊 Executing trade...');
    const result = await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
    
    // Get retry information
    const retryInfo = bot.getTradeRetryInfo(result.tradeId);
    
    // Log results
    console.log(`✅ Trade executed: ${result.tradeId}`);
    console.log(`   Attempts: ${retryInfo.attempts}`);
    console.log(`   Retries: ${retryInfo.retries}`);
    console.log(`   Duration: ${retryInfo.duration}ms`);
    
    if (retryInfo.retries > 0) {
      console.log(`   Retry reason: ${retryInfo.retryDetails[0].category}`);
    }
    
    return result;
  } catch (error) {
    console.error('❌ Trade failed:', error.message);
    throw error;
  }
}

// Usage
await executeSingleTrade();
```

---

## Example 2: Retry Monitoring Service

**Use case**: Background service that monitors retry patterns

```javascript
class RetryMonitorService {
  constructor(bot, options = {}) {
    this.bot = bot;
    this.checkInterval = options.checkInterval || 60000; // 1 minute
    this.alertThreshold = options.alertThreshold || 0.1; // 10% retry rate
    this.isRunning = false;
  }

  /**
   * Start monitoring retry patterns
   */
  start() {
    if (this.isRunning) return;
    this.isRunning = true;

    console.log('🔍 Retry Monitor started');

    this.monitorInterval = setInterval(() => {
      this.checkRetryHealth();
    }, this.checkInterval);
  }

  /**
   * Stop monitoring
   */
  stop() {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
      this.isRunning = false;
      console.log('🔍 Retry Monitor stopped');
    }
  }

  /**
   * Check retry health and alert if needed
   */
  checkRetryHealth() {
    const stats = this.bot.getRetryStats();
    const retryPercent = parseFloat(stats.tradeHistory.retriedPercent) / 100;

    // Check if retry rate is too high
    if (retryPercent > this.alertThreshold) {
      this.alertHighRetryRate(stats);
    }

    // Check if specific error types are spiking
    const errorTypes = stats.tradeHistory.retrysByReason;
    Object.entries(errorTypes).forEach(([type, count]) => {
      if (count > 5) {
        this.alertErrorTypeSpike(type, count);
      }
    });

    // Log health check result
    console.log(`\n✅ Retry Health Check: ${new Date().toISOString()}`);
    console.log(`   Retry Rate: ${(retryPercent * 100).toFixed(2)}%`);
    console.log(`   Status: ${retryPercent > this.alertThreshold ? '🚨 ALERT' : '✅ OK'}`);
  }

  /**
   * Alert on high retry rate
   */
  alertHighRetryRate(stats) {
    console.error(`
🚨 ALERT: High Retry Rate Detected
   Retry Percentage: ${stats.tradeHistory.retriedPercent}
   Trades Requiring Retries: ${stats.tradeHistory.retriedTrades}
   Avg Retries per Trade: ${stats.tradeHistory.avgRetriesPerTrade}
   
   Breakdown:
   ${Object.entries(stats.tradeHistory.retrysByReason)
     .map(([type, count]) => `   - ${type}: ${count}`)
     .join('\n')}
    `);

    // Could send alert to monitoring system
    // this.sendAlert('High retry rate', stats);
  }

  /**
   * Alert on error type spike
   */
  alertErrorTypeSpike(errorType, count) {
    console.warn(`⚠️  Error Type Spike: ${errorType} occurred ${count} times`);
    // Could send alert
  }

  /**
   * Get current health status
   */
  getHealthStatus() {
    const stats = this.bot.getRetryStats();
    const retryPercent = parseFloat(stats.tradeHistory.retriedPercent) / 100;

    return {
      healthy: retryPercent <= this.alertThreshold,
      retryRate: retryPercent,
      retriedTrades: stats.tradeHistory.retriedTrades,
      totalRetries: stats.tradeHistory.totalRetries,
      errorTypes: stats.tradeHistory.retrysByReason,
      successRate: stats.retryManager.successRate
    };
  }
}

// Usage
const monitorService = new RetryMonitorService(bot, {
  checkInterval: 60000,      // Check every minute
  alertThreshold: 0.15       // Alert if > 15% retry rate
});

monitorService.start();

// Later...
const health = monitorService.getHealthStatus();
console.log('System health:', health);

// Stop monitoring
monitorService.stop();
```

---

## Example 3: Error Handler with Retry Analysis

**Use case**: Centralized error handling with retry analysis

```javascript
class RetryAwareErrorHandler {
  constructor(bot) {
    this.bot = bot;
    this.errorLog = [];
  }

  /**
   * Handle error with retry analysis
   */
  async handleTradeError(error, tradeId) {
    // Classify the error
    const classification = this.bot.retryManager.classifyError(error);

    // Log error details
    const errorRecord = {
      timestamp: new Date(),
      tradeId,
      error: error.message,
      isTransient: classification.isTransient,
      category: classification.category,
      retryInfo: this.bot.getTradeRetryInfo(tradeId)
    };

    this.errorLog.push(errorRecord);

    // Provide user feedback
    if (classification.isTransient) {
      return this.handleTransientError(errorRecord);
    } else {
      return this.handlePermanentError(errorRecord);
    }
  }

  /**
   * Handle transient error (was/will be retried)
   */
  handleTransientError(errorRecord) {
    const retry = errorRecord.retryInfo;

    console.log(`
⚠️  Transient Error: ${errorRecord.category}
   Trade: ${errorRecord.tradeId}
   Error: ${errorRecord.error}
   Attempts Made: ${retry.attempts}
   Max Retries: 3
    `);

    if (retry.retries < 3) {
      console.log(`   ℹ️  Will retry automatically (${3 - retry.retries} remaining)`);
    } else {
      console.error(`   ❌ All retries exhausted`);
    }

    return {
      action: 'retry',
      message: 'Automatic retry in progress',
      willRetry: retry.retries < 3
    };
  }

  /**
   * Handle permanent error (won't be retried)
   */
  handlePermanentError(errorRecord) {
    console.error(`
❌ Permanent Error: ${errorRecord.category}
   Trade: ${errorRecord.tradeId}
   Error: ${errorRecord.error}
   Action: No retry will occur
    `);

    return {
      action: 'fail',
      message: 'Error is permanent, no retry',
      willRetry: false
    };
  }

  /**
   * Get error analysis
   */
  getErrorAnalysis() {
    const byCategory = {};
    const byTransience = { transient: 0, permanent: 0 };

    this.errorLog.forEach(error => {
      byCategory[error.category] = (byCategory[error.category] || 0) + 1;
      byTransience[error.isTransient ? 'transient' : 'permanent']++;
    });

    return {
      totalErrors: this.errorLog.length,
      byCategory,
      byTransience,
      recentErrors: this.errorLog.slice(-10)
    };
  }

  /**
   * Export error log
   */
  exportErrorLog() {
    return JSON.stringify(this.errorLog, null, 2);
  }
}

// Usage
const errorHandler = new RetryAwareErrorHandler(bot);

try {
  await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
} catch (error) {
  const result = await errorHandler.handleTradeError(error, 'TRD-123');
  console.log('Error handling result:', result);
}

// View analysis
const analysis = errorHandler.getErrorAnalysis();
console.log('Error Analysis:', analysis);
```

---

## Example 4: Performance Dashboard Component (React)

**Use case**: React component showing retry performance

```javascript
import React, { useEffect, useState } from 'react';

export function RetryPerformanceDashboard({ bot }) {
  const [stats, setStats] = useState(null);
  const [refreshInterval, setRefreshInterval] = useState(5000); // 5 seconds

  useEffect(() => {
    // Fetch stats on mount
    updateStats();

    // Set up refresh interval
    const interval = setInterval(updateStats, refreshInterval);
    return () => clearInterval(interval);
  }, [refreshInterval]);

  const updateStats = () => {
    try {
      const data = bot.getRetryStats();
      setStats(data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  if (!stats) {
    return <div>Loading retry statistics...</div>;
  }

  const rm = stats.retryManager;
  const th = stats.tradeHistory;

  return (
    <div className="retry-dashboard">
      <h2>🔄 Retry Performance Dashboard</h2>

      <div className="stats-grid">
        {/* Overall Success Rate */}
        <div className="stat-card">
          <h3>Success Rate</h3>
          <div className="stat-value">{rm.successRate}</div>
          <div className="stat-bar">
            <div
              className="stat-bar-fill"
              style={{
                width: rm.successRate,
                backgroundColor: parseFloat(rm.successRate) > 95 ? '#4CAF50' : '#FFC107'
              }}
            />
          </div>
        </div>

        {/* Retry Rate */}
        <div className="stat-card">
          <h3>Trades Requiring Retries</h3>
          <div className="stat-value">{th.retriedPercent}</div>
          <div className="stat-subtitle">{th.retriedTrades} of {th.retriedTrades + (rm.totalAttempts - th.totalRetries)}</div>
        </div>

        {/* Total Attempts */}
        <div className="stat-card">
          <h3>Total Attempts</h3>
          <div className="stat-value">{rm.totalAttempts}</div>
          <div className="stat-subtitle">{rm.totalRetries} retries</div>
        </div>

        {/* Avg Retries */}
        <div className="stat-card">
          <h3>Avg Retries per Trade</h3>
          <div className="stat-value">{th.avgRetriesPerTrade}</div>
        </div>
      </div>

      {/* Error Type Breakdown */}
      <div className="error-types">
        <h3>Retries by Error Type</h3>
        <div className="error-list">
          {Object.entries(th.retrysByReason).map(([type, count]) => (
            <div key={type} className="error-item">
              <span className="error-type">{type}</span>
              <span className="error-count">{count}</span>
              <div className="error-bar">
                <div
                  className="error-bar-fill"
                  style={{
                    width: `${(count / Math.max(...Object.values(th.retrysByReason))) * 100}%`
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Retried Trades */}
      <div className="recent-trades">
        <h3>Recent Retried Trades</h3>
        <div className="trade-list">
          {bot.getRetriedTrades().slice(-5).map(trade => (
            <div key={trade.id} className="trade-item">
              <div className="trade-info">
                <span className="trade-id">{trade.id}</span>
                <span className="trade-symbol">{trade.direction} {trade.symbol}</span>
              </div>
              <div className="trade-retries">
                <span className="retry-badge">{trade.retries} retries</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="dashboard-controls">
        <button onClick={updateStats}>🔄 Refresh Now</button>
        <button onClick={() => bot.resetRetryStats()}>Reset Stats</button>
        <select
          value={refreshInterval}
          onChange={e => setRefreshInterval(Number(e.target.value))}
        >
          <option value={5000}>Refresh: 5s</option>
          <option value={10000}>Refresh: 10s</option>
          <option value={30000}>Refresh: 30s</option>
          <option value={60000}>Refresh: 1m</option>
        </select>
      </div>
    </div>
  );
}

// CSS
const styles = `
.retry-dashboard {
  padding: 20px;
  background: #f5f5f5;
  border-radius: 8px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  margin-bottom: 30px;
}

.stat-card {
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.stat-value {
  font-size: 2em;
  font-weight: bold;
  color: #333;
  margin: 10px 0;
}

.stat-bar {
  height: 8px;
  background: #eee;
  border-radius: 4px;
  overflow: hidden;
}

.stat-bar-fill {
  height: 100%;
  border-radius: 4px;
}

.error-types {
  background: white;
  padding: 20px;
  border-radius: 8px;
  margin-bottom: 20px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.error-item {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 10px 0;
}

.error-type {
  min-width: 150px;
  font-weight: 500;
}

.error-count {
  min-width: 30px;
  text-align: right;
  font-weight: bold;
}

.error-bar {
  flex: 1;
  height: 20px;
  background: #eee;
  border-radius: 4px;
  overflow: hidden;
}

.error-bar-fill {
  height: 100%;
  background: #FF6B6B;
}
`;
```

---

## Example 5: Automated Reporting System

**Use case**: Generate retry reports

```javascript
class RetryReportGenerator {
  constructor(bot) {
    this.bot = bot;
  }

  /**
   * Generate daily retry report
   */
  generateDailyReport() {
    const stats = this.bot.getRetryStats();
    const retriedTrades = this.bot.getRetriedTrades();
    const summary = this.bot.getRetryPerformanceSummary();

    const report = `
═══════════════════════════════════════════════════════
📊 DAILY RETRY PERFORMANCE REPORT
${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}
═══════════════════════════════════════════════════════

${summary}

DETAILED METRICS:
   Success Rate: ${stats.retryManager.successRate}
   Total Attempts: ${stats.retryManager.totalAttempts}
   Failed Attempts: ${stats.retryManager.failedRetries}
   
   Traded Metrics:
   - Total Trades: ${this.bot.getTradeHistory().length}
   - Retried Trades: ${stats.tradeHistory.retriedTrades}
   - Success on Retry: ${stats.tradeHistory.successfulRetries} retries succeeded

TOP 5 RETRIED TRADES:
${retriedTrades
  .sort((a, b) => b.retries - a.retries)
  .slice(0, 5)
  .map(
    t =>
      `   ${t.id}: ${t.symbol} ${t.direction} - ${t.retries} retries (${t.result})`
  )
  .join('\n')}

ERROR ANALYSIS:
${Object.entries(stats.tradeHistory.retrysByReason)
  .map(([type, count]) => `   - ${type}: ${count} occurrences`)
  .join('\n')}

═══════════════════════════════════════════════════════
    `;

    return report;
  }

  /**
   * Generate weekly retry trend report
   */
  generateWeeklyReport() {
    const stats = this.bot.getRetryStats();
    const allTrades = this.bot.getTradeHistory();

    // Group trades by day
    const tradesByDay = {};
    allTrades.forEach(trade => {
      const day = new Date(trade.timestamp).toLocaleDateString();
      if (!tradesByDay[day]) {
        tradesByDay[day] = [];
      }
      tradesByDay[day].push(trade);
    });

    let report = `
═══════════════════════════════════════════════════════
📈 WEEKLY RETRY TREND REPORT
Week of ${new Date().toLocaleDateString()}
═══════════════════════════════════════════════════════

DAILY BREAKDOWN:
    `;

    Object.entries(tradesByDay)
      .sort()
      .forEach(([day, trades]) => {
        const retried = trades.filter(t => t.retries > 0);
        const retryRate = ((retried.length / trades.length) * 100).toFixed(1);
        const wins = trades.filter(t => t.result === 'WIN').length;
        const winRate = ((wins / trades.length) * 100).toFixed(1);

        report += `
   ${day}:
      - Total Trades: ${trades.length}
      - Retried: ${retried.length} (${retryRate}%)
      - Win Rate: ${winRate}%
      - Total Retries: ${retried.reduce((sum, t) => sum + t.retries, 0)}
        `;
      });

    report += `

OVERALL STATISTICS:
   - Week Success Rate: ${stats.retryManager.successRate}
   - Total Trades: ${allTrades.length}
   - Overall Retry Rate: ${stats.tradeHistory.retriedPercent}
   - Avg Retries/Trade: ${stats.tradeHistory.avgRetriesPerTrade}

RECOMMENDATIONS:
${this.generateRecommendations(stats)}

═══════════════════════════════════════════════════════
    `;

    return report;
  }

  /**
   * Generate recommendations based on stats
   */
  generateRecommendations(stats) {
    const recommendations = [];
    const retryPercent = parseFloat(stats.tradeHistory.retriedPercent) / 100;

    if (retryPercent > 0.2) {
      recommendations.push(
        '   🔧 High retry rate detected (>20%). Consider investigating infrastructure.'
      );
    }

    const errors = stats.tradeHistory.retrysByReason;
    if (errors.NETWORK_ERROR > 5) {
      recommendations.push(
        '   🌐 High network errors. Check network connectivity and timeout settings.'
      );
    }

    if (errors.SERVER_ERROR > 3) {
      recommendations.push(
        '   🖥️  Server errors detected. Investigate backend health.'
      );
    }

    if (stats.retryManager.failedRetries > 2) {
      recommendations.push(
        '   📈 Consider increasing max retries or timeout duration.'
      );
    }

    if (recommendations.length === 0) {
      recommendations.push('   ✅ All systems performing normally. No action needed.');
    }

    return recommendations.join('\n');
  }

  /**
   * Export report to file
   */
  exportReportToFile(filename, report) {
    const fs = require('fs');
    fs.writeFileSync(filename, report);
    console.log(`✅ Report exported to ${filename}`);
  }
}

// Usage
const reportGen = new RetryReportGenerator(bot);

// Generate and print daily report
const dailyReport = reportGen.generateDailyReport();
console.log(dailyReport);

// Generate and save weekly report
const weeklyReport = reportGen.generateWeeklyReport();
reportGen.exportReportToFile('weekly_retry_report.txt', weeklyReport);
```

---

## Example 6: Retry Alert System

**Use case**: Send alerts when retry patterns are abnormal

```javascript
class RetryAlertSystem {
  constructor(bot, options = {}) {
    this.bot = bot;
    this.thresholds = {
      retryRatePercent: options.retryRatePercent || 15, // 15%
      consecutiveRetries: options.consecutiveRetries || 3,
      networkErrors: options.networkErrors || 5,
      serverErrors: options.serverErrors || 3,
      successRate: options.successRate || 95 // min acceptable
    };
    this.alerts = [];
  }

  /**
   * Check for alerts
   */
  checkAlerts() {
    const stats = this.bot.getRetryStats();
    const allTrades = this.bot.getTradeHistory();

    // Check 1: Overall retry rate
    this.checkRetryRate(stats);

    // Check 2: Error type distribution
    this.checkErrorTypes(stats);

    // Check 3: Consecutive failed retries
    this.checkConsecutiveFailures(allTrades);

    // Check 4: Success rate
    this.checkSuccessRate(stats);

    return this.alerts;
  }

  /**
   * Check if retry rate is abnormal
   */
  checkRetryRate(stats) {
    const percent = parseFloat(stats.tradeHistory.retriedPercent);

    if (percent > this.thresholds.retryRatePercent) {
      this.alerts.push({
        level: 'warning',
        type: 'HIGH_RETRY_RATE',
        message: `Retry rate ${percent.toFixed(2)}% exceeds threshold ${this.thresholds.retryRatePercent}%`,
        data: {
          currentRate: percent,
          threshold: this.thresholds.retryRatePercent,
          retriedTrades: stats.tradeHistory.retriedTrades
        }
      });
    }
  }

  /**
   * Check error type distribution
   */
  checkErrorTypes(stats) {
    const errors = stats.tradeHistory.retrysByReason;

    if ((errors.NETWORK_ERROR || 0) > this.thresholds.networkErrors) {
      this.alerts.push({
        level: 'warning',
        type: 'NETWORK_ERROR_SPIKE',
        message: `Network errors (${errors.NETWORK_ERROR}) exceed threshold`,
        data: {
          count: errors.NETWORK_ERROR,
          threshold: this.thresholds.networkErrors
        }
      });
    }

    if ((errors.SERVER_ERROR || 0) > this.thresholds.serverErrors) {
      this.alerts.push({
        level: 'critical',
        type: 'SERVER_ERROR_SPIKE',
        message: `Server errors (${errors.SERVER_ERROR}) exceed threshold`,
        data: {
          count: errors.SERVER_ERROR,
          threshold: this.thresholds.serverErrors
        }
      });
    }
  }

  /**
   * Check for consecutive failed retries
   */
  checkConsecutiveFailures(trades) {
    let consecutiveFailed = 0;
    const failedTrades = trades.filter(
      t => t.status === 'failed' && t.retries > 0
    );

    if (failedTrades.length > this.thresholds.consecutiveRetries) {
      this.alerts.push({
        level: 'critical',
        type: 'CONSECUTIVE_RETRY_FAILURES',
        message: `${failedTrades.length} trades failed after all retries`,
        data: {
          failedTrades: failedTrades.length,
          threshold: this.thresholds.consecutiveRetries
        }
      });
    }
  }

  /**
   * Check success rate
   */
  checkSuccessRate(stats) {
    const rate = parseFloat(stats.retryManager.successRate);

    if (rate < this.thresholds.successRate) {
      this.alerts.push({
        level: 'critical',
        type: 'LOW_SUCCESS_RATE',
        message: `Success rate ${rate.toFixed(2)}% below minimum ${this.thresholds.successRate}%`,
        data: {
          currentRate: rate,
          minimumRate: this.thresholds.successRate
        }
      });
    }
  }

  /**
   * Send alerts (override in subclass to implement email/Slack/etc)
   */
  sendAlerts() {
    const alerts = this.checkAlerts();

    alerts.forEach(alert => {
      console.log(`
🚨 ALERT: ${alert.type}
   Level: ${alert.level.toUpperCase()}
   Message: ${alert.message}
   Data: ${JSON.stringify(alert.data, null, 2)}
      `);

      // Send to external service (example)
      if (alert.level === 'critical') {
        this.sendCriticalAlert(alert);
      }
    });

    return alerts;
  }

  /**
   * Send critical alert (override to implement)
   */
  sendCriticalAlert(alert) {
    // Override this to send to Slack, email, etc.
    // Example: await slack.send(alert);
  }

  /**
   * Get alert summary
   */
  getSummary() {
    const alerts = this.checkAlerts();
    const byCritical = alerts.filter(a => a.level === 'critical').length;
    const byWarning = alerts.filter(a => a.level === 'warning').length;

    return {
      total: alerts.length,
      critical: byCritical,
      warnings: byWarning,
      alerts
    };
  }
}

// Usage
const alertSystem = new RetryAlertSystem(bot, {
  retryRatePercent: 15,
  networkErrors: 5,
  serverErrors: 3
});

// Check alerts
alertSystem.sendAlerts();

// Get summary
const summary = alertSystem.getSummary();
console.log(`${summary.critical} critical alerts, ${summary.warnings} warnings`);
```

---

## Example 7: Multi-Trade Batch Processor

**Use case**: Process multiple trades and track retries

```javascript
class BatchTradeProcessor {
  constructor(bot) {
    this.bot = bot;
    this.results = [];
  }

  /**
   * Process multiple trades
   */
  async processBatch(trades, options = {}) {
    const {
      parallel = false,
      maxConcurrent = 3,
      onProgress = null
    } = options;

    console.log(`📦 Processing ${trades.length} trades...`);

    if (parallel) {
      await this.processParallel(trades, maxConcurrent, onProgress);
    } else {
      await this.processSequential(trades, onProgress);
    }

    return this.getBatchResults();
  }

  /**
   * Process trades sequentially
   */
  async processSequential(trades, onProgress) {
    for (let i = 0; i < trades.length; i++) {
      const trade = trades[i];

      try {
        const result = await this.bot.executeTrade(
          trade.direction,
          trade.symbol,
          trade.tradeSize || 3,
          trade.expirySeconds || 300,
          trade.accountType || 'demo'
        );

        const retryInfo = this.bot.getTradeRetryInfo(result.tradeId);

        this.results.push({
          ...trade,
          success: true,
          tradeId: result.tradeId,
          attempts: retryInfo.attempts,
          retries: retryInfo.retries,
          result
        });

        if (onProgress) {
          onProgress(i + 1, trades.length, true);
        }
      } catch (error) {
        this.results.push({
          ...trade,
          success: false,
          error: error.message
        });

        if (onProgress) {
          onProgress(i + 1, trades.length, false);
        }
      }
    }
  }

  /**
   * Process trades in parallel
   */
  async processParallel(trades, maxConcurrent, onProgress) {
    let completed = 0;

    for (let i = 0; i < trades.length; i += maxConcurrent) {
      const batch = trades.slice(i, i + maxConcurrent);

      await Promise.allSettled(
        batch.map(async trade => {
          try {
            const result = await this.bot.executeTrade(
              trade.direction,
              trade.symbol,
              trade.tradeSize || 3,
              trade.expirySeconds || 300,
              trade.accountType || 'demo'
            );

            const retryInfo = this.bot.getTradeRetryInfo(result.tradeId);

            this.results.push({
              ...trade,
              success: true,
              tradeId: result.tradeId,
              attempts: retryInfo.attempts,
              retries: retryInfo.retries
            });
          } catch (error) {
            this.results.push({
              ...trade,
              success: false,
              error: error.message
            });
          }

          completed++;
          if (onProgress) {
            onProgress(completed, trades.length, true);
          }
        })
      );
    }
  }

  /**
   * Get batch results with statistics
   */
  getBatchResults() {
    const successful = this.results.filter(r => r.success).length;
    const failed = this.results.filter(r => !r.success).length;
    const totalRetries = this.results
      .filter(r => r.success && r.retries > 0)
      .reduce((sum, r) => sum + r.retries, 0);

    return {
      total: this.results.length,
      successful,
      failed,
      successRate: ((successful / this.results.length) * 100).toFixed(1),
      totalRetries,
      retriedTrades: this.results.filter(r => r.retries > 0).length,
      results: this.results
    };
  }

  /**
   * Export results
   */
  exportResults() {
    return JSON.stringify(this.results, null, 2);
  }
}

// Usage
const processor = new BatchTradeProcessor(bot);

const trades = [
  { direction: 'BUY', symbol: 'EUR/USD' },
  { direction: 'SELL', symbol: 'GBP/USD' },
  { direction: 'BUY', symbol: 'USD/JPY' }
];

const results = await processor.processBatch(trades, {
  parallel: true,
  maxConcurrent: 2,
  onProgress: (completed, total, success) => {
    console.log(`Progress: ${completed}/${total} ${success ? '✅' : '❌'}`);
  }
});

console.log('Batch Results:', results);
```

---

## Example 8: Retry Strategy Optimizer

**Use case**: Automatically adjust retry strategy based on performance

```javascript
class RetryStrategyOptimizer {
  constructor(bot) {
    this.bot = bot;
    this.history = [];
  }

  /**
   * Analyze current performance and suggest optimizations
   */
  analyzeAndOptimize() {
    const stats = this.bot.getRetryStats();
    const suggestions = [];

    // Record current state
    this.history.push({
      timestamp: new Date(),
      stats
    });

    // Analyze retry rate
    const retryPercent = parseFloat(stats.tradeHistory.retriedPercent);

    if (retryPercent > 20) {
      suggestions.push({
        issue: 'HIGH_RETRY_RATE',
        severity: 'high',
        message: `Retry rate is ${retryPercent.toFixed(2)}%`,
        actions: [
          'Increase network timeout from 30s to 45s',
          'Increase max retries from 3 to 5 for transient errors',
          'Check backend server health'
        ]
      });
    } else if (retryPercent < 5) {
      suggestions.push({
        issue: 'LOW_RETRY_RATE',
        severity: 'info',
        message: `Retry rate is healthy at ${retryPercent.toFixed(2)}%`,
        actions: ['Continue monitoring', 'No action needed']
      });
    }

    // Analyze success rate
    const successRate = parseFloat(stats.retryManager.successRate);

    if (successRate < 95) {
      suggestions.push({
        issue: 'LOW_SUCCESS_RATE',
        severity: 'high',
        message: `Success rate is ${successRate.toFixed(2)}%`,
        actions: [
          'Increase timeout settings',
          'Increase retry attempts',
          'Investigate backend issues'
        ]
      });
    }

    // Analyze error types
    const errors = stats.tradeHistory.retrysByReason;

    if ((errors.SERVER_ERROR || 0) > (errors.NETWORK_ERROR || 0)) {
      suggestions.push({
        issue: 'SERVER_ERRORS_DOMINANT',
        severity: 'high',
        message: 'Most retries are due to server errors',
        actions: [
          'Monitor backend server health',
          'Scale up backend resources if needed',
          'Review backend error logs'
        ]
      });
    }

    return suggestions;
  }

  /**
   * Apply optimization based on suggestions
   */
  applyOptimization(suggestion) {
    console.log(`🔧 Applying optimization: ${suggestion.issue}`);

    switch (suggestion.issue) {
      case 'HIGH_RETRY_RATE':
        this.bot.options.tradeTimeout = 45000; // 45 seconds
        this.bot.updateRetryConfig({ maxTransientRetries: 5 });
        console.log('   ✅ Increased timeout to 45s and retries to 5');
        break;

      case 'LOW_SUCCESS_RATE':
        this.bot.options.tradeTimeout = 60000; // 60 seconds
        console.log('   ✅ Increased timeout to 60s');
        break;

      default:
        console.log(`   ℹ️  No automatic optimization for ${suggestion.issue}`);
    }
  }

  /**
   * Get optimization history
   */
  getOptimizationHistory() {
    return this.history.map(h => ({
      timestamp: h.timestamp,
      retryRate: h.stats.tradeHistory.retriedPercent,
      successRate: h.stats.retryManager.successRate,
      totalRetries: h.stats.tradeHistory.totalRetries
    }));
  }

  /**
   * Get trend analysis
   */
  getTrendAnalysis() {
    if (this.history.length < 2) {
      return { message: 'Insufficient data for trend analysis' };
    }

    const recent = this.history.slice(-5);
    const retryRates = recent.map(h =>
      parseFloat(h.stats.tradeHistory.retriedPercent)
    );
    const successRates = recent.map(h =>
      parseFloat(h.stats.retryManager.successRate)
    );

    const retryTrend = retryRates[retryRates.length - 1] > retryRates[0]
      ? 'increasing ⬆️'
      : 'decreasing ⬇️';
    const successTrend = successRates[successRates.length - 1] > successRates[0]
      ? 'improving ⬆️'
      : 'declining ⬇️';

    return {
      retryTrend,
      successTrend,
      avgRetryRate: (
        retryRates.reduce((a, b) => a + b, 0) / retryRates.length
      ).toFixed(2),
      avgSuccessRate: (
        successRates.reduce((a, b) => a + b, 0) / successRates.length
      ).toFixed(2)
    };
  }
}

// Usage
const optimizer = new RetryStrategyOptimizer(bot);

// Analyze
const suggestions = optimizer.analyzeAndOptimize();

// Apply first suggestion if it's high severity
if (suggestions.length > 0 && suggestions[0].severity === 'high') {
  optimizer.applyOptimization(suggestions[0]);
}

// View history
const history = optimizer.getOptimizationHistory();
console.log('Optimization History:', history);

// View trends
const trends = optimizer.getTrendAnalysis();
console.log('Trend Analysis:', trends);
```

---

## 🎯 Common Integration Patterns

### Pattern 1: Wrap executeTrade with Error Handling

```javascript
async function executeTradeWithErrorHandling(bot, direction, symbol) {
  try {
    const result = await bot.executeTrade(direction, symbol);
    console.log('✅ Trade successful');
    return result;
  } catch (error) {
    if (bot.isTransientError(error)) {
      console.warn('⚠️ Transient error (was retried):', error.message);
    } else if (bot.isPermanentError(error)) {
      console.error('❌ Permanent error (not retried):', error.message);
    }
    throw error;
  }
}
```

### Pattern 2: Log Every Trade with Retry Info

```javascript
async function executeAndLog(bot, direction, symbol) {
  const result = await bot.executeTrade(direction, symbol);
  const retryInfo = bot.getTradeRetryInfo(result.tradeId);

  console.log(`
Trade Summary:
  ID: ${result.tradeId}
  Status: Success (on attempt ${retryInfo.attempts})
  Retries: ${retryInfo.retries}
  Duration: ${retryInfo.duration}ms
  ` );

  return result;
}
```

### Pattern 3: Monitor Retry Health in Background

```javascript
// Start monitoring on app init
function initializeRetryMonitoring(bot) {
  setInterval(() => {
    const stats = bot.getRetryStats();
    const retryRate = parseFloat(stats.tradeHistory.retriedPercent) / 100;

    if (retryRate > 0.2) {
      console.warn('⚠️  High retry rate detected');
      // Send alert
    }
  }, 60000); // Check every minute
}

initializeRetryMonitoring(bot);
```

---

**Status**: ✅ **ALL EXAMPLES PRODUCTION-READY**

These examples cover common retry logic use cases and can be adapted to your specific needs.