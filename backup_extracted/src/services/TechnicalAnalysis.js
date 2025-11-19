/**
 * Technical Analysis Service
 * Comprehensive technical indicator calculations
 */

export class TechnicalAnalysis {
  constructor() {
    this.indicators = {};
  }

  // Calculate all technical indicators
  calculateIndicators(priceData) {
    if (!priceData || priceData.length < 50) {
      return null;
    }

    const closes = priceData.map(d => d.close);
    const highs = priceData.map(d => d.high);
    const lows = priceData.map(d => d.low);
    const volumes = priceData.map(d => d.volume);

    this.indicators = {
      // Moving Averages
      sma20: this.calculateSMA(closes, 20),
      sma50: this.calculateSMA(closes, 50),
      ema12: this.calculateEMA(closes, 12),
      ema26: this.calculateEMA(closes, 26),

      // Momentum Indicators
      rsi: this.calculateRSI(closes, 14),
      macd: this.calculateMACD(closes),
      stochastic: this.calculateStochastic(highs, lows, closes, 14),

      // Volatility Indicators
      bollingerBands: this.calculateBollingerBands(closes, 20, 2),
      atr: this.calculateATR(highs, lows, closes, 14),

      // Volume Indicators
      volumeSMA: this.calculateSMA(volumes, 20),
      volumeRatio: volumes[volumes.length - 1] / this.calculateSMA(volumes, 20).slice(-1)[0],

      // Support and Resistance
      supportResistance: this.findSupportResistance(highs, lows),

      // Trend Analysis
      trend: this.analyzeTrend(closes),
      momentum: this.calculateMomentum(closes, 10)
    };

    return this.indicators;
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

  // MACD (Moving Average Convergence Divergence)
  calculateMACD(data) {
    const ema12 = this.calculateEMA(data, 12);
    const ema26 = this.calculateEMA(data, 26);
    
    const macd = [];
    for (let i = 0; i < Math.min(ema12.length, ema26.length); i++) {
      macd.push(ema12[i] - ema26[i]);
    }
    
    const signal = this.calculateEMA(macd, 9);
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