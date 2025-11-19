/**
 * Live Signal Monitor Component
 * 
 * Real-time display of all 6 signal types with:
 * - Composite confidence scores
 * - Signal source breakdown
 * - Performance statistics
 * - Execution recommendations
 */

import React, { useState, useEffect } from 'react';
import '../styles/LiveSignalMonitor.css';

export const LiveSignalMonitor = ({ signals = [], stats = null, autoRefresh = true }) => {
  const [displaySignals, setDisplaySignals] = useState([]);
  const [expandedSignal, setExpandedSignal] = useState(null);
  const [filterStrength, setFilterStrength] = useState('all');
  const [sortBy, setSortBy] = useState('priority');

  useEffect(() => {
    if (!signals || signals.length === 0) {
      setDisplaySignals([]);
      return;
    }

    let filtered = [...signals];

    // Apply strength filter
    if (filterStrength !== 'all') {
      filtered = filtered.filter(s => s.strength === filterStrength);
    }

    // Apply sorting
    if (sortBy === 'priority') {
      filtered.sort((a, b) => (b.executionPriority || 0) - (a.executionPriority || 0));
    } else if (sortBy === 'confidence') {
      filtered.sort((a, b) => b.confidence - a.confidence);
    } else if (sortBy === 'newest') {
      filtered.sort((a, b) => b.timestamp - a.timestamp);
    }

    setDisplaySignals(filtered);
  }, [signals, filterStrength, sortBy]);

  const getSignalColor = (direction) => {
    return direction === 'call' ? '#10b981' : '#ef4444';
  };

  const getConfidenceColor = (confidence) => {
    if (confidence > 0.85) return '#059669'; // Dark green
    if (confidence > 0.75) return '#10b981'; // Green
    if (confidence > 0.70) return '#f59e0b'; // Amber
    if (confidence > 0.65) return '#f97316'; // Orange
    return '#dc2626'; // Red
  };

  const getSignalTypeIcon = (type) => {
    const icons = {
      divergence: '⚡',
      breakout: '🔥',
      mean_reversion: '↩️',
      volume_momentum: '📊',
      fibonacci: '📐',
      pivot_point: '🎯',
      composite: '✨'
    };
    return icons[type] || '📌';
  };

  const getQualityBadge = (quality) => {
    const colors = {
      'A+': '#059669',
      'A': '#10b981',
      'B+': '#3b82f6',
      'B': '#60a5fa',
      'B-': '#f59e0b',
      'C': '#f97316',
      'D': '#dc2626'
    };

    return (
      <span
        className="quality-badge"
        style={{
          backgroundColor: colors[quality] || '#6b7280',
          color: 'white',
          padding: '2px 6px',
          borderRadius: '3px',
          fontSize: '11px',
          fontWeight: 'bold'
        }}
      >
        {quality}
      </span>
    );
  };

  const renderSignalRow = (signal, index) => {
    const isExpanded = expandedSignal === signal.id;

    return (
      <div key={signal.id || index} className="signal-row">
        <div className="signal-header" onClick={() => setExpandedSignal(isExpanded ? null : signal.id)}>
          <div className="signal-main-info">
            <span className="signal-type-icon">{getSignalTypeIcon(signal.type)}</span>
            <span className="signal-symbol" style={{ fontWeight: 'bold' }}>
              {signal.symbol || 'N/A'}
            </span>
            <span
              className="signal-direction"
              style={{
                backgroundColor: getSignalColor(signal.direction),
                color: 'white',
                padding: '2px 8px',
                borderRadius: '4px',
                fontSize: '12px',
                fontWeight: 'bold',
                marginLeft: '8px'
              }}
            >
              {signal.direction.toUpperCase()}
            </span>
          </div>

          <div className="signal-metrics">
            <div className="confidence-display">
              <div
                className="confidence-bar"
                style={{
                  backgroundColor: getConfidenceColor(signal.confidence),
                  width: `${signal.confidence * 100}%`,
                  height: '6px',
                  borderRadius: '3px',
                  transition: 'width 0.3s ease'
                }}
              />
              <span className="confidence-text">
                {(signal.confidence * 100).toFixed(1)}%
              </span>
            </div>

            {signal.signalCount && (
              <div className="signal-count">
                <span className="count-badge">{signal.signalCount} sources</span>
              </div>
            )}

            {getQualityBadge(signal.quality)}

            {signal.executionPriority !== undefined && (
              <div className="priority-display" title="Execution Priority">
                🎯 {signal.executionPriority}
              </div>
            )}

            <div className="signal-strength">
              <span
                className="strength-badge"
                style={{
                  backgroundColor:
                    signal.strength === 'very_strong'
                      ? '#059669'
                      : signal.strength === 'strong'
                        ? '#10b981'
                        : signal.strength === 'medium_strong'
                          ? '#3b82f6'
                          : '#f59e0b'
                }}
              >
                {signal.strength.replace(/_/g, ' ')}
              </span>
            </div>
          </div>

          <div className="signal-status">
            {signal.executed ? (
              <span
                className="status-badge executed"
                style={{
                  backgroundColor: signal.result === 'win' ? '#10b981' : '#ef4444'
                }}
              >
                {signal.result === 'win' ? '✅ WIN' : '❌ LOSS'}
              </span>
            ) : signal.filtered ? (
              <span className="status-badge filtered">⏭️ FILTERED</span>
            ) : (
              <span className="status-badge pending">⏳ PENDING</span>
            )}
          </div>
        </div>

        {isExpanded && (
          <div className="signal-details">
            <div className="details-section">
              <h4>Signal Reasoning</h4>
              <p>{signal.reasoning}</p>
            </div>

            {signal.signals && signal.signals.length > 0 && (
              <div className="details-section">
                <h4>Sources ({signal.signals.length})</h4>
                <div className="sources-list">
                  {signal.signals.map((source, idx) => (
                    <div key={idx} className="source-item">
                      <span className="source-type">{getSignalTypeIcon(source.type)} {source.type}</span>
                      <span className="source-confidence">
                        {(source.baseConfidence * 100).toFixed(1)}%
                        {source.adjustedConfidence !== source.baseConfidence && (
                          <span className="adjusted">
                            → {(source.adjustedConfidence * 100).toFixed(1)}%
                          </span>
                        )}
                      </span>
                      <span className="source-trigger">{source.trigger}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {signal.recommendedExpiry && (
              <div className="details-section">
                <h4>Execution Details</h4>
                <div className="execution-details">
                  <div className="detail-item">
                    <span className="detail-label">Recommended Expiry:</span>
                    <span className="detail-value">{signal.recommendedExpiry}</span>
                  </div>
                  {signal.priceData && (
                    <>
                      <div className="detail-item">
                        <span className="detail-label">Current Price:</span>
                        <span className="detail-value">${signal.priceData.current.toFixed(2)}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">24h High/Low:</span>
                        <span className="detail-value">
                          ${signal.priceData.high.toFixed(2)} / ${signal.priceData.low.toFixed(2)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {signal.profitZone && (
              <div className="details-section">
                <h4>Profit Zone</h4>
                <div className="profit-zone">
                  <div className="zone-item">
                    <span>Entry Zone:</span>
                    <span>${signal.profitZone.entryMin.toFixed(2)} - ${signal.profitZone.entryMax.toFixed(2)}</span>
                  </div>
                  <div className="zone-item">
                    <span>Target Zone:</span>
                    <span>${signal.profitZone.targetMin.toFixed(2)} - ${signal.profitZone.targetMax.toFixed(2)}</span>
                  </div>
                  <div className="zone-item">
                    <span>Stop Loss:</span>
                    <span style={{ color: '#ef4444' }}>${signal.profitZone.stopLoss.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            )}

            {signal.filterReason && (
              <div className="filter-reason">
                <strong>Filter Reason:</strong> {signal.filterReason}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="live-signal-monitor">
      <div className="monitor-header">
        <h2>🚀 Live Signal Monitor - IQCent Optimized</h2>

        <div className="monitor-controls">
          <select value={filterStrength} onChange={(e) => setFilterStrength(e.target.value)}>
            <option value="all">All Strengths</option>
            <option value="very_strong">Very Strong</option>
            <option value="strong">Strong</option>
            <option value="medium_strong">Medium-Strong</option>
            <option value="medium">Medium</option>
          </select>

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="priority">Sort by Priority</option>
            <option value="confidence">Sort by Confidence</option>
            <option value="newest">Sort by Newest</option>
          </select>
        </div>
      </div>

      <div className="monitor-stats">
        {stats && (
          <div className="stats-container">
            <div className="stat-item">
              <span className="stat-label">Total Signals:</span>
              <span className="stat-value">{stats.totalGenerated}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Avg Confidence:</span>
              <span className="stat-value">{(stats.avgConfidence * 100).toFixed(1)}%</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Call Win Rate:</span>
              <span className="stat-value" style={{ color: '#10b981' }}>
                {stats.winRateCall}%
              </span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Put Win Rate:</span>
              <span className="stat-value" style={{ color: '#ef4444' }}>
                {stats.winRatePut}%
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="signals-container">
        {displaySignals.length === 0 ? (
          <div className="no-signals">
            <p>No signals generated yet. Waiting for market data...</p>
          </div>
        ) : (
          displaySignals.map((signal, idx) => renderSignalRow(signal, idx))
        )}
      </div>
    </div>
  );
};

export default LiveSignalMonitor;