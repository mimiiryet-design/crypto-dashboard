/**
 * BOT WITH INFINITE CAPABILITIES INTEGRATION
 * 
 * This file shows how to integrate the UniversalMarketAnalysisEngine
 * into your existing Puppeteer Bot workflow for maximum trading power.
 */

import { UniversalMarketAnalysisEngine } from './UniversalMarketAnalysisEngine.js';
import sharedPuppeteerBot from './SharedPuppeteerBot.js';
import { TradeHistoryManager } from './TradeHistoryManager.js';
import { RiskAssessment } from './RiskAssessment.js';

export class BotWithInfiniteCapabilities {
  constructor(config = {}) {
    // Core components
    this.analysisEngine = new UniversalMarketAnalysisEngine();
    this.botClient = sharedPuppeteerBot.getInstance();
    this.tradeHistory = new TradeHistoryManager();
    this.riskAssessor = new RiskAssessment();

    // Configuration
    this.config = {
      maxRiskPerTrade: config.maxRiskPerTrade || 0.02, // 2% of portfolio
      // OPTIMIZED: Lowered from 0.70 to 0.50 for scalp trading
      minConfidence: config.minConfidence || 0.50,      // 50% confidence minimum (scalp-optimized)
      autoExecute: config.autoExecute !== false,         // Auto-execute if enabled
      enableAlerts: config.enableAlerts !== false,       // Show real-time alerts
      strategyOverride: config.strategyOverride || null  // Override default strategy
    };

    // State
    this.isAnalyzing = false;
    this.lastAnalysis = null;
    this.tradeMetrics = {
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      totalProfit: 0,
      winRate: 0
    };

    // Logging
    this.logger = this.setupLogger();
  }

  /**
   * MAIN EXECUTION METHOD
   * Single entry point for bot operation with full analysis
   */
  async executeSmartTrading(symbol, priceData, volumeData, correlations = {}) {
    if (this.isAnalyzing) {
      this.logger.warn('⏳ Analysis already in progress, skipping...');
      return null;
    }

    this.isAnalyzing = true;

    try {
      this.logger.info(`🤖 Starting intelligent analysis for ${symbol}...`);

      // Step 1: Comprehensive Market Analysis
      const analysis = await this.analysisEngine.analyzeMarket(
        symbol,
        priceData,
        volumeData,
        correlations,
        'SCALP'
      );

      this.lastAnalysis = analysis;
      this.logger.info(`✅ Analysis complete for ${symbol}`);

      // Step 2: Generate Trading Decision
      const decision = this.generateTradingDecision(analysis);

      if (!decision) {
        this.logger.info(`⏸️ No trading opportunity at this time`);
        return null;
      }

      // Step 3: Display Alerts & Recommendations
      if (this.config.enableAlerts) {
        this.displayAlerts(analysis);
      }

      // Step 4: Execute Trade (if enabled)
      if (this.config.autoExecute && decision.shouldExecute) {
        return await this.executeTradeWithRiskManagement(symbol, decision, analysis);
      }

      // Return decision for manual review
      return decision;

    } catch (error) {
      this.logger.error(`❌ Error during smart trading: ${error.message}`);
      throw error;
    } finally {
      this.isAnalyzing = false;
    }
  }

  /**
   * STEP 1: Generate Trading Decision from Analysis
   */
  generateTradingDecision(analysis) {
    const {
      recommendation,
      confidence,
      signals,
      metrics,
      tradingStrategy,
      alerts
    } = analysis;

    // Check confidence threshold
    if (confidence < this.config.minConfidence) {
      this.logger.info(`⚠️ Confidence ${(confidence * 100).toFixed(1)}% below threshold ${(this.config.minConfidence * 100).toFixed(1)}%`);
      return null;
    }

    // Check for critical alerts that should prevent trading
    const criticalAlerts = alerts.filter(a => a.severity === 'CRITICAL');
    if (criticalAlerts.length > 0) {
      this.logger.warn(`🚨 Critical alerts detected, skipping trade: ${criticalAlerts.map(a => a.type).join(', ')}`);
      return null;
    }

    // Create trading decision
    const decision = {
      direction: recommendation.direction,
      confidence,
      signal: recommendation.signal,
      signalStrength: recommendation.strength,
      strategy: this.config.strategyOverride || tradingStrategy,
      
      // Risk metrics
      riskMetrics: {
        supportLevel: metrics.riskMetrics.supportLevel,
        resistanceLevel: metrics.riskMetrics.resistanceLevel,
        stopLoss: metrics.riskMetrics.supportLevel,
        takeProfit: metrics.riskMetrics.resistanceLevel,
        riskRewardRatio: parseFloat(metrics.riskMetrics.riskRewardRatio),
        stopLossDistance: metrics.riskMetrics.stopLossDistance,
        takeProfitDistance: metrics.riskMetrics.takeProfitDistance,
        maxLeverage: metrics.riskMetrics.leverageRecommendation,
        riskLevel: metrics.riskMetrics.overallRiskLevel
      },

      // Position sizing
      recommendedPositionSize: this.calculatePositionSize(
        metrics.riskMetrics,
        metrics.riskMetrics.leverageRecommendation
      ),

      // Signal composition (for analysis)
      signalComposition: recommendation.composition,
      
      // Analysis details
      technicalSignal: signals.technical?.signal || 0,
      patternSignal: signals.patterns?.signal || 0,
      sentimentSignal: signals.sentiment?.weightedScore || 0,
      predictionSignal: signals.predictions?.direction === 'UP' ? 0.5 : -0.5,

      // Should execute?
      shouldExecute: this.shouldExecuteTrade(
        recommendation.direction,
        confidence,
        metrics.riskMetrics.riskRewardRatio
      ),

      // Metadata
      timestamp: new Date().toISOString(),
      analysisDetails: {
        regime: metrics.regimeProabilities.dominantRegime,
        volatility: metrics.regimeProabilities.volatilityLevel,
        anomalies: analysis.alerts.length
      }
    };

    return decision;
  }

  /**
   * STEP 2: Execute Trade with Risk Management
   */
  async executeTradeWithRiskManagement(symbol, decision, analysis) {
    this.logger.info(`💰 Executing ${decision.direction} trade for ${symbol}`);

    try {
      // Pre-execution validation
      if (!this.validateTradeDecision(decision)) {
        this.logger.warn('❌ Trade validation failed');
        return null;
      }

      // Get current price
      const currentPrice = analysis.signals.technical?.indicators?.close || 0;

      // Build trade object
      const trade = {
        symbol,
        direction: decision.direction,
        entry: currentPrice,
        stopLoss: decision.riskMetrics.stopLoss,
        takeProfit: decision.riskMetrics.takeProfit,
        positionSize: decision.recommendedPositionSize,
        confidence: decision.confidence,
        riskRewardRatio: decision.riskMetrics.riskRewardRatio,
        strategy: decision.strategy.name,
        timestamp: new Date().toISOString()
      };

      // Execute via Puppeteer Bot
      const result = await this.botClient.executeTrade(trade);

      // Record trade history
      await this.tradeHistory.recordTrade({
        ...trade,
        executionPrice: result.executionPrice,
        executionTime: result.executionTime,
        status: 'EXECUTED'
      });

      // Update metrics
      this.updateTradeMetrics(trade, result);

      this.logger.success(`✅ Trade executed successfully`);
      return result;

    } catch (error) {
      this.logger.error(`❌ Trade execution failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * STEP 3: Display Real-time Alerts
   */
  displayAlerts(analysis) {
    const alerts = analysis.alerts;

    if (alerts.length === 0) {
      this.logger.info('✨ No alerts');
      return;
    }

    this.logger.info(`🔔 Alerts (${alerts.length}):`);

    alerts.forEach(alert => {
      const icon = alert.severity === 'CRITICAL'
        ? '🚨'
        : alert.severity === 'HIGH'
        ? '⚠️'
        : '📢';

      this.logger.info(
        `${icon} [${alert.severity}] ${alert.type}: ${alert.message}`
      );
    });
  }

  /**
   * HELPER: Calculate Position Size Based on Risk
   */
  calculatePositionSize(riskMetrics, leverage = 1) {
    const stopLossDistance = parseFloat(riskMetrics.stopLossDistance) || 1;
    const riskPercentage = this.config.maxRiskPerTrade;
    
    // Position size = (Risk % / Stop Loss %) * Leverage
    const positionSize = (riskPercentage / (stopLossDistance / 100)) * leverage;
    
    return Math.max(0.001, Math.min(positionSize, 1)); // 0.1% to 100%
  }

  /**
   * HELPER: Determine if Trade Should Execute
   */
  shouldExecuteTrade(direction, confidence, riskRewardRatio) {
    // Skip HOLD signals
    if (direction === 'HOLD') return false;

    // Confidence too low
    if (confidence < this.config.minConfidence) return false;

    // Risk/Reward too low (less than 1:1)
    if (riskRewardRatio && parseFloat(riskRewardRatio) < 1) return false;

    return true;
  }

  /**
   * HELPER: Validate Trade Before Execution
   */
  validateTradeDecision(decision) {
    // Check all required fields
    const required = [
      'direction',
      'riskMetrics.stopLoss',
      'riskMetrics.takeProfit',
      'recommendedPositionSize'
    ];

    for (const field of required) {
      if (!this.getNestedValue(decision, field)) {
        this.logger.warn(`❌ Missing required field: ${field}`);
        return false;
      }
    }

    // Check logical validity
    if (decision.riskMetrics.stopLoss === decision.riskMetrics.takeProfit) {
      this.logger.warn('❌ Stop loss equals take profit');
      return false;
    }

    return true;
  }

  /**
   * HELPER: Get Nested Object Value
   */
  getNestedValue(obj, path) {
    return path.split('.').reduce((current, prop) => current?.[prop], obj);
  }

  /**
   * HELPER: Update Trade Metrics
   */
  updateTradeMetrics(trade, result) {
    this.tradeMetrics.totalTrades++;

    if (result.profit > 0) {
      this.tradeMetrics.winningTrades++;
    } else {
      this.tradeMetrics.losingTrades++;
    }

    this.tradeMetrics.totalProfit += result.profit || 0;
    this.tradeMetrics.winRate = (
      this.tradeMetrics.winningTrades / this.tradeMetrics.totalTrades * 100
    ).toFixed(1);

    this.logger.info(`📊 Win Rate: ${this.tradeMetrics.winRate}% | Total P&L: $${this.tradeMetrics.totalProfit.toFixed(2)}`);
  }

  /**
   * GET LAST ANALYSIS
   */
  getLastAnalysis() {
    return this.lastAnalysis;
  }

  /**
   * GET TRADE METRICS
   */
  getMetrics() {
    return {
      ...this.tradeMetrics,
      lastAnalysis: this.lastAnalysis,
      isAnalyzing: this.isAnalyzing
    };
  }

  /**
   * BATCH ANALYZE MULTIPLE SYMBOLS
   */
  async analyzeMultipleSymbols(symbolsData) {
    this.logger.info(`🔍 Analyzing ${symbolsData.length} symbols...`);

    const analyses = await this.analysisEngine.analyzeMultiple(symbolsData);
    
    // Filter for actionable signals
    const actionableSignals = analyses
      .filter(a => a.recommendation.direction !== 'HOLD')
      .filter(a => a.confidence >= this.config.minConfidence)
      .sort((a, b) => b.confidence - a.confidence);

    this.logger.info(`✅ Found ${actionableSignals.length} actionable signals`);

    return actionableSignals;
  }

  /**
   * MONITOR MODE
   * Continuous monitoring without auto-execution
   */
  async monitorMarket(symbol, priceData, volumeData, correlations = {}) {
    const wasAutoExecute = this.config.autoExecute;
    this.config.autoExecute = false; // Disable auto-execution

    try {
      const decision = await this.executeSmartTrading(
        symbol,
        priceData,
        volumeData,
        correlations
      );

      return {
        ...decision,
        mode: 'MONITOR',
        ready: decision?.shouldExecute || false
      };
    } finally {
      this.config.autoExecute = wasAutoExecute;
    }
  }

  /**
   * SETUP LOGGER
   */
  setupLogger() {
    return {
      info: (msg) => console.log(`ℹ️ ${msg}`),
      warn: (msg) => console.warn(`⚠️ ${msg}`),
      error: (msg) => console.error(`❌ ${msg}`),
      success: (msg) => console.log(`✅ ${msg}`),
      debug: (msg) => console.debug(`🐛 ${msg}`)
    };
  }

  /**
   * GET PERFORMANCE STATISTICS
   */
  getPerformanceStats() {
    const analysis = this.analysisEngine;

    return {
      metrics: this.tradeMetrics,
      analysisAccuracy: {
        overall: analysis.getAccuracyRate(),
        recent100: analysis.getRecentAccuracy(100),
        totalAnalyses: analysis.predictionHistory.length
      },
      lastAnalysis: this.lastAnalysis ? {
        symbol: this.lastAnalysis.symbol,
        timestamp: this.lastAnalysis.timestamp,
        recommendation: this.lastAnalysis.recommendation.direction,
        confidence: this.lastAnalysis.confidence
      } : null
    };
  }
}

/**
 * USAGE EXAMPLES
 */

// Example 1: Auto-Trading
/*
const bot = new BotWithInfiniteCapabilities({
  maxRiskPerTrade: 0.02,  // 2% risk
  minConfidence: 0.75,     // 75% minimum
  autoExecute: true        // Auto-execute trades
});

const result = await bot.executeSmartTrading(
  'BTC/USD',
  priceData,
  volumeData,
  correlations
);

console.log(result);
*/

// Example 2: Monitor Mode (no auto-execution)
/*
const bot = new BotWithInfiniteCapabilities({
  autoExecute: false       // Just monitoring
});

const signal = await bot.monitorMarket(
  'ETH/USD',
  priceData,
  volumeData
);

if (signal.ready) {
  console.log('🎯 Trading opportunity detected!');
  console.log(`Direction: ${signal.direction}`);
  console.log(`Confidence: ${(signal.confidence * 100).toFixed(1)}%`);
}
*/

// Example 3: Multi-Symbol Batch Analysis
/*
const bot = new BotWithInfiniteCapabilities();

const topSignals = await bot.analyzeMultipleSymbols([
  { symbol: 'BTC/USD', priceData, volumeData },
  { symbol: 'ETH/USD', priceData, volumeData },
  { symbol: 'XRP/USD', priceData, volumeData }
]);

topSignals.forEach(signal => {
  console.log(`${signal.symbol}: ${signal.recommendation.direction} (${(signal.confidence * 100).toFixed(1)}%)`);
});
*/

export default BotWithInfiniteCapabilities;