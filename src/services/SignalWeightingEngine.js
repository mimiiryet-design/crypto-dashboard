/**
 * Signal Weighting & Smart Filter Engine
 * 
 * Intelligently combines multiple signals:
 * - Resolves signal conflicts (contradicting directions)
 * - Applies weighted voting system
 * - Calculates composite confidence scores
 * - Filters false signals using trend/volatility context
 * - Optimized for < 200ms response time
 */

export class SignalWeightingEngine {
  constructor() {
    // Signal type weights (higher = more trustworthy)
    this.signalWeights = {
      pivot_point: 0.95,      // Highest (most reliable for IQCent)
      breakout: 0.90,          // Very high (clear levels)
      divergence: 0.85,        // High (reversal indicator)
      fibonacci: 0.80,         // High (key levels)
      mean_reversion: 0.75,    // Medium-high
      volume_momentum: 0.70    // Medium (needs confirmation)
    };

    // Direction confidence multipliers
    this.directionMultipliers = {
      call: 1.0,
      put: 1.0
    };

    // Min signals needed to generate strong signal
    this.minSignalsForStrong = 2;
    this.debug = false;
  }

  /**
   * Process signals and generate weighted composite signal
   * Returns best signal with highest confidence or null
   */
  processSignals(signals, marketContext = {}) {
    if (!signals || signals.length === 0) {
      return null;
    }

    // Track start time for performance
    const startTime = performance.now();

    try {
      // Group signals by direction
      const buySignals = signals.filter(s => s.direction === 'buy');
      const sellSignals = signals.filter(s => s.direction === 'sell');

      // Handle case where signals contradict
      if (buySignals.length > 0 && sellSignals.length > 0) {
        return this.resolveConflict(buySignals, sellSignals, marketContext);
      }

      // Process signals in dominant direction
      const dominantSignals = buySignals.length > 0 ? buySignals : sellSignals;
      const direction = buySignals.length > 0 ? 'buy' : 'sell';

      // Calculate weighted confidence
      const compositeSignal = this.combineSignals(dominantSignals, direction, marketContext);

      if (this.debug) {
        const elapsed = performance.now() - startTime;
        console.log(
          `[SignalWeightingEngine] Processed ${signals.length} signals in ${elapsed.toFixed(2)}ms`
        );
      }

      return compositeSignal;
    } catch (error) {
      console.error('[SignalWeightingEngine] Error processing signals:', error.message);
      return null;
    }
  }

  /**
   * Combine multiple signals in same direction into composite signal
   */
  combineSignals(signals, direction, marketContext) {
    if (signals.length === 0) return null;

    // Calculate weighted confidence
    let totalWeight = 0;
    let weightedConfidence = 0;
    const signalDetails = [];

    for (const signal of signals) {
      const weight = this.signalWeights[signal.type] || 0.5;
      const confidence = signal.confidence || 0.5;

      // Apply market context adjustments
      const adjustedConfidence = this.applyContextAdjustments(confidence, signal, marketContext);

      totalWeight += weight;
      weightedConfidence += weight * adjustedConfidence;

      signalDetails.push({
        type: signal.type,
        baseConfidence: confidence,
        adjustedConfidence,
        weight,
        trigger: signal.trigger
      });
    }

    const compositeConfidence = totalWeight > 0 ? weightedConfidence / totalWeight : 0;

    // Determine overall strength
    let strength = 'weak';
    if (signals.length >= this.minSignalsForStrong && compositeConfidence > 0.75) {
      strength = 'very_strong';
    } else if (signals.length >= this.minSignalsForStrong && compositeConfidence > 0.70) {
      strength = 'strong';
    } else if (compositeConfidence > 0.70) {
      strength = 'medium_strong';
    } else if (compositeConfidence > 0.65) {
      strength = 'medium';
    }

    return {
      type: 'composite',
      direction,
      confidence: Math.min(compositeConfidence, 0.95), // Cap at 95%
      strength,
      signalCount: signals.length,
      signals: signalDetails,
      reasoning: this.generateReasoning(signalDetails, strength),
      timestamp: Date.now(),
      quality: this.assessQuality(signals.length, compositeConfidence)
    };
  }

  /**
   * Resolve conflicting signals (some saying buy, some saying sell)
   * Uses volume and strength to pick stronger direction
   */
  resolveConflict(buySignals, sellSignals, marketContext) {
    if (this.debug) {
      console.log(`[SignalWeightingEngine] Conflict detected: ${buySignals.length} buys vs ${sellSignals.length} sells`);
    }

    // Calculate strength of each direction
    const buyStrength = this.calculateDirectionStrength(buySignals);
    const sellStrength = this.calculateDirectionStrength(sellSignals);

    // Determine winning direction
    const direction = buyStrength.confidence > sellStrength.confidence ? 'buy' : 'sell';
    const winningSignals = direction === 'buy' ? buySignals : sellSignals;

    // Return composite with slight confidence penalty for conflict
    const composite = this.combineSignals(winningSignals, direction, marketContext);

    if (composite) {
      // Reduce confidence slightly due to conflicting signals
      const conflictPenalty = 0.05 * (Math.min(callSignals.length, putSignals.length) / Math.max(callSignals.length, putSignals.length));
      composite.confidence = Math.max(0.5, composite.confidence - conflictPenalty);
      composite.conflictResolution = true;
      composite.reasoning += ` | Resolved conflict: ${direction} direction stronger`;
    }

    return composite;
  }

  /**
   * Calculate cumulative strength of signals in one direction
   */
  calculateDirectionStrength(signals) {
    let totalWeight = 0;
    let weightedConfidence = 0;

    for (const signal of signals) {
      const weight = this.signalWeights[signal.type] || 0.5;
      const confidence = signal.confidence || 0.5;

      totalWeight += weight;
      weightedConfidence += weight * confidence;
    }

    return {
      confidence: totalWeight > 0 ? weightedConfidence / totalWeight : 0,
      weight: totalWeight,
      count: signals.length
    };
  }

  /**
   * Apply market context adjustments to signal confidence
   * Context: trend, volatility, time of day, etc.
   */
  applyContextAdjustments(baseConfidence, signal, context = {}) {
    let adjusted = baseConfidence;

    // Trend alignment bonus
    if (context.trend) {
      if ((context.trend === 'up' && signal.direction === 'buy') ||
          (context.trend === 'down' && signal.direction === 'sell')) {
        adjusted *= 1.05; // +5% bonus
      } else if ((context.trend === 'up' && signal.direction === 'sell') ||
                 (context.trend === 'down' && signal.direction === 'buy')) {
        adjusted *= 0.92; // -8% penalty for counter-trend
      }
    }

    // High volatility penalty (reduces false breakouts)
    if (context.volatility === 'high') {
      adjusted *= 0.95; // -5% penalty
    }

    // Volume confirmation bonus
    if (signal.volumeRatio && signal.volumeRatio > 1.5) {
      adjusted *= 1.08; // +8% bonus for strong volume
    }

    // Overbought/Oversold consideration
    if (signal.rsiLevel !== undefined) {
      if (signal.rsiLevel < 20 && signal.direction === 'buy') {
        adjusted *= 1.03; // +3% bonus
      }
      if (signal.rsiLevel > 80 && signal.direction === 'sell') {
        adjusted *= 1.03; // +3% bonus
      }
    }

    // Cap adjustments
    return Math.min(Math.max(adjusted, 0.5), 0.95);
  }

  /**
   * Generate human-readable reasoning for the composite signal
   */
  generateReasoning(signalDetails, strength) {
    const types = signalDetails.map(s => s.type).join(', ');
    const triggers = signalDetails.slice(0, 2).map(s => s.trigger).join('; ');

    let reasoning = `${strength.replace(/_/g, ' ').toUpperCase()} signal from ${signalDetails.length} sources: ${triggers}`;

    if (signalDetails.length > 2) {
      reasoning += ` + ${signalDetails.length - 2} more`;
    }

    return reasoning;
  }

  /**
   * Assess overall signal quality (for filtering/ranking)
   */
  assessQuality(signalCount, confidence) {
    if (signalCount >= 4 && confidence > 0.78) return 'A+';
    if (signalCount >= 3 && confidence > 0.75) return 'A';
    if (signalCount >= 2 && confidence > 0.72) return 'B+';
    if (signalCount >= 2 && confidence > 0.68) return 'B';
    if (confidence > 0.70) return 'B-';
    if (confidence > 0.65) return 'C';
    return 'D';
  }

  /**
   * Filter signals by confidence threshold
   */
  filterByConfidence(signals, threshold = 0.65) {
    return signals.filter(s => s.confidence >= threshold);
  }

  /**
   * Get signal statistics for performance tracking
   */
  getSignalStatistics(signals) {
    if (!signals || signals.length === 0) {
      return {
        count: 0,
        averageConfidence: 0,
        signalTypes: [],
        directionSplit: { buy: 0, sell: 0 }
      };
    }

    const types = new Set(signals.map(s => s.type));
    const avgConfidence = signals.reduce((sum, s) => sum + s.confidence, 0) / signals.length;
    const directionSplit = {
      buy: signals.filter(s => s.direction === 'buy').length,
      sell: signals.filter(s => s.direction === 'sell').length
    };

    return {
      count: signals.length,
      averageConfidence: avgConfidence,
      signalTypes: Array.from(types),
      directionSplit,
      qualities: signals.map(s => this.assessQuality(1, s.confidence))
    };
  }

  /**
   * Rank signals for priority execution
   */
  rankSignalsByQuality(signals) {
    return signals
      .map(signal => ({
        ...signal,
        qualityScore: this.calculateQualityScore(signal)
      }))
      .sort((a, b) => b.qualityScore - a.qualityScore);
  }

  /**
   * Calculate numeric quality score for ranking
   */
  calculateQualityScore(signal) {
    let score = signal.confidence * 100;

    // Bonus for strong signal types
    const typeBonus = this.signalWeights[signal.type] || 0.5;
    score += typeBonus * 20;

    // Bonus for signal count
    if (signal.signalCount) {
      score += (signal.signalCount - 1) * 5;
    }

    // Bonus for confirmed strength
    if (signal.strength === 'very_strong') score += 10;
    if (signal.strength === 'strong') score += 8;

    return score;
  }
}

export default new SignalWeightingEngine();