/**
 * Live Signal Generator for IQCent
 * 
 * Generates 6 high-probability signals optimized for short-expiry binary options:
 * 1. Divergence Signals (RSI/MACD divergence detection)
 * 2. Breakout Signals (Support/Resistance breaks + volume)
 * 3. Mean Reversion Signals (Oversold/Overbought conditions)
 * 4. Volume Momentum Signals (OBV and Volume Rate of Change)
 * 5. Fibonacci Retracement Signals (Key level bounces)
 * 6. Pivot Point Signals (Daily/4h pivot interactions)
 */

import { convertSymbolToForex } from '../utils/SymbolConverter.js';

export class LiveSignalGenerator {
  constructor(priceHistory = 200) {
    this.priceHistory = priceHistory;
    this.signals = [];
    this.debug = false;
    this.pivotCache = new Map();
  }

  /**
   * Generate all signals for a symbol
   * Returns array of signals with scores
   * NOTE: Symbols are automatically converted from crypto to forex immediately after generation
   */
  generateAllSignals(priceData, symbol = 'UNKNOWN') {
    this.signals = [];

    if (!priceData || priceData.length < 50) {
      return [];
    }

    try {
      // Extract OHLCV data
      const closes = priceData.map(d => d.close);
      const highs = priceData.map(d => d.high);
      const lows = priceData.map(d => d.low);
      const volumes = priceData.map(d => d.volume);

      // Generate all 6 signal types
      this.generateDivergenceSignals(closes, highs, lows, symbol);
      this.generateBreakoutSignals(closes, highs, lows, volumes, symbol);
      this.generateMeanReversionSignals(closes, symbol);
      this.generateVolumeMomentumSignals(closes, volumes, symbol);
      this.generateFibonacciSignals(closes, highs, lows, symbol);
      this.generatePivotPointSignals(closes, highs, lows, symbol);

      // Convert all signal symbols from crypto to forex IMMEDIATELY
      // This ensures signals are Forex-ready throughout the entire pipeline
      const forexSymbol = convertSymbolToForex(symbol);
      this.signals = this.signals.map(signal => ({
        ...signal,
        symbol: forexSymbol,
        originalCryptoSymbol: symbol  // Keep original for reference/logging
      }));

      // Log signal directions for debugging
      const buySignals = this.signals.filter(s => s.direction === 'buy').length;
      const sellSignals = this.signals.filter(s => s.direction === 'sell').length;
      console.log(`[LiveSignalGenerator] ✅ Generated ${this.signals.length} signals for ${symbol} → Converted to ${forexSymbol}`);
      console.log(`[LiveSignalGenerator] 📊 Signal breakdown: ${buySignals} BUY signals | ${sellSignals} SELL signals`);
      
      // Debug: Show signal directions
      this.signals.forEach((sig, idx) => {
        console.log(`[LiveSignalGenerator]    Signal ${idx + 1}: ${sig.direction.toUpperCase()} | ${sig.type} | ${sig.trigger} | Confidence: ${(sig.confidence * 100).toFixed(0)}%`);
      });

      return this.signals;
    } catch (error) {
      console.error('[LiveSignalGenerator] Error generating signals:', error.message);
      return [];
    }
  }

  /**
   * Signal 1: Divergence Detection (RSI & MACD Divergence)
   * High probability reversals when price makes new high/low but indicator doesn't
   */
  generateDivergenceSignals(closes, highs, lows, symbol) {
    if (closes.length < 30) return;

    const rsi = this.calculateRSI(closes, 14);
    const macd = this.calculateMACD(closes);

    if (!rsi || rsi.length < 5 || !macd) return;

    const rsiRecent = rsi.slice(-5);
    const macdRecent = macd.signal.slice(-5);
    const priceRecent = closes.slice(-5);

    // Bullish Divergence: Price lower low, but RSI/MACD higher low
    const priceLow = Math.min(...priceRecent);
    const priceHigh = Math.max(...priceRecent);
    const rsiLow = Math.min(...rsiRecent);
    const rsiHigh = Math.max(...rsiRecent);

    if (rsiLow > 30 && closes[closes.length - 1] <= priceLow + (priceHigh - priceLow) * 0.02) {
      if (rsi[rsi.length - 1] > rsi[rsi.length - 2]) {
        this.signals.push({
          type: 'divergence',
          direction: 'buy',
          confidence: 0.72,
          strength: 'high',
          trigger: 'RSI Bullish Divergence',
          reasoning: 'Price made lower low but RSI is rising - potential reversal up',
          rsiLevel: rsi[rsi.length - 1],
          macdHistogram: macd.histogram[macd.histogram.length - 1],
          symbol
        });
      }
    }

    // Bearish Divergence: Price higher high, but RSI/MACD lower high
    if (rsiHigh < 70 && closes[closes.length - 1] >= priceHigh - (priceHigh - priceLow) * 0.02) {
      if (rsi[rsi.length - 1] < rsi[rsi.length - 2]) {
        this.signals.push({
          type: 'divergence',
          direction: 'sell',
          confidence: 0.72,
          strength: 'high',
          trigger: 'RSI Bearish Divergence',
          reasoning: 'Price made higher high but RSI is falling - potential reversal down',
          rsiLevel: rsi[rsi.length - 1],
          macdHistogram: macd.histogram[macd.histogram.length - 1],
          symbol
        });
      }
    }
  }

  /**
   * Signal 2: Breakout Signals (Support/Resistance Breaks + Volume)
   * Strong signals when price breaks key levels on high volume
   */
  generateBreakoutSignals(closes, highs, lows, volumes, symbol) {
    if (closes.length < 40) return;

    // Find support and resistance
    const support = Math.min(...lows.slice(-30));
    const resistance = Math.max(...highs.slice(-30));
    const currentPrice = closes[closes.length - 1];
    const prevPrice = closes[closes.length - 2];
    const avgVolume = volumes.slice(-20).reduce((a, b) => a + b) / 20;
    const currentVolume = volumes[volumes.length - 1];
    const volumeRatio = currentVolume / avgVolume;

    // Breakout above resistance on high volume
    if (
      prevPrice <= resistance &&
      currentPrice > resistance &&
      volumeRatio > 1.3
    ) {
      this.signals.push({
        type: 'breakout',
        direction: 'buy',
        confidence: 0.75,
        strength: 'high',
        trigger: 'Resistance Breakout',
        reasoning: `Price broke above resistance ($${resistance.toFixed(2)}) on ${volumeRatio.toFixed(1)}x volume`,
        resistanceLevel: resistance,
        volumeRatio,
        symbol
      });
    }

    // Breakout below support on high volume
    if (
      prevPrice >= support &&
      currentPrice < support &&
      volumeRatio > 1.3
    ) {
      this.signals.push({
        type: 'breakout',
        direction: 'sell',
        confidence: 0.75,
        strength: 'high',
        trigger: 'Support Breakout',
        reasoning: `Price broke below support ($${support.toFixed(2)}) on ${volumeRatio.toFixed(1)}x volume`,
        supportLevel: support,
        volumeRatio,
        symbol
      });
    }
  }

  /**
   * Signal 3: Mean Reversion Signals (Oversold/Overbought)
   * Fast reversals when price is extremely extended
   */
  generateMeanReversionSignals(closes, symbol) {
    if (closes.length < 20) return;

    const rsi = this.calculateRSI(closes, 14);
    const sma20 = this.calculateSMA(closes, 20);
    const currentPrice = closes[closes.length - 1];
    const currentRSI = rsi[rsi.length - 1];

    if (!sma20 || sma20.length === 0) return;

    const currentSMA = sma20[sma20.length - 1];
    const deviation = (currentPrice - currentSMA) / currentSMA;

    // Oversold (RSI < 30) and price below SMA
    if (currentRSI < 30 && deviation < -0.03) {
      this.signals.push({
        type: 'mean_reversion',
        direction: 'buy',
        confidence: 0.68,
        strength: 'medium',
        trigger: 'Oversold Bounce',
        reasoning: `RSI=${currentRSI.toFixed(1)} (oversold) and price ${(deviation * 100).toFixed(1)}% below SMA20`,
        rsiLevel: currentRSI,
        priceDeviation: deviation,
        symbol
      });
    }

    // Overbought (RSI > 70) and price above SMA
    if (currentRSI > 70 && deviation > 0.03) {
      this.signals.push({
        type: 'mean_reversion',
        direction: 'sell',
        confidence: 0.68,
        strength: 'medium',
        trigger: 'Overbought Correction',
        reasoning: `RSI=${currentRSI.toFixed(1)} (overbought) and price ${(deviation * 100).toFixed(1)}% above SMA20`,
        rsiLevel: currentRSI,
        priceDeviation: deviation,
        symbol
      });
    }
  }

  /**
   * Signal 4: Volume Momentum Signals (OBV & Volume Rate of Change)
   * Detect volume-driven momentum shifts
   */
  generateVolumeMomentumSignals(closes, volumes, symbol) {
    if (closes.length < 20 || volumes.length < 20) return;

    // Calculate OBV (On-Balance Volume)
    const obv = this.calculateOBV(closes, volumes);
    const obvSMA = this.calculateSMA(obv, 10);

    if (!obvSMA || obvSMA.length < 5) return;

    const currentOBV = obv[obv.length - 1];
    const obvTrend = obvSMA[obvSMA.length - 1];
    const priceUp = closes[closes.length - 1] > closes[closes.length - 2];

    // Volume Momentum Up: Price up + OBV up
    if (priceUp && currentOBV > obvTrend) {
      const momentumStrength = (currentOBV - obvTrend) / obvTrend;
      this.signals.push({
        type: 'volume_momentum',
        direction: 'buy',
        confidence: 0.70,
        strength: 'medium',
        trigger: 'Bullish Volume Momentum',
        reasoning: `Price rising with increasing OBV momentum (${(momentumStrength * 100).toFixed(1)}%)`,
        obvMomentum: momentumStrength,
        symbol
      });
    }

    // Volume Momentum Down: Price down + OBV down
    if (!priceUp && currentOBV < obvTrend) {
      const momentumStrength = (obvTrend - currentOBV) / obvTrend;
      this.signals.push({
        type: 'volume_momentum',
        direction: 'sell',
        confidence: 0.70,
        strength: 'medium',
        trigger: 'Bearish Volume Momentum',
        reasoning: `Price falling with increasing OBV momentum (${(momentumStrength * 100).toFixed(1)}%)`,
        obvMomentum: momentumStrength,
        symbol
      });
    }
  }

  /**
   * Signal 5: Fibonacci Retracement Signals
   * High probability bounces at Fibonacci levels
   */
  generateFibonacciSignals(closes, highs, lows, symbol) {
    if (closes.length < 50) return;

    // Find recent swing high and low
    const recentHigh = Math.max(...highs.slice(-30));
    const recentLow = Math.min(...lows.slice(-30));
    const range = recentHigh - recentLow;
    const currentPrice = closes[closes.length - 1];

    // Fibonacci levels
    const fib618 = recentHigh - range * 0.618;
    const fib50 = recentHigh - range * 0.5;
    const fib382 = recentHigh - range * 0.382;
    const fib236 = recentHigh - range * 0.236;

    // Check if price is near a Fibonacci level (within 0.5%)
    const tolerance = range * 0.005;

    // Support bounce at 61.8% or 50% level
    if (
      (Math.abs(currentPrice - fib618) < tolerance || Math.abs(currentPrice - fib50) < tolerance) &&
      closes[closes.length - 1] > closes[closes.length - 2]
    ) {
      this.signals.push({
        type: 'fibonacci',
        direction: 'buy',
        confidence: 0.70,
        strength: 'medium',
        trigger: 'Fibonacci Support Bounce',
        reasoning: `Price bouncing at Fibonacci level near $${currentPrice.toFixed(2)}`,
        fibLevel: currentPrice > fib618 ? '61.8%' : '50%',
        symbol
      });
    }

    // Resistance rejection at 61.8% or 50% level
    if (
      (Math.abs(currentPrice - fib618) < tolerance || Math.abs(currentPrice - fib50) < tolerance) &&
      closes[closes.length - 1] < closes[closes.length - 2]
    ) {
      this.signals.push({
        type: 'fibonacci',
        direction: 'sell',
        confidence: 0.70,
        strength: 'medium',
        trigger: 'Fibonacci Resistance Rejection',
        reasoning: `Price rejected at Fibonacci level near $${currentPrice.toFixed(2)}`,
        fibLevel: currentPrice > fib618 ? '61.8%' : '50%',
        symbol
      });
    }
  }

  /**
   * Signal 6: Pivot Point Signals
   * Daily/4h pivot interactions for support/resistance
   */
  generatePivotPointSignals(closes, highs, lows, symbol) {
    if (closes.length < 50) return;

    // Calculate pivot points from last 50 candles (represents day of trading)
    const dayHigh = Math.max(...highs.slice(-50));
    const dayLow = Math.min(...lows.slice(-50));
    const dayClose = closes[closes.length - 1];

    // Standard pivot calculation
    const pivot = (dayHigh + dayLow + dayClose) / 3;
    const r1 = pivot * 2 - dayLow; // First resistance
    const s1 = pivot * 2 - dayHigh; // First support
    const r2 = pivot + (dayHigh - dayLow); // Second resistance
    const s2 = pivot - (dayHigh - dayLow); // Second support

    const currentPrice = closes[closes.length - 1];
    const prevPrice = closes[closes.length - 2];
    const tolerance = (dayHigh - dayLow) * 0.01; // 1% of range

    // Bounce at S1 support
    if (
      prevPrice <= s1 &&
      currentPrice > s1 &&
      Math.abs(currentPrice - s1) < tolerance
    ) {
      this.signals.push({
        type: 'pivot_point',
        direction: 'buy',
        confidence: 0.72,
        strength: 'high',
        trigger: 'Pivot S1 Support Bounce',
        reasoning: `Price bounced from S1 pivot support ($${s1.toFixed(2)})`,
        pivotS1: s1,
        pivotPivot: pivot,
        symbol
      });
    }

    // Rejection at R1 resistance
    if (
      prevPrice >= r1 &&
      currentPrice < r1 &&
      Math.abs(currentPrice - r1) < tolerance
    ) {
      this.signals.push({
        type: 'pivot_point',
        direction: 'sell',
        confidence: 0.72,
        strength: 'high',
        trigger: 'Pivot R1 Resistance Rejection',
        reasoning: `Price rejected from R1 pivot resistance ($${r1.toFixed(2)})`,
        pivotR1: r1,
        pivotPivot: pivot,
        symbol
      });
    }
  }

  // ==================== INDICATOR CALCULATIONS ====================

  calculateRSI(closes, period = 14) {
    if (closes.length < period + 1) return null;

    const deltas = [];
    for (let i = 1; i < closes.length; i++) {
      deltas.push(closes[i] - closes[i - 1]);
    }

    const gains = deltas.map(d => (d > 0 ? d : 0));
    const losses = deltas.map(d => (d < 0 ? -d : 0));

    let avgGain = gains.slice(0, period).reduce((a, b) => a + b) / period;
    let avgLoss = losses.slice(0, period).reduce((a, b) => a + b) / period;

    const rsi = [];
    for (let i = period; i < closes.length; i++) {
      avgGain = (avgGain * (period - 1) + gains[i]) / period;
      avgLoss = (avgLoss * (period - 1) + losses[i]) / period;

      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      rsi.push(100 - 100 / (1 + rs));
    }

    return rsi;
  }

  calculateMACD(closes, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
    if (closes.length < slowPeriod) return null;

    const emaFast = this.calculateEMA(closes, fastPeriod);
    const emaSlow = this.calculateEMA(closes, slowPeriod);

    const macdLine = [];
    for (let i = 0; i < emaSlow.length; i++) {
      macdLine.push(emaFast[i] - emaSlow[i]);
    }

    const signal = this.calculateEMA(macdLine, signalPeriod);

    const histogram = [];
    for (let i = 0; i < signal.length; i++) {
      histogram.push(macdLine[i] - signal[i]);
    }

    return { macd: macdLine, signal, histogram };
  }

  calculateEMA(data, period) {
    if (data.length < period) return [];

    const ema = [];
    const multiplier = 2 / (period + 1);

    // First EMA is simple average
    ema[0] = data.slice(0, period).reduce((a, b) => a + b) / period;

    for (let i = 1; i < data.length; i++) {
      ema[i] = (data[i] - ema[i - 1]) * multiplier + ema[i - 1];
    }

    return ema;
  }

  calculateSMA(data, period) {
    if (data.length < period) return [];

    const sma = [];
    for (let i = period - 1; i < data.length; i++) {
      const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      sma.push(sum / period);
    }

    return sma;
  }

  calculateOBV(closes, volumes) {
    if (closes.length !== volumes.length) return [];

    const obv = [volumes[0]];

    for (let i = 1; i < closes.length; i++) {
      if (closes[i] > closes[i - 1]) {
        obv.push(obv[i - 1] + volumes[i]);
      } else if (closes[i] < closes[i - 1]) {
        obv.push(obv[i - 1] - volumes[i]);
      } else {
        obv.push(obv[i - 1]);
      }
    }

    return obv;
  }
}

export default new LiveSignalGenerator();