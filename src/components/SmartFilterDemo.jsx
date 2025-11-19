import React, { useState, useEffect } from 'react';
import { trustedSignalDataService } from '../services';

/**
 * SmartFilterDemo.jsx
 * 
 * Demonstrates how to:
 * 1. Monitor signals through the smart filter
 * 2. Record trade outcomes
 * 3. View filter diagnostics
 * 4. Understand performance tiers
 */

const SmartFilterDemo = () => {
  const [diagnostics, setDiagnostics] = useState(null);
  const [selectedSymbol, setSelectedSymbol] = useState('BTCUSDT');
  const [filterStats, setFilterStats] = useState(null);

  // Refresh diagnostics every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      const diag = trustedSignalDataService.getFilterDiagnostics(selectedSymbol);
      setDiagnostics(diag);
      setFilterStats(trustedSignalDataService.getFilterDiagnostics());
    }, 5000);

    return () => clearInterval(interval);
  }, [selectedSymbol]);

  // Record a win
  const handleRecordWin = () => {
    // Phase 2: Include exchange metadata for Bayesian learning
    trustedSignalDataService.recordTradeOutcome(selectedSymbol, true, { exchange: 'binance' });
    const diag = trustedSignalDataService.getFilterDiagnostics(selectedSymbol);
    setDiagnostics(diag);
  };

  // Record a loss
  const handleRecordLoss = () => {
    // Phase 2: Include exchange metadata for Bayesian learning
    trustedSignalDataService.recordTradeOutcome(selectedSymbol, false, { exchange: 'binance' });
    const diag = trustedSignalDataService.getFilterDiagnostics(selectedSymbol);
    setDiagnostics(diag);
  };

  // Reset filter session
  const handleReset = () => {
    trustedSignalDataService.resetFilterSession();
    setDiagnostics(trustedSignalDataService.getFilterDiagnostics(selectedSymbol));
  };

  if (!diagnostics) return <div>Loading...</div>;

  const tierColors = {
    ELITE: '#22c55e',
    HIGH: '#84cc16',
    MEDIUM: '#38bdf8',
    CAUTION: '#facc15',
    LOW: '#f97316'
  };

  const tierEmojis = {
    ELITE: '🔥',
    HIGH: '⚡',
    MEDIUM: '✓',
    CAUTION: '⚠️',
    LOW: '❌'
  };

  return (
    <div style={{ padding: '20px', background: '#0f1419', color: '#e2e8f0', fontFamily: 'monospace' }}>
      <h1 style={{ marginBottom: '20px' }}>Smart Signal Filter Demo</h1>

      {/* Global Stats */}
      <div style={{ background: '#1e293b', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #475569' }}>
        <h3 style={{ margin: '0 0 10px 0' }}>🌍 Global Statistics</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
          <div>
            <div style={{ fontSize: '12px', opacity: 0.7 }}>Total Trades</div>
            <div style={{ fontSize: '20px', fontWeight: 'bold' }}>{filterStats?.global_stats?.total_trades || 0}</div>
          </div>
          <div>
            <div style={{ fontSize: '12px', opacity: 0.7 }}>Total Wins</div>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#22c55e' }}>{filterStats?.global_stats?.total_wins || 0}</div>
          </div>
          <div>
            <div style={{ fontSize: '12px', opacity: 0.7 }}>Consecutive Losses</div>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: filterStats?.global_stats?.consecutive_losses > 0 ? '#f97316' : '#22c55e' }}>
              {filterStats?.global_stats?.consecutive_losses || 0}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '12px', opacity: 0.7 }}>Circuit Breaker</div>
            <div style={{ fontSize: '16px', fontWeight: 'bold', color: filterStats?.global_stats?.is_circuit_broken ? '#f97316' : '#22c55e' }}>
              {filterStats?.global_stats?.is_circuit_broken ? '🔴 BROKEN' : '🟢 OK'}
            </div>
          </div>
        </div>
      </div>

      {/* Symbol Selector */}
      <div style={{ marginBottom: '20px' }}>
        <label style={{ display: 'block', marginBottom: '8px' }}>Select Symbol:</label>
        <select
          value={selectedSymbol}
          onChange={(e) => setSelectedSymbol(e.target.value)}
          style={{
            padding: '8px 12px',
            background: '#1e293b',
            color: '#e2e8f0',
            border: '1px solid #475569',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          {['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT'].map(sym => (
            <option key={sym} value={sym}>{sym}</option>
          ))}
        </select>
      </div>

      {/* Symbol Stats */}
      {diagnostics?.stats && (
        <div style={{ background: '#1e293b', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #475569' }}>
          <h3 style={{ margin: '0 0 10px 0' }}>📊 {diagnostics.symbol} Performance</h3>
          
          {/* Performance Tier */}
          <div style={{ marginBottom: '15px', padding: '12px', background: '#0f1419', borderRadius: '6px', border: `2px solid ${tierColors[diagnostics.stats.performance_tier]}` }}>
            <div style={{ fontSize: '14px', opacity: 0.7 }}>Performance Tier</div>
            <div style={{ fontSize: '24px', fontWeight: 'bold', color: tierColors[diagnostics.stats.performance_tier] }}>
              {tierEmojis[diagnostics.stats.performance_tier]} {diagnostics.stats.performance_tier}
            </div>
            <div style={{ fontSize: '12px', opacity: 0.7, marginTop: '4px' }}>
              Win Rate: {diagnostics.stats.wins}/{diagnostics.stats.wins + diagnostics.stats.losses} = {
                diagnostics.stats.wins + diagnostics.stats.losses > 0
                  ? ((diagnostics.stats.wins / (diagnostics.stats.wins + diagnostics.stats.losses)) * 100).toFixed(1)
                  : 0
              }%
            </div>
          </div>

          {/* Stats Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '15px' }}>
            <div>
              <div style={{ fontSize: '12px', opacity: 0.7 }}>Wins</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#22c55e' }}>{diagnostics.stats.wins}</div>
            </div>
            <div>
              <div style={{ fontSize: '12px', opacity: 0.7 }}>Losses</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#f97316' }}>{diagnostics.stats.losses}</div>
            </div>
            <div>
              <div style={{ fontSize: '12px', opacity: 0.7 }}>Consecutive Losses</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: diagnostics.stats.consecutive_losses > 0 ? '#f97316' : '#22c55e' }}>
                {diagnostics.stats.consecutive_losses}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '12px', opacity: 0.7 }}>Signals Passed</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#22c55e' }}>{diagnostics.stats.signals_passed}</div>
            </div>
            <div>
              <div style={{ fontSize: '12px', opacity: 0.7 }}>Signals Blocked</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#f97316' }}>{diagnostics.stats.signals_blocked}</div>
            </div>
            <div>
              <div style={{ fontSize: '12px', opacity: 0.7 }}>Block Rate</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                {diagnostics.stats.signals_passed + diagnostics.stats.signals_blocked > 0
                  ? ((diagnostics.stats.signals_blocked / (diagnostics.stats.signals_passed + diagnostics.stats.signals_blocked)) * 100).toFixed(1)
                  : 0}%
              </div>
            </div>
          </div>

          {/* Volume Momentum */}
          {diagnostics?.volume_momentum && (
            <div style={{ padding: '10px', background: '#0f1419', borderRadius: '6px', marginBottom: '15px' }}>
              <div style={{ fontSize: '12px', opacity: 0.7 }}>Volume Momentum</div>
              <div style={{ fontSize: '14px', fontWeight: 'bold' }}>
                {(diagnostics.volume_momentum.acceleration * 100).toFixed(1)}% acceleration
                <span style={{ marginLeft: '10px', color: diagnostics.volume_momentum.strength === 'strong' ? '#22c55e' : '#facc15' }}>
                  ({diagnostics.volume_momentum.strength})
                </span>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
            <button
              onClick={handleRecordWin}
              style={{
                padding: '10px 16px',
                background: '#22c55e',
                color: '#000',
                border: 'none',
                borderRadius: '4px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              ✓ Record Win
            </button>
            <button
              onClick={handleRecordLoss}
              style={{
                padding: '10px 16px',
                background: '#f97316',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              ✗ Record Loss
            </button>
            <button
              onClick={handleReset}
              style={{
                padding: '10px 16px',
                background: '#94a3b8',
                color: '#000',
                border: 'none',
                borderRadius: '4px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              ⟳ Reset
            </button>
          </div>
        </div>
      )}

      {/* Info Box */}
      <div style={{ background: '#1e293b', padding: '15px', borderRadius: '8px', border: '1px solid #475569', fontSize: '12px' }}>
        <h4 style={{ margin: '0 0 10px 0' }}>ℹ️ How it Works</h4>
        <ul style={{ margin: 0, paddingLeft: '20px', lineHeight: '1.6' }}>
          <li><strong>ELITE (90%+):</strong> Can survive 3 consecutive losses</li>
          <li><strong>HIGH (80-90%):</strong> Can survive 2 consecutive losses</li>
          <li><strong>MEDIUM (75-80%):</strong> Can survive 1 consecutive loss</li>
          <li><strong>CAUTION (65-75%):</strong> No consecutive losses allowed</li>
          <li><strong>LOW (&lt;65%):</strong> All signals blocked</li>
          <li><strong>Circuit Breaker:</strong> Activates after 3 global consecutive losses</li>
        </ul>
      </div>
    </div>
  );
};

export default SmartFilterDemo;