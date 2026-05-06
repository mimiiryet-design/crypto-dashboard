/**
 * Notifications Panel
 * Displays real-time market condition suggestions and trading alerts
 * Integrated with MarketConditionAnalyzer
 */

import React, { useState, useEffect } from 'react';
import { marketConditionAnalyzer } from '../services/MarketConditionAnalyzer';
import { NotificationManager } from '../notifications/NotificationManager';
import { CardContainer, HeaderStyle, StatCardStyle } from '../styles/monitorStyles';
import { getSelectedProfile, getProfileByKey, TRADING_PROFILES } from '../services/MultiTimeframeSettingsProvider';

export function NotificationsPanel({ selectedSymbols = [] }) {
  const [notifications, setNotifications] = useState([]);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [maxNotifications] = useState(50);
  const [handlerCache] = useState(new Map());
  const [notificationManager] = useState(() => new NotificationManager());
  const [showStats, setShowStats] = useState(false);
  const [currentProfile, setCurrentProfile] = useState(() => getSelectedProfile());
  const [monitoringEnabled, setMonitoringEnabled] = useState(() => {
    try {
      const stored = localStorage.getItem('notifications-monitoring-enabled');
      return stored !== null ? JSON.parse(stored) : true;
    } catch {
      return true;
    }
  });
  const [allowedConditions, setAllowedConditions] = useState(() => {
    try {
      const stored = localStorage.getItem('notifications-allowed-conditions');
      return stored ? JSON.parse(stored) : { FAVORABLE: true, NEUTRAL: false, UNFAVORABLE: false };
    } catch {
      return { FAVORABLE: true, NEUTRAL: false, UNFAVORABLE: false };
    }
  });
  const [useSelectedProfile, setUseSelectedProfile] = useState(() => {
    try {
      const stored = localStorage.getItem('notifications-use-selected-profile');
      return stored !== null ? JSON.parse(stored) : false;
    } catch {
      return false;
    }
  });
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    try {
      const cached = localStorage.getItem('notifications-panel-cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        setNotifications(parsed);
      }
    } catch (err) {
      console.warn('Failed to load cached notifications:', err);
    }
  }, []);

  useEffect(() => {
    const checkProfileChange = () => {
      const profile = getSelectedProfile();
      setCurrentProfile(profile);
    };

    const interval = setInterval(checkProfileChange, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const setupServiceWorkerMonitoring = async () => {
      if (!navigator.serviceWorker) {
        console.warn('[NotificationsPanel] Service Worker not supported');
        return;
      }

      try {
        await navigator.serviceWorker.ready;
        
        let controller = navigator.serviceWorker.controller;
        let retries = 0;
        const maxRetries = 5;

        while (!controller && retries < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, 100));
          controller = navigator.serviceWorker.controller;
          retries++;
        }

        if (!controller) {
          console.warn('[NotificationsPanel] No active service worker controller after retries');
          return;
        }

        if (monitoringEnabled && selectedSymbols && selectedSymbols.length > 0) {
          console.log('[NotificationsPanel] Sending monitoring config to SW:', {
            symbols: selectedSymbols,
            conditions: allowedConditions
          });

          const channel = new MessageChannel();

          channel.port1.onmessage = (event) => {
            const { type, alerts } = event.data || {};
            if (type === 'BACKGROUND_MARKET_DATA' && alerts) {
              console.log('[NotificationsPanel] Received background market data:', alerts);
            }
          };
          channel.port1.start();

          controller.postMessage({
            type: 'START_BACKGROUND_MONITORING',
            payload: {
              symbols: selectedSymbols,
              allowedConditions: allowedConditions,
              checkInterval: 10000
            }
          }, [channel.port2]);
        } else if (controller) {
          controller.postMessage({
            type: 'STOP_BACKGROUND_MONITORING'
          });
        }
      } catch (err) {
        console.warn('[NotificationsPanel] Service Worker setup error:', err);
      }
    };

    setupServiceWorkerMonitoring();
  }, [monitoringEnabled, selectedSymbols, allowedConditions]);

  useEffect(() => {
    if (!selectedSymbols || selectedSymbols.length === 0 || !monitoringEnabled) {
      if (handlerCache.size > 0) {
        handlerCache.forEach((handler, symbol) => {
          marketConditionAnalyzer.stopMonitoring(symbol, handler);
        });
        handlerCache.clear();
        setIsMonitoring(false);
      }
      return;
    }

    const setupMonitoring = () => {
      selectedSymbols.forEach(symbol => {
        if (handlerCache.has(symbol)) return;

        const handleConditionChange = (condition) => {
          if (!allowedConditions[condition.tradingCondition]) return;

          let profileToShow = condition.suggestedProfile;
          let isUsingSelected = false;

          if (useSelectedProfile && condition.tradingCondition !== 'UNFAVORABLE') {
            const selectedProfileKey = getSelectedProfile();
            const selectedProfileData = TRADING_PROFILES[selectedProfileKey];
            if (selectedProfileData) {
              profileToShow = {
                name: selectedProfileData.name,
                timeframes: selectedProfileData.timeframes,
                description: selectedProfileData.description
              };
              isUsingSelected = true;
            }
          }

          const notification = {
            id: `${symbol}-${Date.now()}`,
            symbol: symbol,
            timestamp: new Date().toISOString(),
            type: condition.changed ? 'CONDITION_CHANGE' : 'UPDATE',
            tradingCondition: condition.tradingCondition,
            riskLevel: condition.riskLevel,
            suggestedProfile: profileToShow,
            isUsingSelectedProfile: isUsingSelected,
            reason: condition.reason,
            metrics: condition.metrics,
            previousCondition: condition.previousCondition
          };

          setNotifications(prev => {
            const updated = [notification, ...prev];
            const sliced = updated.slice(0, maxNotifications);
            
            if (notificationManager.settings.persistenceEnabled) {
              try {
                localStorage.setItem('notifications-panel-cache', JSON.stringify(sliced));
              } catch (err) {
                console.warn('Failed to cache notifications:', err);
              }
            }
            
            return sliced;
          });
        };

        handlerCache.set(symbol, handleConditionChange);
        marketConditionAnalyzer.startMonitoring(symbol, handleConditionChange, 5000);
      });

      setIsMonitoring(true);
    };

    const cleanupMonitoring = () => {
      handlerCache.forEach((handler, symbol) => {
        if (!selectedSymbols.includes(symbol)) {
          marketConditionAnalyzer.stopMonitoring(symbol, handler);
          handlerCache.delete(symbol);
        }
      });
    };

    setupMonitoring();
    cleanupMonitoring();

    return () => {
      handlerCache.forEach((handler, symbol) => {
        marketConditionAnalyzer.stopMonitoring(symbol, handler);
      });
      handlerCache.clear();
      setIsMonitoring(false);
    };
  }, [selectedSymbols, maxNotifications, handlerCache, notificationManager, monitoringEnabled, allowedConditions, useSelectedProfile]);

  const clearNotifications = () => {
    setNotifications([]);
    try {
      localStorage.removeItem('notifications-panel-cache');
    } catch (err) {
      console.warn('Failed to clear cache:', err);
    }
  };

  const handleExport = () => {
    const exportData = {
      exportDate: new Date().toISOString(),
      count: notifications.length,
      notifications: notifications
    };
    
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `notifications-export-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getStorageStats = () => {
    return {
      totalNotifications: notifications.length,
      unreadCount: notifications.filter(n => !n.read).length,
      favorableCount: notifications.filter(n => n.tradingCondition === 'FAVORABLE').length,
      neutralCount: notifications.filter(n => n.tradingCondition === 'NEUTRAL').length,
      unfavorableCount: notifications.filter(n => n.tradingCondition === 'UNFAVORABLE').length
    };
  };

  const formatTimestamp = (timestamp) => {
    try {
      const date = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
      return date.toLocaleTimeString();
    } catch {
      return 'N/A';
    }
  };

  const toggleMonitoring = () => {
    const newValue = !monitoringEnabled;
    setMonitoringEnabled(newValue);
    try {
      localStorage.setItem('notifications-monitoring-enabled', JSON.stringify(newValue));
    } catch (err) {
      console.warn('Failed to save monitoring preference:', err);
    }
  };

  const toggleCondition = (condition) => {
    const updated = { ...allowedConditions, [condition]: !allowedConditions[condition] };
    setAllowedConditions(updated);
    try {
      localStorage.setItem('notifications-allowed-conditions', JSON.stringify(updated));
    } catch (err) {
      console.warn('Failed to save condition preferences:', err);
    }
  };

  const toggleUseSelectedProfile = () => {
    const newValue = !useSelectedProfile;
    setUseSelectedProfile(newValue);
    try {
      localStorage.setItem('notifications-use-selected-profile', JSON.stringify(newValue));
    } catch (err) {
      console.warn('Failed to save profile preference:', err);
    }
  };

  const getConditionColor = (condition) => {
    switch (condition) {
      case 'FAVORABLE':
        return '#10b981';
      case 'NEUTRAL':
        return '#8b5cf6';
      case 'UNFAVORABLE':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  };

  const getConditionEmoji = (condition) => {
    switch (condition) {
      case 'FAVORABLE':
        return '✅';
      case 'NEUTRAL':
        return '❓';
      case 'UNFAVORABLE':
        return '🚫';
      default:
        return '📢';
    }
  };

  const profileInfo = getProfileByKey(currentProfile);

  return (
    <div style={CardContainer}>
      <div style={HeaderStyle}>
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
            🔔 Notifications {selectedSymbols.length > 0 && `- ${selectedSymbols.join(', ')}`}
          </h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
            {profileInfo ? `${profileInfo.name} Profile • ${profileInfo.timeframes.join(' → ')}` : 'Real-time market condition suggestions and alerts'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {profileInfo && (
            <div style={{
              padding: '4px 8px',
              backgroundColor: 'rgba(56, 189, 248, 0.15)',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              borderRadius: '4px',
              fontSize: '11px',
              color: '#38bdf8',
              fontWeight: 600
            }}>
              🎯 {profileInfo.name}
            </div>
          )}
          <div
            style={{
              display: 'inline-block',
              width: '12px',
              height: '12px',
              borderRadius: '50%',
              backgroundColor: isMonitoring ? '#10b981' : '#ef4444',
              animation: isMonitoring ? 'pulse 2s infinite' : 'none'
            }}
          />
          <span style={{ fontSize: '12px', color: isMonitoring ? '#10b981' : '#ef4444' }}>
            {isMonitoring ? 'Monitoring' : 'Stopped'}
          </span>
        </div>
      </div>

      {/* Status Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '20px' }}>
        <div style={StatCardStyle}>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>Total Notifications</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#38bdf8' }}>{notifications.length}</div>
        </div>
        <div style={StatCardStyle}>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>Favorable</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#10b981' }}>
            {notifications.filter(n => n.tradingCondition === 'FAVORABLE').length}
          </div>
        </div>
        <div style={StatCardStyle}>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>Neutral</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#8b5cf6' }}>
            {notifications.filter(n => n.tradingCondition === 'NEUTRAL').length}
          </div>
        </div>
        <div style={StatCardStyle}>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>Unfavorable</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#ef4444' }}>
            {notifications.filter(n => n.tradingCondition === 'UNFAVORABLE').length}
          </div>
        </div>
      </div>

      {/* Control Panel */}
      <div style={{
        backgroundColor: '#1e293b',
        border: '1px solid #334155',
        borderRadius: '8px',
        padding: '12px',
        marginBottom: '16px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div style={{ fontWeight: 600, fontSize: '13px', color: '#cbd5e1' }}>⚙️ Monitoring Control</div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            style={{
              padding: '4px 8px',
              backgroundColor: showSettings ? '#334155' : 'transparent',
              color: '#94a3b8',
              border: '1px solid #475569',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 600,
              transition: 'all 0.2s'
            }}
            onMouseOver={(e) => e.target.style.backgroundColor = '#334155'}
            onMouseOut={(e) => e.target.style.backgroundColor = showSettings ? '#334155' : 'transparent'}
          >
            {showSettings ? '▼' : '▶'} Settings
          </button>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: showSettings ? '12px' : '0' }}>
          <button
            onClick={toggleMonitoring}
            style={{
              padding: '8px 16px',
              backgroundColor: monitoringEnabled ? '#10b981' : '#ef4444',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 600,
              transition: 'all 0.2s'
            }}
            onMouseOver={(e) => e.target.opacity = '0.8'}
            onMouseOut={(e) => e.target.opacity = '1'}
          >
            {monitoringEnabled ? '⏸️ Stop Monitoring' : '▶️ Start Monitoring'}
          </button>
          <span style={{ fontSize: '12px', color: '#94a3b8' }}>
            Status: <span style={{ color: monitoringEnabled ? '#10b981' : '#ef4444', fontWeight: 600 }}>
              {monitoringEnabled ? 'ACTIVE' : 'PAUSED'}
            </span>
          </span>
        </div>

        {showSettings && (
          <div style={{
            backgroundColor: '#0f172a',
            borderRadius: '6px',
            padding: '12px',
            borderLeft: '3px solid #38bdf8'
          }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '12px' }}>
              📊 Trade in these market conditions:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '10px', marginBottom: '16px' }}>
              {['FAVORABLE', 'NEUTRAL', 'UNFAVORABLE'].map(condition => (
                <label
                  key={condition}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px',
                    backgroundColor: '#1e293b',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    border: allowedConditions[condition] ? `2px solid ${getConditionColor(condition)}` : '1px solid #334155',
                    transition: 'all 0.2s'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={allowedConditions[condition]}
                    onChange={() => toggleCondition(condition)}
                    style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                  />
                  <span style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: getConditionColor(condition)
                  }}>
                    {condition}
                  </span>
                </label>
              ))}
            </div>

            <div style={{ 
              backgroundColor: '#1e293b', 
              borderRadius: '4px', 
              padding: '10px', 
              border: useSelectedProfile ? '2px solid #38bdf8' : '1px solid #334155',
              marginBottom: '10px'
            }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={useSelectedProfile}
                  onChange={toggleUseSelectedProfile}
                  style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: '#38bdf8' }}>
                    🎯 Use Selected Profile
                  </div>
                  <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>
                    {useSelectedProfile ? `Use ${getProfileByKey(getSelectedProfile())?.name || 'selected'} for all symbols` : 'Use AI-suggested profiles per symbol'}
                  </div>
                </div>
              </label>
            </div>

            <div style={{ fontSize: '11px', color: '#64748b', fontStyle: 'italic' }}>
              💡 <strong>Conditions:</strong> Select "FAVORABLE" for safe trades, "NEUTRAL" for uncertain, or "UNFAVORABLE" for more signals. <br/>
              💡 <strong>Profile:</strong> Enable to use your selected trading profile for all symbols, or disable for AI-suggested profiles per market condition.
            </div>
          </div>
        )}
      </div>

      {/* Notifications List */}
      <div style={{ 
        backgroundColor: '#0f172a',
        borderRadius: '8px',
        maxHeight: '600px',
        overflowY: 'auto',
        border: '1px solid #334155'
      }}>
        {notifications.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8' }}>
            No notifications yet. {selectedSymbols.length > 0 ? 'Waiting for market data...' : 'Select symbols first.'}
          </div>
        ) : (
          <div>
            {notifications.map((notif, idx) => (
              <div
                key={notif.id}
                style={{
                  padding: '12px',
                  borderBottom: idx < notifications.length - 1 ? '1px solid #1e293b' : 'none',
                  backgroundColor: idx % 2 === 0 ? 'transparent' : '#1e293b33'
                }}
              >
                {/* Header Row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '16px' }}>
                      {getConditionEmoji(notif.tradingCondition)}
                    </span>
                    <span style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: getConditionColor(notif.tradingCondition)
                    }}>
                      {notif.tradingCondition}
                    </span>
                    <span style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#38bdf8',
                      backgroundColor: 'rgba(56, 189, 248, 0.15)',
                      padding: '2px 6px',
                      borderRadius: '3px'
                    }}>
                      {notif.symbol}
                    </span>
                  </div>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                    {formatTimestamp(notif.timestamp)}
                  </span>
                </div>

                {/* Condition Change Indicator */}
                {notif.previousCondition && (
                  <div style={{ fontSize: '11px', color: '#cbd5e1', marginBottom: '8px' }}>
                    Change: {notif.previousCondition} → {notif.tradingCondition}
                  </div>
                )}

                {/* Reason */}
                <div style={{ fontSize: '12px', color: '#cbd5e1', marginBottom: '8px' }}>
                  {notif.reason}
                </div>

                {/* Metrics */}
                {notif.metrics && (
                  <div style={{
                    fontSize: '11px',
                    color: '#94a3b8',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))',
                    gap: '8px',
                    marginBottom: '8px'
                  }}>
                    {notif.metrics.volatility !== undefined && typeof notif.metrics.volatility === 'number' && (
                      <div>
                        <span style={{ color: '#64748b' }}>Volatility:</span> {(notif.metrics.volatility * 100).toFixed(2)}%
                      </div>
                    )}
                    {notif.metrics.trendStrength !== undefined && typeof notif.metrics.trendStrength === 'number' && (
                      <div>
                        <span style={{ color: '#64748b' }}>Trend:</span> {(notif.metrics.trendStrength * 100).toFixed(0)}%
                      </div>
                    )}
                    {notif.metrics.rsi !== undefined && typeof notif.metrics.rsi === 'number' && (
                      <div>
                        <span style={{ color: '#64748b' }}>RSI:</span> {notif.metrics.rsi.toFixed(1)}
                      </div>
                    )}
                  </div>
                )}

                {/* Profile Display */}
                {notif.suggestedProfile && notif.suggestedProfile.name !== 'AVOID' && (
                  <div style={{
                    fontSize: '11px',
                    padding: '6px 8px',
                    backgroundColor: notif.isUsingSelectedProfile ? '#1e2e4a' : '#1e293b',
                    borderRadius: '4px',
                    color: notif.isUsingSelectedProfile ? '#60a5fa' : '#38bdf8',
                    borderLeft: `3px solid ${notif.isUsingSelectedProfile ? '#0ea5e9' : getConditionColor(notif.tradingCondition)}`
                  }}>
                    {notif.isUsingSelectedProfile ? '✓ Selected Profile:' : '💡 Suggested Profile:'} <strong>{notif.suggestedProfile.name}</strong>
                    <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '4px' }}>
                      {notif.suggestedProfile.timeframes?.join(' → ')}
                    </div>
                  </div>
                )}

                {/* Avoid Trading Warning */}
                {notif.suggestedProfile && notif.suggestedProfile.name === 'AVOID' && (
                  <div style={{
                    fontSize: '11px',
                    padding: '8px',
                    backgroundColor: '#7f1d1d',
                    borderRadius: '4px',
                    color: '#fecaca',
                    borderLeft: '3px solid #ef4444',
                    fontWeight: 600
                  }}>
                    ⛔ TRADING DISABLED - Market conditions unfavorable. Signals will be suppressed.
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div style={{ marginTop: '12px', display: 'flex', gap: '8px', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <button
          onClick={() => setShowStats(!showStats)}
          style={{
            padding: '6px 12px',
            backgroundColor: '#1e293b',
            color: '#38bdf8',
            border: '1px solid #334155',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px',
            fontWeight: 600,
            transition: 'all 0.2s'
          }}
          onMouseOver={(e) => {
            e.target.style.backgroundColor = '#334155';
            e.target.style.borderColor = '#475569';
          }}
          onMouseOut={(e) => {
            e.target.style.backgroundColor = '#1e293b';
            e.target.style.borderColor = '#334155';
          }}
        >
          📊 {showStats ? 'Hide' : 'Show'} Stats
        </button>
        <div style={{ display: 'flex', gap: '8px' }}>
          {notifications.length > 0 && (
            <>
              <button
                onClick={handleExport}
                style={{
                  padding: '6px 12px',
                  backgroundColor: '#1e293b',
                  color: '#10b981',
                  border: '1px solid #334155',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 600,
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => {
                  e.target.style.backgroundColor = '#0d3a2a';
                  e.target.style.borderColor = '#059669';
                }}
                onMouseOut={(e) => {
                  e.target.style.backgroundColor = '#1e293b';
                  e.target.style.borderColor = '#334155';
                }}
              >
                ⬇️ Export
              </button>
              <button
                onClick={clearNotifications}
                style={{
                  padding: '6px 12px',
                  backgroundColor: '#1e293b',
                  color: '#fecaca',
                  border: '1px solid #334155',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 600,
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => {
                  e.target.style.backgroundColor = '#7f1d1d';
                  e.target.style.borderColor = '#dc2626';
                }}
                onMouseOut={(e) => {
                  e.target.style.backgroundColor = '#1e293b';
                  e.target.style.borderColor = '#334155';
                }}
              >
                🗑️ Clear All
              </button>
            </>
          )}
        </div>
      </div>

      {/* Storage Stats */}
      {showStats && (
        <div style={{
          marginTop: '12px',
          padding: '12px',
          backgroundColor: '#1e293b',
          borderRadius: '8px',
          border: '1px solid #334155',
          fontSize: '12px',
          color: '#cbd5e1'
        }}>
          <div style={{ fontWeight: 600, marginBottom: '8px', color: '#38bdf8' }}>💾 Storage Stats</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '8px' }}>
            <div>
              <span style={{ color: '#94a3b8' }}>Total:</span> {getStorageStats().totalNotifications}
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Favorable:</span> <span style={{ color: '#10b981' }}>{getStorageStats().favorableCount}</span>
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Caution:</span> <span style={{ color: '#f59e0b' }}>{getStorageStats().cautionCount}</span>
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Neutral:</span> <span style={{ color: '#8b5cf6' }}>{getStorageStats().neutralCount}</span>
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Unfavorable:</span> <span style={{ color: '#ef4444' }}>{getStorageStats().unfavorableCount}</span>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}

export default NotificationsPanel;
