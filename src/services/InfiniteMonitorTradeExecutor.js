/**
 * ⚡ INFINITE MONITOR TRADE EXECUTOR ⚡
 * 
 * Handles trade execution and result tracking
 * Links signals to actual P&L outcomes
 * Profile-aware: separate trades per trading profile
 * 
 * Features:
 * - Real-time price updates via WebSocket subscriptions
 * - Fallback polling for stale prices (500ms interval)
 * - Immediate close on stop loss / take profit
 * - Timeframe-based close with fresh market prices
 */

import axios from 'axios';
import { getSignalLogger } from './InfiniteMonitorSignalLogger';
import { getSelectedProfile } from './MultiTimeframeSettingsProvider';
import { optimizedMarketDataService } from './OptimizedMarketDataService';

const TIMEFRAME_TO_MINUTES = {
  '1m': 1,
  '3m': 3,
  '5m': 5,
  '15m': 15,
  '30m': 30,
  '1h': 60,
  '4h': 240
};

export class InfiniteMonitorTradeExecutor {
  constructor(profileId = null) {
    this.currentProfile = profileId || (typeof window !== 'undefined' ? getSelectedProfile() : 'SCALP');
    this.signalLogger = getSignalLogger(this.currentProfile);
    this.openTrades = new Map();
    this.exitPrices = new Map();
    this.priceSubscriptions = new Map();
    this.lastPriceUpdate = new Map();
    this.currentTimeframe = '1m';
    
    this.stalePriceThresholdMs = 2000;
    this.fallbackPollerIntervalMs = 500;
    this.fallbackPollerTimeoutMs = 1000;
    
    this.setupSignalListener();
    this.setupCloseCheckInterval();
    this.startFallbackPricePoller();
    console.log(`✅ [TradeExecutor] Initialized for profile: ${this.currentProfile}`);
  }

  setProfile(profileId) {
    this.currentProfile = profileId;
    this.signalLogger = getSignalLogger(profileId);
    this.openTrades.clear();
    this.exitPrices.clear();
    this.lastPriceUpdate.clear();
    for (const unsubscribe of this.priceSubscriptions.values()) {
      unsubscribe();
    }
    this.priceSubscriptions.clear();
    console.log(`🔄 [TradeExecutor] Switched to profile: ${profileId}`);
  }

  destroy() {
    this.removeSignalListener();
    this.closeAllTrades();
    this.openTrades.clear();
    this.exitPrices.clear();
    this.lastPriceUpdate.clear();
    for (const unsubscribe of this.priceSubscriptions.values()) {
      unsubscribe();
    }
    this.priceSubscriptions.clear();
    console.log(`🧹 [TradeExecutor] Cleaned up and destroyed`);
  }

  setCurrentTimeframe(timeframe) {
    this.currentTimeframe = timeframe;
    console.log(`📌 [TradeExecutor] Timeframe set to: ${timeframe}`);
  }

  setupSignalListener() {
    if (typeof window === 'undefined') return;

    this.signalHandler = async (event) => {
      const signal = event.detail;
      await this.executeSignal(signal);
    };

    window.addEventListener('infinite-monitor-signal', this.signalHandler);
    console.log('📡 [TradeExecutor] Signal listener registered');
  }

  removeSignalListener() {
    if (typeof window === 'undefined' || !this.signalHandler) return;
    window.removeEventListener('infinite-monitor-signal', this.signalHandler);
    console.log('📡 [TradeExecutor] Signal listener unregistered');
  }

  setupCloseCheckInterval() {
    if (typeof window === 'undefined') return;

    setInterval(() => {
      this.checkTimeframeExpiry();
    }, 1000);
  }

  startFallbackPricePoller() {
    if (typeof window === 'undefined') return;

    setInterval(() => {
      for (const [tradeId, trade] of this.openTrades.entries()) {
        const lastUpdate = this.lastPriceUpdate.get(tradeId) || trade.entryTime;
        const staleDurationMs = Date.now() - lastUpdate;

        if (staleDurationMs > this.stalePriceThresholdMs) {
          this.fetchCurrentPriceForTrade(tradeId, trade);
        }
      }
    }, this.fallbackPollerIntervalMs);
  }

  async fetchCurrentPriceForTrade(tradeId, trade) {
    try {
      const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';
      const preferredExchange = optimizedMarketDataService.preferredExchange || 'binance';
      const response = await axios.post(
        `${backendUrl}/api/market-data/ticker`,
        { symbol: trade.symbol, exchange: preferredExchange },
        { timeout: this.fallbackPollerTimeoutMs }
      );

      if (response.data?.success && response.data?.data?.lastPrice) {
        const newPrice = response.data.data.lastPrice;
        const oldPrice = trade.currentPrice;
        trade.currentPrice = newPrice;
        this.lastPriceUpdate.set(tradeId, Date.now());

        const priceChanged = Math.abs(newPrice - oldPrice) > 0.0001;
        if (priceChanged) {
          console.log(`🔄 [Fallback Poller] ${trade.symbol}: ${oldPrice} → ${newPrice}`);
        }
      }
    } catch (err) {
      if (err.code !== 'ECONNABORTED') {
        console.warn(`⚠️ [Fallback Poller] Failed to fetch ${trade.symbol}: ${err.message}`);
      }
    }
  }

  checkTimeframeExpiry() {
    const timeframeMinutes = TIMEFRAME_TO_MINUTES[this.currentTimeframe] || 1;
    const holdTimeMs = timeframeMinutes * 60 * 1000;

    for (const [tradeId, trade] of this.openTrades.entries()) {
      const elapsed = Date.now() - trade.entryTime;
      
      if (elapsed >= holdTimeMs) {
        const exitPrice = trade.currentPrice;
        const lastUpdate = this.lastPriceUpdate.get(tradeId) || trade.entryTime;
        const staleDurationMs = Date.now() - lastUpdate;
        const priceSource = staleDurationMs < this.stalePriceThresholdMs
          ? '📡 [Subscription]'
          : '🔄 [Fallback Poller]';
        
        const pnl = trade.direction === 'BUY'
          ? ((exitPrice - trade.entryPrice) / trade.entryPrice) * 100
          : ((trade.entryPrice - exitPrice) / trade.entryPrice) * 100;
        
        const outcome = pnl >= 0 ? 'win' : 'loss';
        
        console.log(`⏱️ [Timeframe Expiry] ${trade.symbol} ${priceSource}`, {
          timeframe: this.currentTimeframe,
          exitPrice,
          pnl: pnl.toFixed(4) + '%',
          outcome
        });
        this.closeTradeWithResult(tradeId, exitPrice, outcome);
      }
    }
  }

  async executeSignal(signal) {
    try {
      if (!signal || !signal.symbol || !signal.direction) {
        console.warn(`⚠️ [TradeExecutor] Invalid signal - missing required properties:`, signal);
        return;
      }

      const tradeId = `trade_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const executionTime = Date.now();
      
      const currentData = await optimizedMarketDataService.getCurrentDataOptimized(signal.symbol);
      const executionPrice = currentData?.price || signal.entryPrice || 0;
      
      const tradeData = {
        tradeId,
        symbol: signal.symbol,
        direction: signal.direction,
        entryPrice: executionPrice,
        entryTime: executionTime,
        confidence: signal.confidence || 0,
        strategyParameters: signal.strategyParameters,
        originalSignal: signal,
        currentPrice: executionPrice
      };

      this.openTrades.set(tradeId, tradeData);

      if (!this.priceSubscriptions.has(signal.symbol)) {
        let updateCount = 0;
        const unsubscribe = optimizedMarketDataService.subscribe(signal.symbol, (data) => {
          updateCount++;
          this.exitPrices.set(signal.symbol, data.price);
          for (const [tradeId, trade] of this.openTrades.entries()) {
            if (trade.symbol === signal.symbol) {
              trade.currentPrice = data.price;
              this.lastPriceUpdate.set(tradeId, Date.now());
              if (updateCount === 1) {
                console.log(`📡 [Subscription] ACTIVE for ${signal.symbol}: received first update @ ${data.price}`);
              }
            }
          }
        });
        this.priceSubscriptions.set(signal.symbol, unsubscribe);
        console.log(`📡 [Subscription] Connected to ${signal.symbol} price updates`);
      }

      console.log(`📈 [TradeExecutor] Trade executed:`, {
        tradeId,
        symbol: signal.symbol,
        direction: signal.direction,
        executionPrice,
        executionTime: new Date(executionTime).toISOString()
      });
    } catch (err) {
      console.error('[TradeExecutor] Signal execution failed:', err);
    }
  }

  updatePrice(symbol, price) {
    this.exitPrices.set(symbol, price);

    for (const [tradeId, trade] of this.openTrades.entries()) {
      if (trade.symbol !== symbol) continue;

      const exitPrice = price;

      if (trade.strategyParameters && trade.strategyParameters.type === 'ProScalper') {
        const { stopLoss, takeProfit } = trade.strategyParameters;

        if (trade.direction === 'BUY') {
          if (stopLoss && exitPrice <= stopLoss) {
            this.closeTradeWithResult(tradeId, exitPrice, 'loss');
            continue;
          }
          if (takeProfit && exitPrice >= takeProfit) {
            this.closeTradeWithResult(tradeId, exitPrice, 'win');
            continue;
          }
        } else {
          if (stopLoss && exitPrice >= stopLoss) {
            this.closeTradeWithResult(tradeId, exitPrice, 'loss');
            continue;
          }
          if (takeProfit && exitPrice <= takeProfit) {
            this.closeTradeWithResult(tradeId, exitPrice, 'win');
            continue;
          }
        }
      }
    }
  }

  closeTradeWithResult(tradeId, exitPrice, outcome) {
    const trade = this.openTrades.get(tradeId);
    if (!trade) return;

    const entryPrice = trade.entryPrice;
    const pnl = entryPrice > 0
      ? (trade.direction === 'BUY'
          ? ((exitPrice - entryPrice) / entryPrice) * 100
          : ((entryPrice - exitPrice) / entryPrice) * 100)
      : 0;

    const result = {
      outcome,
      entryPrice,
      exitPrice,
      exitTime: Date.now(),
      pnl: pnl >= 0 ? pnl : 0,
      loss: pnl < 0 ? Math.abs(pnl) : 0,
      holdTime: Date.now() - trade.entryTime,
      confidence: trade.confidence
    };

    const lastUpdate = this.lastPriceUpdate.get(tradeId) || trade.entryTime;
    const priceSource = (Date.now() - lastUpdate) < this.stalePriceThresholdMs
      ? '📡 [Subscription]'
      : '🔄 [Fallback Poller]';

    const signalHash = this.signalLogger.generateSignalHash(trade.originalSignal);
    const signalRecord = this.signalLogger.signals.find(s => 
      this.signalLogger.generateSignalHash(s) === signalHash
    );

    if (signalRecord) {
      this.signalLogger.recordResult(signalRecord.id, result);
      console.log(`✅ [TradeExecutor] Trade closed: ${trade.symbol} ${priceSource}`, {
        outcome,
        pnl: pnl.toFixed(4) + '%',
        entry: entryPrice,
        exit: exitPrice,
        holdTime: Math.round((Date.now() - trade.entryTime) / 1000) + 's'
      });
    } else {
      console.warn(`⚠️ [TradeExecutor] Signal not found in logger for trade ${tradeId}`);
    }

    this.openTrades.delete(tradeId);
    this.lastPriceUpdate.delete(tradeId);
  }

  getOpenTrades() {
    return Array.from(this.openTrades.values());
  }

  closeAllTrades() {
    for (const [tradeId, trade] of this.openTrades.entries()) {
      const currentPrice = trade.currentPrice;
      this.closeTradeWithResult(tradeId, currentPrice, 'loss');
    }
  }

  getTradeStats() {
    const stats = this.signalLogger.getStatistics();
    return {
      ...stats,
      openTrades: this.openTrades.size,
      totalOpenValue: Array.from(this.openTrades.values()).reduce((sum, t) => sum + t.entryPrice, 0)
    };
  }
}

const executorInstances = new Map();

export function getTradeExecutor(profileId = null) {
  const profile = profileId || (typeof window !== 'undefined' ? getSelectedProfile() : 'SCALP');
  
  if (!executorInstances.has(profile)) {
    executorInstances.set(profile, new InfiniteMonitorTradeExecutor(profile));
  }
  return executorInstances.get(profile);
}
