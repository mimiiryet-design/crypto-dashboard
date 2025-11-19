import React, { useMemo, memo, useCallback } from 'react';
import PropTypes from 'prop-types';

const SignalHistoryItem = memo(({ signal, expiresAt, now, onSignalClick }) => {
  const confidence = signal?.confidence ?? 0;
  const confidencePercent = (confidence * 100).toFixed(1);
  const remainingMs = Math.max(0, expiresAt - now);
  const isExpired = remainingMs <= 0;
  const isExpiringSoon = remainingMs <= 2 * 60 * 1000; // 2 minutes

  const formatCountdown = (ms) => {
    if (ms <= 0) return 'Expired';
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const remainderMins = minutes % 60;
      return `${hours}h ${String(remainderMins).padStart(2, '0')}m`;
    }
    return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
  };

  let directionLabel = 'HOLD';
  let directionColor = '#94a3b8';

  if (signal?.direction) {
    directionLabel = signal.direction.toLowerCase() === 'sell' ? '📉 SELL' : '📈 BUY';
    directionColor = signal.direction.toLowerCase() === 'sell' ? '#f97316' : '#22c55e';
  } else {
    directionLabel = confidence >= 0.85 ? '📈 BUY' : '📉 SELL';
    directionColor = confidence >= 0.85 ? '#22c55e' : '#f97316';
  }

  if (isExpired) return null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSignalClick(signal)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSignalClick(signal);
      }}
      style={{
        padding: '12px 14px',
        borderRadius: '8px',
        background: isExpiringSoon ? 'rgba(248, 113, 113, 0.06)' : 'rgba(30, 41, 59, 0.5)',
        border: isExpiringSoon ? '1px solid rgba(248, 113, 113, 0.3)' : '1px solid rgba(71, 85, 105, 0.25)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        cursor: 'pointer',
        transition: 'all 200ms ease',
        marginBottom: '8px',
        flex: '0 0 auto'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = isExpiringSoon
          ? 'rgba(248, 113, 113, 0.1)'
          : 'rgba(71, 85, 105, 0.1)';
        e.currentTarget.style.borderColor = isExpiringSoon
          ? 'rgba(248, 113, 113, 0.5)'
          : 'rgba(56, 189, 248, 0.5)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = isExpiringSoon
          ? 'rgba(248, 113, 113, 0.06)'
          : 'rgba(30, 41, 59, 0.5)';
        e.currentTarget.style.borderColor = isExpiringSoon
          ? 'rgba(248, 113, 113, 0.3)'
          : 'rgba(71, 85, 105, 0.25)';
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: '18px',
            fontWeight: 800,
            color: directionColor,
            minWidth: '50px',
            textAlign: 'center'
          }}
        >
          {signal?.symbol}
        </div>
        <div
          style={{
            padding: '4px 10px',
            borderRadius: '6px',
            background: directionColor + '20',
            color: directionColor,
            fontWeight: 600,
            fontSize: '11px',
            whiteSpace: 'nowrap'
          }}
        >
          {directionLabel}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: '150px', justifyContent: 'flex-end', flexShrink: 0 }}>
        <div
          style={{
            padding: '4px 8px',
            borderRadius: '4px',
            background: confidence >= 0.85 ? 'rgba(34, 197, 94, 0.12)' : confidence >= 0.70 ? 'rgba(56, 189, 248, 0.12)' : 'rgba(250, 204, 21, 0.12)',
            color: confidence >= 0.85 ? '#22c55e' : confidence >= 0.70 ? '#38bdf8' : '#facc15',
            fontWeight: 600,
            fontSize: '11px'
          }}
        >
          {confidencePercent}%
        </div>

        <div
          style={{
            fontFamily: 'monospace',
            fontWeight: 600,
            fontSize: '11px',
            color: isExpiringSoon ? '#f87171' : '#22c55e',
            minWidth: '55px',
            textAlign: 'right'
          }}
        >
          {formatCountdown(remainingMs)}
        </div>
      </div>
    </div>
  );
});

SignalHistoryItem.displayName = 'SignalHistoryItem';

SignalHistoryItem.propTypes = {
  signal: PropTypes.shape({
    symbol: PropTypes.string.isRequired,
    confidence: PropTypes.number.isRequired,
    direction: PropTypes.string
  }).isRequired,
  expiresAt: PropTypes.number.isRequired,
  now: PropTypes.number.isRequired,
  onSignalClick: PropTypes.func.isRequired
};

const SignalHistoryPopup = ({
  isOpen,
  onClose,
  signals,
  now,
  onSignalClick
}) => {
  // Filter signals with confidence >= 65% and sort so newest appear last
  const filteredSignals = useMemo(() => {
    if (!signals || signals.length === 0) return [];

    return signals
      .filter(({ signal, expiresAt }) => {
        const confidence = signal?.confidence ?? 0;
        const remainingMs = Math.max(0, expiresAt - now);
        return confidence >= 0.65 && remainingMs > 0;
      })
      .sort((a, b) => a.emittedAt - b.emittedAt); // Oldest first, newest last
  }, [signals, now]);

  const handleSignalClick = useCallback(
    (signal) => {
      onSignalClick?.(signal);
    },
    [onSignalClick]
  );

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9998,
        padding: '20px',
        backdropFilter: 'blur(2px)'
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'rgba(8, 15, 30, 0.95)',
          borderRadius: '16px',
          border: '1px solid rgba(71, 85, 105, 0.3)',
          maxWidth: '600px',
          width: '100%',
          maxHeight: '80vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 60px -15px rgba(0, 0, 0, 0.8)',
          position: 'relative'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid rgba(71, 85, 105, 0.25)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexShrink: 0
          }}
        >
          <div>
            <h2
              style={{
                fontSize: '18px',
                fontWeight: 800,
                color: '#f8fafc',
                margin: 0,
                marginBottom: '4px'
              }}
            >
              📊 Signal History
            </h2>
            <p
              style={{
                fontSize: '12px',
                color: '#94a3b8',
                margin: 0,
                opacity: 0.8
              }}
            >
              Signals with 65%+ confidence (newest at bottom)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid rgba(248, 113, 113, 0.4)',
              background: 'rgba(248, 113, 113, 0.1)',
              color: '#f87171',
              fontWeight: 600,
              fontSize: '14px',
              cursor: 'pointer',
              transition: 'all 200ms ease'
            }}
            onMouseEnter={(e) => {
              e.target.style.background = 'rgba(248, 113, 113, 0.15)';
            }}
            onMouseLeave={(e) => {
              e.target.style.background = 'rgba(248, 113, 113, 0.1)';
            }}
          >
            ✕ Close
          </button>
        </div>

        {/* Content */}
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            padding: '16px 24px',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          {filteredSignals.length === 0 ? (
            <div
              style={{
                padding: '32px 24px',
                textAlign: 'center',
                color: 'rgba(226, 232, 240, 0.6)',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 1
              }}
            >
              <div>
                <div style={{ fontSize: '28px', marginBottom: '8px' }}>🔍</div>
                <div style={{ fontWeight: 600, marginBottom: '4px' }}>No signals available</div>
                <div style={{ fontSize: '12px', opacity: 0.8 }}>
                  Waiting for signals with 65%+ confidence
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0'
              }}
            >
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#94a3b8',
                  marginBottom: '12px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em'
                }}
              >
                Active Signals: {filteredSignals.length}
              </div>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0'
                }}
              >
                {filteredSignals.map((entry, idx) => (
                  <SignalHistoryItem
                    key={`${entry.signal?.symbol}-${entry.emittedAt}-${idx}`}
                    signal={entry.signal}
                    expiresAt={entry.expiresAt}
                    now={now}
                    onSignalClick={handleSignalClick}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Stats */}
        {filteredSignals.length > 0 && (
          <div
            style={{
              padding: '12px 24px',
              borderTop: '1px solid rgba(71, 85, 105, 0.15)',
              background: 'rgba(30, 41, 59, 0.3)',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '12px',
              fontSize: '12px',
              flexShrink: 0
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '2px' }}>Total</div>
              <div style={{ color: '#38bdf8', fontWeight: 700 }}>{filteredSignals.length}</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '2px' }}>Avg Confidence</div>
              <div style={{ color: '#22c55e', fontWeight: 700 }}>
                {(
                  (filteredSignals.reduce((sum, entry) => sum + (entry.signal?.confidence ?? 0), 0) /
                    filteredSignals.length) *
                  100
                ).toFixed(1)}
                %
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '2px' }}>Avg Remaining</div>
              <div style={{ color: '#facc15', fontWeight: 700 }}>
                {(() => {
                  const avgMs =
                    filteredSignals.reduce((sum, entry) => {
                      return sum + Math.max(0, entry.expiresAt - now);
                    }, 0) / filteredSignals.length;
                  const mins = Math.floor(avgMs / 60000);
                  return `${mins}m`;
                })()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

SignalHistoryPopup.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  signals: PropTypes.arrayOf(
    PropTypes.shape({
      signal: PropTypes.object.isRequired,
      expiresAt: PropTypes.number.isRequired,
      emittedAt: PropTypes.number.isRequired,
      key: PropTypes.string
    })
  ).isRequired,
  now: PropTypes.number.isRequired,
  onSignalClick: PropTypes.func.isRequired
};

export default SignalHistoryPopup;