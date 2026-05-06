/**
 * ⚡ ADX BINARY SIGNAL GENERATOR ⚡
 * 
 * Pure trend-following strategy for binary options trading
 * Uses Average Directional Index (ADX) + Directional Indicators (DI+/DI-)
 * 
 * Strategy:
 * - Only generates signals when trend is STRONG (threshold < ADX < upper bound)
 * - BUY: DI+ > DI- with strong ADX
 * - SELL: DI- > DI+ with strong ADX
 * - Rejects weak trends (ADX < threshold)
 * - Rejects exhausted trends (ADX > upper bound) - indicates reversals
 * - Extreme DI values (>80) suggest whipsaw risk
 * 
 * Settings are linked to MultiTimeframeSettingsProvider for Early ADX controls
 */

import { getADXSettings } from './MultiTimeframeSettingsProvider';

export class ADXBinarySignalGenerator {
  constructor(config = {}) {
    this.config = {
      adxPeriod: config.adxPeriod || 14,
      diExtremeThreshold: config.diExtremeThreshold || 80,
      diDiffThreshold: config.diDiffThreshold || 5,
      debug: config.debug || false
    };
    
    this.updateADXThresholds();
  }

  getAdaptiveConfig(timeframe) {
    const configs = {
      '1m': {
        adxPeriod: 10,
        adxStrongTrendThreshold: 22,
        adxExhaustionThreshold: 60,
        confidenceMultiplier: 0.80,
        minCandles: 40
      },
      '3m': {
        adxPeriod: 12,
        adxStrongTrendThreshold: 24,
        adxExhaustionThreshold: 62,
        confidenceMultiplier: 0.85,
        minCandles: 50
      },
      '5m': {
        adxPeriod: 14,
        adxStrongTrendThreshold: 25,
        adxExhaustionThreshold: 65,
        confidenceMultiplier: 0.90,
        minCandles: 60
      },
      '15m': {
        adxPeriod: 14,
        adxStrongTrendThreshold: 25,
        adxExhaustionThreshold: 65,
        confidenceMultiplier: 0.95,
        minCandles: 70
      },
      '30m': {
        adxPeriod: 16,
        adxStrongTrendThreshold: 26,
        adxExhaustionThreshold: 68,
        confidenceMultiplier: 0.96,
        minCandles: 80
      },
      '1h': {
        adxPeriod: 18,
        adxStrongTrendThreshold: 27,
        adxExhaustionThreshold: 70,
        confidenceMultiplier: 0.98,
        minCandles: 90
      },
      '4h': {
        adxPeriod: 21,
        adxStrongTrendThreshold: 28,
        adxExhaustionThreshold: 75,
        confidenceMultiplier: 1.0,
        minCandles: 100,
        minConfidence: 0.88
      }
    };

    return configs[timeframe] || configs['1m'];
  }

  updateADXThresholds() {
    try {
      const adxSettings = getADXSettings();
      this.config.adxStrongTrendThreshold = adxSettings.earlyADXThreshold || 25;
      this.config.adxExhaustionThreshold = adxSettings.adxUpperBound || 65;
      this.config.adxVeryStrongThreshold = Math.min(
        this.config.adxStrongTrendThreshold + 15,
        this.config.adxExhaustionThreshold - 5
      );
      
      if (this.config.debug) {
        console.log(`[ADX Generator] Thresholds updated: ${this.config.adxStrongTrendThreshold}-${this.config.adxExhaustionThreshold}`);
      }
    } catch (error) {
      this.config.adxStrongTrendThreshold = 25;
      this.config.adxExhaustionThreshold = 65;
      this.config.adxVeryStrongThreshold = 40;
    }
  }

  analyze(priceData, timeframe = '1m') {
    this.updateADXThresholds();
    const adaptiveConfig = this.getAdaptiveConfig(timeframe);
    
    if (!priceData || priceData.length < adaptiveConfig.minCandles) {
      return {
        signal: null,
        confidence: 0,
        reasoning: `Insufficient data (need ${adaptiveConfig.minCandles}, have ${priceData?.length || 0})`,
        timeframe,
        adaptive: true
      };
    }

    const { adx, diPlus, diMinus } = this.calculateADX(priceData, adaptiveConfig.adxPeriod);
    
    if (adx.length === 0) {
      return {
        signal: null,
        confidence: 0,
        reasoning: 'ADX calculation failed',
        timeframe
      };
    }

    const currentADX = adx[adx.length - 1];
    const currentDIPlus = diPlus[diPlus.length - 1];
    const currentDIMinus = diMinus[diMinus.length - 1];
    const prevDIPlus = diPlus.length > 1 ? diPlus[diPlus.length - 2] : currentDIPlus;
    const prevDIMinus = diMinus.length > 1 ? diMinus[diMinus.length - 2] : currentDIMinus;

    let signal = null;
    let confidence = 0;
    let reasoning = '';

    const thresholdMin = adaptiveConfig.adxStrongTrendThreshold;
    const thresholdMax = adaptiveConfig.adxExhaustionThreshold;

    // Trend too weak - reject signal
    if (currentADX < thresholdMin) {
      reasoning = `ADX ${currentADX.toFixed(1)} too weak (minimum: ${thresholdMin})`;
      return {
        signal: null,
        confidence: 0,
        reasoning,
        metrics: {
          adx: currentADX,
          diPlus: currentDIPlus,
          diMinus: currentDIMinus
        },
        timeframe,
        adaptive: true
      };
    }

    // Trend too strong/exhausted - reject signal
    if (currentADX > thresholdMax) {
      reasoning = `ADX ${currentADX.toFixed(1)} too strong/exhausted (maximum: ${thresholdMax})`;
      return {
        signal: null,
        confidence: 0,
        reasoning,
        metrics: {
          adx: currentADX,
          diPlus: currentDIPlus,
          diMinus: currentDIMinus
        },
        timeframe,
        adaptive: true
      };
    }

    // DI+ crossover above DI- (BUY signal)
    if (prevDIPlus <= prevDIMinus && currentDIPlus > currentDIMinus) {
      signal = 'BUY';
      confidence = 0.95;
      reasoning = `DI+ ${currentDIPlus.toFixed(1)} crossed above DI- ${currentDIMinus.toFixed(1)} with ADX ${currentADX.toFixed(1)} (strong uptrend)`;
    }
    // DI- crossover above DI+ (SELL signal)
    else if (prevDIMinus <= prevDIPlus && currentDIMinus > currentDIPlus) {
      signal = 'SELL';
      confidence = 0.95;
      reasoning = `DI- ${currentDIMinus.toFixed(1)} crossed above DI+ ${currentDIPlus.toFixed(1)} with ADX ${currentADX.toFixed(1)} (strong downtrend)`;
    }
    // DI+ already above DI- (continued uptrend)
    else if (currentDIPlus > currentDIMinus) {
      signal = 'BUY';
      confidence = 0.80;
      reasoning = `DI+ ${currentDIPlus.toFixed(1)} > DI- ${currentDIMinus.toFixed(1)} with ADX ${currentADX.toFixed(1)} (uptrend continues)`;
    }
    // DI- already above DI+ (continued downtrend)
    else if (currentDIMinus > currentDIPlus) {
      signal = 'SELL';
      confidence = 0.80;
      reasoning = `DI- ${currentDIMinus.toFixed(1)} > DI+ ${currentDIPlus.toFixed(1)} with ADX ${currentADX.toFixed(1)} (downtrend continues)`;
    }

    if (signal && confidence > 0) {
      confidence = Math.min(confidence * adaptiveConfig.confidenceMultiplier, 0.99);
      if (adaptiveConfig.minConfidence && confidence < adaptiveConfig.minConfidence) {
        signal = null;
        confidence = 0;
        reasoning = `Signal confidence ${(confidence * 100).toFixed(0)}% below minimum ${(adaptiveConfig.minConfidence * 100).toFixed(0)}%`;
      }
    }

    if (this.config.debug && signal) {
      console.log(`🎯 [ADX Binary Signal - Adaptive] @ ${timeframe}:`, {
        signal,
        confidence: `${(confidence * 100).toFixed(0)}%`,
        ADX: currentADX.toFixed(1),
        DI_Plus: currentDIPlus.toFixed(1),
        DI_Minus: currentDIMinus.toFixed(1),
        adaptive: true,
        reasoning
      });
    }

    return {
      signal,
      confidence,
      reasoning,
      metrics: {
        adx: currentADX,
        diPlus: currentDIPlus,
        diMinus: currentDIMinus,
        trendStrength: (currentADX / 100)
      },
      timeframe,
      adaptive: true,
      adaptiveConfig: {
        adxPeriod: adaptiveConfig.adxPeriod,
        adxStrongTrendThreshold: adaptiveConfig.adxStrongTrendThreshold,
        adxExhaustionThreshold: adaptiveConfig.adxExhaustionThreshold
      }
    };
  }

  /**
   * Get current ADX thresholds
   */
  getThresholds() {
    return {
      minimum: this.config.adxStrongTrendThreshold,
      maximum: this.config.adxExhaustionThreshold,
      veryStrong: this.config.adxVeryStrongThreshold
    };
  }

  /**
   * Calculate ADX, DI+, DI- indicators
   */
  calculateADX(data, period = 14) {
    const highs = data.map(d => d.high);
    const lows = data.map(d => d.low);
    const closes = data.map(d => d.close);
    
    const plusDM = [];
    const minusDM = [];
    const tr = [];
    
    for (let i = 1; i < highs.length; i++) {
      const upMove = highs[i] - highs[i - 1];
      const downMove = lows[i - 1] - lows[i];
      
      plusDM.push(upMove > downMove && upMove > 0 ? upMove : 0);
      minusDM.push(downMove > upMove && downMove > 0 ? downMove : 0);
      
      const trValue = Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      );
      tr.push(trValue);
    }
    
    const adx = [];
    const diPlus = [];
    const diMinus = [];
    
    for (let i = period - 1; i < tr.length; i++) {
      const sumTR = tr.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      const sumPlusDM = plusDM.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      const sumMinusDM = minusDM.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      
      if (sumTR === 0) {
        adx.push(0);
        diPlus.push(0);
        diMinus.push(0);
        continue;
      }
      
      const plusDIValue = (sumPlusDM / sumTR) * 100;
      const minusDIValue = (sumMinusDM / sumTR) * 100;
      const diSum = plusDIValue + minusDIValue;
      const adxValue = diSum !== 0 ? Math.abs(plusDIValue - minusDIValue) / diSum * 100 : 0;
      
      adx.push(adxValue);
      diPlus.push(plusDIValue);
      diMinus.push(minusDIValue);
    }
    
    return { adx, diPlus, diMinus };
  }
}
