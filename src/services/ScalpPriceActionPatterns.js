/**
 * 🎯 PRICE ACTION PATTERN RECOGNITION FOR SCALPING
 * 
 * Detects and scores high-probability price action patterns optimized for 5-30 second trades:
 * - Pin Bars (Hammer/Inverted Hammer)
 * - Inside Bars (Range consolidation)
 * - Engulfing Patterns (Bullish/Bearish)
 * - Two-Bar Reversals
 * - Volume Surge Confirmation
 * - Breakout Patterns
 * 
 * Each pattern has:
 * - Probability score (0-100)
 * - Reliability rating (Historical win rate)
 * - Risk/Reward ratio
 */

export class ScalpPriceActionPatterns {
  constructor(config = {}) {
    this.config = {
      pinBarWickRatio: config.pinBarWickRatio || 0.65, // Wick > 65% of body
      engulfingBodyRatio: config.engulfingBodyRatio || 1.2, // Body > 120% of previous
      insideBarBuffer: config.insideBarBuffer || 0.95, // 95% of previous range
      volumeSurgeMultiplier: config.volumeSurgeMultiplier || 1.5,
      twoBarReversalMultiplier: config.twoBarReversalMultiplier || 1.3,
      debug: config.debug || false,
      ...config
    };

    // Pattern performance tracking (learned over time)
    this.patternStats = {
      pin_bar: { wins: 0, losses: 0, totalTrades: 0, avgProfit: 0 },
      inside_bar: { wins: 0, losses: 0, totalTrades: 0, avgProfit: 0 },
      engulfing: { wins: 0, losses: 0, totalTrades: 0, avgProfit: 0 },
      two_bar_reversal: { wins: 0, losses: 0, totalTrades: 0, avgProfit: 0 },
      breakout: { wins: 0, losses: 0, totalTrades: 0, avgProfit: 0 },
      volume_spike: { wins: 0, losses: 0, totalTrades: 0, avgProfit: 0 }
    };

    this.cache = new Map();
  }

  /**
   * Analyze all patterns in current candles
   * Returns array of detected patterns with scores
   */
  analyzeAllPatterns(candles, volumes = null) {
    if (!candles || candles.length < 3) return [];

    const patterns = [];
    const recent = candles.slice(-5); // Look at last 5 candles

    // Check each pattern type
    const pinBars = this.detectPinBars(recent);
    if (pinBars.length > 0) patterns.push(...pinBars);

    const insideBars = this.detectInsideBars(recent);
    if (insideBars.length > 0) patterns.push(...insideBars);

    const engulfing = this.detectEngulfing(recent);
    if (engulfing.length > 0) patterns.push(...engulfing);

    const twoBar = this.detectTwoBarReversal(recent);
    if (twoBar.length > 0) patterns.push(...twoBar);

    if (volumes) {
      const volumeSpike = this.detectVolumeSpike(recent, volumes);
      if (volumeSpike) patterns.push(volumeSpike);
    }

    // Score all patterns
    const scored = patterns.map(p => ({
      ...p,
      confidence: this.calculatePatternConfidence(p, candles)
    }));

    // Sort by confidence
    return scored.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Detect Pin Bar patterns (Hammer/Inverted Hammer)
   * Pin Bar: Small body with long wick
   */
  detectPinBars(recentCandles) {
    const patterns = [];
    const candle = recentCandles[recentCandles.length - 1];
    const prev = recentCandles.length > 1 ? recentCandles[recentCandles.length - 2] : null;

    if (!candle || !prev) return patterns;

    // Calculate candle dimensions
    const body = Math.abs(candle.close - candle.open);
    const upperWick = candle.high - Math.max(candle.open, candle.close);
    const lowerWick = Math.min(candle.open, candle.close) - candle.low;
    const totalRange = candle.high - candle.low;

    // Pin Bar criteria:
    // 1. Wick at least 65% of total range
    // 2. Body is small (less than 30% of range)
    // 3. Other wick is minimal
    
    const bodyRatio = body / totalRange;
    
    // Hammer (bullish) - lower wick > upper wick
    if (lowerWick > totalRange * this.config.pinBarWickRatio && 
        bodyRatio < 0.3 && 
        upperWick < lowerWick * 0.3 &&
        candle.close > candle.open) {
      patterns.push({
        type: 'pin_bar_hammer',
        direction: 'bullish',
        location: 'current',
        body,
        upperWick,
        lowerWick,
        totalRange,
        strength: Math.min((lowerWick / totalRange) * 100, 100),
        description: 'Hammer Pin Bar - Bullish reversal signal',
        riskRewardRatio: 2.5,
        historicalWinRate: 0.58
      });
    }

    // Inverted Hammer (bearish) - upper wick > lower wick
    if (upperWick > totalRange * this.config.pinBarWickRatio && 
        bodyRatio < 0.3 && 
        lowerWick < upperWick * 0.3 &&
        candle.close < candle.open) {
      patterns.push({
        type: 'pin_bar_inverted',
        direction: 'bearish',
        location: 'current',
        body,
        upperWick,
        lowerWick,
        totalRange,
        strength: Math.min((upperWick / totalRange) * 100, 100),
        description: 'Inverted Hammer Pin Bar - Bearish reversal signal',
        riskRewardRatio: 2.5,
        historicalWinRate: 0.57
      });
    }

    return patterns;
  }

  /**
   * Detect Inside Bar patterns (Range consolidation)
   * Inside Bar: Current bar is completely inside previous bar's range
   */
  detectInsideBars(recentCandles) {
    const patterns = [];
    const candle = recentCandles[recentCandles.length - 1];
    const prev = recentCandles[recentCandles.length - 2];

    if (!candle || !prev) return patterns;

    // Inside bar criteria: 
    // - High < Previous High
    // - Low > Previous Low
    const isInside = candle.high < prev.high && candle.low > prev.low;
    const prevRange = prev.high - prev.low;
    const currRange = candle.high - candle.low;

    if (isInside) {
      // Determine breakout direction based on body position
      const bodyPosition = (candle.close - candle.low) / (candle.high - candle.low);
      const direction = bodyPosition > 0.5 ? 'bullish' : 'bearish';

      patterns.push({
        type: 'inside_bar',
        direction,
        location: 'current',
        previousRange: prevRange,
        currentRange: currRange,
        compressionRatio: currRange / prevRange,
        bodyPosition,
        description: `Inside Bar - Consolidation before ${direction} breakout`,
        riskRewardRatio: 2.0,
        historicalWinRate: 0.52
      });
    }

    return patterns;
  }

  /**
   * Detect Engulfing patterns (Bullish/Bearish)
   * Engulfing: Current bar completely engulfs previous bar
   */
  detectEngulfing(recentCandles) {
    const patterns = [];
    const candle = recentCandles[recentCandles.length - 1];
    const prev = recentCandles[recentCandles.length - 2];

    if (!candle || !prev) return patterns;

    // Engulfing criteria:
    // - Current bar opens inside previous bar
    // - Current bar closes outside previous bar on opposite side
    // - Current bar is larger than previous

    const currBody = Math.abs(candle.close - candle.open);
    const prevBody = Math.abs(prev.close - prev.open);
    const bodyRatio = currBody / (prevBody || 1);

    // Bullish engulfing
    if (bodyRatio > this.config.engulfingBodyRatio &&
        candle.open < prev.close &&
        candle.close > prev.open &&
        candle.close > prev.close &&
        candle.open > prev.low) {
      patterns.push({
        type: 'engulfing_bullish',
        direction: 'bullish',
        location: 'current',
        previousBody: prevBody,
        currentBody: currBody,
        bodyRatio,
        strength: Math.min(bodyRatio * 50, 100),
        description: 'Bullish Engulfing - Strong reversal signal',
        riskRewardRatio: 3.0,
        historicalWinRate: 0.60
      });
    }

    // Bearish engulfing
    if (bodyRatio > this.config.engulfingBodyRatio &&
        candle.open > prev.close &&
        candle.close < prev.open &&
        candle.close < prev.close &&
        candle.open < prev.high) {
      patterns.push({
        type: 'engulfing_bearish',
        direction: 'bearish',
        location: 'current',
        previousBody: prevBody,
        currentBody: currBody,
        bodyRatio,
        strength: Math.min(bodyRatio * 50, 100),
        description: 'Bearish Engulfing - Strong reversal signal',
        riskRewardRatio: 3.0,
        historicalWinRate: 0.59
      });
    }

    return patterns;
  }

  /**
   * Detect Two-Bar Reversal patterns
   * Two consecutive bars moving in same direction, then potential reversal
   */
  detectTwoBarReversal(recentCandles) {
    const patterns = [];
    if (recentCandles.length < 3) return patterns;

    const candle1 = recentCandles[recentCandles.length - 2];
    const candle2 = recentCandles[recentCandles.length - 1];
    const prev = recentCandles[recentCandles.length - 3];

    // Two bar setup: Two up bars followed by potential down bar
    const bar1Up = candle1.close > candle1.open;
    const bar2Up = candle2.close > candle2.open;
    const prevUp = prev.close > prev.open;

    // Bullish two-bar reversal: Down, Down, then Up signal
    const bullishSetup = !prevUp && !bar1Up && !bar2Up;
    if (bullishSetup) {
      patterns.push({
        type: 'two_bar_reversal',
        direction: 'bullish',
        location: 'setup',
        description: '2-Bar Reversal Setup - Bullish reversal likely',
        riskRewardRatio: 2.0,
        historicalWinRate: 0.54
      });
    }

    // Bearish two-bar reversal: Up, Up, then Down signal
    const bearishSetup = prevUp && bar1Up && bar2Up;
    if (bearishSetup) {
      patterns.push({
        type: 'two_bar_reversal',
        direction: 'bearish',
        location: 'setup',
        description: '2-Bar Reversal Setup - Bearish reversal likely',
        riskRewardRatio: 2.0,
        historicalWinRate: 0.53
      });
    }

    return patterns;
  }

  /**
   * Detect Volume Spike patterns
   */
  detectVolumeSpike(recentCandles, volumes) {
    if (!volumes || volumes.length === 0) return null;

    const avgVolume = this.calculateSimpleAverage(volumes.slice(-10));
    const currentVolume = volumes[volumes.length - 1];
    const volumeRatio = currentVolume / (avgVolume || 1);

    if (volumeRatio > this.config.volumeSurgeMultiplier) {
      const candle = recentCandles[recentCandles.length - 1];
      const direction = candle.close > candle.open ? 'bullish' : 'bearish';

      return {
        type: 'volume_spike',
        direction,
        location: 'current',
        volumeRatio,
        currentVolume,
        averageVolume: avgVolume,
        strength: Math.min((volumeRatio - 1) * 50, 100),
        description: `Volume Spike ${direction} - ${volumeRatio.toFixed(1)}x average`,
        riskRewardRatio: 1.8,
        historicalWinRate: 0.56
      };
    }

    return null;
  }

  /**
   * Calculate pattern confidence based on multiple factors
   */
  calculatePatternConfidence(pattern, allCandles) {
    let confidence = pattern.strength || 50;

    // Apply historical win rate weight
    confidence = (confidence * 0.6) + (pattern.historicalWinRate * 100 * 0.4);

    // Boost if multiple confirmations exist
    if (allCandles && allCandles.length > 3) {
      const recentPattern = this.checkPatternConfirmation(pattern, allCandles);
      confidence *= (1 + recentPattern * 0.2); // Up to 20% boost
    }

    // Apply learned stats if available
    const stats = this.patternStats[pattern.type];
    if (stats && stats.totalTrades > 5) {
      const learned = stats.wins / stats.totalTrades;
      confidence = (confidence * 0.5) + (learned * 100 * 0.5);
    }

    return Math.min(confidence, 100);
  }

  /**
   * Check if pattern has confirmation from other candles
   */
  checkPatternConfirmation(pattern, candles) {
    let confirmationScore = 0.5;

    // Look for volume confirmation
    if (candles.length > 1) {
      const volumes = candles.map(c => c.volume || 0);
      const avgVolume = this.calculateSimpleAverage(volumes);
      if (volumes[volumes.length - 1] > avgVolume) {
        confirmationScore += 0.2;
      }
    }

    return Math.min(confirmationScore, 1);
  }

  /**
   * Record pattern outcome for learning
   */
  recordPatternOutcome(patternType, won, profit) {
    if (this.patternStats[patternType]) {
      const stats = this.patternStats[patternType];
      stats.totalTrades++;
      if (won) {
        stats.wins++;
      } else {
        stats.losses++;
      }
      stats.avgProfit = (stats.avgProfit * (stats.totalTrades - 1) + profit) / stats.totalTrades;
    }
  }

  /**
   * Get pattern performance stats
   */
  getPatternStats() {
    const summary = {};
    for (const [type, stats] of Object.entries(this.patternStats)) {
      if (stats.totalTrades > 0) {
        summary[type] = {
          winRate: (stats.wins / stats.totalTrades * 100).toFixed(1),
          totalTrades: stats.totalTrades,
          avgProfit: stats.avgProfit.toFixed(4)
        };
      }
    }
    return summary;
  }

  /**
   * Simple average helper
   */
  calculateSimpleAverage(values) {
    if (values.length === 0) return 0;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }
}