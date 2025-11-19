// SmartSignalFilter.js
// Advanced signal filtering layer for improved win rate
// - Confidence tier stratification with performance-based penalties
// - Drawdown circuit breaker to prevent cascading losses
// - Real-time volume momentum detection
// - Session performance tracking with adaptive filtering

class SmartSignalFilter {
  constructor() {
    // Performance tracking per symbol
    this.sessionStats = new Map(); // symbol -> { wins, losses, consecutive_losses, last_trade_time }
    
    // Confidence tier definitions (stricter than before)
    this.confidenceTiers = {
      ELITE: { min: 0.90, max: 1.0, label: 'Elite', emoji: '🔥', maxDrawdown: 3 },
      HIGH: { min: 0.80, max: 0.90, label: 'High', emoji: '⚡', maxDrawdown: 2 },
      MEDIUM: { min: 0.75, max: 0.80, label: 'Medium', emoji: '✓', maxDrawdown: 1 },
      CAUTION: { min: 0.65, max: 0.75, label: 'Caution', emoji: '⚠️', maxDrawdown: 0 },
      LOW: { min: 0, max: 0.65, label: 'Low', emoji: '❌', maxDrawdown: -1 }
    };
    
    // Global circuit breaker
    this.globalStats = {
      total_trades: 0,
      total_wins: 0,
      consecutive_losses: 0,
      last_trade_time: null,
      is_circuit_broken: false,
      break_reason: null
    };
    
    // Volume acceleration detection
    this.volumeHistory = new Map(); // symbol -> { volumes: [], timestamps: [] }
    this.maxVolumeHistory = 20;
  }

  /**
   * Initialize or get session stats for a symbol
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
        performance_tier: 'MEDIUM'
      });
    }
    return this.sessionStats.get(symbol);
  }

  /**
   * Record trade outcome and update statistics
   */
  recordTradeOutcome(symbol, won) {
    const stats = this.getSessionStats(symbol);
    const globalStats = this.globalStats;

    if (won) {
      stats.wins += 1;
      stats.consecutive_losses = 0;
      globalStats.total_wins += 1;
      globalStats.consecutive_losses = 0;
    } else {
      stats.losses += 1;
      stats.consecutive_losses += 1;
      globalStats.consecutive_losses += 1;
    }

    globalStats.total_trades += 1;
    globalStats.last_trade_time = Date.now();
    stats.last_trade_time = Date.now();

    // Update performance tier based on win rate
    this.updatePerformanceTier(symbol);

    // Check circuit breaker conditions
    this.checkCircuitBreaker();

    console.log(`[SmartSignalFilter] ${symbol}: W${stats.wins}/L${stats.losses} | Global: ${globalStats.total_wins}/${globalStats.total_trades} | Circuit: ${globalStats.is_circuit_broken ? 'BROKEN' : 'OK'}`);
  }

  /**
   * Update performance tier based on recent win rate
   */
  updatePerformanceTier(symbol) {
    const stats = this.getSessionStats(symbol);
    const totalTrades = stats.wins + stats.losses;

    if (totalTrades < 3) {
      stats.performance_tier = 'MEDIUM'; // Default to medium until we have data
      return;
    }

    const winRate = stats.wins / totalTrades;

    if (winRate >= 0.80) {
      stats.performance_tier = 'ELITE';
    } else if (winRate >= 0.70) {
      stats.performance_tier = 'HIGH';
    } else if (winRate >= 0.55) {
      stats.performance_tier = 'MEDIUM';
    } else if (winRate >= 0.40) {
      stats.performance_tier = 'CAUTION';
    } else {
      stats.performance_tier = 'LOW';
    }
  }

  /**
   * Check if circuit breaker should activate/deactivate
   */
  checkCircuitBreaker() {
    const globalStats = this.globalStats;

    // Deactivate circuit breaker after 30 minutes of inactivity
    if (globalStats.is_circuit_broken && globalStats.last_trade_time) {
      const timeSinceLastTrade = Date.now() - globalStats.last_trade_time;
      if (timeSinceLastTrade > 30 * 60 * 1000) {
        globalStats.is_circuit_broken = false;
        globalStats.break_reason = null;
        globalStats.consecutive_losses = 0;
        console.log('[SmartSignalFilter] Circuit breaker reset after 30 minutes inactivity');
      }
      return;
    }

    // Activate circuit breaker on 3+ consecutive losses
    if (globalStats.consecutive_losses >= 3) {
      globalStats.is_circuit_broken = true;
      globalStats.break_reason = `${globalStats.consecutive_losses} consecutive losses`;
      console.warn(`[SmartSignalFilter] ⚠️ CIRCUIT BREAKER ACTIVATED: ${globalStats.break_reason}`);
      return;
    }

    // Deactivate if conditions improve
    if (globalStats.is_circuit_broken && globalStats.consecutive_losses === 0) {
      globalStats.is_circuit_broken = false;
      globalStats.break_reason = null;
      console.log('[SmartSignalFilter] Circuit breaker deactivated - recovery in progress');
    }
  }

  /**
   * Record volume data for momentum detection
   */
  recordVolume(symbol, volume) {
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

  /**
   * Detect volume acceleration (genuine momentum)
   * Returns: { acceleration: -1 to 1, strength: 'weak' | 'medium' | 'strong' }
   */
  detectVolumeAcceleration(symbol) {
    const history = this.volumeHistory.get(symbol);
    if (!history || history.volumes.length < 5) {
      return { acceleration: 0, strength: 'unknown' };
    }

    const volumes = history.volumes;
    const recent = volumes.slice(-5);
    const previous = volumes.slice(-10, -5);

    const recentAvg = recent.reduce((a, b) => a + b) / recent.length;
    const prevAvg = previous.length > 0 ? previous.reduce((a, b) => a + b) / previous.length : recentAvg;

    if (prevAvg === 0) {
      return { acceleration: 0, strength: 'unknown' };
    }

    const acceleration = (recentAvg - prevAvg) / prevAvg; // Percentage change

    let strength = 'weak';
    if (acceleration > 0.5) {
      strength = 'strong';
    } else if (acceleration > 0.2) {
      strength = 'medium';
    }

    return {
      acceleration: Math.max(-1, Math.min(1, acceleration)),
      strength
    };
  }

  /**
   * Apply performance-based confidence penalty
   * Low-performing symbols get strict filtering
   * FIXED: Gentler penalties to maintain high confidence signals over time
   */
  applyPerformancePenalty(symbol, baseConfidence) {
    const stats = this.getSessionStats(symbol);
    const performanceTierInfo = this.confidenceTiers[stats.performance_tier];

    // If symbol is underperforming, apply lighter penalty
    if (stats.performance_tier === 'CAUTION' && baseConfidence < 0.85) {
      return baseConfidence * 0.9; // 10% penalty (reduced from 20%)
    }

    if (stats.performance_tier === 'LOW') {
      return baseConfidence * 0.7; // Allow some signals (changed from blocking all)
    }

    // Boost if we're on a winning streak
    if (stats.consecutive_losses === 0 && stats.wins >= 2) {
      return Math.min(0.99, baseConfidence * 1.08); // Stronger boost for winning streak
    }

    // GENTLER penalty for consecutive losses (0.92 instead of 0.85)
    // This means each loss only reduces confidence by ~8% instead of 15%
    const lossStreak = Math.min(3, stats.consecutive_losses);
    const lossMultiplier = Math.pow(0.92, lossStreak);
    return baseConfidence * lossMultiplier;
  }

  /**
   * Check tier-specific drawdown limit
   */
  checkTierDrawdownLimit(symbol, baseConfidence) {
    const stats = this.getSessionStats(symbol);
    const tierInfo = this.confidenceTiers[stats.performance_tier];

    if (!tierInfo || tierInfo.maxDrawdown < 0) {
      return false; // Tier not allowed to trade
    }

    const recentTrades = 5; // Look at last 5 trades
    const totalTrades = stats.wins + stats.losses;

    if (totalTrades < recentTrades) {
      return true; // Allow while building history
    }

    // This would require more sophisticated tracking
    // For now, use consecutive losses as proxy
    if (stats.consecutive_losses > tierInfo.maxDrawdown) {
      console.log(`[SmartSignalFilter] ${symbol}: Drawdown limit exceeded for tier ${stats.performance_tier}`);
      return false;
    }

    return true;
  }

  /**
   * Calculate adaptive minimum threshold based on session time
   * FIXED: Relaxes threshold over time to maintain signal flow
   */
  getAdaptiveMinThreshold(symbol) {
    const stats = this.getSessionStats(symbol);
    
    // Base threshold
    let threshold = 0.65; // Lowered from 0.75
    
    // If symbol has consistent wins, keep threshold low
    const totalTrades = stats.wins + stats.losses;
    if (totalTrades >= 3) {
      const winRate = stats.wins / totalTrades;
      if (winRate >= 0.60) {
        threshold = 0.60; // Winning symbols get even lower threshold
      } else if (winRate < 0.40) {
        threshold = 0.70; // Losing symbols need higher confidence
      }
    }
    
    return threshold;
  }

  /**
   * Main filter: Determine if a signal should be emitted
   * Returns: { allowed: boolean, reason: string, adjustedConfidence: number }
   */
  shouldAllowSignal(symbol, baseConfidence, volume = null) {
    const results = {
      allowed: false,
      reason: '',
      adjustedConfidence: baseConfidence,
      tier: 'UNKNOWN',
      volumeMomentum: null,
      debugInfo: {}
    };

    // Record volume if provided
    if (volume !== null) {
      this.recordVolume(symbol, volume);
    }

    // Global circuit breaker check
    if (this.globalStats.is_circuit_broken) {
      results.reason = `Circuit breaker active: ${this.globalStats.break_reason}`;
      results.debugInfo.circuit_broken = true;
      return results;
    }

    // Use adaptive minimum confidence threshold (FIXED: more forgiving)
    const MIN_CONFIDENCE_THRESHOLD = this.getAdaptiveMinThreshold(symbol);
    if (baseConfidence < MIN_CONFIDENCE_THRESHOLD) {
      results.reason = `Confidence too low: ${(baseConfidence * 100).toFixed(1)}% < ${(MIN_CONFIDENCE_THRESHOLD * 100).toFixed(1)}%`;
      results.debugInfo.confidence_check = false;
      return results;
    }

    // Apply performance penalty (now gentler)
    const penaltyAdjustedConfidence = this.applyPerformancePenalty(symbol, baseConfidence);
    results.adjustedConfidence = penaltyAdjustedConfidence;

    if (penaltyAdjustedConfidence < MIN_CONFIDENCE_THRESHOLD) {
      results.reason = `Performance penalty reduced confidence to ${(penaltyAdjustedConfidence * 100).toFixed(1)}%`;
      results.debugInfo.performance_penalty = true;
      return results;
    }

    // Check tier-specific drawdown limit
    if (!this.checkTierDrawdownLimit(symbol, penaltyAdjustedConfidence)) {
      results.reason = 'Tier drawdown limit exceeded';
      results.debugInfo.drawdown_limit_exceeded = true;
      return results;
    }

    // Volume acceleration check (optional boost if strong)
    const volumeMomentum = this.detectVolumeAcceleration(symbol);
    results.volumeMomentum = volumeMomentum;

    // Strong volume acceleration provides confidence boost
    if (volumeMomentum.strength === 'strong' && volumeMomentum.acceleration > 0.3) {
      results.adjustedConfidence = Math.min(0.99, penaltyAdjustedConfidence * 1.05);
      results.debugInfo.volume_boost = true;
    }

    // Get confidence tier
    for (const [tierName, tierInfo] of Object.entries(this.confidenceTiers)) {
      if (results.adjustedConfidence >= tierInfo.min && results.adjustedConfidence < tierInfo.max) {
        results.tier = tierName;
        break;
      }
    }

    // All checks passed
    results.allowed = true;
    results.reason = `Signal approved (${results.tier} tier)`;
    results.debugInfo.all_checks_passed = true;

    const stats = this.getSessionStats(symbol);
    stats.signals_passed += 1;

    return results;
  }

  /**
   * Get human-readable filter diagnostics
   */
  getDiagnostics(symbol = null) {
    const diagnostics = {
      global_stats: this.globalStats,
      timestamp: new Date().toISOString()
    };

    if (symbol) {
      diagnostics.symbol = symbol;
      diagnostics.stats = this.getSessionStats(symbol);
      diagnostics.volume_momentum = this.detectVolumeAcceleration(symbol);
    } else {
      diagnostics.all_symbols = {};
      for (const [sym, stats] of this.sessionStats) {
        diagnostics.all_symbols[sym] = {
          ...stats,
          volume_momentum: this.detectVolumeAcceleration(sym)
        };
      }
    }

    return diagnostics;
  }

  /**
   * Reset all session statistics (useful for testing)
   */
  resetSession() {
    this.sessionStats.clear();
    this.volumeHistory.clear();
    this.globalStats = {
      total_trades: 0,
      total_wins: 0,
      consecutive_losses: 0,
      last_trade_time: null,
      is_circuit_broken: false,
      break_reason: null
    };
    console.log('[SmartSignalFilter] Session reset');
  }
}

export default SmartSignalFilter;