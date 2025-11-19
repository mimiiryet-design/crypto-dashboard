/**
 * ⚡ INFINITE MONITOR SIGNAL DASHBOARD ⚡
 * 
 * Displays signal history, statistics, and performance metrics
 * Real-time updates of signal execution and results
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { getSignalLogger } from '../services/InfiniteMonitorSignalLogger';
import { getBacktestingEngine } from '../services/InfiniteMonitorBacktestingEngine';
import { PanelContainerStyle, PanelHeaderStyle, StatCardStyle, TableStyle, TableHeaderStyle, TableHeaderCellStyle, TableRowStyle, TableCellStyle, ActionButtonStyle, ExportBoxStyle, TabButtonStyle } from '../styles/monitorStyles';

export function InfiniteMonitorSignalDashboard() {
  const [signalLogger] = useState(() => getSignalLogger());
  const [backtestEngine] = useState(() => getBacktestingEngine());
  
  const [stats, setStats] = useState(signalLogger.getStatistics());
  const [signalHistory, setSignalHistory] = useState([]);
  const [tab, setTab] = useState('overview'); // overview, history, confidence, export
  const [filters, setFilters] = useState({
    symbol: null,
    direction: null,
    status: null
  });

  // Update stats every second
  useEffect(() => {
    const interval = setInterval(() => {
      setStats(signalLogger.getStatistics());
      setSignalHistory(signalLogger.getSignalHistory({ limit: 50, ...filters }));
    }, 1000);

    return () => clearInterval(interval);
  }, [signalLogger, filters]);

  const handleClearSignals = () => {
    if (confirm('🗑️ Clear all signals? This cannot be undone.')) {
      signalLogger.clearAllSignals();
      setStats(signalLogger.getStatistics());
      setSignalHistory([]);
    }
  };

  const handleExport = (format) => {
    const data = signalLogger.exportSignals(format);
    if (!data) return;

    const filename = `infinite-monitor-signals.${format === 'json' ? 'json' : 'csv'}`;
    const blob = new Blob([data], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={PanelContainerStyle}>
      <div style={PanelHeaderStyle}>
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>📊 Signal Dashboard</h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
            Total signals: {stats.totalSignals} | Win rate: {stats.winRate}%
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => handleExport('json')}
            style={ActionButtonStyle('primary')}
          >
            ↓ JSON
          </button>
          <button
            onClick={() => handleExport('csv')}
            style={ActionButtonStyle('primary')}
          >
            ↓ CSV
          </button>
          <button
            onClick={handleClearSignals}
            style={ActionButtonStyle('danger')}
          >
            🗑️ Clear
          </button>
        </div>
      </div>

      <div style={{
        display: 'flex',
        gap: '8px',
        marginBottom: '20px',
        borderBottom: '1px solid rgba(71, 85, 105, 0.2)',
        paddingBottom: '12px'
      }}>
        {['overview', 'history', 'confidence', 'export'].map(tabName => (
          <button
            key={tabName}
            onClick={() => setTab(tabName)}
            style={{
              ...TabButtonStyle(tab === tabName),
              textTransform: 'capitalize'
            }}
          >
            {tabName}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div>
        {tab === 'overview' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <StatCard title="Total Signals" value={stats.totalSignals} unit="" color="#38bdf8" />
            <StatCard title="Successful" value={stats.successfulSignals} unit="" color="#22c55e" />
            <StatCard title="Failed" value={stats.failedSignals} unit="" color="#f87171" />
            <StatCard title="Win Rate" value={parseFloat(stats.winRate || 0).toFixed(1)} unit="%" color="#22c55e" />
            <StatCard title="Total P&L" value={stats.totalPnL.toFixed(2)} unit="" color={stats.totalPnL >= 0 ? '#22c55e' : '#f87171'} />
            <StatCard title="Avg Confidence" value={parseFloat(stats.averageConfidence || 0).toFixed(0)} unit="%" color="#38bdf8" />
            <StatCard title="Avg Strength" value={parseFloat(stats.averageStrength || 0).toFixed(0)} unit="%" color="#fbbf24" />
            <StatCard title="Pending" value={stats.pendingSignals || 0} unit="" color="#94a3b8" />
          </div>
        )}

        {tab === 'history' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={TableStyle}>
              <thead>
                <tr style={TableHeaderStyle}>
                  <th style={TableHeaderCellStyle}>Time</th>
                  <th style={TableHeaderCellStyle}>Symbol</th>
                  <th style={TableHeaderCellStyle}>Direction</th>
                  <th style={TableHeaderCellStyle}>Confidence</th>
                  <th style={TableHeaderCellStyle}>Status</th>
                  <th style={TableHeaderCellStyle}>Result</th>
                </tr>
              </thead>
              <tbody>
                {signalHistory.map((signal) => (
                  <tr key={signal.id} style={TableRowStyle}>
                    <td style={TableCellStyle}>
                      {new Date(signal.timestamp).toLocaleTimeString()}
                    </td>
                    <td style={{ ...TableCellStyle, fontWeight: 600 }}>
                      {signal.symbol}
                    </td>
                    <td style={{
                      ...TableCellStyle,
                      color: signal.direction === 'BUY' ? '#22c55e' : signal.direction === 'SELL' ? '#f87171' : '#fbbf24',
                      fontWeight: 600
                    }}>
                      {signal.direction}
                    </td>
                    <td style={{ ...TableCellStyle, color: '#38bdf8' }}>
                      {(signal.confidence * 100).toFixed(0)}%
                    </td>
                    <td style={{
                      ...TableCellStyle,
                      color: signal.status === 'completed' ? '#22c55e' : signal.status === 'failed' ? '#f87171' : '#fbbf24'
                    }}>
                      {signal.status}
                    </td>
                    <td style={{
                      ...TableCellStyle,
                      color: signal.result?.outcome === 'win' ? '#22c55e' : signal.result?.outcome === 'loss' ? '#f87171' : '#94a3b8'
                    }}>
                      {signal.result?.outcome === 'win' ? '✅ Win' : signal.result?.outcome === 'loss' ? '❌ Loss' : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'confidence' && (
          <ConfidenceAnalysisTab signalLogger={signalLogger} />
        )}

        {tab === 'export' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={ExportBoxStyle}>
              <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: '#e2e8f0' }}>
                📥 Export Options
              </div>
              <p style={{ color: '#94a3b8', fontSize: '12px', margin: '0 0 12px 0' }}>
                Download your signal data for external analysis or archival
              </p>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => handleExport('json')}
                  style={ActionButtonStyle('primary')}
                >
                  ⬇️ Export as JSON
                </button>
                <button
                  onClick={() => handleExport('csv')}
                  style={ActionButtonStyle('primary')}
                >
                  ⬇️ Export as CSV
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value, unit, color }) {
  return (
    <div style={StatCardStyle}>
      <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '8px', fontWeight: 600 }}>
        {title}
      </div>
      <div style={{ fontSize: '24px', fontWeight: 800, color }}>
        {value}{unit}
      </div>
    </div>
  );
}

function ConfidenceAnalysisTab({ signalLogger }) {
  const analysis = signalLogger.getConfidenceAnalysis();

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={TableStyle}>
        <thead>
          <tr style={TableHeaderStyle}>
            <th style={TableHeaderCellStyle}>Confidence</th>
            <th style={TableHeaderCellStyle}>Total</th>
            <th style={TableHeaderCellStyle}>Wins</th>
            <th style={TableHeaderCellStyle}>Losses</th>
            <th style={TableHeaderCellStyle}>Win Rate</th>
            <th style={TableHeaderCellStyle}>Avg P&L</th>
          </tr>
        </thead>
        <tbody>
          {analysis.map((row) => (
            <tr key={row.threshold} style={TableRowStyle}>
              <td style={{ ...TableCellStyle, color: '#38bdf8', fontWeight: 600 }}>{row.threshold}%</td>
              <td style={TableCellStyle}>{row.total}</td>
              <td style={{ ...TableCellStyle, color: '#22c55e' }}>{row.wins}</td>
              <td style={{ ...TableCellStyle, color: '#f87171' }}>{row.losses}</td>
              <td style={{ ...TableCellStyle, color: '#fbbf24' }}>{row.winRate}%</td>
              <td style={{
                ...TableCellStyle,
                color: parseFloat(row.avgPnL) >= 0 ? '#22c55e' : '#f87171',
                fontWeight: 600
              }}>
                {row.avgPnL}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}