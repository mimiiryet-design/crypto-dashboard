// SmartSignalFilterV2.js
// PHASE 2: Real-Time Performance Weighting & Momentum Enhancement
// Enhanced features:
// - Bayesian performance weighting with 3x recency bias for recent trades
// - Improved momentum detection combining volume acceleration + price action
// - Exchange-specific performance tracking
// - Time-of-day filtering for low-liquidity periods
// - Dynamic confidence adjustment based on market conditions

class SmartSignalFilterV2 {
  constructor() {
    // ============ PHASE 1: Core Components (inherited) ============
    this.sessionStats = new Map(); // symbol -> detailed stats
    this.globalStats = {
      total_trades: 0,
      total_wins: 0,
      consecutive_losses: 0,
      last_trade_time: null,
      is_circuit_broken: false,
      break_reason: null
    };
    
    this.confidenceTiers = {
      ELITE: { min: 0.90, max: 1.0, label: 'Elite', emoji: '🔥', maxDrawdown: 3 },
      HIGH: { min: 0.80, max: 0.90, label: 'High', emoji: '⚡', maxDrawdown: 2 },
      MEDIUM: { min: 0.75, max: 0.80, label: 'Medium', emoji: '✓', maxDrawdown: 1 },
      CAUTION: { min: 0.65, max: 0.75, label: 'Caution', emoji: '⚠️', maxDrawdown: 0 },
      LOW: { min: 0, max: 0.65, label: 'Low', emoji: '❌', maxDrawdown: -1 }
    };
    
    this.volumeHistory = new Map();
    this.maxVolumeHistory = 20;

    // ============ PHASE 2: Bayesian Performance Weighting ============
    // Trade history with timestamps for recency weighting
    this.tradeHistory = new Map(); // symbol -> { timestamp, won, exchange, timeOfDay }[]
    this.maxTradeHistory = 50; // Keep last 50 trades per symbol
    this.recencyWeightMultiplier = 3; // Recent trades weighted 3x
    this.recencyWindow = 24 * 60 * 60 * 1000; // 24 hours
    
    // ============ PHASE 2: Exchange-Specific Tracking ============
    this.exchangePerformance = new Map(); // exchange -> { wins, losses, symbols: {} }
    this.symbolExchangeMap = new Map(); // symbol -> exchange (from signal metadata)
    
    // ============ PHASE 2: Momentum Detection Enhancement ============
    this.priceHistory = new Map(); // symbol -> { price, timestamp }[]
    this.maxPriceHistory = 30;
    this.momentumThresholds = {
      strongUpMomentum: 0.02, // 2% price increase
      strongDownMomentum: -0.02,
      volumeAcceleration: 1.5 // 1.5x normal volume
    };
    
    // ============ PHASE 2: Time-of-Day Filtering ============
    this.lowLiquidityHours = [0, 1, 2, 3, 4, 5]; // UTC hours: 00:00-05:59
    this.liquidityPenalty = 0.05; // 5% confidence reduction during low liquidity (reduced from 15% to avoid blocking valid signals)
    
    // ============ PHASE 2: Market Regime Detection ============
    this.marketRegimes = new Map(); // Global market condition tracking
    this.volatilityThreshold = 0.02; // 2% moves = high volatility
  }

  /**
   * Get or initialize symbol stats
   */
  getSessionStats(symbol) {
    if (!this.sessionStats.has(symbol)) {
      this.sessionStats.set(symbol, {
        wins: 0,
        losses: 0,
        consecutive_losses: 0,
        last_trade_time: null,
        signals_passed: 0,
        signals_blocked: 0,
        performance_tier: 'MEDIUM',
        bayesianWinRate: 0.5, // Start neutral
        exchangeConsensus: [],
        lastPriceAction: null
      });
    }
    return this.sessionStats.get(symbol);
  }

  // ============ PHASE 2: Bayesian Performance Weighting ============
  /**
   * Calculate Bayesian win rate with recency bias (recent trades weighted 3x)
   * Formula: Weighted Win Rate = (Recent Wins × 3 + Older Wins) / (Recent Trades × 3 + Older Trades)
   */
  calculateBayesianWinRate(symbol) {
    if (!this.tradeHistory.has(symbol)) {
      return 0.5; // Prior: neutral
    }

    const trades = this.tradeHistory.get(symbol);
    if (trades.length === 0) return 0.5;

    const now = Date.now();
    const recencyThreshold = now - this.recencyWindow;
    
    let recentWins = 0, recentTotal = 0;
    let olderWins = 0, olderTotal = 0;

    trades.forEach(trade => {
      if (trade.timestamp > recencyThreshold) {
        recentWins += trade.won ? 1 : 0;
        recentTotal += 1;
      } else {
        olderWins += trade.won ? 1 : 0;
        olderTotal += 1;
      }
    });

    // Bayesian formula with recency weight
    const recentWeight = this.recencyWeightMultiplier;
    const totalWeight = recentTotal * recentWeight + olderTotal;
    const bayesianRate = totalWeight > 0 
      ? (recentWins * recentWeight + olderWins) / totalWeight
      : 0.5;

    return Math.min(Math.max(bayesianRate, 0.1), 0.9); // Clamp [0.1, 0.9]
  }

  /**
   * Record trade outcome with exchange metadata for Phase 2 learning
   */
  recordTradeOutcome(symbol, won, metadata = {}) {
    const stats = this.getSessionStats(symbol);
    const now = Date.now();
    const exchange = metadata.exchange || 'unknown';

    // ============ Phase 1 Logic ============
    if (won) {
      stats.wins += 1;
      stats.consecutive_losses = 0;
      this.globalStats.total_wins += 1;
      this.globalStats.consecutive_losses = 0;
    } else {
      stats.losses += 1;
      stats.consecutive_losses += 1;
      this.globalStats.consecutive_losses += 1;
    }

    this.globalStats.total_trades += 1;
    this.globalStats.last_trade_time = now;
    stats.last_trade_time = now;

    // ============ Phase 2: Track in trade history ============
    if (!this.tradeHistory.has(symbol)) {
      this.tradeHistory.set(symbol, []);
    }
    
    const history = this.tradeHistory.get(symbol);
    history.push({
      timestamp: now,
      won,
      exchange,
      timeOfDay: new Date(now).getUTCHours()
    });

    // Keep only recent trades
    if (history.length > this.maxTradeHistory) {
      history.shift();
    }

    // ============ Phase 2: Update exchange performance ============
    this.updateExchangePerformance(symbol, exchange, won);

    // ============ Phase 2: Update Bayesian win rate ============
    stats.bayesianWinRate = this.calculateBayesianWinRate(symbol);

    // Update performance tier
    this.updatePerformanceTier(symbol);
    this.checkCircuitBreaker();

    const bayesianStr = (stats.bayesianWinRate * 100).toFixed(1);
    console.log(
      `[SmartSignalFilterV2] ${symbol}: W${stats.wins}/L${stats.losses} | ` +
      `Bayesian: ${bayesianStr}% | Exchange: ${exchange} | ` +
      `Global: ${this.globalStats.total_wins}/${this.globalStats.total_trades}`
    );
  }

  // ============ PHASE 2: Exchange-Specific Performance ============
  /**
   * Update exchange-specific performance tracking
   */
  updateExchangePerformance(symbol, exchange, won) {
    if (!this.exchangePerformance.has(exchange)) {
      this.exchangePerformance.set(exchange, {
        wins: 0,
        losses: 0,
        symbols: new Map()
      });
    }

    const exchangeStats = this.exchangePerformance.get(exchange);
    exchangeStats[won ? 'wins' : 'losses'] += 1;

    // Track per-symbol performance on this exchange
    if (!exchangeStats.symbols.has(symbol)) {
      exchangeStats.symbols.set(symbol, { wins: 0, losses: 0 });
    }
    
    const symbolStats = exchangeStats.symbols.get(symbol);
    symbolStats[won ? 'wins' : 'losses'] += 1;

    // Update symbol->exchange mapping
    this.symbolExchangeMap.set(symbol, exchange);
  }

  /**
   * Get exchange-specific win rate for a symbol
   */
  getExchangeSpecificWinRate(symbol) {
    const exchange = this.symbolExchangeMap.get(symbol) || 'unknown';
    if (!this.exchangePerformance.has(exchange)) {
      return 0.5; // Neutral if no data
    }

    const exchangeStats = this.exchangePerformance.get(exchange);
    if (!exchangeStats.symbols.has(symbol)) {
      return 0.5;
    }

    const symbolStats = exchangeStats.symbols.get(symbol);
    const total = symbolStats.wins + symbolStats.losses;
    return total > 0 ? symbolStats.wins / total : 0.5;
  }

  /**
   * Get exchange consensus (how this exchange performs overall)
   */
  getExchangeConsensus(exchange) {
    if (!this.exchangePerformance.has(exchange)) {
      return { consensus: 0.5, dataPoints: 0 };
    }

    const stats = this.exchangePerformance.get(exchange);
    const total = stats.wins + stats.losses;
    return {
      consensus: total > 0 ? stats.wins / total : 0.5,
      dataPoints: total
    };
  }

  // ============ PHASE 2: Enhanced Momentum Detection ============
  /**
   * Update price history for momentum calculation
   */
  updatePriceHistory(symbol, price) {
    if (!this.priceHistory.has(symbol)) {
      this.priceHistory.set(symbol, []);
    }

    const history = this.priceHistory.get(symbol);
    const now = Date.now();

    history.push({ price, timestamp: now });

    // Keep only recent history
    if (history.length > this.maxPriceHistory) {
      history.shift();
    }
  }

  /**
   * Calculate price momentum (recent price change %)
   */
  calculatePriceMomentum(symbol) {
    if (!this.priceHistory.has(symbol) || this.priceHistory.get(symbol).length < 3) {
      return { momentum: 0, strength: 'none' };
    }

    const history = this.priceHistory.get(symbol);
    const oldest = history[0].price;
    const newest = history[history.length - 1].price;
    const momentum = (newest - oldest) / oldest;

    let strength = 'none';
    if (Math.abs(momentum) > this.momentumThresholds.strongUpMomentum) {
      strength = momentum > 0 ? 'strongUp' : 'strongDown';
    } else if (Math.abs(momentum) > 0.01) {
      strength = momentum > 0 ? 'uptrend' : 'downtrend';
    }

    return { momentum, strength };
  }

  /**
   * Detect volume acceleration combined with price action
   */
  detectMomentumConfluence(symbol, signal) {
    // Get price momentum
    const { momentum: priceMomentum, strength: priceStrength } = this.calculatePriceMomentum(symbol);
    
    // Get volume acceleration (from signal or stored history)
    const volumeAccel = this.calculateVolumeAcceleration(symbol);
    
    // Confluence = both agree on direction
    let confluenceBoost = 0;
    
    if (priceStrength !== 'none' && volumeAccel > this.momentumThresholds.volumeAcceleration) {
      // Both price and volume aligned
      if (signal.direction === 'buy' && priceStrength.includes('Up')) {
        confluenceBoost = 0.08; // +8% confidence
      } else if (signal.direction === 'sell' && priceStrength.includes('Down')) {
        confluenceBoost = 0.08;
      } else if (priceStrength !== 'none') {
        confluenceBoost = 0.03; // Partial alignment
      }
    }

    return {
      priceMomentum,
      priceStrength,
      volumeAccel,
      confluenceBoost
    };
  }

  /**
   * Calculate volume acceleration ratio
   */
  calculateVolumeAcceleration(symbol) {
    if (!this.volumeHistory.has(symbol) || this.volumeHistory.get(symbol).volumes.length < 2) {
      return 1.0; // No acceleration data
    }

    const history = this.volumeHistory.get(symbol);
    const volumes = history.volumes;
    
    if (volumes.length < 3) return 1.0;

    const recent = volumes.slice(-5).reduce((a, b) => a + b, 0) / 5;
    const older = volumes.slice(-10, -5).reduce((a, b) => a + b, 0) / 5;
    
    return older > 0 ? recent / older : 1.0;
  }

  // ============ PHASE 2: Time-of-Day Filtering ============
  /**
   * Apply liquidity penalty for low-volume trading hours
   */
  getLiquidityAdjustment() {
    const now = new Date();
    const utcHour = now.getUTCHours();
    
    if (this.lowLiquidityHours.includes(utcHour)) {
      return {
        penalty: this.liquidityPenalty,
        reason: `Low liquidity hour: ${String(utcHour).padStart(2, '0')}:00 UTC`
      };
    }
    
    return { penalty: 0, reason: 'Normal liquidity hours' };
  }

  /**
   * Get time-of-day trading statistics (which hours are most profitable)
   */
  getTimeOfDayStats(symbol) {
    if (!this.tradeHistory.has(symbol)) {
      return {};
    }

    const trades = this.tradeHistory.get(symbol);
    const hourStats = {};

    trades.forEach(trade => {
      const hour = trade.timeOfDay;
      if (!hourStats[hour]) {
        hourStats[hour] = { wins: 0, losses: 0 };
      }
      hourStats[hour][trade.won ? 'wins' : 'losses'] += 1;
    });

    // Calculate win rates by hour
    const timeStats = {};
    Object.entries(hourStats).forEach(([hour, stats]) => {
      const total = stats.wins + stats.losses;
      timeStats[hour] = {
        winRate: total > 0 ? stats.wins / total : 0.5,
        trades: total,
        wins: stats.wins
      };
    });

    return timeStats;
  }

  // ============ PHASE 2: Dynamic Confidence Adjustment ============
  /**
   * Calculate final confidence with all Phase 2 adjustments
   */
  calculateAdjustedConfidence(baseConfidence, symbol, signal = {}) {
    let adjustment = 0;
    const adjustments = [];

    // 1. Bayesian performance weighting (FIXED: Much softer adjustment to maintain signals over time)
    const stats = this.getSessionStats(symbol);
    const bayesianRate = stats.bayesianWinRate || 0.5;
    // FIXED: Reduced from ±15% to ±8% - early losses won't tank confidence as badly
    const bayesianAdj = (bayesianRate - 0.5) * 0.08;
    adjustment += bayesianAdj;
    adjustments.push({ name: 'Bayesian', value: bayesianAdj });

    // 2. Exchange-specific performance (FIXED: Also softened)
    const exchangeWinRate = this.getExchangeSpecificWinRate(symbol);
    // FIXED: Reduced from ±10% to ±5% 
    const exchangeAdj = (exchangeWinRate - 0.5) * 0.05;
    adjustment += exchangeAdj;
    adjustments.push({ name: 'Exchange', value: exchangeAdj });

    // 3. Momentum confluence
    let momentumBoost = 0;
    if (signal && signal.direction) {
      const { confluenceBoost } = this.detectMomentumConfluence(symbol, signal);
      // Slightly reduced to balance with softer performance penalties
      momentumBoost = confluenceBoost * 1.0;
      adjustment += momentumBoost;
      adjustments.push({ name: 'Momentum', value: momentumBoost });
    }

    // 4. Time-of-day liquidity adjustment (FIXED: Very minimal penalty)
    const { penalty } = this.getLiquidityAdjustment();
    // FIXED: Reduced from 40% to 20% of penalty - liquidity shouldn't kill good signals
    adjustment -= (penalty * 0.2);
    adjustments.push({ name: 'Liquidity', value: -(penalty * 0.2) });

    // ENHANCED: Allow confidence to reach full spectrum with recovery mechanism
    const finalConfidence = Math.max(0.1, Math.min(0.99, baseConfidence + adjustment));

    return {
      baseConfidence,
      adjustment,
      finalConfidence,
      adjustments,
      penalty
    };
  }

  // ============ Inherited Phase 1 Methods ============

  /**
   * Update performance tier based on Bayesian win rate
   */
  updatePerformanceTier(symbol) {
    const stats = this.getSessionStats(symbol);
    const bayesianRate = stats.bayesianWinRate;

    if (bayesianRate >= 0.85) {
      stats.performance_tier = 'ELITE';
    } else if (bayesianRate >= 0.75) {
      stats.performance_tier = 'HIGH';
    } else if (bayesianRate >= 0.65) {
      stats.performance_tier = 'MEDIUM';
    } else if (bayesianRate >= 0.55) {
      stats.performance_tier = 'CAUTION';
    } else {
      stats.performance_tier = 'LOW';
    }
  }

  /**
   * Check circuit breaker conditions
   */
  checkCircuitBreaker() {
    const globalStats = this.globalStats;
    
    if (globalStats.consecutive_losses >= 3) {
      globalStats.is_circuit_broken = true;
      globalStats.break_reason = `${globalStats.consecutive_losses} consecutive losses`;
      console.warn(`[SmartSignalFilterV2] ⚠️ CIRCUIT BREAKER ACTIVATED: ${globalStats.break_reason}`);
    }

    // Auto-reset if 30 minutes passed
    if (globalStats.is_circuit_broken && globalStats.last_trade_time) {
      const timeSinceLastTrade = Date.now() - globalStats.last_trade_time;
      if (timeSinceLastTrade > 30 * 60 * 1000) {
        globalStats.is_circuit_broken = false;
        globalStats.consecutive_losses = 0;
        console.log('[SmartSignalFilterV2] 🟢 Circuit breaker auto-reset after 30 min inactivity');
      }
    }
  }

  /**
   * Get comprehensive diagnostics
   */
  getDiagnostics(symbol = null) {
    if (symbol) {
      const stats = this.getSessionStats(symbol);
      const bayesianRate = stats.bayesianWinRate;
      const exchangeRate = this.getExchangeSpecificWinRate(symbol);
      const timeStats = this.getTimeOfDayStats(symbol);
      const { momentum, strength } = this.calculatePriceMomentum(symbol);
      const volumeAccel = this.calculateVolumeAcceleration(symbol);

      return {
        symbol,
        sessionStats: stats,
        bayesianWinRate: (bayesianRate * 100).toFixed(1) + '%',
        exchangeWinRate: (exchangeRate * 100).toFixed(1) + '%',
        priceMomentum: (momentum * 100).toFixed(2) + '%',
        momentumStrength: strength,
        volumeAcceleration: volumeAccel.toFixed(2) + 'x',
        timeOfDayStats: timeStats,
        exchange: this.symbolExchangeMap.get(symbol) || 'unknown'
      };
    }

    // Global diagnostics
    return {
      global: this.globalStats,
      allSymbols: Array.from(this.sessionStats.entries()).map(([symbol, stats]) => ({
        symbol,
        winRate: stats.bayesianWinRate.toFixed(3),
        tier: stats.performance_tier,
        trades: stats.wins + stats.losses
      })),
      exchanges: Array.from(this.exchangePerformance.entries()).map(([exchange, data]) => ({
        exchange,
        totalTrades: data.wins + data.losses,
        winRate: ((data.wins / (data.wins + data.losses)) * 100).toFixed(1) + '%'
      }))
    };
  }

  /**
   * Main filter: Determine if a signal should be emitted (Phase 2 version)
   * Incorporates Bayesian weighting, exchange performance, momentum, and liquidity
   * Returns: { allowed: boolean, reason: string, adjustedConfidence: number, debugInfo: object }
   */
  shouldAllowSignal(symbol, baseConfidence, volume = null) {
    const results = {
      allowed: false,
      reason: '',
      adjustedConfidence: baseConfidence,
      tier: 'UNKNOWN',
      debugInfo: {}
    };

    // Record volume if provided
    if (volume !== null) {
      if (!this.volumeHistory.has(symbol)) {
        this.volumeHistory.set(symbol, { volumes: [], timestamps: [] });
      }
      const history = this.volumeHistory.get(symbol);
      history.volumes.push(volume);
      history.timestamps.push(Date.now());

      // Keep only recent history
      if (history.volumes.length > this.maxVolumeHistory) {
        history.volumes.shift();
        history.timestamps.shift();
      }
    }

    // Global circuit breaker check
    if (this.globalStats.is_circuit_broken) {
      results.reason = `Circuit breaker active: ${this.globalStats.break_reason}`;
      results.debugInfo.circuit_broken = true;
      return results;
    }

    // Minimum confidence threshold: 30% for phase 2 (lowered from 45% - trust baseConfidence + exchange consensus)
    // Base confidence (89%) comes from solid exchange consensus, technical filters are intentionally conservative
    // 30%+ is still well above random chance and reflects the conservative technical analysis design
    const MIN_CONFIDENCE_THRESHOLD = 0.30;
    if (baseConfidence < MIN_CONFIDENCE_THRESHOLD) {
      results.reason = `Confidence too low: ${(baseConfidence * 100).toFixed(1)}% < ${(MIN_CONFIDENCE_THRESHOLD * 100).toFixed(1)}%`;
      results.debugInfo.confidence_check = false;
      return results;
    }

    // Phase 2: Calculate adjusted confidence with all enhancements
    const adjustmentResult = this.calculateAdjustedConfidence(baseConfidence, symbol);
    const adjustedConfidence = adjustmentResult.finalConfidence;
    results.adjustedConfidence = adjustedConfidence;

    // Also check adjusted confidence against the new 30% threshold
    if (adjustedConfidence < MIN_CONFIDENCE_THRESHOLD) {
      results.reason = `Phase 2 adjustments reduced confidence to ${(adjustedConfidence * 100).toFixed(1)}% - below ${(MIN_CONFIDENCE_THRESHOLD * 100).toFixed(1)}%`;
      results.debugInfo.phase2_adjustment = adjustmentResult;
      return results;
    }

    // Get confidence tier
    let tierFound = false;
    for (const [tierName, tierInfo] of Object.entries(this.confidenceTiers)) {
      if (adjustedConfidence >= tierInfo.min && adjustedConfidence < tierInfo.max) {
        results.tier = tierName;
        tierFound = true;
        break;
      }
    }
    
    if (!tierFound) {
      // Handle edge case of confidence >= 0.95
      results.tier = 'ELITE';
    }

    // Volume acceleration check
    const volumeAccel = this.calculateVolumeAcceleration(symbol);
    if (volumeAccel > this.momentumThresholds.volumeAcceleration) {
      results.debugInfo.volume_acceleration = volumeAccel;
    }

    // All checks passed
    results.allowed = true;
    results.reason = `Signal approved (${results.tier} tier, conf: ${(adjustedConfidence * 100).toFixed(1)}%)`;
    results.debugInfo.all_checks_passed = true;

    const stats = this.getSessionStats(symbol);
    stats.signals_passed = (stats.signals_passed || 0) + 1;

    return results;
  }

  /**
   * Reset session (for testing)
   */
  resetFilterSession() {
    this.sessionStats.clear();
    this.globalStats = {
      total_trades: 0,
      total_wins: 0,
      consecutive_losses: 0,
      last_trade_time: null,
      is_circuit_broken: false,
      break_reason: null
    };
    this.tradeHistory.clear();
    this.exchangePerformance.clear();
    this.symbolExchangeMap.clear();
    this.priceHistory.clear();
    this.volumeHistory.clear();
    console.log('[SmartSignalFilterV2] Session reset complete');
  }
}

export default SmartSignalFilterV2;