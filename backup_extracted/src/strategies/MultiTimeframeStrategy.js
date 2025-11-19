// Multi-Timeframe Strategy with Adaptive Position Sizing
import { technicalIndicators } from '../services/TechnicalIndicators';

export class MultiTimeframeStrategy {
  constructor(parameters = {}) {
    // Default strategy parameters
    this.parameters = {
      // RSI parameters
      rsiPeriod: parameters.rsiPeriod || 14,
      rsiOverbought: parameters.rsiOverbought || 70,
      rsiOversold: parameters.rsiOversold || 30,
      
      // MACD parameters
      macdFastPeriod: parameters.macdFastPeriod || 12,
      macdSlowPeriod: parameters.macdSlowPeriod || 26,
      macdSignalPeriod: parameters.macdSignalPeriod || 9,
      
      // Moving average parameters
      shortMAPeriod: parameters.shortMAPeriod || 10,
      longMAPeriod: parameters.longMAPeriod || 50,
      
      // Bollinger Bands parameters
      bbPeriod: parameters.bbPeriod || 20,
      bbStdDev: parameters.bbStdDev || 2,
      
      // Signal thresholds
      strongBuyThreshold: parameters.strongBuyThreshold || 0.8,
      buyThreshold: parameters.buyThreshold || 0.6,
      sellThreshold: parameters.sellThreshold || 0.4,
      strongSellThreshold: parameters.strongSellThreshold || 0.2,
      
      // Timeframe weights (if not using optimizer's weights)
      timeframeWeights: parameters.timeframeWeights || {
        '1m': 0.05,
        '5m': 0.10,
        '15m': 0.15,
        '30m': 0.20,
        '1h': 0.30,
        '4h': 0.50,
        '12h': 0.60,
        '1d': 0.70,
        '3d': 0.80,
        '1w': 0.90
      },
      
      // Trend detection
      trendDetectionPeriod: parameters.trendDetectionPeriod || 50,
      
      // Volatility measurement
      atrPeriod: parameters.atrPeriod || 14,
      
      // Volume analysis
      volumeMAperiod: parameters.volumeMAperiod || 20
    };
    
    // Strategy state
    this.state = {
      lastSignal: 'NEUTRAL',
      currentTrend: 'NEUTRAL',
      volatility: 0,
      trendStrength: 0.5
    };
  }
  
  // Generate trading signal for a specific timeframe
  generateSignal(marketData, timeframe) {
    if (!marketData || marketData.length < this.parameters.longMAPeriod) {
      return { signal: 'NEUTRAL', score: 0.5, timeframe };
    }
    
    // Get latest candles
    const candles = marketData.slice(-100); // Use last 100 candles for analysis
    
    // Calculate indicators
    const rsi = this.calculateRSI(candles);
    const macd = this.calculateMACD(candles);
    const movingAverages = this.calculateMovingAverages(candles);
    const bollingerBands = this.calculateBollingerBands(candles);
    const volumeAnalysis = this.analyzeVolume(candles);
    const trendAnalysis = this.analyzeTrend(candles);
    
    // Update state
    this.state.volatility = this.calculateVolatility(candles);
    this.state.trendStrength = trendAnalysis.strength;
    this.state.currentTrend = trendAnalysis.trend;
    
    // Calculate individual signal components
    const rsiSignal = this.getRSISignal(rsi);
    const macdSignal = this.getMACDSignal(macd);
    const maSignal = this.getMovingAverageSignal(movingAverages);
    const bbSignal = this.getBollingerBandsSignal(bollingerBands, candles);
    const volumeSignal = this.getVolumeSignal(volumeAnalysis);
    const trendSignal = this.getTrendSignal(trendAnalysis);
    
    // Combine signals with weights
    const signalScore = (
      rsiSignal.score * 0.15 +
      macdSignal.score * 0.20 +
      maSignal.score * 0.25 +
      bbSignal.score * 0.15 +
      volumeSignal.score * 0.10 +
      trendSignal.score * 0.15
    );
    
    // Determine final signal
    let signal;
    if (signalScore >= this.parameters.strongBuyThreshold) {
      signal = 'STRONG_BUY';
    } else if (signalScore >= this.parameters.buyThreshold) {
      signal = 'BUY';
    } else if (signalScore <= this.parameters.strongSellThreshold) {
      signal = 'STRONG_SELL';
    } else if (signalScore <= this.parameters.sellThreshold) {
      signal = 'SELL';
    } else {
      signal = 'NEUTRAL';
    }
    
    // Update last signal
    this.state.lastSignal = signal;
    
    // Return signal with details
    return {
      signal,
      score: signalScore,
      timeframe,
      indicators: {
        rsi: rsi.value,
        macd: macd.histogram,
        movingAverages,
        bollingerBands,
        volume: volumeAnalysis,
        trend: trendAnalysis
      },
      components: {
        rsiSignal,
        macdSignal,
        maSignal,
        bbSignal,
        volumeSignal,
        trendSignal
      },
      volatility: this.state.volatility,
      trendStrength: this.state.trendStrength
    };
  }
  
  // Calculate RSI
  calculateRSI(candles) {
    const prices = candles.map(c => c.close);
    const rsiValue = technicalIndicators.rsi({
      values: prices,
      period: this.parameters.rsiPeriod
    });
    
    return {
      value: rsiValue[rsiValue.length - 1],
      values: rsiValue,
      period: this.parameters.rsiPeriod,
      overbought: this.parameters.rsiOverbought,
      oversold: this.parameters.rsiOversold
    };
  }
  
  // Calculate MACD
  calculateMACD(candles) {
    const prices = candles.map(c => c.close);
    const macdResult = technicalIndicators.macd({
      values: prices,
      fastPeriod: this.parameters.macdFastPeriod,
      slowPeriod: this.parameters.macdSlowPeriod,
      signalPeriod: this.parameters.macdSignalPeriod
    });
    
    const lastIndex = macdResult.histogram.length - 1;
    
    return {
      histogram: macdResult.histogram[lastIndex],
      signal: macdResult.signal[lastIndex],
      macd: macdResult.macd[lastIndex],
      histogramValues: macdResult.histogram,
      signalValues: macdResult.signal,
      macdValues: macdResult.macd
    };
  }
  
  // Calculate Moving Averages
  calculateMovingAverages(candles) {
    const prices = candles.map(c => c.close);
    
    const shortMA = technicalIndicators.sma({
      values: prices,
      period: this.parameters.shortMAPeriod
    });
    
    const longMA = technicalIndicators.sma({
      values: prices,
      period: this.parameters.longMAPeriod
    });
    
    return {
      shortMA: shortMA[shortMA.length - 1],
      longMA: longMA[longMA.length - 1],
      shortMAvalues: shortMA,
      longMAvalues: longMA,
      shortMAPeriod: this.parameters.shortMAPeriod,
      longMAPeriod: this.parameters.longMAPeriod,
      currentPrice: candles[candles.length - 1].close
    };
  }
  
  // Calculate Bollinger Bands
  calculateBollingerBands(candles) {
    const prices = candles.map(c => c.close);
    
    const bbResult = technicalIndicators.bollingerBands({
      values: prices,
      period: this.parameters.bbPeriod,
      stdDev: this.parameters.bbStdDev
    });
    
    const lastIndex = bbResult.upper.length - 1;
    
    return {
      upper: bbResult.upper[lastIndex],
      middle: bbResult.middle[lastIndex],
      lower: bbResult.lower[lastIndex],
      upperValues: bbResult.upper,
      middleValues: bbResult.middle,
      lowerValues: bbResult.lower,
      width: (bbResult.upper[lastIndex] - bbResult.lower[lastIndex]) / bbResult.middle[lastIndex],
      currentPrice: candles[candles.length - 1].close
    };
  }
  
  // Analyze Volume
  analyzeVolume(candles) {
    const volumes = candles.map(c => c.volume);
    
    const volumeMA = technicalIndicators.sma({
      values: volumes,
      period: this.parameters.volumeMAperiod
    });
    
    const lastVolume = volumes[volumes.length - 1];
    const lastVolumeMA = volumeMA[volumeMA.length - 1];
    const volumeRatio = lastVolume / lastVolumeMA;
    
    // Check for volume spike
    const isVolumeSpike = volumeRatio > 2.0;
    
    // Check for volume trend
    const recentVolumes = volumes.slice(-5);
    const volumeTrend = recentVolumes.reduce((acc, vol, i) => {
      if (i === 0) return acc;
      return acc + (vol > recentVolumes[i-1] ? 1 : -1);
    }, 0);
    
    return {
      currentVolume: lastVolume,
      volumeMA: lastVolumeMA,
      volumeRatio,
      isVolumeSpike,
      volumeTrend: volumeTrend > 0 ? 'INCREASING' : volumeTrend < 0 ? 'DECREASING' : 'FLAT'
    };
  }
  
  // Analyze Trend
  analyzeTrend(candles) {
    const prices = candles.map(c => c.close);
    const period = Math.min(this.parameters.trendDetectionPeriod, prices.length - 1);
    
    // Calculate linear regression
    const xValues = Array.from({ length: period }, (_, i) => i);
    const yValues = prices.slice(-period);
    
    const { slope, intercept, r2 } = this.linearRegression(xValues, yValues);
    
    // Determine trend direction and strength
    let trend;
    if (slope > 0 && r2 > 0.7) {
      trend = 'STRONG_UPTREND';
    } else if (slope > 0 && r2 > 0.3) {
      trend = 'UPTREND';
    } else if (slope < 0 && r2 > 0.7) {
      trend = 'STRONG_DOWNTREND';
    } else if (slope < 0 && r2 > 0.3) {
      trend = 'DOWNTREND';
    } else {
      trend = 'SIDEWAYS';
    }
    
    return {
      trend,
      slope,
      r2,
      strength: r2, // Use R² as trend strength
      period
    };
  }
  
  // Calculate Volatility (ATR)
  calculateVolatility(candles) {
    const atrValues = technicalIndicators.atr({
      high: candles.map(c => c.high),
      low: candles.map(c => c.low),
      close: candles.map(c => c.close),
      period: this.parameters.atrPeriod
    });
    
    const lastPrice = candles[candles.length - 1].close;
    const lastATR = atrValues[atrValues.length - 1];
    
    // Normalize ATR as percentage of price
    return lastATR / lastPrice;
  }
  
  // Linear Regression helper
  linearRegression(x, y) {
    const n = x.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    let sumYY = 0;
    
    for (let i = 0; i < n; i++) {
      sumX += x[i];
      sumY += y[i];
      sumXY += x[i] * y[i];
      sumXX += x[i] * x[i];
      sumYY += y[i] * y[i];
    }
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    // Calculate R²
    const yMean = sumY / n;
    let totalVariation = 0;
    let explainedVariation = 0;
    
    for (let i = 0; i < n; i++) {
      totalVariation += Math.pow(y[i] - yMean, 2);
      explainedVariation += Math.pow(slope * x[i] + intercept - yMean, 2);
    }
    
    const r2 = explainedVariation / totalVariation;
    
    return { slope, intercept, r2 };
  }
  
  // Get RSI Signal
  getRSISignal(rsi) {
    let score = 0.5; // Neutral
    
    if (rsi.value <= this.parameters.rsiOversold) {
      // Oversold - bullish
      score = 0.8;
    } else if (rsi.value <= this.parameters.rsiOversold + 10) {
      // Near oversold - slightly bullish
      score = 0.65;
    } else if (rsi.value >= this.parameters.rsiOverbought) {
      // Overbought - bearish
      score = 0.2;
    } else if (rsi.value >= this.parameters.rsiOverbought - 10) {
      // Near overbought - slightly bearish
      score = 0.35;
    }
    
    return {
      indicator: 'RSI',
      value: rsi.value,
      score,
      interpretation: score > 0.5 ? 'BULLISH' : score < 0.5 ? 'BEARISH' : 'NEUTRAL'
    };
  }
  
  // Get MACD Signal
  getMACDSignal(macd) {
    let score = 0.5; // Neutral
    
    if (macd.histogram > 0 && macd.histogram > macd.signal * 0.1) {
      // Positive histogram and significantly above signal line - bullish
      score = 0.7;
    } else if (macd.histogram > 0) {
      // Positive histogram - slightly bullish
      score = 0.6;
    } else if (macd.histogram < 0 && macd.histogram < macd.signal * 0.1) {
      // Negative histogram and significantly below signal line - bearish
      score = 0.3;
    } else if (macd.histogram < 0) {
      // Negative histogram - slightly bearish
      score = 0.4;
    }
    
    // Check for crossovers (using history)
    const histValues = macd.histogramValues;
    if (histValues.length >= 2) {
      if (histValues[histValues.length - 2] <= 0 && histValues[histValues.length - 1] > 0) {
        // Bullish crossover
        score = 0.8;
      } else if (histValues[histValues.length - 2] >= 0 && histValues[histValues.length - 1] < 0) {
        // Bearish crossover
        score = 0.2;
      }
    }
    
    return {
      indicator: 'MACD',
      value: macd.histogram,
      score,
      interpretation: score > 0.5 ? 'BULLISH' : score < 0.5 ? 'BEARISH' : 'NEUTRAL'
    };
  }
  
  // Get Moving Average Signal
  getMovingAverageSignal(ma) {
    let score = 0.5; // Neutral
    
    if (ma.currentPrice > ma.shortMA && ma.shortMA > ma.longMA) {
      // Price above short MA, short MA above long MA - strong bullish
      score = 0.8;
    } else if (ma.currentPrice > ma.shortMA) {
      // Price above short MA - bullish
      score = 0.65;
    } else if (ma.currentPrice < ma.shortMA && ma.shortMA < ma.longMA) {
      // Price below short MA, short MA below long MA - strong bearish
      score = 0.2;
    } else if (ma.currentPrice < ma.shortMA) {
      // Price below short MA - bearish
      score = 0.35;
    }
    
    // Check for crossovers
    const shortValues = ma.shortMAvalues;
    const longValues = ma.longMAvalues;
    
    if (shortValues.length >= 2 && longValues.length >= 2) {
      if (shortValues[shortValues.length - 2] <= longValues[longValues.length - 2] && 
          shortValues[shortValues.length - 1] > longValues[longValues.length - 1]) {
        // Bullish crossover
        score = 0.9;
      } else if (shortValues[shortValues.length - 2] >= longValues[longValues.length - 2] && 
                shortValues[shortValues.length - 1] < longValues[longValues.length - 1]) {
        // Bearish crossover
        score = 0.1;
      }
    }
    
    return {
      indicator: 'Moving Averages',
      values: {
        currentPrice: ma.currentPrice,
        shortMA: ma.shortMA,
        longMA: ma.longMA
      },
      score,
      interpretation: score > 0.5 ? 'BULLISH' : score < 0.5 ? 'BEARISH' : 'NEUTRAL'
    };
  }
  
  // Get Bollinger Bands Signal
  getBollingerBandsSignal(bb, candles) {
    let score = 0.5; // Neutral
    const currentPrice = candles[candles.length - 1].close;
    const previousPrice = candles[candles.length - 2].close;
    
    if (currentPrice <= bb.lower) {
      // Price at or below lower band - bullish
      score = 0.8;
    } else if (currentPrice >= bb.upper) {
      // Price at or above upper band - bearish
      score = 0.2;
    } else {
      // Price within bands - check for direction
      const middleToPrice = (currentPrice - bb.middle) / (bb.upper - bb.middle) * 0.5;
      score = 0.5 + middleToPrice;
    }
    
    // Check for band squeeze (low volatility)
    if (bb.width < 0.1) {
      // Tight bands - prepare for breakout, but direction uncertain
      score = 0.5;
    }
    
    // Check for breakout
    if (previousPrice <= bb.lower && currentPrice > bb.lower) {
      // Bullish breakout
      score = 0.9;
    } else if (previousPrice >= bb.upper && currentPrice < bb.upper) {
      // Bearish breakout
      score = 0.1;
    }
    
    return {
      indicator: 'Bollinger Bands',
      values: {
        currentPrice,
        upper: bb.upper,
        middle: bb.middle,
        lower: bb.lower,
        width: bb.width
      },
      score,
      interpretation: score > 0.5 ? 'BULLISH' : score < 0.5 ? 'BEARISH' : 'NEUTRAL'
    };
  }
  
  // Get Volume Signal
  getVolumeSignal(volume) {
    let score = 0.5; // Neutral
    
    if (volume.volumeRatio > 2.0 && volume.volumeTrend === 'INCREASING') {
      // Volume spike with increasing trend - strong signal
      // Direction depends on price action (handled in combination)
      score = 0.7;
    } else if (volume.volumeRatio > 1.5) {
      // Above average volume - moderate signal
      score = 0.6;
    } else if (volume.volumeRatio < 0.5) {
      // Low volume - weak signal
      score = 0.4;
    }
    
    return {
      indicator: 'Volume',
      values: {
        volumeRatio: volume.volumeRatio,
        trend: volume.volumeTrend
      },
      score,
      interpretation: score > 0.5 ? 'BULLISH' : score < 0.5 ? 'BEARISH' : 'NEUTRAL'
    };
  }
  
  // Get Trend Signal
  getTrendSignal(trend) {
    let score = 0.5; // Neutral
    
    switch (trend.trend) {
      case 'STRONG_UPTREND':
        score = 0.9;
        break;
      case 'UPTREND':
        score = 0.7;
        break;
      case 'SIDEWAYS':
        score = 0.5;
        break;
      case 'DOWNTREND':
        score = 0.3;
        break;
      case 'STRONG_DOWNTREND':
        score = 0.1;
        break;
    }
    
    return {
      indicator: 'Trend',
      values: {
        trend: trend.trend,
        strength: trend.strength
      },
      score,
      interpretation: score > 0.5 ? 'BULLISH' : score < 0.5 ? 'BEARISH' : 'NEUTRAL'
    };
  }
}

// Export strategy
export default MultiTimeframeStrategy;