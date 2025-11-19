import React, { useEffect, useState, useRef } from 'react';
import { trustedSignalDataService } from '../services';

/**
 * SmartFilterV2Demo
 * Real-time visualization of Phase 2 enhancements:
 * - Bayesian performance weighting (recency bias)
 * - Exchange-specific performance tracking
 * - Momentum confluence detection
 * - Time-of-day statistics
 */

const SmartFilterV2Demo = () => {
  const [diagnostics, setDiagnostics] = useState({});
  const [selectedSymbol, setSelectedSymbol] = useState('BTCUSDT');
  const [refreshing, setRefreshing] = useState(false);
  const updateIntervalRef = useRef(null);

  useEffect(() => {
    const updateDiagnostics = () => {
      try {
        const smartFilter = trustedSignalDataService.smartFilter;
        if (!smartFilter || !smartFilter.getDiagnostics) {
          console.warn('SmartSignalFilterV2 not available');
          return;
        }

        const diags = smartFilter.getDiagnostics(selectedSymbol);
        setDiagnostics(diags);
      } catch (err) {
        console.error('Error fetching diagnostics:', err);
      }
    };

    updateDiagnostics();
    updateIntervalRef.current = setInterval(updateDiagnostics, 5000); // Update every 5s

    return () => {
      if (updateIntervalRef.current) {
        clearInterval(updateIntervalRef.current);
      }
    };
  }, [selectedSymbol]);

  const recordOutcome = (won) => {
    try {
      const smartFilter = trustedSignalDataService.smartFilter;
      smartFilter.recordTradeOutcome(selectedSymbol, won, { exchange: 'demo' });
      setRefreshing(true);
      setTimeout(() => setRefreshing(false), 500);
    } catch (err) {
      console.error('Error recording outcome:', err);
    }
  };

  const reset = () => {
    try {
      const smartFilter = trustedSignalDataService.smartFilter;
      smartFilter.resetFilterSession();
      setRefreshing(true);
      setTimeout(() => setRefreshing(false), 500);
    } catch (err) {
      console.error('Error resetting:', err);
    }
  };

  if (!diagnostics || !diagnostics.sessionStats) {
    return (
      <div style={{
        padding: '20px',
        background: 'rgba(8, 15, 30, 0.8)',
        borderRadius: '12px',
        color: '#e2e8f0',
        border: '1px solid rgba(71, 85, 105, 0.3)'
      }}>
        Loading Phase 2 diagnostics...
      </div>
    );
  }

  const stats = diagnostics.sessionStats;
  const bayesianStr = (parseFloat(diagnostics.bayesianWinRate) || 0).toFixed(1);
  const exchangeStr = (parseFloat(diagnostics.exchangeWinRate) || 0).toFixed(1);
  const momentumStr = diagnostics.priceMomentum || '0.00%';
  const volumeStr = diagnostics.volumeAcceleration || '1.00x';
  const timeStats = diagnostics.timeOfDayStats || {};

  return (
    <div style={{
      background: 'rgba(8, 15, 30, 0.9)',
      borderRadius: '18px',
      padding: '24px',
      border: '1px solid rgba(71, 85, 105, 0.3)',
      color: '#e2e8f0',
      boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.5)',
      opacity: refreshing ? 0.7 : 1,
      transition: 'opacity 200ms'
    }}>
      {/* Title */}
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{
          margin: 0,
          fontSize: '20px',
          fontWeight: 700,
          color: '#38bdf8',
          marginBottom: '8px'
        }}>
          🚀 Smart Signal Filter V2 (Phase 2)
        </h2>
        <p style={{
          margin: 0,
          fontSize: '12px',
          color: '#94a3b8',
          opacity: 0.8
        }}>
          Real-time Bayesian Performance Weighting & Momentum Enhancement
        </p>
      </div>

      {/* Symbol Selector */}
      <div style={{ marginBottom: '20px' }}>
        <label style={{
          fontSize: '12px',
          fontWeight: 600,
          color: '#94a3b8',
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          marginBottom: '8px',
          display: 'block'
        }}>
          Select Symbol:
        </label>
        <select
          value={selectedSymbol}
          onChange={(e) => setSelectedSymbol(e.target.value)}
          style={{
            padding: '10px 12px',
            background: 'rgba(30, 41, 59, 0.6)',
            border: '1px solid rgba(71, 85, 105, 0.3)',
            color: '#e2e8f0',
            borderRadius: '6px',
            fontSize: '14px',
            cursor: 'pointer',
            width: '100%'
          }}
        >
          <option value="BTCUSDT">BTCUSDT</option>
          <option value="ETHUSDT">ETHUSDT</option>
          <option value="BNBUSDT">BNBUSDT</option>
          <option value="SOLUSDT">SOLUSDT</option>
          <option value="XRPUSDT">XRPUSDT</option>
        </select>
      </div>

      {/* Core Metrics Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '16px',
        marginBottom: '24px'
      }}>
        {/* Win Rate */}
        <div style={{
          background: 'rgba(30, 41, 59, 0.4)',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Win/Loss
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: '#22c55e', marginBottom: '4px' }}>
            {stats.wins}/{stats.losses}
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>
            Total: {stats.wins + stats.losses} trades
          </div>
        </div>

        {/* Bayesian Win Rate */}
        <div style={{
          background: 'rgba(30, 41, 59, 0.4)',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            📊 Bayesian (3x Recency)
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: '#f97316', marginBottom: '4px' }}>
            {bayesianStr}%
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>
            Recent trades weighted 3x
          </div>
        </div>

        {/* Exchange Performance */}
        <div style={{
          background: 'rgba(30, 41, 59, 0.4)',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            🏪 Exchange Consensus
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: '#38bdf8', marginBottom: '4px' }}>
            {exchangeStr}%
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>
            {diagnostics.exchange}
          </div>
        </div>

        {/* Tier */}
        <div style={{
          background: 'rgba(30, 41, 59, 0.4)',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Performance Tier
          </div>
          <div style={{
            fontSize: '18px',
            fontWeight: 700,
            marginBottom: '4px',
            color: stats.performance_tier === 'ELITE' ? '#22c55e' : 
                   stats.performance_tier === 'HIGH' ? '#84cc16' : 
                   stats.performance_tier === 'MEDIUM' ? '#facc15' : '#f97316'
          }}>
            {stats.performance_tier}
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>
            Based on Bayesian rate
          </div>
        </div>

        {/* Price Momentum */}
        <div style={{
          background: 'rgba(30, 41, 59, 0.4)',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            📈 Price Momentum
          </div>
          <div style={{
            fontSize: '22px',
            fontWeight: 700,
            marginBottom: '4px',
            color: diagnostics.priceMomentum && diagnostics.priceMomentum.includes('-') ? '#f97316' : '#22c55e'
          }}>
            {momentumStr}
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>
            {diagnostics.momentumStrength}
          </div>
        </div>

        {/* Volume Acceleration */}
        <div style={{
          background: 'rgba(30, 41, 59, 0.4)',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            📊 Volume Acceleration
          </div>
          <div style={{
            fontSize: '22px',
            fontWeight: 700,
            marginBottom: '4px',
            color: parseFloat(volumeStr) > 1.5 ? '#22c55e' : '#94a3b8'
          }}>
            {volumeStr}
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>
            vs 10-period avg
          </div>
        </div>
      </div>

      {/* Time-of-Day Stats */}
      {Object.keys(timeStats).length > 0 && (
        <div style={{ marginBottom: '24px' }}>
          <h3 style={{
            fontSize: '14px',
            fontWeight: 600,
            color: '#38bdf8',
            margin: '0 0 12px 0',
            textTransform: 'uppercase',
            letterSpacing: '0.06em'
          }}>
            ⏰ Time-of-Day Performance (UTC)
          </h3>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
            gap: '8px'
          }}>
            {Object.entries(timeStats)
              .sort(([hourA], [hourB]) => parseInt(hourA) - parseInt(hourB))
              .map(([hour, data]) => (
                <div
                  key={hour}
                  style={{
                    background: 'rgba(30, 41, 59, 0.3)',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    border: `1px solid rgba(71, 85, 105, 0.2)`,
                    color: (data.winRate || 0.5) > 0.65 ? '#22c55e' : 
                           (data.winRate || 0.5) > 0.5 ? '#facc15' : '#f97316'
                  }}
                >
                  <div style={{ fontWeight: 600 }}>{String(hour).padStart(2, '0')}:00</div>
                  <div>{((data.winRate || 0.5) * 100).toFixed(0)}%</div>
                  <div style={{ color: '#94a3b8', fontSize: '10px' }}>({data.trades} trades)</div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Control Buttons */}
      <div style={{
        display: 'flex',
        gap: '12px',
        flexWrap: 'wrap'
      }}>
        <button
          onClick={() => recordOutcome(true)}
          style={{
            padding: '10px 16px',
            background: 'rgba(34, 197, 94, 0.2)',
            border: '1px solid rgba(34, 197, 94, 0.5)',
            color: '#22c55e',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '13px',
            fontWeight: 600,
            transition: 'all 200ms',
            flex: '1'
          }}
          onMouseOver={(e) => {
            e.target.style.background = 'rgba(34, 197, 94, 0.3)';
          }}
          onMouseOut={(e) => {
            e.target.style.background = 'rgba(34, 197, 94, 0.2)';
          }}
        >
          ✅ Record Win
        </button>

        <button
          onClick={() => recordOutcome(false)}
          style={{
            padding: '10px 16px',
            background: 'rgba(249, 115, 22, 0.2)',
            border: '1px solid rgba(249, 115, 22, 0.5)',
            color: '#f97316',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '13px',
            fontWeight: 600,
            transition: 'all 200ms',
            flex: '1'
          }}
          onMouseOver={(e) => {
            e.target.style.background = 'rgba(249, 115, 22, 0.3)';
          }}
          onMouseOut={(e) => {
            e.target.style.background = 'rgba(249, 115, 22, 0.2)';
          }}
        >
          ❌ Record Loss
        </button>

        <button
          onClick={reset}
          style={{
            padding: '10px 16px',
            background: 'rgba(148, 163, 184, 0.15)',
            border: '1px solid rgba(148, 163, 184, 0.3)',
            color: '#94a3b8',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '13px',
            fontWeight: 600,
            transition: 'all 200ms',
            flex: '1'
          }}
          onMouseOver={(e) => {
            e.target.style.background = 'rgba(148, 163, 184, 0.25)';
          }}
          onMouseOut={(e) => {
            e.target.style.background = 'rgba(148, 163, 184, 0.15)';
          }}
        >
          🔄 Reset Session
        </button>
      </div>

      {/* Info Box */}
      <div style={{
        marginTop: '16px',
        padding: '12px 14px',
        background: 'rgba(14, 165, 233, 0.1)',
        border: '1px solid rgba(14, 165, 233, 0.3)',
        borderRadius: '6px',
        fontSize: '12px',
        color: '#94a3b8',
        lineHeight: '1.5'
      }}>
        <strong style={{ color: '#38bdf8' }}>💡 Phase 2 Features:</strong><br/>
        • <strong>Bayesian Learning:</strong> Recent trades weighted 3x more than older ones<br/>
        • <strong>Exchange Tracking:</strong> Per-exchange performance consensus<br/>
        • <strong>Momentum Confluence:</strong> Combines price + volume for signal confirmation<br/>
        • <strong>Time-of-Day Analysis:</strong> Shows which hours are most profitable
      </div>
    </div>
  );
};

export default SmartFilterV2Demo;