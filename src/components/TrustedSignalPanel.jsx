import React, { useEffect, useMemo, useState, useRef } from 'react';
import PropTypes from 'prop-types';
import {
  NOTIFICATION_TYPES,
  NOTIFICATION_PRIORITIES
} from '../notifications/NotificationManager';
import { signalHistoryService } from '../services/SignalHistoryService';
import SignalHistoryPopup from './SignalHistoryPopup';
import { convertSymbolToForex } from '../utils/SymbolConverter';

const ROTATION_INTERVAL_MS = 20 * 60 * 1000; // 20 minutes
const STOP_TRADING_SOON_THRESHOLD_MS = 2 * 60 * 1000; // 2 minutes
const ENTRY_DECISION_THRESHOLD_MS = 10 * 1000; // 10 seconds
const MAX_TRADE_WINDOW_MINUTES = 30;
const MIN_TRADE_WINDOW_MINUTES = 1;
const PRIORITY_TRADE_WINDOWS = [1, 2, 20];

const clampNumber = (value, min, max) => Math.min(max, Math.max(min, value));

const deriveRecommendedTradeWindowMinutes = (value) => {
  if (!Number.isFinite(value)) {
    return MIN_TRADE_WINDOW_MINUTES;
  }

  return clampNumber(value, MIN_TRADE_WINDOW_MINUTES, MAX_TRADE_WINDOW_MINUTES);
};

const getTradePriority = (minutes) => {
  if (!Number.isFinite(minutes)) {
    return PRIORITY_TRADE_WINDOWS.length;
  }

  for (let index = 0; index < PRIORITY_TRADE_WINDOWS.length; index += 1) {
    const target = PRIORITY_TRADE_WINDOWS[index];
    const tolerance = target <= 5 ? 0.5 : 1;
    if (Math.abs(minutes - target) <= tolerance) {
      return index;
    }
  }

  return PRIORITY_TRADE_WINDOWS.length;
};

const resolvePriorityMeta = (minutes) => {
  const priorityIndex = getTradePriority(minutes);
  if (priorityIndex < PRIORITY_TRADE_WINDOWS.length) {
    const windowMinutes = PRIORITY_TRADE_WINDOWS[priorityIndex];
    const palette = ['#38bdf8', '#22c55e', '#f97316'];
    return {
      label: `Priority · ${windowMinutes}m`,
      tone: {
        color: palette[priorityIndex] ?? '#38bdf8',
        background: `${palette[priorityIndex] ?? '#38bdf8'}22`
      },
      index: priorityIndex
    };
  }

  return {
    label: 'Standard · <=30m',
    tone: {
      color: '#94a3b8',
      background: 'rgba(148, 163, 184, 0.18)'
    },
    index: PRIORITY_TRADE_WINDOWS.length
  };
};

const resolveDurationInfo = (signal) => {
  let rawMinutes;

  const explicitMinutes = [
    signal?.recommendedDurationMinutes,
    signal?.suggestedDurationMinutes,
    signal?.cooperativeWindowMinutes,
    signal?.durationMinutes
  ].find((value) => Number.isFinite(value));

  if (Number.isFinite(explicitMinutes)) {
    rawMinutes = explicitMinutes;
  } else {
    const basis = (signal?.winRate ?? signal?.confidence ?? 0) * MAX_TRADE_WINDOW_MINUTES;
    rawMinutes = Number.isFinite(basis) && basis > 0 ? basis : MIN_TRADE_WINDOW_MINUTES;
  }

  const displayMinutes = clampNumber(rawMinutes, MIN_TRADE_WINDOW_MINUTES, MAX_TRADE_WINDOW_MINUTES);

  return {
    rawMinutes,
    displayMinutes
  };
};

const resolveTimestamp = (value) => {
  if (!value) {
    return Date.now();
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Date.now();
};

const deriveDurationMinutes = (signal) => {
  const { displayMinutes } = resolveDurationInfo(signal);
  return displayMinutes;
};

const buildSignalMeta = (signal) => {
  const emittedAt = resolveTimestamp(signal.lastEmission);
  const { displayMinutes, rawMinutes } = resolveDurationInfo(signal);
  let recommendedDurationMinutes = deriveRecommendedTradeWindowMinutes(displayMinutes);
  
  // ✅ Allow 1-minute trades for signals with confidence > 70%
  // Duration is determined by signal calculation, not forced minimums
  
  const priorityMeta = resolvePriorityMeta(recommendedDurationMinutes);
  const expiresAt = emittedAt + recommendedDurationMinutes * 60000;

  return {
    key: `${signal.symbol}-${emittedAt}`,
    signal: {
      ...signal,
      suggestedDurationMinutes: displayMinutes,
      recommendedDurationMinutes,
      durationMinutes: recommendedDurationMinutes,
      rawDurationMinutes: rawMinutes,
      priorityMeta
    },
    emittedAt,
    expiresAt,
    durationMinutes: recommendedDurationMinutes,
    recommendedDurationMinutes,
    rawDurationMinutes: rawMinutes,
    priorityMeta,
    priorityIndex: priorityMeta.index
  };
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

const CardContainer = {
  background: 'rgba(8, 15, 30, 0.9)',
  borderRadius: '18px',
  padding: '24px',
  border: '1px solid rgba(71, 85, 105, 0.3)',
  color: '#e2e8f0',
  boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.5)'
};

const SectionTitle = ({ label }) => (
  <div style={{
    fontSize: '16px',
    fontWeight: 600,
    marginBottom: '16px',
    letterSpacing: '0.03em',
    textTransform: 'uppercase',
    color: '#38bdf8',
    opacity: 0.9,
    paddingBottom: '8px',
    borderBottom: '1px solid rgba(71, 85, 105, 0.25)'
  }}>
    {label}
  </div>
);

SectionTitle.propTypes = {
  label: PropTypes.string.isRequired
};

const SignalPill = ({ label, value, tone }) => (
  <div style={{
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '4px',
    padding: '8px 12px',
    borderRadius: '8px',
    background: tone?.background ?? 'rgba(14, 165, 233, 0.08)',
    color: tone?.color ?? '#38bdf8',
    fontWeight: 500,
    fontSize: '12px',
    letterSpacing: '0.02em',
    border: `1px solid ${tone?.color ?? '#38bdf8'}20`,
    flex: '0 1 auto'
  }}>
    <span style={{ opacity: 0.75, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</span>
    <span style={{ fontWeight: 700, fontSize: '13px' }}>{value}</span>
  </div>
);

SignalPill.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  tone: PropTypes.shape({
    color: PropTypes.string,
    background: PropTypes.string
  })
};

const ConfidenceBar = ({ value }) => (
  <div style={{ width: '100%', height: '8px', borderRadius: '6px', background: 'rgba(71, 85, 105, 0.4)', overflow: 'hidden' }}>
    <div
      style={{
        width: `${Math.min(100, Math.max(0, value * 100))}%`,
        height: '100%',
        borderRadius: '6px',
        transition: 'width 400ms cubic-bezier(0.33, 1, 0.68, 1)',
        background: value >= 0.8 ? '#22c55e' : value >= 0.65 ? '#84cc16' : value >= 0.5 ? '#facc15' : '#f97316',
        boxShadow: value >= 0.8 ? '0 0 12px rgba(34, 197, 94, 0.5)' : value >= 0.65 ? '0 0 10px rgba(132, 204, 22, 0.4)' : 'none'
      }}
    />
  </div>
);

ConfidenceBar.propTypes = {
  value: PropTypes.number.isRequired
};

const HealthBadge = ({ status }) => {
  const palette = {
    online: { label: 'Online', color: '#22c55e', icon: '●' },
    degraded: { label: 'Degraded', color: '#facc15', icon: '●' },
    offline: { label: 'Offline', color: '#f87171', icon: '●' },
    connecting: { label: 'Connecting', color: '#38bdf8', icon: '◇' },
    idle: { label: 'Idle', color: '#94a3b8', icon: '◆' }
  };
  const { label, color, icon } = palette[status] ?? palette.idle;

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      borderRadius: '6px',
      padding: '6px 10px',
      fontSize: '11px',
      fontWeight: '600',
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      background: `${color}14`,
      color,
      border: `1px solid ${color}30`
    }}>
      <span>{icon}</span>
      {label}
    </span>
  );
};

HealthBadge.propTypes = {
  status: PropTypes.oneOf(['online', 'degraded', 'offline', 'connecting', 'idle'])
};

const durationPalette = [
  { maxMinutes: 1, label: 'Burst · 1m trade', color: '#38bdf8' },
  { maxMinutes: 2, label: 'Pulse · 2m trade', color: '#22c55e' },
  { maxMinutes: 5, label: 'Scalp · <=5m trade', color: '#38bdf8' },
  { maxMinutes: 20, label: 'Momentum · 20m trade', color: '#f97316' },
  { maxMinutes: 30, label: 'Extended · <=30m trade', color: '#ef4444' }
];

const pickDurationLabel = (minutes) => {
  if (!Number.isFinite(minutes)) {
    return durationPalette[0];
  }

  return durationPalette.find(({ maxMinutes }) => minutes <= maxMinutes) ?? durationPalette[durationPalette.length - 1];
};

const pickCooperativeLabel = (minutes) => {
  if (!Number.isFinite(minutes)) {
    return { label: 'Awaiting window', color: '#38bdf8' };
  }

  return minutes <= 1
    ? { label: 'Cooperative · 1m', color: '#38bdf8' }
    : { label: 'Cooperative · 2m', color: '#22c55e' };
};

const getDirectionLabel = (signal) => {
  if (signal?.direction) {
    return signal.direction.toLowerCase() === 'sell' ? { label: 'Sell Down', tone: { color: '#f97316', background: 'rgba(249, 115, 22, 0.16)' } } : { label: 'Buy Up', tone: { color: '#22c55e', background: 'rgba(34, 197, 94, 0.16)' } };
  }

  const defaultDirection = signal?.confidence >= 0.95 ? 'buy' : 'sell';
  return defaultDirection === 'sell'
    ? { label: 'Sell Down', tone: { color: '#f97316', background: 'rgba(249, 115, 22, 0.16)' } }
    : { label: 'Buy Up', tone: { color: '#22c55e', background: 'rgba(34, 197, 94, 0.16)' } };
};

const SignalCard = ({
  signal,
  onTrade,
  now,
  expiresAt
}) => {
  const {
    symbol,
    strength,
    confidence,
    baseConfidence,
    spreadPercent,
    ewmaPrice,
    ewmaVolume,
    sourceBreakdown,
    lastEmission,
    winRate,
    direction,
    suggestedDurationMinutes,
    cooperativeWindowMinutes,
    cooperativeEntryDeadline,
    confidenceTier,
    validationBreakdown,
    multiExchangeConsensus,
    exchangeCount
  } = signal;
  const currentSpread = spreadPercent ?? 0;

  // Use decimal precision for confidence
  const confidenceDecimal = (confidence ?? 0);
  const confidencePercent = (confidenceDecimal * 100).toFixed(1); // 1 decimal place
  const baseConfidencePercent = baseConfidence ? (baseConfidence * 100).toFixed(1) : 'N/A';
  
  const directionMeta = getDirectionLabel({ direction, confidence: confidenceDecimal });
  const recommendation = pickDurationLabel(suggestedDurationMinutes ?? (confidenceDecimal * 260));
  const cooperative = pickCooperativeLabel(cooperativeWindowMinutes);
  const cooperativeRemainingMs = cooperativeEntryDeadline ? Math.max(0, cooperativeEntryDeadline - now) : null;
  const cooperativeExpired = cooperativeRemainingMs !== null && cooperativeRemainingMs <= ENTRY_DECISION_THRESHOLD_MS;
  const remainingMs = Math.max(0, expiresAt - now);
  const shouldStopSoon = remainingMs <= STOP_TRADING_SOON_THRESHOLD_MS;

  // Get confidence tier info
  const tier = confidenceTier ?? { tier: 'UNKNOWN', label: 'Unknown', color: '#94a3b8', emoji: '?' };

  if (confidencePercent < 45) {
    return null;
  }

  return (
    <div style={{
      borderRadius: '12px',
      padding: '18px',
      background: shouldStopSoon ? 'rgba(248, 113, 113, 0.06)' : tier.tier === 'ELITE' ? 'rgba(34, 197, 94, 0.05)' : tier.tier === 'HIGH' ? 'rgba(132, 204, 22, 0.05)' : 'rgba(30, 41, 59, 0.4)',
      border: shouldStopSoon ? '2px solid rgba(248, 113, 113, 0.5)' : `2px solid ${tier.color}40`,
      display: 'grid',
      gap: '16px',
      boxShadow: shouldStopSoon ? '0 0 24px rgba(248, 113, 113, 0.15)' : tier.tier === 'ELITE' ? '0 0 24px rgba(34, 197, 94, 0.15)' : tier.tier === 'HIGH' ? '0 0 20px rgba(132, 204, 22, 0.1)' : 'none'
    }}>
      {/* Header: Symbol + Direction */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            fontSize: '28px',
            fontWeight: 800,
            color: tier.color,
            minWidth: '60px'
          }}>
            {symbol}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: tier.color, opacity: 0.9 }}>
              {tier.label} {tier.emoji}
            </div>
            <div style={{ fontSize: '11px', color: '#94a3b8', opacity: 0.8 }}>
              Strength: {strength.toFixed(2)}
            </div>
          </div>
        </div>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '8px',
          padding: '12px 16px',
          borderRadius: '8px',
          background: directionMeta.tone.background,
          border: `2px solid ${directionMeta.tone.color}40`
        }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: directionMeta.tone.color, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {directionMeta.label.split(' ')[0]}
          </span>
          <span style={{ fontSize: '24px', fontWeight: 800, color: directionMeta.tone.color }}>
            {confidencePercent}%
          </span>
        </div>
      </div>

      {/* Confidence Section */}
      <div style={{ display: 'grid', gap: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', opacity: 0.65, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 600 }}>Signal Confidence</span>
          <span style={{ fontSize: '14px', fontWeight: 700, color: tier.color }}>{confidencePercent}%</span>
        </div>
        <ConfidenceBar value={(confidenceDecimal)} />
        {baseConfidencePercent !== 'N/A' && (
          <div style={{ fontSize: '11px', color: '#94a3b8', opacity: 0.75 }}>
            Base: {baseConfidencePercent}% → Final: {confidencePercent}%
          </div>
        )}
      </div>

      {/* Key Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', fontSize: '13px' }}>
        <SignalPill label="Price (EWMA)" value={`$${ewmaPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}`} />
        <SignalPill label="Volume (EWMA)" value={`${ewmaVolume.toLocaleString(undefined, { maximumFractionDigits: 0 })}`} />
        <SignalPill label="Trade Window" value={recommendation.label} tone={{ color: recommendation.color, background: `${recommendation.color}14` }} />
        <SignalPill label="Time Remaining" value={formatCountdown(remainingMs)} tone={{
          color: shouldStopSoon ? '#f87171' : '#38bdf8',
          background: shouldStopSoon ? 'rgba(248, 113, 113, 0.14)' : 'rgba(14, 165, 233, 0.08)'
        }} />
      </div>

      {/* Exchange Consensus & Entry Section */}
      <div style={{ display: 'grid', gap: '12px' }}>
        {exchangeCount && (
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 12px',
            borderRadius: '8px',
            background: 'rgba(71, 85, 105, 0.15)',
            border: '1px solid rgba(71, 85, 105, 0.25)'
          }}>
            <span style={{ fontSize: '11px', fontWeight: 600, opacity: 0.75, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Multi-Exchange Consensus</span>
            <span style={{ 
              fontSize: '13px', 
              fontWeight: 700, 
              color: multiExchangeConsensus >= 0.85 ? '#22c55e' : multiExchangeConsensus >= 0.7 ? '#facc15' : '#f97316'
            }}>
              {exchangeCount} Exchanges · {(multiExchangeConsensus * 100).toFixed(0)}%
            </span>
          </div>
        )}
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))', gap: '8px' }}>
          <SignalPill label="Binance" value={`${(sourceBreakdown.binance * 100).toFixed(0)}%`} tone={{ color: '#22c55e', background: 'rgba(34, 197, 94, 0.12)' }} />
          <SignalPill label="Kraken" value={`${(sourceBreakdown.kraken * 100).toFixed(0)}%`} tone={{ color: '#627eea', background: 'rgba(98, 126, 234, 0.12)' }} />
          <SignalPill label="Coinbase" value={`${(sourceBreakdown.coinbase * 100).toFixed(0)}%`} tone={{ color: '#0052ff', background: 'rgba(0, 82, 255, 0.12)' }} />
          <SignalPill label="OKX" value={`${(sourceBreakdown.okx * 100).toFixed(0)}%`} tone={{ color: '#64748b', background: 'rgba(100, 116, 139, 0.12)' }} />
        </div>
      </div>

      {/* Entry Timing Section */}
      <div style={{ display: 'grid', gap: '10px' }}>
        <div style={{
          display: 'flex',
          gap: '10px',
          gridTemplateColumns: cooperativeRemainingMs !== null ? '1fr 1fr' : '1fr'
        }}>
          {cooperativeRemainingMs !== null && (
            <div style={{
              padding: '10px 12px',
              borderRadius: '8px',
              background: cooperativeExpired ? 'rgba(250, 204, 21, 0.1)' : 'rgba(14, 165, 233, 0.08)',
              border: cooperativeExpired ? '1px solid rgba(250, 204, 21, 0.3)' : '1px solid rgba(14, 165, 233, 0.2)'
            }}>
              <div style={{ fontSize: '10px', fontWeight: 600, opacity: 0.7, textTransform: 'uppercase', marginBottom: '4px' }}>Entry Countdown</div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: cooperativeExpired ? '#facc15' : '#38bdf8' }}>
                {formatCountdown(cooperativeRemainingMs)}
              </div>
            </div>
          )}
        </div>
      </div>

      {lastEmission && (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', opacity: 0.65 }}>
          <span>Last emission</span>
          <span>
            {(() => {
              const date = new Date(lastEmission);
              return Number.isNaN(date.getTime()) ? 'N/A' : date.toLocaleTimeString();
            })()}
          </span>
        </div>
      )}

      {/* Action Button */}
      <button
        type="button"
        onClick={() => onTrade(symbol, directionMeta.label.toLowerCase().includes('sell') ? 'sell' : 'buy')}
        style={{
          width: '100%',
          padding: '14px 16px',
          borderRadius: '8px',
          border: `2px solid ${directionMeta.tone.color}`,
          background: `${directionMeta.tone.color}15`,
          color: directionMeta.tone.color,
          fontWeight: 700,
          fontSize: '14px',
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          cursor: 'pointer',
          transition: 'all 200ms ease',
          boxShadow: `0 4px 12px ${directionMeta.tone.color}20`,
          ':hover': {
            background: directionMeta.tone.color,
            color: '#0f172a'
          }
        }}
      >
        → {directionMeta.label} {symbol}
      </button>

      {/* Validation Breakdown */}
      {validationBreakdown && (
        <div style={{
          padding: '12px',
          borderRadius: '8px',
          background: 'rgba(15, 23, 42, 0.5)',
          border: '1px solid rgba(100, 116, 139, 0.25)',
          fontSize: '11px',
          lineHeight: 1.8
        }}>
          <div style={{ fontWeight: 700, marginBottom: '10px', color: '#38bdf8', fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            Signal Validation
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid rgba(71, 85, 105, 0.2)' }}>
              <span style={{ opacity: 0.6 }}>Base</span>
              <span style={{ fontWeight: 600, color: '#e2e8f0' }}>{validationBreakdown.baseConfidence}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid rgba(71, 85, 105, 0.2)' }}>
              <span style={{ opacity: 0.6 }}>RSI</span>
              <span style={{ fontWeight: 600, color: '#e2e8f0' }}>{validationBreakdown.rsi}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid rgba(71, 85, 105, 0.2)' }}>
              <span style={{ opacity: 0.6 }}>MACD</span>
              <span style={{ fontWeight: 600, color: '#e2e8f0' }}>{validationBreakdown.macd}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid rgba(71, 85, 105, 0.2)' }}>
              <span style={{ opacity: 0.6 }}>Bollinger</span>
              <span style={{ fontWeight: 600, color: '#e2e8f0' }}>{validationBreakdown.bollinger}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid rgba(71, 85, 105, 0.2)' }}>
              <span style={{ opacity: 0.6 }}>Volume</span>
              <span style={{ fontWeight: 600, color: '#e2e8f0' }}>{validationBreakdown.volume}</span>
            </div>
            {validationBreakdown.actualWinRate !== 'N/A' && (
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px' }}>
                <span style={{ opacity: 0.6 }}>Win Rate</span>
                <span style={{ fontWeight: 600, color: '#22c55e' }}>{validationBreakdown.actualWinRate}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Execution Insights */}
      <div style={{
        padding: '12px',
        borderRadius: '8px',
        background: shouldStopSoon ? 'rgba(248, 113, 113, 0.1)' : 'rgba(15, 118, 110, 0.08)',
        border: shouldStopSoon ? '1px solid rgba(248, 113, 113, 0.3)' : '1px solid rgba(15, 118, 110, 0.2)',
        fontSize: '12px',
        lineHeight: 1.7
      }}>
        <div style={{ fontWeight: 700, marginBottom: '8px', color: shouldStopSoon ? '#f87171' : '#38bdf8', fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          {shouldStopSoon ? '⚠️ Execution Alert' : '📊 Execution Guideline'}
        </div>
        <div style={{ opacity: 0.85, marginBottom: shouldStopSoon ? '6px' : 0 }}>
          {shouldStopSoon 
            ? 'Signal expiring soon. Close positions immediately.'
            : `Target window: ${recommendation.label}. Exit when window closes unless thesis evolves.`}
        </div>
        {tier.tier === 'CAUTION' && (
          <div style={{ marginTop: '8px', padding: '6px', borderRadius: '6px', color: '#f97316', fontWeight: 600, background: 'rgba(249, 115, 22, 0.1)', fontSize: '11px' }}>
            ⚠️ Lower confidence signal — reduce position size
          </div>
        )}
        {cooperativeRemainingMs !== null && cooperativeRemainingMs <= ENTRY_DECISION_THRESHOLD_MS && (
          <div style={{ marginTop: '8px', padding: '6px', borderRadius: '6px', color: '#facc15', fontWeight: 600, background: 'rgba(250, 204, 21, 0.1)', fontSize: '11px' }}>
            ⏱️ Entry window closing — no new positions
          </div>
        )}
      </div>
    </div>
  );
};

SignalCard.propTypes = {
  signal: PropTypes.shape({
    symbol: PropTypes.string.isRequired,
    strength: PropTypes.number.isRequired,
    confidence: PropTypes.number.isRequired,
    spreadPercent: PropTypes.number,
    ewmaPrice: PropTypes.number.isRequired,
    ewmaVolume: PropTypes.number.isRequired,
    sourceBreakdown: PropTypes.shape({
      binance: PropTypes.number,
      kraken: PropTypes.number,
      coinbase: PropTypes.number,
      okx: PropTypes.number
    }).isRequired,
    lastEmission: PropTypes.oneOfType([PropTypes.number, PropTypes.string])
  }).isRequired,
  onTrade: PropTypes.func.isRequired
};

const TrustedSignalPanel = ({
  service,
  tradingService,
  maxVisible = 5,
  onSignalClick
}) => {
  const [payload, setPayload] = useState(service?.buildPayload?.() ?? null);
  const [status, setStatus] = useState({ binance: 'idle', kraken: 'idle', coinbase: 'idle', okx: 'idle' });
  const [expandedHistory, setExpandedHistory] = useState(false);
  const [rotationAnchor, setRotationAnchor] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  const [stopTradingNotified, setStopTradingNotified] = useState(new Set());
  const [selectedSignal, setSelectedSignal] = useState(null); // Signal detail modal state
  const [showSignalHistory, setShowSignalHistory] = useState(false); // Signal history popup state
  const [showTradingPortal, setShowTradingPortal] = useState(false); // Trading portal modal state
  const [isPortalMinimized, setIsPortalMinimized] = useState(false); // Portal minimized state
  const [botEnabled, setBotEnabled] = useState(false); // Bot enabled state
  const [botStats, setBotStats] = useState({ totalTrades: 0, successfulTrades: 0, failedTrades: 0, totalPnL: 0, winRate: 0, averageAccuracy: 0, activeTrades: 0, queuedTrades: 0 }); // Bot statistics
  const [botLog, setBotLog] = useState([]); // Bot activity log
  const [signalProcessingEnabled, setSignalProcessingEnabled] = useState(false); // Signal processing toggle

  // Track emitted signals to prevent duplicates
  const emittedSignalsRef = useRef(new Set());

  useEffect(() => {
    if (!service) return () => {};

    const unsubscribeSignals = service.subscribe((nextPayload) => {
      if (nextPayload?.signals && nextPayload.signals.length > 0) {
        const newSignals = nextPayload.signals.filter((signal) => {
          if (!payload) {
            return true;
          }

          const existed = payload.signals?.some((existing) => existing?.symbol === signal?.symbol
            && existing?.lastEmission === signal?.lastEmission);
          return !existed;
        });

        newSignals.forEach((signal) => {
          if (!signal?.cooperativeEntryDeadline) {
            return;
          }

          const millisecondsUntilShow = signal.cooperativeEntryDeadline - Date.now();
          const secondsUntilShow = Math.max(0, Math.round(millisecondsUntilShow / 1000));

          if (millisecondsUntilShow > 0) {
            service.notificationManager?.createNotification?.(
              NOTIFICATION_TYPES.AI_PREDICTION,
              'Trusted Signal Incoming',
              `Signal incoming: ${signal.symbol} enters cooperative window in ${secondsUntilShow}s`,
              NOTIFICATION_PRIORITIES.MEDIUM,
              signal
            );

            service.notificationManager?.scheduleNotification?.({
              type: NOTIFICATION_TYPES.AI_PREDICTION,
              title: 'Trusted Signal Live',
              message: `${signal.symbol} cooperative window is active now`,
              priority: NOTIFICATION_PRIORITIES.HIGH,
              data: signal,
              delayMs: millisecondsUntilShow
            });
          } else {
            service.notificationManager?.createNotification?.(
              NOTIFICATION_TYPES.AI_PREDICTION,
              'Trusted Signal Live',
              `Signal ready: ${signal.symbol} cooperative window active`,
              NOTIFICATION_PRIORITIES.HIGH,
              signal
            );
          }
        });
      }

      setPayload(nextPayload);
    });
    const unsubscribeStatus = service.onStatusChange(setStatus);

    service.start?.();

    return () => {
      unsubscribeSignals?.();
      unsubscribeStatus?.();
      // CRITICAL FIX: Don't stop the service on component unmount
      // The service is a singleton managing critical real-time connections
      // Calling stop() would kill all reconnection attempts for Binance/Kraken
      // Instead, rely on reference counting in the service itself (if needed)
      // service.stop?.();
    };
  }, [service]);

  useEffect(() => {
    if (!service) return;

    if (signalProcessingEnabled) {
      console.log('[TrustedSignalPanel] Signals ENABLED - resuming service');
      service.resume?.();
    } else {
      console.log('[TrustedSignalPanel] Signals DISABLED - pausing service');
      service.pause?.();
    }
  }, [signalProcessingEnabled, service]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const rotationTimer = setInterval(() => {
      setRotationAnchor(Date.now());
    }, ROTATION_INTERVAL_MS);

    return () => {
      clearInterval(rotationTimer);
    };
  }, []);

  useEffect(() => {
    setStopTradingNotified(new Set());
  }, [rotationAnchor]);

  // Note: Auto-trading is now handled ONLY by the Puppeteer bot in the backend
  // This component displays signals for monitoring and manual control only

  const topSignals = useMemo(() => {
    if (!payload?.signals) return [];

    const enriched = payload.signals
      .map(buildSignalMeta)
      .filter((entry) => entry.signal && (entry.signal.confidence ?? 0) > 0.70)
      .filter((entry) => entry.durationMinutes <= MAX_TRADE_WINDOW_MINUTES)
      .sort((a, b) => {
        if (a.priorityIndex !== b.priorityIndex) {
          return a.priorityIndex - b.priorityIndex;
        }
        return (b.signal.confidence ?? 0) - (a.signal.confidence ?? 0);
      });

    // Only filter expired signals once, don't update on every 'now' change
    const currentTime = Date.now();
    const active = enriched.filter((entry) => entry.expiresAt > currentTime);
    if (active.length === 0) {
      return [];
    }

    return active.slice(0, maxVisible);
  }, [payload, maxVisible]);

  const recentEvents = useMemo(() => payload?.recentEvents ?? [], [payload]);
  const providerStatus = useMemo(() => payload?.providerStatus ?? status, [payload, status]);

  useEffect(() => {
    setRotationAnchor(Date.now());
  }, [payload?.lastUpdated]);

  /**
   * Emit high-confidence signals to Puppeteer bot
   * FIXED: Only runs when topSignals data changes, not on every second
   */
  useEffect(() => {
    console.log('[TrustedSignalPanel] 🔍 Checking for high-confidence signals... Found', topSignals?.length || 0, 'total signals');
    console.log('[TrustedSignalPanel] Signal processing:', signalProcessingEnabled ? '✅ ENABLED' : '❌ DISABLED');
    
    if (topSignals && topSignals.length > 0) {
      topSignals.forEach((entry, idx) => {
        const confidence = entry.signal?.confidence ?? 0;
        console.log(`[TrustedSignalPanel] Signal #${idx + 1}: ${entry.signal?.symbol} - Confidence: ${(confidence * 100).toFixed(1)}% (threshold: 70%)`);
        
        if (entry.signal && confidence > 0.70) {
          console.log('[TrustedSignalPanel] ✓ High-confidence signal detected:', entry.signal.symbol);
          
          // Check if signal processing is disabled
          if (!signalProcessingEnabled) {
            console.log('[TrustedSignalPanel] 🛑 Signal processing is DISABLED - signal will not be emitted:', entry.signal.symbol);
            return;
          }
          
          // Create unique signal key using lastEmission timestamp for accuracy
          const signalKey = `${entry.signal.symbol}-${entry.signal.direction}-${entry.signal.lastEmission || entry.emittedAt}`;
          
          // Skip if already emitted - prevents duplicate emissions
          if (emittedSignalsRef.current.has(signalKey)) {
            console.log('[TrustedSignalPanel] ⏭️  Signal already emitted, skipping:', signalKey);
            return;
          }

          // Check if signal has expired
          if (entry.expiresAt && Date.now() > entry.expiresAt) {
            console.log('[TrustedSignalPanel] ⏰ Signal expired, skipping:', entry.signal.symbol);
            return;
          }

          // Mark as emitted
          emittedSignalsRef.current.add(signalKey);
          console.log('[TrustedSignalPanel] 📌 Marked signal as emitted, total tracked:', emittedSignalsRef.current.size);
          
          // Clean up old entries if cache grows too large
          if (emittedSignalsRef.current.size > 100) {
            console.log('[TrustedSignalPanel] 🧹 Cleaning up emitted signals cache');
            emittedSignalsRef.current.clear();
          }

          // Emit signal to Puppeteer bot
          const signalPayload = {
            symbol: entry.signal.symbol,
            direction: entry.signal.direction,
            tradeDirection: entry.signal.direction,
            confidence: entry.signal.confidence,
            durationMs: entry.durationMinutes * 60 * 1000,
            expiresAt: entry.expiresAt,
            tradeSize: 3
          };

          console.log('[TrustedSignalPanel] 🎯 Signal ready for dispatch:');
          console.log('[TrustedSignalPanel]    - Symbol:', signalPayload.symbol);
          console.log('[TrustedSignalPanel]    - Direction:', signalPayload.direction);
          console.log('[TrustedSignalPanel]    - Confidence:', (signalPayload.confidence * 100).toFixed(1) + '%');
          
          const signalEvent = new CustomEvent('iqcent-signal', {
            detail: { signal: signalPayload }
          });
          
          console.log('[TrustedSignalPanel] 📡 Emitting signal event...');
          window.dispatchEvent(signalEvent);
        }
      });
    } else {
      console.log('[TrustedSignalPanel] ℹ️ No signals available yet');
    }
  }, [topSignals, signalProcessingEnabled]);

  const handleTrade = async (symbol, side) => {
    // DISABLED: Trading moved to Puppeteer bot
    // This component no longer directly trades on Binance or any exchange
    console.log('[TrustedSignalPanel] handleTrade disabled - use Puppeteer bot instead');
    if (typeof alert === 'function') {
      alert('ℹ️ Trading is now handled by the Puppeteer bot.\n\nEnable the bot in the IQCent Trading Panel to execute trades.');
    }
  };

  const handleSignalClick = (signal, entry) => {
    setSelectedSignal({ signal, entry });
    onSignalClick?.(signal);
  };

  const handleStopTradingSoon = (meta) => {
    if (!meta?.symbol) {
      return;
    }

    setStopTradingNotified((prev) => {
      const next = new Set(prev);
      if (!next.has(meta.symbol)) {
        next.add(meta.symbol);
      }
      return next;
    });
  };

  const rotatingSignals = useMemo(() => {
    return topSignals.slice(0, maxVisible);
  }, [topSignals, maxVisible]);

  const tradingFreezeSignal = useMemo(() => {
    if (topSignals.length === 0) {
      return null;
    }

    const imminent = topSignals.find((entry) => entry.expiresAt - now <= STOP_TRADING_SOON_THRESHOLD_MS);
    return imminent ?? null;
  }, [topSignals, now]);

  // State for outcome form
  const [outcomeForm, setOutcomeForm] = useState({
    entryPrice: '',
    exitPrice: '',
    notes: ''
  });

  // Modal Component
  const SignalModal = () => {
    if (!selectedSignal) return null;

    const { signal, entry } = selectedSignal;
    const { expiresAt } = entry;
    const symbol = signal?.symbol || 'Unknown';

    const outcomes = signalHistoryService.getOutcomes(symbol);
    const stats = signalHistoryService.getStats(symbol);

    const handleLogOutcome = () => {
      if (!outcomeForm.entryPrice || !outcomeForm.exitPrice) {
        alert('Please enter both entry and exit prices');
        return;
      }

      const entry = parseFloat(outcomeForm.entryPrice);
      const exit = parseFloat(outcomeForm.exitPrice);
      const pnl = exit - entry;
      const pnlPercent = ((pnl / entry) * 100).toFixed(2);
      const direction = signal?.direction?.toLowerCase() || 'buy';

      signalHistoryService.addOutcome(
        symbol,
        entry,
        exit,
        direction,
        pnl,
        pnlPercent,
        outcomeForm.notes
      );

      // Reset form
      setOutcomeForm({ entryPrice: '', exitPrice: '', notes: '' });
    };

    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '20px'
      }}>
        <div style={{
          background: 'rgba(8, 15, 30, 0.95)',
          borderRadius: '16px',
          border: '1px solid rgba(71, 85, 105, 0.3)',
          maxWidth: '700px',
          width: '100%',
          maxHeight: '90vh',
          overflow: 'auto',
          boxShadow: '0 20px 60px -15px rgba(0, 0, 0, 0.8)',
          padding: '24px',
          position: 'relative'
        }}>
          <button
            type="button"
            onClick={() => setSelectedSignal(null)}
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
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

          <SignalCard
            signal={{
              ...signal,
              direction: signal.direction ?? (signal.priceChangePercent >= 0 ? 'buy' : 'sell')
            }}
            onTrade={handleTrade}
            now={now}
            expiresAt={expiresAt}
          />

          {/* Statistics Section */}
          {stats.totalTrades > 0 && (
            <div style={{
              marginTop: '24px',
              padding: '16px',
              borderRadius: '10px',
              background: 'rgba(30, 41, 59, 0.4)',
              border: '1px solid rgba(71, 85, 105, 0.25)'
            }}>
              <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '12px', color: '#e2e8f0' }}>
                📊 Signal Performance
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: '12px',
                fontSize: '12px'
              }}>
                <div style={{ padding: '8px', background: 'rgba(34, 197, 94, 0.1)', borderRadius: '6px', border: '1px solid rgba(34, 197, 94, 0.25)' }}>
                  <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '2px' }}>Win Rate</div>
                  <div style={{ color: '#22c55e', fontWeight: 700 }}>{stats.winRate}%</div>
                </div>
                <div style={{ padding: '8px', background: 'rgba(34, 197, 94, 0.1)', borderRadius: '6px', border: '1px solid rgba(34, 197, 94, 0.25)' }}>
                  <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '2px' }}>Total Trades</div>
                  <div style={{ color: '#22c55e', fontWeight: 700 }}>{stats.totalTrades}</div>
                </div>
                <div style={{ padding: '8px', background: 'rgba(34, 197, 94, 0.1)', borderRadius: '6px', border: '1px solid rgba(34, 197, 94, 0.25)' }}>
                  <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '2px' }}>Total P&L</div>
                  <div style={{ color: stats.totalPnL >= 0 ? '#22c55e' : '#f87171', fontWeight: 700 }}>
                    ${stats.totalPnL}
                  </div>
                </div>
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr 1fr',
                gap: '8px',
                fontSize: '11px',
                marginTop: '12px'
              }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#22c55e', fontWeight: 700 }}>W: {stats.winCount}</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#f87171', fontWeight: 700 }}>L: {stats.lossCount}</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#38bdf8', fontWeight: 700 }}>Avg: ${stats.avgPnL}</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#facc15', fontWeight: 700 }}>Max: ${stats.largestWin}</div>
                </div>
              </div>
            </div>
          )}

          {/* Log Outcome Form */}
          <div style={{
            marginTop: '20px',
            padding: '16px',
            borderRadius: '10px',
            background: 'rgba(30, 41, 59, 0.4)',
            border: '1px solid rgba(71, 85, 105, 0.25)'
          }}>
            <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '12px', color: '#e2e8f0' }}>
              📝 Log Trade Outcome
            </div>
            <div style={{ display: 'grid', gap: '10px' }}>
              <input
                type="number"
                placeholder="Entry Price"
                step="0.00000001"
                value={outcomeForm.entryPrice}
                onChange={(e) => setOutcomeForm({ ...outcomeForm, entryPrice: e.target.value })}
                style={{
                  padding: '8px 12px',
                  borderRadius: '6px',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(71, 85, 105, 0.3)',
                  color: '#e2e8f0',
                  fontSize: '12px',
                  transition: 'all 200ms ease'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = 'rgba(56, 189, 248, 0.5)';
                  e.target.style.background = 'rgba(15, 23, 42, 0.8)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'rgba(71, 85, 105, 0.3)';
                  e.target.style.background = 'rgba(15, 23, 42, 0.6)';
                }}
              />
              <input
                type="number"
                placeholder="Exit Price"
                step="0.00000001"
                value={outcomeForm.exitPrice}
                onChange={(e) => setOutcomeForm({ ...outcomeForm, exitPrice: e.target.value })}
                style={{
                  padding: '8px 12px',
                  borderRadius: '6px',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(71, 85, 105, 0.3)',
                  color: '#e2e8f0',
                  fontSize: '12px',
                  transition: 'all 200ms ease'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = 'rgba(56, 189, 248, 0.5)';
                  e.target.style.background = 'rgba(15, 23, 42, 0.8)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'rgba(71, 85, 105, 0.3)';
                  e.target.style.background = 'rgba(15, 23, 42, 0.6)';
                }}
              />
              <input
                type="text"
                placeholder="Notes (optional)"
                value={outcomeForm.notes}
                onChange={(e) => setOutcomeForm({ ...outcomeForm, notes: e.target.value })}
                style={{
                  padding: '8px 12px',
                  borderRadius: '6px',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(71, 85, 105, 0.3)',
                  color: '#e2e8f0',
                  fontSize: '12px',
                  transition: 'all 200ms ease'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = 'rgba(56, 189, 248, 0.5)';
                  e.target.style.background = 'rgba(15, 23, 42, 0.8)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'rgba(71, 85, 105, 0.3)';
                  e.target.style.background = 'rgba(15, 23, 42, 0.6)';
                }}
              />
              <button
                type="button"
                onClick={handleLogOutcome}
                style={{
                  padding: '10px 16px',
                  borderRadius: '6px',
                  background: 'rgba(34, 197, 94, 0.2)',
                  border: '1px solid rgba(34, 197, 94, 0.5)',
                  color: '#22c55e',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer',
                  transition: 'all 200ms ease'
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = 'rgba(34, 197, 94, 0.3)';
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = 'rgba(34, 197, 94, 0.2)';
                }}
              >
                ✓ Log Outcome
              </button>
            </div>
          </div>

          {/* History Section */}
          {outcomes.length > 0 && (
            <div style={{
              marginTop: '20px',
              padding: '16px',
              borderRadius: '10px',
              background: 'rgba(30, 41, 59, 0.4)',
              border: '1px solid rgba(71, 85, 105, 0.25)'
            }}>
              <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '12px', color: '#e2e8f0' }}>
                📈 Trade History ({outcomes.length})
              </div>
              <div style={{ 
                display: 'grid', 
                gap: '8px',
                maxHeight: '300px',
                overflow: 'auto'
              }}>
                {[...outcomes].reverse().map((outcome, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '6px',
                      background: outcome.isWin ? 'rgba(34, 197, 94, 0.08)' : outcome.isLoss ? 'rgba(248, 113, 113, 0.08)' : 'rgba(94, 234, 212, 0.08)',
                      border: `1px solid ${outcome.isWin ? 'rgba(34, 197, 94, 0.25)' : outcome.isLoss ? 'rgba(248, 113, 113, 0.25)' : 'rgba(94, 234, 212, 0.25)'}`,
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr 1fr',
                      gap: '12px',
                      fontSize: '11px'
                    }}
                  >
                    <div>
                      <div style={{ color: '#94a3b8', fontSize: '9px', marginBottom: '2px' }}>Entry → Exit</div>
                      <div style={{ color: '#e2e8f0', fontWeight: 600 }}>
                        {outcome.entryPrice.toFixed(6)} → {outcome.exitPrice.toFixed(6)}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#94a3b8', fontSize: '9px', marginBottom: '2px' }}>P&L</div>
                      <div style={{ 
                        color: outcome.isWin ? '#22c55e' : outcome.isLoss ? '#f87171' : '#06b6d4', 
                        fontWeight: 600 
                      }}>
                        {outcome.isWin ? '✓ ' : outcome.isLoss ? '✗ ' : '• '}
                        ${outcome.pnl.toFixed(2)} ({outcome.pnlPercent}%)
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#94a3b8', fontSize: '9px', marginBottom: '2px' }}>Time</div>
                      <div style={{ color: '#e2e8f0', fontWeight: 500 }}>{outcome.time}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };



  return (
    <div style={CardContainer}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid rgba(71, 85, 105, 0.25)' }}>
        <div>
          <div style={{ fontSize: '20px', fontWeight: 800, marginBottom: '6px', color: '#f8fafc', letterSpacing: '-0.02em' }}>
            ⚡ Trusted Signals
          </div>
          <div style={{ fontSize: '12px', opacity: 0.6, fontWeight: 500 }}>
            {payload?.statusMessage ?? 'Initializing services...'}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            type="button"
            onClick={() => setSignalProcessingEnabled(!signalProcessingEnabled)}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              background: signalProcessingEnabled ? 'rgba(34, 197, 94, 0.2)' : 'rgba(248, 113, 113, 0.2)',
              border: `1px solid ${signalProcessingEnabled ? 'rgba(34, 197, 94, 0.4)' : 'rgba(248, 113, 113, 0.4)'}`,
              color: signalProcessingEnabled ? '#22c55e' : '#f87171',
              fontWeight: 600,
              fontSize: '12px',
              cursor: 'pointer',
              transition: 'all 200ms ease',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = signalProcessingEnabled ? 'rgba(34, 197, 94, 0.3)' : 'rgba(248, 113, 113, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = signalProcessingEnabled ? 'rgba(34, 197, 94, 0.2)' : 'rgba(248, 113, 113, 0.2)';
            }}
          >
            {signalProcessingEnabled ? '⚡ Signals ON' : '🛑 Signals OFF'}
          </button>
          <button
            type="button"
            onClick={() => setShowSignalHistory(!showSignalHistory)}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              background: showSignalHistory ? 'rgba(34, 197, 94, 0.2)' : 'rgba(56, 189, 248, 0.15)',
              border: `1px solid ${showSignalHistory ? 'rgba(34, 197, 94, 0.4)' : 'rgba(56, 189, 248, 0.3)'}`,
              color: showSignalHistory ? '#22c55e' : '#38bdf8',
              fontWeight: 600,
              fontSize: '12px',
              cursor: 'pointer',
              transition: 'all 200ms ease',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = showSignalHistory ? 'rgba(34, 197, 94, 0.3)' : 'rgba(56, 189, 248, 0.25)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = showSignalHistory ? 'rgba(34, 197, 94, 0.2)' : 'rgba(56, 189, 248, 0.15)';
            }}
          >
            📊 History
          </button>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', minWidth: '280px', flexShrink: 0 }}>
            {[
              { name: 'Binance', status: providerStatus?.binance, role: 'PRIMARY', roleColor: '#22c55e' },
              { name: 'Kraken', status: providerStatus?.kraken, role: 'SECONDARY', roleColor: '#f97316' },
              { name: 'Coinbase', status: providerStatus?.coinbase, role: 'ENRICHMENT', roleColor: '#38bdf8' },
              { name: 'OKX', status: providerStatus?.okx, role: 'ENRICHMENT', roleColor: '#38bdf8' }
            ].map(({ name, status, role, roleColor }) => (
              <div key={name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                <HealthBadge status={status ?? 'idle'} />
                <span style={{ fontSize: '8px', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700, whiteSpace: 'nowrap', color: roleColor }}>
                  {role}
                </span>
                <span style={{ fontSize: '8px', textTransform: 'uppercase', letterSpacing: '0.02em', opacity: 0.5, fontWeight: 600, whiteSpace: 'nowrap' }}>{name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <SectionTitle label="🔄 Live Signals" />
      {rotatingSignals.length === 0 ? (
        <div style={{
          padding: '16px',
          borderRadius: '10px',
          textAlign: 'center',
          background: 'rgba(100, 116, 139, 0.08)',
          border: '1px solid rgba(100, 116, 139, 0.2)',
          color: 'rgba(226, 232, 240, 0.7)',
          fontSize: '13px',
          lineHeight: 1.6,
          marginBottom: '24px'
        }}>
          <div style={{ fontWeight: 600, marginBottom: '4px' }}>Waiting for signals...</div>
          <div style={{ fontSize: '12px', opacity: 0.8 }}>Ensure services are connected and running</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '8px', marginBottom: '24px' }}>
          {rotatingSignals.map((entry) => {
            const { signal, emittedAt, expiresAt } = entry;
            if (!signal?.winRate && !signal?.confidence) {
              return null;
            }

            const cooperativeEntryRemaining = signal.cooperativeEntryDeadline ? signal.cooperativeEntryDeadline - now : Infinity;
            if (cooperativeEntryRemaining <= 0) {
              return null;
            }

            const winRatePercent = Math.round((signal.winRate ?? signal.confidence) * 100);
            if (winRatePercent < 45) {
              return null;
            }

            const confidence = signal?.confidence ?? 0;
            const confidencePercent = (confidence * 100).toFixed(1);
            const remainingMs = Math.max(0, expiresAt - now);
            
            let directionLabel = 'HOLD';
            let directionColor = '#94a3b8';
            
            if (signal?.direction) {
              directionLabel = signal.direction.toLowerCase() === 'sell' ? '📉 SELL' : '📈 BUY';
              directionColor = signal.direction.toLowerCase() === 'sell' ? '#f97316' : '#22c55e';
            } else {
              directionLabel = confidence >= 0.85 ? '📈 BUY' : '📉 SELL';
              directionColor = confidence >= 0.85 ? '#22c55e' : '#f97316';
            }

            return (
              <div
                key={entry.key}
                role="button"
                tabIndex={0}
                onClick={() => handleSignalClick(signal, entry)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleSignalClick(signal, entry);
                }}
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: 'rgba(30, 41, 59, 0.4)',
                  border: `1px solid rgba(71, 85, 105, 0.3)`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  transition: 'all 200ms ease',
                  ':hover': {
                    background: 'rgba(71, 85, 105, 0.15)',
                    border: `1px solid rgba(56, 189, 248, 0.5)`
                  }
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(71, 85, 105, 0.15)';
                  e.currentTarget.style.borderColor = 'rgba(56, 189, 248, 0.5)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(30, 41, 59, 0.4)';
                  e.currentTarget.style.borderColor = 'rgba(71, 85, 105, 0.3)';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: directionColor, minWidth: '50px' }}>
                    {convertSymbolToForex(signal?.symbol)}
                  </div>
                  <div style={{
                    padding: '4px 10px',
                    borderRadius: '6px',
                    background: directionColor + '20',
                    color: directionColor,
                    fontWeight: 600,
                    fontSize: '11px',
                    whiteSpace: 'nowrap'
                  }}>
                    {directionLabel}
                  </div>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', minWidth: '180px', justifyContent: 'flex-end' }}>
                  <div style={{
                    padding: '4px 8px',
                    borderRadius: '4px',
                    background: confidence >= 0.85 ? 'rgba(34, 197, 94, 0.12)' : confidence >= 0.70 ? 'rgba(56, 189, 248, 0.12)' : 'rgba(250, 204, 21, 0.12)',
                    color: confidence >= 0.85 ? '#22c55e' : confidence >= 0.70 ? '#38bdf8' : '#facc15',
                    fontWeight: 600,
                    fontSize: '11px'
                  }}>
                    {confidencePercent}%
                  </div>
                  
                  <div style={{
                    fontFamily: 'monospace',
                    fontWeight: 600,
                    fontSize: '11px',
                    color: remainingMs <= 120000 ? '#f87171' : '#22c55e',
                    minWidth: '50px',
                    textAlign: 'right'
                  }}>
                    {formatCountdown(remainingMs)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SectionTitle label="📋 Signal Overview" />
      <div style={{
        borderRadius: '10px',
        border: '1px solid rgba(71, 85, 105, 0.25)',
        background: 'rgba(15, 23, 42, 0.4)',
        overflow: 'hidden'
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1.2fr 0.9fr 1fr 1.2fr',
          padding: '12px 16px',
          fontSize: '10px',
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          background: 'rgba(30, 41, 59, 0.6)',
          color: '#94a3b8',
          fontWeight: 700,
          gap: '12px',
          borderBottom: '1px solid rgba(71, 85, 105, 0.25)'
        }}>
          <span>Symbol</span>
          <span>Direction</span>
          <span>Confidence</span>
          <span>Expires In</span>
          <span>Status</span>
        </div>
        {topSignals.length === 0 ? (
          <div style={{
            padding: '20px',
            textAlign: 'center',
            color: 'rgba(226, 232, 240, 0.6)',
            fontSize: '13px'
          }}>
            No active high-confidence signals at this moment.
          </div>
        ) : (
          topSignals.map((entry, index) => {
            const { signal, expiresAt } = entry;
            const confidence = signal?.confidence ?? 0;
            const confidencePercent = (confidence * 100).toFixed(1);
            const remainingMs = Math.max(0, expiresAt - now);
            const isExpiringSoon = remainingMs <= STOP_TRADING_SOON_THRESHOLD_MS;
            const isAboutToExpire = remainingMs <= 30000; // 30 seconds
            
            // Determine direction
            let directionLabel = 'HOLD';
            let directionColor = '#94a3b8';
            let directionBg = 'rgba(148, 163, 184, 0.12)';
            
            if (signal?.direction) {
              if (signal.direction.toLowerCase() === 'sell') {
                directionLabel = '📉 SELL DOWN';
                directionColor = '#f97316';
                directionBg = 'rgba(249, 115, 22, 0.16)';
              } else {
                directionLabel = '📈 BUY UP';
                directionColor = '#22c55e';
                directionBg = 'rgba(34, 197, 94, 0.16)';
              }
            } else {
              directionLabel = confidence >= 0.85 ? '📈 BUY UP' : '📉 SELL DOWN';
              directionColor = confidence >= 0.85 ? '#22c55e' : '#f97316';
              directionBg = confidence >= 0.85 ? 'rgba(34, 197, 94, 0.16)' : 'rgba(249, 115, 22, 0.16)';
            }
            
            // Determine status based on confidence tier
            let statusLabel = 'Standard';
            let statusColor = '#94a3b8';
            let statusBg = 'rgba(148, 163, 184, 0.12)';
            
            if (confidence >= 0.95) {
              statusLabel = '⭐ Elite';
              statusColor = '#22c55e';
              statusBg = 'rgba(34, 197, 94, 0.16)';
            } else if (confidence >= 0.85) {
              statusLabel = '🔥 High';
              statusColor = '#84cc16';
              statusBg = 'rgba(132, 204, 22, 0.16)';
            } else if (confidence >= 0.75) {
              statusLabel = '✓ Good';
              statusColor = '#38bdf8';
              statusBg = 'rgba(56, 189, 248, 0.16)';
            } else if (confidence >= 0.60) {
              statusLabel = '⚠️ Fair';
              statusColor = '#facc15';
              statusBg = 'rgba(250, 204, 21, 0.16)';
            }
            
            return (
              <div
                key={`${signal?.symbol}-${entry.emittedAt}`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1.2fr 0.9fr 1fr 1.2fr',
                  padding: '12px 16px',
                  fontSize: '13px',
                  background: 'transparent',
                  color: '#e2e8f0',
                  gap: '12px',
                  alignItems: 'center',
                  borderTop: '1px solid rgba(71, 85, 105, 0.15)',
                  borderLeft: isExpiringSoon ? '3px solid #f87171' : 'none',
                  transition: 'all 200ms ease',
                  ':hover': {
                    background: 'rgba(71, 85, 105, 0.05)'
                  }
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '14px', color: '#38bdf8' }}>
                  {convertSymbolToForex(signal?.symbol)}
                </div>
                
                <div style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background: directionBg,
                  color: directionColor,
                  fontWeight: 600,
                  fontSize: '12px',
                  whiteSpace: 'nowrap'
                }}>
                  {directionLabel}
                </div>
                
                <div style={{
                  padding: '4px 8px',
                  borderRadius: '4px',
                  background: confidence >= 0.85 ? 'rgba(34, 197, 94, 0.12)' : confidence >= 0.70 ? 'rgba(56, 189, 248, 0.12)' : 'rgba(250, 204, 21, 0.12)',
                  color: confidence >= 0.85 ? '#22c55e' : confidence >= 0.70 ? '#38bdf8' : '#facc15',
                  fontWeight: 600,
                  fontSize: '12px'
                }}>
                  {confidencePercent}%
                </div>
                
                <div style={{
                  fontFamily: 'monospace',
                  fontWeight: 600,
                  fontSize: '13px',
                  color: isExpiringSoon ? '#f87171' : isAboutToExpire ? '#facc15' : '#22c55e',
                  textAlign: 'center'
                }}>
                  {formatCountdown(remainingMs)}
                  {isExpiringSoon && (
                    <div style={{
                      fontSize: '10px',
                      color: '#f87171',
                      marginTop: '2px',
                      fontWeight: 700
                    }}>
                      ENDING SOON
                    </div>
                  )}
                </div>
                
                <div style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background: statusBg,
                  color: statusColor,
                  fontWeight: 600,
                  fontSize: '12px',
                  textAlign: 'center',
                  whiteSpace: 'nowrap'
                }}>
                  {statusLabel}
                </div>
              </div>
            );
          })
        )}
      </div>

      <SectionTitle label="📜 Recent Emissions" />
      <div style={{
        borderRadius: '12px',
        border: '1px solid rgba(148, 163, 184, 0.15)',
        background: 'rgba(15, 23, 42, 0.65)',
        overflow: 'hidden'
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1.2fr 0.8fr 1fr',
          padding: '12px 16px',
          fontSize: '12px',
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          background: 'rgba(30, 41, 59, 0.8)',
          color: '#94a3b8'
        }}>
          <span>Symbol</span>
          <span>Confidence</span>
          <span>Timestamp</span>
        </div>
        {(expandedHistory ? recentEvents : recentEvents.slice(0, 5)).map((item, index) => {
          const validTimestamp = item?.timestamp ? new Date(item.timestamp) : new Date();
          const isValidDate = validTimestamp instanceof Date && !Number.isNaN(validTimestamp.getTime());
          return (
            <div
              key={`${item.symbol}-${item.timestamp}-${index}`}
              style={{
                display: 'grid',
                gridTemplateColumns: '1.2fr 0.8fr 1fr',
                padding: '12px 16px',
                fontSize: '13px',
                background: index % 2 === 0 ? 'rgba(15, 23, 42, 0.55)' : 'rgba(15, 23, 42, 0.35)',
                color: '#e2e8f0'
              }}
            >
              <span>{convertSymbolToForex(item.symbol)}</span>
              <span>{(item.confidence * 100).toFixed(1)}%</span>
              <span>{isValidDate ? validTimestamp.toLocaleTimeString() : 'N/A'}</span>
            </div>
          );
        })}
        {recentEvents.length > 5 && (
          <button
            type="button"
            onClick={() => setExpandedHistory((previous) => !previous)}
            style={{
              width: '100%',
              border: 'none',
              padding: '12px',
              background: 'rgba(15, 118, 110, 0.18)',
              color: '#5eead4',
              fontWeight: 600,
              cursor: 'pointer',
              letterSpacing: '0.04em'
            }}
          >
            {expandedHistory ? 'Show Less' : 'Show Full History'}
          </button>
        )}
      </div>

      {/* Signal Detail Modal */}
      <SignalModal />

      {/* Signal History Popup */}
      <SignalHistoryPopup
        isOpen={showSignalHistory}
        onClose={() => setShowSignalHistory(false)}
        signals={topSignals}
        now={now}
        onSignalClick={(signal) => {
          const signalEntry = topSignals.find((entry) => entry.signal?.symbol === signal?.symbol);
          if (signalEntry) {
            handleSignalClick(signal, signalEntry);
          }
        }}
      />

      {/* Trading Portal Modal */}
      {showTradingPortal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: isPortalMinimized ? 'transparent' : 'rgba(0, 0, 0, 0.7)',
          display: 'flex',
          justifyContent: isPortalMinimized ? 'flex-end' : 'center',
          alignItems: isPortalMinimized ? 'flex-end' : 'center',
          zIndex: 9999,
          backdropFilter: isPortalMinimized ? 'none' : 'blur(4px)',
          pointerEvents: isPortalMinimized ? 'none' : 'auto'
        }}>
          <div style={{
            position: 'relative',
            width: isPortalMinimized ? '320px' : '95vw',
            height: isPortalMinimized ? '80px' : '95vh',
            maxWidth: isPortalMinimized ? '320px' : '1400px',
            maxHeight: isPortalMinimized ? '80px' : '900px',
            borderRadius: isPortalMinimized ? '12px 12px 0 0' : '16px',
            overflow: isPortalMinimized ? 'visible' : 'hidden',
            boxShadow: isPortalMinimized ? '0 -5px 30px rgba(0, 0, 0, 0.5)' : '0 20px 60px rgba(0, 0, 0, 0.8)',
            border: isPortalMinimized ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid rgba(56, 189, 248, 0.2)',
            backgroundColor: isPortalMinimized ? 'rgba(15, 23, 42, 0.95)' : 'rgba(15, 23, 42, 0.95)',
            display: 'flex',
            flexDirection: 'column',
            margin: isPortalMinimized ? '0 20px 20px 0' : '0',
            pointerEvents: 'auto',
            transition: 'all 300ms ease'
          }}>
            {/* Header */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: isPortalMinimized ? '8px 12px' : '20px 24px',
              borderBottom: isPortalMinimized ? 'none' : '1px solid rgba(71, 85, 105, 0.25)',
              backgroundColor: 'rgba(30, 41, 59, 0.6)',
              minHeight: isPortalMinimized ? '64px' : 'auto'
            }}>
              {!isPortalMinimized && (
                <div>
                  <h2 style={{
                    fontSize: '20px',
                    fontWeight: 800,
                    color: '#f8fafc',
                    margin: 0,
                    letterSpacing: '-0.02em'
                  }}>
                    🚀 Trading Portal
                  </h2>
                  <p style={{
                    fontSize: '12px',
                    color: '#94a3b8',
                    margin: '4px 0 0 0',
                    fontWeight: 500
                  }}>
                    Execute high-confidence trades through IQCent
                  </p>
                </div>
              )}
              {isPortalMinimized && (
                <div style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: '#38bdf8',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span>🚀 Portal Minimized</span>
                  <span style={{
                    fontSize: '10px',
                    color: botEnabled ? '#22c55e' : '#94a3b8',
                    fontWeight: 600
                  }}>
                    {botEnabled ? '✓ Bot Active' : '○ Bot Off'}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setIsPortalMinimized(!isPortalMinimized)}
                title={isPortalMinimized ? 'Maximize Portal' : 'Minimize Portal'}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: isPortalMinimized ? 'rgba(34, 197, 94, 0.15)' : 'rgba(248, 113, 113, 0.15)',
                  border: isPortalMinimized ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(248, 113, 113, 0.3)',
                  color: isPortalMinimized ? '#22c55e' : '#f87171',
                  fontWeight: 700,
                  fontSize: '16px',
                  cursor: 'pointer',
                  transition: 'all 200ms ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: '40px',
                  height: '40px',
                  flexShrink: 0
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = isPortalMinimized ? 'rgba(34, 197, 94, 0.25)' : 'rgba(248, 113, 113, 0.25)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = isPortalMinimized ? 'rgba(34, 197, 94, 0.15)' : 'rgba(248, 113, 113, 0.15)';
                }}
              >
                {isPortalMinimized ? '▲' : '─'}
              </button>
            </div>

            {/* Tabs */}
            <div style={{
              display: isPortalMinimized ? 'none' : 'flex',
              gap: '0',
              borderBottom: '1px solid rgba(71, 85, 105, 0.25)',
              backgroundColor: 'rgba(30, 41, 59, 0.3)',
              padding: '0 24px'
            }}>
              <button
                type="button"
                onClick={() => {}}
                style={{
                  flex: 0,
                  padding: '12px 20px',
                  background: 'transparent',
                  border: 'none',
                  color: '#38bdf8',
                  fontWeight: 600,
                  fontSize: '13px',
                  borderBottom: '2px solid #38bdf8',
                  cursor: 'pointer',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase'
                }}
              >
                💱 IQCent Portal
              </button>
              <button
                type="button"
                onClick={() => {}}
                style={{
                  flex: 0,
                  padding: '12px 20px',
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontWeight: 600,
                  fontSize: '13px',
                  borderBottom: '2px solid transparent',
                  cursor: 'pointer',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  transition: 'all 200ms ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#cbd5e1';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = '#94a3b8';
                }}
              >
                🤖 Auto Bot
              </button>
            </div>

            {/* Portal Content */}
            <div style={{
              flex: 1,
              overflow: 'auto',
              backgroundColor: 'rgba(8, 15, 30, 0.5)',
              display: isPortalMinimized ? 'none' : 'flex',
              gap: '0'
            }}>
              {/* IQCent Portal */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <iframe
                  key="iqcent-portal"
                  src="https://iqcent.com"
                  title="IQCent Trading Portal"
                  style={{
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    backgroundColor: '#fff'
                  }}
                />
              </div>

              {/* Auto Bot Control Panel */}
              <div style={{
                width: '340px',
                borderLeft: '1px solid rgba(71, 85, 105, 0.25)',
                backgroundColor: 'rgba(15, 23, 42, 0.7)',
                padding: '20px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px'
              }}>
                {/* Bot Toggle */}
                <div style={{
                  padding: '16px',
                  borderRadius: '10px',
                  background: botEnabled ? 'rgba(34, 197, 94, 0.1)' : 'rgba(71, 85, 105, 0.1)',
                  border: `2px solid ${botEnabled ? 'rgba(34, 197, 94, 0.3)' : 'rgba(71, 85, 105, 0.25)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <button
                    type="button"
                    onClick={() => {
                      setBotEnabled(!botEnabled);
                    }}
                    style={{
                      width: '48px',
                      height: '28px',
                      borderRadius: '14px',
                      border: 'none',
                      background: botEnabled ? '#22c55e' : '#475569',
                      cursor: 'pointer',
                      transition: 'all 200ms ease',
                      position: 'relative',
                      flex: '0 0 auto'
                    }}
                  >
                    <div style={{
                      position: 'absolute',
                      width: '24px',
                      height: '24px',
                      borderRadius: '12px',
                      background: '#fff',
                      top: '2px',
                      left: botEnabled ? '22px' : '2px',
                      transition: 'left 200ms ease'
                    }} />
                  </button>
                  <div>
                    <div style={{
                      fontSize: '13px',
                      fontWeight: 700,
                      color: botEnabled ? '#22c55e' : '#94a3b8',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em'
                    }}>
                      {botEnabled ? 'Active' : 'Inactive'}
                    </div>
                    <div style={{
                      fontSize: '11px',
                      color: '#64748b',
                      marginTop: '2px'
                    }}>
                      {botEnabled ? 'Auto-trading enabled' : 'Auto-trading disabled'}
                    </div>
                  </div>
                </div>

                {/* Stats */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '10px'
                }}>
                  {/* Total Trades */}
                  <div style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px solid rgba(71, 85, 105, 0.25)',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>
                      Total Trades
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#38bdf8' }}>
                      {botStats.totalTrades}
                    </div>
                  </div>

                  {/* Win Rate */}
                  <div style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px solid rgba(71, 85, 105, 0.25)',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>
                      Win Rate
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: botStats.winRate >= 50 ? '#22c55e' : '#f87171' }}>
                      {botStats.winRate}%
                    </div>
                  </div>

                  {/* Successful Trades */}
                  <div style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px solid rgba(71, 85, 105, 0.25)',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>
                      Successful
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#22c55e' }}>
                      {botStats.successfulTrades}
                    </div>
                  </div>

                  {/* Failed Trades */}
                  <div style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px solid rgba(71, 85, 105, 0.25)',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>
                      Failed
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#f87171' }}>
                      {botStats.failedTrades}
                    </div>
                  </div>

                  {/* Active Trades */}
                  <div style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px solid rgba(71, 85, 105, 0.25)',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>
                      Active
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#f97316' }}>
                      {botStats.activeTrades}
                    </div>
                  </div>

                  {/* Queued Trades */}
                  <div style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px solid rgba(71, 85, 105, 0.25)',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>
                      Queued
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#facc15' }}>
                      {botStats.queuedTrades}
                    </div>
                  </div>

                  {/* Total P&L */}
                  <div style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px solid rgba(71, 85, 105, 0.25)',
                    textAlign: 'center',
                    gridColumn: '1 / -1'
                  }}>
                    <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>
                      Total P&L
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 800, color: botStats.totalPnL >= 0 ? '#22c55e' : '#f87171' }}>
                      ${botStats.totalPnL.toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Activity Log */}
                <div style={{
                  flex: 1,
                  minHeight: '200px',
                  padding: '12px',
                  borderRadius: '8px',
                  background: 'rgba(30, 41, 59, 0.4)',
                  border: '1px solid rgba(71, 85, 105, 0.25)',
                  overflowY: 'auto',
                  fontSize: '11px',
                  fontFamily: 'monospace'
                }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#38bdf8', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Activity Log
                  </div>
                  {botLog.length === 0 ? (
                    <div style={{ color: '#64748b', fontSize: '10px', fontStyle: 'italic' }}>
                      No activity yet...
                    </div>
                  ) : (
                    botLog.map((entry, index) => (
                      <div
                        key={index}
                        style={{
                          padding: '6px 0',
                          color: entry.type === 'executed' ? '#22c55e' : entry.type === 'error' ? '#f87171' : entry.type === 'queued' ? '#facc15' : '#94a3b8',
                          borderBottom: '1px solid rgba(71, 85, 105, 0.15)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                      >
                        <span style={{ opacity: 0.7 }}>
                          {new Date(entry.timestamp).toLocaleTimeString()}
                        </span>
                        {' '}
                        <span>
                          {entry.message}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {/* Reset Button */}
                <button
                  type="button"
                  onClick={() => {
                    setBotLog([]);
                  }}
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    background: 'rgba(248, 113, 113, 0.15)',
                    border: '1px solid rgba(248, 113, 113, 0.3)',
                    color: '#f87171',
                    fontWeight: 600,
                    fontSize: '12px',
                    cursor: 'pointer',
                    transition: 'all 200ms ease',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(248, 113, 113, 0.25)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(248, 113, 113, 0.15)';
                  }}
                >
                  Reset Stats
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

TrustedSignalPanel.propTypes = {
  service: PropTypes.shape({
    subscribe: PropTypes.func,
    onStatusChange: PropTypes.func,
    start: PropTypes.func,
    stop: PropTypes.func,
    buildPayload: PropTypes.func
  }),
  tradingService: PropTypes.shape({
    placeMarketOrder: PropTypes.func
  }),
  maxVisible: PropTypes.number,
  onSignalClick: PropTypes.func
};

TrustedSignalPanel.defaultProps = {
  service: null,
  tradingService: null,
  maxVisible: 5,
  onSignalClick: null
};

export default TrustedSignalPanel;