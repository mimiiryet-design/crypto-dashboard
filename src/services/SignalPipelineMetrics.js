import { CircularBuffer } from '../utils/CircularBuffer.js';

export class SignalPipelineMetrics {
  constructor() {
    this.metrics = {
      totalSignalsProcessed: 0,
      totalSignalsGenerated: 0,
      totalSignalsFiltered: 0,
      totalSignalsExecuted: 0,
      signalLatencies: new CircularBuffer(100),
      filterLatencies: new CircularBuffer(100),
      executionLatencies: new CircularBuffer(100),
      errorCount: 0,
      startTime: Date.now()
    };

    this.windowMetrics = {
      lastMinute: { generated: 0, executed: 0, errors: 0, timestamp: Date.now() },
      lastHour: { generated: 0, executed: 0, errors: 0, timestamp: Date.now() }
    };
  }

  recordSignalGeneration(count = 1) {
    this.metrics.totalSignalsGenerated += count;
    this.windowMetrics.lastMinute.generated += count;
    this.windowMetrics.lastHour.generated += count;
  }

  recordSignalFiltered(count = 1) {
    this.metrics.totalSignalsFiltered += count;
  }

  recordSignalExecution(latencyMs) {
    this.metrics.totalSignalsExecuted += 1;
    this.metrics.executionLatencies.push(latencyMs);
    this.windowMetrics.lastMinute.executed += 1;
    this.windowMetrics.lastHour.executed += 1;
  }

  recordLatency(type, latencyMs) {
    if (type === 'signal') {
      this.metrics.signalLatencies.push(latencyMs);
    } else if (type === 'filter') {
      this.metrics.filterLatencies.push(latencyMs);
    } else if (type === 'execution') {
      this.metrics.executionLatencies.push(latencyMs);
    }
  }

  recordError() {
    this.metrics.errorCount += 1;
    this.windowMetrics.lastMinute.errors += 1;
    this.windowMetrics.lastHour.errors += 1;
  }

  getMetrics() {
    const avgSignalLatency = this.getAverageLatency('signal');
    const avgFilterLatency = this.getAverageLatency('filter');
    const avgExecutionLatency = this.getAverageLatency('execution');
    const uptime = Date.now() - this.metrics.startTime;

    return {
      totalSignalsProcessed: this.metrics.totalSignalsProcessed,
      totalSignalsGenerated: this.metrics.totalSignalsGenerated,
      totalSignalsFiltered: this.metrics.totalSignalsFiltered,
      totalSignalsExecuted: this.metrics.totalSignalsExecuted,
      filterRate: this.metrics.totalSignalsGenerated > 0 
        ? ((this.metrics.totalSignalsFiltered / this.metrics.totalSignalsGenerated) * 100).toFixed(1)
        : 0,
      executionRate: this.metrics.totalSignalsGenerated > 0
        ? ((this.metrics.totalSignalsExecuted / this.metrics.totalSignalsGenerated) * 100).toFixed(1)
        : 0,
      avgSignalLatencyMs: avgSignalLatency,
      avgFilterLatencyMs: avgFilterLatency,
      avgExecutionLatencyMs: avgExecutionLatency,
      errorCount: this.metrics.errorCount,
      uptimeMs: uptime,
      throughputSignalsPerMin: this.calculateThroughput()
    };
  }

  getAverageLatency(type) {
    let buffer;
    if (type === 'signal') buffer = this.metrics.signalLatencies;
    else if (type === 'filter') buffer = this.metrics.filterLatencies;
    else if (type === 'execution') buffer = this.metrics.executionLatencies;

    if (!buffer || buffer.getSize() === 0) return 0;

    const values = buffer.getAll();
    const sum = values.reduce((a, b) => a + b, 0);
    return (sum / values.length).toFixed(2);
  }

  calculateThroughput() {
    const uptime = Date.now() - this.metrics.startTime;
    if (uptime < 60000) return 0;

    const minutes = uptime / 60000;
    return (this.metrics.totalSignalsExecuted / minutes).toFixed(2);
  }

  getWindowMetrics() {
    const now = Date.now();
    const minuteAge = now - this.windowMetrics.lastMinute.timestamp;
    const hourAge = now - this.windowMetrics.lastHour.timestamp;

    if (minuteAge > 60000) {
      this.windowMetrics.lastMinute = { generated: 0, executed: 0, errors: 0, timestamp: now };
    }
    if (hourAge > 3600000) {
      this.windowMetrics.lastHour = { generated: 0, executed: 0, errors: 0, timestamp: now };
    }

    return {
      lastMinute: this.windowMetrics.lastMinute,
      lastHour: this.windowMetrics.lastHour
    };
  }

  reset() {
    this.metrics = {
      totalSignalsProcessed: 0,
      totalSignalsGenerated: 0,
      totalSignalsFiltered: 0,
      totalSignalsExecuted: 0,
      signalLatencies: new CircularBuffer(100),
      filterLatencies: new CircularBuffer(100),
      executionLatencies: new CircularBuffer(100),
      errorCount: 0,
      startTime: Date.now()
    };
  }
}

export const globalSignalMetrics = new SignalPipelineMetrics();
