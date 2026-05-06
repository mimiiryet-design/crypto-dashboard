/**
 * Multi-Timeframe Confirmation Service
 * Validates signals across selected timeframes (dynamically configured)
 * Only emits signals when required timeframes align
 */

import { TechnicalIndicators } from './TechnicalIndicators';
import { getCacheRefreshInterval, getSelectedTimeframes } from './MultiTimeframeSettingsProvider';
import { optimizedMarketDataService } from './OptimizedMarketDataService';
import axios from 'axios';

const BINANCE_API_BASE = 'https://api.binance.com/api/v3';
const API_TIMEOUT_MS = 10000;
const CANDLE_CACHE_SIZE = 100; // Keep last 100 candles per timeframe
const REQUEST_TIMEOUT_MS = 30000; // Timeout for in-flight requests
const MAX_SYMBOLS_IN_CACHE = 500; // Prevent unbounded cache growth

const VALID_BINANCE_INTERVALS = [1, 3, 5, 15, 30, 60, 120, 240, 360, 480, 720, 1440];
const loggedIntervalWarnings = new Set(); // Debounce interval normalization warnings

const normalizeIntervalForBinance = (intervalMinutes) => {
  if (VALID_BINANCE_INTERVALS.includes(intervalMinutes)) {
    return intervalMinutes;
  }
  const closest = VALID_BINANCE_INTERVALS.reduce((prev, curr) =>
    Math.abs(curr - intervalMinutes) < Math.abs(prev - intervalMinutes) ? curr : prev
  );
  // Only log once per unique invalid interval
  if (!loggedIntervalWarnings.has(intervalMinutes)) {
    console.log(`⚠️ [Binance] Invalid interval ${intervalMinutes}m, using closest valid: ${closest}m`);
    loggedIntervalWarnings.add(intervalMinutes);
  }
  return closest;
};

class MultiTimeframeConfirmation {
  constructor() {
    this.technicalIndicators = new TechnicalIndicators();
    this.candleCache = new Map(); // symbol-timeframe -> { candles, lastFetch }
    this.cleanupIntervalId = null;
    this.updateInProgress = new Set(); // Track in-flight updateCandles calls
    this.requestTimeouts = new Map(); // symbol -> timeoutId (to prevent hanging requests)
    this.lastSelectedTimeframes = getSelectedTimeframes();
  }

  /**
   * Start periodic cache cleanup (call after initialization)
   */
  startCleanupTimer() {
    if (this.cleanupIntervalId) {
      clearInterval(this.cleanupIntervalId);
    }
    this.cleanupIntervalId = setInterval(() => {
      this.cleanupCache();
    }, 30000); // Cleanup every 30 seconds
  }

  /**
   * Stop periodic cache cleanup
   */
  stopCleanupTimer() {
    if (this.cleanupIntervalId) {
      clearInterval(this.cleanupIntervalId);
      this.cleanupIntervalId = null;
    }
  }

  /**
   * Rebuild cache when timeframe settings change
   */
  rebuildCacheIfTimeframesChanged() {
    const currentTimeframes = getSelectedTimeframes();
    const lastTimeframes = this.lastSelectedTimeframes;
    
    // Check if timeframes have changed
    if (currentTimeframes.length !== lastTimeframes.length ||
        !currentTimeframes.every((tf, i) => tf === lastTimeframes[i])) {
      console.log('[MultiTimeframeConfirmation] Timeframe settings changed, rebuilding cache...');
      this.clearCache();
      this.lastSelectedTimeframes = currentTimeframes;
    }
  }

  /**
   * Initialize cache for a symbol
   */
  initializeCache(symbol) {
    if (!this.candleCache.has(symbol)) {
      const selectedTimeframes = getSelectedTimeframes();
      const cacheEntry = {};
      
      selectedTimeframes.forEach(timeframe => {
        cacheEntry[timeframe] = { candles: [], lastFetch: 0 };
      });
      
      this.candleCache.set(symbol, cacheEntry);
    }
  }

  /**
   * Fetch candles from Binance REST API
   */
  async fetchCandles(symbol, interval) {
    try {
      const intervalMinutes = this.timeframeToMinutes(interval);
      const normalizedInterval = normalizeIntervalForBinance(intervalMinutes);
      
      const response = await axios.post('/api/market-data/ohlc', {
        symbol: symbol,
        interval: normalizedInterval,
        exchange: optimizedMarketDataService.preferredExchange || 'binance'
      }, {
        timeout: API_TIMEOUT_MS
      });

      if (!response.data.success) {
        throw new Error(response.data.error || 'API error');
      }

      const data = response.data.data;
      
      return data.map(candle => ({
        time: candle.time || candle.timestamp,
        open: parseFloat(candle.open),
        high: parseFloat(candle.high),
        low: parseFloat(candle.low),
        close: parseFloat(candle.close),
        volume: parseFloat(candle.volume)
      }));
    } catch (error) {
      const backendError = error.response?.data?.error || error.message;
      console.warn(`[MultiTimeframeConfirmation] Failed to fetch ${interval} candles for ${symbol}:`, backendError);
      return null;
    }
  }

  timeframeToMinutes(interval) {
    const map = {
      '1m': 1, '2m': 2, '3m': 3, '5m': 5, '15m': 15, '30m': 30,
      '1h': 60, '2h': 120, '4h': 240, '6h': 360, '8h': 480, '12h': 720, '1d': 1440
    };
    return map[interval] || 1;
  }

  /**
   * Clear all cached data (call when settings change)
   */
  clearCache() {
    this.candleCache.clear();
    console.log('[MultiTimeframeConfirmation] Cache cleared');
  }

  /**
   * Update candle cache for all timeframes (with race condition and timeout protection)
   */
  async updateCandles(symbol) {
    // Prevent concurrent updateCandles calls for same symbol
    if (this.updateInProgress.has(symbol)) {
      return;
    }

    this.updateInProgress.add(symbol);
    
    // Clear any existing timeout for this symbol
    if (this.requestTimeouts.has(symbol)) {
      clearTimeout(this.requestTimeouts.get(symbol));
    }
    
    // Set timeout to auto-cleanup if request hangs
    const timeoutId = setTimeout(() => {
      console.warn(`[MultiTimeframeConfirmation] Request timeout for ${symbol}, cleaning up`);
      this.updateInProgress.delete(symbol);
      this.requestTimeouts.delete(symbol);
    }, REQUEST_TIMEOUT_MS);
    
    this.requestTimeouts.set(symbol, timeoutId);
    
    try {
      this.rebuildCacheIfTimeframesChanged();
      this.initializeCache(symbol);
      const cache = this.candleCache.get(symbol);
      const now = Date.now();
      const cacheExpiry = getCacheRefreshInterval();
      const selectedTimeframes = getSelectedTimeframes();

      // Fetch candles for each timeframe if cache expired (with delay between requests)
      for (let i = 0; i < selectedTimeframes.length; i++) {
        const timeframe = selectedTimeframes[i];
        if (now - cache[timeframe].lastFetch > cacheExpiry) {
          const candles = await this.fetchCandles(symbol, timeframe);
          if (candles && candles.length > 0) {
            cache[timeframe].candles = candles.slice(-CANDLE_CACHE_SIZE);
            cache[timeframe].lastFetch = now;
          }
          // Add 100ms delay between requests to avoid rate limiting
          if (i < selectedTimeframes.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
        }
      }
    } finally {
      clearTimeout(timeoutId);
      this.requestTimeouts.delete(symbol);
      this.updateInProgress.delete(symbol);
    }
  }

  /**
   * Analyze trend direction for a timeframe
   */
  analyzeTrend(candles) {
    if (!candles || candles.length < 20) {
      return { direction: null, strength: 0, hasData: false };
    }

    const closes = candles.map(c => c.close);
    
    // Calculate EMA20 (fast) and EMA50 (slow)
    const ema20 = this.technicalIndicators.ema({ values: closes, period: 20 });
    const ema50 = this.technicalIndicators.ema({ values: closes, period: Math.min(50, closes.length) });
    
    if (ema20.length === 0 || ema50.length === 0) {
      return { direction: null, strength: 0, hasData: false };
    }

    const currentClose = closes[closes.length - 1];
    const currentEMA20 = ema20[ema20.length - 1];
    const currentEMA50 = ema50[ema50.length - 1];

    // Determine trend direction
    let direction = null;
    let strength = 0;

    if (currentEMA20 > currentEMA50 && currentClose > currentEMA20) {
      direction = 'UP';
      strength = Math.min(1.0, (currentClose - currentEMA50) / currentClose);
    } else if (currentEMA20 < currentEMA50 && currentClose < currentEMA20) {
      direction = 'DOWN';
      strength = Math.min(1.0, (currentEMA50 - currentClose) / currentClose);
    } else if (currentEMA20 > currentEMA50) {
      direction = 'UP';
      strength = Math.min(0.5, (currentEMA20 - currentEMA50) / currentEMA50);
    } else if (currentEMA20 < currentEMA50) {
      direction = 'DOWN';
      strength = Math.min(0.5, (currentEMA50 - currentEMA20) / currentEMA50);
    } else {
      direction = 'NEUTRAL';
      strength = 0;
    }

    return { direction, strength, hasData: true };
  }

  /**
   * Normalize signal direction for comparison
   * Converts BUY/SELL to UP/DOWN, and HOLD to NEUTRAL
   */
  normalizeDirection(direction) {
    if (!direction) return 'NEUTRAL';
    const normalized = direction.toUpperCase();
    if (normalized === 'BUY') return 'UP';
    if (normalized === 'SELL') return 'DOWN';
    if (normalized === 'HOLD') return 'NEUTRAL';
    return normalized;
  }

  /**
   * Get mandatory timeframes that must confirm the signal
   * - 1 timeframe: No confirmation needed (just trade)
   * - 2 timeframes: Both must agree
   * - 3+ timeframes: First + Second (fast confirmation pair to avoid lag)
   * This avoids the lag issue where slower timeframes take too long to confirm
   */
  getMandatoryTimeframes(selectedTimeframes) {
    if (selectedTimeframes.length === 1) {
      return [];
    }
    if (selectedTimeframes.length === 2) {
      return selectedTimeframes;
    }
    return [selectedTimeframes[0], selectedTimeframes[1]];
  }

  /**
   * Check if mandatory timeframes confirm the signal direction
   * All mandatory timeframes must agree with the signal direction
   */
  checkMandatoryConfirmation(mandatoryTimeframes, analyses, normalizedDirection) {
    if (mandatoryTimeframes.length === 0) {
      return { confirmed: true, reason: 'No confirmation required' };
    }

    let allAgree = true;
    let missingData = false;
    const mandatoryStatuses = [];

    for (const timeframe of mandatoryTimeframes) {
      const analysis = analyses[timeframe];
      mandatoryStatuses.push({
        timeframe,
        direction: analysis.direction,
        hasData: analysis.hasData
      });

      if (!analysis.hasData) {
        missingData = true;
        allAgree = false;
      } else if (analysis.direction !== normalizedDirection) {
        allAgree = false;
      }
    }

    if (missingData) {
      return {
        confirmed: false,
        reason: `Missing data on mandatory timeframe(s): ${mandatoryStatuses.filter(s => !s.hasData).map(s => s.timeframe).join(', ')}`
      };
    }

    if (!allAgree) {
      const disagreed = mandatoryStatuses.filter(s => s.direction !== normalizedDirection);
      return {
        confirmed: false,
        reason: `Mandatory timeframe(s) disagree: ${disagreed.map(s => `${s.timeframe}=${s.direction}`).join(', ')} (expected: ${normalizedDirection})`
      };
    }

    return { confirmed: true, reason: 'All mandatory timeframes confirmed' };
  }

  /**
   * Confirm signal across multiple timeframes
   * Mandatory timeframes must all agree, optional timeframes are ignored
   * Returns alignedCount and score for backward compatibility with weighted scoring system
   */
  async confirmSignal(symbol, signalDirection) {
    // Detect and rebuild cache if timeframes changed
    this.rebuildCacheIfTimeframesChanged();
    
    await this.updateCandles(symbol);
    const cache = this.candleCache.get(symbol);
    const selectedTimeframes = getSelectedTimeframes();

    if (!cache) {
      return { confirmed: false, score: 0, alignedCount: 0, breakdown: {}, reason: 'No cache' };
    }

    const normalizedDirection = this.normalizeDirection(signalDirection);
    const breakdown = {};
    const analyses = {};

    // Analyze all selected timeframes
    for (const timeframe of selectedTimeframes) {
      const analysis = this.analyzeTrend(cache[timeframe].candles);
      analyses[timeframe] = analysis;
      breakdown[timeframe] = {
        direction: analysis.direction,
        strength: analysis.strength,
        hasData: analysis.hasData
      };
    }

    // Get mandatory timeframes and check confirmation
    const mandatoryTimeframes = this.getMandatoryTimeframes(selectedTimeframes);
    const mandatoryCheck = this.checkMandatoryConfirmation(
      mandatoryTimeframes, analyses, normalizedDirection
    );

    // Count how many mandatory timeframes align with signal direction
    const mandatoryAlignedCount = mandatoryTimeframes
      .filter(tf => analyses[tf].hasData && analyses[tf].direction === normalizedDirection)
      .length;
    
    // Calculate alignment score based on mandatory timeframes only (0-1)
    const score = mandatoryTimeframes.length > 0 
      ? mandatoryAlignedCount / mandatoryTimeframes.length 
      : 1.0; // No confirmation needed = perfect score

    // Count all aligned timeframes for logging/debugging
    const alignedCount = Object.values(analyses)
      .filter(a => a.hasData && a.direction === normalizedDirection)
      .length;

    return {
      confirmed: mandatoryCheck.confirmed,
      score,
      alignedCount,
      breakdown,
      mandatoryTimeframes,
      reason: mandatoryCheck.reason
    };
  }

  /**
   * Quick check without fetching (uses cached data)
   * Returns cached=false if cache isn't ready yet (allows signal through)
   * Returns cached=true with confirmation result if cache is ready
   * Returns alignedCount and score for backward compatibility
   */
  quickCheckConfirmation(symbol, signalDirection) {
    // Detect and rebuild cache if timeframes changed
    this.rebuildCacheIfTimeframesChanged();
    
    const cache = this.candleCache.get(symbol);
    const selectedTimeframes = getSelectedTimeframes();
    const normalizedDirection = this.normalizeDirection(signalDirection);
    
    // Cache not initialized - trigger async init and allow signal through
    if (!cache) {
      this.initializeCache(symbol);
      this.updateCandles(symbol).catch(err => {
        console.warn(`[MultiTimeframe] Background init failed for ${symbol}:`, err.message);
      });
      return { 
        confirmed: null, 
        score: 0, 
        cached: false, 
        alignedCount: 0,
        reason: 'Cache warming up - signal allowed through'
      };
    }

    // Check if any timeframe has data yet
    const hasAnyData = selectedTimeframes.some(tf => cache[tf] && cache[tf].candles.length > 0);
    
    // Cache exists but no data yet - allow signal through and continue populating
    if (!hasAnyData) {
      this.updateCandles(symbol).catch(err => {
        console.warn(`[MultiTimeframe] Background update failed for ${symbol}:`, err.message);
      });
      return { 
        confirmed: null, 
        score: 0, 
        cached: false, 
        alignedCount: 0,
        reason: 'Cache initializing - signal allowed through'
      };
    }

    // Cache has data - perform confirmation check
    const analyses = {};
    
    for (const timeframe of selectedTimeframes) {
      if (!cache[timeframe]) {
        analyses[timeframe] = { direction: null, strength: 0, hasData: false };
      } else {
        analyses[timeframe] = this.analyzeTrend(cache[timeframe].candles);
      }
    }

    // Get mandatory timeframes and check confirmation
    const mandatoryTimeframes = this.getMandatoryTimeframes(selectedTimeframes);
    const mandatoryCheck = this.checkMandatoryConfirmation(
      mandatoryTimeframes, analyses, normalizedDirection
    );

    // Count how many mandatory timeframes align with signal direction
    const mandatoryAlignedCount = mandatoryTimeframes
      .filter(tf => analyses[tf].hasData && analyses[tf].direction === normalizedDirection)
      .length;
    
    // Calculate alignment score based on mandatory timeframes only (0-1)
    const score = mandatoryTimeframes.length > 0 
      ? mandatoryAlignedCount / mandatoryTimeframes.length 
      : 1.0; // No confirmation needed = perfect score

    // Count all aligned timeframes for logging/debugging
    const alignedCount = Object.values(analyses)
      .filter(a => a.hasData && a.direction === normalizedDirection)
      .length;

    return {
      confirmed: mandatoryCheck.confirmed,
      score,
      cached: true,
      alignedCount,
      mandatoryTimeframes,
      reason: mandatoryCheck.reason
    };
  }

  /**
   * Warm up cache by pre-fetching candles
   */
  async warmupCache(symbols) {
    for (let i = 0; i < symbols.length; i++) {
      try {
        await this.updateCandles(symbols[i]);
        console.log(`[MultiTimeframeConfirmation] Warmed up cache for ${symbols[i]}`);
        // Add delay between symbols to avoid rate limiting
        if (i < symbols.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
      } catch (error) {
        console.warn(`[MultiTimeframeConfirmation] Failed to warmup ${symbols[i]}:`, error.message);
      }
    }
  }

  /**
   * Prune old symbol entries when cache grows too large
   * Removes least-recently-used symbols to prevent unbounded memory growth
   */
  pruneSymbolCache() {
    if (this.candleCache.size <= MAX_SYMBOLS_IN_CACHE) {
      return;
    }

    // Find least-recently-used symbols
    const entries = Array.from(this.candleCache.entries()).map(([symbol, timeframes]) => {
      const lastFetch = Math.max(...Object.values(timeframes).map(tf => tf.lastFetch));
      return { symbol, lastFetch };
    });

    // Sort by least recently used
    entries.sort((a, b) => a.lastFetch - b.lastFetch);

    // Remove oldest 20% of symbols
    const toRemoveCount = Math.floor(MAX_SYMBOLS_IN_CACHE * 0.2);
    let removedCount = 0;

    for (let i = 0; i < toRemoveCount; i++) {
      this.candleCache.delete(entries[i].symbol);
      removedCount++;
    }

    if (removedCount > 0) {
      console.log(`[MultiTimeframeConfirmation] Pruned ${removedCount} old symbol(s) from cache (${this.candleCache.size} remaining)`);
    }
  }

  /**
   * Cleanup old cache entries based on cache refresh interval
   * Aggressive cleanup: if data hasn't been refreshed in 5x the refresh interval, clear it
   */
  cleanupCache() {
    const cacheExpiry = getCacheRefreshInterval();
    const aggressiveExpiry = Math.max(60000, cacheExpiry * 5); // At least 60 seconds, or 5x refresh interval
    const now = Date.now();
    let cleanedCount = 0;

    for (const [_symbol, timeframes] of this.candleCache) {
      for (const timeframe of Object.keys(timeframes)) {
        if (now - timeframes[timeframe].lastFetch > aggressiveExpiry) {
          timeframes[timeframe].candles = [];
          cleanedCount++;
        }
      }
    }

    if (cleanedCount > 0 && import.meta.env.VITE_DEBUG_CACHE) {
      console.log(`[MultiTimeframeConfirmation] Cleaned up ${cleanedCount} stale timeframe(s)`);
    }

    // Also prune unused symbols to prevent unbounded cache growth
    this.pruneSymbolCache();
  }
}

export { MultiTimeframeConfirmation };

export const multiTimeframeConfirmation = new MultiTimeframeConfirmation();

// Start periodic cache cleanup
multiTimeframeConfirmation.startCleanupTimer();
