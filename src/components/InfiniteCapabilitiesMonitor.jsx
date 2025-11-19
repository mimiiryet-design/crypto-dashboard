/**
 * ⚡ INFINITE CAPABILITIES MONITOR ⚡
 * 
 * Real-time dashboard component showcasing all AI analysis capabilities
 * Integrates UniversalMarketAnalysisEngine for comprehensive market insights
 * Styled to match IQCent Trading Panel
 * 
 * 📊 Data Source: Kraken Exchange API
 * - Historical OHLC: https://api.kraken.com/0/public/OHLC
 * - Symbols: XXBTZUSD (BTC), XETHZUSD (ETH), XXRPZUSD (XRP), XADAZUSD (ADA), etc.
 * - Update Interval: 30 seconds with real-time price streaming
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { UniversalMarketAnalysisEngine } from '../services/UniversalMarketAnalysisEngine';
import { MarketDataService } from '../services/MarketDataService';
import { getSignalLogger } from '../services/InfiniteMonitorSignalLogger';
import { getRealTimeAlerts } from '../services/InfiniteMonitorRealTimeAlerts';

import { MultiTimeframeSettings } from './MultiTimeframeSettings';
import { NotificationsPanel } from './NotificationsPanel';
import { multiTimeframeConfirmation } from '../services/MultiTimeframeConfirmation';
import { marketConditionAnalyzer } from '../services/MarketConditionAnalyzer';
import { isConfirmationEnabled, getSelectedTimeframes } from '../services/MultiTimeframeSettingsProvider';
import { CardContainer, HeaderStyle, TitleStyle, TabButtonStyle, ActionButtonStyle } from '../styles/monitorStyles';
import axios from 'axios';

// ============================================
// MULTI-EXCHANGE SUPPORT
// ============================================

// Kraken symbols (format: X[ASSET]ZUSD)
const KRAKEN_SYMBOLS = ['XXBTZUSD', 'XETHZUSD', 'XXRPZUSD', 'XLTCZUSD', 'XZECZUSD', 'DOTUSD'];

// Binance symbols (format: ASSETUSDT)
const BINANCE_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'SOLUSDT', 'DOGEUSDT', 'LTCUSDT'];

// Coinbase symbols (format: ASSET-USD)
const COINBASE_SYMBOLS = ['BTC-USD', 'ETH-USD', 'LINK-USD', 'XRP-USD', 'ADA-USD', 'SOL-USD', 'DOGE-USD', 'LTC-USD'];

// OKX symbols (format: ASSET-USDT)
const OKX_SYMBOLS = ['BTC-USDT', 'ETH-USDT', 'BNB-USDT', 'XRP-USDT', 'ADA-USDT', 'SOL-USDT', 'DOGE-USDT', 'LTC-USDT'];

const SUPPORTED_EXCHANGES = ['kraken', 'binance', 'coinbase', 'okx'];

const TIMEFRAME_TO_INTERVAL = {
  '1m': 1,
  '2m': 2,
  '3m': 3,
  '5m': 5,
  '15m': 15,
  '30m': 30,
  '1h': 60,
  '2h': 120,
  '4h': 240,
  '6h': 360,
  '8h': 480,
  '12h': 720,
  '1d': 1440
};

const VALID_BINANCE_INTERVALS = [1, 3, 5, 15, 30, 60, 120, 240, 360, 480, 720, 1440];

const normalizeIntervalForBinance = (intervalMinutes) => {
  if (VALID_BINANCE_INTERVALS.includes(intervalMinutes)) {
    return intervalMinutes;
  }
  const closest = VALID_BINANCE_INTERVALS.reduce((prev, curr) =>
    Math.abs(curr - intervalMinutes) < Math.abs(prev - intervalMinutes) ? curr : prev
  );
  console.log(`⚠️ [Binance] Invalid interval ${intervalMinutes}m, using closest valid: ${closest}m`);
  return closest;
};

const getPrimaryTimeframeInterval = () => {
  const selectedTimeframes = getSelectedTimeframes();
  if (!selectedTimeframes || selectedTimeframes.length === 0) {
    return 1;
  }
  const primary = selectedTimeframes[0];
  const interval = TIMEFRAME_TO_INTERVAL[primary] || 1;
  return normalizeIntervalForBinance(interval);
};

const getAnalysisRefreshInterval = () => {
  const intervalMinutes = getPrimaryTimeframeInterval();
  const intervalMs = intervalMinutes * 60 * 1000;
  return Math.max(5000, Math.floor(intervalMs / 4));
};

export function InfiniteCapabilitiesMonitor() {
  const [engine] = useState(() => new UniversalMarketAnalysisEngine());
  const [marketDataService] = useState(() => new MarketDataService());
  
  // 🚀 MULTI-EXCHANGE: Track selected exchange and symbols
  const [selectedExchange, setSelectedExchange] = useState('binance');
  const [analysisMap, setAnalysisMap] = useState({}); // { symbol -> analysis }
  const [selectedSymbols, setSelectedSymbols] = useState(['BTCUSDT']); // Start with Bitcoin only
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('overview');
  const [connectionStatus, setConnectionStatus] = useState('disconnected'); // disconnected, connecting, connected
  const [connectionDetails, setConnectionDetails] = useState(''); // Detailed error/status message
  const [lastUpdate, setLastUpdate] = useState(null);
  const [priceDataMap, setPriceDataMap] = useState({}); // { symbol -> priceData }
  const [currentPriceMap, setCurrentPriceMap] = useState({}); // { symbol -> price }
  
  // 🚀 INTEGRATION: Auto-trading and signal emission
  const [autoSignalEnabled, setAutoSignalEnabled] = useState(false);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.55); // Confidence threshold for signal emission
  const [lastEmittedSignals, setLastEmittedSignals] = useState([]); // Track multiple signals
  const [signalStats, setSignalStats] = useState({ emitted: 0, executed: 0, lastAt: null });
  
  const analysisIntervalRef = useRef(null);
  const wsUnsubscribeRefs = useRef({}); // { symbol -> unsubscribe }
  const priceStreamUnsubscribesRef = useRef({}); // { symbol -> unsubscribe price stream }
  const signalLoggerRef = useRef(getSignalLogger());
  const alertsRef = useRef(getRealTimeAlerts());
  const lastSignalEmissionRef = useRef(0); // Prevent duplicate emissions

  // Fetch historical candle data from selected exchange (via backend proxy to avoid CORS)
  const fetchHistoricalData = useCallback(async (symbol, exchange = selectedExchange) => {
    try {
      // 🚀 Use backend proxy instead of direct API call to avoid CORS errors
      const response = await axios.post('http://localhost:3001/api/market-data/ohlc', {
        symbol: symbol,
        interval: getPrimaryTimeframeInterval(),
        exchange: exchange
      }, {
        timeout: 15000
      });
      
      if (!response.data.success) {
        console.error('Backend API error:', response.data.error);
        return [];
      }

      const data = response.data.data;
      if (!data || !Array.isArray(data)) {
        console.warn('No OHLC data received');
        return [];
      }

      console.log(`✅ Fetched ${data.length} candles for ${symbol} via backend proxy`);
      return data;
    } catch (err) {
      // Log detailed backend error response
      const backendError = err.response?.data?.error;
      const errorMsg = backendError || err.message;
      
      if (backendError) {
        console.error(`❌ [${selectedExchange.toUpperCase()}] ${symbol}: ${backendError}`);
      } else {
        console.error(`❌ Failed to fetch historical data for ${symbol}:`, err.message);
      }
      
      // 🔴 CRITICAL: Backend connection failed
      let detailedError = '';
      const isBackendDown = err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND';
      
      if (isBackendDown) {
        detailedError = 'Backend not running on localhost:3001 - Start with: npm run bot';
        console.error('\n❌ ════════════════════════════════════════════════════');
        console.error('❌ BACKEND SERVER NOT RUNNING!');
        console.error('════════════════════════════════════════════════════');
        console.error(`The Infinite Monitor requires the backend server to fetch ${selectedExchange.toUpperCase()} data.`);
        console.error('\n📋 TO FIX:');
        console.error('   1. Open PowerShell');
        console.error('   2. Run: cd f:\\crypto-dashboard');
        console.error('   3. Run: npm run bot');
        console.error(`\n💡 The backend will start on port 3001 and proxy ${selectedExchange.toUpperCase()} API requests.`);
        console.error('════════════════════════════════════════════════════\n');
      } else if (backendError?.includes('not found') || backendError?.includes('404')) {
        detailedError = `${symbol} not found on ${selectedExchange.toUpperCase()} - Try a different symbol`;
        console.warn(`⚠️  ${selectedExchange.toUpperCase()}: ${symbol} not available on this exchange`);
      } else if (backendError?.includes('rate')) {
        detailedError = `Rate limited by ${selectedExchange.toUpperCase()} - Please wait and try again`;
        console.warn(`⚠️  ${selectedExchange.toUpperCase()}: Rate limited, retrying...`);
      } else if (backendError?.includes('Product') || backendError?.includes('pair')) {
        detailedError = `Invalid symbol format for ${selectedExchange.toUpperCase()}`;
        console.warn(`⚠️  ${selectedExchange.toUpperCase()}: Check symbol format`);
      } else if (err.message.includes('CORS')) {
        detailedError = 'CORS error - Backend may not have CORS enabled';
        console.error(`  → CORS error: Backend may not have CORS enabled for ${selectedExchange.toUpperCase()}`);
      } else if (err.code === 'ECONNABORTED' || err.message.includes('timeout')) {
        detailedError = `Timeout connecting to ${selectedExchange.toUpperCase()} API (check internet connection)`;
      } else {
        detailedError = `${selectedExchange.toUpperCase()} API error: ${errorMsg}`;
      }
      
      return [];
    }
  }, [selectedExchange]);

  // 🚀 MULTI-SYMBOL: Run analysis for a specific symbol
  const runAnalysisForSymbol = useCallback(async (symbol, data) => {
    if (!data || data.length < 50) {
      console.warn(`Insufficient data for ${symbol} analysis`);
      return null;
    }

    try {
      const volumeData = {
        ratio: data.length > 0 ? data[data.length - 1].volume / (data.reduce((sum, d) => sum + d.volume, 0) / data.length) : 1,
        avgVolume: data.reduce((sum, d) => sum + d.volume, 0) / data.length
      };

      // Correlations with other major assets (Kraken symbols)
      const correlations = {
        'XXBTZUSD': 1.0,
        'XETHZUSD': 0.75,
        'XXRPZUSD': 0.5,
        'XADAZUSD': 0.45
      };

      const result = await engine.analyzeMarket(
        symbol,
        data,
        volumeData,
        correlations
      );
      
      return result;
    } catch (err) {
      console.error(`Analysis error for ${symbol}:`, err);
      return null;
    }
  }, [engine]);

  // 🚀 MULTI-SYMBOL: Analyze all selected symbols in parallel
  const runAllAnalyses = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const promises = selectedSymbols.map(async (symbol) => {
        const data = priceDataMap[symbol] || [];
        const result = await runAnalysisForSymbol(symbol, data);
        return { symbol, result };
      });

      const results = await Promise.all(promises);
      
      // Update analysisMap with all results
      const newAnalysisMap = {};
      results.forEach(({ symbol, result }) => {
        if (result) {
          newAnalysisMap[symbol] = result;
        }
      });
      
      setAnalysisMap(newAnalysisMap);
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err.message || 'Analysis failed');
      console.error('Analysis error:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedSymbols, priceDataMap, runAnalysisForSymbol]);

  /**
   * 🚀 INTEGRATION: Emit signal to trading bot for a specific symbol
   * Converts crypto symbols to IQCent Forex pairs automatically
   * Validates signals against selected timeframes in multi-timeframe confirmation
   * Handles signal emission, logging, alerts, and trade execution
   */
  const emitTradeSignalForSymbol = useCallback(async (symbol, analysisResult) => {
    if (!autoSignalEnabled || !analysisResult) {
      if (!autoSignalEnabled) {
        console.log(`ℹ️ [${symbol}] Auto-signal disabled - skipping emission`);
      } else {
        console.log(`ℹ️ [${symbol}] No analysis result available`);
      }
      return;
    }

    console.log(`🔍 [${symbol}] Checking signal criteria:`, {
      confidence: (analysisResult.confidence * 100).toFixed(0) + '%',
      autoSignalEnabled,
      hasAnalysis: !!analysisResult,
      userThreshold: (confidenceThreshold * 100).toFixed(0) + '%'
    });

    // Check market condition - respect user's allowed conditions from NotificationsPanel
    const marketCondition = marketConditionAnalyzer.getCondition(symbol);
    if (marketCondition) {
      let allowedConditions = { FAVORABLE: true, NEUTRAL: false, UNFAVORABLE: false };
      try {
        const stored = localStorage.getItem('notifications-allowed-conditions');
        if (stored) {
          allowedConditions = JSON.parse(stored);
        }
      } catch (err) {
        console.warn('Failed to load allowed conditions:', err);
      }

      if (!allowedConditions[marketCondition.tradingCondition]) {
        console.log(`⛔ [${symbol}] Signal suppressed: Market conditions ${marketCondition.tradingCondition} (${marketCondition.reason}) - not in allowed list`);
        return;
      }
    }

    // Check profile recommendation
    if (marketCondition && marketCondition.suggestedProfile) {
      const suggestedProfile = marketCondition.suggestedProfile;
      if (suggestedProfile.name === 'AVOID') {
        console.log(`⛔ [${symbol}] Signal suppressed: Suggested profile is AVOID - ${suggestedProfile.description}`);
        return;
      }
      console.log(`📋 [${symbol}] Profile check: Suggested profile is ${suggestedProfile.name} (${suggestedProfile.timeframes.join(' → ')})`);
    }

    // Check confidence threshold - use user's slider value
    if (analysisResult.confidence < confidenceThreshold) {
      console.log(`⏭️ [${symbol}] Signal skipped: confidence ${(analysisResult.confidence * 100).toFixed(0)}% < threshold ${(confidenceThreshold * 100).toFixed(0)}%`);
      return;
    }

    // 🚀 MULTI-TIMEFRAME CONFIRMATION: Validate signal across selected timeframes
    if (isConfirmationEnabled()) {
      const signalDirection = analysisResult.recommendation.direction;
      const confirmationResult = multiTimeframeConfirmation.quickCheckConfirmation(symbol, signalDirection);
      
      console.log(`📊 [${symbol}] Multi-timeframe confirmation check:`, {
        cached: confirmationResult.cached,
        confirmed: confirmationResult.confirmed,
        score: confirmationResult.score.toFixed(2),
        alignedCount: confirmationResult.alignedCount,
        reason: confirmationResult.reason
      });

      // If confirmation is enabled and cache is ready, enforce strict validation
      if (confirmationResult.cached && !confirmationResult.confirmed) {
        console.log(`❌ [${symbol}] Signal rejected: Failed multi-timeframe confirmation (${confirmationResult.alignedCount} timeframes aligned, score ${confirmationResult.score.toFixed(2)})`);
        return;
      }

      // If cache is still warming up (confirmed=null), allow signal through
      if (confirmationResult.confirmed === null) {
        console.log(`⟳ [${symbol}] Multi-timeframe cache warming up - allowing signal through with caution`);
      }
    }

    const signal = {
      symbol: symbol,                // Original crypto symbol (e.g., BNBUSDT, BTCUSDT)
      direction: analysisResult.recommendation.direction,
      strength: analysisResult.recommendation.strength,
      confidence: analysisResult.confidence,
      entryPrice: currentPriceMap[symbol] || 0,
      timestamp: Date.now(),
      riskLevel: analysisResult.metrics?.riskMetrics?.overallRiskLevel,
      technicalScore: analysisResult.signals?.technical?.score || 0,
      sentimentScore: analysisResult.signals?.sentiment?.score || 0,
      suggestedProfile: marketCondition?.suggestedProfile?.name || 'UNKNOWN',
      tradingCondition: marketCondition?.tradingCondition || 'UNKNOWN',
      analysisMetadata: {
        patterns: analysisResult.signals?.patterns?.detected?.length || 0,
        regime: analysisResult.metrics?.regimeProbabilities?.dominantRegime
      }
    };



    // Emit CustomEvent for bot to listen to
    console.log(`📡 [InfiniteMonitor] About to dispatch infinite-monitor-signal event for ${symbol}`);
    const event = new CustomEvent('infinite-monitor-signal', {
      detail: signal
    });
    window.dispatchEvent(event);
    console.log(`✅ [InfiniteMonitor] Dispatched infinite-monitor-signal event`);

    // Log signal
    const signalId = signalLoggerRef.current.logSignal(signal);
    console.log(`📝 [InfiniteMonitor] Logged signal with ID: ${signalId}`);

    // Send alerts
    if (alertsRef.current.isEnabled) {
      alertsRef.current.sendSignalAlert(signal);
      console.log(`🔔 [InfiniteMonitor] Alert sent`);
    }

    // Update UI - keep last N signals
    setLastEmittedSignals(prev => [signal, ...prev].slice(0, 10));
    setSignalStats(prev => ({
      ...prev,
      emitted: prev.emitted + 1,
      lastAt: new Date().toLocaleTimeString()
    }));

    console.log(`🚀 [InfiniteMonitor] Signal emitted for ${symbol}:`, {
      symbol: symbol,
      direction: signal.direction,
      confidence: (signal.confidence * 100).toFixed(0),
      strength: (signal.strength * 100).toFixed(0),
      profile: signal.suggestedProfile,
      condition: signal.tradingCondition,
      id: signalId,
      timestamp: signal.timestamp
    });
  }, [autoSignalEnabled, confidenceThreshold, selectedExchange, currentPriceMap]);

  // 🚀 MULTI-SYMBOL: Emit signals from all analyses
  const emitAllSignals = useCallback(async () => {
    console.log(`📊 [InfiniteMonitor] emitAllSignals called with ${Object.keys(analysisMap).length} analyses`);
    const entries = Object.entries(analysisMap);
    if (entries.length === 0) {
      console.warn(`⚠️ [InfiniteMonitor] No analyses available to emit`);
      return;
    }
    
    entries.forEach(([symbol, analysis]) => {
      if (!selectedSymbols.includes(symbol)) {
        console.log(`⏭️ [InfiniteMonitor] Skipping signal for deselected symbol: ${symbol}`);
        return;
      }
      console.log(`🔄 [InfiniteMonitor] Processing signal for symbol: ${symbol}`);
      emitTradeSignalForSymbol(symbol, analysis);
    });
  }, [analysisMap, emitTradeSignalForSymbol, selectedSymbols]);

  // 🚀 MULTI-SYMBOL: Subscribe to all selected currencies
  useEffect(() => {
    if (!selectedSymbols || selectedSymbols.length === 0) return;

    let isMounted = true;
    let lastAnalysisTime = 0;
    const ANALYSIS_DEBOUNCE = 5000; // Wait at least 5 seconds between analyses

    const setupMultiSymbolMonitoring = async () => {
      try {
        setConnectionStatus('connecting');
        setConnectionDetails(`⟳ Fetching ${selectedExchange.toUpperCase()} OHLC data via backend...`);

        // Fetch historical data for all selected symbols in parallel
        const dataPromises = selectedSymbols.map(symbol => 
          fetchHistoricalData(symbol).then(data => ({ symbol, data }))
        );
        
        const results = await Promise.all(dataPromises);
        
        // Check if we have any valid data
        let hasValidData = false;
        const newPriceDataMap = {};
        const newCurrentPriceMap = {};
        
        results.forEach(({ symbol, data }) => {
          if (data && data.length > 0) {
            newPriceDataMap[symbol] = data;
            newCurrentPriceMap[symbol] = data[data.length - 1].close;
            hasValidData = true;
            console.log(`📊 Fetched ${data.length} candles for ${symbol}`);
          }
        });

        if (!hasValidData) {
          const errorMsg = `Failed to fetch ${selectedExchange.toUpperCase()} data - Backend server may not be running. Start it with: npm run bot`;
          setError(errorMsg);
          setConnectionStatus('disconnected');
          setConnectionDetails(`🔴 Cannot fetch ${selectedExchange.toUpperCase()} data - Backend server not responding on localhost:3001`);
          console.error('❌ No valid data fetched. Check that backend is running on port 3001');
          return;
        }

        if (!isMounted) return;

        setPriceDataMap(newPriceDataMap);
        setCurrentPriceMap(newCurrentPriceMap);

        // 🚀 MULTI-TIMEFRAME: Warm up confirmation cache in background
        if (isConfirmationEnabled() && selectedSymbols.length > 0) {
          multiTimeframeConfirmation.warmupCache(selectedSymbols).catch(err => {
            console.warn('[InfiniteMonitor] Multi-timeframe cache warmup failed:', err.message);
          });
        }

        // Run initial analysis for all symbols
        try {
          const promises = selectedSymbols.map(async (symbol) => {
            const data = newPriceDataMap[symbol] || [];
            if (data.length < 50) return { symbol, result: null };
            
            const result = await runAnalysisForSymbol(symbol, data);
            return { symbol, result };
          });

          const analysisResults = await Promise.all(promises);
          if (isMounted) {
            const newAnalysisMap = {};
            analysisResults.forEach(({ symbol, result }) => {
              if (result) {
                newAnalysisMap[symbol] = result;
                
                // 📊 Update market conditions for notifications
                const marketData = newPriceDataMap[symbol];
                if (marketData && marketData.length > 0) {
                  const lastCandle = marketData[marketData.length - 1];
                  const marketInfo = {
                    volume: lastCandle.volume || 0,
                    change24h: result.metrics?.priceChange || 0
                  };
                  const technicalInfo = {
                    rsi: result.signals?.technical?.indicators?.rsi || 50,
                    macd: result.signals?.technical?.indicators?.macd || 0,
                    signal: result.signals?.technical?.indicators?.signal || 0,
                    momentum: result.signals?.technical?.score || 0
                  };
                  marketConditionAnalyzer.analyzeConditions(symbol, marketInfo, technicalInfo, marketData).catch(err => {
                    console.warn(`[Notifications] Failed to analyze conditions for ${symbol}:`, err.message);
                  });
                }
              }
            });
            
            if (Object.keys(newAnalysisMap).length > 0) {
              setAnalysisMap(newAnalysisMap);
              setLastUpdate(new Date().toLocaleTimeString());
              setError(null);
              setConnectionStatus('connected');
              setConnectionDetails(`✅ Connected to ${selectedExchange.toUpperCase()} via backend (${selectedSymbols.length} symbols)`);
              lastAnalysisTime = Date.now();
            }
          }
        } catch (analysisErr) {
          console.error('Initial analysis error:', analysisErr);
          if (isMounted) {
            setConnectionStatus('connected'); // Still connected even if analysis fails
          }
        }

        // Unsubscribe from old ticker subscriptions
        Object.values(wsUnsubscribeRefs.current).forEach(unsub => {
          if (unsub) unsub();
        });
        wsUnsubscribeRefs.current = {};

        // Auto-refresh all analyses every 30 seconds (polling-based, not WebSocket dependent)
        if (analysisIntervalRef.current) {
          clearInterval(analysisIntervalRef.current);
        }

        analysisIntervalRef.current = setInterval(async () => {
          if (!isMounted) return;
          
          // Only refresh if enough time has passed since last analysis
          if (Date.now() - lastAnalysisTime < ANALYSIS_DEBOUNCE) {
            return;
          }

          const freshDataPromises = selectedSymbols.map(symbol => 
            fetchHistoricalData(symbol).then(data => ({ symbol, data }))
          );
          
          const freshResults = await Promise.all(freshDataPromises);
          const newPriceMap = {};
          
          freshResults.forEach(({ symbol, data }) => {
            if (data && data.length > 0) {
              newPriceMap[symbol] = data;
            }
          });

          if (Object.keys(newPriceMap).length > 0 && isMounted) {
            setPriceDataMap(newPriceMap);
            
            // Run analyses
            try {
              const promises = selectedSymbols.map(async (symbol) => {
                const data = newPriceMap[symbol] || [];
                if (data.length < 20) return { symbol, result: null };
                
                const result = await runAnalysisForSymbol(symbol, data);
                return { symbol, result };
              });

              const results = await Promise.all(promises);
              if (isMounted) {
                const newAnalysisMap = {};
                results.forEach(({ symbol, result }) => {
                  if (result) {
                    newAnalysisMap[symbol] = result;
                    
                    // 📊 Update market conditions for notifications
                    const marketData = newPriceMap[symbol];
                    if (marketData && marketData.length > 0) {
                      const lastCandle = marketData[marketData.length - 1];
                      const marketInfo = {
                        volume: lastCandle.volume || 0,
                        change24h: result.metrics?.priceChange || 0
                      };
                      const technicalInfo = {
                        rsi: result.signals?.technical?.indicators?.rsi || 50,
                        macd: result.signals?.technical?.indicators?.macd || 0,
                        signal: result.signals?.technical?.indicators?.signal || 0,
                        momentum: result.signals?.technical?.score || 0
                      };
                      marketConditionAnalyzer.analyzeConditions(symbol, marketInfo, technicalInfo, marketData).catch(err => {
                        console.warn(`[Notifications] Failed to analyze conditions for ${symbol}:`, err.message);
                      });
                    }
                  }
                });
                
                if (Object.keys(newAnalysisMap).length > 0) {
                  setAnalysisMap(newAnalysisMap);
                  setLastUpdate(new Date().toLocaleTimeString());
                  lastAnalysisTime = Date.now();
                }
              }
            } catch (err) {
              console.error('Periodic analysis error:', err);
            }
          }
        }, getAnalysisRefreshInterval());

      } catch (err) {
        console.error('Multi-symbol setup failed:', err);
        if (isMounted) {
          setError('Failed to connect to market data');
          setConnectionStatus('disconnected');
        }
      }
    };

    setupMultiSymbolMonitoring();

    // Cleanup
    return () => {
      isMounted = false;
      
      // Cleanup WebSocket subscriptions
      Object.values(priceStreamUnsubscribesRef.current).forEach(unsub => {
        if (unsub) unsub();
      });
      priceStreamUnsubscribesRef.current = {};
      
      // Cleanup old ticker subscriptions
      Object.values(wsUnsubscribeRefs.current).forEach(unsub => {
        if (unsub) unsub();
      });
      wsUnsubscribeRefs.current = {};
      
      if (analysisIntervalRef.current) {
        clearInterval(analysisIntervalRef.current);
      }

      // Clean up price data for deselected symbols
      setPriceDataMap(prev => {
        const cleaned = { ...prev };
        Object.keys(cleaned).forEach(symbol => {
          if (!selectedSymbols.includes(symbol)) {
            delete cleaned[symbol];
          }
        });
        return cleaned;
      });

      setCurrentPriceMap(prev => {
        const cleaned = { ...prev };
        Object.keys(cleaned).forEach(symbol => {
          if (!selectedSymbols.includes(symbol)) {
            delete cleaned[symbol];
          }
        });
        return cleaned;
      });

      setAnalysisMap(prev => {
        const cleaned = { ...prev };
        Object.keys(cleaned).forEach(symbol => {
          if (!selectedSymbols.includes(symbol)) {
            delete cleaned[symbol];
          }
        });
        return cleaned;
      });
    };
  }, [selectedSymbols, fetchHistoricalData, runAnalysisForSymbol]);

  /**
   * 🚀 INTEGRATION: Auto-emit signals from analyses
   * Watches analysis updates and emits signals for all symbols if auto-trading enabled
   * Uses debounce with smart re-evaluation to prevent duplicate emissions while catching new signals
   */
  useEffect(() => {
    console.log(`🔍 [InfiniteMonitor] Signal emission effect triggered:`, {
      autoSignalEnabled,
      analysisCount: Object.keys(analysisMap).length,
      shouldEmit: autoSignalEnabled && Object.keys(analysisMap).length > 0
    });
    
    if (autoSignalEnabled && Object.keys(analysisMap).length > 0) {
      const now = Date.now();
      const timeSinceLastEmission = now - lastSignalEmissionRef.current;
      
      // Debounce with minimum 1.5 second window
      if (timeSinceLastEmission > 1500) {
        console.log(`✅ [InfiniteMonitor] Emitting signals for ${Object.keys(analysisMap).length} symbol(s)`);
        emitAllSignals();
        lastSignalEmissionRef.current = now;
      } else {
        console.log(`⏱️ [InfiniteMonitor] Debounced - ${timeSinceLastEmission.toFixed(0)}ms ago (wait ${(1500 - timeSinceLastEmission).toFixed(0)}ms more)`);
      }
    }
  }, [analysisMap, autoSignalEnabled, emitAllSignals]);

  /**
   * 🚀 MULTI-EXCHANGE: Handle exchange change
   * Keep Bitcoin only when user switches exchange
   */
  useEffect(() => {
    const btcSymbol = selectedExchange === 'kraken' ? 'XXBTZUSD' : selectedExchange === 'coinbase' ? 'BTC-USD' : selectedExchange === 'okx' ? 'BTC-USDT' : 'BTCUSDT';
    setSelectedSymbols([btcSymbol]);
    console.log(`🔄 [InfiniteMonitor] Exchange changed to ${selectedExchange}, selected ${btcSymbol} only`);
  }, [selectedExchange]);

  // 🚀 MULTI-SYMBOL: Check if we have any analyses
  if (Object.keys(analysisMap).length === 0) {
    return (
      <div style={{
        ...CardContainer,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '400px'
      }}>
        <div style={{ fontSize: '18px', fontWeight: 600, marginBottom: '12px' }}>
          ⚡ Infinite Capabilities Monitor
        </div>
        {error ? (
          <>
            <p style={{ color: '#f87171', marginBottom: '12px', fontSize: '14px', fontWeight: 600 }}>
              ⚠️ {error}
            </p>
            <p style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center' }}>
              Retrying connection... Try selecting currencies to monitor.
            </p>
          </>
        ) : (
          <>
            <p style={{ color: '#94a3b8', marginBottom: '12px' }}>Loading analysis for {selectedSymbols.length} symbol(s)...</p>
            <div style={{
              display: 'inline-block',
              width: '24px',
              height: '24px',
              borderRadius: '50%',
              border: '3px solid rgba(56, 189, 248, 0.2)',
              borderTopColor: '#38bdf8',
              animation: 'spin 0.6s linear infinite'
            }}></div>
          </>
        )}
      </div>
    );
  }

  const tabs = ['overview', 'signals', 'strategy', 'alerts', 'notifications', 'metrics', 'emissions', 'settings'];
  
  // 🚀 MULTI-SYMBOL: Get the first analysis for overview display
  const firstAnalysis = Object.values(analysisMap)[0];
  const rec = firstAnalysis?.recommendation;
  const directionColor = rec?.direction === 'BUY' 
    ? '#22c55e' 
    : rec?.direction === 'SELL' 
    ? '#f87171' 
    : '#fbbf24';

  return (
    <>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
      <div style={{
      background: 'rgba(8, 15, 30, 0.9)',
      borderRadius: '18px',
      padding: '0',
      border: '1px solid rgba(71, 85, 105, 0.3)',
      color: '#e2e8f0',
      boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.5)',
      display: 'flex',
      flexDirection: 'column',
      transition: 'all 300ms ease'
    }}>
      {/* Header */}
      <div style={HeaderStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div>
            <div style={TitleStyle}>⚡ Infinite Monitor</div>
            <div style={{
              fontSize: '11px',
              color: connectionStatus === 'connected' ? '#22c55e' : connectionStatus === 'connecting' ? '#fbbf24' : '#ef4444',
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
                background: connectionStatus === 'connected' ? '#22c55e' : connectionStatus === 'connecting' ? '#fbbf24' : '#ef4444',
                animation: connectionStatus === 'connected' ? 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' : 'none'
              }}></span>
              {connectionStatus === 'connected' ? '🔴 LIVE' : connectionStatus === 'connecting' ? '⟳ Connecting...' : '🔴 OFFLINE'}
            </div>
            {connectionDetails && (
              <div style={{
                fontSize: '10px',
                color: connectionStatus === 'connected' ? '#22c55e' : '#ef4444',
                fontWeight: 500,
                marginTop: '4px',
                padding: '4px 8px',
                background: connectionStatus === 'connected' ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                borderRadius: '4px',
                border: `1px solid ${connectionStatus === 'connected' ? 'rgba(34, 197, 94, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
              }}>
                {connectionDetails}
              </div>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* 🚀 Auto-Signal Status */}
          {autoSignalEnabled && (
            <div style={{
              fontSize: '11px',
              color: '#22c55e',
              fontWeight: 600,
              background: 'rgba(34, 197, 94, 0.15)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              borderRadius: '6px',
              padding: '6px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <span>🚀 Auto-Signal</span>
              <span style={{ fontSize: '10px' }}>({signalStats.emitted} emitted)</span>
            </div>
          )}
          
          <div style={{
            fontSize: '10px',
            color: '#94a3b8',
            textAlign: 'right'
          }}>
            {lastUpdate && (
              <div>Last: {lastUpdate}</div>
            )}
            {/* 🚀 MULTI-SYMBOL: Show prices for selected symbols */}
            {selectedSymbols.length > 0 && Object.keys(currentPriceMap).length > 0 && (
              <div style={{ color: '#38bdf8', fontWeight: 600, marginTop: '4px', fontSize: '9px', lineHeight: '1.3' }}>
                {selectedSymbols.map(sym => (
                  currentPriceMap[sym] && (
                    <div key={sym}>{sym}: ${currentPriceMap[sym].toFixed(2)}</div>
                  )
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Controls - Exchange & Multi-Symbol Selection */}
      <>
        {/* Exchange Selection */}
          <div style={{
            padding: '14px 16px',
            borderBottom: '1px solid rgba(71, 85, 105, 0.15)',
            backgroundColor: 'rgba(15, 23, 42, 0.3)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}>
            <div style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              🏦 Select Exchange
            </div>
            
            {/* 🚀 MULTI-EXCHANGE: Exchange Selection Buttons */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {SUPPORTED_EXCHANGES.map(exchange => (
                <button
                  key={exchange}
                  onClick={() => {
                    setSelectedExchange(exchange);
                    // Update selected symbols to match the exchange's available symbols
                    const exchangeSymbols = {
                      kraken: KRAKEN_SYMBOLS,
                      binance: BINANCE_SYMBOLS,
                      coinbase: COINBASE_SYMBOLS,
                      okx: OKX_SYMBOLS
                    };
                    setSelectedSymbols([exchangeSymbols[exchange][0], exchangeSymbols[exchange][1]]);
                  }}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: selectedExchange === exchange ? 'rgba(56, 189, 248, 0.2)' : 'rgba(71, 85, 105, 0.1)',
                    border: selectedExchange === exchange ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(71, 85, 105, 0.2)',
                    color: selectedExchange === exchange ? '#38bdf8' : '#94a3b8',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    transition: 'all 150ms ease'
                  }}
                  onMouseEnter={(e) => {
                    if (selectedExchange !== exchange) {
                      e.currentTarget.style.background = 'rgba(56, 189, 248, 0.1)';
                      e.currentTarget.style.color = '#38bdf8';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (selectedExchange !== exchange) {
                      e.currentTarget.style.background = 'rgba(71, 85, 105, 0.1)';
                      e.currentTarget.style.color = '#94a3b8';
                    }
                  }}
                >
                  {exchange}
                </button>
              ))}
            </div>
          </div>

          {/* Multi-Symbol Selection */}
          <div style={{
            padding: '14px 16px',
            borderBottom: '1px solid rgba(71, 85, 105, 0.15)',
            backgroundColor: 'rgba(15, 23, 42, 0.3)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}>
            <div style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              📊 Monitor Currencies (Multi-Select)
            </div>
            
            {/* 🚀 MULTI-SYMBOL: Checkbox Grid - Show all symbols, Bitcoin pre-selected */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '8px' }}>
              {(() => {
                const exchangeSymbols = {
                  kraken: KRAKEN_SYMBOLS,
                  binance: BINANCE_SYMBOLS,
                  coinbase: COINBASE_SYMBOLS,
                  okx: OKX_SYMBOLS
                };
                return (exchangeSymbols[selectedExchange] || KRAKEN_SYMBOLS).map(sym => (
                  <label
                    key={sym}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      background: selectedSymbols.includes(sym) ? 'rgba(56, 189, 248, 0.15)' : 'rgba(71, 85, 105, 0.1)',
                      border: selectedSymbols.includes(sym) ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(71, 85, 105, 0.2)',
                      cursor: 'pointer',
                      transition: 'all 150ms ease',
                      fontSize: '11px',
                      fontWeight: 500,
                      color: selectedSymbols.includes(sym) ? '#38bdf8' : '#94a3b8'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(56, 189, 248, 0.2)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = selectedSymbols.includes(sym) ? 'rgba(56, 189, 248, 0.15)' : 'rgba(71, 85, 105, 0.1)';
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedSymbols.includes(sym)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedSymbols([...selectedSymbols, sym]);
                        } else {
                          setSelectedSymbols(selectedSymbols.filter(s => s !== sym));
                        }
                      }}
                      style={{
                        width: '12px',
                        height: '12px',
                        cursor: 'pointer',
                        accentColor: '#38bdf8'
                      }}
                    />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <div style={{ color: '#22c55e', fontWeight: 600 }}>
                        {sym}
                      </div>
                    </div>
                  </label>
                ));
              })()}
            </div>

            {/* Selected Summary */}
            <div style={{ fontSize: '10px', color: '#64748b', marginTop: '4px' }}>
              {selectedSymbols.length} selected • Analyzing in parallel
            </div>
          </div>
        </>
      

      {/* 🚀 INTEGRATION: Auto-Trading Controls - Minimalistic with typing */}
      <div style={{
        padding: '12px 16px',
        borderBottom: '1px solid rgba(71, 85, 105, 0.15)',
        backgroundColor: autoSignalEnabled ? 'rgba(34, 197, 94, 0.08)' : 'rgba(15, 23, 42, 0.3)',
        display: 'flex',
        gap: '12px',
        alignItems: 'center',
        flexWrap: 'wrap'
      }}>
        {/* Auto-Signal Toggle - Checkbox */}
        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={autoSignalEnabled}
            onChange={(e) => setAutoSignalEnabled(e.target.checked)}
            style={{
              width: '16px',
              height: '16px',
              cursor: 'pointer',
              accentColor: '#22c55e'
            }}
          />
          <span style={{
            fontSize: '11px',
            fontWeight: 600,
            color: autoSignalEnabled ? '#22c55e' : '#94a3b8'
          }}>
            Auto-Signal
          </span>
        </label>

        {/* Confidence Threshold - Input with typing */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <label style={{
            fontSize: '11px',
            fontWeight: 600,
            color: '#94a3b8'
          }}>
            Confidence:
          </label>
          <input
            type="number"
            min="30"
            max="95"
            value={Math.round(confidenceThreshold * 100)}
            onChange={(e) => {
              const val = Math.max(30, Math.min(95, parseInt(e.target.value) || 0));
              setConfidenceThreshold(val / 100);
            }}
            style={{
              width: '50px',
              padding: '4px 6px',
              borderRadius: '4px',
              background: 'rgba(71, 85, 105, 0.2)',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              color: '#38bdf8',
              fontSize: '11px',
              fontWeight: 600,
              textAlign: 'center',
              outline: 'none'
            }}
          />
          <span style={{ fontSize: '10px', color: '#94a3b8' }}>%</span>
        </div>

        {/* Last Signal Info - Compact */}
        {autoSignalEnabled && lastEmittedSignals.length > 0 && (
          <div style={{
            fontSize: '10px',
            color: lastEmittedSignals[0].direction === 'BUY' ? '#22c55e' : '#f87171',
            fontWeight: 600,
            marginLeft: 'auto'
          }}>
            {lastEmittedSignals[0].symbol} {lastEmittedSignals[0].direction} @ {(lastEmittedSignals[0].confidence * 100).toFixed(0)}% · {signalStats.lastAt || '—'}
          </div>
        )}
      </div>

      {/* 🚀 MULTI-SYMBOL: All Signals Banner */}
      <div style={{
        padding: '16px 20px',
        background: `rgba(15, 23, 42, 0.5)`,
        borderBottom: '1px solid rgba(71, 85, 105, 0.15)',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '12px',
        alignItems: 'center'
      }}>
        {Object.entries(analysisMap).map(([symbol, analysis]) => {
          const symRec = analysis.recommendation;
          const symColor = symRec.direction === 'BUY' ? '#22c55e' : symRec.direction === 'SELL' ? '#f87171' : '#fbbf24';
          
          return (
            <div key={symbol} style={{
              flex: selectedSymbols.length > 2 ? '1 1 calc(50% - 6px)' : '1 1 auto',
              padding: '12px',
              borderRadius: '8px',
              border: `1px solid ${symColor}`,
              borderOpacity: '0.3',
              background: 'rgba(30, 41, 59, 0.4)'
            }}>
              <div style={{ fontSize: '10px', color: '#94a3b8', marginBottom: '6px', fontWeight: 600 }}>
                <div style={{ color: '#22c55e', fontWeight: 700, marginBottom: '2px' }}>
                  {symbol}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{
                  fontSize: '20px',
                  fontWeight: 800,
                  color: symColor
                }}>
                  {symRec.direction === 'BUY' ? '📈' : symRec.direction === 'SELL' ? '📉' : '⏸️'} {symRec.direction}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#38bdf8' }}>
                    {(analysis.confidence * 100).toFixed(0)}%
                  </div>
                  <div style={{ fontSize: '9px', color: '#94a3b8', marginTop: '2px' }}>
                    {(symRec.strength * 100).toFixed(0)}% strength
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tab Navigation */}
      <div style={{
        display: 'flex',
        gap: '8px',
        padding: '12px 16px',
        backgroundColor: 'rgba(15, 23, 42, 0.3)',
        borderBottom: '1px solid rgba(71, 85, 105, 0.15)',
        overflow: 'auto'
      }}>
        {tabs.map(tabName => {
          const tabLabels = {
            'overview': 'Overview',
            'signals': 'Signals',
            'strategy': 'Strategy',
            'alerts': 'Alerts',
            'notifications': '🔔 Notifications',
            'metrics': 'Metrics',
            'emissions': 'Emissions',
            'settings': '⚙️ Settings'
          };
          
          return (
          <button
            key={tabName}
            onClick={() => setTab(tabName)}
            style={{
              ...TabButtonStyle(tab === tabName),
              textTransform: 'capitalize'
            }}
            onMouseEnter={(e) => {
              if (tab !== tabName) {
                e.currentTarget.style.background = 'rgba(71, 85, 105, 0.2)';
              }
            }}
            onMouseLeave={(e) => {
              if (tab !== tabName) {
                e.currentTarget.style.background = 'rgba(71, 85, 105, 0.1)';
              }
            }}
          >
            {tabLabels[tabName] || tabName}
          </button>
        );
        })}
      </div>

      {/* Tab Content */}
      <div style={{
        flex: 1,
        padding: '16px',
        overflow: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}>
        {/* 🚀 MULTI-SYMBOL: Pass analysisMap to tab components */}
        {tab === 'overview' && <OverviewTab analysisMap={analysisMap} />}
        {tab === 'signals' && <SignalsTab analysisMap={analysisMap} lastEmittedSignals={lastEmittedSignals} />}
        {tab === 'strategy' && <StrategyTab analysisMap={analysisMap} />}
        {tab === 'alerts' && <AlertsTab analysisMap={analysisMap} />}
        {tab === 'notifications' && <NotificationsPanel selectedSymbols={selectedSymbols} />}
        {tab === 'metrics' && <MetricsTab analysisMap={analysisMap} />}
        {tab === 'emissions' && <RecentEmissionsTab lastEmittedSignals={lastEmittedSignals} signalStats={signalStats} />}
        {tab === 'settings' && <MultiTimeframeSettings />}
      </div>

      {error && (
        <div style={{
          padding: '12px 16px',
          background: 'rgba(239, 68, 68, 0.15)',
          borderTop: '1px solid rgba(239, 68, 68, 0.3)',
          color: '#f87171',
          fontSize: '12px'
        }}>
          ⚠️ {error}
        </div>
      )}
      </div>
    </>
  );
}

// ==================== TAB COMPONENTS ====================

function OverviewTab({ analysisMap }) {
  // 🚀 MULTI-SYMBOL: Show all analyses in a grid
  const analyses = Object.entries(analysisMap);
  
  if (analyses.length === 0) {
    return (
      <div style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center', padding: '20px' }}>
        No analyses available. Please select currencies to monitor.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Display all symbols' analysis */}
      {analyses.map(([symbol, analysis]) => {
        const rec = analysis.recommendation;
        const directionColor = rec.direction === 'BUY' ? '#22c55e' : rec.direction === 'SELL' ? '#f87171' : '#fbbf24';

        return (
          <div key={symbol} style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingBottom: '12px', borderBottom: '1px solid rgba(71, 85, 105, 0.15)' }}>
            {/* SYMBOL HEADER */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              justifyContent: 'space-between'
            }}>
              <div>
                <div style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: '#22c55e',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px'
                }}>
                  {symbol}
                </div>
              </div>
            </div>

            {/* RECOMMENDATION SECTION */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.6), rgba(30, 41, 59, 0.3))',
              border: `1px solid ${directionColor}`,
              borderRadius: '10px',
              padding: '16px',
              opacity: 0.8
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                <div>
                  <div style={{ fontSize: '28px', fontWeight: 900, color: directionColor, lineHeight: 1 }}>
                    {rec.direction === 'BUY' ? '↑' : rec.direction === 'SELL' ? '↓' : '⟺'} {rec.direction}
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                    Signal Strength: <span style={{ color: directionColor, fontWeight: 700 }}>{(rec.strength * 100).toFixed(1)}%</span>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '24px', fontWeight: 800, color: '#38bdf8' }}>
                    {(analysis.confidence * 100).toFixed(0)}%
                  </div>
                  <div style={{ fontSize: '9px', color: '#94a3b8', fontWeight: 600, marginTop: '2px' }}>CONFIDENCE</div>
                </div>
              </div>
            </div>

            {/* MARKET CONDITIONS */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <InfoCard title="📊 Market Regime">
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#d4a5f8', marginBottom: '6px', textTransform: 'capitalize' }}>
                  {analysis.metrics?.regimeProbabilities?.dominantRegime || 'Unknown'}
                </div>
                <div style={{ fontSize: '10px', color: '#94a3b8' }}>
                  Volatility: <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{analysis.metrics?.regimeProbabilities?.volatilityLevel ? (analysis.metrics.regimeProbabilities.volatilityLevel * 100).toFixed(0) : 'N/A'}%</span>
                </div>
              </InfoCard>

              <InfoCard title="❤️ Market Health">
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#22c55e', marginBottom: '6px' }}>
                  {analysis.metrics?.marketHealth ? (analysis.metrics.marketHealth * 100).toFixed(0) : 'N/A'}%
                </div>
                <div style={{ fontSize: '10px', color: '#94a3b8' }}>
                  Overall market health
                </div>
              </InfoCard>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SignalsTab({ analysisMap, lastEmittedSignals }) {
  // 🚀 MULTI-SYMBOL: Display emitted signals history
  if (lastEmittedSignals.length === 0) {
    return (
      <div style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center', padding: '20px' }}>
        No signals emitted yet. Enable Auto-Signal to see signals.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Last Emitted Signals */}
      <InfoCard title="🚀 Last Emitted Signals">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {lastEmittedSignals.slice(0, 10).map((signal, idx) => {
            const isPositive = signal.direction === 'BUY';
            return (
              <div key={idx} style={{
                background: 'rgba(30, 41, 59, 0.4)',
                border: `1px solid ${isPositive ? 'rgba(34, 197, 94, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                borderRadius: '6px',
                padding: '10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '12px'
              }}>
                <div>
                  <div style={{ color: '#e2e8f0', fontWeight: 600 }}>{signal.symbol}</div>
                  <div style={{ color: '#94a3b8', fontSize: '10px', marginTop: '2px' }}>
                    {new Date(signal.timestamp).toLocaleTimeString()}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    color: isPositive ? '#22c55e' : '#f87171',
                    fontWeight: 700,
                    fontSize: '13px'
                  }}>
                    {signal.direction}
                  </div>
                  <div style={{
                    background: isPositive ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    color: isPositive ? '#22c55e' : '#f87171',
                    fontWeight: 600,
                    fontSize: '11px'
                  }}>
                    {(signal.confidence * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </InfoCard>

      {/* Technical Indicators from all analyses */}
      {Object.entries(analysisMap).map(([symbol, analysis]) => (
        <div key={symbol}>
        <InfoCard title={`📈 Technical Indicators - ${symbol}`}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '12px' }}>
            {analysis.signals.technical.scores &&
              Object.entries(analysis.signals.technical.scores).map(([key, value]) => {
              const displayName = {
                'rsi': 'RSI',
                'macdCrossover': 'MACD',
                'movingAverage': 'MA',
                'bollingerBands': 'Bollinger',
                'stochastic': 'Stochastic',
                'volume': 'Volume',
                'momentum': 'Momentum',
                'trend': 'Trend'
              }[key] || key;
              
              return (
                <div key={key} style={{
                  background: 'rgba(30, 41, 59, 0.4)',
                  border: '1px solid rgba(71, 85, 105, 0.2)',
                  borderRadius: '6px',
                  padding: '8px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px'
                }}>
                  <div style={{ color: '#94a3b8', fontSize: '10px', textTransform: 'capitalize' }}>{displayName}</div>
                  <div style={{
                    color: value > 0 ? '#22c55e' : value < 0 ? '#f87171' : '#94a3b8',
                    fontWeight: 700,
                    fontSize: '13px'
                  }}>
                    {value > 0 ? '↑' : value < 0 ? '↓' : '→'} {(Math.abs(value) * 100).toFixed(0)}%
                  </div>
                </div>
              );
            })}
        </div>
        <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '10px', fontStyle: 'italic' }}>
          ℹ️ Shows bias of each technical indicator: positive (bullish), negative (bearish), neutral (no bias)
        </div>
      </InfoCard>

      {/* Chart Patterns */}
      <InfoCard key={`${symbol}-patterns`} title="🎭 Chart Patterns Detected">
        {analysis.signals.patterns.detected && analysis.signals.patterns.detected.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {analysis.signals.patterns.detected.map((pattern, i) => (
              <div key={i} style={{
                background: 'rgba(30, 41, 59, 0.4)',
                border: '1px solid rgba(71, 85, 105, 0.2)',
                borderRadius: '6px',
                padding: '10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '12px'
              }}>
                <div>
                  <div style={{ color: '#e2e8f0', fontWeight: 600 }}>{pattern.name}</div>
                  {pattern.timeframe && <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>TF: {pattern.timeframe}</div>}
                </div>
                <div style={{
                  background: `rgba(${pattern.score > 0.7 ? '34, 197, 94' : '249, 115, 22'}, 0.15)`,
                  padding: '6px 10px',
                  borderRadius: '4px',
                  color: pattern.score > 0.7 ? '#22c55e' : '#fb923c',
                  fontWeight: 700,
                  fontSize: '13px'
                }}>
                  {(pattern.score * 100).toFixed(0)}%
                </div>
              </div>
            ))}
            <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '8px', fontStyle: 'italic' }}>
              ℹ️ Patterns with confidence score (70%+ = high reliability)
            </div>
          </div>
        ) : (
          <p style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center', padding: '20px 0' }}>
            No significant chart patterns detected at this time
          </p>
        )}
      </InfoCard>

      {/* Sentiment Analysis */}
      <InfoCard key={`${symbol}-sentiment`} title="💭 Sentiment Analysis">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '12px' }}>
          <div style={{
            background: 'rgba(30, 41, 59, 0.4)',
            borderRadius: '6px',
            padding: '10px',
            border: '1px solid rgba(71, 85, 105, 0.2)'
          }}>
            <div style={{ color: '#94a3b8', marginBottom: '6px', fontSize: '11px' }}>Overall Sentiment Score</div>
            <div style={{
              fontSize: '24px',
              fontWeight: 800,
              color: analysis.signals.sentiment.weightedScore > 0 ? '#22c55e' : analysis.signals.sentiment.weightedScore < 0 ? '#f87171' : '#fbbf24'
            }}>
              {analysis.signals.sentiment.weightedScore > 0 ? '↑' : analysis.signals.sentiment.weightedScore < 0 ? '↓' : '⟺'} {(Math.abs(analysis.signals.sentiment.weightedScore) * 100).toFixed(1)}%
            </div>
          </div>

          <div style={{
            background: 'rgba(30, 41, 59, 0.4)',
            borderRadius: '6px',
            padding: '10px',
            border: '1px solid rgba(71, 85, 105, 0.2)',
            display: 'flex',
            justifyContent: 'space-between'
          }}>
            <div>
              <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '4px' }}>Source Agreement</div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: '#e2e8f0' }}>
                {(analysis.signals.sentiment.sourceAgreement * 100).toFixed(0)}%
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '4px' }}>Indicator Type</div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: '#38bdf8' }}>Multi-source</div>
            </div>
          </div>
        </div>
        <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '8px', fontStyle: 'italic' }}>
          ℹ️ Combines price action, volume, and correlation sentiment across data sources
        </div>
      </InfoCard>

      {/* AI Price Predictions */}
      {!analysis.signals.predictions?.error && (
        <InfoCard key={`${symbol}-predictions`} title="🤖 AI Price Prediction (Neural Network)">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
            <div style={{
              background: 'rgba(30, 41, 59, 0.4)',
              borderRadius: '6px',
              padding: '12px',
              border: '1px solid rgba(71, 85, 105, 0.2)',
              textAlign: 'center'
            }}>
              <div style={{ color: '#94a3b8', marginBottom: '6px', fontSize: '11px' }}>Predicted Next Close (1H)</div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#38bdf8' }}>
                ${analysis.signals.predictions.nextClose?.toFixed(2) || 'N/A'}
              </div>
              <div style={{
                color: analysis.signals.predictions.direction === 'UP' ? '#22c55e' : '#f87171',
                fontWeight: 700,
                marginTop: '4px'
              }}>
                Direction: {analysis.signals.predictions.direction}
              </div>
            </div>

            <div style={{
              background: 'rgba(30, 41, 59, 0.4)',
              borderRadius: '6px',
              padding: '10px',
              border: '1px solid rgba(71, 85, 105, 0.2)',
              display: 'flex',
              justifyContent: 'space-between'
            }}>
              <div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '4px' }}>Model Confidence</div>
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#e2e8f0' }}>
                  {(analysis.signals.predictions.confidence * 100).toFixed(1)}%
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '4px' }}>Timeframe</div>
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#d4a5f8' }}>1 Hour</div>
              </div>
            </div>
          </div>
          <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '8px', fontStyle: 'italic' }}>
            ℹ️ Neural network-based prediction trained on historical patterns and indicators
          </div>
        </InfoCard>
      )}
        </div>
      ))}
    </div>
  );
}

function StrategyTab({ analysisMap }) {
  // 🚀 MULTI-SYMBOL: Show strategies for all analyses
  const analyses = Object.entries(analysisMap);
  
  if (analyses.length === 0) {
    return (
      <div style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center', padding: '20px' }}>
        No strategies available. Please select currencies to monitor.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {analyses.map(([symbol, analysis]) => {
        const strategy = analysis.tradingStrategy;
        return (
          <InfoCard key={symbol} title={`🎯 Strategy for ${symbol}`}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '6px' }}>Strategy Name</div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#38bdf8', textTransform: 'capitalize' }}>
                  {strategy.name.replace(/_/g, ' ')}
                </div>
              </div>

              <div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Confidence</span>
                  <span style={{ color: '#e2e8f0' }}>{(strategy.confidence * 100).toFixed(0)}%</span>
                </div>
                <div style={{
                  height: '6px',
                  background: 'rgba(71, 85, 105, 0.2)',
                  borderRadius: '3px',
                  overflow: 'hidden'
                }}>
                  <div
                    style={{
                      height: '100%',
                      background: 'linear-gradient(90deg, #22c55e, #38bdf8)',
                      width: `${strategy.confidence * 100}%`,
                      transition: 'width 300ms ease'
                    }}
                  />
                </div>
              </div>

              <div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '6px' }}>Parameters</div>
                <div style={{
                  background: 'rgba(30, 41, 59, 0.4)',
                  borderRadius: '8px',
                  padding: '8px 10px',
                  fontSize: '11px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px'
                }}>
                  {Object.entries(strategy.parameters).map(([key, value]) => (
                    <div key={key} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>{key}:</span>
                      <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </InfoCard>
        );
      })}
    </div>
  );
}

function AlertsTab({ analysisMap }) {
  const analyses = Object.entries(analysisMap);
  
  if (analyses.length === 0) {
    return (
      <div style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center', padding: '20px' }}>
        No alerts available. Please select currencies to monitor.
      </div>
    );
  }

  const AlertItem = ({ alert, colors }) => (
    <div
      style={{
        background: colors.bg,
        border: `1px solid ${colors.border}`,
        borderRadius: '8px',
        padding: '12px',
        fontSize: '12px',
        marginBottom: '8px'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '6px' }}>
        <span style={{ color: colors.color, fontWeight: 700, textTransform: 'capitalize', display: 'flex', alignItems: 'center', gap: '6px' }}>
          {colors.icon} {alert.type.replace(/_/g, ' ')}
        </span>
        <span style={{ color: colors.color, fontSize: '10px', fontWeight: 700, background: colors.bgBadge, padding: '2px 6px', borderRadius: '3px' }}>
          {alert.severity}
        </span>
      </div>
      <p style={{ color: '#e2e8f0', margin: 0, fontSize: '11px', lineHeight: 1.4 }}>{alert.message}</p>
    </div>
  );

  const severityConfig = {
    CRITICAL: { bg: 'rgba(239, 68, 68, 0.08)', border: 'rgba(239, 68, 68, 0.4)', color: '#f87171', bgBadge: 'rgba(239, 68, 68, 0.2)', icon: '🚨' },
    HIGH: { bg: 'rgba(249, 115, 22, 0.08)', border: 'rgba(249, 115, 22, 0.4)', color: '#fb923c', bgBadge: 'rgba(249, 115, 22, 0.2)', icon: '⚠️' },
    MEDIUM: { bg: 'rgba(250, 204, 21, 0.08)', border: 'rgba(250, 204, 21, 0.4)', color: '#facc15', bgBadge: 'rgba(250, 204, 21, 0.2)', icon: '⚡' }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {analyses.map(([symbol, analysis]) => {
        const alerts = analysis.alerts || [];
        const criticalAlerts = alerts.filter(a => a.severity === 'CRITICAL');
        const highAlerts = alerts.filter(a => a.severity === 'HIGH');
        const mediumAlerts = alerts.filter(a => a.severity === 'MEDIUM');

        return (
          <InfoCard key={symbol} title={`🚨 Alerts for ${symbol}`}>
            {alerts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px', color: '#94a3b8', fontSize: '11px' }}>
                ✅ No alerts - Market conditions are normal
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {criticalAlerts.length > 0 && (
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#f87171', marginBottom: '6px' }}>
                      🚨 Critical ({criticalAlerts.length})
                    </div>
                    {criticalAlerts.map((alert, i) => (
                      <AlertItem key={`c-${i}`} alert={alert} colors={severityConfig.CRITICAL} />
                    ))}
                  </div>
                )}
                {highAlerts.length > 0 && (
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#fb923c', marginBottom: '6px' }}>
                      ⚠️ High ({highAlerts.length})
                    </div>
                    {highAlerts.map((alert, i) => (
                      <AlertItem key={`h-${i}`} alert={alert} colors={severityConfig.HIGH} />
                    ))}
                  </div>
                )}
                {mediumAlerts.length > 0 && (
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#facc15', marginBottom: '6px' }}>
                      ⚡ Medium ({mediumAlerts.length})
                    </div>
                    {mediumAlerts.map((alert, i) => (
                      <AlertItem key={`m-${i}`} alert={alert} colors={severityConfig.MEDIUM} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </InfoCard>
        );
      })}
    </div>
  );
}

function MetricsTab({ analysisMap }) {
  // 🚀 MULTI-SYMBOL: Show metrics for all analyses
  const analyses = Object.entries(analysisMap);
  
  if (analyses.length === 0) {
    return (
      <div style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center', padding: '20px' }}>
        No metrics available. Please select currencies to monitor.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {analyses.map(([symbol, analysis]) => (
        <div key={symbol}>
        <InfoCard title={`📊 Metrics for ${symbol}`}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div style={{
              background: 'rgba(30, 41, 59, 0.4)',
              borderRadius: '8px',
              padding: '12px',
              border: '1px solid rgba(71, 85, 105, 0.2)'
            }}>
              <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '4px', fontWeight: 600 }}>Overall Signal</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#38bdf8' }}>
                {analysis.metrics?.overallSignal ? (analysis.metrics.overallSignal * 100).toFixed(1) : 'N/A'}%
              </div>
            </div>

            <div style={{
              background: 'rgba(30, 41, 59, 0.4)',
              borderRadius: '8px',
              padding: '12px',
              border: '1px solid rgba(71, 85, 105, 0.2)'
            }}>
              <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '4px', fontWeight: 600 }}>Confidence</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#22c55e' }}>
                {analysis.confidence ? (analysis.confidence * 100).toFixed(1) : 'N/A'}%
              </div>
            <div style={{ fontSize: '9px', color: '#94a3b8' }}>Model certainty level</div>
          </div>

          <div style={{
            background: 'rgba(30, 41, 59, 0.4)',
            borderRadius: '8px',
            padding: '12px',
            border: '1px solid rgba(71, 85, 105, 0.2)'
          }}>
            <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '6px', fontWeight: 600 }}>Market Health</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#d4a5f8', marginBottom: '2px' }}>
              {analysis.metrics?.marketHealth ? (analysis.metrics.marketHealth * 100).toFixed(1) : 'N/A'}%
            </div>
            <div style={{ fontSize: '9px', color: '#94a3b8' }}>Overall market quality</div>
          </div>

          <div style={{
            background: 'rgba(30, 41, 59, 0.4)',
            borderRadius: '8px',
            padding: '12px',
            border: '1px solid rgba(71, 85, 105, 0.2)'
          }}>
            <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '6px', fontWeight: 600 }}>Risk/Reward Ratio</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#fb923c', marginBottom: '2px' }}>
              {analysis.metrics.riskReward?.toFixed(2) || 'N/A'}
            </div>
            <div style={{ fontSize: '9px', color: '#94a3b8' }}>Opportunity vs risk</div>
          </div>
        </div>
      </InfoCard>

      {/* RISK ASSESSMENT SECTION */}
      {analysis.metrics.riskMetrics && (
        <InfoCard title="⚠️ Risk Assessment">
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
            fontSize: '12px'
          }}>
            <div style={{
              background: 'rgba(239, 68, 68, 0.1)',
              borderRadius: '8px',
              padding: '10px',
              border: '1px solid rgba(239, 68, 68, 0.2)'
            }}>
              <div style={{ color: '#f87171', marginBottom: '6px', fontSize: '11px', fontWeight: 700 }}>Max Drawdown</div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#f87171' }}>
                {analysis.metrics?.riskMetrics?.maxDrawdown || '0'}%
              </div>
              <div style={{ color: '#94a3b8', fontSize: '10px', marginTop: '4px' }}>Potential loss from peak</div>
            </div>

            <div style={{
              background: 'rgba(249, 115, 22, 0.1)',
              borderRadius: '8px',
              padding: '10px',
              border: '1px solid rgba(249, 115, 22, 0.2)'
            }}>
              <div style={{ color: '#fb923c', marginBottom: '6px', fontSize: '11px', fontWeight: 700 }}>Volatility Rank</div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#fb923c' }}>
                {analysis.metrics?.riskMetrics?.volatilityRank ? (analysis.metrics.riskMetrics.volatilityRank * 100).toFixed(1) : 'N/A'}%
              </div>
              <div style={{ color: '#94a3b8', fontSize: '10px', marginTop: '4px' }}>Market volatility level</div>
            </div>

            <div style={{
              background: 'rgba(56, 189, 248, 0.1)',
              borderRadius: '8px',
              padding: '10px',
              border: '1px solid rgba(56, 189, 248, 0.2)'
            }}>
              <div style={{ color: '#38bdf8', marginBottom: '6px', fontSize: '11px', fontWeight: 700 }}>Leverage</div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#38bdf8' }}>
                {analysis.metrics?.riskMetrics?.leverageRecommendation || 'N/A'}x
              </div>
              <div style={{ color: '#94a3b8', fontSize: '10px', marginTop: '4px' }}>Recommended leverage</div>
            </div>

            <div style={{
              background: 'rgba(34, 197, 94, 0.1)',
              borderRadius: '8px',
              padding: '10px',
              border: '1px solid rgba(34, 197, 94, 0.2)'
            }}>
              <div style={{ color: '#22c55e', marginBottom: '6px', fontSize: '11px', fontWeight: 700 }}>Stop Loss Distance</div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#22c55e' }}>
                {analysis.metrics.riskMetrics.stopLossDistance?.toFixed(2) || 'N/A'}%
              </div>
              <div style={{ color: '#94a3b8', fontSize: '10px', marginTop: '4px' }}>Distance from entry</div>
            </div>
          </div>
        </InfoCard>
      )}
        </div>
      ))}

      {/* INFORMATION SECTION */}
      <div style={{
        background: 'rgba(30, 41, 59, 0.4)',
        borderRadius: '8px',
        padding: '12px',
        border: '1px solid rgba(71, 85, 105, 0.2)',
        fontSize: '11px',
        color: '#94a3b8'
      }}>
        <div style={{ fontWeight: 600, marginBottom: '6px', color: '#e2e8f0' }}>ℹ️ About These Metrics</div>
        <ul style={{ marginLeft: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <li>• KPIs measure signal quality and market conditions</li>
          <li>• Risk metrics help size positions appropriately</li>
          <li>• All recommendations are AI-generated suggestions</li>
          <li>• Always verify with your own analysis</li>
        </ul>
      </div>
    </div>
  );
}

function RecentEmissionsTab({ lastEmittedSignals, signalStats }) {
  if (!lastEmittedSignals || lastEmittedSignals.length === 0) {
    return (
      <div style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center', padding: '20px' }}>
        No signals emitted yet. Enable auto-signal and wait for analysis to complete.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Stats Summary */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        gap: '12px',
        marginBottom: '12px'
      }}>
        <div style={{
          background: 'rgba(30, 41, 59, 0.4)',
          borderRadius: '8px',
          padding: '12px',
          border: '1px solid rgba(71, 85, 105, 0.2)',
          textAlign: 'center'
        }}>
          <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '6px' }}>Total Emitted</div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: '#38bdf8' }}>
            {signalStats.emitted}
          </div>
        </div>
        <div style={{
          background: 'rgba(30, 41, 59, 0.4)',
          borderRadius: '8px',
          padding: '12px',
          border: '1px solid rgba(71, 85, 105, 0.2)',
          textAlign: 'center'
        }}>
          <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '6px' }}>Last Emission</div>
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#22c55e' }}>
            {signalStats.lastAt || '—'}
          </div>
        </div>
      </div>

      {/* Recent Signals List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {lastEmittedSignals.map((signal, idx) => {
          const isRecent = idx < 3;
          const signalColor = signal.direction === 'BUY' ? '#22c55e' : signal.direction === 'SELL' ? '#f87171' : '#fbbf24';
          
          return (
            <div key={signal.id || idx} style={{
              background: 'rgba(30, 41, 59, 0.4)',
              border: `1px solid ${signalColor}`,
              borderOpacity: '0.3',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              opacity: isRecent ? 1 : 0.6
            }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#e2e8f0', marginBottom: '4px' }}>
                  {signal.symbol}
                  {isRecent && <span style={{ marginLeft: '8px', color: '#22c55e', fontSize: '11px' }}>🔴 RECENT</span>}
                </div>
                <div style={{ fontSize: '11px', color: '#94a3b8', display: 'flex', gap: '12px' }}>
                  <span>Original: {signal.originalSymbol || signal.symbol}</span>
                  {signal.timestamp && (
                    <span>{new Date(signal.timestamp).toLocaleTimeString()}</span>
                  )}
                </div>
              </div>
              <div style={{ textAlign: 'right', minWidth: '120px' }}>
                <div style={{
                  fontSize: '18px',
                  fontWeight: 800,
                  color: signalColor,
                  marginBottom: '4px'
                }}>
                  {signal.direction === 'BUY' ? '📈' : signal.direction === 'SELL' ? '📉' : '⏸️'} {signal.direction}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#38bdf8' }}>
                  {signal.confidence}%
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ==================== UTILITY COMPONENTS ====================

function InfoCard({ title, children }) {
  return (
    <div style={{
      background: 'rgba(30, 41, 59, 0.4)',
      border: '1px solid rgba(71, 85, 105, 0.2)',
      borderRadius: '8px',
      padding: '12px 14px'
    }}>
      <h4 style={{
        fontSize: '12px',
        fontWeight: 700,
        color: '#f8fafc',
        marginBottom: '10px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px'
      }}>
        {title}
      </h4>
      {children}
    </div>
  );
}

function SignalBar({ label, value }) {
  const color = value > 0 ? '#22c55e' : value < 0 ? '#f87171' : '#94a3b8';
  
  return (
    <div>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: '11px',
        marginBottom: '4px'
      }}>
        <span style={{ color: '#94a3b8' }}>{label}</span>
        <span style={{ color, fontWeight: 600 }}>{(value * 100).toFixed(1)}%</span>
      </div>
      <div style={{
        height: '4px',
        background: 'rgba(71, 85, 105, 0.2)',
        borderRadius: '2px',
        overflow: 'hidden'
      }}>
        <div
          style={{
            height: '100%',
            background: color,
            width: `${Math.abs(value) * 100}%`,
            opacity: 0.7,
            transition: 'width 300ms ease'
          }}
        />
      </div>
    </div>
  );
}

function MetricCard({ label, value, unit }) {
  return (
    <div style={{
      background: 'rgba(30, 41, 59, 0.4)',
      border: '1px solid rgba(71, 85, 105, 0.2)',
      borderRadius: '8px',
      padding: '12px 14px'
    }}>
      <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '6px' }}>
        {label}
      </div>
      <div style={{ fontSize: '18px', fontWeight: 700, color: '#38bdf8' }}>
        {value}{unit}
      </div>
    </div>
  );
}