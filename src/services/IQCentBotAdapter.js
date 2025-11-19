/**
 * IQCent Bot Adapter
 * 
 * Wraps the Puppeteer bot controller with learning integration
 * Tracks execution, learns from results, and improves over time
 */

import { iqcentBotLearner } from './IQCentBotLearner.js';
import { getCurrencyCoordinates, getButtonCoordinates, normalizeCurrency } from './CurrencyCoordinates.js';

export class IQCentBotAdapter {
  constructor(puppeteerController) {
    this.controller = puppeteerController;
    this.learner = iqcentBotLearner;
    this.executionStartTime = null;
  }

  /**
   * Execute trade using coordinates (NEW: coordinate-based system)
   * Uses screen coordinates instead of symbol names for more reliable automation
   */
  async executeTradeWithCoordinates(direction, currencyPair, tradeSize = 3, expirySeconds = 300) {
    this.executionStartTime = Date.now();
    
    try {
      console.log('[BotAdapter] 🎯 Starting coordinate-based trade...');
      console.log(`[BotAdapter] Currency: ${currencyPair}, Direction: ${direction}`);
      
      const currencyCoords = getCurrencyCoordinates(currencyPair);
      if (!currencyCoords) {
        throw new Error(`No coordinates found for currency: ${currencyPair}`);
      }

      const buttonType = direction.toUpperCase() === 'BUY' ? 'UP' : 'DOWN';
      const buttonCoords = getButtonCoordinates(buttonType);
      if (!buttonCoords) {
        throw new Error(`No coordinates found for button: ${buttonType}`);
      }

      console.log(`[BotAdapter] 📍 Currency coords: (${currencyCoords.x}, ${currencyCoords.y})`);
      console.log(`[BotAdapter] 📍 Button coords: (${buttonCoords.x}, ${buttonCoords.y})`);

      const result = await this.controller.executeTradeWithCoordinates(
        currencyCoords,
        buttonCoords,
        tradeSize,
        expirySeconds
      );

      const executionTime = Date.now() - this.executionStartTime;
      console.log(`[BotAdapter] ✅ Coordinate trade executed in ${executionTime}ms`);
      
      this.learner.recordSuccess({
        symbol: currencyPair,
        direction,
        tradeSize,
        expirySeconds,
        executionTime,
        method: 'coordinates'
      });

      return result;
    } catch (error) {
      const executionTime = Date.now() - this.executionStartTime;
      console.error(`[BotAdapter] ❌ Coordinate trade failed after ${executionTime}ms: ${error.message}`);
      this.learner.recordFailure({
        symbol: currencyPair,
        direction,
        executionTime,
        method: 'coordinates',
        error: error.message
      }, error.message);
      throw error;
    }
  }
  
  /**
   * Execute trade with learning integration and currency validation
   * 🚨 CRITICAL: Silently avoids pool currencies (uses OTC equivalent or skips)
   */
  async executeTradeWithLearning(direction, symbol, tradeSize = 3, expirySeconds = 300) {
    this.executionStartTime = Date.now();
    const executionContext = {
      symbol,
      direction,
      tradeSize,
      expirySeconds,
      uiElements: {},
      selectors: {},
      timings: {},
      failedAt: null,
    };
    
    try {
      console.log('\n[BotAdapter] 🚀 Starting trade execution with learning...');
      console.log(`[BotAdapter] Symbol: ${symbol}, Direction: ${direction}`);
      
      // 🚨 VALIDATE CURRENCY TYPE - Check for pool currencies (SILENT)
      const currencyValidation = this.validateCurrencySelection(symbol);
      
      // If pool currency with no OTC equivalent, skip silently
      if (!currencyValidation.allowed) {
        console.log(`[BotAdapter] ⏭️  Skipping currency (pool with no OTC equivalent)`);
        return {
          skipped: true,
          reason: 'pool_no_otc_equivalent',
          symbol,
          message: 'Currency skipped - pool type with no OTC equivalent available',
        };
      }
      
      // If currency was remapped from pool to OTC, use the remapped symbol
      const finalSymbol = currencyValidation.remappedTo || symbol;
      if (currencyValidation.isRemapped) {
        console.log(`[BotAdapter] 🔄 Remapped POOL → OTC: ${symbol} → ${finalSymbol}`);
      }
      
      console.log(`[BotAdapter] Confidence Score: ${(this.learner.getConfidenceScore() * 100).toFixed(1)}%`);
      
      // Get recommended timings from previous successful trades
      const timings = this.getAdaptiveTimings();
      
      // Execute trade through controller with final symbol
      const result = await this.controller.executeTrade(direction, finalSymbol, tradeSize, expirySeconds);
      
      // Record success
      const executionTime = Date.now() - this.executionStartTime;
      executionContext.executionTime = executionTime;
      executionContext.tradingPair = result.tradingPair;
      executionContext.timings = timings;
      executionContext.symbol = finalSymbol; // Record with final symbol used
      
      console.log(`[BotAdapter] ✅ Trade executed in ${executionTime}ms`);
      this.learner.recordSuccess(executionContext);
      
      return {
        ...result,
        learningStats: this.learner.getSummary(),
        currencyValidation,
      };
    } catch (error) {
      const executionTime = Date.now() - this.executionStartTime;
      executionContext.executionTime = executionTime;
      executionContext.error = error.message;
      
      console.log(`[BotAdapter] ❌ Trade failed after ${executionTime}ms: ${error.message}`);
      this.learner.recordFailure(executionContext, error.message);
      
      throw error;
    }
  }
  
  /**
   * 🚨 Validate currency selection - BLOCK pool currencies, ALLOW OTC only
   * This checks if a currency is safe to trade (OTC with 1+ minute expiry)
   */
  validateCurrencySelection(symbol) {
    const lowerSymbol = (symbol || '').toLowerCase();
    
    // Explicitly block Pool currencies (turbo/binary/fixed-time)
    if (lowerSymbol.includes('(pool)') || 
        lowerSymbol.includes('pool') ||
        lowerSymbol.includes('turbo') ||
        lowerSymbol.includes('binary') ||
        lowerSymbol.includes('fixed time')) {
      return {
        symbol,
        allowed: false,
        isRemapped: false,
        currencyType: 'pool',
        isPool: true,
        reason: 'pool_currency_blocked',
        explanation: 'Pool currencies blocked - limited to 5-15 second trades',
        warning: null,
        shouldWarn: false,
      };
    }
    
    // OTC currencies (marked with "(OTC)") are always allowed
    if (lowerSymbol.includes('(otc)')) {
      return {
        symbol,
        allowed: true,
        isRemapped: false,
        currencyType: 'otc',
        isPool: false,
        explanation: 'OTC currency confirmed',
        warning: null,
        shouldWarn: false,
        guidance: this.learner.getCurrencySelectionGuidance(),
      };
    }
    
    // Standard forex pairs (XXX/YYY format) are treated as OTC
    const isStandardForexPair = /^[A-Z]{3}\/[A-Z]{3}$/.test(symbol.trim());
    if (isStandardForexPair) {
      return {
        symbol,
        allowed: true,
        isRemapped: false,
        currencyType: 'otc',
        isPool: false,
        autoDetected: true,
        explanation: 'Standard forex pair - safe for OTC trading',
        warning: null,
        shouldWarn: false,
        guidance: this.learner.getCurrencySelectionGuidance(),
      };
    }
    
    // For anything else, try to find OTC equivalent
    const validation = this.learner.shouldUseCurrency(symbol);
    
    return {
      symbol,
      allowed: validation.allowed,
      isRemapped: validation.isRemapped,
      remappedTo: validation.remappedTo,
      currencyType: validation.currencyType.type,
      isPool: validation.currencyType.isPool,
      warning: null,
      shouldWarn: false,
      guidance: this.learner.getCurrencySelectionGuidance(),
    };
  }
  
  /**
   * Get adaptive timings based on successful trades
   */
  getAdaptiveTimings() {
    return {
      afterCurrencySelect: this.learner.getRecommendedTiming('afterCurrencySelect'),
      afterTradeType: this.learner.getRecommendedTiming('afterTradeType'),
      afterAmountEntry: this.learner.getRecommendedTiming('afterAmountEntry'),
      afterTradeButton: this.learner.getRecommendedTiming('afterTradeButton'),
    };
  }
  
  /**
   * Get learning-based recommendations
   */
  getRecommendations() {
    const recommendations = {
      nextAction: 'Ready to execute',
      confidenceScore: (this.learner.getConfidenceScore() * 100).toFixed(1) + '%',
      suggestedSymbolMapping: this.learner.getBestSymbolMapping('BTCUSDT'),
      recentFailures: this.learner.getAnalytics().failureReasons,
      metrics: this.learner.getSummary(),
    };
    
    // Add recommendations based on failure patterns
    const analytics = this.learner.getAnalytics();
    const topFailure = Object.entries(analytics.failureReasons)
      .sort((a, b) => b[1] - a[1])[0];
    
    if (topFailure) {
      recommendations.failureAlert = `Most common failure: "${topFailure[0]}" (${topFailure[1]} times)`;
      recommendations.suggestion = this.getSuggestionForFailure(topFailure[0]);
    }
    
    return recommendations;
  }
  
  /**
   * Get suggestion based on failure type
   */
  getSuggestionForFailure(failureType) {
    const suggestions = {
      'currency_select': 'The bot is having trouble selecting currencies. Try ensuring IQCent has fewer currency options or a simpler UI.',
      'trade_type': 'The bot cannot find buy/sell buttons. The UI might have changed. Check IQCent portal in browser.',
      'amount_entry': 'The bot struggles entering investment amounts. The input field might be hidden or require different interaction.',
      'trade_button': 'The main trade button cannot be clicked. Check if it\'s disabled or covered by other elements.',
    };
    
    for (const [key, suggestion] of Object.entries(suggestions)) {
      if (failureType.includes(key) || failureType.toLowerCase().includes(key)) {
        return suggestion;
      }
    }
    
    return 'Check the browser window to see what the bot is encountering.';
  }
  
  /**
   * Get learning analytics
   */
  getAnalytics() {
    return this.learner.getAnalytics();
  }
  
  /**
   * Get execution history
   */
  getExecutionHistory(limit = 20) {
    return this.learner.getExecutionHistory(limit);
  }
  
  /**
   * Export learning data
   */
  exportLearning() {
    return this.learner.exportLearningData();
  }
  
  /**
   * Get learning summary
   */
  getSummary() {
    return this.learner.getSummary();
  }
  
  /**
   * Reset learning
   */
  resetLearning() {
    this.learner.resetLearningData();
  }
  
  /**
   * 🚨 Get currency type analysis report
   */
  getCurrencyAnalysisReport() {
    return {
      analysis: this.learner.getCurrencyTypeAnalysis(),
      recommendation: this.learner.getCurrencyTypeRecommendation(),
      warnings: this.learner.getPoolCurrencyWarnings(),
      guidance: this.learner.getCurrencySelectionGuidance(),
    };
  }
  
  /**
   * Get pool currency warnings
   */
  getPoolCurrencyWarnings() {
    return this.learner.getPoolCurrencyWarnings();
  }
  
  /**
   * Get currency selection guidance
   */
  getCurrencySelectionGuidance() {
    return this.learner.getCurrencySelectionGuidance();
  }
}

/**
 * Factory function to create an adapter with a Puppeteer controller
 */
export function createBotAdapterWithLearning(puppeteerController) {
  return new IQCentBotAdapter(puppeteerController);
}