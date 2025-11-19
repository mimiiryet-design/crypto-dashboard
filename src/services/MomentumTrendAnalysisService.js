export class MomentumTrendAnalysisService {
  constructor(config = {}) {
    this.debug = config.debug || true;
    this.momentumThresholds = {
      rsiExtreme: 10,
      stochasticExtreme: 5,
      rsiVeryExtreme: 5,
      stochasticVeryExtreme: 2
    };
    
    this.confidenceAdjustments = {
      alignedWithTrend: 1.25,
      counterTrendWeakMomentum: 1.10,
      counterTrendStrongMomentum: 1.35,
      counterTrendExtremeOscillator: 1.60,
      noTrendContext: 1.15,
      trendInOscillation: 1.20,
      trendInConsolidation: 1.15
    };
    
    this.oscillationThresholds = {
      minSwings: 3,
      rangePercentage: 0.002,
      volatilityMultiplier: 1.5
    };
  }

  analyzeMomentumStrength(indicators) {
    let momentumScore = 0;
    const signals = [];

    const { rsi, stochastic } = indicators;

    if (rsi !== undefined && rsi !== null) {
      if (rsi <= 5) {
        momentumScore += 100;
        signals.push('rsi_extreme_oversold');
      } else if (rsi <= 15) {
        momentumScore += 60;
        signals.push('rsi_strong_oversold');
      } else if (rsi >= 95) {
        momentumScore += 100;
        signals.push('rsi_extreme_overbought');
      } else if (rsi >= 85) {
        momentumScore += 60;
        signals.push('rsi_strong_overbought');
      }
    }

    if (stochastic !== undefined && stochastic !== null) {
      const { k, d } = stochastic;
      if (k !== undefined && d !== undefined) {
        if (k <= 2 && d <= 2) {
          momentumScore += 100;
          signals.push('stoch_extreme_oversold');
        } else if (k <= 10 && d <= 10) {
          momentumScore += 60;
          signals.push('stoch_strong_oversold');
        } else if (k >= 98 && d >= 98) {
          momentumScore += 100;
          signals.push('stoch_extreme_overbought');
        } else if (k >= 90 && d >= 90) {
          momentumScore += 60;
          signals.push('stoch_strong_overbought');
        }
      }
    }

    const averageMomentumScore = signals.length > 0 ? momentumScore / signals.length : 0;

    return {
      score: Math.min(100, averageMomentumScore),
      signals,
      isStrong: averageMomentumScore >= 60,
      isExtreme: averageMomentumScore >= 90,
      signalCount: signals.length
    };
  }

  analyzeTrendStrength(trendInfo) {
    const { adx, isUptrend, isDowntrend, isNeutral } = trendInfo;

    let strength = 'neutral';
    let direction = 'none';
    let score = 0;

    if (isNeutral) {
      strength = 'neutral';
      direction = 'none';
      score = 0;
    } else if (adx !== undefined && adx !== null) {
      if (adx < 20) {
        strength = 'weak';
        score = adx / 20;
      } else if (adx < 25) {
        strength = 'moderate';
        score = 0.5 + (adx - 20) / 10;
      } else if (adx < 30) {
        strength = 'strong';
        score = 0.7 + (adx - 25) / 10;
      } else {
        strength = 'very_strong';
        score = Math.min(1, 0.9 + (adx - 30) / 40);
      }

      direction = isUptrend ? 'up' : 'down';
    }

    return {
      strength,
      direction,
      score: Math.min(1, score),
      adx: adx || 0,
      isUptrend,
      isDowntrend,
      isNeutral
    };
  }

  scoreSignalValidity(signal, momentum, trend) {
    let baseConfidence = signal.confidence || 0.5;
    let adjustment = 1.0;
    let reasoning = [];

    const signalDirection = signal.direction?.toUpperCase();
    const isCounterTrend = 
      (trend.isUptrend && signalDirection === 'SELL') ||
      (trend.isDowntrend && signalDirection === 'BUY');
    
    const isReversalSignal = ['bollinger_lower', 'bollinger_upper', 'pin_bar', 'engulfing', 'rsi_oversold', 'rsi_overbought', 'stochastic_oversold', 'stochastic_overbought'].includes(signal.type);

    if (trend.isNeutral) {
      adjustment = this.confidenceAdjustments.noTrendContext;
      reasoning.push('No clear trend context - neutral momentum allowed');
    } else if (!isCounterTrend) {
      adjustment = this.confidenceAdjustments.alignedWithTrend;
      reasoning.push(`Signal aligned with ${trend.direction} trend`);
    } else {
      if (momentum.isExtreme) {
        adjustment = this.confidenceAdjustments.counterTrendExtremeOscillator;
        reasoning.push(`Counter-trend but extreme oscillator (${momentum.score.toFixed(0)} score)`);
      } else if (momentum.isStrong) {
        adjustment = this.confidenceAdjustments.counterTrendStrongMomentum;
        reasoning.push(`Counter-trend with strong momentum (${momentum.score.toFixed(0)} score)`);
      } else if (momentum.score > 0) {
        adjustment = this.confidenceAdjustments.counterTrendWeakMomentum;
        reasoning.push(`Counter-trend with weak momentum (${momentum.score.toFixed(0)} score)`);
      } else if (isReversalSignal) {
        adjustment = 1.30;
        reasoning.push('Counter-trend reversal signal - BOOSTED for oscillation');
      } else {
        adjustment = 1.05;
        reasoning.push('Counter-trend with no momentum - minor boost');
      }
    }

    const finalConfidence = Math.max(0.3, Math.min(1.0, baseConfidence * adjustment));

    return {
      originalConfidence: baseConfidence,
      adjustment,
      finalConfidence,
      isCounterTrend,
      reasoning: reasoning.join(' | '),
      acceptanceLevel: this.determineAcceptanceLevel(finalConfidence, momentum, isCounterTrend)
    };
  }

  determineAcceptanceLevel(confidence, momentum, isCounterTrend) {
    if (momentum.isExtreme && confidence >= 0.7) {
      return 'accept_high_priority';
    }

    if (momentum.isStrong && confidence >= 0.65) {
      return 'accept_with_confidence';
    }

    if (!isCounterTrend && confidence >= 0.6) {
      return 'accept_aligned';
    }

    if (confidence >= 0.8) {
      return 'accept_high_confidence';
    }

    if (confidence >= 0.55) {
      return 'accept_moderate';
    }

    if (confidence >= 0.5) {
      return 'accept_with_confidence';
    }

    return 'reject';
  }

  determineAcceptanceLevelWithContext(confidence, momentum, isCounterTrend, isReversalSignal, isOscillatingMarket) {
    if (isReversalSignal && isOscillatingMarket) {
      if (confidence >= 0.45) return 'accept_reversal_oscillating';
      if (confidence >= 0.40) return 'accept_reversal_oscillating_weak';
    }

    return this.determineAcceptanceLevel(confidence, momentum, isCounterTrend);
  }

  detectOscillationPattern(priceData) {
    if (!priceData || priceData.length < 5) {
      return { isOscillating: false, swingCount: 0, volatility: 0 };
    }

    const closes = priceData.map(c => c.close);
    const recentCandles = closes.slice(-20);
    
    let swingCount = 0;
    let directions = [];
    
    for (let i = 1; i < recentCandles.length; i++) {
      if (recentCandles[i] > recentCandles[i - 1]) {
        if (directions[directions.length - 1] !== 'up') {
          directions.push('up');
          swingCount++;
        }
      } else if (recentCandles[i] < recentCandles[i - 1]) {
        if (directions[directions.length - 1] !== 'down') {
          directions.push('down');
          swingCount++;
        }
      }
    }

    const min = Math.min(...recentCandles);
    const max = Math.max(...recentCandles);
    const range = (max - min) / min;
    const volatility = (range / recentCandles.length) * 100;

    const isOscillating = swingCount >= 3;

    return {
      isOscillating,
      swingCount,
      volatility,
      range,
      directions: directions.join('-')
    };
  }

  detectConsolidation(priceData, trendInfo) {
    if (!priceData || priceData.length < 10) {
      return { isConsolidating: false, ratio: 0 };
    }

    const closes = priceData.map(c => c.close);
    const recentCloses = closes.slice(-15);
    
    const min = Math.min(...recentCloses);
    const max = Math.max(...recentCloses);
    const range = max - min;
    const avgPrice = recentCloses.reduce((a, b) => a + b, 0) / recentCloses.length;
    const rangeRatio = range / avgPrice;

    const isConsolidating = rangeRatio < 0.005;

    return {
      isConsolidating,
      ratio: rangeRatio,
      range,
      min,
      max
    };
  }

  validateTrendWithPriceStructure(priceData, trendInfo) {
    if (!priceData || priceData.length < 10) {
      return { isValid: true, confidence: 1.0, reason: 'Insufficient data' };
    }

    const closes = priceData.map(c => c.close);
    const highs = priceData.map(c => c.high);
    const lows = priceData.map(c => c.low);
    
    const recentCloses = closes.slice(-10);
    const recentHighs = highs.slice(-10);
    const recentLows = lows.slice(-10);

    let higherHighs = 0;
    let higherLows = 0;
    let lowerHighs = 0;
    let lowerLows = 0;

    for (let i = 1; i < recentCloses.length; i++) {
      if (recentHighs[i] > recentHighs[i - 1]) higherHighs++;
      else lowerHighs++;
      
      if (recentLows[i] > recentLows[i - 1]) higherLows++;
      else lowerLows++;
    }

    const uptrendStructure = higherHighs >= 4 && higherLows >= 4;
    const downtrendStructure = lowerHighs >= 4 && lowerLows >= 4;

    if (trendInfo.isUptrend && !uptrendStructure) {
      return {
        isValid: false,
        confidence: 0.7,
        reason: `ADX says uptrend but price structure shows ${higherHighs} HH, ${higherLows} HL (need 4+)`
      };
    }

    if (trendInfo.isDowntrend && !downtrendStructure) {
      return {
        isValid: false,
        confidence: 0.7,
        reason: `ADX says downtrend but price structure shows ${lowerHighs} LH, ${lowerLows} LL (need 4+)`
      };
    }

    return { isValid: true, confidence: 1.0, reason: 'Price structure matches trend' };
  }

  processSignals(signals, indicators, trendInfo, priceData) {
    if (!signals || signals.length === 0) {
      return { processed: [], summary: { totalSignals: 0, accepted: 0, rejected: 0 } };
    }

    const momentum = this.analyzeMomentumStrength(indicators);
    const trend = this.analyzeTrendStrength(trendInfo);
    const oscillation = this.detectOscillationPattern(priceData);
    const consolidation = this.detectConsolidation(priceData, trendInfo);
    const priceValidation = this.validateTrendWithPriceStructure(priceData, trendInfo);

    const processed = signals.map(signal => {
      let scoring = this.scoreSignalValidity(signal, momentum, trend);
      
      const isTrendSignal = ['adx_breakout', 'macd_bullish', 'macd_bearish'].includes(signal.type);
      const isReversalSignal = ['bollinger_lower', 'bollinger_upper', 'pin_bar', 'engulfing', 'rsi_oversold', 'rsi_overbought', 'stochastic_oversold', 'stochastic_overbought'].includes(signal.type);
      
      if (isTrendSignal && oscillation.isOscillating) {
        const adjustment = 0.65;
        scoring.adjustment *= adjustment;
        scoring.finalConfidence = Math.max(0.3, Math.min(1.0, scoring.finalConfidence * adjustment));
        scoring.reasoning += ` | Discounted for oscillating market (${oscillation.swingCount} swings)`;
      }
      
      if (isReversalSignal && oscillation.isOscillating) {
        const adjustment = 1.3;
        scoring.adjustment *= adjustment;
        scoring.finalConfidence = Math.max(0.3, Math.min(1.0, scoring.finalConfidence * adjustment));
        scoring.reasoning += ` | Boosted 1.3x: reversal signal in oscillating market`;
      }
      
      if (isTrendSignal && consolidation.isConsolidating) {
        const adjustment = this.confidenceAdjustments.trendInConsolidation;
        scoring.adjustment *= adjustment;
        scoring.finalConfidence = Math.max(0.3, Math.min(1.0, scoring.finalConfidence * adjustment));
        scoring.reasoning += ` | Discounted: consolidation range ${(consolidation.ratio * 100).toFixed(3)}%`;
      }
      
      if (isTrendSignal && !priceValidation.isValid) {
        const adjustment = 0.6;
        scoring.adjustment *= adjustment;
        scoring.finalConfidence = Math.max(0.3, Math.min(1.0, scoring.finalConfidence * adjustment));
        scoring.reasoning += ` | ${priceValidation.reason}`;
      }

      const finalAcceptanceLevel = this.determineAcceptanceLevelWithContext(scoring.finalConfidence, momentum, scoring.isCounterTrend, isReversalSignal, oscillation.isOscillating);

      return {
        ...signal,
        momentumAnalysis: {
          score: momentum.score,
          isStrong: momentum.isStrong,
          isExtreme: momentum.isExtreme,
          signals: momentum.signals
        },
        trendAnalysis: {
          direction: trend.direction,
          strength: trend.strength,
          score: trend.score,
          adx: trend.adx
        },
        oscillationAnalysis: {
          isOscillating: oscillation.isOscillating,
          swingCount: oscillation.swingCount,
          directions: oscillation.directions
        },
        consolidationAnalysis: {
          isConsolidating: consolidation.isConsolidating,
          ratio: consolidation.ratio
        },
        confidenceAdjustment: scoring.adjustment,
        adjustedConfidence: scoring.finalConfidence,
        counterTrend: scoring.isCounterTrend,
        acceptanceLevel: finalAcceptanceLevel,
        reasoning: scoring.reasoning
      };
    });

    const reversalSignals = processed.filter(s => 
      ['bollinger_lower', 'bollinger_upper', 'pin_bar', 'engulfing'].includes(s.type)
    );
    
    const accepted = processed.filter(s => {
      const isReversal = ['bollinger_lower', 'bollinger_upper', 'pin_bar', 'engulfing'].includes(s.type);
      const isOscillatingMarket = oscillation.isOscillating;
      
      if (isReversal && isOscillatingMarket && s.adjustedConfidence >= 0.45) {
        return true;
      }
      
      return s.acceptanceLevel !== 'reject';
    });
    
    const summary = {
      totalSignals: signals.length,
      accepted: accepted.length,
      rejected: processed.filter(s => {
        const isReversal = ['bollinger_lower', 'bollinger_upper', 'pin_bar', 'engulfing'].includes(s.type);
        const isOscillatingMarket = oscillation.isOscillating;
        if (isReversal && isOscillatingMarket && s.adjustedConfidence >= 0.45) return false;
        return s.acceptanceLevel === 'reject';
      }).length,
      momentumScore: momentum.score.toFixed(0),
      trendDirection: trend.direction,
      trendStrength: trend.strength,
      trendADX: trend.adx.toFixed(2),
      isOscillating: oscillation.isOscillating,
      swingCount: oscillation.swingCount,
      isConsolidating: consolidation.isConsolidating,
      priceStructureValid: priceValidation.isValid
    };

    if (this.debug) {
      const state = oscillation.isOscillating ? `OSCILLATING(${oscillation.swingCount} swings)` 
                   : consolidation.isConsolidating ? `CONSOLIDATING` 
                   : `${trend.direction.toUpperCase()}`;
      console.log(`[MomentumTrendAnalysis] ${summary.accepted}/${summary.totalSignals} signals | Momentum: ${summary.momentumScore} | Trend: ${state} | Price Valid: ${priceValidation.isValid}`);
    }

    return { processed, summary };
  }

  shouldAllowCounterTrendTrade(signal, momentum, trend) {
    if (trend.isNeutral) return true;

    const signalDirection = signal.direction?.toUpperCase();
    const isCounterTrend = 
      (trend.isUptrend && signalDirection === 'SELL') ||
      (trend.isDowntrend && signalDirection === 'BUY');

    if (!isCounterTrend) return true;

    if (momentum.isExtreme) return true;

    if (momentum.isStrong && trend.strength === 'weak') return true;

    if (momentum.score >= 70 && trend.strength !== 'very_strong') return true;

    return false;
  }

  getSignalTypeWeight(signalType) {
    const weights = {
      'rsi_oversold': 0.7,
      'rsi_overbought': 0.7,
      'stochastic_oversold': 0.75,
      'stochastic_overbought': 0.75,
      'bollinger_lower': 0.65,
      'bollinger_upper': 0.65,
      'pin_bar': 0.8,
      'engulfing': 0.85,
      'adx_breakout': 0.7,
      'macd_bullish': 0.65,
      'macd_bearish': 0.65
    };

    return weights[signalType] || 0.6;
  }
}

export default MomentumTrendAnalysisService;
