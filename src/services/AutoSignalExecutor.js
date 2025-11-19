/**
 * Auto Signal Executor
 * 
 * Continuously generates signals from LiveSignalGenerator and automatically
 * sends them to the Puppeteer bot backend for trade execution
 * 
 * This is the MISSING LINK between signal generation and bot execution
 */

import { LiveSignalGenerator } from './LiveSignalGenerator.js';
import { SignalWeightingEngine } from './SignalWeightingEngine.js';
import { PuppeteerBotClient } from './PuppeteerBotClient.js';
import { convertSymbolToForex } from '../utils/SymbolConverter.js';

export class AutoSignalExecutor {
  constructor() {
    this.isEnabled = false;
    this.signalGenerator = new LiveSignalGenerator();
    this.weightingEngine = new SignalWeightingEngine();
    this.botClient = new PuppeteerBotClient();
    this.generationInterval = null;
    // OPTIMIZED: 5s interval (2x faster) + adaptive for volatility
    this.generationIntervalMs = 5000; // Generate signals every 5 seconds (was 10s)
    // OPTIMIZED: Lower threshold for scalp trading (was 0.70)
    this.confidenceThreshold = 0.50; // Execute signals >= 50% confidence (scalp-tuned)
    this.executedSignals = new Map(); // Track executed signals with timestamps
    this.signalCooldownMs = 5000; // Minimum 5 seconds between same signal type
    this.maxSignalMemory = 100; // Keep track of last 100 signals
    this.stats = {
      generated: 0,
      sent: 0,
      executed: 0,
      failed: 0,
      skipped: 0
    };
    this.symbolsToTrade = [
      'BTCUSDT',
      'ETHUSDT',
      'BNBUSDT',
      'SOLUSDT'
    ];
    this.priceDataCache = new Map();
    this.listeners = new Set();
  }

  /**
   * Enable/disable automatic signal generation and execution
   */
  setEnabled(enabled, callback = null) {
    if (enabled && !this.isEnabled) {
      console.log('🚀 [AutoSignalExecutor] Starting automatic signal generation...');
      this.isEnabled = true;
      this.startGenerating(callback);
    } else if (!enabled && this.isEnabled) {
      console.log('🛑 [AutoSignalExecutor] Stopping automatic signal generation...');
      this.isEnabled = false;
      this.stopGenerating();
    }
  }

  /**
   * Start the signal generation loop
   */
  startGenerating(callback = null) {
    if (this.generationInterval) {
      clearInterval(this.generationInterval);
    }

    // Generate signals immediately on start
    this.generateAndExecuteSignals(callback);

    // Then set up interval for continuous generation
    this.generationInterval = setInterval(() => {
      this.generateAndExecuteSignals(callback);
    }, this.generationIntervalMs);

    console.log(`[AutoSignalExecutor] ✅ Signal generation started (every ${this.generationIntervalMs}ms)`);
  }

  /**
   * Stop the signal generation loop
   */
  stopGenerating() {
    if (this.generationInterval) {
      clearInterval(this.generationInterval);
      this.generationInterval = null;
    }
    console.log('[AutoSignalExecutor] Signal generation stopped');
  }

  /**
   * Generate signals for all configured symbols and execute if high confidence
   */
  async generateAndExecuteSignals(callback = null) {
    try {
      for (const symbol of this.symbolsToTrade) {
        // Get price data (simulated or from cache)
        const priceData = this.getPriceData(symbol);
        if (!priceData) continue;

        // Generate signals
        const signals = this.signalGenerator.generateAllSignals(priceData, symbol);
        
        if (signals.length === 0) continue;

        // Weight and filter signals
        const weightedSignals = this.weightingEngine.evaluateSignals(signals);
        
        console.log(`[AutoSignalExecutor] 📊 ${symbol}: Generated ${signals.length} signals`);

        // Send high-confidence signals to bot
        for (const signal of weightedSignals) {
          if (signal.confidence >= this.confidenceThreshold) {
            await this.sendSignalToBot(signal, callback);
          } else {
            this.stats.skipped++;
            console.log(`[AutoSignalExecutor] ⏭️  Skipped ${symbol} (${(signal.confidence * 100).toFixed(0)}% confidence < ${(this.confidenceThreshold * 100).toFixed(0)}%)`);
          }
        }

        this.stats.generated += signals.length;
      }
    } catch (error) {
      console.error('[AutoSignalExecutor] Error in signal generation loop:', error.message);
      this.stats.failed++;
    }
  }

  /**
   * Send a signal to the Puppeteer bot backend
   */
  async sendSignalToBot(signal, callback = null) {
    try {
      const signalId = `${signal.symbol}-${signal.direction}-${signal.type}`;
      const now = Date.now();

      // Check if signal already executed or is in cooldown
      if (this.executedSignals.has(signalId)) {
        const lastExecuted = this.executedSignals.get(signalId);
        const timeSinceLastExecution = now - lastExecuted;
        
        if (timeSinceLastExecution < this.signalCooldownMs) {
          console.log(`[AutoSignalExecutor] ⏭️  Skipped (cooldown): ${signalId} (${timeSinceLastExecution}ms ago)`);
          this.stats.skipped++;
          return;
        }
      }

      console.log(`\n🎯 [AutoSignalExecutor] Sending HIGH-CONFIDENCE signal to bot:`);
      console.log(`   Symbol: ${signal.symbol}`);
      console.log(`   Direction: ${signal.direction.toUpperCase()}`);
      console.log(`   Confidence: ${(signal.confidence * 100).toFixed(1)}%`);
      console.log(`   Type: ${signal.type}`);

      // Prepare signal for bot
      // Use adaptive duration based on confidence (higher confidence = longer duration)
      const durationSeconds = signal.durationSeconds || this.calculateAdaptiveDuration(signal.confidence);
      const durationMs = durationSeconds * 1000;
      
      const botSignal = {
        symbol: signal.symbol,
        direction: signal.direction,
        tradeDirection: signal.direction === 'buy' ? 'buy' : 'sell',
        confidence: signal.confidence,
        durationMs: durationMs,
        expiresAt: Date.now() + durationMs,
        signalType: signal.type,
        quality: signal.quality || 'B'
      };

      // Send to backend
      const result = await this.botClient.processSignal(botSignal);

      this.executedSignals.set(signalId, now);
      this.stats.sent++;
      this.stats.executed++;

      console.log(`✅ [AutoSignalExecutor] Signal sent successfully to backend!`);

      // Notify listeners
      this.notifyListeners({
        type: 'signal_sent',
        signal: botSignal,
        result
      });

      // Call callback if provided
      if (callback) {
        callback({
          type: 'signal_executed',
          signal: botSignal
        });
      }

      // Clean up old signals from memory
      if (this.executedSignals.size > this.maxSignalMemory) {
        const entries = Array.from(this.executedSignals.entries());
        const toDelete = entries[0][0];
        this.executedSignals.delete(toDelete);
      }
    } catch (error) {
      console.error('[AutoSignalExecutor] ❌ Failed to send signal to bot:', error.message);
      this.stats.failed++;

      if (callback) {
        callback({
          type: 'signal_failed',
          error: error.message
        });
      }
    }
  }

  /**
   * Get simulated price data for a symbol
   * In production, this would fetch from your data source
   */
  getPriceData(symbol) {
    // Simulate price data with reasonable technical indicators
    // In production, integrate with your data provider (Binance, Coinbase, etc)
    
    const now = Date.now();
    const cacheKey = `${symbol}-${Math.floor(now / 10000)}`;

    if (this.priceDataCache.has(cacheKey)) {
      return this.priceDataCache.get(cacheKey);
    }

    // Generate realistic OHLCV data
    const priceData = [];
    let currentPrice = 45000 + Math.random() * 10000;

    for (let i = 0; i < 200; i++) {
      const volatility = 0.02;
      const change = (Math.random() - 0.5) * volatility * currentPrice;
      const high = currentPrice + change + Math.abs(Math.random() * volatility * currentPrice);
      const low = currentPrice + change - Math.abs(Math.random() * volatility * currentPrice);
      const close = low + Math.random() * (high - low);
      const volume = 1000 + Math.random() * 5000;

      priceData.push({
        open: currentPrice,
        high: Math.max(currentPrice, high),
        low: Math.min(currentPrice, low),
        close,
        volume
      });

      currentPrice = close;
    }

    this.priceDataCache.set(cacheKey, priceData);
    return priceData;
  }

  /**
   * Set symbols to trade
   */
  setSymbolsToTrade(symbols) {
    this.symbolsToTrade = symbols;
    console.log(`[AutoSignalExecutor] Updated symbols to trade:`, symbols);
  }

  /**
   * Set confidence threshold
   */
  setConfidenceThreshold(threshold) {
    this.confidenceThreshold = threshold;
    console.log(`[AutoSignalExecutor] Updated confidence threshold: ${(threshold * 100).toFixed(0)}%`);
  }

  /**
   * Set signal generation interval
   */
  setGenerationInterval(ms) {
    this.generationIntervalMs = ms;
    if (this.isEnabled) {
      this.stopGenerating();
      this.startGenerating();
    }
    console.log(`[AutoSignalExecutor] Updated generation interval: ${ms}ms`);
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      ...this.stats,
      isEnabled: this.isEnabled,
      trackedSignals: this.executedSignals.size,
      cooldownMs: this.signalCooldownMs
    };
  }

  /**
   * Register a listener for events
   */
  onSignalEvent(callback) {
    this.listeners.add(callback);
  }

  /**
   * Notify all listeners
   */
  notifyListeners(event) {
    this.listeners.forEach(callback => {
      try {
        callback(event);
      } catch (error) {
        console.error('[AutoSignalExecutor] Listener error:', error);
      }
    });
  }

  /**
   * Calculate adaptive duration based on confidence
   * Higher confidence = longer duration (scalp trading defaults: 15s-30s)
   */
  calculateAdaptiveDuration(confidence) {
    // Map confidence to duration: 50% → 15s, 75% → 20s, 90%+ → 30s
    if (confidence >= 0.9) return 30;
    if (confidence >= 0.75) return 20;
    if (confidence >= 0.6) return 15;
    return 15; // Minimum 15s for scalp trading
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.stats = {
      generated: 0,
      sent: 0,
      executed: 0,
      failed: 0,
      skipped: 0
    };
    console.log('[AutoSignalExecutor] Statistics reset');
  }
}

// Export singleton instance
export const autoSignalExecutor = new AutoSignalExecutor();