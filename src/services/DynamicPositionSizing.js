/**
 * Dynamic Position Sizing Calculator
 * Calculates optimal position size based on:
 * - Signal confidence
 * - Historical win rate
 * - Consecutive losses (recovery mode)
 * - Portfolio heat
 * - Account balance
 */

export class DynamicPositionSizing {
  constructor(performanceTracker = null) {
    this.performanceTracker = performanceTracker;
    
    // Position sizing parameters
    this.basePositionPercent = 2.0;      // 2% base for IQCent minimum ($20 with $1k)
    this.minPositionPercent = 0.1;       // Minimum 0.1% per trade ($1 with $1k)
    this.maxPositionPercent = 5.0;       // Maximum 5% per trade
    this.maxPortfolioHeat = 0.30;        // Max 30% total risk (allows more concurrent trades)
    
    // Confidence multipliers
    this.confidenceMultipliers = {
      ELITE: 1.8,        // 1.8x base for elite signals
      HIGH: 1.5,         // 1.5x for high signals
      GOOD: 1.2,         // 1.2x for good signals
      MODERATE: 1.0,     // 1.0x for moderate
      LOW: 0.8,          // 0.8x for low confidence (was missing, now included)
      WEAK: 0.6,         // 0.6x for weak
      POOR: 0.2,         // 0.2x for poor
      BLOCKED: 0.0       // 0.0x - don't trade
    };
    
    // Recovery mode multipliers based on consecutive losses
    this.recoveryMultipliers = {
      0: 1.0,    // No losses - full size
      1: 0.7,    // 1 loss - 70% of base
      2: 0.5,    // 2 losses - 50% of base
      3: 0.25,   // 3 losses - 25% of base
      4: 0.1     // 4+ losses - 10% of base (effectively halted)
    };
  }
  
  /**
   * Calculate position size for a new trade
   */
  calculatePositionSize({
    accountBalance,
    signalQuality,           // { confidence, tier, recommendation }
    signalSymbol,
    openPositions = [],      // Array of current open positions
    profitTarget = null      // Optional: if on a win streak, scale up
  }) {
    let positionPercent = this.basePositionPercent;
    
    // 1. Apply confidence multiplier
    const tier = signalQuality.tier || 'MODERATE';
    const multiplier = this.confidenceMultipliers[tier] || 0.8;
    positionPercent *= multiplier;
    
    // 2. Apply recovery mode multiplier (if using performance tracker)
    if (this.performanceTracker) {
      const consecutiveLosses = this.performanceTracker.getConsecutiveLosses(signalSymbol);
      const recoveryMultiplier = this.recoveryMultipliers[Math.min(consecutiveLosses, 4)] || 0.1;
      positionPercent *= recoveryMultiplier;
      
      if (consecutiveLosses >= 3) {
        console.warn(`⚠️  Recovery Mode: ${consecutiveLosses} consecutive losses on ${signalSymbol}`);
      }
    }
    
    // 3. Apply anti-martingale boost (increase on win streaks)
    if (this.performanceTracker && profitTarget !== false) {
      const recentWinRate = this.performanceTracker.getRecentWinRate(signalSymbol, 5);
      if (recentWinRate >= 0.8) {
        positionPercent *= 1.15;  // 15% boost for 4+ out of 5 wins
      }
    }
    
    // 4. Portfolio heat check
    let currentHeat = 0;
    for (const pos of openPositions) {
      currentHeat += pos.size;
    }
    
    const maxAllowedSize = (accountBalance * this.maxPortfolioHeat) - currentHeat;
    if (maxAllowedSize <= 0) {
      console.warn('❌ Portfolio heat limit reached - cannot open new position');
      return {
        size: 0,
        reason: 'Portfolio heat limit exceeded'
      };
    }
    
    // 5. Enforce limits
    let finalSize = accountBalance * (positionPercent / 100);
    finalSize = Math.max(accountBalance * (this.minPositionPercent / 100), finalSize);
    finalSize = Math.min(accountBalance * (this.maxPositionPercent / 100), finalSize);
    finalSize = Math.min(maxAllowedSize, finalSize);
    
    // 🚨 IQCENT MINIMUM: Enforce $1.00 minimum trade amount
    const IQCENT_MINIMUM = 1.00;
    if (finalSize < IQCENT_MINIMUM) {
      return {
        size: 0,
        positionPercent: 0,
        tier,
        multiplier,
        reason: `Position size $${finalSize.toFixed(2)} below IQCent minimum $${IQCENT_MINIMUM.toFixed(2)}`
      };
    }
    
    return {
      size: finalSize,
      positionPercent: parseFloat((finalSize / accountBalance * 100).toFixed(2)),
      tier,
      multiplier,
      reason: `${tier} signal (${multiplier}x multiplier) = ${(finalSize / accountBalance * 100).toFixed(1)}% risk`
    };
  }
  
  /**
   * Calculate position size as percentage of account
   */
  calculatePositionPercent({
    signalQuality,
    signalSymbol
  }) {
    let percent = this.basePositionPercent;
    
    const tier = signalQuality.tier || 'MODERATE';
    percent *= this.confidenceMultipliers[tier] || 0.8;
    
    if (this.performanceTracker) {
      const consecutiveLosses = this.performanceTracker.getConsecutiveLosses(signalSymbol);
      percent *= (this.recoveryMultipliers[Math.min(consecutiveLosses, 4)] || 0.1);
    }
    
    return Math.max(this.minPositionPercent, Math.min(this.maxPositionPercent, percent));
  }
  
  /**
   * Update settings
   */
  updateSettings({
    basePositionPercent = null,
    minPositionPercent = null,
    maxPositionPercent = null,
    maxPortfolioHeat = null
  }) {
    if (basePositionPercent !== null) this.basePositionPercent = basePositionPercent;
    if (minPositionPercent !== null) this.minPositionPercent = minPositionPercent;
    if (maxPositionPercent !== null) this.maxPositionPercent = maxPositionPercent;
    if (maxPortfolioHeat !== null) this.maxPortfolioHeat = maxPortfolioHeat;
  }
  
  /**
   * Get current settings
   */
  getSettings() {
    return {
      basePositionPercent: this.basePositionPercent,
      minPositionPercent: this.minPositionPercent,
      maxPositionPercent: this.maxPositionPercent,
      maxPortfolioHeat: this.maxPortfolioHeat,
      confidenceMultipliers: this.confidenceMultipliers,
      recoveryMultipliers: this.recoveryMultipliers
    };
  }
  
  /**
   * Calculate position size for confidence-based trading
   * Returns size in account currency (e.g., dollars)
   * 
   * Rules:
   * - Demo Mode (confidence < 80%): 1% of balance
   * - Real Mode (confidence >= 80%): Max $1 per trade
   */
  calculateConfidenceBasedSize({
    accountBalance,
    signalConfidence,  // 0-1, e.g., 0.75
    tradeMode = null   // 'DEMO', 'REAL', or auto-detect from confidence
  }) {
    const DEMO_THRESHOLD = 0.80;
    const REAL_MAX_AMOUNT = 1.00;
    
    // Auto-detect mode if not specified
    let mode = tradeMode;
    if (!mode) {
      mode = signalConfidence >= DEMO_THRESHOLD ? 'REAL' : 'DEMO';
    }
    
    if (mode === 'DEMO') {
      // Demo mode: 1% of balance
      return {
        size: accountBalance * 0.01,
        mode: 'DEMO',
        percent: 1.0,
        reason: `Demo mode: 1% of $${accountBalance.toFixed(2)} balance`
      };
    } else if (mode === 'REAL') {
      // Real mode: Max $1, but also check 1% rule
      const onePercentSize = accountBalance * 0.01;
      const realSize = Math.min(REAL_MAX_AMOUNT, onePercentSize);
      
      return {
        size: realSize,
        mode: 'REAL',
        percent: (realSize / accountBalance * 100),
        reason: `Real mode: $${realSize.toFixed(2)} (max $${REAL_MAX_AMOUNT.toFixed(2)}) @ ${(signalConfidence * 100).toFixed(1)}% confidence`
      };
    }
    
    throw new Error(`Invalid trade mode: ${mode}`);
  }
  
  /**
   * Validate if a proposed position size is acceptable
   */
  validatePositionSize({
    proposedSize,
    accountBalance,
    signalConfidence,
    maxDrawdown = 0.05  // Don't risk more than 5% on single trade
  }) {
    const riskPercent = proposedSize / accountBalance;
    
    // Check if size is too large
    if (riskPercent > maxDrawdown) {
      return {
        valid: false,
        reason: `Position size ${(riskPercent * 100).toFixed(2)}% exceeds max ${(maxDrawdown * 100).toFixed(2)}%`,
        proposedSize,
        maxAllowedSize: accountBalance * maxDrawdown
      };
    }
    
    // Check if size is too small
    if (proposedSize < 0.01) {
      return {
        valid: false,
        reason: `Position size $${proposedSize.toFixed(4)} too small (min: $0.01)`,
        proposedSize,
        minAllowedSize: 0.01
      };
    }
    
    return {
      valid: true,
      proposedSize,
      riskPercent: riskPercent * 100
    };
  }
}

export default DynamicPositionSizing;