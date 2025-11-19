/**
 * 🚀 SIGNAL ROUTER - Integration Layer
 * 
 * Connects UltraFastScalpSignals + AIAdaptiveSignalEngine + PuppeteerBotController
 * Handles:
 * - Real-time signal generation from market data
 * - AI optimization of signals based on learning
 * - Routing signals to both BUY and SELL directions
 * - Trade recording for AI learning
 * - Storage persistence
 */

import UltraFastScalpSignals from './UltraFastScalpSignals.js';
import AIAdaptiveSignalEngine from './AIAdaptiveSignalEngine.js';
import ScalpMLBackendStorage from './ScalpMLBackendStorage.js';

export class SignalRouter {
  constructor(options = {}) {
    this.signalGenerator = new UltraFastScalpSignals(options.signalConfig || {});
    this.aiEngine = new AIAdaptiveSignalEngine(options.aiConfig || {});
    this.mlStorage = new ScalpMLBackendStorage(options.storageConfig || {});
    
    this.debug = options.debug !== false;
    this.lastSignals = [];
    this.isReady = false;
    
    console.log('[🚀 SignalRouter] ✅ Initialized');
  }

  /**
   * 🔄 Generate and optimize signals from price data
   * Returns both BUY and SELL signals with AI confidence adjustments
   */
  async generateOptimizedSignals(priceData, symbol = 'BTCUSDT') {
    try {
      if (!priceData || priceData.length < 50) {
        console.warn('[SignalRouter] Insufficient price data');
        return { buySignals: [], sellSignals: [], allSignals: [], summary: {} };
      }

      // 1️⃣ Generate raw signals
      const rawSignals = this.signalGenerator.generateAllSignals(priceData, symbol);

      if (this.debug) {
        console.log(`[SignalRouter] 📊 Generated ${rawSignals.length} raw signals`);
      }

      const optimizedBuySignals = [];
      const optimizedSellSignals = [];
      let totalConfidence = 0;

      for (const signal of rawSignals) {
        const adjustedConfidence = this.aiEngine.getSignalConfidenceAdjustment(
          signal.type,
          signal.direction
        );

        const optimized = {
          ...signal,
          baseConfidence: signal.confidence,
          aiAdjustment: adjustedConfidence,
          finalConfidence: Math.min(1, signal.confidence * (1 + adjustedConfidence))
        };

        if (signal.direction === 'buy') {
          optimizedBuySignals.push(optimized);
        } else {
          optimizedSellSignals.push(optimized);
        }
        totalConfidence += optimized.finalConfidence;
      }

      optimizedBuySignals.sort((a, b) => b.finalConfidence - a.finalConfidence);
      optimizedSellSignals.sort((a, b) => b.finalConfidence - a.finalConfidence);
      const optimizedSignals = [...optimizedBuySignals, ...optimizedSellSignals];

      const summary = {
        totalSignals: optimizedSignals.length,
        buyCount: optimizedBuySignals.length,
        sellCount: optimizedSellSignals.length,
        bestBuySignal: optimizedBuySignals[0] || null,
        bestSellSignal: optimizedSellSignals[0] || null,
        averageConfidence: optimizedSignals.length > 0
          ? (totalConfidence / optimizedSignals.length)
          : 0,
        marketRegime: this.signalGenerator.marketRegime.trend,
        volatility: this.signalGenerator.marketRegime.volatility
      };

      this.lastSignals = optimizedSignals;

      if (this.debug) {
        console.log(`[SignalRouter] ✅ Generated ${summary.buyCount} BUY, ${summary.sellCount} SELL signals`);
        if (optimizedBuySignals.length > 0) {
          console.log(`   🔵 Best BUY: ${optimizedBuySignals[0].type} (${(optimizedBuySignals[0].finalConfidence * 100).toFixed(1)}%)`);
        }
        if (optimizedSellSignals.length > 0) {
          console.log(`   🔴 Best SELL: ${optimizedSellSignals[0].type} (${(optimizedSellSignals[0].finalConfidence * 100).toFixed(1)}%)`);
        }
      }

      return {
        buySignals: optimizedBuySignals,
        sellSignals: optimizedSellSignals,
        allSignals: optimizedSignals,
        summary
      };

    } catch (error) {
      console.error('[SignalRouter] Error generating signals:', error.message);
      return { buySignals: [], sellSignals: [], allSignals: [], summary: {}, error: error.message };
    }
  }

  /**
   * 🎯 Get best signal for a specific direction
   * Returns highest confidence signal matching the direction
   */
  getBestSignal(direction = 'buy', priceData = null, symbol = 'BTCUSDT') {
    try {
      let signals = this.lastSignals;

      // If price data provided, generate fresh signals
      if (priceData) {
        const generated = this.generateOptimizedSignals(priceData, symbol);
        signals = generated.allSignals;
      }

      const filtered = signals.filter(s => s.direction === direction);

      if (filtered.length === 0) {
        return null;
      }

      // Return highest confidence signal
      return filtered.reduce((best, current) => 
        current.finalConfidence > best.finalConfidence ? current : best
      );

    } catch (error) {
      console.error('[SignalRouter] Error getting best signal:', error.message);
      return null;
    }
  }

  /**
   * 📝 Record trade result and update AI learning
   * Call this after every executed trade
   */
  async recordTradeResult(signal, result, marketContext = {}) {
    try {
      if (!signal) {
        console.warn('[SignalRouter] No signal provided to record');
        return false;
      }

      // Convert result format if needed
      const tradeRecord = {
        wasWin: result.wasWin || result.profit > 0 || false,
        pnl: result.pnl || result.profit || 0,
        pnlPercent: result.pnlPercent || (result.profit / 100) || 0,
        entryPrice: result.entryPrice || 0,
        exitPrice: result.exitPrice || 0,
        holdTimeMs: result.holdTimeMs || result.holdTime || 0
      };

      // Record in AI engine
      this.aiEngine.recordTrade(signal, tradeRecord, marketContext);

      // Get updated learning data
      const learningData = this.aiEngine.getLearningData();

      // Save to persistent storage
      await this.mlStorage.saveLearningData(learningData);

      if (this.debug) {
        console.log(`[SignalRouter] 💾 Recorded trade: ${signal.type} ${signal.direction.toUpperCase()} | ${tradeRecord.wasWin ? '✅ WIN' : '❌ LOSS'}`);
      }

      return true;

    } catch (error) {
      console.error('[SignalRouter] Error recording trade:', error.message);
      return false;
    }
  }

  /**
   * 📊 Get AI learning progress
   */
  getLearningProgress() {
    return this.aiEngine.modelState;
  }

  /**
   * 🔄 Load persisted learning data
   */
  async loadLearningData() {
    try {
      const data = await this.mlStorage.loadLearningData();
      if (data) {
        this.aiEngine.restoreFromBackup(data);
        console.log('[SignalRouter] ✅ Loaded persisted learning data');
        return true;
      }
    } catch (error) {
      console.warn('[SignalRouter] Warning loading learning data:', error.message);
    }
    return false;
  }

  /**
   * 🧠 Get AI signal performance metrics
   */
  getSignalPerformance() {
    return this.aiEngine.signalPerformance;
  }

  /**
   * 📋 Get trade history
   */
  getTradeHistory(limit = 50) {
    const history = this.aiEngine.tradeHistory;
    return limit ? history.slice(-limit) : history;
  }

  /**
   * 🔍 Get market regime analysis
   */
  getMarketRegime() {
    return {
      signalGeneratorRegime: this.signalGenerator.marketRegime,
      aiMarketPerformance: this.aiEngine.marketRegimePerformance
    };
  }

  /**
   * 💡 Get signal recommendations (STRONG_BUY, BUY, NEUTRAL, SELL, STRONG_SELL)
   */
  getTradeRecommendation(priceData, symbol = 'BTCUSDT') {
    try {
      const signals = this.generateOptimizedSignals(priceData, symbol);
      
      if (signals.summary.totalSignals === 0) {
        return {
          recommendation: 'NEUTRAL',
          confidence: 0,
          reason: 'No signals generated'
        };
      }

      const buyCount = signals.summary.buyCount;
      const sellCount = signals.summary.sellCount;
      const bestBuyConf = signals.summary.bestBuySignal?.finalConfidence || 0;
      const bestSellConf = signals.summary.bestSellSignal?.finalConfidence || 0;

      // Determine recommendation based on signal balance
      if (buyCount > sellCount && bestBuyConf > 0.7) {
        return {
          recommendation: buyCount >= 3 ? 'STRONG_BUY' : 'BUY',
          confidence: bestBuyConf,
          direction: 'buy',
          reason: `${buyCount} buy signals, best confidence: ${(bestBuyConf * 100).toFixed(1)}%`
        };
      } else if (sellCount > buyCount && bestSellConf > 0.7) {
        return {
          recommendation: sellCount >= 3 ? 'STRONG_SELL' : 'SELL',
          confidence: bestSellConf,
          direction: 'sell',
          reason: `${sellCount} sell signals, best confidence: ${(bestSellConf * 100).toFixed(1)}%`
        };
      } else {
        return {
          recommendation: 'NEUTRAL',
          confidence: Math.max(bestBuyConf, bestSellConf),
          reason: 'Mixed signals or low confidence'
        };
      }

    } catch (error) {
      console.error('[SignalRouter] Error getting recommendation:', error.message);
      return {
        recommendation: 'NEUTRAL',
        confidence: 0,
        error: error.message
      };
    }
  }

  /**
   * 🔧 Reset AI learning (caution: clears all learning data)
   */
  resetLearning() {
    this.aiEngine = new AIAdaptiveSignalEngine();
    console.log('[SignalRouter] ⚠️  AI learning data reset');
  }

  /**
   * 📈 Get statistics
   */
  getStatistics() {
    const history = this.aiEngine.tradeHistory;
    const wins = history.filter(t => t.wasWin).length;
    const losses = history.length - wins;
    
    return {
      totalTrades: history.length,
      wins,
      losses,
      winRate: history.length > 0 ? (wins / history.length * 100).toFixed(2) : 0,
      totalPnL: history.reduce((sum, t) => sum + t.pnl, 0),
      averagePnLPercent: history.length > 0 
        ? (history.reduce((sum, t) => sum + t.pnlPercent, 0) / history.length).toFixed(3)
        : 0,
      averageHoldTime: history.length > 0
        ? Math.round(history.reduce((sum, t) => sum + t.holdTimeMs, 0) / history.length / 1000)
        : 0,
      signalTypePerformance: this.aiEngine.signalPerformance
    };
  }
}

export default SignalRouter;