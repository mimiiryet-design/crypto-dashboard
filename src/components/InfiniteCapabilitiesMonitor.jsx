/**
 * ⚡ INFINITE CAPABILITIES MONITOR ⚡
 * 
 * Real-time dashboard component showcasing all AI analysis capabilities
 * Integrates UniversalMarketAnalysisEngine for comprehensive market insights
 * Styled to match IQCent Trading Panel
 * 
 * 📊 Data Source: Multi-Exchange with Fallback Chain
 * - Primary: Backend proxy (localhost:3001)
 * - Fallback: Backend retry with exponential backoff
 * - Offline: localStorage cache (24-hour TTL)
 * 
 * @typedef {Object} OHLCCandle
 * @property {number} timestamp - Unix timestamp in ms
 * @property {number} open - Opening price
 * @property {number} high - Highest price
 * @property {number} low - Lowest price
 * @property {number} close - Closing price
 * @property {number} volume - Trading volume
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { UniversalMarketAnalysisEngine } from '../services/UniversalMarketAnalysisEngine';
import { MarketDataService } from '../services/MarketDataService';
import { optimizedMarketDataService } from '../services/OptimizedMarketDataService';
import { getSignalLogger } from '../services/InfiniteMonitorSignalLogger';
import { getRealTimeAlerts } from '../services/InfiniteMonitorRealTimeAlerts';
import { getTradeExecutor } from '../services/InfiniteMonitorTradeExecutor';
import { PuppeteerBotClient } from '../services/PuppeteerBotClient';
import { deltaCandleManager } from '../services/DeltaCandleManager';

import { MultiTimeframeSettings } from './MultiTimeframeSettings';
import { NotificationsPanel } from './NotificationsPanel';
import { multiTimeframeConfirmation } from '../services/MultiTimeframeConfirmation';
import { marketConditionAnalyzer } from '../services/MarketConditionAnalyzer';
import { isConfirmationEnabled, getSelectedTimeframes, getMinConfirmationScore, getSelectedProfile, isBinaryModeEnabled, getBinaryModeConfidenceThreshold, setBinaryMode } from '../services/MultiTimeframeSettingsProvider';
import { CardContainer, HeaderStyle, TitleStyle, TabButtonStyle, ActionButtonStyle } from '../styles/monitorStyles';
import axios from 'axios';

// ============================================
// MULTI-EXCHANGE SUPPORT
// ============================================

// Kraken symbols (format: X[ASSET]ZUSD)
const KRAKEN_SYMBOLS = ['XXBTZUSD', 'XETHZUSD', 'XXRPZUSD', 'XLTCZUSD', 'XZECZUSD', 'DOTUSD'];

// Binance symbols (format: ASSETUSDT)
const BINANCE_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'SOLUSDT', 'DOGEUSDT', 'LTCUSDT'];

// Coinbase symbols (format: ASSET-USDT)
const COINBASE_SYMBOLS = ['BTC-USDT', 'ETH-USDT', 'LINK-USDT', 'XRP-USDT', 'ADA-USDT', 'SOL-USDT', 'DOGE-USDT', 'LTC-USDT'];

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

/**
 * Normalize interval to nearest valid Binance value
 * @param {number} intervalMinutes - Desired interval in minutes
 * @returns {number} Valid Binance interval
 */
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

const getNextCandleCloseTime = () => {
  const now = Date.now();
  const timeframeMinutes = getPrimaryTimeframeInterval();
  const timeframeMs = timeframeMinutes * 60 * 1000;
  
  const nowSeconds = Math.floor(now / 1000);
  const secondsInCandle = timeframeMinutes * 60;
  const secondsUntilClose = secondsInCandle - (nowSeconds % secondsInCandle);
  
  const msUntilClose = (secondsUntilClose * 1000) + 500;
  
  console.log(`⏱️ [CandleAlign] ${timeframeMinutes}m candle closes in ${(msUntilClose / 1000).toFixed(1)}s`);
  
  return msUntilClose;
};

/**
 * 🎲 Add jitter to break pattern detection
 * Randomizes polling interval by ±15% to avoid bot-detection
 * @param {number} baseIntervalMs - Base interval in milliseconds
 * @returns {number} Interval with randomized jitter
 */
const addJitterToInterval = (baseIntervalMs, jitterPercent = 15) => {
  const jitterAmount = baseIntervalMs * (jitterPercent / 100);
  const min = baseIntervalMs - jitterAmount;
  const max = baseIntervalMs + jitterAmount;
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

/**
 * Main Infinite Capabilities Monitor component
 * @returns {React.ReactElement} Monitor dashboard
 */
export default function InfiniteCapabilitiesMonitor() {
  const [engine] = useState(() => new UniversalMarketAnalysisEngine());
  const [marketDataService] = useState(() => new MarketDataService());
  
  // 🚀 MULTI-EXCHANGE: Track selected exchange and symbols
  const [selectedExchange, setSelectedExchange] = useState('coinbase');
  const [analysisMap, setAnalysisMap] = useState({}); // { symbol -> analysis }
  const [selectedSymbols, setSelectedSymbols] = useState(['BTC-USDT', 'ETH-USDT', 'XRP-USDT', 'SOL-USDT', 'DOGE-USDT']); // Default: BTC, ETH, XRP, SOL, DOGE (Coinbase format)
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('overview');
  const [connectionStatus, setConnectionStatus] = useState('disconnected'); // disconnected, connecting, connected
  const [connectionDetails, setConnectionDetails] = useState(''); // Detailed error/status message
  const [lastUpdate, setLastUpdate] = useState(null);
  const [priceDataMap, setPriceDataMap] = useState({}); // { symbol -> { timeframe -> priceData[] } }
  const [currentPriceMap, setCurrentPriceMap] = useState({}); // { symbol -> price }
  
  // 🚀 INTEGRATION: Auto-trading and signal emission
  const [autoSignalEnabled, setAutoSignalEnabled] = useState(false);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.94); // Confidence threshold for signal emission (strong crossovers: 0.95 * 0.99 = 0.9405)
  const [lastEmittedSignals, setLastEmittedSignals] = useState([]); // Track multiple signals
  const [signalStats, setSignalStats] = useState({ emitted: 0, executed: 0, lastAt: null });
  const [binaryModeActive, setBinaryModeActive] = useState(isBinaryModeEnabled());

  const [selectedBinaryStrategies, setSelectedBinaryStrategies] = useState(() => {
    const stored = localStorage.getItem('selectedBinaryStrategies');
    return stored ? JSON.parse(stored) : ['RSI_STOCHASTIC'];
  });
  
  // 🤖 Puppeteer Bot State
  const [puppeteerBotStatus, setPuppeteerBotStatus] = useState('disconnected'); // disconnected, connecting, ready, error
  const [puppeteerBotMessage, setPuppeteerBotMessage] = useState('');
  const puppeteerBotClientRef = useRef(null);
  
  const analysisIntervalRef = useRef(null);
  const realtimeWsRef = useRef(null);
  const wsUnsubscribeRefs = useRef({});
  const priceStreamUnsubscribesRef = useRef({});
  const signalLoggerRef = useRef(getSignalLogger());
  const tradeExecutorRef = useRef(getTradeExecutor());
  const alertsRef = useRef(getRealTimeAlerts());
  const lastEmittedSignalsRef = useRef({});
  const lastSignalEmissionRef = useRef(0);

  useEffect(() => {
    // Migration: If user was on Binance, switch them to Coinbase as default
    if (selectedExchange === 'binance') {
      console.log('🔄 [Migration] Switching default exchange from Binance to Coinbase');
      setSelectedExchange('coinbase');
      setSelectedSymbols(['BTC-USDT', 'ETH-USDT', 'XRP-USDT', 'SOL-USDT', 'DOGE-USDT']);
    }
    
    setBinaryMode(true);
    setConfidenceThreshold(0.95);
    setBinaryModeActive(true);
    console.log(`✅ Binary Mode ENABLED - Confidence threshold set to 95%`);
    
    // 📊 Periodic stats logging (every 5 minutes)
    const statsInterval = setInterval(() => {
      const stats = deltaCandleManager.getStats();
      console.log('📊 [DeltaCandle Stats]', {
        fetching: {
          totalFetches: stats.totalFetches,
          totalDelta: stats.totalDelta,
          totalDuplicated: stats.totalDuplicated,
          merges: stats.totalMerges,
          gapsDetected: stats.totalGapsDetected
        },
        validation: {
          health: stats.validation.overallHealth,
          totalValidations: stats.validation.validationHealth.totalValidations,
          failureRate: stats.validation.validationHealth.failureRate,
          checksumErrors: stats.validation.validationHealth.checksumMismatches,
          sequenceErrors: stats.validation.validationHealth.sequenceErrors,
          outliers: stats.validation.validationHealth.outlierDetections,
          cacheHitRate: stats.validation.cachePerformance.hitRate
        },
        memory: {
          usageMB: stats.memory.estimatedMB,
          maxMB: stats.memory.maxMB,
          percentUsed: stats.memory.percentageUsed,
          status: stats.memory.pressureStatus,
          evictions: stats.evictedByMemoryPressure,
          rotations: stats.memoryCleanups,
          rotatedPoints: stats.rotatedDataPoints
        },
        queue: {
          size: stats.queue.queueSize,
          active: stats.queue.activeRequests,
          queuedTotal: stats.queue.queuedRequests,
          throttled: stats.queue.throttledRequests,
          retried: stats.queue.retriedRequests,
          failed: stats.queue.failedRequests,
          avgResponseTime: stats.queue.avgResponseTime
        },
        webSocket: stats.webSocketActive,
        integrityIssues: stats.integrityIssues
      });
    }, 5 * 60 * 1000); // Every 5 minutes
    
    return () => clearInterval(statsInterval);
  }, []);

  useEffect(() => {
    optimizedMarketDataService.setPreferredExchange(selectedExchange);
    console.log(`✅ [Market Data] Preferred exchange updated to: ${selectedExchange}`);
  }, [selectedExchange]);

  /**
   * ⚡ INCREMENTAL Fetch with Safeguards & Queue-Based Throttling
   * - Smart delta updates (95% fewer requests)
   * - Queue-based request throttling (max 3 concurrent, rate limited)
   * - Automatic deduplication of identical requests
   * - Exponential backoff retry on failures
   * - Always fetches latest 5 candles fresh (prevent stale prices)
   * - Validates data integrity
   * - Periodic full-fetch verification (every 24h)
   * - Offline recovery with localStorage
   * @param {string} symbol - Trading symbol
   * @param {string} [exchange] - Exchange name
   * @param {boolean} [isInitial] - True for initial full fetch
   * @param {boolean} [primaryOnly] - True to only fetch primary timeframe (faster for 1m analysis)
   * @returns {Promise<Object>} Timeframe -> OHLC data map
   */
  const fetchHistoricalData = useCallback(async (symbol, exchange = selectedExchange, isInitial = false, primaryOnly = false) => {
    const selectedTimeframes = getSelectedTimeframes();
    const timeframeDataMap = {};
    const requestPromises = [];
    
    // If primaryOnly, only fetch the first timeframe (usually 1m for faster analysis)
    const timeframesToFetch = primaryOnly ? [selectedTimeframes[0]] : selectedTimeframes;
    
    for (const timeframe of timeframesToFetch) {
      const minutes = TIMEFRAME_TO_INTERVAL[timeframe] || 1;
      const interval = normalizeIntervalForBinance(minutes);
      
      // Create a callback for the queue to execute
      const fetchCallback = async () => {
        // Smart exchange selection: OKX doesn't support 3m, so use Binance for 3m candles
        let requestExchange = exchange;
        if (exchange === 'okx' && minutes === 3) {
          requestExchange = 'binance';
          console.log(`🔄 [SmartFetch] OKX doesn't support 3m, fetching from Binance instead`);
        }
        
        try {
          const requestStartTime = Date.now();
          // 🚀 SAFEGUARD 1: Check if full-fetch is needed (every 24h or after gap)
          const needsFullFetch = isInitial || deltaCandleManager.shouldFullFetch(symbol, timeframe);
          const sinceTimestamp = needsFullFetch ? null : deltaCandleManager.getSinceTimestamp(symbol, timeframe);
          const fetchType = needsFullFetch ? '📥 Full' : (sinceTimestamp ? '🔄 Delta' : '📥 Full');
          
          try {
            // 🚀 SAFEGUARD 2: Request always includes fresh last 5 candles (bypass delta limit)
            const response = await axios.post('/api/market-data/ohlc', {
              symbol: symbol,
              interval: interval,
              exchange: requestExchange,
              ...(sinceTimestamp && { sinceTimestamp })
            }, { timeout: 8000 });
            
            const requestDuration = Date.now() - requestStartTime;
            
            if (response.data.success && response.data.data && response.data.data.length > 0) {
              let finalData = response.data.data;
              
              if (sinceTimestamp && !needsFullFetch) {
                // 🚀 MERGE with validation: Combine new candles with existing
                const mergeResult = deltaCandleManager.mergeCandles(symbol, timeframe, response.data.data);
                
                if (mergeResult.validationFailed) {
                  // Data validation failed, force full-fetch next time
                  deltaCandleManager.forceFullFetch(symbol, timeframe);
                  finalData = mergeResult.merged;
                } else {
                  finalData = mergeResult.merged;
                }
                console.log(`${fetchType} [Backend] ${symbol} @ ${timeframe}: +${mergeResult.added} new, total: ${finalData.length} (${requestDuration}ms)`);
              } else {
                // Initial or full-verify fetch: initialize tracking
                deltaCandleManager.initializeTracking(symbol, timeframe, response.data.data);
                deltaCandleManager.recordFullFetch(symbol, timeframe);
                console.log(`${fetchType} [Backend] ${symbol} @ ${timeframe}: ${response.data.data.length} candles (initial/verify) (${requestDuration}ms)`);
              }
              
              timeframeDataMap[timeframe] = finalData;
              
              // 💾 SAFEGUARD 3: Backup to localStorage for offline recovery
              deltaCandleManager.backupToLocalStorage(symbol, timeframe);
              
              return finalData;
            }
          } catch (backendErr) {
            console.warn(`⚠️ Backend failed for ${symbol}: ${backendErr.message}`);
          }
          
          // 💾 SAFEGUARD 4: Offline recovery - try localStorage first
          try {
            const cached = localStorage.getItem(`dc-backup-${symbol}:${timeframe}`);
            if (cached) {
              const entry = JSON.parse(cached);
              const data = entry.data || [];
              const age = Date.now() - entry.timestamp;
              
              if (data.length > 0) {
                timeframeDataMap[timeframe] = data;
                console.warn(`⚠️ [Offline-Recovery] ${symbol} @ ${timeframe}: ${data.length} candles (age: ${Math.round(age/60000)}m)`);
                return data;
              }
            }
          } catch (cacheErr) {
            console.warn(`⚠️ Cache parse error:`, cacheErr.message);
          }
          
          // 💾 SAFEGUARD 5: Try stored data as last resort
          const stored = deltaCandleManager.getStoredCandles(symbol, timeframe);
          if (stored.length > 0) {
            timeframeDataMap[timeframe] = stored;
            console.warn(`⚠️ [Fallback] ${symbol} @ ${timeframe}: ${stored.length} candles`);
            return stored;
          }
          
          console.warn(`❌ [OFFLINE] ${symbol} @ ${timeframe}: No data source available`);
          return null;
        } catch (err) {
          console.error(`Error fetching ${symbol} @ ${timeframe}:`, err.message);
          
          // 💾 Try offline recovery even on error
          const recovered = deltaCandleManager.restoreFromLocalStorage(symbol, timeframe);
          if (recovered.length > 0) {
            timeframeDataMap[timeframe] = recovered;
            return recovered;
          }
          
          throw err;
        }
      };
      
      // 🎯 Queue the request with high priority for initial fetches, normal for others
      const priority = isInitial ? 'high' : 'normal';
      const requestPromise = deltaCandleManager.queueRequest({
        symbol,
        timeframe,
        priority,
        callback: fetchCallback
      });
      
      requestPromises.push(requestPromise);
    }
    
    // Wait for all queued requests to complete
    await Promise.all(requestPromises);

    if (Object.keys(timeframeDataMap).length === 0) {
      console.error(`❌ All sources exhausted for ${symbol}. Backend down? Run: npm run bot`);
    }
    return timeframeDataMap;
  }, [selectedExchange]);

  /**
   * Run market analysis for a specific symbol
   * @param {string} symbol - Trading symbol
   * @param {OHLCCandle[]} data - Historical OHLC data
   * @returns {Promise<Object|null>} Analysis result or null on failure
   */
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
        correlations,
        getSelectedProfile()
      );
      
      return result;
    } catch (err) {
      console.error(`Analysis error for ${symbol}:`, err);
      return null;
    }
  }, [engine]);

  /**
   * Analyze all selected symbols in parallel
   * @returns {Promise<void>}
   */
  const runAllAnalyses = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const selectedTimeframes = getSelectedTimeframes();
      const mode = isBinaryModeEnabled() ? 'Binary' : 'ProScalper';
      const batchStartTime = Date.now();
      console.log(`🚀 [Analysis Batch] Starting ${selectedSymbols.length} symbols in PARALLEL in ${mode} mode (${selectedTimeframes.join(', ')})`);
      const expectedBatchMs = Math.ceil(selectedSymbols.length / 3) * 1500;
      console.log(`   ⏱️ [Queue Config] Max 3 concurrent, 8s timeout/request, ~${expectedBatchMs}ms expected (primary only)`);
      
      const promises = selectedSymbols.map(async (symbol) => {
        const symbolStartTime = Date.now();
        console.log(`  ⚡ [${symbol}] Analysis started (parallel)`);
        
        const timeframeDataMap = priceDataMap[symbol] || {};
        const primaryTimeframe = selectedTimeframes[0];
        const data = timeframeDataMap[primaryTimeframe] || [];
        const result = await runAnalysisForSymbol(symbol, data);
        
        const symbolDuration = Date.now() - symbolStartTime;
        console.log(`  ✓ [${symbol}] Analysis complete (${symbolDuration}ms)`);
        
        return { symbol, result };
      });

      const results = await Promise.all(promises);
      const batchDuration = Date.now() - batchStartTime;
      
      const newAnalysisMap = {};
      results.forEach(({ symbol, result }) => {
        if (result) {
          newAnalysisMap[symbol] = result;
        }
      });
      
      const successCount = Object.keys(newAnalysisMap).length;
      console.log(`✅ [Analysis Batch] Completed: ${successCount}/${selectedSymbols.length} in ${batchDuration}ms (PARALLEL: ${selectedSymbols.length} symbols, SEQUENTIAL if >~6000ms)`);
      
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
   * Emit trading signal for a specific symbol
   * Validates signal through confidence, market conditions, and multi-timeframe confirmation
   * Logs signal, sends alerts, and emits CustomEvent for bot listener
   * @param {string} symbol - Trading symbol
   * @param {Object} analysisResult - Market analysis result
   * @returns {Promise<void>}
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

    // 🚦 Per-symbol throttling: Prevent rapid fire signals (100ms minimum between signals per symbol)
    const now = Date.now();
    if (!lastEmittedSignalsRef.current[symbol]) {
      lastEmittedSignalsRef.current[symbol] = { timestamp: 0 };
    }
    const timeSinceLastSignal = now - lastEmittedSignalsRef.current[symbol].timestamp;
    if (timeSinceLastSignal < 100) {
      console.log(`⏱️ [${symbol}] Throttled: ${(100 - timeSinceLastSignal).toFixed(0)}ms until next signal allowed`);
      return;
    }

    console.log(`\n📊 [${symbol}] SIGNAL EMISSION FLOW:`);
    console.log(`  • AI Confidence: ${(analysisResult.confidence * 100).toFixed(0)}%`);

    console.log(`\n  🔹 STAGE 1: AI Confidence Check (threshold: ${(confidenceThreshold * 100).toFixed(0)}%)`);
    if (analysisResult.confidence < confidenceThreshold) {
      console.log(`    ❌ FAILED: ${(analysisResult.confidence * 100).toFixed(0)}% < ${(confidenceThreshold * 100).toFixed(0)}%`);
      return;
    }
    console.log(`    ✅ PASSED: ${(analysisResult.confidence * 100).toFixed(0)}% >= ${(confidenceThreshold * 100).toFixed(0)}%`);

    // Skip if no valid direction (e.g., binary mode with no signal)
    if (!analysisResult.recommendation?.direction) {
      console.log(`    ℹ️ Skipping: No valid signal direction`);
      return;
    }

    // Check market condition - respect user's allowed conditions from NotificationsPanel
    const marketCondition = marketConditionAnalyzer.getCondition(symbol);
    let allowedConditions = { FAVORABLE: true, NEUTRAL: false, UNFAVORABLE: false };
    
    // For binary mode: Allow FAVORABLE + NEUTRAL (momentum matters, not trend)
    // Still block UNFAVORABLE (insufficient volatility to profit)
    if (binaryModeActive) {
      allowedConditions = { FAVORABLE: true, NEUTRAL: true, UNFAVORABLE: false };
      console.log(`  🔹 STAGE 2: Market Conditions (Binary Mode - FAVORABLE/NEUTRAL allowed)`);
    } else {
      try {
        const stored = localStorage.getItem('notifications-allowed-conditions');
        if (stored) {
          allowedConditions = JSON.parse(stored);
        }
      } catch (err) {
        console.warn('Failed to load allowed conditions:', err);
      }
      console.log(`\n  🔹 STAGE 2: Market Conditions`);
    }

    if (marketCondition) {
      if (!allowedConditions[marketCondition.tradingCondition]) {
        console.log(`    ❌ SUPPRESSED: ${marketCondition.tradingCondition} (${marketCondition.reason}) - not allowed`);
        return;
      }
      console.log(`    ✅ ALLOWED: ${marketCondition.tradingCondition}`);
    } else {
      console.warn(`    ⚠️ UNKNOWN: Market condition not available`);
    }

    // Check profile recommendation
    if (marketCondition && marketCondition.suggestedProfile) {
      const suggestedProfile = marketCondition.suggestedProfile;
      if (suggestedProfile.name === 'AVOID') {
        console.log(`    ❌ PROFILE AVOID: ${suggestedProfile.description}`);
        return;
      }
      console.log(`    📋 Profile: ${suggestedProfile.name} (${suggestedProfile.timeframes.join(' → ')})`);
    }

    // 🚀 MULTI-TIMEFRAME CONFIRMATION: Validate signal across selected timeframes
    if (isConfirmationEnabled()) {
      const signalDirection = analysisResult.recommendation.direction;
      const confirmationResult = multiTimeframeConfirmation.quickCheckConfirmation(symbol, signalDirection);
      const minScore = getMinConfirmationScore();
      
      console.log(`\n  🔹 STAGE 3: Multi-Timeframe Confirmation (min score: ${(minScore * 100).toFixed(0)}%)`);
      console.log(`    • Confirmation: ${confirmationResult.confirmed === null ? 'warming up' : confirmationResult.confirmed ? 'OK' : 'FAILED'}`);
      console.log(`    • Score: ${confirmationResult.score.toFixed(2)} (mandatory timeframes only)`);
      console.log(`    • Status: ${confirmationResult.cached ? 'cached' : 'initializing'}`);
      console.log(`    • Reason: ${confirmationResult.reason}`);

      // If confirmation is enabled and cache is ready, enforce strict validation
      if (confirmationResult.cached && !confirmationResult.confirmed) {
        console.log(`    ❌ FAILED: Mandatory timeframes don't agree`);
        return;
      }
      
      // Check score meets minimum threshold
      if (confirmationResult.cached && confirmationResult.score < minScore) {
        console.log(`    ❌ FAILED: Score ${confirmationResult.score.toFixed(2)} < minimum ${minScore.toFixed(2)}`);
        return;
      }

      // If cache is still warming up (confirmed=null), allow signal through
      if (confirmationResult.confirmed === null) {
        console.log(`    ⟳ WARMING: Cache initializing, allowing signal through`);
      } else {
        console.log(`    ✅ PASSED: Multi-timeframe confirmation approved`);
      }
    } else {
      console.log(`\n  🔹 STAGE 3: Multi-Timeframe Confirmation (disabled)`);
    }

    console.log(`\n  🔹 STAGE 4: Anti-Spam Deduplication Check`);
    const lastSignal = lastEmittedSignalsRef.current[symbol];
    const DUPLICATE_TIMEOUT = 5000; // 5 seconds
    const CONFIDENCE_TOLERANCE = 0.05; // 5% tolerance
    
    if (lastSignal) {
      const timeSinceLastSignal = now - lastSignal.timestamp;
      const sameDirection = lastSignal.direction === analysisResult.recommendation.direction;
      const similarConfidence = Math.abs(lastSignal.confidence - analysisResult.confidence) < CONFIDENCE_TOLERANCE;
      
      if (timeSinceLastSignal < DUPLICATE_TIMEOUT && sameDirection && similarConfidence) {
        console.log(`    ⏭️ SKIPPED: Duplicate signal detected`);
        console.log(`      • Last: ${lastSignal.direction} @ ${(lastSignal.confidence * 100).toFixed(0)}% (${Math.round(timeSinceLastSignal / 1000)}s ago)`);
        console.log(`      • Now:  ${analysisResult.recommendation.direction} @ ${(analysisResult.confidence * 100).toFixed(0)}%`);
        return;
      }
    }
    console.log(`    ✅ PASSED: New or updated signal`);

    const signal = {
      symbol: symbol,
      direction: analysisResult.recommendation.direction || analysisResult.recommendation.action || 'HOLD',
      strength: analysisResult.recommendation.strength || 0,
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
      },
      strategyParameters: binaryModeActive ? {
        type: 'BinaryOption',
        direction: analysisResult.recommendation.direction || analysisResult.recommendation.action || 'HOLD',
        confidence: analysisResult.confidence,
        entryPrice: currentPriceMap[symbol] || 0,
        timeframe: analysisResult.timeframe || '1m'
      } : (analysisResult.proScalpSignal?.entryLevel && analysisResult.proScalpSignal?.stopLoss && analysisResult.proScalpSignal?.takeProfit ? {
        type: 'ProScalper',
        entryLevel: analysisResult.proScalpSignal.entryLevel,
        stopLoss: analysisResult.proScalpSignal.stopLoss,
        takeProfit: analysisResult.proScalpSignal.takeProfit,
        riskReward: (analysisResult.proScalpSignal.takeProfit - analysisResult.proScalpSignal.entryLevel) / (analysisResult.proScalpSignal.entryLevel - analysisResult.proScalpSignal.stopLoss),
        components: analysisResult.proScalpSignal.components,
        metrics: analysisResult.proScalpSignal.metrics
      } : null)
    };



    if (signal.strategyParameters) {
      if (signal.strategyParameters.type === 'BinaryOption') {
        const confidence = signal.strategyParameters.confidence;
        const betSize = confidence > 0.85 ? 'HIGH' : confidence > 0.70 ? 'MEDIUM' : 'LOW';
        console.log(`🎯 [Binary Option Trade] ${symbol}`, {
          direction: signal.strategyParameters.direction,
          confidence: (confidence * 100).toFixed(0) + '%',
          betSize,
          timeframe: signal.strategyParameters.timeframe,
          entryPrice: signal.strategyParameters.entryPrice?.toFixed(4)
        });
      } else if (signal.strategyParameters.type === 'ProScalper') {
        console.log(`💰 [Strategy Parameters] ProScalper Trade Setup:`, {
          symbol,
          direction: signal.direction,
          entryLevel: signal.strategyParameters.entryLevel?.toFixed(4),
          stopLoss: signal.strategyParameters.stopLoss?.toFixed(4),
          takeProfit: signal.strategyParameters.takeProfit?.toFixed(4),
          riskReward: signal.strategyParameters.riskReward?.toFixed(2)
        });
      }
    }

    // Emit CustomEvent for bot to listen to
    console.log(`📡 [InfiniteMonitor] About to dispatch infinite-monitor-signal event for ${symbol}`);
    const event = new CustomEvent('infinite-monitor-signal', {
      detail: signal
    });
    window.dispatchEvent(event);
    console.log(`✅ [InfiniteMonitor] Dispatched infinite-monitor-signal event`);

    const signalId = signalLoggerRef.current.logSignal(signal);
    if (!signalId) {
      console.warn(`⚠️ [InfiniteMonitor] Signal rejected as duplicate for ${symbol}`);
      return;
    }
    console.log(`📝 [InfiniteMonitor] Logged signal with ID: ${signalId}`);

    lastEmittedSignalsRef.current[symbol] = {
      direction: signal.direction,
      confidence: signal.confidence,
      timestamp: Date.now()
    };
    console.log(`💾 [InfiniteMonitor] Tracked signal for ${symbol} deduplication/throttling`);

    if (alertsRef.current && alertsRef.current.isEnabled) {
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

    console.log(`\n✅ [${symbol}] RESULT: SIGNAL EMITTED`);
    console.log(`  • Direction: ${signal.direction}`);
    console.log(`  • Confidence: ${(signal.confidence * 100).toFixed(0)}%`);
    console.log(`  • Profile: ${signal.suggestedProfile}`);
    console.log(`  • Condition: ${signal.tradingCondition}`);
    console.log(`  • ID: ${signalId}\n`);
  }, [autoSignalEnabled, confidenceThreshold, selectedExchange, currentPriceMap, binaryModeActive]);

  /**
   * Emit trading signals for all analyzed symbols
   * @returns {Promise<void>}
   */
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

  /**
   * Start the Puppeteer bot
   */
  const startPuppeteerBot = useCallback(async () => {
    try {
      setPuppeteerBotStatus('connecting');
      setPuppeteerBotMessage('Initializing bot...');

      if (!puppeteerBotClientRef.current) {
        puppeteerBotClientRef.current = new PuppeteerBotClient('http://localhost:3001');
      }

      const client = puppeteerBotClientRef.current;
      await client.initialize();

      setPuppeteerBotStatus('ready');
      setPuppeteerBotMessage('Bot running successfully');
    } catch (error) {
      console.error('Failed to start puppeteer bot:', error);
      setPuppeteerBotStatus('error');
      setPuppeteerBotMessage(`Error: ${error.message}`);
    }
  }, []);

  // 🚀 REAL-TIME: Setup WebSocket listener for Binance candle updates
  const setupRealtimeWebSocketListener = useCallback(() => {
    if (typeof window === 'undefined') return; // Server-side check

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const hostname = window.location.hostname === '127.0.0.1' ? 'localhost' : window.location.hostname;
      const ws = new WebSocket(`${protocol}//${hostname}:3001`);

      ws.onopen = () => {
        console.log('✅ [InfiniteMonitor] WebSocket connected for real-time updates');
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          
          if (message.type === 'binance_candle') {
            const { candle } = message;
            
            if (candle && candle.symbol) {
              const { symbol, timeframe, open, high, low, close, volume, timestamp, isClosed } = candle;
              
              setPriceDataMap(prev => {
                const updated = { ...prev };
                if (!updated[symbol]) {
                  updated[symbol] = {};
                }
                if (!updated[symbol][timeframe]) {
                  updated[symbol][timeframe] = [];
                }
                
                const newCandle = {
                  timestamp,
                  open,
                  high,
                  low,
                  close,
                  volume
                };

                updated[symbol][timeframe] = [...updated[symbol][timeframe], newCandle].slice(-200);
                return updated;
              });

              setCurrentPriceMap(prev => ({
                ...prev,
                [symbol]: close
              }));

              tradeExecutorRef.current.updatePrice(symbol, close);

              console.log(`⚡ [InfiniteMonitor] ${symbol} @ ${timeframe}: ${close.toFixed(2)}`);
            }
          }
        } catch (err) {
          console.error('[InfiniteMonitor] WebSocket message parse error:', err);
        }
      };

      ws.onerror = (error) => {
        console.error('[InfiniteMonitor] WebSocket error:', error);
      };

      ws.onclose = () => {
        console.warn('[InfiniteMonitor] WebSocket closed');
      };

      // Store WebSocket reference for cleanup
      return ws;
    } catch (err) {
      console.warn('[InfiniteMonitor] Could not setup WebSocket listener:', err.message);
      return null;
    }
  }, []);

  // 🚀 REAL-TIME: Subscribe to Binance WebSocket streams for live candle updates
  const setupBinanceRealTimeStream = useCallback(async () => {
    try {
      const selectedTimeframes = getSelectedTimeframes();
      const intervals = selectedTimeframes.map(tf => {
        const minutes = TIMEFRAME_TO_INTERVAL[tf] || 1;
        return normalizeIntervalForBinance(minutes);
      });

      console.log(`⚡ [InfiniteMonitor] Subscribing to real-time Binance streams: ${selectedSymbols.join(', ')} at timeframes: ${selectedTimeframes.join(', ')}`);
      
      const response = await axios.post('/api/binance/subscribe-realtime', {
        symbols: selectedSymbols,
        intervals: intervals,
        timeframes: selectedTimeframes
      }, {
        timeout: 10000
      });

      if (!response.data.success) {
        console.warn(`⚠️ [InfiniteMonitor] Real-time subscription failed: ${response.data.error}`);
        return { success: false, ws: null };
      }

      console.log(`✅ [InfiniteMonitor] Real-time streams subscribed:`, response.data);

      // Listen for real-time candle updates via WebSocket
      const ws = setupRealtimeWebSocketListener();
      return { success: true, ws };
    } catch (err) {
      console.warn(`⚠️ [InfiniteMonitor] Could not enable real-time streams: ${err.message}`);
      if (err.message.includes('Binance WebSocket service not configured')) {
        console.info('💡 To enable real-time streams, add BINANCE_API_KEY and BINANCE_API_SECRET to backend/.env');
      }
      return { success: false, ws: null };
    }
  }, [selectedSymbols, setupRealtimeWebSocketListener]);

  // 🚀 MULTI-SYMBOL: Subscribe to all selected currencies
  useEffect(() => {
    if (!selectedSymbols || selectedSymbols.length === 0) return;

    let isMounted = true;
    let lastAnalysisTime = 0;
    const ANALYSIS_DEBOUNCE = 5000;
    realtimeWsRef.current = null;

    const setupMultiSymbolMonitoring = async () => {
      try {
        setConnectionStatus('connecting');
        setConnectionDetails(`⟳ Fetching ${selectedExchange.toUpperCase()} OHLC data via backend...`);

        // ⚡ OPTIMIZATION: Fetch only primary timeframe first for faster startup
        const fetchStartTime = Date.now();
        const dataPromises = selectedSymbols.map(symbol => 
          fetchHistoricalData(symbol, selectedExchange, true, true).then(data => ({ symbol, data }))
        );
        
        const results = await Promise.all(dataPromises);
        const fetchDuration = Date.now() - fetchStartTime;
        const primaryTimeframe = getSelectedTimeframes()[0];
        console.log(`⚡ [InitialFetch] ${selectedSymbols.length} symbols × ${primaryTimeframe} in ${fetchDuration}ms`);
        
        // Check if we have any valid data
        let hasValidData = false;
        const newPriceDataMap = {};
        const newCurrentPriceMap = {};
        
        results.forEach(({ symbol, data: timeframeDataMap }) => {
          if (timeframeDataMap && Object.keys(timeframeDataMap).length > 0) {
            newPriceDataMap[symbol] = timeframeDataMap;
            
            const selectedTimeframes = getSelectedTimeframes();
            const primaryTimeframe = selectedTimeframes[0];
            const primaryData = timeframeDataMap[primaryTimeframe];
            if (primaryData && primaryData.length > 0) {
              newCurrentPriceMap[symbol] = primaryData[primaryData.length - 1].close;
            }
            
            hasValidData = true;
            Object.entries(timeframeDataMap).forEach(([tf, data]) => {
              console.log(`📊 Fetched ${data.length} candles for ${symbol} @ ${tf}`);
            });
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

        Object.entries(newCurrentPriceMap).forEach(([symbol, price]) => {
          tradeExecutorRef.current.updatePrice(symbol, price);
        });

        // 🔄 BACKGROUND: Fetch secondary timeframes for multi-timeframe confirmation
        const selectedTimeframes = getSelectedTimeframes();
        if (selectedTimeframes.length > 1) {
          const secondaryTimeframes = selectedTimeframes.slice(1);
          console.log(`🔄 [SecondaryFetch] Starting background fetch for ${selectedTimeframes.length} timeframes: ${secondaryTimeframes.join(', ')} (${selectedSymbols.length} symbols)`);
          const secondaryStartTime = Date.now();
          
          selectedSymbols.forEach(symbol => {
            fetchHistoricalData(symbol, selectedExchange, true, false)
              .then(fullData => {
                if (isMounted) {
                  setPriceDataMap(prev => ({
                    ...prev,
                    [symbol]: { ...prev[symbol], ...fullData }
                  }));
                  const secondaryDuration = Date.now() - secondaryStartTime;
                  console.log(`✓ [SecondaryFetch] ${symbol} complete (${secondaryDuration}ms): ${Object.keys(fullData).join(', ')}`);
                }
              })
              .catch(err => {
                console.warn(`❌ [SecondaryFetch] ${symbol} failed: ${err.message}`);
              });
          });
        }
        
        // 🚀 MULTI-TIMEFRAME: Warm up confirmation cache in background
        if (isConfirmationEnabled() && selectedSymbols.length > 0) {
          multiTimeframeConfirmation.warmupCache(selectedSymbols).catch(err => {
            console.warn('[InfiniteMonitor] Multi-timeframe cache warmup failed:', err.message);
          });
        }

        // Run initial analysis for all symbols
        try {
          const selectedTimeframes = getSelectedTimeframes();
          const promises = selectedSymbols.map(async (symbol) => {
            const timeframeDataMap = newPriceDataMap[symbol] || {};
            const primaryTimeframe = selectedTimeframes[0];
            const data = timeframeDataMap[primaryTimeframe] || [];
            if (data.length < 50) return { symbol, result: null };
            
            const result = await runAnalysisForSymbol(symbol, data);
            return { symbol, result };
          });

          const analysisResults = await Promise.all(promises);
          if (isMounted) {
            const newAnalysisMap = {};
            
            // Analyze market conditions for all symbols BEFORE setting analysis map
            const conditionPromises = analysisResults
              .filter(({ result }) => result)
              .map(async ({ symbol, result }) => {
                const timeframeDataMap = newPriceDataMap[symbol];
                const selectedTimeframes = getSelectedTimeframes();
                const primaryData = timeframeDataMap && timeframeDataMap[selectedTimeframes[0]];
                if (primaryData && primaryData.length > 0) {
                  const lastCandle = primaryData[primaryData.length - 1];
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
                  try {
                    await marketConditionAnalyzer.analyzeConditions(symbol, marketInfo, technicalInfo, []);
                  } catch (err) {
                    console.warn(`[Notifications] Failed to analyze conditions for ${symbol}:`, err.message);
                  }
                }
              });
            
            await Promise.all(conditionPromises);
            
            analysisResults.forEach(({ symbol, result }) => {
              if (result) {
                newAnalysisMap[symbol] = result;
              }
            });
            
            if (Object.keys(newAnalysisMap).length > 0) {
              setAnalysisMap(newAnalysisMap);
              setLastUpdate(new Date().toLocaleTimeString());
              setError(null);
              setConnectionStatus('connected');
              
              // 🚀 REAL-TIME: Setup real-time streams if using Binance
              if (selectedExchange === 'binance') {
                console.log('🚀 [InfiniteMonitor] Initializing Binance real-time streams...');
                const result = await setupBinanceRealTimeStream();
                
                if (result.success) {
                  realtimeWsRef.current = result.ws;
                  setConnectionDetails(`⚡ Connected to ${selectedExchange.toUpperCase()} with REAL-TIME streams (${selectedSymbols.length} symbols)`);
                } else {
                  setConnectionDetails(`✅ Connected to ${selectedExchange.toUpperCase()} via backend polling (${selectedSymbols.length} symbols)`);
                  console.info('💡 Tip: Add BINANCE_API_KEY and BINANCE_API_SECRET to backend/.env for real-time updates');
                }
              } else {
                setConnectionDetails(`✅ Connected to ${selectedExchange.toUpperCase()} via backend (${selectedSymbols.length} symbols)`);
              }
              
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

        // ⚡ INCREMENTAL: Auto-refresh with delta updates (95% fewer requests!)
        if (analysisIntervalRef.current) {
          clearTimeout(analysisIntervalRef.current);
        }

        console.log(`🎯 [InfiniteMonitor] Starting candle-aligned polling (analyzes at each candle close)`);

        let lastScheduledTime = 0;
        const schedulePoll = () => {
          const msUntilCandleClose = getNextCandleCloseTime();
          
          analysisIntervalRef.current = setTimeout(async () => {
            if (!isMounted) return;
            
            const now = Date.now();
            console.log(`✅ [CandleAlign] Candle closed, running analysis...`);

            try {
              const selectedTimeframes = getSelectedTimeframes();
              const primaryTimeframe = selectedTimeframes[0];
              
              // ⚡ OPTIMIZATION: Fetch only primary timeframe first for faster 1m analysis
              const fetchStartTime = Date.now();
              const freshDataPromises = selectedSymbols.map(symbol => 
                fetchHistoricalData(symbol, selectedExchange, false, true).then(data => ({ symbol, data }))
              );
              
              const freshResults = await Promise.all(freshDataPromises);
              const newPriceMap = {};
              
              freshResults.forEach(({ symbol, data: timeframeDataMap }) => {
                if (timeframeDataMap && Object.keys(timeframeDataMap).length > 0) {
                  newPriceMap[symbol] = timeframeDataMap;
                }
              });

              const fetchDuration = Date.now() - fetchStartTime;
              console.log(`⚡ [PrimaryFetch] ${selectedSymbols.length} symbols × ${primaryTimeframe} in ${fetchDuration}ms (secondary timeframes async)`);

              if (Object.keys(newPriceMap).length > 0 && isMounted) {
                setPriceDataMap(newPriceMap);
                
                // 🔄 BACKGROUND: Fetch secondary timeframes - ALWAYS for multi-timeframe confirmation
                if (selectedTimeframes.length > 1) {
                  const secondaryTimeframes = selectedTimeframes.slice(1);
                  console.log(`🔄 [SecondaryFetch-Delta] Starting background delta fetch: ${secondaryTimeframes.join(', ')} (${selectedSymbols.length} symbols)`);
                  const secondaryStartTime = Date.now();
                  
                  selectedSymbols.forEach(symbol => {
                    console.log(`📡 [SecondaryFetch] Initiating for ${symbol}: fetching ${secondaryTimeframes.join(', ')}`);
                    fetchHistoricalData(symbol, selectedExchange, false, false)
                      .then(fullData => {
                        if (isMounted) {
                          console.log(`📊 [SecondaryFetch-Response] ${symbol}: received ${Object.keys(fullData).length} timeframes: ${Object.keys(fullData).join(', ')}`);
                          setPriceDataMap(prev => ({
                            ...prev,
                            [symbol]: { ...prev[symbol], ...fullData }
                          }));
                          const secondaryDuration = Date.now() - secondaryStartTime;
                          console.log(`✓ [SecondaryFetch-Delta] ${symbol} complete (${secondaryDuration}ms): ${Object.keys(fullData).join(', ')}`);
                        }
                      })
                      .catch(err => {
                        console.warn(`❌ [SecondaryFetch-Delta] ${symbol} failed: ${err.message}`);
                      });
                  });
                }
                
                try {
                  const promises = selectedSymbols.map(async (symbol) => {
                    const timeframeDataMap = newPriceMap[symbol] || {};
                    const data = timeframeDataMap[primaryTimeframe] || [];
                    if (data.length < 20) return { symbol, result: null };
                    
                    const result = await runAnalysisForSymbol(symbol, data);
                    return { symbol, result };
                  });

                  const results = await Promise.all(promises);
                  if (isMounted) {
                    const newAnalysisMap = {};
                    
                    const conditionPromises = results
                      .filter(({ result }) => result)
                      .map(async ({ symbol, result }) => {
                        const timeframeDataMap = newPriceMap[symbol];
                        const primaryData = timeframeDataMap && timeframeDataMap[primaryTimeframe];
                        if (primaryData && primaryData.length > 0) {
                          const lastCandle = primaryData[primaryData.length - 1];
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
                          try {
                            const candles = Array.isArray(primaryData) ? primaryData : [];
                            await marketConditionAnalyzer.analyzeConditions(symbol, marketInfo, technicalInfo, candles);
                          } catch (err) {
                            console.warn(`[Notifications] Failed to analyze conditions for ${symbol}:`, err.message);
                          }
                        }
                      });
                    
                    await Promise.all(conditionPromises);
                    
                    results.forEach(({ symbol, result }) => {
                      if (result) {
                        newAnalysisMap[symbol] = result;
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
              
              const analysisTime = Date.now() - now;
              console.log(`📊 [CandleAlign] Analysis completed in ${analysisTime}ms`);
            } catch (err) {
              console.error('[CandleAlign] Analysis cycle error:', err);
            }
            
            schedulePoll();
          }, msUntilCandleClose);
        };
        
        schedulePoll();

      } catch (err) {
        console.error('Multi-symbol setup failed:', err);
        if (isMounted) {
          setError('Failed to connect to market data');
          setConnectionStatus('disconnected');
        }
      }
    };

    setupMultiSymbolMonitoring();

    return () => {
      isMounted = false;
      
      if (realtimeWsRef.current) {
        try {
          realtimeWsRef.current.close();
          realtimeWsRef.current = null;
        } catch (err) {
          console.warn('Failed to close real-time WebSocket:', err);
        }
      }
      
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
        clearTimeout(analysisIntervalRef.current);
      }
      
      // 🚀 CLEANUP: Clear delta manager when exchange changes
      deltaCandleManager.clearAll();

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

      // Clean up emitted signals tracking for deselected symbols
      Object.keys(lastEmittedSignalsRef.current).forEach(symbol => {
        if (!selectedSymbols.includes(symbol)) {
          delete lastEmittedSignalsRef.current[symbol];
        }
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
   * Load default symbols for the new exchange
   */
  useEffect(() => {
    const exchangeSymbolMap = {
      kraken: ['XXBTZUSD', 'XETHZUSD', 'XXRPZUSD', 'SOLZUSD', 'XDOTZUSD'],
      binance: ['BTCUSDT', 'ETHUSDT', 'XRPUSDT', 'SOLUSDT', 'DOGEUSDT'],
      coinbase: ['BTC-USDT', 'ETH-USDT', 'XRP-USDT', 'SOL-USDT', 'DOGE-USDT'],
      okx: ['BTC-USDT', 'ETH-USDT', 'XRP-USDT', 'SOL-USDT', 'DOGE-USDT']
    };
    const defaultSymbols = exchangeSymbolMap[selectedExchange] || exchangeSymbolMap['binance'];
    setSelectedSymbols(defaultSymbols);
    console.log(`🔄 [InfiniteMonitor] Exchange changed to ${selectedExchange}, selected: ${defaultSymbols.join(', ')}`);
  }, [selectedExchange]);

  useEffect(() => {
    const selectedProfile = getSelectedProfile();
    const selectedTimeframes = getSelectedTimeframes();
    
    tradeExecutorRef.current.setProfile(selectedProfile);
    signalLoggerRef.current.setProfile(selectedProfile);
    
    if (selectedTimeframes && selectedTimeframes.length > 0) {
      const primaryTimeframe = selectedTimeframes[0];
      tradeExecutorRef.current.setCurrentTimeframe(primaryTimeframe);
      console.log(`⏱️ [TradeExecutor] Updated profile: ${selectedProfile}, timeframe: ${primaryTimeframe}`);
    }
  }, []);

  // OKX WebSocket initialization when exchange is changed to OKX
  useEffect(() => {
    if (selectedExchange === 'okx') {
      try {
        // Check if OKX credentials are available in localStorage or environment
        const okxApiKey = localStorage.getItem('okx_api_key');
        const okxApiSecret = localStorage.getItem('okx_api_secret');
        const okxPassphrase = localStorage.getItem('okx_passphrase');
        
        if (okxApiKey && okxApiSecret && okxPassphrase) {
          optimizedMarketDataService.setPreferredExchange('okx', {
            apiKey: okxApiKey,
            apiSecret: okxApiSecret,
            passphrase: okxPassphrase
          });
          console.log('✅ [InfiniteMonitor] OKX exchange initialized with WebSocket support');
        } else {
          // OKX can be used without authentication for public data
          optimizedMarketDataService.setPreferredExchange('okx');
          console.log('⚠️ [InfiniteMonitor] OKX exchange enabled (public data only - add API keys for private data)');
        }
      } catch (err) {
        console.error('❌ [InfiniteMonitor] Failed to initialize OKX:', err);
      }
    }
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

  const tabs = ['overview', 'signals', 'strategy', 'trades', 'alerts', 'notifications', 'metrics', 'emissions', 'settings'];
  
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

        {/* Analysis Confidence Threshold - Input with typing */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', title: 'Minimum confidence required from the AI analysis engine before emitting signals' }}>
          <label style={{
            fontSize: '11px',
            fontWeight: 600,
            color: '#94a3b8'
          }}>
            AI Confidence:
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
            title="AI engine confidence threshold (separate from multi-timeframe confirmation)"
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

        {/* Binary Mode Toggle */}
        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={binaryModeActive}
            onChange={(e) => {
              const newState = e.target.checked;
              setBinaryMode(newState);
              setBinaryModeActive(newState);
              if (newState) {
                const binaryThreshold = getBinaryModeConfidenceThreshold();
                setConfidenceThreshold(binaryThreshold);
                console.log(`✅ Binary Mode ENABLED - Confidence threshold set to ${(binaryThreshold * 100).toFixed(0)}%`);
              } else {
                setConfidenceThreshold(0.65);
                console.log(`✅ Binary Mode DISABLED - Confidence threshold reset to 65%`);
              }
            }}
            style={{
              width: '16px',
              height: '16px',
              cursor: 'pointer',
              accentColor: '#f59e0b'
            }}
          />
          <span style={{
            fontSize: '11px',
            fontWeight: 600,
            color: binaryModeActive ? '#f59e0b' : '#94a3b8'
          }}>
            Binary Mode
          </span>
        </label>

        {/* Binary Strategies Selector - Checkboxes */}
        {binaryModeActive && (
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={selectedBinaryStrategies.includes('RSI_STOCHASTIC')}
                onChange={(e) => {
                  let newStrategies;
                  if (e.target.checked) {
                    newStrategies = [...selectedBinaryStrategies, 'RSI_STOCHASTIC'];
                  } else {
                    newStrategies = selectedBinaryStrategies.filter(s => s !== 'RSI_STOCHASTIC');
                  }
                  if (newStrategies.length === 0) newStrategies = ['RSI_STOCHASTIC'];
                  setSelectedBinaryStrategies(newStrategies);
                  localStorage.setItem('selectedBinaryStrategies', JSON.stringify(newStrategies));
                  localStorage.setItem('binaryStrategy', newStrategies[0]);
                  console.log(`✅ Strategies updated:`, newStrategies.join(' + '));
                }}
                style={{
                  width: '14px',
                  height: '14px',
                  cursor: 'pointer',
                  accentColor: '#8b5cf6'
                }}
              />
              <span style={{
                fontSize: '10px',
                fontWeight: 600,
                color: selectedBinaryStrategies.includes('RSI_STOCHASTIC') ? '#8b5cf6' : '#94a3b8'
              }}>
                RSI+Stoch
              </span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={selectedBinaryStrategies.includes('ADX')}
                onChange={(e) => {
                  let newStrategies;
                  if (e.target.checked) {
                    newStrategies = [...selectedBinaryStrategies, 'ADX'];
                  } else {
                    newStrategies = selectedBinaryStrategies.filter(s => s !== 'ADX');
                  }
                  if (newStrategies.length === 0) newStrategies = ['ADX'];
                  setSelectedBinaryStrategies(newStrategies);
                  localStorage.setItem('selectedBinaryStrategies', JSON.stringify(newStrategies));
                  localStorage.setItem('binaryStrategy', newStrategies[0]);
                  console.log(`✅ Strategies updated:`, newStrategies.join(' + '));
                }}
                style={{
                  width: '14px',
                  height: '14px',
                  cursor: 'pointer',
                  accentColor: '#06b6d4'
                }}
              />
              <span style={{
                fontSize: '10px',
                fontWeight: 600,
                color: selectedBinaryStrategies.includes('ADX') ? '#06b6d4' : '#94a3b8'
              }}>
                ADX
              </span>
            </label>


          </div>
        )}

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

      {/* Signal Filtering Flow Explanation */}
      {autoSignalEnabled && (
        <div style={{
          padding: '12px 20px',
          background: 'rgba(56, 189, 248, 0.08)',
          borderBottom: '1px solid rgba(56, 189, 248, 0.15)',
          fontSize: '10px',
          color: '#94a3b8',
          lineHeight: '1.4'
        }}>
          <div style={{ marginBottom: '4px', fontWeight: 600, color: '#64748b' }}>📊 Signal Flow:</div>
          <div>1️⃣ AI Confidence ({Math.round(confidenceThreshold * 100)}%) → 2️⃣ Multi-Timeframe Confirmation {isConfirmationEnabled() ? `(${(getMinConfirmationScore() * 100).toFixed(0)}%)` : '(disabled)'} → 3️⃣ Market Conditions → Emit</div>
        </div>
      )}

      {/* 🤖 Puppeteer Bot Controls */}
      <div style={{
        padding: '12px 16px',
        borderBottom: '1px solid rgba(71, 85, 105, 0.15)',
        backgroundColor: puppeteerBotStatus === 'ready' ? 'rgba(34, 197, 94, 0.08)' : 'rgba(15, 23, 42, 0.3)',
        display: 'flex',
        gap: '12px',
        alignItems: 'center',
        flexWrap: 'wrap'
      }}>
        <button
          onClick={startPuppeteerBot}
          disabled={puppeteerBotStatus === 'connecting' || puppeteerBotStatus === 'ready'}
          style={{
            padding: '8px 14px',
            borderRadius: '6px',
            background: puppeteerBotStatus === 'ready' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(56, 189, 248, 0.2)',
            border: puppeteerBotStatus === 'ready' ? '1px solid rgba(34, 197, 94, 0.4)' : '1px solid rgba(56, 189, 248, 0.4)',
            color: puppeteerBotStatus === 'ready' ? '#22c55e' : '#38bdf8',
            cursor: puppeteerBotStatus === 'connecting' || puppeteerBotStatus === 'ready' ? 'default' : 'pointer',
            fontSize: '11px',
            fontWeight: 600,
            textTransform: 'uppercase',
            transition: 'all 150ms ease',
            opacity: puppeteerBotStatus === 'connecting' || puppeteerBotStatus === 'ready' ? 0.6 : 1
          }}
          onMouseEnter={(e) => {
            if (puppeteerBotStatus !== 'connecting' && puppeteerBotStatus !== 'ready') {
              e.currentTarget.style.background = 'rgba(56, 189, 248, 0.3)';
            }
          }}
          onMouseLeave={(e) => {
            if (puppeteerBotStatus !== 'connecting' && puppeteerBotStatus !== 'ready') {
              e.currentTarget.style.background = 'rgba(56, 189, 248, 0.2)';
            }
          }}
        >
          {puppeteerBotStatus === 'connecting' ? '⟳ Starting...' : puppeteerBotStatus === 'ready' ? '✅ Bot Running' : '🤖 Start Bot'}
        </button>

        {puppeteerBotMessage && (
          <div style={{
            fontSize: '11px',
            color: puppeteerBotStatus === 'ready' ? '#22c55e' : puppeteerBotStatus === 'error' ? '#f87171' : '#94a3b8',
            fontWeight: 500
          }}>
            {puppeteerBotMessage}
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
          const symRec = analysis.recommendation || { direction: 'WAIT', strength: 0 };
          const hasSignal = analysis.confidence > 0 && symRec.direction && symRec.direction !== 'WAIT' && symRec.direction !== 'HOLD';
          
          const symColor = !hasSignal ? '#94a3b8' : symRec.direction === 'BUY' ? '#22c55e' : symRec.direction === 'SELL' ? '#f87171' : '#fbbf24';
          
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
                <div style={{ color: hasSignal ? symColor : '#94a3b8', fontWeight: 700, marginBottom: '2px' }}>
                  {symbol}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{
                  fontSize: '20px',
                  fontWeight: 800,
                  color: symColor
                }}>
                  {!hasSignal ? '⏸️ WAIT' : (symRec.direction === 'BUY' ? '📈 BUY' : '📉 SELL')}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: hasSignal ? '#38bdf8' : '#64748b' }}>
                    {(analysis.confidence * 100).toFixed(0)}%
                  </div>
                  <div style={{ fontSize: '9px', color: '#94a3b8', marginTop: '2px' }}>
                    {((symRec.strength || 0) * 100).toFixed(0)}% strength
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
            'trades': '📊 Trades',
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
        {tab === 'trades' && <TradesTab tradeExecutor={tradeExecutorRef.current} signalLogger={signalLoggerRef.current} />}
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

            {/* PRO SCALPER STRATEGY (if available) */}
            {analysis.proScalpSignal && (
              <InfoCard title="🎯 Pro Scalper Strategy">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '12px' }}>
                  <div style={{
                    background: 'rgba(30, 41, 59, 0.4)',
                    border: '1px solid rgba(59, 130, 246, 0.3)',
                    borderRadius: '6px',
                    padding: '8px'
                  }}>
                    <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '4px' }}>Entry Level</div>
                    <div style={{ color: '#38bdf8', fontWeight: 700, fontSize: '13px' }}>
                      ${analysis.proScalpSignal.entryLevel?.toFixed(4) || 'N/A'}
                    </div>
                  </div>

                  <div style={{
                    background: 'rgba(30, 41, 59, 0.4)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    borderRadius: '6px',
                    padding: '8px'
                  }}>
                    <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '4px' }}>Stop Loss</div>
                    <div style={{ color: '#f87171', fontWeight: 700, fontSize: '13px' }}>
                      ${analysis.proScalpSignal.stopLoss?.toFixed(4) || 'N/A'}
                    </div>
                  </div>

                  <div style={{
                    background: 'rgba(30, 41, 59, 0.4)',
                    border: '1px solid rgba(34, 197, 94, 0.3)',
                    borderRadius: '6px',
                    padding: '8px'
                  }}>
                    <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '4px' }}>Take Profit</div>
                    <div style={{ color: '#22c55e', fontWeight: 700, fontSize: '13px' }}>
                      ${analysis.proScalpSignal.takeProfit?.toFixed(4) || 'N/A'}
                    </div>
                  </div>

                  <div style={{
                    background: 'rgba(30, 41, 59, 0.4)',
                    border: '1px solid rgba(168, 85, 247, 0.3)',
                    borderRadius: '6px',
                    padding: '8px'
                  }}>
                    <div style={{ color: '#94a3b8', fontSize: '10px', marginBottom: '4px' }}>Risk/Reward</div>
                    <div style={{ color: '#d8b4fe', fontWeight: 700, fontSize: '13px' }}>
                      {(analysis.proScalpSignal.entryLevel && analysis.proScalpSignal.stopLoss && analysis.proScalpSignal.takeProfit)
                        ? ((analysis.proScalpSignal.takeProfit - analysis.proScalpSignal.entryLevel) / (analysis.proScalpSignal.entryLevel - analysis.proScalpSignal.stopLoss)).toFixed(2)
                        : 'N/A'}
                    </div>
                  </div>
                </div>

                {analysis.proScalpSignal.components && (
                  <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid rgba(71, 85, 105, 0.2)' }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '6px', fontWeight: 600 }}>Signal Components:</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '10px' }}>
                      {analysis.proScalpSignal.components.rsi && (
                        <div style={{ color: '#c7d2e0' }}>• RSI: <span style={{ color: '#38bdf8', fontWeight: 600 }}>{analysis.proScalpSignal.components.rsi.direction}</span></div>
                      )}
                      {analysis.proScalpSignal.components.stochastic && (
                        <div style={{ color: '#c7d2e0' }}>• Stochastic: <span style={{ color: '#38bdf8', fontWeight: 600 }}>{analysis.proScalpSignal.components.stochastic.direction}</span></div>
                      )}
                      {analysis.proScalpSignal.components.trend && (
                        <div style={{ color: '#c7d2e0' }}>• Trend: <span style={{ color: '#38bdf8', fontWeight: 600 }}>{analysis.proScalpSignal.components.trend.direction}</span></div>
                      )}
                      {analysis.proScalpSignal.components.volume && (
                        <div style={{ color: '#c7d2e0' }}>• Volume: <span style={{ color: '#38bdf8', fontWeight: 600 }}>{analysis.proScalpSignal.components.volume.direction}</span></div>
                      )}
                    </div>
                  </div>
                )}
              </InfoCard>
            )}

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
            {analysis.signals?.technical?.scores &&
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
        {analysis.signals?.patterns?.detected && analysis.signals.patterns.detected.length > 0 ? (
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
        {analysis.signals?.sentiment ? (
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

            <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '8px', fontStyle: 'italic' }}>
              ℹ️ Combines price action, volume, and correlation sentiment across data sources
            </div>
          </div>
        ) : (
          <p style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center', padding: '20px 0' }}>
            Sentiment analysis not available for this timeframe
          </p>
        )}
      </InfoCard>

      {/* AI Price Predictions */}
      {analysis.signals?.predictions && !analysis.signals.predictions?.error && (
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
        const tradingStrategyObj = analysis?.tradingStrategy;
        if (!tradingStrategyObj) return null;
        
        const strategy = tradingStrategyObj?.consolidated || tradingStrategyObj?.primary || tradingStrategyObj;
        if (!strategy) return null;
        
        return (
          <InfoCard key={symbol} title={`🎯 Strategy for ${symbol}`}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '6px' }}>Strategy Name</div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#38bdf8', textTransform: 'capitalize' }}>
                  {strategy?.name?.replace(/_/g, ' ') || 'Unknown'}
                </div>
              </div>

              <div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Confidence</span>
                  <span style={{ color: '#e2e8f0' }}>{((strategy?.confidence || analysis?.confidence || 0) * 100).toFixed(0)}%</span>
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
                      width: `${(strategy?.confidence || analysis?.confidence || 0) * 100}%`,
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
                  {Object.entries(strategy?.parameters || {}).map(([key, value]) => (
                    <div key={key} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>{key}:</span>
                      <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{String(value)}</span>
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

function TradesTab({ tradeExecutor, signalLogger }) {
  const [tradeStats, setTradeStats] = React.useState(null);
  const [openTrades, setOpenTrades] = React.useState([]);
  const [signals, setSignals] = React.useState([]);
  const [refreshKey, setRefreshKey] = React.useState(0);

  React.useEffect(() => {
    const updateStats = () => {
      if (tradeExecutor && signalLogger) {
        const stats = tradeExecutor.getTradeStats();
        const trades = tradeExecutor.getOpenTrades();
        setTradeStats(stats);
        setOpenTrades(trades);
        setSignals(signalLogger.signals || []);
      }
    };

    updateStats();
    const interval = setInterval(updateStats, 2000);
    return () => clearInterval(interval);
  }, [tradeExecutor, signalLogger, refreshKey]);

  const stats = tradeStats || {};
  const completedSignals = signals.filter(s => s.status === 'completed' || s.result);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
        <div style={{
          background: 'rgba(30, 41, 59, 0.5)',
          borderRadius: '8px',
          padding: '12px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>Win Rate</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#22c55e' }}>
            {parseFloat(stats.winRate || 0).toFixed(1)}%
          </div>
        </div>

        <div style={{
          background: 'rgba(30, 41, 59, 0.5)',
          borderRadius: '8px',
          padding: '12px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>Total P&L</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: stats.totalPnL >= 0 ? '#22c55e' : '#ef4444' }}>
            {stats.totalPnL >= 0 ? '+' : ''}{(stats.totalPnL || 0).toFixed(4)}%
          </div>
        </div>

        <div style={{
          background: 'rgba(30, 41, 59, 0.5)',
          borderRadius: '8px',
          padding: '12px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>Wins / Losses</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#38bdf8' }}>
            {stats.successfulSignals || 0} / {stats.failedSignals || 0}
          </div>
        </div>

        <div style={{
          background: 'rgba(30, 41, 59, 0.5)',
          borderRadius: '8px',
          padding: '12px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>Open Trades</div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#f59e0b' }}>
            {stats.openTrades || 0}
          </div>
        </div>
      </div>

      {openTrades.length > 0 && (
        <div style={{
          background: 'rgba(30, 41, 59, 0.5)',
          borderRadius: '8px',
          padding: '12px',
          border: '1px solid rgba(71, 85, 105, 0.2)'
        }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#38bdf8', marginBottom: '8px' }}>
            📈 Open Trades ({openTrades.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {openTrades.map((trade, idx) => (
              <div key={idx} style={{
                background: 'rgba(71, 85, 105, 0.1)',
                padding: '8px',
                borderRadius: '4px',
                fontSize: '11px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderLeft: `3px solid ${trade.direction === 'BUY' ? '#22c55e' : '#ef4444'}`
              }}>
                <span>
                  <strong>{trade.symbol}</strong> {trade.direction} @ {(trade.entryPrice).toFixed(4)}
                </span>
                <span style={{ color: '#94a3b8' }}>
                  Confidence: {((trade.confidence || 0) * 100).toFixed(0)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {stats.bestTrade && (
        <div style={{
          background: 'rgba(34, 197, 94, 0.1)',
          borderRadius: '8px',
          padding: '12px',
          border: '1px solid rgba(34, 197, 94, 0.3)'
        }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#22c55e', marginBottom: '6px' }}>
            ✅ Best Trade (Win)
          </div>
          <div style={{ fontSize: '11px', color: '#e2e8f0' }}>
            <div>{stats.bestTrade.symbol} {stats.bestTrade.direction} • +{(stats.bestTrade.pnl || 0).toFixed(4)}%</div>
            <div style={{ color: '#94a3b8', marginTop: '4px' }}>
              Entry: {(stats.bestTrade.entryPrice || 0).toFixed(4)} | 
              Exit: {(stats.bestTrade.exitPrice || 0).toFixed(4)}
            </div>
          </div>
        </div>
      )}

      {stats.worstTrade && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          borderRadius: '8px',
          padding: '12px',
          border: '1px solid rgba(239, 68, 68, 0.3)'
        }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#ef4444', marginBottom: '6px' }}>
            ❌ Worst Trade (Loss)
          </div>
          <div style={{ fontSize: '11px', color: '#e2e8f0' }}>
            <div>{stats.worstTrade.symbol} {stats.worstTrade.direction} • -{(stats.worstTrade.loss || 0).toFixed(4)}%</div>
            <div style={{ color: '#94a3b8', marginTop: '4px' }}>
              Entry: {(stats.worstTrade.entryPrice || 0).toFixed(4)} | 
              Exit: {(stats.worstTrade.exitPrice || 0).toFixed(4)}
            </div>
          </div>
        </div>
      )}

      {completedSignals.length > 0 && (
        <div style={{
          background: 'rgba(30, 41, 59, 0.5)',
          borderRadius: '8px',
          padding: '12px',
          border: '1px solid rgba(71, 85, 105, 0.2)',
          overflow: 'auto'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#38bdf8' }}>
              📋 Signal Results ({completedSignals.length})
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => {
                  if (signalLogger) {
                    const before = { wins: signalLogger.statistics.successfulSignals, losses: signalLogger.statistics.failedSignals };
                    signalLogger.recalculateStatisticsFromSignals();
                    signalLogger.persistToLocalStorage();
                    const after = { wins: signalLogger.statistics.successfulSignals, losses: signalLogger.statistics.failedSignals };
                    console.log(`✅ [Healing] Statistics recalculated - Before: ${before.wins}W/${before.losses}L, After: ${after.wins}W/${after.losses}L`);
                    setRefreshKey(k => k + 1);
                  }
                }}
                style={{
                  padding: '4px 8px',
                  fontSize: '10px',
                  background: '#3b82f6',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontWeight: 600
                }}
                title="Recalculate statistics from actual signal data to fix any sync issues"
              >
                🔧 Heal Stats
              </button>
              <button
                onClick={() => {
                  if (signalLogger && window.confirm('Clear all signal results?')) {
                    signalLogger.clearAllSignals();
                    setRefreshKey(k => k + 1);
                  }
                }}
                style={{
                  padding: '4px 8px',
                  fontSize: '10px',
                  background: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontWeight: 600
                }}
              >
                🗑️ Clear All
              </button>
            </div>
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'auto auto auto auto auto auto auto auto',
            gap: '8px',
            fontSize: '10px',
            minWidth: '900px'
          }}>
            <div style={{ fontWeight: 700, color: '#94a3b8' }}>Symbol</div>
            <div style={{ fontWeight: 700, color: '#94a3b8' }}>Direction</div>
            <div style={{ fontWeight: 700, color: '#94a3b8' }}>Confidence</div>
            <div style={{ fontWeight: 700, color: '#94a3b8' }}>Entry Price</div>
            <div style={{ fontWeight: 700, color: '#94a3b8' }}>Exit Price</div>
            <div style={{ fontWeight: 700, color: '#94a3b8' }}>P&L</div>
            <div style={{ fontWeight: 700, color: '#94a3b8' }}>Hold Time</div>
            <div style={{ fontWeight: 700, color: '#94a3b8' }}>Status</div>

            {completedSignals.slice().reverse().map((signal, idx) => {
              const result = signal.result || {};
              const isWin = result.outcome === 'win';
              const pnl = isWin ? result.pnl : -(result.loss || 0);
              const holdTimeSeconds = Math.round(result.holdTime / 1000);
              const holdTimeStr = holdTimeSeconds > 60 
                ? `${Math.floor(holdTimeSeconds / 60)}m ${holdTimeSeconds % 60}s`
                : `${holdTimeSeconds}s`;

              return (
                <React.Fragment key={idx}>
                  <div style={{ color: '#e2e8f0' }}>{signal.symbol}</div>
                  <div style={{ color: signal.direction === 'BUY' ? '#22c55e' : '#ef4444' }}>
                    {signal.direction}
                  </div>
                  <div style={{ color: '#94a3b8' }}>
                    {((signal.confidence || 0) * 100).toFixed(0)}%
                  </div>
                  <div style={{ color: '#94a3b8' }}>
                    {(result.entryPrice || signal.entryPrice || 0).toFixed(4)}
                  </div>
                  <div style={{ color: '#94a3b8' }}>
                    {(result.exitPrice || 0).toFixed(4)}
                  </div>
                  <div style={{ color: isWin ? '#22c55e' : '#ef4444', fontWeight: 600 }}>
                    {isWin ? '+' : '-'}{Math.abs(pnl).toFixed(4)}%
                  </div>
                  <div style={{ color: '#94a3b8' }}>
                    {holdTimeStr}
                  </div>
                  <div style={{
                    color: isWin ? '#22c55e' : '#ef4444',
                    fontWeight: 700,
                    padding: '2px 6px',
                    borderRadius: '3px',
                    background: isWin ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                    textAlign: 'center'
                  }}>
                    {isWin ? '✅ WIN' : '❌ LOSS'}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {!stats.successfulSignals && !stats.failedSignals && (
        <div style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center', padding: '20px' }}>
          No trades yet. Signals will appear here once they're executed.
        </div>
      )}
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