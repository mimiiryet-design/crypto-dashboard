import React, { useState, useEffect } from 'react';
import { globalSignalMetrics } from '../services/SignalPipelineMetrics.js';
import { PanelContainerStyle, PanelHeaderStyle, StatCardStyle, ActionButtonStyle } from '../styles/monitorStyles.js';

export function SignalPipelineMetricsDashboard() {
  const [metrics, setMetrics] = useState(globalSignalMetrics.getMetrics());
  const [windowMetrics, setWindowMetrics] = useState(globalSignalMetrics.getWindowMetrics());

  useEffect(() => {
    const interval = setInterval(() => {
      setMetrics(globalSignalMetrics.getMetrics());
      setWindowMetrics(globalSignalMetrics.getWindowMetrics());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const handleReset = () => {
    globalSignalMetrics.reset();
    setMetrics(globalSignalMetrics.getMetrics());
  };

  return (
    <div style={PanelContainerStyle}>
      <div style={PanelHeaderStyle}>
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>📊 Signal Pipeline Metrics</h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
            Real-time performance monitoring and latency tracking
          </p>
        </div>
        <button onClick={handleReset} style={ActionButtonStyle('danger')}>
          🔄 Reset
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '20px' }}>
        <div style={StatCardStyle}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>Generated</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#38bdf8' }}>
            {metrics.totalSignalsGenerated}
          </div>
        </div>

        <div style={StatCardStyle}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>Executed</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#22c55e' }}>
            {metrics.totalSignalsExecuted}
          </div>
        </div>

        <div style={StatCardStyle}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>Exec Rate</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#fbbf24' }}>
            {metrics.executionRate}%
          </div>
        </div>

        <div style={StatCardStyle}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>Errors</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: metrics.errorCount > 0 ? '#f87171' : '#22c55e' }}>
            {metrics.errorCount}
          </div>
        </div>
      </div>

      <div style={{ marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid rgba(71, 85, 105, 0.2)' }}>
        <h3 style={{ margin: '0 0 12px 0', fontSize: '13px', fontWeight: 700, color: '#e2e8f0' }}>
          Latency Analysis (ms)
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
          <div style={StatCardStyle}>
            <div style={{ fontSize: '10px', color: '#94a3b8' }}>Signal Gen</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#38bdf8', marginTop: '4px' }}>
              {metrics.avgSignalLatencyMs}
            </div>
          </div>
          <div style={StatCardStyle}>
            <div style={{ fontSize: '10px', color: '#94a3b8' }}>Filter</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#fbbf24', marginTop: '4px' }}>
              {metrics.avgFilterLatencyMs}
            </div>
          </div>
          <div style={StatCardStyle}>
            <div style={{ fontSize: '10px', color: '#94a3b8' }}>Execution</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#22c55e', marginTop: '4px' }}>
              {metrics.avgExecutionLatencyMs}
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid rgba(71, 85, 105, 0.2)' }}>
        <h3 style={{ margin: '0 0 12px 0', fontSize: '13px', fontWeight: 700, color: '#e2e8f0' }}>
          Window Metrics
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div style={StatCardStyle}>
            <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '8px' }}>Last Minute</div>
            <div style={{ fontSize: '12px', color: '#e2e8f0' }}>
              📈 Generated: {windowMetrics.lastMinute.generated}<br />
              ✓ Executed: {windowMetrics.lastMinute.executed}<br />
              ❌ Errors: {windowMetrics.lastMinute.errors}
            </div>
          </div>
          <div style={StatCardStyle}>
            <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '8px' }}>Last Hour</div>
            <div style={{ fontSize: '12px', color: '#e2e8f0' }}>
              📈 Generated: {windowMetrics.lastHour.generated}<br />
              ✓ Executed: {windowMetrics.lastHour.executed}<br />
              ❌ Errors: {windowMetrics.lastHour.errors}
            </div>
          </div>
        </div>
      </div>

      <div style={StatCardStyle}>
        <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>Throughput</div>
        <div style={{ fontSize: '16px', fontWeight: 700, color: '#38bdf8' }}>
          {metrics.throughputSignalsPerMin} signals/min
        </div>
        <div style={{ fontSize: '10px', color: '#64748b', marginTop: '4px' }}>
          Uptime: {(metrics.uptimeMs / 60000).toFixed(1)}m
        </div>
      </div>
    </div>
  );
}
