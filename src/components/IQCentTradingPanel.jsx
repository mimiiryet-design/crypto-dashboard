import React, { useState, useEffect } from 'react';
import { botControlService } from '../services/BotControlService';

/**
 * IQCent Trading Portal Panel
 * 
 * Provides UI for:
 * - Bot start/stop controls
 * - Manual trade execution
 * - Currency selection
 * - Live statistics and metrics
 * - Real-time notifications
 * 
 * All signals are emitted to Puppeteer bot via CustomEvent ('iqcent-signal')
 * Backend Puppeteer handles all browser automation
 */

// Consistent styling with other panels
const CardContainer = {
  background: 'rgba(15, 23, 42, 0.85)',
  borderRadius: '16px',
  padding: '20px',
  border: '1px solid rgba(148, 163, 184, 0.25)',
  color: '#e2e8f0',
  boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.45)'
};

// Format currency pair with forward slash (e.g., EURUSD -> EUR/USD)
const formatCurrency = (curr) => {
  if (!curr || typeof curr !== 'string') return curr;
  // Most forex pairs are 6 characters, split in the middle
  if (curr.length === 6) {
    return `${curr.slice(0, 3)}/${curr.slice(3)}`;
  }
  return curr;
};

// Format timestamp for display
const formatSignalTime = (timestamp) => {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit', 
    second: '2-digit',
    hour12: true 
  });
};

// Format countdown timer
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

export default function IQCentTradingPanel() {
  const [botActive, setBotActive] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState('EURUSD');
  const [statistics, setStatistics] = useState({
    totalTrades: 0,
    successfulTrades: 0,
    failedTrades: 0,
    totalPnL: 0,
    winRate: 0,
    averageConfidence: 0,
  });
  const [notifications, setNotifications] = useState([]);
  const [signalHistory, setSignalHistory] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [currencies, setCurrencies] = useState([
    'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD',
    'NZDUSD', 'USDCAD', 'EURGBP', 'EURJPY', 'GBPJPY', 'AUDJPY'
  ]);

  // Initialize - listen for bot status and signal updates
  useEffect(() => {
    let isFetchingHistory = false;
    let pendingFetch = null;

    // Update countdown timer every 1000ms (reduced from 500ms to reduce re-renders)
    const countdownInterval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    // Fetch signal history immediately on mount to show historical signals
    console.log('[IQCentTradingPanel] Fetching initial signal history...');
    botControlService.fetchAndBroadcastSignalHistory()
        .catch(err => {
        console.warn('[IQCentTradingPanel] Initial signal fetch failed:', err);
    });

    // Fetch signal history every 3 seconds with proper throttling
    // Only fetch if previous request completed (prevents overlapping requests)
    const historyInterval = setInterval(() => {
      if (isFetchingHistory) {
        console.debug('[IQCentTradingPanel] Skipping signal fetch - previous request still pending');
        return; // Skip if already fetching
      }

      isFetchingHistory = true;
      pendingFetch = botControlService.fetchAndBroadcastSignalHistory()
        .catch(err => {
          // Silently catch errors on periodic fetches to avoid console spam
        })
        .finally(() => {
          isFetchingHistory = false;
          pendingFetch = null;
        });
    }, 3000);

    // Listen for bot service events (from BotControlService)
    const handleBotServiceEvent = (event) => {
      const { type, status, message } = event.detail;
      
      if (type === 'bot-status') {
        if (status === 'enabled') {
          setBotActive(true);
        } else if (status === 'disabled') {
          setBotActive(false);
        }
        addNotification({
          type: 'bot_status',
          message: message || `Bot ${status === 'enabled' ? 'started' : 'stopped'}`,
          severity: 'info'
        });
      }
      
      if (type === 'bot-error') {
        addNotification({
          type: 'error',
          message: message || 'Bot error occurred',
          severity: 'error'
        });
      }
      
      if (type === 'signal-processed') {
        const signal = event.detail.signal;
        const symbolDisplay = signal?.symbol || 'UNKNOWN';
        const directionDisplay = signal?.direction ? signal.direction.toUpperCase() : 'UNKNOWN';
        
        // Only show notification if signal has valid data
        if (signal && (signal.symbol || signal.direction)) {
          addNotification({
            type: 'signal_processed',
            message: `Signal processed: ${symbolDisplay} ${directionDisplay}`,
            severity: 'success'
          });
        } else {
          console.warn('Signal processed but missing required fields:', signal);
        }
      }
      
      if (type === 'signal-error') {
        addNotification({
          type: 'signal_error',
          message: message || 'Failed to process signal',
          severity: 'error'
        });
      }
    };

    // Listen for bot status changes (legacy)
    const handleBotStatusChange = (event) => {
      if (event.detail?.status === 'enabled') {
        setBotActive(true);
      } else if (event.detail?.status === 'disabled') {
        setBotActive(false);
      }
    };

    // Listen for trade notifications
    const handleTradeNotification = (event) => {
      if (event.detail?.notification) {
        const notification = event.detail.notification;
        addNotification(notification);
        
        // Update statistics if trade completed
        if (notification.type === 'trade_completed') {
          updateStatistics(notification);
        }
      }
    };

    // Listen for statistics updates
    const handleStatsUpdate = (event) => {
      if (event.detail?.stats) {
        setStatistics(event.detail.stats);
      }
    };

    // Listen for signal history updates from AutoTradingBot
    const handleSignalHistoryUpdate = (event) => {
      if (event.detail?.signals) {
        // Filter to store only signals with confidence >= 70%
        const filteredSignals = event.detail.signals.filter(signal => 
          signal.confidence >= 0.70
        );
        setSignalHistory(filteredSignals);
      }
    };

    // Listen for individual signal additions
    const handleSignalAdded = (event) => {
      if (event.detail?.signal) {
        // Only store signal if confidence >= 70%
        if (event.detail.signal.confidence >= 0.70) {
          const newSignal = {
            ...event.detail.signal,
            timestamp: event.detail.signal.timestamp || Date.now()
          };
          setSignalHistory(prev => [newSignal, ...prev.slice(0, 14)]);
        }
      }
    };

    const handleSignalHistoryError = (event) => {
      if (event.detail?.error) {
        addNotification({
          type: 'signal_fetch_error',
          message: `Failed to load signals: ${event.detail.error}`,
          severity: 'warning'
        });
      }
    };

    window.addEventListener('bot-service-event', handleBotServiceEvent);
      // Cancel any pending fetch
      if (pendingFetch) {
        pendingFetch = null;
      }
    window.addEventListener('bot-status-change', handleBotStatusChange);
    window.addEventListener('trade-notification', handleTradeNotification);
    window.addEventListener('stats-update', handleStatsUpdate);
    window.addEventListener('signal-history-update', handleSignalHistoryUpdate);
    window.addEventListener('signal-added', handleSignalAdded);
    window.addEventListener('signal-history-error', handleSignalHistoryError);

    return () => {
      clearInterval(countdownInterval);
      clearInterval(historyInterval);
      // Cancel any pending fetch
      if (pendingFetch) {
        pendingFetch = null;
      }
      window.removeEventListener('bot-service-event', handleBotServiceEvent);
      window.removeEventListener('bot-status-change', handleBotStatusChange);
      window.removeEventListener('trade-notification', handleTradeNotification);
      window.removeEventListener('stats-update', handleStatsUpdate);
      window.removeEventListener('signal-history-update', handleSignalHistoryUpdate);
      window.removeEventListener('signal-added', handleSignalAdded);
      window.removeEventListener('signal-history-error', handleSignalHistoryError);
    };
  }, []);

  // Add notification to feed
  const addNotification = (notification) => {
    const id = Date.now();
    const notifWithId = { id, timestamp: new Date().toLocaleTimeString(), ...notification };
    
    setNotifications(prev => [notifWithId, ...prev.slice(0, 9)]);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  };

  // Update statistics
  const updateStatistics = (tradeData) => {
    setStatistics(prev => ({
      ...prev,
      totalTrades: prev.totalTrades + 1,
      successfulTrades: tradeData.successful ? prev.successfulTrades + 1 : prev.successfulTrades,
      failedTrades: tradeData.successful ? prev.failedTrades : prev.failedTrades + 1,
      totalPnL: prev.totalPnL + (tradeData.pnl || 0),
      winRate: prev.totalTrades > 0 
        ? ((prev.successfulTrades + (tradeData.successful ? 1 : 0)) / (prev.totalTrades + 1)) * 100
        : 0,
      averageConfidence: tradeData.confidence || prev.averageConfidence,
    }));
  };

  // Toggle bot on/off
  const handleBotToggle = () => {
    const newState = !botActive;
    setBotActive(newState);
    
    const event = new CustomEvent('bot-control', {
      detail: {
        action: newState ? 'enable' : 'disable',
        timestamp: new Date().toISOString(),
      }
    });
    window.dispatchEvent(event);
    
    addNotification({
      type: 'bot_status',
      message: `Bot ${newState ? 'Started' : 'Stopped'}`,
      severity: 'info'
    });
  };

  // Execute manual trade
  const handleManualTrade = (direction) => {
    console.log('🎬 [IQCentTradingPanel] handleManualTrade called with direction:', direction);
    
    if (!selectedCurrency) {
      console.warn('⚠️  No currency selected');
      addNotification({
        type: 'error',
        message: 'Please select a currency first',
        severity: 'error'
      });
      return;
    }

    console.log('✅ Currency selected:', selectedCurrency);

    const signal = {
      symbol: selectedCurrency,
      direction: direction.toLowerCase(),
      confidence: 0.9,
      durationSeconds: 300,
      expiresAt: new Date(Date.now() + 5 * 60000).toISOString(),
      accountType: 'demo',
      timestamp: new Date().toISOString(),
      source: 'manual_portal',
    };

    console.log('📡 [IQCentTradingPanel] Emitting iqcent-signal event with:', signal);
    const event = new CustomEvent('iqcent-signal', {
      detail: signal
    });
    window.dispatchEvent(event);
    console.log('✅ [IQCentTradingPanel] Event dispatched to window');

    addNotification({
      type: 'trade_initiated',
      message: `Manual trade: ${direction} ${formatCurrency(selectedCurrency)}`,
      severity: 'info'
    });
  };

  // Execute manual trade from signal
  const handleSignalTrade = (signal, direction) => {
    console.log('🎬 [IQCentTradingPanel] handleSignalTrade called:', { symbol: signal.symbol, direction });
    
    const tradeSignal = {
      symbol: signal.symbol || selectedCurrency,
      direction: direction.toLowerCase(),
      confidence: signal.confidence || 0.85,
      durationSeconds: signal.durationSeconds || 300,
      expiresAt: new Date(Date.now() + 5 * 60000).toISOString(),
      accountType: 'demo',
      timestamp: new Date().toISOString(),
      source: 'manual_signal_trade',
      originalSignal: signal.symbol
    };

    console.log('📡 [IQCentTradingPanel] Emitting iqcent-signal event from signal:', tradeSignal);
    const event = new CustomEvent('iqcent-signal', {
      detail: tradeSignal
    });
    window.dispatchEvent(event);
    console.log('✅ [IQCentTradingPanel] Signal trade event dispatched');

    addNotification({
      type: 'trade_initiated',
      message: `Signal trade: ${direction} ${formatCurrency(signal.symbol)}`,
      severity: 'info'
    });
  };

  return (
    <div style={{
      background: 'rgba(8, 15, 30, 0.9)',
      borderRadius: '18px',
      padding: '0',
      border: '1px solid rgba(71, 85, 105, 0.3)',
      color: '#e2e8f0',
      boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.5)',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      minHeight: '700px',
      transition: 'all 300ms ease'
    }}>
      {/* Compact Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '16px 20px',
        borderBottom: '1px solid rgba(71, 85, 105, 0.25)',
        backgroundColor: 'rgba(15, 23, 42, 0.4)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div>
            <div style={{
              fontSize: '18px',
              fontWeight: 800,
              color: '#f8fafc',
              letterSpacing: '-0.02em'
            }}>
              🤖 IQCent
            </div>
            <div style={{
              fontSize: '11px',
              color: '#94a3b8',
              fontWeight: 500,
              marginTop: '2px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <span style={{
                display: 'inline-block',
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: botActive ? '#22c55e' : '#ef4444',
                animation: botActive ? 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' : 'none'
              }}></span>
              {botActive ? 'Active' : 'Inactive'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            onClick={handleBotToggle}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '12px',
              cursor: 'pointer',
              transition: 'all 200ms ease',
              background: botActive
                ? 'rgba(239, 68, 68, 0.2)'
                : 'rgba(34, 197, 94, 0.2)',
              color: botActive ? '#f87171' : '#22c55e',
              border: botActive
                ? '1px solid rgba(239, 68, 68, 0.4)'
                : '1px solid rgba(34, 197, 94, 0.4)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = botActive
                ? 'rgba(239, 68, 68, 0.3)'
                : 'rgba(34, 197, 94, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = botActive
                ? 'rgba(239, 68, 68, 0.2)'
                : 'rgba(34, 197, 94, 0.2)';
            }}
          >
            {botActive ? '⏹ Stop' : '▶ Start'}
          </button>
        </div>
      </div>

      {/* Compact Main Content */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0',
        padding: '14px 16px',
        backgroundColor: 'rgba(15, 23, 42, 0.3)',
        flex: '1',
        overflow: 'hidden'
      }}>
        {/* Controls Row - Currency & Trade Actions */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto auto',
          gap: '10px',
          alignItems: 'center',
          marginBottom: '12px'
        }}>
          {/* Currency Selector */}
          <select
            value={selectedCurrency}
            onChange={(e) => setSelectedCurrency(e.target.value)}
            style={{
              background: 'rgba(30, 41, 59, 0.6)',
              color: '#e2e8f0',
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid rgba(71, 85, 105, 0.3)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 200ms ease'
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = 'rgba(56, 189, 248, 0.5)';
              e.currentTarget.style.background = 'rgba(30, 41, 59, 0.8)';
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = 'rgba(71, 85, 105, 0.3)';
              e.currentTarget.style.background = 'rgba(30, 41, 59, 0.6)';
            }}
          >
            {currencies.map(curr => (
              <option key={curr} value={curr}>{formatCurrency(curr)}</option>
            ))}
          </select>

          {/* Sell Button */}
          <button
            onClick={() => handleManualTrade('SELL')}
            style={{
              background: 'rgba(239, 68, 68, 0.2)',
              color: '#f87171',
              fontWeight: 600,
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              cursor: 'pointer',
              fontSize: '12px',
              transition: 'all 150ms ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)';
            }}
            title="Sell Down"
          >
            📉 SELL
          </button>

          {/* Buy Button */}
          <button
            onClick={() => handleManualTrade('BUY')}
            style={{
              background: 'rgba(34, 197, 94, 0.2)',
              color: '#22c55e',
              fontWeight: 600,
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid rgba(34, 197, 94, 0.4)',
              cursor: 'pointer',
              fontSize: '12px',
              transition: 'all 150ms ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(34, 197, 94, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(34, 197, 94, 0.2)';
            }}
            title="Buy Up"
          >
            📈 BUY
          </button>
        </div>

        {/* Quick Currency Pills */}
        <div style={{
          display: 'flex',
          gap: '6px',
          marginBottom: '12px',
          overflow: 'x auto'
        }}>
          {currencies.slice(0, 5).map(curr => (
            <button
              key={curr}
              onClick={() => setSelectedCurrency(curr)}
              style={{
                padding: '6px 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 600,
                border: selectedCurrency === curr 
                  ? '1px solid rgba(56, 189, 248, 0.6)'
                  : '1px solid rgba(71, 85, 105, 0.25)',
                background: selectedCurrency === curr
                  ? 'rgba(56, 189, 248, 0.15)'
                  : 'rgba(30, 41, 59, 0.4)',
                color: selectedCurrency === curr ? '#38bdf8' : '#94a3b8',
                cursor: 'pointer',
                transition: 'all 150ms ease',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = selectedCurrency === curr
                  ? 'rgba(56, 189, 248, 0.25)'
                  : 'rgba(71, 85, 105, 0.2)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = selectedCurrency === curr
                  ? 'rgba(56, 189, 248, 0.15)'
                  : 'rgba(30, 41, 59, 0.4)';
              }}
            >
              {formatCurrency(curr)}
            </button>
          ))}
        </div>

        {/* Compact Statistics Row */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '8px',
          marginBottom: '12px'
        }}>
          <div style={{
            padding: '8px 10px',
            borderRadius: '6px',
            background: 'rgba(30, 41, 59, 0.5)',
            border: '1px solid rgba(71, 85, 105, 0.2)'
          }}>
            <div style={{
              fontSize: '9px',
              color: '#94a3b8',
              marginBottom: '3px',
              fontWeight: 500
            }}>Total</div>
            <div style={{
              fontSize: '16px',
              fontWeight: 800,
              color: '#38bdf8'
            }}>{statistics.totalTrades}</div>
          </div>

          <div style={{
            padding: '8px 10px',
            borderRadius: '6px',
            background: 'rgba(30, 41, 59, 0.5)',
            border: '1px solid rgba(71, 85, 105, 0.2)'
          }}>
            <div style={{
              fontSize: '9px',
              color: '#94a3b8',
              marginBottom: '3px',
              fontWeight: 500
            }}>Win %</div>
            <div style={{
              fontSize: '16px',
              fontWeight: 800,
              color: '#22c55e'
            }}>{statistics.winRate.toFixed(0)}%</div>
          </div>

          <div style={{
            padding: '8px 10px',
            borderRadius: '6px',
            background: 'rgba(30, 41, 59, 0.5)',
            border: '1px solid rgba(71, 85, 105, 0.2)'
          }}>
            <div style={{
              fontSize: '9px',
              color: '#94a3b8',
              marginBottom: '3px',
              fontWeight: 500
            }}>Win</div>
            <div style={{
              fontSize: '16px',
              fontWeight: 800,
              color: '#22c55e'
            }}>{statistics.successfulTrades}</div>
          </div>

          <div style={{
            padding: '8px 10px',
            borderRadius: '6px',
            background: 'rgba(30, 41, 59, 0.5)',
            border: '1px solid rgba(71, 85, 105, 0.2)'
          }}>
            <div style={{
              fontSize: '9px',
              color: '#94a3b8',
              marginBottom: '3px',
              fontWeight: 500
            }}>Loss</div>
            <div style={{
              fontSize: '16px',
              fontWeight: 800,
              color: '#f87171'
            }}>{statistics.failedTrades}</div>
          </div>
        </div>

        {/* Additional Stats - P&L & Confidence */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '8px',
          marginBottom: '12px'
        }}>
          <div style={{
            padding: '8px 10px',
            borderRadius: '6px',
            background: 'rgba(30, 41, 59, 0.5)',
            border: '1px solid rgba(71, 85, 105, 0.2)'
          }}>
            <div style={{
              fontSize: '9px',
              color: '#94a3b8',
              marginBottom: '3px',
              fontWeight: 500
            }}>Total P&L</div>
            <div style={{
              fontSize: '14px',
              fontWeight: 800,
              color: statistics.totalPnL >= 0 ? '#22c55e' : '#f87171'
            }}>
              ${statistics.totalPnL.toFixed(2)}
            </div>
          </div>

          <div style={{
            padding: '8px 10px',
            borderRadius: '6px',
            background: 'rgba(30, 41, 59, 0.5)',
            border: '1px solid rgba(71, 85, 105, 0.2)'
          }}>
            <div style={{
              fontSize: '9px',
              color: '#94a3b8',
              marginBottom: '3px',
              fontWeight: 500
            }}>Avg Confidence</div>
            <div style={{
              fontSize: '14px',
              fontWeight: 800,
              color: '#facc15'
            }}>
              {(statistics.averageConfidence * 100).toFixed(0)}%
            </div>
          </div>
        </div>

        {/* Expanded Signal History - Full height section */}
        <div style={{
          marginTop: '12px',
          borderTop: '1px solid rgba(71, 85, 105, 0.25)',
          paddingTop: '12px',
          flex: '1',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'visible',
          minWidth: 0
        }}>
          <div style={{
            fontSize: '12px',
            fontWeight: 600,
            color: '#94a3b8',
            marginBottom: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            textTransform: 'uppercase',
            letterSpacing: '0.03em'
          }}>
            📊 Signal History <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 400, marginLeft: 'auto' }}>
              {signalHistory.length} high-confidence
            </span>
          </div>

          {/* Signal History List - Scrollable */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            flex: '1',
            overflowY: 'auto',
            overflowX: 'visible',
            paddingRight: '6px',
            minWidth: 0
          }}>
            {signalHistory && signalHistory.length > 0 ? (
              signalHistory.slice(0, 20).map((signal, idx) => {
                const expiresAt = signal.expiresAt ? new Date(signal.expiresAt).getTime() : (signal.timestamp ? new Date(signal.timestamp).getTime() + 5 * 60000 : now + 5 * 60000);
                const remainingMs = Math.max(0, expiresAt - now);
                const isExpired = remainingMs <= 0;
                const isExpiringSoon = remainingMs <= 60000; // Less than 1 minute
                const isRecent = now - (signal.timestamp ? new Date(signal.timestamp).getTime() : now) < 30000; // Within last 30 seconds
                
                const direction = signal.direction?.toLowerCase() || 'buy';
                const isLong = direction === 'buy';
                
                return (
                  <div
                    key={`${signal.symbol}-${signal.timestamp}-${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: isExpired 
                        ? 'rgba(30, 41, 59, 0.25)' 
                        : isExpiringSoon 
                        ? 'rgba(248, 113, 113, 0.08)' 
                        : isRecent
                        ? 'rgba(34, 197, 94, 0.08)'
                        : 'rgba(30, 41, 59, 0.4)',
                      border: isExpired 
                        ? '1px solid rgba(71, 85, 105, 0.15)' 
                        : isExpiringSoon 
                        ? '1px solid rgba(248, 113, 113, 0.3)' 
                        : isRecent
                        ? '1px solid rgba(34, 197, 94, 0.3)'
                        : '1px solid rgba(71, 85, 105, 0.2)',
                      transition: 'all 200ms ease',
                      overflow: 'visible',
                      position: 'relative',
                      minWidth: 0,
                      pointerEvents: 'auto',
                      opacity: 1
                    }}
                  >
                    {/* Direction Indicator */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '28px',
                      height: '28px',
                      borderRadius: '6px',
                      background: isLong ? 'rgba(34, 197, 94, 0.2)' : 'rgba(248, 113, 113, 0.2)',
                      border: `1px solid ${isLong ? 'rgba(34, 197, 94, 0.4)' : 'rgba(248, 113, 113, 0.4)'}`,
                      fontSize: '14px',
                      fontWeight: 700,
                      color: isLong ? '#22c55e' : '#f87171',
                      flexShrink: 0
                    }}>
                      {isLong ? '📈' : '📉'}
                    </div>

                    {/* Symbol & Direction */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                      minWidth: '60px'
                    }}>
                      <div style={{
                        fontSize: '13px',
                        fontWeight: 700,
                        color: '#f8fafc'
                      }}>
                        {formatCurrency(signal.symbol || 'N/A')}
                      </div>
                      <div style={{
                        fontSize: '10px',
                        color: isLong ? '#22c55e' : '#f87171',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.02em'
                      }}>
                        {isLong ? 'Buy Up' : 'Sell Down'}
                      </div>
                    </div>

                    {/* Entry Time */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                      fontSize: '10px',
                      color: '#94a3b8',
                      flex: '0 0 auto'
                    }}>
                      <div style={{ fontWeight: 500, fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.02em', color: '#64748b' }}>Entry</div>
                      <div style={{ fontWeight: 600, color: '#cbd5e1' }}>
                        {signal.timestamp ? formatSignalTime(signal.timestamp) : 'N/A'}
                      </div>
                    </div>

                    {/* Trading Window Duration */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                      fontSize: '10px',
                      color: '#94a3b8',
                      flex: '0 0 auto',
                      textAlign: 'center'
                    }}>
                      <div style={{ fontWeight: 500, fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.02em', color: '#64748b' }}>Duration</div>
                      <div style={{ fontWeight: 600, color: '#fbbf24' }}>
                        {signal.durationSeconds ? `${Math.round(signal.durationSeconds / 60)}m` : '5m'}
                      </div>
                    </div>

                    {/* Countdown Timer */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                      fontSize: '10px',
                      flex: '0 0 auto',
                      textAlign: 'center',
                      padding: '6px 8px',
                      borderRadius: '6px',
                      background: isExpired ? 'rgba(71, 85, 105, 0.15)' : isExpiringSoon ? 'rgba(248, 113, 113, 0.15)' : 'rgba(56, 189, 248, 0.15)',
                      border: `1px solid ${isExpired ? 'rgba(71, 85, 105, 0.25)' : isExpiringSoon ? 'rgba(248, 113, 113, 0.3)' : 'rgba(56, 189, 248, 0.3)'}`
                    }}>
                      <div style={{ fontWeight: 500, fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.02em', color: '#94a3b8' }}>Expires</div>
                      <div style={{
                        fontWeight: 700,
                        fontSize: '12px',
                        color: isExpired ? '#94a3b8' : isExpiringSoon ? '#f87171' : '#38bdf8',
                        fontFamily: 'monospace',
                        letterSpacing: '0.02em'
                      }}>
                        {isExpired ? 'EXPIRED' : formatCountdown(remainingMs)}
                      </div>
                    </div>

                    {/* Confidence */}
                    {signal.confidence !== undefined && (
                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        fontSize: '10px',
                        textAlign: 'center',
                        flex: '0 0 auto'
                      }}>
                        <div style={{ fontWeight: 500, fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.02em', color: '#64748b' }}>Conf</div>
                        <div style={{
                          fontWeight: 700,
                          fontSize: '12px',
                          color: signal.confidence >= 0.8 ? '#22c55e' : signal.confidence >= 0.6 ? '#facc15' : '#f87171'
                        }}>
                          {(signal.confidence * 100).toFixed(0)}%
                        </div>
                      </div>
                    )}

                    {/* Manual Trade Arrows */}
                    <div style={{
                      display: 'flex',
                      gap: '6px',
                      flex: '0 0 auto',
                      alignItems: 'center',
                      pointerEvents: 'auto',
                      zIndex: 10
                    }}>
                      {/* Buy/Up Arrow */}
                      <button
                        onClick={() => handleSignalTrade(signal, 'buy')}
                        title={`Buy ${formatCurrency(signal.symbol)}`}
                        disabled={false}
                        style={{
                          background: 'rgba(34, 197, 94, 0.15)',
                          border: '1px solid rgba(34, 197, 94, 0.4)',
                          color: '#22c55e',
                          padding: '6px 8px',
                          borderRadius: '4px',
                          cursor: 'pointer !important',
                          fontSize: '16px',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '28px',
                          height: '28px',
                          transition: 'all 150ms ease',
                          flexShrink: 0,
                          pointerEvents: 'auto !important',
                          zIndex: 1000,
                          opacity: 1,
                          userSelect: 'none',
                          WebkitUserSelect: 'none',
                          position: 'relative',
                          filter: 'none',
                          textShadow: 'none'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = 'rgba(34, 197, 94, 0.25)';
                          e.currentTarget.style.boxShadow = '0 0 12px rgba(34, 197, 94, 0.3)';
                          e.currentTarget.style.opacity = '1';
                          e.currentTarget.style.pointerEvents = 'auto';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'rgba(34, 197, 94, 0.15)';
                          e.currentTarget.style.boxShadow = 'none';
                          e.currentTarget.style.opacity = '1';
                          e.currentTarget.style.pointerEvents = 'auto';
                        }}
                      >
                        ↑
                      </button>

                      {/* Sell/Down Arrow */}
                      <button
                        onClick={() => handleSignalTrade(signal, 'sell')}
                        title={`Sell ${formatCurrency(signal.symbol)}`}
                        disabled={false}
                        style={{
                          background: 'rgba(248, 113, 113, 0.15)',
                          border: '1px solid rgba(248, 113, 113, 0.4)',
                          color: '#f87171',
                          padding: '6px 8px',
                          borderRadius: '4px',
                          cursor: 'pointer !important',
                          fontSize: '16px',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '28px',
                          height: '28px',
                          transition: 'all 150ms ease',
                          flexShrink: 0,
                          pointerEvents: 'auto !important',
                          zIndex: 1000,
                          opacity: 1,
                          userSelect: 'none',
                          WebkitUserSelect: 'none',
                          position: 'relative',
                          filter: 'none',
                          textShadow: 'none'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = 'rgba(248, 113, 113, 0.25)';
                          e.currentTarget.style.boxShadow = '0 0 12px rgba(248, 113, 113, 0.3)';
                          e.currentTarget.style.opacity = '1';
                          e.currentTarget.style.pointerEvents = 'auto';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'rgba(248, 113, 113, 0.15)';
                          e.currentTarget.style.boxShadow = 'none';
                          e.currentTarget.style.opacity = '1';
                          e.currentTarget.style.pointerEvents = 'auto';
                        }}
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={{
                padding: '24px 16px',
                textAlign: 'center',
                color: '#64748b',
                fontSize: '12px',
                background: 'rgba(30, 41, 59, 0.25)',
                borderRadius: '8px',
                border: '1px solid rgba(71, 85, 105, 0.15)'
              }}>
                <div style={{ fontSize: '28px', marginBottom: '8px' }}>📭</div>
                No signals yet. Start the bot to generate trading signals.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Info */}
      <div style={{
        borderTop: '1px solid rgba(71, 85, 105, 0.25)',
        padding: '12px 24px',
        fontSize: '10px',
        color: '#64748b',
        fontWeight: 500,
        background: 'rgba(15, 23, 42, 0.3)'
      }}>
        ✓ Real-time signal tracking with automatic expiry • Countdowns update every 500ms
      </div>
    </div>
  );
}