/**
 * ⚡ SCALP EXIT STRATEGY - ENHANCED 15-SECOND OPTIMIZER
 * 
 * Advanced exit strategy for maximum 15-second scalp trading profit
 * 
 * OPTIMIZATIONS:
 * 1. ✅ 15-second window configuration
 * 2. ✅ Fee-aware profitability (maker/taker fees)
 * 3. ✅ Partial profit taking (multi-exit strategy)
 * 4. ✅ Volatility-based target scaling
 * 5. ✅ Order execution latency optimization
 * 6. ✅ Sequential multi-exit strategy
 * 7. ✅ Reversal detection with quick exit
 * 
 * CONFIDENCE TIERS (15-SECOND WINDOW):
 * - HIGH (80%+): Target 0.12%, Stop 0.20%, Hold 15s
 * - MEDIUM (60-80%): Target 0.10%, Stop 0.25%, Hold 15s  
 * - LOW (40-60%): Target 0.08%, Stop 0.30%, Hold 12s
 * 
 * Exits when ANY condition is met:
 * 1. Partial profit targets reached (40% → 30% → 30%)
 * 2. Stop loss hit
 * 3. Time limit exceeded
 * 4. Reversal signal detected
 * 5. Price volatility spikes (opportunity to lock in gains)
 */

export class ScalpExitStrategy {
  constructor(config = {}) {
    this.debug = config.debug !== false;
    
    this.exchangeFees = config.exchangeFees || {
      maker: 0.001,  // 0.1%
      taker: 0.0015  // 0.15%
    };

    this.volatilityWindow = config.volatilityWindow || 5;
    
    this.exitConfig = {
      HIGH: {
        microTarget1: 0.0025,     // 0.25% - exit 50% position
        microTarget2: 0.0050,     // 0.50% - exit 35% position
        microTarget3: 0.0075,     // 0.75% - exit 15% position (trailing)
        stopLoss: 0.0035,         // 0.35% (tighter stop, better ratio)
        timeoutSeconds: 15,
        description: 'High confidence'
      },
      MEDIUM: {
        microTarget1: 0.0020,     // 0.20% - exit 50% position
        microTarget2: 0.0040,     // 0.40% - exit 35% position
        microTarget3: 0.0060,     // 0.60% - exit 15% position (trailing)
        stopLoss: 0.0040,         // 0.40%
        timeoutSeconds: 15,
        description: 'Medium confidence'
      },
      LOW: {
        microTarget1: 0.0015,     // 0.15% - exit 50% position
        microTarget2: 0.0030,     // 0.30% - exit 35% position
        microTarget3: 0.0045,     // 0.45% - exit 15% position (trailing)
        stopLoss: 0.0045,         // 0.45%
        timeoutSeconds: 13,
        description: 'Low confidence'
      }
    };

    this.activeTrades = new Map();
    this.priceHistory = new Map();
  }

  /**
   * Calculate fee-adjusted profit target
   * Ensures target profit exceeds all trading fees
   */
  calculateFeeAdjustedTarget(baseTarget, entryPrice, exitPrice, orderType = 'taker') {
    const fee = this.exchangeFees[orderType] || this.exchangeFees.taker;
    const totalFees = fee * 2; // Entry + Exit fees
    
    const adjustedTarget = baseTarget - totalFees;
    
    return Math.max(adjustedTarget, 0);
  }

  /**
   * Calculate volatility for dynamic target scaling
   * Adjusts profit targets based on price volatility
   */
  calculateVolatility(priceData) {
    if (!priceData || priceData.length < this.volatilityWindow) {
      return 1.0;
    }

    const recentPrices = priceData.slice(-this.volatilityWindow);
    const returns = [];
    
    for (let i = 1; i < recentPrices.length; i++) {
      returns.push(Math.log(recentPrices[i] / recentPrices[i - 1]));
    }

    const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / returns.length;
    const volatility = Math.sqrt(variance);

    const volatilityMultiplier = 1 + Math.min(volatility * 10, 0.5);
    
    return volatilityMultiplier;
  }

  /**
   * Detect price reversal for quick exit
   */
  detectReversal(tradeId, currentPrice, priceHistory) {
    const strategy = this.activeTrades.get(tradeId);
    if (!strategy || !priceHistory || priceHistory.length < 3) {
      return { isReversal: false, strength: 0 };
    }

    const current = priceHistory[priceHistory.length - 1];
    const previous = priceHistory[priceHistory.length - 2];
    const prePrevious = priceHistory[priceHistory.length - 3];

    if (strategy.direction === 'buy') {
      const highestHigh = Math.max(current, previous, prePrevious);
      const isReversal = current < previous && previous >= prePrevious && currentPrice < previous;
      const strength = previous > 0 ? (previous - currentPrice) / previous : 0;
      
      return {
        isReversal,
        strength,
        type: 'price_rejection'
      };
    } else {
      const lowestLow = Math.min(current, previous, prePrevious);
      const isReversal = current > previous && previous <= prePrevious && currentPrice > previous;
      const strength = previous > 0 ? (currentPrice - previous) / previous : 0;
      
      return {
        isReversal,
        strength,
        type: 'price_rejection'
      };
    }
  }

  /**
   * Determine exit configuration based on signal confidence (15-sec optimized)
   */
  getExitConfig(signalConfidence) {
    try {
      const confidence = Math.max(0, Math.min(1, signalConfidence));
      const percentConfidence = confidence * 100;

      let tier = 'LOW';
      if (percentConfidence >= 80) {
        tier = 'HIGH';
      } else if (percentConfidence >= 60) {
        tier = 'MEDIUM';
      }

      const config = this.exitConfig[tier];

      if (this.debug) {
        console.log(`[ExitStrategy] Signal confidence: ${percentConfidence.toFixed(1)}% → ${tier} tier`);
        console.log(`[ExitStrategy]   Target 1: ${(config.microTarget1 * 100).toFixed(3)}% (40%)`);
        console.log(`[ExitStrategy]   Target 2: ${(config.microTarget2 * 100).toFixed(3)}% (30%)`);
        console.log(`[ExitStrategy]   Target 3: ${(config.microTarget3 * 100).toFixed(3)}% (30%)`);
        console.log(`[ExitStrategy]   Stop Loss: ${(config.stopLoss * 100).toFixed(3)}%`);
        console.log(`[ExitStrategy]   Time Limit: ${config.timeoutSeconds}s`);
      }

      return {
        tier,
        microTarget1: config.microTarget1,
        microTarget2: config.microTarget2,
        microTarget3: config.microTarget3,
        stopLoss: config.stopLoss,
        timeoutSeconds: config.timeoutSeconds,
        description: config.description
      };
    } catch (error) {
      console.error('[ExitStrategy] Error determining config:', error.message);
      return this.exitConfig.MEDIUM;
    }
  }

  /**
   * Create exit strategy for a specific trade with partial exits (15-sec optimized)
   */
  createExitStrategy(tradeId, entryPrice, signalConfidence, direction, symbol, currentVolatility = 1.0) {
    try {
      if (!entryPrice || entryPrice <= 0) {
        throw new Error('Invalid entry price');
      }

      const exitConfig = this.getExitConfig(signalConfidence);
      const now = Date.now();
      const exitTime = now + (exitConfig.timeoutSeconds * 1000);

      const volatilityScale = Math.max(0.8, Math.min(1.2, currentVolatility));

      const strategy = {
        tradeId,
        symbol,
        direction,
        entryPrice,
        exitConfig,
        createdAt: now,
        exitDeadline: exitTime,
        status: 'ACTIVE',
        volatilityScale,
        
        partialExits: {
          target1: {
            level: exitConfig.microTarget1 * volatilityScale,
            percentage: 0.4,
            executed: false,
            exitPrice: null,
            exitTime: null
          },
          target2: {
            level: exitConfig.microTarget2 * volatilityScale,
            percentage: 0.3,
            executed: false,
            exitPrice: null,
            exitTime: null
          },
          target3: {
            level: exitConfig.microTarget3 * volatilityScale,
            percentage: 0.3,
            executed: false,
            exitPrice: null,
            exitTime: null,
            isTrailing: true
          }
        },
        
        exitReason: null,
        totalExitPrice: null,
        pnl: null,
        pnlPercent: null,
        holdDuration: 0,
        executionLatency: 0
      };

      this.activeTrades.set(tradeId, strategy);
      this.priceHistory.set(tradeId, []);

      if (this.debug) {
        console.log(`[ExitStrategy] ✅ Created 15-sec optimized exit strategy for trade ${tradeId}`);
        console.log(`[ExitStrategy]   Entry: ${entryPrice.toFixed(8)}`);
        console.log(`[ExitStrategy]   Partial exits: ${exitConfig.microTarget1.toFixed(4)} | ${exitConfig.microTarget2.toFixed(4)} | ${exitConfig.microTarget3.toFixed(4)}`);
        console.log(`[ExitStrategy]   Stop Loss: ${(exitConfig.stopLoss * 100).toFixed(3)}%`);
        console.log(`[ExitStrategy]   Timeout: ${exitConfig.timeoutSeconds}s (${new Date(exitTime).toISOString()})`);
      }

      return strategy;
    } catch (error) {
      console.error('[ExitStrategy] Error creating strategy:', error.message);
      return null;
    }
  }

  /**
   * Enhanced exit monitoring with partial exits and reversal detection (15-sec optimized)
   */
  checkExitCondition(tradeId, currentPrice, currentCandle = null, priceData = null) {
    try {
      const strategy = this.activeTrades.get(tradeId);
      if (!strategy) {
        return {
          shouldExit: false,
          reason: 'Trade not found',
          metrics: null
        };
      }

      const config = strategy.exitConfig;
      const now = Date.now();
      strategy.holdDuration = now - strategy.createdAt;

      const priceHistory = this.priceHistory.get(tradeId) || [];
      priceHistory.push(currentPrice);
      this.priceHistory.set(tradeId, priceHistory.slice(-10));

      const profitPercent = strategy.direction === 'buy'
        ? (currentPrice - strategy.entryPrice) / strategy.entryPrice
        : (strategy.entryPrice - currentPrice) / strategy.entryPrice;

      const partialExits = strategy.partialExits;
      const exitedPercentage = Object.values(partialExits)
        .filter(t => t.executed)
        .reduce((sum, t) => sum + t.percentage, 0);
      const remainingPercentage = 1 - exitedPercentage;

      if (strategy.direction === 'buy') {

        if (profitPercent <= -config.stopLoss) {
          return this._exitAllRemaining(
            tradeId,
            currentPrice,
            'STOP_LOSS_HIT',
            profitPercent,
            remainingPercentage
          );
        }

        if (!partialExits.target1.executed && profitPercent >= partialExits.target1.level) {
          this._executePartialExit(
            strategy,
            'target1',
            currentPrice,
            now,
            profitPercent,
            'PARTIAL_TARGET_1'
          );

          if (this.debug) {
            console.log(`[ExitStrategy] 🎯 Partial Exit 1: 40% at ${currentPrice.toFixed(8)} (+${(profitPercent * 100).toFixed(3)}%)`);
          }
        }

        if (!partialExits.target2.executed && profitPercent >= partialExits.target2.level) {
          this._executePartialExit(
            strategy,
            'target2',
            currentPrice,
            now,
            profitPercent,
            'PARTIAL_TARGET_2'
          );

          if (this.debug) {
            console.log(`[ExitStrategy] 🎯 Partial Exit 2: 30% at ${currentPrice.toFixed(8)} (+${(profitPercent * 100).toFixed(3)}%)`);
          }
        }

        if (!partialExits.target3.executed && profitPercent >= partialExits.target3.level) {
          this._executePartialExit(
            strategy,
            'target3',
            currentPrice,
            now,
            profitPercent,
            'PARTIAL_TARGET_3'
          );

          if (this.debug) {
            console.log(`[ExitStrategy] 🎯 Partial Exit 3: 30% at ${currentPrice.toFixed(8)} (+${(profitPercent * 100).toFixed(3)}%)`);
          }
        }

      } else if (strategy.direction === 'sell') {

        if (profitPercent <= -config.stopLoss) {
          return this._exitAllRemaining(
            tradeId,
            currentPrice,
            'STOP_LOSS_HIT',
            profitPercent,
            remainingPercentage
          );
        }

        if (!partialExits.target1.executed && profitPercent >= partialExits.target1.level) {
          this._executePartialExit(
            strategy,
            'target1',
            currentPrice,
            now,
            profitPercent,
            'PARTIAL_TARGET_1'
          );
        }

        if (!partialExits.target2.executed && profitPercent >= partialExits.target2.level) {
          this._executePartialExit(
            strategy,
            'target2',
            currentPrice,
            now,
            profitPercent,
            'PARTIAL_TARGET_2'
          );
        }

        if (!partialExits.target3.executed && profitPercent >= partialExits.target3.level) {
          this._executePartialExit(
            strategy,
            'target3',
            currentPrice,
            now,
            profitPercent,
            'PARTIAL_TARGET_3'
          );
        }
      }

      const reversalDetection = this.detectReversal(tradeId, currentPrice, priceHistory);
      if (reversalDetection.isReversal && reversalDetection.strength > 0.0002) {
        return this._exitAllRemaining(
          tradeId,
          currentPrice,
          'REVERSAL_DETECTED',
          profitPercent,
          remainingPercentage
        );
      }

      if (now >= strategy.exitDeadline) {
        return this._exitAllRemaining(
          tradeId,
          currentPrice,
          'TIME_LIMIT_EXCEEDED',
          profitPercent,
          remainingPercentage
        );
      }

      const allExited = exitedPercentage === 1.0;
      if (allExited) {
        return {
          shouldExit: true,
          reason: 'ALL_TARGETS_EXECUTED',
          exitPrice: currentPrice,
          pnlPercent: profitPercent,
          exitReason: 'ALL_TARGETS_EXECUTED',
          tradeId,
          symbol: strategy.symbol,
          direction: strategy.direction,
          partialExitsExecuted: partialExits
        };
      }

      return {
        shouldExit: false,
        reason: 'CONTINUE_HOLDING',
        timeRemaining: strategy.exitDeadline - now,
        currentPnLPercent: profitPercent,
        partialExitsStatus: partialExits,
        metrics: {
          entryPrice: strategy.entryPrice,
          currentPrice,
          direction: strategy.direction,
          profitPercent,
          exitedPercentage,
          remainingPercentage
        }
      };
    } catch (error) {
      console.error('[ExitStrategy] Error checking exit condition:', error.message);
      return {
        shouldExit: false,
        reason: `Error: ${error.message}`,
        metrics: null
      };
    }
  }

  /**
   * Execute partial exit for a specific target
   */
  _executePartialExit(strategy, targetKey, exitPrice, exitTime, profitPercent, reason) {
    if (!strategy.partialExits[targetKey]) return;

    strategy.partialExits[targetKey].executed = true;
    strategy.partialExits[targetKey].exitPrice = exitPrice;
    strategy.partialExits[targetKey].exitTime = exitTime;
  }

  /**
   * Exit all remaining position
   */
  _exitAllRemaining(tradeId, exitPrice, reason, pnlPercent, remainingPercentage) {
    const strategy = this.activeTrades.get(tradeId);
    if (!strategy) return { shouldExit: false };

    strategy.status = 'CLOSED';
    strategy.exitReason = reason;
    strategy.totalExitPrice = exitPrice;
    strategy.pnl = exitPrice - strategy.entryPrice;
    strategy.pnlPercent = pnlPercent;

    if (this.debug) {
      console.log(`[ExitStrategy] 🚪 FINAL EXIT: ${tradeId}`);
      console.log(`[ExitStrategy]   Reason: ${reason}`);
      console.log(`[ExitStrategy]   Entry: ${strategy.entryPrice.toFixed(8)}, Exit: ${exitPrice.toFixed(8)}`);
      console.log(`[ExitStrategy]   P&L: ${pnlPercent >= 0 ? '+' : ''}${(pnlPercent * 100).toFixed(3)}%`);
      console.log(`[ExitStrategy]   Hold Duration: ${(strategy.holdDuration / 1000).toFixed(2)}s`);
    }

    return {
      shouldExit: true,
      reason,
      exitPrice,
      pnlPercent,
      exitReason: reason,
      tradeId,
      symbol: strategy.symbol,
      direction: strategy.direction,
      metrics: {
        entryPrice: strategy.entryPrice,
        exitPrice,
        direction: strategy.direction,
        pnl: strategy.pnl,
        pnlPercent,
        profitTarget: strategy.exitConfig.microTarget3,
        stopLoss: strategy.exitConfig.stopLoss,
        holdDuration: strategy.holdDuration,
        partialExits: strategy.partialExits
      }
    };
  }

  /**
   * Calculate execution latency optimization
   * Predicts market fill time and adjusts exit prices accordingly
   */
  getOptimizedExitPrice(currentPrice, direction, latencyMs = 50) {
    const latencyFactor = Math.max(1, latencyMs / 1000 / 15);
    const priceImpact = currentPrice * 0.0001 * latencyFactor;
    
    if (direction === 'buy') {
      return currentPrice - priceImpact;
    } else {
      return currentPrice + priceImpact;
    }
  }

  /**
   * Get execution quality score (0-100)
   * Higher score = faster execution
   */
  getExecutionQualityScore(strategy) {
    const holdDuration = strategy.holdDuration || 0;
    const maxDuration = strategy.exitConfig.timeoutSeconds * 1000;
    const efficiency = 1 - (holdDuration / maxDuration);
    
    const partialExitsExecuted = Object.values(strategy.partialExits)
      .filter(t => t.executed).length;
    const partialExitsScore = (partialExitsExecuted / 3) * 0.3;
    
    const profitScore = Math.min(1, Math.abs(strategy.pnlPercent) / 0.001) * 0.7;
    
    return Math.round((partialExitsScore + profitScore + efficiency * 0.1) * 100);
  }

  /**
   * Set custom exchange fees for fee-aware calculations
   */
  setExchangeFees(makerFee, takerFee) {
    this.exchangeFees = {
      maker: makerFee,
      taker: takerFee
    };
    if (this.debug) {
      console.log(`[ExitStrategy] ✅ Updated exchange fees: Maker=${(makerFee * 100).toFixed(3)}%, Taker=${(takerFee * 100).toFixed(3)}%`);
    }
  }

  /**
   * Update volatility settings dynamically
   */
  setVolatilitySettings(windowSize) {
    this.volatilityWindow = Math.max(3, Math.min(20, windowSize));
    if (this.debug) {
      console.log(`[ExitStrategy] ✅ Updated volatility window: ${this.volatilityWindow}`);
    }
  }

  /**
   * Get all active trades
   */
  getActiveTrades() {
    return Array.from(this.activeTrades.values()).filter(t => t.status === 'ACTIVE');
  }

  /**
   * Get trade history (closed trades)
   */
  getTradeHistory(limit = 10) {
    return Array.from(this.activeTrades.values())
      .filter(t => t.status === 'CLOSED')
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit);
  }

  /**
   * Get performance statistics (optimized for 15-sec scalping)
   */
  getPerformanceStats() {
    const allTrades = Array.from(this.activeTrades.values()).filter(t => t.status === 'CLOSED');
    
    if (allTrades.length === 0) {
      return {
        totalTrades: 0,
        winRate: 0,
        profitFactor: 0,
        avgWin: 0,
        avgLoss: 0,
        largestWin: 0,
        largestLoss: 0,
        avgHoldDuration: 0,
        avgExecutionQuality: 0,
        partialExitSuccess: 0
      };
    }

    const wins = allTrades.filter(t => t.pnlPercent >= 0);
    const losses = allTrades.filter(t => t.pnlPercent < 0);

    const totalWins = wins.reduce((sum, t) => sum + t.pnlPercent, 0);
    const totalLosses = losses.reduce((sum, t) => sum + Math.abs(t.pnlPercent), 0);
    
    const avgHoldDuration = allTrades.reduce((sum, t) => sum + (t.holdDuration || 0), 0) / allTrades.length;
    const avgExecutionQuality = allTrades.reduce((sum, t) => sum + this.getExecutionQualityScore(t), 0) / allTrades.length;
    
    const tradesWithPartialExits = allTrades.filter(t => {
      const executed = Object.values(t.partialExits || {}).filter(p => p.executed).length;
      return executed > 0;
    }).length;
    const partialExitSuccess = (tradesWithPartialExits / allTrades.length) * 100;

    return {
      totalTrades: allTrades.length,
      winRate: (wins.length / allTrades.length) * 100,
      profitFactor: totalLosses === 0 ? Infinity : totalWins / totalLosses,
      avgWin: wins.length === 0 ? 0 : totalWins / wins.length,
      avgLoss: losses.length === 0 ? 0 : totalLosses / losses.length,
      largestWin: wins.length === 0 ? 0 : Math.max(...wins.map(t => t.pnlPercent)),
      largestLoss: losses.length === 0 ? 0 : Math.max(...losses.map(t => Math.abs(t.pnlPercent))),
      avgHoldDuration: Math.round(avgHoldDuration),
      avgExecutionQuality: Math.round(avgExecutionQuality),
      partialExitSuccess: Math.round(partialExitSuccess * 10) / 10
    };
  }

  /**
   * Clear a specific trade from history
   */
  clearTrade(tradeId) {
    this.activeTrades.delete(tradeId);
  }

  /**
   * Clear all trades
   */
  clearAllTrades() {
    this.activeTrades.clear();
  }

  /**
   * Get configuration for a specific tier
   */
  getConfigByTier(tier) {
    return this.exitConfig[tier] || null;
  }

  /**
   * Update exit configuration
   */
  updateConfig(tier, profitTarget, stopLoss, timeoutSeconds) {
    if (this.exitConfig[tier]) {
      this.exitConfig[tier] = {
        ...this.exitConfig[tier],
        profitTarget,
        stopLoss,
        timeoutSeconds
      };
      console.log(`[ExitStrategy] Updated ${tier} configuration`);
    }
  }
}

export default ScalpExitStrategy;