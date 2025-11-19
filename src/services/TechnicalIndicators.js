// Technical Indicators Service
// This is a simplified implementation - in a real application, you would use a library like technicalindicators

export class TechnicalIndicators {
  constructor() {
    // Indicator cache to avoid recalculating the same values
    this.cache = {
      sma: {},
      ema: {},
      rsi: {},
      macd: {},
      bollingerBands: {},
      atr: {}
    };
  }
  
  // Simple Moving Average (SMA)
  sma({ values, period }) {
    if (!values || values.length < period) {
      return [];
    }
    
    // Check cache
    const cacheKey = `${values.length}-${period}`;
    if (this.cache.sma[cacheKey]) {
      return this.cache.sma[cacheKey];
    }
    
    const result = [];
    
    // Calculate SMA
    for (let i = period - 1; i < values.length; i++) {
      const sum = values.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      result.push(sum / period);
    }
    
    // Cache result
    this.cache.sma[cacheKey] = result;
    
    return result;
  }
  
  // Exponential Moving Average (EMA)
  ema({ values, period }) {
    if (!values || values.length < period) {
      return [];
    }
    
    // Check cache
    const cacheKey = `${values.length}-${period}`;
    if (this.cache.ema[cacheKey]) {
      return this.cache.ema[cacheKey];
    }
    
    const result = [];
    
    // First EMA is SMA
    const smaValues = this.sma({ values: values.slice(0, period), period });
    const firstEma = smaValues[0];
    result.push(firstEma);
    
    // Calculate multiplier
    const multiplier = 2 / (period + 1);
    
    // Calculate EMA
    for (let i = period; i < values.length; i++) {
      const ema = (values[i] - result[result.length - 1]) * multiplier + result[result.length - 1];
      result.push(ema);
    }
    
    // Cache result
    this.cache.ema[cacheKey] = result;
    
    return result;
  }
  
  // Relative Strength Index (RSI)
  rsi({ values, period }) {
    if (!values || values.length < period + 1) {
      return [];
    }
    
    // Check cache
    const cacheKey = `${values.length}-${period}`;
    if (this.cache.rsi[cacheKey]) {
      return this.cache.rsi[cacheKey];
    }
    
    const result = [];
    const gains = [];
    const losses = [];
    
    // Calculate price changes
    for (let i = 1; i < values.length; i++) {
      const change = values[i] - values[i - 1];
      gains.push(change > 0 ? change : 0);
      losses.push(change < 0 ? Math.abs(change) : 0);
    }
    
    // Calculate average gain and loss
    for (let i = period; i < gains.length + 1; i++) {
      const avgGain = gains.slice(i - period, i).reduce((a, b) => a + b, 0) / period;
      const avgLoss = losses.slice(i - period, i).reduce((a, b) => a + b, 0) / period;
      
      if (avgLoss === 0) {
        result.push(100);
      } else {
        const rs = avgGain / avgLoss;
        result.push(100 - (100 / (1 + rs)));
      }
    }
    
    // Cache result
    this.cache.rsi[cacheKey] = result;
    
    return result;
  }
  
  // Moving Average Convergence Divergence (MACD)
  macd({ values, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9 }) {
    if (!values || values.length < slowPeriod + signalPeriod) {
      return { macd: [], signal: [], histogram: [] };
    }
    
    // Check cache
    const cacheKey = `${values.length}-${fastPeriod}-${slowPeriod}-${signalPeriod}`;
    if (this.cache.macd[cacheKey]) {
      return this.cache.macd[cacheKey];
    }
    
    // Calculate EMAs
    const fastEMA = this.ema({ values, period: fastPeriod });
    const slowEMA = this.ema({ values, period: slowPeriod });
    
    // Calculate MACD line
    const macdLine = [];
    for (let i = 0; i < fastEMA.length; i++) {
      if (i >= slowEMA.length - fastEMA.length) {
        macdLine.push(fastEMA[i] - slowEMA[i - (slowEMA.length - fastEMA.length)]);
      }
    }
    
    // Calculate signal line
    const signalLine = this.ema({ values: macdLine, period: signalPeriod });
    
    // Calculate histogram
    const histogram = [];
    for (let i = 0; i < signalLine.length; i++) {
      histogram.push(macdLine[i + (macdLine.length - signalLine.length)] - signalLine[i]);
    }
    
    const result = {
      macd: macdLine.slice(-signalLine.length),
      signal: signalLine,
      histogram
    };
    
    // Cache result
    this.cache.macd[cacheKey] = result;
    
    return result;
  }
  
  // Bollinger Bands
  bollingerBands({ values, period = 20, stdDev = 2 }) {
    if (!values || values.length < period) {
      return { upper: [], middle: [], lower: [] };
    }
    
    // Check cache
    const cacheKey = `${values.length}-${period}-${stdDev}`;
    if (this.cache.bollingerBands[cacheKey]) {
      return this.cache.bollingerBands[cacheKey];
    }
    
    // Calculate SMA (middle band)
    const middle = this.sma({ values, period });
    
    // Calculate upper and lower bands
    const upper = [];
    const lower = [];
    
    for (let i = period - 1; i < values.length; i++) {
      const slice = values.slice(i - period + 1, i + 1);
      const sum = slice.reduce((a, b) => a + b, 0);
      const mean = sum / period;
      
      // Calculate standard deviation
      const squaredDiffs = slice.map(value => Math.pow(value - mean, 2));
      const variance = squaredDiffs.reduce((a, b) => a + b, 0) / period;
      const standardDeviation = Math.sqrt(variance);
      
      const middleValue = middle[i - (period - 1)];
      upper.push(middleValue + (standardDeviation * stdDev));
      lower.push(middleValue - (standardDeviation * stdDev));
    }
    
    const result = { upper, middle, lower };
    
    // Cache result
    this.cache.bollingerBands[cacheKey] = result;
    
    return result;
  }
  
  // Average True Range (ATR)
  atr({ high, low, close, period = 14 }) {
    if (!high || !low || !close || high.length < period + 1) {
      return [];
    }
    
    // Check cache
    const cacheKey = `${high.length}-${period}`;
    if (this.cache.atr[cacheKey]) {
      return this.cache.atr[cacheKey];
    }
    
    // Calculate true range
    const trueRanges = [];
    
    for (let i = 1; i < high.length; i++) {
      const tr1 = high[i] - low[i];
      const tr2 = Math.abs(high[i] - close[i - 1]);
      const tr3 = Math.abs(low[i] - close[i - 1]);
      trueRanges.push(Math.max(tr1, tr2, tr3));
    }
    
    // Calculate ATR
    const result = [];
    
    // First ATR is simple average of true ranges
    const firstATR = trueRanges.slice(0, period).reduce((a, b) => a + b, 0) / period;
    result.push(firstATR);
    
    // Calculate subsequent ATRs
    for (let i = 1; i < trueRanges.length - period + 1; i++) {
      const atr = (result[i - 1] * (period - 1) + trueRanges[i + period - 1]) / period;
      result.push(atr);
    }
    
    // Cache result
    this.cache.atr[cacheKey] = result;
    
    return result;
  }
  
  // Average Directional Index (ADX) - Measures trend strength
  adx({ high, low, close, period = 14 }) {
    if (!high || !low || !close || high.length < period * 2) {
      return [];
    }

    // Calculate +DM and -DM
    const plusDMs = [];
    const minusDMs = [];
    const trueRanges = [];

    for (let i = 1; i < high.length; i++) {
      const upMove = high[i] - high[i - 1];
      const downMove = low[i - 1] - low[i];

      const plusDM = upMove > downMove && upMove > 0 ? upMove : 0;
      const minusDM = downMove > upMove && downMove > 0 ? downMove : 0;

      plusDMs.push(plusDM);
      minusDMs.push(minusDM);

      // Calculate true range
      const tr1 = high[i] - low[i];
      const tr2 = Math.abs(high[i] - close[i - 1]);
      const tr3 = Math.abs(low[i] - close[i - 1]);
      trueRanges.push(Math.max(tr1, tr2, tr3));
    }

    // Calculate +DI and -DI
    const result = [];
    for (let i = period - 1; i < plusDMs.length; i++) {
      const sumPlusDM = plusDMs.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      const sumMinusDM = minusDMs.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      const sumTR = trueRanges.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);

      const plusDI = (sumPlusDM / sumTR) * 100;
      const minusDI = (sumMinusDM / sumTR) * 100;
      const diDiff = Math.abs(plusDI - minusDI);
      const diSum = plusDI + minusDI;

      const dx = diSum !== 0 ? (diDiff / diSum) * 100 : 0;
      result.push(dx);
    }

    // Smooth DX to get ADX
    if (result.length < period) {
      return result;
    }

    const adxValues = [];
    let adx = result.slice(0, period).reduce((a, b) => a + b, 0) / period;
    adxValues.push(adx);

    for (let i = period; i < result.length; i++) {
      adx = (adx * (period - 1) + result[i]) / period;
      adxValues.push(adx);
    }

    return adxValues;
  }

  // Stochastic RSI - For divergence detection
  stochasticRSI({ values, rsiPeriod = 14, stochPeriod = 14 }) {
    if (!values || values.length < rsiPeriod + stochPeriod) {
      return { k: [], d: [] };
    }

    // Calculate RSI values
    const rsiValues = this.rsi({ values, period: rsiPeriod });
    if (rsiValues.length < stochPeriod) {
      return { k: [], d: [] };
    }

    // Calculate Stochastic RSI
    const kValues = [];
    for (let i = stochPeriod - 1; i < rsiValues.length; i++) {
      const minRSI = Math.min(...rsiValues.slice(i - stochPeriod + 1, i + 1));
      const maxRSI = Math.max(...rsiValues.slice(i - stochPeriod + 1, i + 1));

      const stochRSI = maxRSI !== minRSI
        ? ((rsiValues[i] - minRSI) / (maxRSI - minRSI)) * 100
        : 50;

      kValues.push(stochRSI);
    }

    // Calculate D (3-period SMA of K)
    const dValues = [];
    for (let i = 2; i < kValues.length; i++) {
      const d = (kValues[i - 2] + kValues[i - 1] + kValues[i]) / 3;
      dValues.push(d);
    }

    return { k: kValues, d: dValues };
  }
  
  // Clear cache
  clearCache() {
    this.cache = {
      sma: {},
      ema: {},
      rsi: {},
      macd: {},
      bollingerBands: {},
      atr: {}
    };
  }
}

// Create singleton instance
export const technicalIndicators = new TechnicalIndicators();