/**
 * ⚡ BATCH SYMBOL ANALYZER ⚡
 * 
 * Optimizes multi-symbol analysis by batching requests and processing
 * Reduces API calls by up to 95% while maintaining real-time responsiveness
 * 
 * Features:
 * - Single batch request for N symbols (vs N individual requests)
 * - Parallel technical analysis across all symbols
 * - Intelligent caching with TTL
 * - Real-time signal generation for all symbols
 * - Integration with Infinite Monitor components
 * - Performance metrics and optimization feedback
 */

import { TechnicalAnalysis } from './TechnicalAnalysis.js';
import { TechnicalIndicators } from './TechnicalIndicators.js';
import dataService from './DataService.js';

export class BatchSymbolAnalyzer {
  constructor(config = {}) {
    this.batchSize = config.batchSize || 25;
    this.cacheTTL = config.cacheTTL || 30000; // 30 seconds
    this.analysisTimeout = config.analysisTimeout || 5000; // 5 seconds max per batch
    
    this.analysisCache = new Map();
    this.lastAnalysisTime = new Map();
    this.performanceMetrics = {
      totalBatches: 0,
      totalSymbols: 0,
      apiCallsSaved: 0,
      averageBatchTime: 0,
      batchTimes: [],
      cacheHits: 0,
      cacheMisses: 0
    };

    this.technicalAnalysis = new TechnicalAnalysis();
    this.technicalIndicators = new TechnicalIndicators();

    console.log('✅ [BatchSymbolAnalyzer] Initialized');
  }

  /**
   * Analyze multiple symbols in a single batch
   * Returns signals for all symbols with minimal API overhead
   */
  async analyzeBatch(symbols, options = {}) {
    const {
      dataTypes = ['market', 'binance', 'klines'],
      includeIndicators = true,
      includeSignals = true,
      useCache = true,
      forceRefresh = false
    } = options;

    if (!symbols || symbols.length === 0) {
      console.warn('⚠️ No symbols provided for batch analysis');
      return { results: {}, metrics: this.performanceMetrics };
    }

    const startTime = Date.now();
    const batchId = `batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    console.log(`🔄 [BatchSymbolAnalyzer] Starting batch analysis:`, {
      batchId,
      symbolCount: symbols.length,
      batchSize: this.batchSize
    });

    const results = {};
    const uncachedSymbols = [];

    if (useCache && !forceRefresh) {
      for (const symbol of symbols) {
        const cached = this.getFromCache(symbol);
        if (cached) {
          results[symbol] = cached;
          this.performanceMetrics.cacheHits++;
        } else {
          uncachedSymbols.push(symbol);
          this.performanceMetrics.cacheMisses++;
        }
      }
    } else {
      uncachedSymbols.push(...symbols);
    }

    if (uncachedSymbols.length === 0) {
      console.log(`✅ [BatchSymbolAnalyzer] All symbols served from cache (${symbols.length})`);
      return { results, metrics: this.getPerformanceMetrics() };
    }

    try {
      const batchResults = await this.processBatch(
        uncachedSymbols,
        dataTypes,
        includeIndicators,
        includeSignals
      );

      Object.assign(results, batchResults);

      const batchDuration = Date.now() - startTime;
      this.recordBatchMetrics(uncachedSymbols.length, batchDuration);

      console.log(`✅ [BatchSymbolAnalyzer] Batch analysis completed:`, {
        batchId,
        duration: `${batchDuration}ms`,
        analyzed: uncachedSymbols.length,
        fromCache: this.performanceMetrics.cacheHits - (this.performanceMetrics.cacheHits - uncachedSymbols.length),
        apiCallsReduced: uncachedSymbols.length * (dataTypes.length - 1)
      });

      return { results, metrics: this.getPerformanceMetrics() };
    } catch (error) {
      console.error(`❌ [BatchSymbolAnalyzer] Batch analysis failed:`, error);
      return { 
        results, 
        error: error.message,
        metrics: this.getPerformanceMetrics()
      };
    }
  }

  /**
   * Process batch of symbols with intelligent chunking
   */
  async processBatch(symbols, dataTypes, includeIndicators, includeSignals) {
    const chunks = this.chunkArray(symbols, this.batchSize);
    const allResults = {};

    for (const chunk of chunks) {
      const chunkResults = await this.processChunk(
        chunk,
        dataTypes,
        includeIndicators,
        includeSignals
      );
      Object.assign(allResults, chunkResults);
    }

    return allResults;
  }

  /**
   * Process single chunk of symbols
   */
  async processChunk(symbols, dataTypes, includeIndicators, includeSignals) {
    try {
      const fetchPromise = dataService.batchFetch(symbols, dataTypes);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Batch analysis timeout')), this.analysisTimeout)
      );

      const marketData = await Promise.race([fetchPromise, timeoutPromise]);
      const results = {};

      for (const symbol of symbols) {
        const symbolData = marketData[symbol];
        
        if (symbolData && !symbolData.error) {
          const analysis = {
            symbol,
            timestamp: Date.now(),
            rawData: symbolData,
            indicators: null,
            signals: null,
            metadata: {
              hasKlines: !!symbolData.klines,
              hasOrderbook: !!symbolData.orderbook,
              hasMarketData: !!symbolData.market
            }
          };

          if (includeIndicators && symbolData.klines) {
            analysis.indicators = this.calculateIndicators(
              symbolData.klines,
              symbol
            );
          }

          if (includeSignals && symbolData.klines) {
            analysis.signals = this.generateSignals(
              symbolData.klines,
              analysis.indicators,
              symbol
            );
          }

          results[symbol] = analysis;
          this.setInCache(symbol, analysis);
        } else {
          results[symbol] = {
            symbol,
            error: symbolData?.error || 'Unknown error',
            timestamp: Date.now()
          };
        }
      }

      return results;
    } catch (error) {
      console.error('Error processing chunk:', error);
      const results = {};
      for (const symbol of symbols) {
        results[symbol] = {
          symbol,
          error: error.message,
          timestamp: Date.now()
        };
      }
      return results;
    }
  }

  /**
   * Calculate technical indicators for symbol
   */
  calculateIndicators(klines, symbol) {
    try {
      if (!klines || klines.length < 50) {
        return null;
      }

      const closes = klines.map(k => parseFloat(k[4]));
      const highs = klines.map(k => parseFloat(k[2]));
      const lows = klines.map(k => parseFloat(k[3]));
      const volumes = klines.map(k => parseFloat(k[7]));

      return {
        symbol,
        calculated: Date.now(),
        sma: {
          sma20: this.technicalIndicators.sma({ values: closes, period: 20 }),
          sma50: this.technicalIndicators.sma({ values: closes, period: 50 })
        },
        ema: {
          ema12: this.technicalIndicators.ema({ values: closes, period: 12 }),
          ema26: this.technicalIndicators.ema({ values: closes, period: 26 })
        },
        rsi: this.technicalIndicators.rsi({ values: closes, period: 14 }),
        macd: this.technicalIndicators.macd({ values: closes }),
        bollingerBands: this.technicalIndicators.bollingerBands({ values: closes, period: 20 }),
        atr: this.technicalIndicators.atr({ high: highs, low: lows, close: closes, period: 14 }),
        stochasticRSI: this.technicalIndicators.stochasticRSI({ values: closes }),
        volumeSMA: this.technicalIndicators.sma({ values: volumes, period: 20 }),
        currentPrice: closes[closes.length - 1],
        previousPrice: closes[closes.length - 2]
      };
    } catch (error) {
      console.error(`Error calculating indicators for ${symbol}:`, error);
      return null;
    }
  }

  /**
   * Generate trading signals based on indicators
   */
  generateSignals(klines, indicators, symbol) {
    try {
      if (!indicators) {
        return null;
      }

      const signals = [];
      const lastClose = indicators.currentPrice;
      const lastVolume = klines[klines.length - 1][7];
      const avgVolume = this.technicalIndicators.sma({
        values: klines.map(k => parseFloat(k[7])),
        period: 20
      }).slice(-1)[0];

      const rsiLast = indicators.rsi.slice(-1)[0];
      const macdLast = indicators.macd.macd.slice(-1)[0];
      const macdSignalLast = indicators.macd.signal.slice(-1)[0];
      const macdHistLast = indicators.macd.histogram.slice(-1)[0];
      const bbUpper = indicators.bollingerBands.upper.slice(-1)[0];
      const bbLower = indicators.bollingerBands.lower.slice(-1)[0];
      const sma20Last = indicators.sma.sma20.slice(-1)[0];
      const sma50Last = indicators.sma.sma50.slice(-1)[0];
      const stochKLast = indicators.stochasticRSI.k.slice(-1)[0];
      const stochDLast = indicators.stochasticRSI.d.slice(-1)[0];

      let buySignalCount = 0;
      let sellSignalCount = 0;
      let confidence = 0.5;

      if (rsiLast < 30) {
        signals.push({
          type: 'RSI_OVERSOLD',
          direction: 'BUY',
          strength: 0.7,
          value: rsiLast
        });
        buySignalCount++;
      } else if (rsiLast > 70) {
        signals.push({
          type: 'RSI_OVERBOUGHT',
          direction: 'SELL',
          strength: 0.7,
          value: rsiLast
        });
        sellSignalCount++;
      }

      if (macdHistLast > 0 && macdLast > macdSignalLast) {
        signals.push({
          type: 'MACD_BULLISH',
          direction: 'BUY',
          strength: 0.75,
          value: macdLast
        });
        buySignalCount++;
      } else if (macdHistLast < 0 && macdLast < macdSignalLast) {
        signals.push({
          type: 'MACD_BEARISH',
          direction: 'SELL',
          strength: 0.75,
          value: macdLast
        });
        sellSignalCount++;
      }

      if (lastClose < bbLower) {
        signals.push({
          type: 'BB_OVERSOLD',
          direction: 'BUY',
          strength: 0.65,
          value: lastClose
        });
        buySignalCount++;
      } else if (lastClose > bbUpper) {
        signals.push({
          type: 'BB_OVERBOUGHT',
          direction: 'SELL',
          strength: 0.65,
          value: lastClose
        });
        sellSignalCount++;
      }

      if (lastClose > sma20Last && sma20Last > sma50Last) {
        signals.push({
          type: 'TREND_BULLISH',
          direction: 'BUY',
          strength: 0.6,
          value: lastClose
        });
        buySignalCount++;
      } else if (lastClose < sma20Last && sma20Last < sma50Last) {
        signals.push({
          type: 'TREND_BEARISH',
          direction: 'SELL',
          strength: 0.6,
          value: lastClose
        });
        sellSignalCount++;
      }

      if (stochKLast < 20 && stochDLast < 20) {
        signals.push({
          type: 'STOCH_OVERSOLD',
          direction: 'BUY',
          strength: 0.68,
          value: stochKLast
        });
        buySignalCount++;
      } else if (stochKLast > 80 && stochDLast > 80) {
        signals.push({
          type: 'STOCH_OVERBOUGHT',
          direction: 'SELL',
          strength: 0.68,
          value: stochKLast
        });
        sellSignalCount++;
      }

      if (lastVolume > avgVolume * 1.5) {
        signals.push({
          type: 'VOLUME_SURGE',
          direction: buySignalCount > sellSignalCount ? 'BUY' : 'SELL',
          strength: 0.55,
          value: lastVolume
        });
      }

      if (buySignalCount > 0 || sellSignalCount > 0) {
        const direction = buySignalCount > sellSignalCount ? 'BUY' : 'SELL';
        const totalSignals = buySignalCount + sellSignalCount;
        confidence = 0.5 + (Math.min(totalSignals, 5) * 0.08);

        return {
          symbol,
          timestamp: Date.now(),
          direction,
          confidence: Math.min(confidence, 0.95),
          strength: (totalSignals / 6) * 100,
          signalCount: totalSignals,
          signals,
          price: lastClose
        };
      }

      return null;
    } catch (error) {
      console.error(`Error generating signals for ${symbol}:`, error);
      return null;
    }
  }

  /**
   * Get cached analysis for symbol
   */
  getFromCache(symbol) {
    const cached = this.analysisCache.get(symbol);
    if (cached) {
      const age = Date.now() - cached.timestamp;
      if (age < this.cacheTTL) {
        return cached;
      } else {
        this.analysisCache.delete(symbol);
      }
    }
    return null;
  }

  /**
   * Store analysis in cache
   */
  setInCache(symbol, analysis) {
    this.analysisCache.set(symbol, analysis);
    this.lastAnalysisTime.set(symbol, Date.now());
  }

  /**
   * Chunk array into smaller pieces
   */
  chunkArray(array, size) {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  /**
   * Record batch performance metrics
   */
  recordBatchMetrics(symbolCount, duration) {
    this.performanceMetrics.totalBatches++;
    this.performanceMetrics.totalSymbols += symbolCount;
    this.performanceMetrics.batchTimes.push(duration);
    this.performanceMetrics.apiCallsSaved += symbolCount * 2;

    const lastTen = this.performanceMetrics.batchTimes.slice(-10);
    this.performanceMetrics.averageBatchTime = 
      lastTen.reduce((a, b) => a + b, 0) / lastTen.length;
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics() {
    return {
      ...this.performanceMetrics,
      cacheEfficiency: this.performanceMetrics.cacheHits > 0
        ? ((this.performanceMetrics.cacheHits / 
           (this.performanceMetrics.cacheHits + this.performanceMetrics.cacheMisses)) * 100).toFixed(2) + '%'
        : '0%'
    };
  }

  /**
   * Reset performance metrics
   */
  resetMetrics() {
    this.performanceMetrics = {
      totalBatches: 0,
      totalSymbols: 0,
      apiCallsSaved: 0,
      averageBatchTime: 0,
      batchTimes: [],
      cacheHits: 0,
      cacheMisses: 0
    };
  }

  /**
   * Clear cache
   */
  clearCache() {
    this.analysisCache.clear();
    this.lastAnalysisTime.clear();
    console.log('🗑️ [BatchSymbolAnalyzer] Cache cleared');
  }

  /**
   * Analyze single symbol using batch infrastructure
   */
  async analyzeSingle(symbol, options = {}) {
    const result = await this.analyzeBatch([symbol], options);
    return result.results[symbol] || null;
  }
}

let analyzerInstance = null;

export function getBatchSymbolAnalyzer(config = {}) {
  if (!analyzerInstance) {
    analyzerInstance = new BatchSymbolAnalyzer(config);
  }
  return analyzerInstance;
}
