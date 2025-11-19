/**
 * Currency Learning Integration
 * 
 * Bridges CurrencyLearner with PuppeteerBotController and trade execution
 * Automatically records trade results and provides recommendations
 */

import CurrencyLearner from './CurrencyLearner.js';

export class CurrencyLearningIntegration {
  constructor() {
    this.learner = new CurrencyLearner();
    this.initialized = false;
    this.tradeQueue = [];
    this.processingTrades = false;
  }

  /**
   * Initialize the learning system
   */
  async initialize() {
    try {
      await this.learner.initialize();
      this.initialized = true;
      console.log('[CurrencyLearningIntegration] ✅ Initialized');
      return true;
    } catch (err) {
      console.error('[CurrencyLearningIntegration] ❌ Initialization failed:', err);
      this.initialized = false;
      return false;
    }
  }

  /**
   * Get recommended currency for next trade
   */
  async getRecommendedCurrency(availableCurrencies = null) {
    if (!this.initialized) {
      console.warn('[CurrencyLearningIntegration] Not initialized');
      return availableCurrencies?.[0] || 'EUR/USD';
    }

    try {
      return await this.learner.getRecommendedCurrency(availableCurrencies);
    } catch (err) {
      console.error('[CurrencyLearningIntegration] Recommendation error:', err);
      return availableCurrencies?.[0] || 'EUR/USD';
    }
  }

  /**
   * Record a completed trade result
   * Called after trade execution with final profit/loss
   */
  async recordTradeResult(tradeData) {
    if (!this.initialized) {
      console.warn('[CurrencyLearningIntegration] Not initialized, queuing trade');
      this.tradeQueue.push(tradeData);
      return;
    }

    try {
      const {
        currency = 'UNKNOWN',
        direction = 'CALL',
        profitLoss = 0,
        timeframe = '1m',
        confidence = 0.5,
        symbol = null,
        entryPrice = null,
        exitPrice = null,
        tradeId = null
      } = tradeData;

      await this.learner.recordTrade(
        currency,
        direction,
        profitLoss,
        timeframe,
        confidence,
        symbol
      );

      console.log(`[CurrencyLearningIntegration] 📊 Recorded: ${currency} ${direction} ${profitLoss > 0 ? '✅' : '❌'} ${profitLoss > 0 ? '+' : ''}${profitLoss.toFixed(2)}`);
      return true;
    } catch (err) {
      console.error('[CurrencyLearningIntegration] Recording error:', err);
      return false;
    }
  }

  /**
   * Process queued trades from initialization period
   */
  async processPendingTrades() {
    if (this.processingTrades || this.tradeQueue.length === 0) return;

    this.processingTrades = true;
    console.log(`[CurrencyLearningIntegration] Processing ${this.tradeQueue.length} pending trades...`);

    while (this.tradeQueue.length > 0) {
      const trade = this.tradeQueue.shift();
      await this.recordTradeResult(trade);
    }

    this.processingTrades = false;
    console.log('[CurrencyLearningIntegration] ✅ Pending trades processed');
  }

  /**
   * Get statistics for a currency
   */
  async getCurrencyStats(currency) {
    if (!this.initialized) return null;

    try {
      return await this.learner.getCurrencyStats(currency);
    } catch (err) {
      console.error('[CurrencyLearningIntegration] Stats error:', err);
      return null;
    }
  }

  /**
   * Get top performing currencies
   */
  async getLeaderboard(limit = 10) {
    if (!this.initialized) return [];

    try {
      return await this.learner.getLeaderboard(limit);
    } catch (err) {
      console.error('[CurrencyLearningIntegration] Leaderboard error:', err);
      return [];
    }
  }

  /**
   * Get recent trades for a currency
   */
  async getRecentTrends(currency, limit = 20) {
    if (!this.initialized) return [];

    try {
      return await this.learner.getRecentTrends(currency, limit);
    } catch (err) {
      console.error('[CurrencyLearningIntegration] Trends error:', err);
      return [];
    }
  }

  /**
   * Get all learning data
   */
  async exportLearningData() {
    if (!this.initialized) return null;

    try {
      return await this.learner.exportLearningData();
    } catch (err) {
      console.error('[CurrencyLearningIntegration] Export error:', err);
      return null;
    }
  }

  /**
   * Reset all learning data
   */
  async resetLearning() {
    if (!this.initialized) return false;

    try {
      await this.learner.clearAll();
      console.log('[CurrencyLearningIntegration] 🔄 Learning data reset');
      return true;
    } catch (err) {
      console.error('[CurrencyLearningIntegration] Reset error:', err);
      return false;
    }
  }

  /**
   * Get health status
   */
  getStatus() {
    return {
      initialized: this.initialized,
      queuedTrades: this.tradeQueue.length,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Cleanup and close database
   */
  async shutdown() {
    try {
      await this.learner.close();
      console.log('[CurrencyLearningIntegration] Shutdown complete');
    } catch (err) {
      console.error('[CurrencyLearningIntegration] Shutdown error:', err);
    }
  }
}

// Singleton instance
let instance = null;

export async function getCurrencyLearning() {
  if (!instance) {
    instance = new CurrencyLearningIntegration();
    await instance.initialize();
  }
  return instance;
}

export default CurrencyLearningIntegration;