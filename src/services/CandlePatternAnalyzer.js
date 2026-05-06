/**
 * ⚡ CANDLE PATTERN ANALYZER ⚡
 * 
 * Advanced price action & candle structure analysis
 * Detects high-probability patterns independent of indicators
 * 
 * Patterns:
 * - Pin bars (reversal rejection)
 * - Engulfing (reversal confirmation)
 * - Inside bars (breakout pending)
 * - Harami (reversal brewing)
 * - Volume divergence (price/volume mismatch)
 * - Breakout confirmation (volume surge)
 */

export class CandlePatternAnalyzer {
  constructor() {
    this.patterns = [];
    this.volumeMetrics = {};
  }

  /**
   * MASTER ANALYSIS: Detect all candle patterns & volume signals
   * Returns patterns with confidence scores
   * Timeframe-aware: disables unreliable patterns on low timeframes
   */
  analyzeCandles(priceData, volumeData, timeframe = '1m') {
    if (!priceData || priceData.length < 5) return { patterns: [], volumeAnalysis: {}, signal: 0, strength: 0 };

    // Validate volumeData - must be an array
    if (!Array.isArray(volumeData)) {
      volumeData = [];
    }

    // Parse timeframe to minutes for pattern filtering
    const timeframeMinutes = this.parseTimeframe(timeframe);
    const disablePinBars = timeframeMinutes < 240;
    const disableEngulfing = timeframeMinutes < 60;

    const patterns = [];
    const currentCandle = priceData[priceData.length - 1];
    const previousCandle = priceData[priceData.length - 2];

    if (!disablePinBars) {
      patterns.push(this.detectPinBar(currentCandle, previousCandle, priceData));
    }
    if (!disableEngulfing) {
      patterns.push(this.detectEngulfing(currentCandle, previousCandle));
    }
    patterns.push(this.detectInsideBar(currentCandle, previousCandle));
    patterns.push(this.detectHarami(currentCandle, previousCandle));
    patterns.push(this.detectTweezerPattern(currentCandle, previousCandle, priceData));

    const volumeAnalysis = this.analyzeVolume(priceData, volumeData);
    
    const filteredPatterns = patterns.filter(p => p && p.detected);
    
    return {
      patterns: filteredPatterns,
      volumeAnalysis,
      signal: this.synthesizePatternSignal(filteredPatterns, volumeAnalysis),
      strength: this.calculatePatternStrength(filteredPatterns),
      recommendation: this.getPatternRecommendation(filteredPatterns, volumeAnalysis)
    };
  }

  // ============================================
  // PATTERN DETECTION
  // ============================================

  /**
   * PIN BAR: Long wick rejection (wick 2x+ body size)
   * - Bullish pin: Open/close near top, long lower wick
   * - Bearish pin: Open/close near bottom, long upper wick
   */
  detectPinBar(current, previous, priceData) {
    const bodySize = Math.abs(current.close - current.open);
    const totalRange = current.high - current.low;
    
    if (totalRange === 0 || bodySize === 0) {
      return { detected: false };
    }

    const wickRatio = totalRange / bodySize;
    const bodyPercentage = (bodySize / totalRange) * 100;

    // Pin bar: wick 2x+ body, body < 30% of range
    if (wickRatio >= 2 && bodyPercentage < 30) {
      const isBullish = current.close > current.open;
      const lowerWick = current.open - current.low;
      const upperWick = current.high - current.close;
      
      // Bullish pin: long lower wick
      if (isBullish && lowerWick > upperWick * 1.5) {
        return {
          detected: true,
          type: 'PIN_BAR_BULLISH',
          direction: 'BUY',
          bodyPercentage,
          wickRatio,
          confidence: Math.min(0.8, 0.5 + (wickRatio - 2) * 0.15), // 0.5-0.8
          level: current.low,
          strength: 'HIGH'
        };
      }
      
      // Bearish pin: long upper wick
      if (!isBullish && upperWick > lowerWick * 1.5) {
        return {
          detected: true,
          type: 'PIN_BAR_BEARISH',
          direction: 'SELL',
          bodyPercentage,
          wickRatio,
          confidence: Math.min(0.8, 0.5 + (wickRatio - 2) * 0.15),
          level: current.high,
          strength: 'HIGH'
        };
      }
    }

    return { detected: false };
  }

  /**
   * ENGULFING: Current candle completely contains previous
   * Bullish: Current close > previous open, current open < previous close
   */
  detectEngulfing(current, previous) {
    const isBullish = current.close > current.open;
    
    // Bullish engulfing: completely wraps bearish candle
    if (
      isBullish &&
      current.open < previous.close &&
      current.close > previous.open &&
      current.open <= previous.close &&
      current.close >= previous.open
    ) {
      const engulfSize = current.close - current.open;
      const prevSize = Math.abs(previous.close - previous.open);
      const sizeRatio = engulfSize / (prevSize || 1);

      return {
        detected: true,
        type: 'ENGULFING_BULLISH',
        direction: 'BUY',
        confidence: Math.min(0.75, 0.55 + sizeRatio * 0.1), // 0.55-0.75
        sizeRatio,
        strength: sizeRatio > 1.2 ? 'HIGH' : 'MODERATE'
      };
    }

    // Bearish engulfing: completely wraps bullish candle
    const isBearish = current.close < current.open;
    if (
      isBearish &&
      current.open > previous.close &&
      current.close < previous.open &&
      current.open >= previous.close &&
      current.close <= previous.open
    ) {
      const engulfSize = current.open - current.close;
      const prevSize = Math.abs(previous.close - previous.open);
      const sizeRatio = engulfSize / (prevSize || 1);

      return {
        detected: true,
        type: 'ENGULFING_BEARISH',
        direction: 'SELL',
        confidence: Math.min(0.75, 0.55 + sizeRatio * 0.1),
        sizeRatio,
        strength: sizeRatio > 1.2 ? 'HIGH' : 'MODERATE'
      };
    }

    return { detected: false };
  }

  /**
   * INSIDE BAR: Current candle is smaller than previous
   * Indicates potential breakout pending
   */
  detectInsideBar(current, previous) {
    const currentRange = current.high - current.low;
    const previousRange = previous.high - previous.low;
    
    if (
      current.high < previous.high &&
      current.low > previous.low &&
      currentRange < previousRange
    ) {
      const rangeRatio = currentRange / previousRange;
      const direction = current.close > current.open ? 'BUY' : 'SELL';

      return {
        detected: true,
        type: 'INSIDE_BAR',
        direction,
        rangeRatio,
        confidence: 0.45 + (1 - rangeRatio) * 0.2, // 0.45-0.65
        level: direction === 'BUY' ? current.high : current.low,
        strength: rangeRatio < 0.5 ? 'HIGH' : 'MODERATE',
        breakoutLikelihood: 1 - rangeRatio
      };
    }

    return { detected: false };
  }

  /**
   * HARAMI: Small candle inside previous (reversal signal)
   * Opposite direction to previous candle
   */
  detectHarami(current, previous) {
    const prevBodySize = Math.abs(previous.close - previous.open);
    const currBodySize = Math.abs(current.close - current.open);
    const prevRange = previous.high - previous.low;

    // Current inside previous + opposite direction
    const currInsidePrev =
      current.high < previous.high && current.low > previous.low;
    
    const currBodySmaller = currBodySize < prevBodySize * 0.5;
    const prevBullish = previous.close > previous.open;
    const currBullish = current.close > current.open;
    const oppositeDirection = prevBullish !== currBullish;

    if (currInsidePrev && currBodySmaller && oppositeDirection) {
      const direction = currBullish ? 'BUY' : 'SELL';
      
      return {
        detected: true,
        type: 'HARAMI',
        direction,
        confidence: 0.50, // Moderate confidence, needs confirmation
        bodyRatio: currBodySize / prevBodySize,
        strength: 'MODERATE'
      };
    }

    return { detected: false };
  }

  /**
   * TWEEZER: Similar highs/lows on consecutive candles
   * Support/resistance confirmation
   */
  detectTweezerPattern(current, previous, priceData) {
    const tolerance = 0.001; // 0.1% tolerance

    // Check if current high ≈ previous high (within tolerance)
    const highTweezer =
      Math.abs(current.high - previous.high) / previous.high < tolerance;
    
    // Check if current low ≈ previous low (within tolerance)
    const lowTweezer =
      Math.abs(current.low - previous.low) / previous.low < tolerance;

    if (highTweezer || lowTweezer) {
      // Count recent touches of this level
      const level = highTweezer ? current.high : current.low;
      const touches = this.countLevelTouches(priceData, level, tolerance);

      return {
        detected: true,
        type: highTweezer ? 'TWEEZER_TOP' : 'TWEEZER_BOTTOM',
        direction: highTweezer ? 'SELL' : 'BUY',
        level,
        touches,
        confidence: Math.min(0.70, 0.45 + touches * 0.08), // More touches = higher confidence
        strength: touches >= 3 ? 'HIGH' : 'MODERATE'
      };
    }

    return { detected: false };
  }

  countLevelTouches(priceData, level, tolerance) {
    if (!level || level === 0) return 0;
    
    let touches = 0;
    const recentCandles = priceData.slice(-20);

    for (const candle of recentCandles) {
      const highDiff = Math.abs(candle.high - level) / level;
      const lowDiff = Math.abs(candle.low - level) / level;
      
      if (highDiff < tolerance || lowDiff < tolerance) {
        touches++;
      }
    }

    return touches;
  }

  // ============================================
  // VOLUME ANALYSIS
  // ============================================

  /**
   * VOLUME ANALYSIS: Confirm patterns with volume
   * - Volume confirmation: High volume on breakout
   * - Volume divergence: Price up, volume down = weak
   * - Volume accumulation: Increasing volume before breakout
   */
  analyzeVolume(priceData, volumeData) {
    // Defensive: check if volumeData is actually an array with data
    if (!Array.isArray(volumeData) || !volumeData || volumeData.length < 20) {
      return { signal: 0, confidence: 0, isAboveAverage: false, isSignificant: false, breakoutConfirmed: false };
    }

    try {
      const current = volumeData[volumeData.length - 1];
      const avgVolume = this.calculateAverageVolume(volumeData, 20);
      const volumeRatio = current / avgVolume;
      
      // Safety check for NaN/Infinity
      if (!isFinite(volumeRatio) || avgVolume === 0) {
        return { signal: 0, confidence: 0, isAboveAverage: false, isSignificant: false, breakoutConfirmed: false };
      }

      const analysis = {
        currentVolume: current,
        avgVolume: avgVolume,
        volumeRatio,
        isAboveAverage: volumeRatio > 1.2,
        isSignificant: volumeRatio > 1.5
      };

      // Volume divergence detection
      const priceMovement = this.calculatePriceMovement(priceData);
      analysis.divergence = this.detectVolumeDivergence(priceMovement, volumeRatio);

      // Breakout confirmation
      analysis.breakoutConfirmed = analysis.isSignificant && priceMovement.isSignificant;

      // Volume trend
      analysis.volumeTrend = this.analyzeVolumeTrend(volumeData);

      return analysis;
    } catch (error) {
      console.warn('⚠️ Volume analysis error:', error.message);
      return { signal: 0, confidence: 0, isAboveAverage: false, isSignificant: false, breakoutConfirmed: false };
    }
  }

  calculateAverageVolume(volumeData, period) {
    if (!Array.isArray(volumeData) || volumeData.length === 0) {
      return 0;
    }
    const recent = volumeData.slice(-period);
    if (recent.length === 0) return 0;
    return recent.reduce((a, b) => a + b, 0) / recent.length;
  }

  calculatePriceMovement(priceData) {
    const current = priceData[priceData.length - 1];
    const previous = priceData[priceData.length - 2];

    const movement = ((current.close - previous.close) / previous.close) * 100;
    const absMovement = Math.abs(movement);

    return {
      movement,
      isPositive: movement > 0,
      isSignificant: absMovement > 0.3
    };
  }

  detectVolumeDivergence(priceMovement, volumeRatio) {
    // Price up but volume down = weak (bearish divergence)
    if (priceMovement.isPositive && volumeRatio < 1) {
      return {
        detected: true,
        type: 'BEARISH_DIVERGENCE',
        signal: 'SELL',
        confidence: 0.4
      };
    }

    // Price down but volume down = weak (bullish divergence)
    if (!priceMovement.isPositive && volumeRatio < 1) {
      return {
        detected: true,
        type: 'BULLISH_DIVERGENCE',
        signal: 'BUY',
        confidence: 0.4
      };
    }

    return { detected: false };
  }

  analyzeVolumeTrend(volumeData) {
    if (!Array.isArray(volumeData) || volumeData.length < 25) {
      return { trend: 'NEUTRAL', strength: 0 };
    }

    try {
      const recent5 = volumeData.slice(-5);
      const avgRecent = recent5.length > 0 ? recent5.reduce((a, b) => a + b, 0) / recent5.length : 0;
      
      const earlier20 = volumeData.slice(-25, -5);
      const avgEarlier = earlier20.length > 0 ? earlier20.reduce((a, b) => a + b, 0) / earlier20.length : 0;

      if (avgEarlier === 0) {
        return { trend: 'NEUTRAL', strength: 0 };
      }

      if (avgRecent > avgEarlier * 1.1) {
        return { trend: 'INCREASING', strength: (avgRecent / avgEarlier - 1) * 100 };
      } else if (avgRecent < avgEarlier * 0.9) {
        return { trend: 'DECREASING', strength: (1 - avgRecent / avgEarlier) * 100 };
      }

      return { trend: 'NEUTRAL', strength: 0 };
    } catch (error) {
      return { trend: 'NEUTRAL', strength: 0 };
    }
  }

  // ============================================
  // SIGNAL SYNTHESIS
  // ============================================

  /**
   * Synthesize patterns into unified signal
   * Considers pattern agreement and volume confirmation
   */
  synthesizePatternSignal(patterns, volumeAnalysis) {
    if (patterns.length === 0) return 0;

    let bullSignal = 0;
    let bearSignal = 0;
    let totalConfidence = 0;

    for (const pattern of patterns) {
      if (pattern.direction === 'BUY') {
        bullSignal += pattern.confidence || 0.5;
      } else if (pattern.direction === 'SELL') {
        bearSignal += pattern.confidence || 0.5;
      }
      totalConfidence += pattern.confidence || 0.5;
    }

    // Volume divergence adjustments
    if (volumeAnalysis.divergence?.detected) {
      const divergenceSignal = volumeAnalysis.divergence.signal === 'BUY' ? 1 : -1;
      const neutralizer = divergenceSignal > 0 ? bullSignal : bearSignal;
      
      // Reduce opposing signal if divergence exists
      if (neutralizer === bullSignal && divergenceSignal < 0) {
        bullSignal *= 0.7;
      } else if (neutralizer === bearSignal && divergenceSignal > 0) {
        bearSignal *= 0.7;
      }
    }

    // Normalize to -1 to +1
    const netSignal = (bullSignal - bearSignal) / (totalConfidence || 1);
    return Math.max(-1, Math.min(1, netSignal));
  }

  calculatePatternStrength(patterns) {
    if (patterns.length === 0) return 0;

    const avgConfidence = patterns.reduce((sum, p) => sum + (p.confidence || 0), 0) / patterns.length;
    const patternCount = patterns.length;

    // More patterns = stronger signal
    return Math.min(1, avgConfidence * (1 + patternCount * 0.15));
  }

  getPatternRecommendation(patterns, volumeAnalysis) {
    if (patterns.length === 0) return 'NO_PATTERN';

    const buyPatterns = patterns.filter(p => p.direction === 'BUY').length;
    const sellPatterns = patterns.filter(p => p.direction === 'SELL').length;

    if (buyPatterns > sellPatterns) {
      // Check volume confirmation
      if (volumeAnalysis.breakoutConfirmed || volumeAnalysis.isSignificant) {
        return 'BUY_CONFIRMED';
      }
      return 'BUY_PENDING';
    } else if (sellPatterns > buyPatterns) {
      if (volumeAnalysis.breakoutConfirmed || volumeAnalysis.isSignificant) {
        return 'SELL_CONFIRMED';
      }
      return 'SELL_PENDING';
    }

    return 'NEUTRAL';
  }

  /**
   * Get detailed candle structure metrics
   */
  getCandleMetrics(priceData) {
    if (!priceData || priceData.length === 0) return null;

    const current = priceData[priceData.length - 1];
    const bodySize = Math.abs(current.close - current.open);
    const totalRange = current.high - current.low;
    const lowerWick = Math.min(current.open, current.close) - current.low;
    const upperWick = current.high - Math.max(current.open, current.close);

    return {
      bodySize,
      totalRange,
      lowerWick,
      upperWick,
      bodyPercentage: (bodySize / (totalRange || 1)) * 100,
      wickRatio: (totalRange || 1) / (bodySize || 1),
      direction: current.close > current.open ? 'BULLISH' : 'BEARISH'
    };
  }

  /**
   * Parse timeframe string to minutes
   * Converts '1m', '5m', '1h', '4h', '1d' to numeric minutes
   */
  parseTimeframe(timeframe) {
    const map = {
      '1m': 1,
      '5m': 5,
      '15m': 15,
      '30m': 30,
      '1h': 60,
      '2h': 120,
      '4h': 240,
      '6h': 360,
      '1d': 1440,
      '1w': 10080
    };
    return map[timeframe] || 1;
  }
}
