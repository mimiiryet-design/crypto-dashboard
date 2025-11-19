/**
 * IQCent Bot Learning System
 * 
 * This service enables the Puppeteer bot to learn and improve its trade execution
 * on IQCent by tracking patterns, successes, and failures, then adapting strategies.
 * 
 * Features:
 * - Learns UI element detection patterns
 * - Adapts timing based on success rates
 * - Tracks symbol-to-pair mappings effectiveness
 * - Learns trade execution sequences
 * - Improves button/selector identification
 * - Provides confidence scores for actions
 */

export class IQCentBotLearner {
  constructor() {
    // Storage for all learning data
    this.learningData = {
      // Trade execution history
      tradeExecutions: [],
      
      // UI element patterns that work
      uiPatterns: {
        currencySelectors: [],    // Patterns for finding currency input
        tradeTypeButtons: [],      // Patterns for finding buy/sell buttons
        investmentInputs: [],      // Patterns for entering investment amount
        tradeButtons: [],          // Patterns for main trade button
      },
      
      // Timing learning
      timingPatterns: {
        afterCurrencySelect: 500,   // ms to wait after selecting currency
        afterTradeType: 500,        // ms to wait after selecting trade type
        afterAmountEntry: 500,      // ms to wait after entering amount
        afterTradeButton: 1500,     // ms to wait after clicking trade
      },
      
      // Symbol mapping effectiveness
      symbolMappingResults: {
        // Maps crypto symbol → forex pair → { success: count, failed: count }
      },
      
      // UI element detection improvements
      elementDetectionHints: {
        // Successful selectors that worked in past
        successfulSelectors: [],
        // Failed selectors to avoid
        failedSelectors: [],
      },
      
      // Currency type learning (CRITICAL: Pool vs OTC detection)
      currencyTypeAnalysis: {
        poolCurrencies: {},      // {symbol: {success: 0, failed: 0, timeLimit: '15s', blockedAfter: timestamp}}
        otcCurrencies: {},       // {symbol: {success: 0, failed: 0}}
        poolVsOTCPerformance: {
          poolSuccessRate: 0,
          otcSuccessRate: 0,
          poolAvgTime: 0,
          otcAvgTime: 0,
        }
      },
      
      // Trade execution success metrics
      metrics: {
        totalTrades: 0,
        successfulTrades: 0,
        failedTrades: 0,
        averageExecutionTime: 0,
        successRate: 0,
        lastUpdated: null,
      }
    };
    
    // Confidence scores for different actions
    this.confidenceScores = {
      currencySelection: 0.5,      // Start at 50% confidence
      tradeTypeSelection: 0.5,
      investmentEntry: 0.5,
      tradeExecution: 0.5,
    };
    
    // Track pool currency warnings
    this.poolCurrencyWarnings = [];
    this.otcPreference = true; // Prefer OTC currencies
    
    // Load existing learning data from localStorage
    this.loadLearningData();
  }
  
  /**
   * Detect if a currency/pair is a pool currency (5s/15s limited) vs OTC (1-minute)
   * OTC currencies have "(OTC)" in the name
   * Pool currencies do NOT have "(OTC)" in the name
   */
  detectCurrencyType(symbol, tradingPair) {
    const lowerSymbol = (symbol || '').toLowerCase();
    const lowerPair = (tradingPair || '').toLowerCase();
    
    // Check if it contains "(OTC)" marker - OTC currencies have this label
    const isOTC = lowerSymbol.includes('(otc)') || lowerPair.includes('(otc)');
    const isPool = !isOTC; // Pool currencies are those WITHOUT (OTC) label
    
    return {
      type: isOTC ? 'otc' : 'pool',
      isPool,
      isOTC,
      symbol,
      tradingPair,
      confidence: 0.95,
    };
  }
  
  /**
   * Record currency type effectiveness
   */
  recordCurrencyTypeResult(symbol, tradingPair, success, executionTime) {
    const currencyInfo = this.detectCurrencyType(symbol, tradingPair);
    const isPool = currencyInfo.isPool;
    
    if (isPool) {
      if (!this.learningData.currencyTypeAnalysis.poolCurrencies[symbol]) {
        this.learningData.currencyTypeAnalysis.poolCurrencies[symbol] = {
          success: 0,
          failed: 0,
          timeLimit: '15s',
          blockedAfter: null,
          executionTimes: []
        };
      }
      const entry = this.learningData.currencyTypeAnalysis.poolCurrencies[symbol];
      if (success) {
        entry.success++;
      } else {
        entry.failed++;
      }
      entry.executionTimes.push(executionTime);
    } else {
      if (!this.learningData.currencyTypeAnalysis.otcCurrencies[symbol]) {
        this.learningData.currencyTypeAnalysis.otcCurrencies[symbol] = {
          success: 0,
          failed: 0,
          executionTimes: []
        };
      }
      const entry = this.learningData.currencyTypeAnalysis.otcCurrencies[symbol];
      if (success) {
        entry.success++;
      } else {
        entry.failed++;
      }
      entry.executionTimes.push(executionTime);
    }
    
    this.updateCurrencyTypeAnalytics();
  }
  
  /**
   * Update currency type performance analytics
   */
  updateCurrencyTypeAnalytics() {
    const poolSymbols = Object.values(this.learningData.currencyTypeAnalysis.poolCurrencies);
    const otcSymbols = Object.values(this.learningData.currencyTypeAnalysis.otcCurrencies);
    
    // Calculate pool success rate
    if (poolSymbols.length > 0) {
      const poolTotalSuccess = poolSymbols.reduce((sum, s) => sum + s.success, 0);
      const poolTotal = poolSymbols.reduce((sum, s) => sum + s.success + s.failed, 0);
      this.learningData.currencyTypeAnalysis.poolVsOTCPerformance.poolSuccessRate = 
        poolTotal > 0 ? (poolTotalSuccess / poolTotal) : 0;
      
      const poolAvgTime = poolSymbols.reduce((sum, s) => sum + (s.executionTimes?.reduce((a, b) => a + b, 0) || 0), 0) /
        poolSymbols.reduce((sum, s) => sum + (s.executionTimes?.length || 1), 1);
      this.learningData.currencyTypeAnalysis.poolVsOTCPerformance.poolAvgTime = poolAvgTime;
    }
    
    // Calculate OTC success rate
    if (otcSymbols.length > 0) {
      const otcTotalSuccess = otcSymbols.reduce((sum, s) => sum + s.success, 0);
      const otcTotal = otcSymbols.reduce((sum, s) => sum + s.success + s.failed, 0);
      this.learningData.currencyTypeAnalysis.poolVsOTCPerformance.otcSuccessRate = 
        otcTotal > 0 ? (otcTotalSuccess / otcTotal) : 0;
      
      const otcAvgTime = otcSymbols.reduce((sum, s) => sum + (s.executionTimes?.reduce((a, b) => a + b, 0) || 0), 0) /
        otcSymbols.reduce((sum, s) => sum + (s.executionTimes?.length || 1), 1);
      this.learningData.currencyTypeAnalysis.poolVsOTCPerformance.otcAvgTime = otcAvgTime;
    }
  }
  
  /**
   * Record a successful trade execution
   */
  recordSuccess(tradeData) {
    const entry = {
      timestamp: Date.now(),
      type: 'success',
      symbol: tradeData.symbol,
      tradingPair: tradeData.tradingPair,
      direction: tradeData.direction,
      tradeSize: tradeData.tradeSize,
      tradeAmount: tradeData.tradeAmount,
      executionTime: tradeData.executionTime || 0,
      uiElements: tradeData.uiElements || {},
      selectors: tradeData.selectors || {},
      timings: tradeData.timings || {},
    };
    
    this.learningData.tradeExecutions.push(entry);
    this.updateMetrics();
    
    // 🚨 CURRENCY TYPE ANALYSIS - Track OTC vs Pool (SILENT - no warnings)
    this.recordCurrencyTypeResult(
      tradeData.symbol,
      tradeData.tradingPair,
      true, // success
      tradeData.executionTime || 0
    );
    
    // Update symbol mapping results
    this.recordSymbolMappingResult(
      tradeData.symbol,
      tradeData.tradingPair,
      true // success
    );
    
    // Update successful selectors
    if (tradeData.selectors) {
      Object.entries(tradeData.selectors).forEach(([type, selector]) => {
        if (selector && !this.learningData.elementDetectionHints.successfulSelectors.includes(selector)) {
          this.learningData.elementDetectionHints.successfulSelectors.push(selector);
        }
      });
    }
    
    // Update timing patterns based on successful execution
    if (tradeData.timings) {
      Object.entries(tradeData.timings).forEach(([key, value]) => {
        if (this.learningData.timingPatterns[key]) {
          // Average the timing
          const current = this.learningData.timingPatterns[key];
          this.learningData.timingPatterns[key] = Math.round((current + value) / 2);
        }
      });
    }
    
    this.saveLearningData();
    console.log('[IQCentBotLearner] ✅ Recorded successful trade execution');
  }
  
  /**
   * Record a failed trade execution
   */
  recordFailure(tradeData, errorMessage) {
    const entry = {
      timestamp: Date.now(),
      type: 'failure',
      symbol: tradeData.symbol,
      tradingPair: tradeData.tradingPair,
      direction: tradeData.direction,
      error: errorMessage,
      failedAt: tradeData.failedAt || 'unknown',
      uiElements: tradeData.uiElements || {},
      selectors: tradeData.selectors || {},
    };
    
    this.learningData.tradeExecutions.push(entry);
    this.updateMetrics();
    
    // 🚨 CURRENCY TYPE ANALYSIS - Track failures by type (SILENT - no warnings)
    this.recordCurrencyTypeResult(
      tradeData.symbol,
      tradeData.tradingPair,
      false, // failure
      tradeData.executionTime || 0
    );
    
    // Record failed symbol mapping
    this.recordSymbolMappingResult(
      tradeData.symbol,
      tradeData.tradingPair,
      false // failure
    );
    
    // Track failed selectors
    if (tradeData.selectors) {
      Object.entries(tradeData.selectors).forEach(([type, selector]) => {
        if (selector && !this.learningData.elementDetectionHints.failedSelectors.includes(selector)) {
          this.learningData.elementDetectionHints.failedSelectors.push(selector);
        }
      });
    }
    
    this.saveLearningData();
    console.log('[IQCentBotLearner] ❌ Recorded failed trade execution:', errorMessage);
  }
  
  /**
   * Track symbol mapping effectiveness
   */
  recordSymbolMappingResult(cryptoSymbol, forexPair, success) {
    const key = `${cryptoSymbol}->${forexPair}`;
    
    if (!this.learningData.symbolMappingResults[key]) {
      this.learningData.symbolMappingResults[key] = {
        success: 0,
        failed: 0,
        successRate: 0,
      };
    }
    
    if (success) {
      this.learningData.symbolMappingResults[key].success++;
    } else {
      this.learningData.symbolMappingResults[key].failed++;
    }
    
    // Calculate success rate
    const total = this.learningData.symbolMappingResults[key].success + 
                  this.learningData.symbolMappingResults[key].failed;
    this.learningData.symbolMappingResults[key].successRate = 
      (this.learningData.symbolMappingResults[key].success / total * 100).toFixed(1);
  }
  
  /**
   * Update overall metrics
   */
  updateMetrics() {
    const executions = this.learningData.tradeExecutions;
    
    this.learningData.metrics.totalTrades = executions.length;
    this.learningData.metrics.successfulTrades = executions.filter(e => e.type === 'success').length;
    this.learningData.metrics.failedTrades = executions.filter(e => e.type === 'failure').length;
    
    if (this.learningData.metrics.totalTrades > 0) {
      this.learningData.metrics.successRate = 
        (this.learningData.metrics.successfulTrades / this.learningData.metrics.totalTrades * 100).toFixed(1);
    }
    
    // Calculate average execution time
    const successfulTrades = executions.filter(e => e.type === 'success' && e.executionTime);
    if (successfulTrades.length > 0) {
      const totalTime = successfulTrades.reduce((sum, e) => sum + e.executionTime, 0);
      this.learningData.metrics.averageExecutionTime = Math.round(totalTime / successfulTrades.length);
    }
    
    this.learningData.metrics.lastUpdated = new Date().toISOString();
  }
  
  /**
   * Get recommended timing for an action type
   */
  getRecommendedTiming(actionType) {
    const key = `${actionType}`;
    return this.learningData.timingPatterns[key] || 500;
  }
  
  /**
   * Get confidence score for an action
   */
  getConfidenceScore(actionType) {
    const successes = this.learningData.tradeExecutions.filter(e => e.type === 'success').length;
    const total = this.learningData.tradeExecutions.length;
    
    if (total === 0) return 0.5; // Default 50%
    
    return Math.min(0.95, (successes / total)); // Cap at 95%
  }
  
  /**
   * Get symbol mapping effectiveness ranking
   */
  getSymbolMappingRanking() {
    const rankings = Object.entries(this.learningData.symbolMappingResults)
      .map(([pair, stats]) => ({
        pair,
        successRate: parseFloat(stats.successRate),
        totalTrades: stats.success + stats.failed,
        ...stats,
      }))
      .sort((a, b) => b.successRate - a.successRate);
    
    return rankings;
  }
  
  /**
   * Get best performing symbol mapping
   */
  getBestSymbolMapping(cryptoSymbol) {
    const mappings = Object.entries(this.learningData.symbolMappingResults)
      .filter(([pair]) => pair.startsWith(cryptoSymbol))
      .map(([pair, stats]) => ({
        pair,
        successRate: parseFloat(stats.successRate),
        ...stats,
      }))
      .sort((a, b) => b.successRate - a.successRate);
    
    return mappings.length > 0 ? mappings[0] : null;
  }
  
  /**
   * Get recommended selectors based on learning
   */
  getRecommendedSelectors() {
    return {
      successful: this.learningData.elementDetectionHints.successfulSelectors,
      toAvoid: this.learningData.elementDetectionHints.failedSelectors,
    };
  }
  
  /**
   * Get execution history for analysis
   */
  getExecutionHistory(limit = 20) {
    return this.learningData.tradeExecutions
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }
  
  /**
   * Get detailed analytics
   */
  getAnalytics() {
    const executions = this.learningData.tradeExecutions;
    
    // Success/failure breakdown by symbol
    const symbolStats = {};
    executions.forEach(e => {
      if (!symbolStats[e.symbol]) {
        symbolStats[e.symbol] = { success: 0, failed: 0, total: 0 };
      }
      symbolStats[e.symbol].total++;
      if (e.type === 'success') {
        symbolStats[e.symbol].success++;
      } else {
        symbolStats[e.symbol].failed++;
      }
    });
    
    // Calculate success rates
    Object.keys(symbolStats).forEach(symbol => {
      const stats = symbolStats[symbol];
      stats.successRate = ((stats.success / stats.total) * 100).toFixed(1);
    });
    
    // Failure reasons
    const failureReasons = {};
    executions.filter(e => e.type === 'failure').forEach(e => {
      const reason = e.failedAt || 'unknown';
      failureReasons[reason] = (failureReasons[reason] || 0) + 1;
    });
    
    return {
      overallMetrics: this.learningData.metrics,
      symbolStats,
      failureReasons,
      averageTimingPatterns: this.learningData.timingPatterns,
      symbolMappingEffectiveness: this.getSymbolMappingRanking(),
    };
  }
  
  /**
   * Export learning data
   */
  exportLearningData() {
    return {
      timestamp: new Date().toISOString(),
      version: '1.0',
      data: this.learningData,
      analytics: this.getAnalytics(),
    };
  }
  
  /**
   * Import learning data from previous session
   */
  importLearningData(importedData) {
    if (importedData && importedData.data) {
      // Merge with existing data
      this.learningData = {
        ...this.learningData,
        ...importedData.data,
      };
      this.saveLearningData();
      console.log('[IQCentBotLearner] 📥 Imported learning data');
    }
  }
  
  /**
   * Save learning data to localStorage
   */
  saveLearningData() {
    try {
      // Check if localStorage is available (not in Node.js backend)
      if (typeof localStorage === 'undefined') {
        console.log('[IQCentBotLearner] localStorage not available (Node.js environment) - skipping save');
        return;
      }
      const serialized = JSON.stringify(this.learningData);
      localStorage.setItem('iqcentBotLearningData', serialized);
      console.log('[IQCentBotLearner] 💾 Saved learning data');
    } catch (error) {
      console.warn('[IQCentBotLearner] ⚠️  Could not save learning data:', error.message);
    }
  }
  
  /**
   * Load learning data from localStorage
   */
  loadLearningData() {
    try {
      // Check if localStorage is available (not in Node.js backend)
      if (typeof localStorage === 'undefined') {
        console.log('[IQCentBotLearner] localStorage not available (Node.js environment)');
        return;
      }
      const stored = localStorage.getItem('iqcentBotLearningData');
      if (stored) {
        const loaded = JSON.parse(stored);
        // Merge with existing learning data
        Object.keys(loaded).forEach(key => {
          if (Array.isArray(loaded[key]) && Array.isArray(this.learningData[key])) {
            this.learningData[key] = [...loaded[key]];
          } else if (typeof loaded[key] === 'object' && typeof this.learningData[key] === 'object') {
            this.learningData[key] = { ...this.learningData[key], ...loaded[key] };
          }
        });
        this.updateMetrics();
        console.log('[IQCentBotLearner] 📂 Loaded learning data from storage');
      }
    } catch (error) {
      console.warn('[IQCentBotLearner] ⚠️  Could not load learning data:', error.message);
    }
  }
  
  /**
   * Reset all learning data
   */
  resetLearningData() {
    this.learningData = {
      tradeExecutions: [],
      uiPatterns: {
        currencySelectors: [],
        tradeTypeButtons: [],
        investmentInputs: [],
        tradeButtons: [],
      },
      timingPatterns: {
        afterCurrencySelect: 500,
        afterTradeType: 500,
        afterAmountEntry: 500,
        afterTradeButton: 1500,
      },
      symbolMappingResults: {},
      elementDetectionHints: {
        successfulSelectors: [],
        failedSelectors: [],
      },
      metrics: {
        totalTrades: 0,
        successfulTrades: 0,
        failedTrades: 0,
        averageExecutionTime: 0,
        successRate: 0,
        lastUpdated: null,
      }
    };
    // Check if localStorage is available (not in Node.js backend)
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('iqcentBotLearningData');
    }
    console.log('[IQCentBotLearner] 🔄 Reset all learning data');
  }
  
  /**
   * 🚨 Get currency type analysis and recommendations
   * CRITICAL: Detects pool vs OTC currencies and recommends best type
   */
  getCurrencyTypeAnalysis() {
    const analysis = this.learningData.currencyTypeAnalysis;
    const poolStats = Object.values(analysis.poolCurrencies);
    const otcStats = Object.values(analysis.otcCurrencies);
    
    return {
      summary: {
        poolSuccessRate: (analysis.poolVsOTCPerformance.poolSuccessRate * 100).toFixed(1) + '%',
        otcSuccessRate: (analysis.poolVsOTCPerformance.otcSuccessRate * 100).toFixed(1) + '%',
        poolAvgTime: analysis.poolVsOTCPerformance.poolAvgTime.toFixed(0) + 'ms',
        otcAvgTime: analysis.poolVsOTCPerformance.otcAvgTime.toFixed(0) + 'ms',
        recommendation: this.getCurrencyTypeRecommendation(),
      },
      poolCurrencies: analysis.poolCurrencies,
      otcCurrencies: analysis.otcCurrencies,
      warnings: this.poolCurrencyWarnings.slice(-10), // Last 10 warnings
    };
  }
  
  /**
   * Get currency type recommendation (OTC vs Pool)
   */
  getCurrencyTypeRecommendation() {
    const perf = this.learningData.currencyTypeAnalysis.poolVsOTCPerformance;
    
    // If OTC success rate is significantly higher, strongly recommend OTC
    if (perf.otcSuccessRate > perf.poolSuccessRate + 0.2) {
      return {
        type: '🟢 STRONGLY PREFER OTC',
        confidence: 0.95,
        reason: `OTC has ${(perf.otcSuccessRate * 100).toFixed(0)}% success rate vs Pool's ${(perf.poolSuccessRate * 100).toFixed(0)}%. Pool currencies are limited to 15-second trades.`,
      };
    }
    
    // If OTC is better by any amount
    if (perf.otcSuccessRate >= perf.poolSuccessRate) {
      return {
        type: '🟡 PREFER OTC',
        confidence: 0.75,
        reason: `OTC is performing better. Pool currencies have 15-second time limits.`,
      };
    }
    
    // If pool is performing better
    return {
      type: '⚠️  CAUTION: Pool performing better',
      confidence: 0.5,
      reason: `Pool currencies are showing higher success but are limited to 15-second trades.`,
    };
  }
  
  /**
   * Find OTC equivalent of a currency
   * E.g., "AUD/CAD" (pool) → "AUD/CAD (OTC)" (otc)
   */
  findOTCEquivalent(symbol, tradingPair) {
    if (!symbol) return null;
    
    // Extract the base currency name (everything except OTC/POOL markers)
    const baseName = symbol.replace(/\s*\((OTC|POOL)\)/i, '').trim();
    
    // OTC variant has (OTC) appended
    const otcSymbol = `${baseName} (OTC)`;
    
    // Check if OTC variant exists in learned data
    const otcEntries = Object.keys(this.learningData.currencyTypeAnalysis.otcCurrencies);
    const foundOTC = otcEntries.find(entry => 
      entry.toLowerCase() === otcSymbol.toLowerCase()
    );
    
    if (foundOTC) {
      return foundOTC;
    }
    
    // Also check if symbol itself already ends with (OTC) - means it's already OTC
    if (symbol.toLowerCase().includes('(otc)')) {
      return symbol;
    }
    
    return null;
  }
  
  /**
   * Validate if currency should be used (against pool currency rule)
   * SILENT MODE: No warnings, just skip pool currencies and use OTC equivalent if available
   */
  shouldUseCurrency(symbol, tradingPair) {
    const currencyType = this.detectCurrencyType(symbol, tradingPair);
    
    // If this is a pool currency, silently try to find OTC equivalent
    if (currencyType.isPool) {
      const otcEquivalent = this.findOTCEquivalent(symbol, tradingPair);
      
      if (otcEquivalent) {
        // Silently use OTC instead
        return {
          allowed: true,
          remappedTo: otcEquivalent,
          isRemapped: true,
          warning: null,
          shouldWarn: false,
          currencyType: { ...currencyType, type: 'otc', isPool: false },
        };
      } else {
        // No OTC equivalent found - skip this currency silently
        return {
          allowed: false,
          skipped: true,
          reason: 'pool_no_otc_equivalent',
          warning: null,
          shouldWarn: false,
          currencyType,
        };
      }
    }
    
    return {
      allowed: true,
      isRemapped: false,
      warning: null,
      shouldWarn: false,
      currencyType,
    };
  }
  
  /**
   * Get pool currency warnings summary
   */
  getPoolCurrencyWarnings() {
    return {
      totalWarnings: this.poolCurrencyWarnings.length,
      recentWarnings: this.poolCurrencyWarnings.slice(-5),
      poolCurrenciesUsed: new Set(this.poolCurrencyWarnings.map(w => w.symbol)).size,
      recommendation: 'Avoid selecting currencies with "pool" in their name. Stick to OTC (Over-The-Counter) pairs.',
    };
  }
  
  /**
   * Get currency selection guidance for bot
   */
  getCurrencySelectionGuidance() {
    const analysis = this.learningData.currencyTypeAnalysis;
    const bestOTC = Object.entries(analysis.otcCurrencies)
      .map(([symbol, stats]) => ({
        symbol,
        successRate: (stats.success / (stats.success + stats.failed) * 100).toFixed(1),
        totalTrades: stats.success + stats.failed,
      }))
      .filter(s => s.totalTrades >= 2)
      .sort((a, b) => b.successRate - a.successRate)[0];
    
    return {
      preferredType: 'OTC',
      avoidType: 'POOL (15-second limit)',
      bestPerformingOTC: bestOTC,
      poolStatus: `Avoid pool currencies - they restrict trades to 15 seconds`,
      guidance: [
        '✅ Select OTC currencies (Over-The-Counter)',
        '❌ AVOID currencies with "pool" in the name',
        '✅ Use proven high-success OTC pairs',
        `❌ Do NOT use pool trading - limited to 15 seconds`,
      ]
    };
  }
  
  /**
   * Get learning summary for UI display
   */
  getSummary() {
    const analytics = this.getAnalytics();
    const currencyAnalysis = this.getCurrencyTypeAnalysis();
    const currencyGuidance = this.getCurrencySelectionGuidance();
    
    return {
      totalExecutions: this.learningData.metrics.totalTrades,
      successRate: this.learningData.metrics.successRate + '%',
      averageExecutionTime: this.learningData.metrics.averageExecutionTime + 'ms',
      topPerformingPair: this.getSymbolMappingRanking()[0] || null,
      commonFailures: Object.entries(analytics.failureReasons)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([reason, count]) => ({ reason, count })),
      // 🚨 NEW: Currency type analysis
      currencyTypeAnalysis: currencyAnalysis.summary,
      currencyGuidance: currencyGuidance,
    };
  }
}

// Export singleton instance
export const iqcentBotLearner = new IQCentBotLearner();