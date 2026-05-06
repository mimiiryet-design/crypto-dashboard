/**
 * Technical Analysis Service
 * Comprehensive technical indicator calculations
 */

export class TechnicalAnalysis {
  constructor() {
    this.indicators = {};
  }

  /**
   * Calculate all technical indicators with timeframe awareness
   * Different timeframes require different period settings for accuracy
   */
  calculateIndicators(priceData, timeframe = '1m') {
    const minCandles = this.getMinCandlesRequired(timeframe);
    if (!priceData || priceData.length < minCandles) {
      return null;
    }

    // Get adaptive periods for this timeframe
    const periods = this.getAdaptivePeriods(timeframe);

    const closes = priceData.map(d => d.close);
    const highs = priceData.map(d => d.high);
    const lows = priceData.map(d => d.low);
    const volumes = priceData.map(d => d.volume);

    this.indicators = {
      // Moving Averages (adapted periods)
      sma20: this.calculateSMA(closes, periods.sma20),
      sma50: this.calculateSMA(closes, periods.sma50),
      ema12: this.calculateEMA(closes, periods.ema12),
      ema26: this.calculateEMA(closes, periods.ema26),

      // Momentum Indicators (adapted periods)
      rsi: this.calculateRSI(closes, periods.rsi),
      macd: this.calculateMACD(closes, periods.macd),
      stochastic: this.calculateStochastic(highs, lows, closes, periods.stochastic),

      // Volatility Indicators (adapted periods)
      bollingerBands: this.calculateBollingerBands(closes, periods.bollingerBands, 2),
      atr: this.calculateATR(highs, lows, closes, periods.atr),

      // Volume Indicators (adapted periods)
      volumeSMA: this.calculateSMA(volumes, periods.volumeSMA),
      volumeRatio: volumes[volumes.length - 1] / this.calculateSMA(volumes, periods.volumeSMA).slice(-1)[0],

      // Support and Resistance
      supportResistance: this.findSupportResistance(highs, lows),

      // Trend Analysis
      trend: this.analyzeTrend(closes),
      momentum: this.calculateMomentum(closes, periods.momentum),
      
      // Store which timeframe was used for debugging
      timeframe,
      periods
    };

    return this.indicators;
  }

  /**
   * Get adaptive periods based on timeframe
   * Scales indicator periods to match candle frequency
   */
  getAdaptivePeriods(timeframe) {
    const periods = {
      '1m': {
        sma20: 5,      // 5 candles = ~5 min (instead of 20)
        sma50: 12,     // 12 candles = ~12 min (instead of 50)
        ema12: 5,      // Quick EMA
        ema26: 10,     // Slower EMA
        rsi: 7,        // Faster RSI for 1-min
        macd: { fast: 5, slow: 13, signal: 5 },
        stochastic: 7,
        bollingerBands: 12,
        atr: 7,
        volumeSMA: 10,
        momentum: 5
      },
      '5m': {
        sma20: 10,
        sma50: 20,
        ema12: 7,
        ema26: 14,
        rsi: 10,
        macd: { fast: 8, slow: 17, signal: 9 },
        stochastic: 10,
        bollingerBands: 15,
        atr: 10,
        volumeSMA: 15,
        momentum: 8
      },
      '15m': {
        sma20: 14,
        sma50: 30,
        ema12: 9,
        ema26: 18,
        rsi: 12,
        macd: { fast: 10, slow: 20, signal: 10 },
        stochastic: 12,
        bollingerBands: 18,
        atr: 12,
        volumeSMA: 18,
        momentum: 10
      },
      '1h': {
        sma20: 20,     // Standard
        sma50: 50,     // Standard
        ema12: 12,     // Standard
        ema26: 26,     // Standard
        rsi: 14,       // Standard
        macd: { fast: 12, slow: 26, signal: 9 },
        stochastic: 14,
        bollingerBands: 20,
        atr: 14,
        volumeSMA: 20,
        momentum: 10
      },
      '4h': {
        sma20: 20,
        sma50: 50,
        ema12: 12,
        ema26: 26,
        rsi: 14,
        macd: { fast: 12, slow: 26, signal: 9 },
        stochastic: 14,
        bollingerBands: 20,
        atr: 14,
        volumeSMA: 20,
        momentum: 10
      },
      '1d': {
        sma20: 50,     // Longer periods for daily
        sma50: 200,    // Standard long-term
        ema12: 20,
        ema26: 50,
        rsi: 14,
        macd: { fast: 12, slow: 26, signal: 9 },
        stochastic: 14,
        bollingerBands: 30,
        atr: 14,
        volumeSMA: 30,
        momentum: 20
      }
    };

    return periods[timeframe] || periods['1h'];
  }

  /**
   * Get minimum candles required based on timeframe
   * Ensures we have enough data for indicator calculation
   */
  getMinCandlesRequired(timeframe) {
    const periods = this.getAdaptivePeriods(timeframe);
    const largestPeriod = Math.max(
      periods.sma50,
      periods.sma20,
      periods.ema26,
      periods.bollingerBands
    );
    return Math.max(20, largestPeriod + 10);
  }

  // Simple Moving Average
  calculateSMA(data, period) {
    const sma = [];
    for (let i = period - 1; i < data.length; i++) {
      const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      sma.push(sum / period);
    }
    return sma;
  }

  // Exponential Moving Average
  calculateEMA(data, period) {
    const ema = [];
    const multiplier = 2 / (period + 1);
    
    ema[0] = data[0];
    for (let i = 1; i < data.length; i++) {
      ema[i] = (data[i] * multiplier) + (ema[i - 1] * (1 - multiplier));
    }
    
    return ema;
  }

  // Relative Strength Index
  calculateRSI(data, period) {
    const gains = [];
    const losses = [];
    
    for (let i = 1; i < data.length; i++) {
      const change = data[i] - data[i - 1];
      gains.push(change > 0 ? change : 0);
      losses.push(change < 0 ? Math.abs(change) : 0);
    }

    const rsi = [];
    for (let i = period - 1; i < gains.length; i++) {
      const avgGain = gains.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
      const avgLoss = losses.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
      
      if (avgLoss === 0) {
        rsi.push(100);
      } else {
        const rs = avgGain / avgLoss;
        rsi.push(100 - (100 / (1 + rs)));
      }
    }
    
    return rsi;
  }

  // MACD (Moving Average Convergence Divergence) - Timeframe adaptive
  calculateMACD(data, periods = { fast: 12, slow: 26, signal: 9 }) {
    const ema12 = this.calculateEMA(data, periods.fast);
    const ema26 = this.calculateEMA(data, periods.slow);
    
    const macd = [];
    for (let i = 0; i < Math.min(ema12.length, ema26.length); i++) {
      macd.push(ema12[i] - ema26[i]);
    }
    
    const signal = this.calculateEMA(macd, periods.signal);
    const histogram = [];
    
    for (let i = 0; i < Math.min(macd.length, signal.length); i++) {
      histogram.push(macd[i] - signal[i]);
    }
    
    return { macd, signal, histogram };
  }

  // Stochastic Oscillator
  calculateStochastic(highs, lows, closes, period) {
    const k = [];
    
    for (let i = period - 1; i < closes.length; i++) {
      const highestHigh = Math.max(...highs.slice(i - period + 1, i + 1));
      const lowestLow = Math.min(...lows.slice(i - period + 1, i + 1));
      const currentClose = closes[i];
      
      k.push(((currentClose - lowestLow) / (highestHigh - lowestLow)) * 100);
    }
    
    const d = this.calculateSMA(k, 3);
    
    return { k, d };
  }

  // Bollinger Bands
  calculateBollingerBands(data, period, stdDev) {
    const sma = this.calculateSMA(data, period);
    const upper = [];
    const middle = [];
    const lower = [];
    
    for (let i = 0; i < sma.length; i++) {
      const dataSlice = data.slice(i, i + period);
      const mean = sma[i];
      const variance = dataSlice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period;
      const standardDeviation = Math.sqrt(variance);
      
      middle.push(mean);
      upper.push(mean + (standardDeviation * stdDev));
      lower.push(mean - (standardDeviation * stdDev));
    }
    
    return { upper, middle, lower };
  }

  // Average True Range
  calculateATR(highs, lows, closes, period) {
    const trueRanges = [];
    
    for (let i = 1; i < highs.length; i++) {
      const tr1 = highs[i] - lows[i];
      const tr2 = Math.abs(highs[i] - closes[i - 1]);
      const tr3 = Math.abs(lows[i] - closes[i - 1]);
      
      trueRanges.push(Math.max(tr1, tr2, tr3));
    }
    
    return this.calculateSMA(trueRanges, period);
  }

  // Support and Resistance Levels
  findSupportResistance(highs, lows) {
    const recentHighs = highs.slice(-50);
    const recentLows = lows.slice(-50);
    
    // Find significant levels
    const resistance = this.findSignificantLevels(recentHighs, 'high');
    const support = this.findSignificantLevels(recentLows, 'low');
    
    return { support, resistance };
  }

  findSignificantLevels(data, type) {
    const levels = [];
    const threshold = 0.02; // 2% threshold for significance
    
    for (let i = 2; i < data.length - 2; i++) {
      if (type === 'high') {
        if (data[i] > data[i - 1] && data[i] > data[i + 1] &&
            data[i] > data[i - 2] && data[i] > data[i + 2]) {
          levels.push(data[i]);
        }
      } else {
        if (data[i] < data[i - 1] && data[i] < data[i + 1] &&
            data[i] < data[i - 2] && data[i] < data[i + 2]) {
          levels.push(data[i]);
        }
      }
    }
    
    // Return the most recent significant level
    return levels.length > 0 ? levels[levels.length - 1] : (type === 'high' ? Math.max(...data) : Math.min(...data));
  }

  // Trend Analysis
  analyzeTrend(data) {
    if (data.length < 20) return 'Unknown';
    
    const sma20 = this.calculateSMA(data, 20);
    const sma50 = this.calculateSMA(data, 50);
    
    const currentPrice = data[data.length - 1];
    const sma20Current = sma20[sma20.length - 1];
    const sma50Current = sma50[sma50.length - 1];
    
    if (currentPrice > sma20Current && sma20Current > sma50Current) {
      return 'Strong Bullish';
    } else if (currentPrice > sma20Current) {
      return 'Bullish';
    } else if (currentPrice < sma20Current && sma20Current < sma50Current) {
      return 'Strong Bearish';
    } else if (currentPrice < sma20Current) {
      return 'Bearish';
    } else {
      return 'Neutral';
    }
  }

  // Momentum Calculation
  calculateMomentum(data, period) {
    if (data.length < period + 1) return 0;
    
    const current = data[data.length - 1];
    const previous = data[data.length - period - 1];
    
    return ((current - previous) / previous) * 100;
  }

  // Get current indicator values
  getCurrentValues() {
    if (!this.indicators) return null;
    
    const getLastValue = (arr) => arr && arr.length > 0 ? arr[arr.length - 1] : null;
    
    return {
      sma20: getLastValue(this.indicators.sma20),
      sma50: getLastValue(this.indicators.sma50),
      rsi: getLastValue(this.indicators.rsi),
      macd: getLastValue(this.indicators.macd?.macd),
      macdSignal: getLastValue(this.indicators.macd?.signal),
      macdHistogram: getLastValue(this.indicators.macd?.histogram),
      bollingerUpper: getLastValue(this.indicators.bollingerBands?.upper),
      bollingerMiddle: getLastValue(this.indicators.bollingerBands?.middle),
      bollingerLower: getLastValue(this.indicators.bollingerBands?.lower),
      stochasticK: getLastValue(this.indicators.stochastic?.k),
      stochasticD: getLastValue(this.indicators.stochastic?.d),
      atr: getLastValue(this.indicators.atr),
      volumeRatio: this.indicators.volumeRatio,
      support: this.indicators.supportResistance?.support,
      resistance: this.indicators.supportResistance?.resistance,
      trend: this.indicators.trend,
      momentum: this.indicators.momentum
    };
  }

  // Generate trading signals
  generateSignals() {
    const current = this.getCurrentValues();
    if (!current) return null;
    
    const signals = [];
    
    // RSI Signals
    if (current.rsi < 30) {
      signals.push({ type: 'BUY', reason: 'RSI Oversold', strength: 'Medium' });
    } else if (current.rsi > 70) {
      signals.push({ type: 'SELL', reason: 'RSI Overbought', strength: 'Medium' });
    }
    
    // MACD Signals
    if (current.macdHistogram > 0 && current.macd > current.macdSignal) {
      signals.push({ type: 'BUY', reason: 'MACD Bullish', strength: 'Strong' });
    } else if (current.macdHistogram < 0 && current.macd < current.macdSignal) {
      signals.push({ type: 'SELL', reason: 'MACD Bearish', strength: 'Strong' });
    }
    
    // Trend Signals
    if (current.trend.includes('Bullish')) {
      signals.push({ type: 'BUY', reason: 'Bullish Trend', strength: 'Medium' });
    } else if (current.trend.includes('Bearish')) {
      signals.push({ type: 'SELL', reason: 'Bearish Trend', strength: 'Medium' });
    }
    
    return signals;
  }
}