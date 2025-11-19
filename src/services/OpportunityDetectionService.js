export class OpportunityDetectionService {
  constructor(config = {}) {
    this.debug = config.debug || true;
    this.pairLastSignalTime = new Map();
    this.pairSignalThrottleMs = 60000;
    this.pairSwingHighs = new Map();
    this.pairSwingLows = new Map();
    this.pairLastDirection = new Map();
    
    this.opportunityThresholds = {
      volumeSurgeMultiplier: 1.2,
      atrExpansionPercent: 0.10,
      priceRejectPercent: 0.002,
      minSwingSize: 0.0008,
      volatilityThresholdPercent: 0.25
    };
  }

  detectVolumeSpike(priceData) {
    if (!priceData || priceData.length < 20) {
      return { hasSpike: false, volumeRatio: 1 };
    }

    const volumes = priceData.map(c => c.volume || 0).filter(v => v > 0);
    if (volumes.length === 0) {
      return { hasSpike: false, volumeRatio: 1 };
    }

    const avgVolume = volumes.slice(0, -1).reduce((a, b) => a + b, 0) / Math.max(1, volumes.length - 1);
    const currentVolume = volumes[volumes.length - 1];
    const volumeRatio = avgVolume > 0 ? currentVolume / avgVolume : 1;

    const hasSpike = volumeRatio > this.opportunityThresholds.volumeSurgeMultiplier;

    return {
      hasSpike,
      volumeRatio: volumeRatio.toFixed(2),
      current: currentVolume,
      average: avgVolume.toFixed(0)
    };
  }

  detectVolatilityExpansion(priceData, atr) {
    if (!priceData || priceData.length < 5 || !atr || atr.length === 0) {
      return { isExpanding: false, expansion: 0 };
    }

    const recentCandles = priceData.slice(-10);
    const recentRanges = recentCandles.map(c => c.high - c.low);
    const avgRange = recentRanges.slice(0, -1).reduce((a, b) => a + b, 0) / Math.max(1, recentRanges.length - 1);
    const currentRange = recentRanges[recentRanges.length - 1];
    const currentATR = atr[atr.length - 1];
    
    const expansion = currentRange / avgRange - 1;
    const isExpanding = expansion > this.opportunityThresholds.atrExpansionPercent;

    return {
      isExpanding,
      expansion: (expansion * 100).toFixed(1),
      currentRange: currentRange.toFixed(6),
      avgRange: avgRange.toFixed(6),
      atr: currentATR.toFixed(6)
    };
  }

  detectPriceRejection(priceData) {
    if (!priceData || priceData.length < 10) {
      return { hasRejection: false, type: 'none' };
    }

    const recentCandles = priceData.slice(-10);
    const current = recentCandles[recentCandles.length - 1];
    const previous = recentCandles[recentCandles.length - 2];
    const older = recentCandles[recentCandles.length - 3];

    const avgClose = recentCandles.slice(0, -1).reduce((a, b) => a + b.close, 0) / Math.max(1, recentCandles.length - 1);

    const rejectionThreshold = avgClose * this.opportunityThresholds.priceRejectPercent;

    let rejectionType = 'none';
    let strength = 0;

    if (current.high > previous.high && previous.high > older.high) {
      if (current.close < current.open && (current.high - current.close) > rejectionThreshold) {
        rejectionType = 'upper_wick_rejection';
        strength = (current.high - current.close) / (current.high - current.low);
      }
    }

    if (current.low < previous.low && previous.low < older.low) {
      if (current.close > current.open && (current.close - current.low) > rejectionThreshold) {
        rejectionType = 'lower_wick_rejection';
        strength = (current.close - current.low) / (current.high - current.low);
      }
    }

    return {
      hasRejection: rejectionType !== 'none',
      type: rejectionType,
      strength: (strength * 100).toFixed(0)
    };
  }

  detectSwingStructure(priceData, symbol) {
    if (!priceData || priceData.length < 5) {
      return { newSwingHigh: false, newSwingLow: false };
    }

    const highs = priceData.map(c => c.high);
    const lows = priceData.map(c => c.low);
    
    const lastHigh = highs[highs.length - 1];
    const lastLow = lows[lows.length - 1];
    const prevHighs = highs.slice(-10, -1);
    const prevLows = lows.slice(-10, -1);

    const maxPrevHigh = Math.max(...prevHighs);
    const minPrevLow = Math.min(...prevLows);

    const newSwingHigh = lastHigh > maxPrevHigh;
    const newSwingLow = lastLow < minPrevLow;

    if (!this.pairSwingHighs.has(symbol)) {
      this.pairSwingHighs.set(symbol, maxPrevHigh);
      this.pairSwingLows.set(symbol, minPrevLow);
    }

    if (newSwingHigh) {
      this.pairSwingHighs.set(symbol, lastHigh);
    }
    if (newSwingLow) {
      this.pairSwingLows.set(symbol, lastLow);
    }

    return {
      newSwingHigh,
      newSwingLow,
      currentHigh: lastHigh,
      currentLow: lastLow,
      prevSwingHigh: maxPrevHigh,
      prevSwingLow: minPrevLow,
      breakoutSize: newSwingHigh ? (lastHigh - maxPrevHigh) : (minPrevLow - lastLow)
    };
  }

  detectOscillation(priceData) {
    if (!priceData || priceData.length < 10) {
      return { isOscillating: false, swingCount: 0 };
    }

    const closes = priceData.map(c => c.close);
    const recentCloses = closes.slice(-20);
    
    let swingCount = 0;
    for (let i = 1; i < recentCloses.length; i++) {
      if ((recentCloses[i] > recentCloses[i - 1] && i + 1 < recentCloses.length && recentCloses[i + 1] < recentCloses[i]) ||
          (recentCloses[i] < recentCloses[i - 1] && i + 1 < recentCloses.length && recentCloses[i + 1] > recentCloses[i])) {
        swingCount++;
      }
    }

    return {
      isOscillating: swingCount >= 3,
      swingCount
    };
  }

  detectReversalOpportunity(priceData, symbol, lastDirection) {
    if (!priceData || priceData.length < 5) {
      return { isReversal: false, strength: 0 };
    }

    const closes = priceData.map(c => c.close);
    const recentCloses = closes.slice(-5);

    let upCount = 0;
    let downCount = 0;

    for (let i = 1; i < recentCloses.length; i++) {
      if (recentCloses[i] > recentCloses[i - 1]) upCount++;
      else if (recentCloses[i] < recentCloses[i - 1]) downCount++;
    }

    const isReversing = 
      (lastDirection === 'BUY' && downCount >= 2) ||
      (lastDirection === 'SELL' && upCount >= 2);

    const reversalStrength = (Math.max(upCount, downCount) / 4);

    return {
      isReversal: isReversing,
      strength: Math.min(1, reversalStrength),
      recentTrend: upCount > downCount ? 'UP' : 'DOWN',
      confirmation: Math.max(upCount, downCount)
    };
  }

  analyzeOpportunity(priceData, symbol, momentum, atr) {
    const volumeSpike = this.detectVolumeSpike(priceData);
    const volatility = this.detectVolatilityExpansion(priceData, atr);
    const rejection = this.detectPriceRejection(priceData);
    const swingStructure = this.detectSwingStructure(priceData, symbol);
    const lastDir = this.pairLastDirection.get(symbol);
    const reversal = this.detectReversalOpportunity(priceData, symbol, lastDir);

    const oscillation = this.detectOscillation(priceData);
    
    let opportunityScore = 20;
    opportunityScore += (oscillation.isOscillating ? 40 : 0);
    opportunityScore += (volumeSpike.hasSpike ? 15 : 0);
    opportunityScore += (volatility.isExpanding ? 15 : 0);
    opportunityScore += (rejection.hasRejection ? 25 : 0);
    opportunityScore += (swingStructure.newSwingHigh || swingStructure.newSwingLow ? 20 : 0);
    opportunityScore += (reversal.isReversal ? 30 : 0);

    const hasOpportunity = opportunityScore >= 40;

    return {
      hasOpportunity,
      opportunityScore: Math.min(100, opportunityScore),
      volumeSpike,
      volatility,
      rejection,
      swingStructure,
      reversal,
      oscillation,
      details: {
        oscillationBased: oscillation.isOscillating,
        volumeBased: volumeSpike.hasSpike,
        volatilityBased: volatility.isExpanding,
        priceBased: rejection.hasRejection,
        structureBased: swingStructure.newSwingHigh || swingStructure.newSwingLow,
        reversalBased: reversal.isReversal
      }
    };
  }

  canFireSignal(symbol, minIntervalMs = 60000) {
    const lastTime = this.pairLastSignalTime.get(symbol) || 0;
    const now = Date.now();
    const elapsed = now - lastTime;

    const canFire = elapsed >= minIntervalMs;

    return {
      canFire,
      lastSignalMs: elapsed,
      minIntervalMs,
      nextAvailableMs: Math.max(0, minIntervalMs - elapsed)
    };
  }

  recordSignal(symbol) {
    this.pairLastSignalTime.set(symbol, Date.now());
  }

  recordDirection(symbol, direction) {
    this.pairLastDirection.set(symbol, direction);
  }

  isBreakingDirectionLock(symbol, proposedDirection) {
    const lastDirection = this.pairLastDirection.get(symbol);
    
    if (!lastDirection) {
      return true;
    }

    if (lastDirection === proposedDirection) {
      return false;
    }

    const swingHigh = this.pairSwingHighs.get(symbol);
    const swingLow = this.pairSwingLows.get(symbol);

    return {
      isDifferent: lastDirection !== proposedDirection,
      previousDirection: lastDirection,
      proposedDirection,
      breakReason: 'Opposite direction detected'
    };
  }

  getOpportunityReport(priceData, symbol, momentum, atr) {
    const opportunity = this.analyzeOpportunity(priceData, symbol, momentum, atr);
    const throttle = this.canFireSignal(symbol, this.pairSignalThrottleMs);
    const lastDir = this.pairLastDirection.get(symbol);

    const isDirectionReversal = lastDir && 
      ((opportunity.reversal.isReversal && opportunity.reversal.strength >= 0.5) ||
       opportunity.swingStructure.newSwingHigh ||
       opportunity.swingStructure.newSwingLow);

    const isFirstSignalOscillating = !lastDir && opportunity.oscillation.isOscillating;

    const canFire = opportunity.hasOpportunity && (throttle.canFire || isDirectionReversal || isFirstSignalOscillating);

    const report = {
      symbol,
      timestamp: new Date().toISOString(),
      hasOpportunity: canFire,
      opportunityScore: opportunity.opportunityScore,
      throttleStatus: throttle,
      opportunity,
      isDirectionReversal,
      canFireReason: canFire 
        ? (isFirstSignalOscillating ? 'First signal in oscillating market' : isDirectionReversal ? 'Direction reversal - throttle bypassed' : 'Ready to fire')
        : `Throttled (${Math.ceil(throttle.nextAvailableMs / 1000)}s remaining)`
    };

    if (this.debug && opportunity.hasOpportunity) {
      console.log(`[Opportunity] ${symbol}: Score=${opportunity.opportunityScore.toFixed(0)}, Volume=${opportunity.volumeSpike.hasSpike}, Vol=${opportunity.volatility.isExpanding}, Rejection=${opportunity.rejection.hasRejection}, Reversal=${opportunity.reversal.isReversal}`);
    }

    return report;
  }
}

export default OpportunityDetectionService;
