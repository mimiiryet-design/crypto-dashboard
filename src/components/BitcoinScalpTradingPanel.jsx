/**
 * 🎯 BITCOIN SCALP TRADING PANEL
 * 
 * Dedicated high-performance scalp trading interface for Bitcoin (BTCUSDT)
 * Integrates with InfiniteCapabilitiesMonitor for AI-powered trading signals
 * 
 * Features:
 * - Real-time Bitcoin price updates from Binance
 * - AI-powered trading signals with confidence scores
 * - Entry/exit price calculations with risk management
 * - Active trade tracking with P&L calculations
 * - Performance statistics and win rate tracking
 * - Advanced signal filtering and management
 * - Trade history and analysis
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { apiConfig } from '../utils/ApiConfig.js';

const BitcoinScalpTradingPanel = () => {
  // ============ STATE ============
  const [activeTab, setActiveTab] = useState('signals'); // signals, trades, history, stats
  const [isActive, setIsActive] = useState(false);
  const [currentPrice, setCurrentPrice] = useState(0);
  const [priceChange24h, setPriceChange24h] = useState(0);
  const [signals, setSignals] = useState([]); // All signals with formatting
  const [activeTrades, setActiveTrades] = useState([]); // Currently open trades
  const [tradeHistory, setTradeHistory] = useState([]); // Completed trades
  const [filteredSignals, setFilteredSignals] = useState([]); // Displayed signals
  
  // Settings and filters
  const [settings, setSettings] = useState({
    confidenceThreshold: 0.60,
    maxOpenTrades: 3,
    riskPerTrade: 2, // %
    autoExecute: false,
    signalSource: 'all' // 'all', 'infinite-monitor', 'internal'
  });
  
  // Statistics
  const [stats, setStats] = useState({
    totalSignals: 0,
    successfulTrades: 0,
    failedTrades: 0,
    winRate: 0,
    totalProfit: 0,
    totalLoss: 0,
    profitFactor: 0,
    averageWin: 0,
    averageLoss: 0
  });

  // UI states
  const [showSettings, setShowSettings] = useState(false);
  const [selectedSignal, setSelectedSignal] = useState(null);
  const [notification, setNotification] = useState(null);

  // ============ REFS ============
  const priceUpdateIntervalRef = useRef(null);
  const signalCounterRef = useRef(0);
  const tradeCounterRef = useRef(0);

  // ============ INITIALIZATION & CLEANUP ============
  useEffect(() => {
    // Fetch initial Bitcoin price
    fetchBitcoinPrice();
    
    // Start price updates every 3 seconds
    priceUpdateIntervalRef.current = setInterval(() => {
      fetchBitcoinPrice();
    }, 3000);

    return () => {
      if (priceUpdateIntervalRef.current) {
        clearInterval(priceUpdateIntervalRef.current);
      }
    };
  }, []);

  // ============ INFINITE MONITOR SIGNAL LISTENER ============
  useEffect(() => {
    if (!isActive) return;

    const handleInfiniteMonitorSignal = (event) => {
      const signal = event.detail;
      
      // Only process BTC signals
      if (signal.symbol !== 'BTC-USDT' && signal.symbol !== 'BTCUSDT' && signal.symbol !== 'BTC/USDT') {
        return;
      }

      console.log('📡 [Bitcoin Scalp Panel] Received signal from InfiniteMonitor:', signal);

      // Filter by confidence threshold
      if (signal.confidence < settings.confidenceThreshold) {
        console.log(`⚠️ [Bitcoin Scalp Panel] Signal confidence ${(signal.confidence * 100).toFixed(0)}% below threshold ${(settings.confidenceThreshold * 100).toFixed(0)}%`);
        return;
      }

      // Format signal for display
      const formattedSignal = formatSignal(signal);
      console.log('✅ [Bitcoin Scalp Panel] Formatted signal:', formattedSignal);

      // Add to signals list
      setSignals(prev => [formattedSignal, ...prev].slice(0, 20));
      signalCounterRef.current++;

      // Update total signals stat
      setStats(prev => ({
        ...prev,
        totalSignals: prev.totalSignals + 1
      }));

      // Show notification
      showNotification(`🎯 ${formattedSignal.direction.toUpperCase()} Signal - ${(formattedSignal.confidence * 100).toFixed(0)}% Confidence`, 'info');
    };

    window.addEventListener('infinite-monitor-signal', handleInfiniteMonitorSignal);
    console.log('✅ [Bitcoin Scalp Panel] Event listener attached');

    return () => {
      window.removeEventListener('infinite-monitor-signal', handleInfiniteMonitorSignal);
      console.log('🧹 [Bitcoin Scalp Panel] Event listener removed');
    };
  }, [isActive, settings.confidenceThreshold]);

  // ============ API CALLS ============
  const fetchBitcoinPrice = async () => {
    try {
      const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';
      const response = await axios.post(`${backendUrl}/api/market-data/ticker`, {
        symbol: 'BTC-USDT',
        exchange: 'coinbase'
      }, {
        timeout: 5000
      });
      
      if (response.data.success && response.data.data) {
        const price = parseFloat(response.data.data.lastPrice);
        const change = parseFloat(response.data.data.priceChangePercent);
        
        setCurrentPrice(price);
        setPriceChange24h(change);
      }
    } catch (error) {
      console.error('Failed to fetch Bitcoin price:', error.message);
    }
  };

  // ============ SIGNAL PROCESSING ============
  const formatSignal = (rawSignal) => {
    const timestamp = new Date(rawSignal.timestamp);
    const direction = (rawSignal.direction || 'buy').toLowerCase();
    
    // Calculate entry price (use current price)
    const entryPrice = currentPrice;
    
    // Calculate stop loss (2% from entry)
    const stopLoss = direction === 'buy' 
      ? entryPrice * 0.98
      : entryPrice * 1.02;
    
    // Calculate take profit (2% from entry)
    const takeProfit = direction === 'buy'
      ? entryPrice * 1.02
      : entryPrice * 0.98;

    return {
      id: `signal-${Date.now()}-${signalCounterRef.current}`,
      timestamp,
      direction,
      confidence: rawSignal.confidence || 0,
      strength: rawSignal.strength || 'medium',
      entryPrice,
      stopLoss,
      takeProfit,
      riskReward: Math.abs((takeProfit - entryPrice) / (entryPrice - stopLoss)).toFixed(2),
      technicalScore: rawSignal.technicalScore || 0,
      sentimentScore: rawSignal.sentimentScore || 0,
      riskLevel: rawSignal.riskLevel || 'medium',
      source: 'infinite-monitor',
      status: 'pending'
    };
  };

  // ============ TRADE MANAGEMENT ============
  const executeTrade = (signal) => {
    if (activeTrades.length >= settings.maxOpenTrades) {
      showNotification('❌ Max open trades reached', 'error');
      return;
    }

    const trade = {
      id: `trade-${Date.now()}-${tradeCounterRef.current++}`,
      signalId: signal.id,
      direction: signal.direction,
      entryPrice: signal.entryPrice,
      stopLoss: signal.stopLoss,
      takeProfit: signal.takeProfit,
      confidence: signal.confidence,
      openTime: new Date(),
      quantity: 0.001, // Mock quantity (1000 satoshis)
      status: 'open',
      currentPrice: currentPrice,
      unrealizedPnL: 0,
      variant: 'OTC'
    };

    setActiveTrades(prev => [...prev, trade]);
    setSignals(prev => 
      prev.map(s => s.id === signal.id ? { ...s, status: 'executed' } : s)
    );

    showNotification(`✅ Trade executed - ${signal.direction.toUpperCase()} (OTC) @ $${signal.entryPrice.toFixed(2)}`, 'success');
    console.log('📊 [Bitcoin Scalp Panel] Trade executed:', trade);

    window.dispatchEvent(new CustomEvent('iqcent-signal', {
      detail: {
        symbol: 'BTC-USDT',
        direction: signal.direction,
        confidence: signal.confidence,
        durationSeconds: 10,
        tradeVariant: 'OTC',
        accountType: 'demo',
        expiresAt: new Date(Date.now() + 10000).toISOString()
      }
    }));
  };

  const closeTrade = (trade, exitPrice) => {
    const pnl = trade.direction === 'buy'
      ? (exitPrice - trade.entryPrice) * trade.quantity * 100
      : (trade.entryPrice - exitPrice) * trade.quantity * 100;

    const closedTrade = {
      ...trade,
      closeTime: new Date(),
      exitPrice,
      pnl,
      status: 'closed'
    };

    // Move to history
    setTradeHistory(prev => [closedTrade, ...prev]);
    
    // Remove from active trades
    setActiveTrades(prev => prev.filter(t => t.id !== trade.id));

    // Update stats
    updateStats(closedTrade);

    showNotification(
      `✅ Trade closed - ${pnl >= 0 ? 'Win' : 'Loss'} $${Math.abs(pnl).toFixed(2)}`,
      pnl >= 0 ? 'success' : 'error'
    );

    console.log('📊 [Bitcoin Scalp Panel] Trade closed:', closedTrade);
  };

  const updateStats = (closedTrade) => {
    setStats(prev => {
      const newStats = { ...prev };
      newStats.totalProfit += closedTrade.pnl > 0 ? closedTrade.pnl : 0;
      newStats.totalLoss += closedTrade.pnl < 0 ? Math.abs(closedTrade.pnl) : 0;

      if (closedTrade.pnl > 0) {
        newStats.successfulTrades += 1;
        newStats.averageWin = newStats.totalProfit / newStats.successfulTrades;
      } else {
        newStats.failedTrades += 1;
        newStats.averageLoss = newStats.totalLoss / newStats.failedTrades;
      }

      const totalTrades = newStats.successfulTrades + newStats.failedTrades;
      newStats.winRate = totalTrades > 0 ? (newStats.successfulTrades / totalTrades) * 100 : 0;
      newStats.profitFactor = newStats.totalLoss > 0 ? newStats.totalProfit / newStats.totalLoss : newStats.totalProfit > 0 ? 100 : 0;

      return newStats;
    });
  };

  // ============ UI HELPERS ============
  const showNotification = (message, type = 'info') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const updateActiveTradePrices = () => {
    setActiveTrades(prev =>
      prev.map(trade => ({
        ...trade,
        currentPrice,
        unrealizedPnL: trade.direction === 'buy'
          ? (currentPrice - trade.entryPrice) * trade.quantity * 100
          : (trade.entryPrice - currentPrice) * trade.quantity * 100
      }))
    );
  };

  // Update P&L on price change
  useEffect(() => {
    updateActiveTradePrices();
  }, [currentPrice]);

  // ============ RENDER HELPERS ============
  const getDirectionColor = (direction) => direction === 'buy' ? '#10b981' : '#ef4444';
  const getDirectionIcon = (direction) => direction === 'buy' ? '▲' : '▼';
  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.8) return '#10b981';
    if (confidence >= 0.6) return '#3b82f6';
    return '#f59e0b';
  };

  const formatPrice = (price) => new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(price);

  // ============ RENDER ============
  return (
    <div style={{
      background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(30, 41, 59, 0.95))',
      borderRadius: '16px',
      border: '1px solid rgba(148, 163, 184, 0.25)',
      color: '#e2e8f0',
      padding: '0',
      minHeight: '600px',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: "'Inter', sans-serif"
    }}>
      {/* ============ HEADER ============ */}
      <div style={{
        padding: '20px',
        borderBottom: '1px solid rgba(71, 85, 105, 0.25)',
        background: 'rgba(15, 23, 42, 0.4)'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '12px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <h2 style={{
              fontSize: '20px',
              fontWeight: 'bold',
              margin: 0,
              color: '#f1f5f9'
            }}>
              🎯 Bitcoin Scalp Trading Panel
            </h2>
          </div>
          <button
            onClick={() => setIsActive(!isActive)}
            style={{
              padding: '10px 16px',
              borderRadius: '8px',
              border: 'none',
              background: isActive ? '#ef4444' : '#10b981',
              color: 'white',
              fontWeight: 'bold',
              cursor: 'pointer',
              fontSize: '14px',
              transition: 'all 0.3s'
            }}
          >
            {isActive ? '⏸ STOP' : '▶ START'}
          </button>
        </div>

        {/* Price Display */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '16px'
        }}>
          <div style={{
            background: 'rgba(51, 65, 85, 0.5)',
            padding: '12px',
            borderRadius: '8px',
            border: '1px solid rgba(71, 85, 105, 0.25)'
          }}>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>Bitcoin Price</div>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#f1f5f9' }}>
              ${formatPrice(currentPrice)}
            </div>
          </div>

          <div style={{
            background: 'rgba(51, 65, 85, 0.5)',
            padding: '12px',
            borderRadius: '8px',
            border: '1px solid rgba(71, 85, 105, 0.25)'
          }}>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>24h Change</div>
            <div style={{
              fontSize: '20px',
              fontWeight: 'bold',
              color: priceChange24h >= 0 ? '#10b981' : '#ef4444'
            }}>
              {priceChange24h >= 0 ? '+' : ''}{priceChange24h.toFixed(2)}%
            </div>
          </div>

          <div style={{
            background: 'rgba(51, 65, 85, 0.5)',
            padding: '12px',
            borderRadius: '8px',
            border: '1px solid rgba(71, 85, 105, 0.25)'
          }}>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
              Active Trades / Max
            </div>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#3b82f6' }}>
              {activeTrades.length} / {settings.maxOpenTrades}
            </div>
          </div>
        </div>
      </div>

      {/* ============ TABS ============ */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid rgba(71, 85, 105, 0.25)',
        background: 'rgba(15, 23, 42, 0.2)',
        padding: '0 20px'
      }}>
        {['signals', 'trades', 'history', 'stats'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '12px 20px',
              background: activeTab === tab ? 'rgba(51, 65, 85, 0.5)' : 'transparent',
              border: 'none',
              color: activeTab === tab ? '#f1f5f9' : '#94a3b8',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: activeTab === tab ? 'bold' : 'normal',
              borderBottom: activeTab === tab ? '2px solid #3b82f6' : 'none',
              transition: 'all 0.3s'
            }}
          >
            {tab === 'signals' && `⚡ Signals (${signals.length})`}
            {tab === 'trades' && `📊 Open Trades (${activeTrades.length})`}
            {tab === 'history' && `📈 History (${tradeHistory.length})`}
            {tab === 'stats' && '📋 Statistics'}
          </button>
        ))}
      </div>

      {/* ============ CONTENT ============ */}
      <div style={{ flex: 1, overflow: 'auto', padding: '20px' }}>
        {/* SIGNALS TAB */}
        {activeTab === 'signals' && (
          <div>
            {signals.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '40px 20px',
                color: '#94a3b8'
              }}>
                <p style={{ fontSize: '16px', marginBottom: '8px' }}>
                  {isActive ? '🔄 Waiting for signals...' : '⏸ Panel is inactive'}
                </p>
                <p style={{ fontSize: '12px' }}>
                  {isActive ? 'Start the Infinite Monitor to generate signals' : 'Click START to activate the panel'}
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '12px' }}>
                {signals.slice(0, 10).map(signal => (
                  <div
                    key={signal.id}
                    onClick={() => setSelectedSignal(selectedSignal?.id === signal.id ? null : signal)}
                    style={{
                      background: 'rgba(51, 65, 85, 0.5)',
                      border: `1px solid ${getDirectionColor(signal.direction)}`,
                      borderRadius: '8px',
                      padding: '12px',
                      cursor: 'pointer',
                      transition: 'all 0.3s'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '20px', color: getDirectionColor(signal.direction) }}>
                          {getDirectionIcon(signal.direction)}
                        </span>
                        <span style={{ fontWeight: 'bold', fontSize: '14px' }}>
                          {signal.direction.toUpperCase()}
                        </span>
                        <span style={{
                          background: getConfidenceColor(signal.confidence),
                          color: 'white',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: 'bold'
                        }}>
                          {(signal.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                      <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                        {signal.timestamp.toLocaleTimeString()}
                      </span>
                    </div>

                    {selectedSignal?.id === signal.id && (
                      <div style={{
                        borderTop: '1px solid rgba(71, 85, 105, 0.25)',
                        paddingTop: '12px',
                        display: 'grid',
                        gap: '8px'
                      }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', fontSize: '12px' }}>
                          <div>
                            <span style={{ color: '#94a3b8' }}>Entry:</span>
                            <div style={{ fontWeight: 'bold', color: '#f1f5f9' }}>
                              ${formatPrice(signal.entryPrice)}
                            </div>
                          </div>
                          <div>
                            <span style={{ color: '#94a3b8' }}>Stop Loss:</span>
                            <div style={{ fontWeight: 'bold', color: '#ef4444' }}>
                              ${formatPrice(signal.stopLoss)}
                            </div>
                          </div>
                          <div>
                            <span style={{ color: '#94a3b8' }}>Take Profit:</span>
                            <div style={{ fontWeight: 'bold', color: '#10b981' }}>
                              ${formatPrice(signal.takeProfit)}
                            </div>
                          </div>
                          <div>
                            <span style={{ color: '#94a3b8' }}>Risk/Reward:</span>
                            <div style={{ fontWeight: 'bold', color: '#3b82f6' }}>
                              1:{signal.riskReward}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => executeTrade(signal)}
                          disabled={activeTrades.length >= settings.maxOpenTrades || signal.status === 'executed'}
                          style={{
                            padding: '10px',
                            background: signal.status === 'executed' ? '#666' : '#3b82f6',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            fontWeight: 'bold',
                            cursor: signal.status === 'executed' || activeTrades.length >= settings.maxOpenTrades ? 'not-allowed' : 'pointer',
                            opacity: signal.status === 'executed' || activeTrades.length >= settings.maxOpenTrades ? 0.5 : 1
                          }}
                        >
                          {signal.status === 'executed' ? '✅ Executed' : '📍 Execute Trade'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* OPEN TRADES TAB */}
        {activeTab === 'trades' && (
          <div>
            {activeTrades.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '40px 20px',
                color: '#94a3b8'
              }}>
                <p style={{ fontSize: '16px' }}>No open trades</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '12px' }}>
                {activeTrades.map(trade => (
                  <div
                    key={trade.id}
                    style={{
                      background: 'rgba(51, 65, 85, 0.5)',
                      border: `1px solid ${getDirectionColor(trade.direction)}`,
                      borderRadius: '8px',
                      padding: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '18px', color: getDirectionColor(trade.direction) }}>
                          {getDirectionIcon(trade.direction)}
                        </span>
                        <span style={{ fontWeight: 'bold' }}>
                          {trade.direction.toUpperCase()} Trade
                        </span>
                      </div>
                      <span style={{
                        color: trade.unrealizedPnL >= 0 ? '#10b981' : '#ef4444',
                        fontWeight: 'bold'
                      }}>
                        {trade.unrealizedPnL >= 0 ? '+' : ''} ${Math.abs(trade.unrealizedPnL).toFixed(2)}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', fontSize: '12px', marginBottom: '12px' }}>
                      <div>
                        <span style={{ color: '#94a3b8' }}>Entry:</span>
                        <div style={{ fontWeight: 'bold', color: '#f1f5f9' }}>
                          ${formatPrice(trade.entryPrice)}
                        </div>
                      </div>
                      <div>
                        <span style={{ color: '#94a3b8' }}>Current:</span>
                        <div style={{ fontWeight: 'bold', color: '#f1f5f9' }}>
                          ${formatPrice(trade.currentPrice)}
                        </div>
                      </div>
                      <div>
                        <span style={{ color: '#94a3b8' }}>Conf:</span>
                        <div style={{ fontWeight: 'bold', color: '#3b82f6' }}>
                          {(trade.confidence * 100).toFixed(0)}%
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                      <button
                        onClick={() => closeTrade(trade, trade.stopLoss)}
                        style={{
                          padding: '8px',
                          background: '#ef4444',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          cursor: 'pointer'
                        }}
                      >
                        🛑 Close @ SL
                      </button>
                      <button
                        onClick={() => closeTrade(trade, trade.takeProfit)}
                        style={{
                          padding: '8px',
                          background: '#10b981',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          cursor: 'pointer'
                        }}
                      >
                        ✅ Close @ TP
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === 'history' && (
          <div>
            {tradeHistory.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '40px 20px',
                color: '#94a3b8'
              }}>
                <p style={{ fontSize: '16px' }}>No trade history</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '12px' }}>
                {tradeHistory.slice(0, 10).map(trade => (
                  <div
                    key={trade.id}
                    style={{
                      background: 'rgba(51, 65, 85, 0.5)',
                      border: `1px solid ${trade.pnl >= 0 ? '#10b981' : '#ef4444'}`,
                      borderRadius: '8px',
                      padding: '12px',
                      opacity: 0.8
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <span style={{
                          fontWeight: 'bold',
                          color: getDirectionColor(trade.direction)
                        }}>
                          {trade.direction.toUpperCase()}
                        </span>
                        <span style={{ color: '#94a3b8', fontSize: '12px', marginLeft: '8px' }}>
                          {trade.openTime.toLocaleTimeString()} → {trade.closeTime.toLocaleTimeString()}
                        </span>
                      </div>
                      <div style={{
                        fontWeight: 'bold',
                        fontSize: '14px',
                        color: trade.pnl >= 0 ? '#10b981' : '#ef4444'
                      }}>
                        {trade.pnl >= 0 ? '+' : ''} ${Math.abs(trade.pnl).toFixed(2)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STATISTICS TAB */}
        {activeTab === 'stats' && (
          <div style={{ display: 'grid', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
              <div style={{
                background: 'rgba(51, 65, 85, 0.5)',
                padding: '16px',
                borderRadius: '8px',
                border: '1px solid rgba(71, 85, 105, 0.25)'
              }}>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
                  Win Rate
                </div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#3b82f6' }}>
                  {stats.winRate.toFixed(1)}%
                </div>
              </div>

              <div style={{
                background: 'rgba(51, 65, 85, 0.5)',
                padding: '16px',
                borderRadius: '8px',
                border: '1px solid rgba(71, 85, 105, 0.25)'
              }}>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
                  Profit Factor
                </div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: stats.profitFactor >= 1.5 ? '#10b981' : '#f59e0b' }}>
                  {stats.profitFactor.toFixed(2)}
                </div>
              </div>

              <div style={{
                background: 'rgba(51, 65, 85, 0.5)',
                padding: '16px',
                borderRadius: '8px',
                border: '1px solid rgba(71, 85, 105, 0.25)'
              }}>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
                  Total Profit / Loss
                </div>
                <div style={{
                  fontSize: '20px',
                  fontWeight: 'bold',
                  color: stats.totalProfit >= stats.totalLoss ? '#10b981' : '#ef4444'
                }}>
                  ${(stats.totalProfit - stats.totalLoss).toFixed(2)}
                </div>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                  ↑ ${stats.totalProfit.toFixed(2)} / ↓ ${stats.totalLoss.toFixed(2)}
                </div>
              </div>

              <div style={{
                background: 'rgba(51, 65, 85, 0.5)',
                padding: '16px',
                borderRadius: '8px',
                border: '1px solid rgba(71, 85, 105, 0.25)'
              }}>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
                  Total Signals
                </div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#3b82f6' }}>
                  {stats.totalSignals}
                </div>
              </div>

              <div style={{
                background: 'rgba(51, 65, 85, 0.5)',
                padding: '16px',
                borderRadius: '8px',
                border: '1px solid rgba(71, 85, 105, 0.25)'
              }}>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
                  Successful Trades
                </div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#10b981' }}>
                  {stats.successfulTrades}
                </div>
              </div>

              <div style={{
                background: 'rgba(51, 65, 85, 0.5)',
                padding: '16px',
                borderRadius: '8px',
                border: '1px solid rgba(71, 85, 105, 0.25)'
              }}>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
                  Failed Trades
                </div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#ef4444' }}>
                  {stats.failedTrades}
                </div>
              </div>

              <div style={{
                background: 'rgba(51, 65, 85, 0.5)',
                padding: '16px',
                borderRadius: '8px',
                border: '1px solid rgba(71, 85, 105, 0.25)'
              }}>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
                  Avg Win
                </div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#10b981' }}>
                  ${stats.averageWin.toFixed(2)}
                </div>
              </div>

              <div style={{
                background: 'rgba(51, 65, 85, 0.5)',
                padding: '16px',
                borderRadius: '8px',
                border: '1px solid rgba(71, 85, 105, 0.25)'
              }}>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
                  Avg Loss
                </div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#ef4444' }}>
                  ${stats.averageLoss.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ============ FOOTER / NOTIFICATION ============ */}
      {notification && (
        <div style={{
          padding: '12px 20px',
          background: notification.type === 'error' 
            ? 'rgba(239, 68, 68, 0.2)' 
            : notification.type === 'success'
            ? 'rgba(16, 185, 129, 0.2)'
            : 'rgba(59, 130, 246, 0.2)',
          borderTop: `1px solid ${notification.type === 'error' 
            ? '#ef4444' 
            : notification.type === 'success'
            ? '#10b981'
            : '#3b82f6'}`,
          color: '#e2e8f0',
          fontSize: '13px'
        }}>
          {notification.message}
        </div>
      )}
    </div>
  );
};

export default BitcoinScalpTradingPanel;