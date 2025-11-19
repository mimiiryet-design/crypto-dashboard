import React, { useState } from 'react';
import PropTypes from 'prop-types';

const TradingPortalPanel = ({ 
  autoBot, 
  botEnabled, 
  setBotEnabled, 
  botStats, 
  botLog, 
  setBotLog 
}) => {
  const [isPortalMinimized, setIsPortalMinimized] = useState(false);

  return (
    <div style={{
      position: 'relative',
      width: '100%',
      borderRadius: '16px',
      overflow: 'hidden',
      boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.5)',
      border: '1px solid rgba(56, 189, 248, 0.2)',
      backgroundColor: 'rgba(15, 23, 42, 0.95)',
      display: 'flex',
      flexDirection: 'column',
      transition: 'all 300ms ease'
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '20px 24px',
        borderBottom: '1px solid rgba(71, 85, 105, 0.25)',
        backgroundColor: 'rgba(30, 41, 59, 0.6)'
      }}>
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
      {!isPortalMinimized && (
        <div style={{
          display: 'flex',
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
      )}

      {/* Portal Content */}
      {!isPortalMinimized && (
        <div style={{
          height: '600px',
          overflow: 'auto',
          backgroundColor: 'rgba(8, 15, 30, 0.5)',
          display: 'flex',
          gap: '0',
          transition: 'height 300ms ease'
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
              border: botEnabled ? '2px solid rgba(34, 197, 94, 0.3)' : '2px solid rgba(71, 85, 105, 0.25)',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <button
                type="button"
                onClick={() => {
                  setBotEnabled(!botEnabled);
                  autoBot?.setEnabled?.(!botEnabled);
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
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#06b6d4' }}>
                  {botStats.queuedTrades}
                </div>
              </div>
            </div>

            {/* PnL Display */}
            <div style={{
              padding: '12px 16px',
              borderRadius: '8px',
              background: 'rgba(30, 41, 59, 0.6)',
              border: '1px solid rgba(71, 85, 105, 0.25)',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>
                Total PnL
              </div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: botStats.totalPnL >= 0 ? '#22c55e' : '#f87171' }}>
                {botStats.totalPnL >= 0 ? '+' : ''}{botStats.totalPnL.toFixed(2)}
              </div>
            </div>

            {/* Reset Button */}
            <button
              type="button"
              onClick={() => {
                autoBot?.resetStats?.();
              }}
              style={{
                padding: '12px 16px',
                borderRadius: '8px',
                background: 'rgba(248, 113, 113, 0.1)',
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
                e.currentTarget.style.background = 'rgba(248, 113, 113, 0.1)';
              }}
            >
              Reset Stats
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

TradingPortalPanel.propTypes = {
  autoBot: PropTypes.shape({
    setEnabled: PropTypes.func,
    resetStats: PropTypes.func
  }),
  botEnabled: PropTypes.bool.isRequired,
  setBotEnabled: PropTypes.func.isRequired,
  botStats: PropTypes.shape({
    totalTrades: PropTypes.number,
    successfulTrades: PropTypes.number,
    failedTrades: PropTypes.number,
    totalPnL: PropTypes.number,
    winRate: PropTypes.number,
    averageAccuracy: PropTypes.number,
    activeTrades: PropTypes.number,
    queuedTrades: PropTypes.number
  }).isRequired,
  botLog: PropTypes.arrayOf(
    PropTypes.shape({
      timestamp: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      type: PropTypes.string,
      message: PropTypes.string
    })
  ).isRequired,
  setBotLog: PropTypes.func.isRequired
};

TradingPortalPanel.defaultProps = {
  autoBot: null
};

export default TradingPortalPanel;