import React, { useEffect, useMemo, useState, useRef } from 'react';
import PropTypes from 'prop-types';

const ROTATION_INTERVAL_MS = 20 * 60 * 1000; // 20 minutes
const SIGNAL_EXPIRATION_MS = 1 * 60 * 1000; // 1 minute expiration
const STOP_TRADING_SOON_THRESHOLD_MS = 10 * 1000; // 10 seconds warning
const MAX_TRADE_WINDOW_MINUTES = 30;
const MIN_TRADE_WINDOW_MINUTES = 1;

const CardContainer = {
  background: 'rgba(15, 23, 42, 0.85)',
  borderRadius: '16px',
  padding: '20px',
  border: '1px solid rgba(148, 163, 184, 0.25)',
  color: '#e2e8f0',
  boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.45)'
};

const formatCountdown = (milliseconds) => {
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
    return '0m 00s';
  }

  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainderMinutes = minutes % 60;
    return `${hours}h ${String(remainderMinutes).padStart(2, '0')}m`;
  }

  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
};

const getDirectionStyle = (signal) => {
  if (signal?.direction) {
    return signal.direction.toLowerCase() === 'sell'
      ? { color: '#f97316', bgColor: 'rgba(249, 115, 22, 0.12)', label: 'SELL' }
      : { color: '#22c55e', bgColor: 'rgba(34, 197, 94, 0.12)', label: 'BUY' };
  }

  const defaultDirection = signal?.confidence >= 0.95 ? 'buy' : 'sell';
  return defaultDirection === 'sell'
    ? { color: '#f97316', bgColor: 'rgba(249, 115, 22, 0.12)', label: 'SELL' }
    : { color: '#22c55e', bgColor: 'rgba(34, 197, 94, 0.12)', label: 'BUY' };
};

const buildSignalMeta = (signal) => {
  const emittedAt = signal.lastEmission
    ? typeof signal.lastEmission === 'number'
      ? signal.lastEmission
      : new Date(signal.lastEmission).getTime()
    : Date.now();

  // Use fixed 1 minute expiration for all signals
  const expiresAt = emittedAt + SIGNAL_EXPIRATION_MS;

  return {
    key: `${signal.symbol}-${emittedAt}`,
    signal,
    emittedAt,
    expiresAt,
    durationMinutes: 1
  };
};

const SignalRow = ({ entry, now, onTrade }) => {
  if (!entry) return null;

  const { signal, expiresAt } = entry;
  const remainingMs = Math.max(0, expiresAt - now);
  const shouldStopSoon = remainingMs <= STOP_TRADING_SOON_THRESHOLD_MS;
  const isExpired = remainingMs <= 0;

  if (isExpired) return null;

  const winRate = signal.winRate ?? signal.confidence ?? 0;
  const winRatePercent = Math.round(winRate * 100);

  if (winRatePercent < 100) {
    return null;
  }

  const directionStyle = getDirectionStyle(signal);
  const confidence = (winRatePercent / 100).toFixed(2);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '0.8fr 1fr 0.8fr 1fr 1.2fr 1fr',
        gap: '12px',
        padding: '12px 16px',
        borderBottom: '1px solid rgba(148, 163, 184, 0.1)',
        alignItems: 'center',
        background: shouldStopSoon ? 'rgba(248, 113, 113, 0.08)' : 'rgba(15, 23, 42, 0.55)',
        fontSize: '13px',
        transition: 'background 300ms ease'
      }}
    >
      {/* Symbol */}
      <div style={{ fontWeight: 700, color: '#f8fafc' }}>
        {signal.symbol}
      </div>

      {/* Direction & Strength */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <span
          style={{
            padding: '4px 10px',
            borderRadius: '6px',
            background: directionStyle.bgColor,
            color: directionStyle.color,
            fontWeight: 700,
            fontSize: '11px',
            letterSpacing: '0.06em'
          }}
        >
          {directionStyle.label}
        </span>
        <span style={{ opacity: 0.8 }}>
          {(signal.strength ?? 0).toFixed(2)}
        </span>
      </div>

      {/* Win Rate */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
        <div
          style={{
            width: '24px',
            height: '24px',
            borderRadius: '50%',
            background: winRatePercent >= 70 ? '#22c55e' : winRatePercent >= 55 ? '#facc15' : '#38bdf8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '10px',
            fontWeight: 700,
            color: '#0f172a'
          }}
        >
          {winRatePercent}
        </div>
        <span style={{ opacity: 0.75 }}>%</span>
      </div>

      {/* EWMA Price */}
      <div style={{ opacity: 0.8 }}>
        ${(signal.ewmaPrice ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
      </div>

      {/* Countdown */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          alignItems: 'center',
          padding: '6px 10px',
          borderRadius: '8px',
          background: shouldStopSoon ? 'rgba(248, 113, 113, 0.15)' : 'rgba(14, 165, 233, 0.12)',
          color: shouldStopSoon ? '#f87171' : '#38bdf8',
          fontWeight: 600,
          fontSize: '12px',
          letterSpacing: '0.02em'
        }}
      >
        <span>⏱</span>
        <span>{formatCountdown(remainingMs)}</span>
      </div>

      {/* Trade Button */}
      <button
        type="button"
        onClick={() => onTrade(signal.symbol, directionStyle.label.toLowerCase() === 'sell' ? 'sell' : 'buy')}
        style={{
          padding: '8px 12px',
          borderRadius: '8px',
          border: 'none',
          background: directionStyle.color,
          color: '#0f172a',
          fontWeight: 700,
          fontSize: '11px',
          cursor: 'pointer',
          letterSpacing: '0.05em',
          transition: 'all 200ms ease',
          opacity: shouldStopSoon ? 0.6 : 1,
          textTransform: 'uppercase'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.opacity = shouldStopSoon ? '0.6' : '0.85';
          e.currentTarget.style.transform = 'scale(1.05)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.opacity = shouldStopSoon ? '0.6' : '1';
          e.currentTarget.style.transform = 'scale(1)';
        }}
        disabled={shouldStopSoon}
      >
        {directionStyle.label}
      </button>
    </div>
  );
};

SignalRow.propTypes = {
  entry: PropTypes.shape({
    signal: PropTypes.object.isRequired,
    expiresAt: PropTypes.number.isRequired
  }),
  now: PropTypes.number.isRequired,
  onTrade: PropTypes.func.isRequired
};

const SignalListPanel = ({
  service,
  tradingService,
  maxVisible = 5,
  isOpen = true,
  onClose = () => {}
}) => {
  const [payload, setPayload] = useState(service?.buildPayload?.() ?? null);
  const [now, setNow] = useState(Date.now());
  const [autoScroll, setAutoScroll] = useState(true);
  const [rotationIndex, setRotationIndex] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const listRef = useRef(null);
  const lastScrollRef = useRef(0);

  useEffect(() => {
    if (!service) return () => {};

    const unsubscribeSignals = service.subscribe((nextPayload) => {
      setPayload(nextPayload);
      // Enable auto-scroll when new signals arrive
      setAutoScroll(true);
    });

    service.start?.();

    return () => {
      unsubscribeSignals?.();
      service.stop?.();
    };
  }, [service]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  // Rotation timer for carousel (every 2 minutes)
  useEffect(() => {
    const rotationTimer = setInterval(() => {
      setRotationIndex((prev) => prev + 1);
    }, ROTATION_INTERVAL_MS); // 2 minutes

    return () => clearInterval(rotationTimer);
  }, []);

  const allSignals = useMemo(() => {
    if (!payload?.signals) return [];

    return payload.signals
      .map(buildSignalMeta)
      .filter((entry) => entry.signal && entry.signal.winRate >= 1.0)
      .filter((entry) => entry.durationMinutes <= MAX_TRADE_WINDOW_MINUTES)
      .filter((entry) => entry.expiresAt > now)
      .sort((a, b) => a.emittedAt - b.emittedAt) // Oldest at top, newest at bottom
      .slice(0, maxVisible);
  }, [payload, now, maxVisible]);

  // Rotated signals carousel (3 signals, rotate every 2 minutes)
  const rotatedSignals = useMemo(() => {
    if (allSignals.length === 0) return [];

    const startIndex = (rotationIndex * 3) % allSignals.length;
    const signals = [];

    for (let i = 0; i < 3; i += 1) {
      const idx = (startIndex + i) % allSignals.length;
      signals.push(allSignals[idx]);
    }

    return signals;
  }, [allSignals, rotationIndex]);

  // Auto-scroll to bottom when new signals arrive (new signals are at bottom now)
  useEffect(() => {
    if (autoScroll && listRef.current) {
      const timer = setTimeout(() => {
        if (listRef.current) {
          listRef.current.scrollTop = listRef.current.scrollHeight;
        }
      }, 50);
      return () => clearTimeout(timer);
    }
    return () => {};
  }, [autoScroll, allSignals.length]);

  const handleScroll = (e) => {
    const target = e.currentTarget;
    const isAtBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 50;
    const now = Date.now();

    // Disable auto-scroll if user scrolls up
    if (target.scrollTop < lastScrollRef.current - 10) {
      setAutoScroll(false);
    } else if (isAtBottom) {
      setAutoScroll(true);
    }

    lastScrollRef.current = target.scrollTop;
  };

  const handleTrade = async (symbol, side) => {
    try {
      await tradingService?.placeMarketOrder({
        exchange: 'binance',
        symbol,
        side,
        quantity: 0.01
      });
    } catch (error) {
      console.warn('SignalListPanel trade dispatch error', error);
      if (typeof alert === 'function') {
        alert(`Unable to submit ${side.toUpperCase()} order for ${symbol}: ${error.message ?? error}`);
      }
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      // Trigger service refresh
      const nextPayload = service?.buildPayload?.();
      if (nextPayload) {
        setPayload(nextPayload);
      }
      // Enable auto-scroll when refreshing
      setAutoScroll(true);
    } catch (error) {
      console.warn('SignalListPanel refresh error', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Modal Overlay */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          zIndex: 999,
          backdropFilter: 'blur(2px)'
        }}
        onClick={onClose}
        role="button"
        tabIndex={-1}
      />

      {/* Modal Window */}
      <div
        style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 'min(90vw, 900px)',
          height: 'min(90vh, 700px)',
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1px solid rgba(148, 163, 184, 0.3)',
          borderRadius: '16px',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 1000,
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.8)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '20px',
          borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
          background: 'rgba(30, 41, 59, 0.6)'
        }}>
          <div>
            <div style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc' }}>
              📋 Signal List
            </div>
            <div style={{ fontSize: '13px', opacity: 0.65, marginTop: '2px' }}>
              Real-time countdown · {allSignals.length} active signals
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                background: 'rgba(59, 130, 246, 0.1)',
                color: '#3b82f6',
                fontWeight: 600,
                fontSize: '12px',
                cursor: isRefreshing ? 'not-allowed' : 'pointer',
                letterSpacing: '0.04em',
                transition: 'all 200ms ease',
                opacity: isRefreshing ? 0.6 : 1
              }}
              onMouseEnter={(e) => {
                if (!isRefreshing) {
                  e.currentTarget.style.background = 'rgba(59, 130, 246, 0.2)';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)';
              }}
            >
              {isRefreshing ? '⟳ Refreshing...' : '⟳ Refresh'}
            </button>
            <button
              type="button"
              onClick={() => setAutoScroll(!autoScroll)}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(148, 163, 184, 0.3)',
                background: autoScroll ? 'rgba(34, 197, 94, 0.15)' : 'rgba(148, 163, 184, 0.1)',
                color: autoScroll ? '#22c55e' : '#94a3b8',
                fontWeight: 600,
                fontSize: '12px',
                cursor: 'pointer',
                letterSpacing: '0.04em',
                transition: 'all 200ms ease'
              }}
            >
              {autoScroll ? '📍 Auto Scroll' : '⤓ Manual'}
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(248, 113, 113, 0.3)',
                background: 'rgba(248, 113, 113, 0.1)',
                color: '#f87171',
                fontWeight: 600,
                fontSize: '12px',
                cursor: 'pointer',
                letterSpacing: '0.04em',
                transition: 'all 200ms ease'
              }}
            >
              ✕ Close
            </button>
          </div>
        </div>

        {/* Column Headers */}
        {allSignals.length > 0 && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '0.8fr 1fr 0.8fr 1fr 1.2fr 1fr',
              gap: '12px',
              padding: '12px 16px',
              background: 'rgba(30, 41, 59, 0.5)',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#94a3b8',
              borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
              flexShrink: 0
            }}
          >
            <span>Symbol</span>
            <span>Direction</span>
            <span>Confidence</span>
            <span>Price</span>
            <span>Countdown</span>
            <span>Action</span>
          </div>
        )}

        {/* Signals List */}
        <div
          ref={listRef}
          onScroll={handleScroll}
          style={{
            flex: 1,
            background: 'rgba(15, 23, 42, 0.5)',
            overflowY: 'auto',
            overflowX: 'hidden'
          }}
        >
          {allSignals.length === 0 ? (
            <div
              style={{
                padding: '60px 20px',
                textAlign: 'center',
                color: 'rgba(226, 232, 240, 0.65)',
                fontSize: '14px'
              }}
            >
              No active signals at the moment
            </div>
          ) : (
            allSignals.map((entry) => (
              <SignalRow
                key={entry.key}
                entry={entry}
                now={now}
                onTrade={handleTrade}
              />
            ))
          )}
        </div>

        {/* Scroll Indicator */}
        {allSignals.length > 0 && !autoScroll && (
          <div
            style={{
              padding: '10px 16px',
              borderTop: '1px solid rgba(148, 163, 184, 0.2)',
              background: 'rgba(14, 165, 233, 0.12)',
              color: '#38bdf8',
              fontSize: '12px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 200ms ease',
              flexShrink: 0
            }}
            onClick={() => {
              setAutoScroll(true);
              if (listRef.current) {
                listRef.current.scrollTop = listRef.current.scrollHeight;
              }
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setAutoScroll(true);
                if (listRef.current) {
                  listRef.current.scrollTop = listRef.current.scrollHeight;
                }
              }
            }}
          >
            ↓ New signals below - Click to jump
          </div>
        )}

        {/* Rotated Signals Carousel */}
        <div style={{
          borderTop: '2px solid rgba(148, 163, 184, 0.3)',
          padding: '16px',
          background: 'rgba(30, 41, 59, 0.8)',
          flexShrink: 0
        }}>
          <div style={{
            fontSize: '14px',
            fontWeight: 700,
            color: '#f97316',
            marginBottom: '12px',
            letterSpacing: '0.05em'
          }}>
            🔄 ROTATING CAROUSEL · Every 2 Minutes
          </div>

          {rotatedSignals.length === 0 ? (
            <div style={{ color: 'rgba(226, 232, 240, 0.65)', fontSize: '13px' }}>
              No signals available
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
              {rotatedSignals.map((entry) => {
                const { signal, expiresAt } = entry;
                const remainingMs = Math.max(0, expiresAt - now);
                const shouldStopSoon = remainingMs <= STOP_TRADING_SOON_THRESHOLD_MS;
                const winRate = signal.winRate ?? signal.confidence ?? 0;
                const winRatePercent = Math.round(winRate * 100);
                const directionStyle = getDirectionStyle(signal);

                return (
                  <div
                    key={entry.key}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      background: shouldStopSoon ? 'rgba(248, 113, 113, 0.12)' : 'rgba(14, 165, 233, 0.12)',
                      border: shouldStopSoon ? '1px solid rgba(248, 113, 113, 0.4)' : '1px solid rgba(14, 165, 233, 0.3)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc' }}>
                        {signal.symbol}
                      </span>
                      <span
                        style={{
                          padding: '4px 8px',
                          borderRadius: '4px',
                          background: directionStyle.bgColor,
                          color: directionStyle.color,
                          fontWeight: 700,
                          fontSize: '10px'
                        }}
                      >
                        {directionStyle.label}
                      </span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', opacity: 0.8 }}>
                      <span>Win Rate:</span>
                      <span style={{ fontWeight: 600 }}>{winRatePercent}%</span>
                    </div>

                    <div style={{
                      display: 'flex',
                      gap: '6px',
                      alignItems: 'center',
                      padding: '8px',
                      borderRadius: '6px',
                      background: shouldStopSoon ? 'rgba(248, 113, 113, 0.15)' : 'rgba(56, 189, 248, 0.15)',
                      color: shouldStopSoon ? '#f87171' : '#38bdf8',
                      fontWeight: 600,
                      fontSize: '12px'
                    }}>
                      <span>⏱</span>
                      <span>{formatCountdown(remainingMs)}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleTrade(signal.symbol, directionStyle.label.toLowerCase() === 'sell' ? 'sell' : 'buy')}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: 'none',
                        background: directionStyle.color,
                        color: '#0f172a',
                        fontWeight: 700,
                        fontSize: '10px',
                        cursor: 'pointer',
                        letterSpacing: '0.05em',
                        transition: 'all 200ms ease',
                        opacity: shouldStopSoon ? 0.6 : 1,
                        textTransform: 'uppercase'
                      }}
                      disabled={shouldStopSoon}
                    >
                      {directionStyle.label}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

SignalListPanel.propTypes = {
  service: PropTypes.object,
  tradingService: PropTypes.object,
  maxVisible: PropTypes.number,
  isOpen: PropTypes.bool,
  onClose: PropTypes.func
};

export default SignalListPanel;