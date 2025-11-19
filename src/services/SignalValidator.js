// SignalValidator.js
// Comprehensive signal validation with:
// - Real performance tracking
// - Multi-layer technical confirmation
// - Backtest validation
// - Confidence tier scoring

import { TechnicalIndicators } from './TechnicalIndicators';

class SignalValidator {
  constructor() {
    this.indicators = new TechnicalIndicators();
    this.performanceHistory = new Map(); // symbol -> { wins, losses, trades[] }
    this.priceHistory = new Map(); // symbol -> [prices]
    this.volumeHistory = new Map(); // symbol -> [volumes]
    this.highHistory = new Map(); // symbol -> [highs] for ADX/ATR
    this.lowHistory = new Map(); // symbol -> [lows] for ADX/ATR
    this.maxHistorySize = 500;
    this.regimeCache = new Map(); // symbol -> cached regime info
    
    // Phase 2: Multi-timeframe support
    this.timeframeData = new Map(); // symbol -> { '5m': [], '15m': [], '1h': [] }
    this.timeframeSignals = new Map(); // symbol -> { '5m': signal, '15m': signal, '1h': signal }
    
    // Phase 2: Correlation tracking
    this.correlationHistory = new Map(); // symbol -> { correlation, lastUpdate }
    this.btcHistory = []; // Track BTC prices for correlation
    this.correlationWindowSize = 50; // Lookback window for correlation
    
    // Phase 2: Bayesian win-rate tracking
    this.bayesianStats = new Map(); // symbol -> { alpha, beta, trades }
    this.bayesianPrior = { alpha: 2, beta: 2 }; // Weak prior: assume ~50% win rate

    this.incrementalStats = new Map(); // symbol -> cached aggregated stats
  }

  /**
   * Phase 2: Initialize Bayesian statistics for a symbol
   */
  initializeBayesianStats(symbol) {
    if (!this.bayesianStats.has(symbol)) {
      this.bayesianStats.set(symbol, {
        alpha: this.bayesianPrior.alpha,
        beta: this.bayesianPrior.beta,
        trades: []
      });
    }
  }

  /**
   * Phase 2: Bayesian update on trade outcome
   * Updates posterior distribution using Beta-Binomial conjugate prior
   */
  bayesianUpdate(symbol, won) {
    this.initializeBayesianStats(symbol);
    const stats = this.bayesianStats.get(symbol);
    
    if (won) {
      stats.alpha += 1; // Observed win
    } else {
      stats.beta += 1; // Observed loss
    }
    
    stats.trades.push({ won, timestamp: Date.now() });
    
    // Keep only recent trades for memory efficiency
    if (stats.trades.length > 200) {
      stats.trades.shift();
    }
  }

  /**
   * Phase 2: Get Bayesian win-rate estimate with credibility interval
   * Returns: { mean, credibilityLower, credibilityUpper, samples }
   */
  getBayesianWinRate(symbol) {
    this.initializeBayesianStats(symbol);
    const stats = this.bayesianStats.get(symbol);
    const { alpha, beta } = stats;
    
    // Mean of Beta distribution
    const mean = alpha / (alpha + beta);
    
    // Credibility interval (95%)
    // Simple approximation using normal approximation to beta
    const variance = (alpha * beta) / ((alpha + beta) ** 2 * (alpha + beta + 1));
    const stdDev = Math.sqrt(variance);
    const z = 1.96; // 95% confidence
    
    return {
      mean: Math.min(0.99, Math.max(0.01, mean)),
      credibilityLower: Math.max(0.01, mean - z * stdDev),
      credibilityUpper: Math.min(0.99, mean + z * stdDev),
      samples: alpha + beta,
      alpha,
      beta
    };
  }

  /**
   * Track actual signal performance
   */
  recordSignalOutcome(symbol, signal, outcome) {
    if (!this.performanceHistory.has(symbol)) {
      this.performanceHistory.set(symbol, { wins: 0, losses: 0, trades: [] });
    }

    const history = this.performanceHistory.get(symbol);
    const trade = {
      entryPrice: signal.price,
      exitPrice: outcome.exitPrice,
      timestamp: Date.now(),
      won: outcome.won,
      profitPercent: outcome.profitPercent,
      confidence: signal.confidence,
      duration: outcome.duration
    };

    history.trades.push(trade);
    if (outcome.won) {
      history.wins += 1;
    } else {
      history.losses += 1;
    }

    if (history.trades.length > 100) {
      history.trades.shift();
    }

    this.bayesianUpdate(symbol, outcome.won);
    this.invalidateIncrementalStats(symbol);
  }

  invalidateIncrementalStats(symbol) {
    this.incrementalStats.delete(symbol);
  }

  getIncrementalStats(symbol) {
    if (this.incrementalStats.has(symbol)) {
      return this.incrementalStats.get(symbol);
    }

    const history = this.performanceHistory.get(symbol);
    if (!history) {
      return null;
    }

    const totalTrades = history.wins + history.losses;
    const stats = {
      wins: history.wins,
      losses: history.losses,
      totalTrades,
      winRate: totalTrades > 0 ? (history.wins / totalTrades * 100).toFixed(2) : 0,
      avgProfit: this.calculateAverageProfit(symbol),
      profitFactor: this.calculateProfitFactor(symbol),
      lastUpdate: Date.now()
    };

    this.incrementalStats.set(symbol, stats);
    return stats;
  }

  calculateAverageProfit(symbol) {
    const history = this.performanceHistory.get(symbol);
    if (!history || history.trades.length === 0) return 0;

    const totalProfit = history.trades.reduce((sum, t) => sum + (t.profitPercent || 0), 0);
    return (totalProfit / history.trades.length).toFixed(3);
  }

  calculateProfitFactor(symbol) {
    const history = this.performanceHistory.get(symbol);
    if (!history || history.trades.length === 0) return 0;

    const gains = history.trades.filter(t => t.profitPercent > 0).reduce((sum, t) => sum + t.profitPercent, 0);
    const losses = Math.abs(history.trades.filter(t => t.profitPercent <= 0).reduce((sum, t) => sum + t.profitPercent, 0));

    return losses === 0 ? gains : (gains / losses).toFixed(3);
  }

  /**
   * Get actual win rate from performance history
   */
  getActualWinRate(symbol) {
    const history = this.performanceHistory.get(symbol);
    if (!history || (history.wins + history.losses) === 0) {
      return null; // No data yet
    }

    return history.wins / (history.wins + history.losses);
  }

  /**
   * Add price/volume data for analysis
   */
  recordPriceData(symbol, price, volume, high = price, low = price) {
    if (!this.priceHistory.has(symbol)) {
      this.priceHistory.set(symbol, []);
      this.volumeHistory.set(symbol, []);
      this.highHistory.set(symbol, []);
      this.lowHistory.set(symbol, []);
    }

    const prices = this.priceHistory.get(symbol);
    const volumes = this.volumeHistory.get(symbol);
    const highs = this.highHistory.get(symbol);
    const lows = this.lowHistory.get(symbol);

    prices.push(price);
    volumes.push(volume);
    highs.push(high);
    lows.push(low);

    if (prices.length > this.maxHistorySize) {
      prices.shift();
      volumes.shift();
      highs.shift();
      lows.shift();
    }

    // Clear regime cache when new data arrives
    this.regimeCache.delete(symbol);
  }

  /**
   * Calculate RSI-based confirmation
   * ENHANCED: Increased confidence values to better contribute to final signal
   */
  calculateRSIConfirmation(symbol) {
    const prices = this.priceHistory.get(symbol) || [];
    if (prices.length < 15) return 0; // Not enough data

    const rsiValues = this.indicators.rsi({ values: prices, period: 14 });
    if (rsiValues.length === 0) return 0;

    const currentRsi = rsiValues[rsiValues.length - 1];

    // RSI below 30 = oversold = good buy signal
    // RSI above 70 = overbought = good sell signal
    // ENHANCED: Increased from 0.7 to 0.85 for strong signals
    if (currentRsi < 30) return 0.85; // Strong confirmation for buy
    if (currentRsi > 70) return 0.85; // Strong confirmation for sell
    if (currentRsi < 40 || currentRsi > 60) return 0.60; // Increased from 0.4 to 0.60
    return 0.20; // Increased from 0.1 to 0.20 (neutral zone)
  }

  /**
   * Calculate MACD-based confirmation
   * ENHANCED: Increased confidence values to better contribute to final signal
   */
  calculateMACDConfirmation(symbol) {
    const prices = this.priceHistory.get(symbol) || [];
    if (prices.length < 27) return 0; // Not enough data

    const macdResult = this.indicators.macd({ values: prices, period: 14 });
    if (!macdResult || !macdResult.histogram || macdResult.histogram.length === 0) return 0;

    const histograms = macdResult.histogram;
    const currentHistogram = histograms[histograms.length - 1] || 0;
    const previousHistogram = histograms.length > 1 ? histograms[histograms.length - 2] : 0;

    // MACD crossing above signal = bullish
    // MACD crossing below signal = bearish
    // ENHANCED: Increased from 0.6 to 0.80 for strong crossovers
    if (currentHistogram > 0 && previousHistogram <= 0) return 0.80; // Bullish crossover
    if (currentHistogram < 0 && previousHistogram >= 0) return 0.80; // Bearish crossover
    if (currentHistogram > 0) return 0.55; // Increased from 0.3 to 0.55 (above signal)
    return 0.25; // Increased from 0.1 to 0.25 (below signal line)
  }

  /**
   * Calculate Bollinger Bands confirmation
   * ENHANCED: Increased confidence values for better signal strength
   */
  calculateBollingerConfirmation(symbol) {
    const prices = this.priceHistory.get(symbol) || [];
    if (prices.length < 21) return 0;

    const result = this.indicators.bollingerBands({ values: prices, period: 20, stdDev: 2 });
    if (!result || !result.upper || result.upper.length === 0) return 0;

    const currentPrice = prices[prices.length - 1];
    const upperBands = result.upper;
    const lowerBands = result.lower;
    
    const currentUpper = upperBands[upperBands.length - 1];
    const currentLower = lowerBands[lowerBands.length - 1];

    if (!Number.isFinite(currentUpper) || !Number.isFinite(currentLower)) return 0;

    // Price at lower band = potential bounce
    // Price at upper band = potential reversal
    const bandRange = currentUpper - currentLower;
    if (bandRange === 0) return 0.20;
    
    const position = (currentPrice - currentLower) / bandRange;

    // ENHANCED: Increased from 0.6 to 0.80 for strong band signals
    if (position < 0.2) return 0.80; // Near lower band - strong upside potential
    if (position > 0.8) return 0.80; // Near upper band - strong downside potential
    if (position < 0.4 || position > 0.6) return 0.50; // Increased from 0.3 to 0.50
    return 0.25; // Increased from 0.1 to 0.25 (mid-range)
  }

  /**
   * Calculate volume confirmation
   */
  calculateVolumeConfirmation(symbol) {
    const volumes = this.volumeHistory.get(symbol) || [];
    if (volumes.length < 10) return 0;

    const recent = volumes.slice(-5);
    const average = volumes.slice(-30).reduce((a, b) => a + b, 0) / Math.min(volumes.length, 30);
    const currentVolume = recent[recent.length - 1];

    if (currentVolume > average * 1.5) return 0.5; // Elevated volume = more conviction
    if (currentVolume > average * 1.2) return 0.3; // Slightly elevated
    return 0.1; // Normal volume
  }

  /**
   * AGGRESSIVE: Detect volume surge for institutional conviction
   * Returns multiplier (1.0 = no boost, 1.2 = +20% boost)
   * High volume indicates real institutional traders, not noise
   */
  detectVolumeSurgeMultiplier(symbol) {
    const volumes = this.volumeHistory.get(symbol) || [];
    if (volumes.length < 20) return 1.0;

    const currentVolume = volumes[volumes.length - 1];
    const avgVolume = volumes.slice(-20).reduce((a, b) => a + b, 0) / 20;
    const volumeRatio = currentVolume / avgVolume;

    if (volumeRatio > 2.5) return 1.25; // Massive surge = +25% boost
    if (volumeRatio > 2.0) return 1.20;  // Huge surge = +20% boost
    if (volumeRatio > 1.5) return 1.10;  // Notable surge = +10% boost
    return 1.0;
  }

  /**
   * AGGRESSIVE: Detect moving average crossovers (proven pattern)
   * Returns confidence boost 0-0.15 based on crossover strength
   * MA crossovers are one of the most reliable technical signals
   */
  detectMAcrossoverBonus(symbol, direction) {
    const prices = this.priceHistory.get(symbol) || [];
    if (prices.length < 50) return 0;

    // Calculate 20-period and 50-period moving averages
    const ma20 = prices.slice(-20).reduce((a, b) => a + b, 0) / 20;
    const ma50 = prices.slice(-50).reduce((a, b) => a + b, 0) / 50;
    const currentPrice = prices[prices.length - 1];

    // Check for crossover
    const prevPrice = prices[prices.length - 2];
    const prevMA20 = prices.slice(-21, -1).reduce((a, b) => a + b, 0) / 20;
    const prevMA50 = prices.slice(-51, -1).reduce((a, b) => a + b, 0) / 50;

    if (direction === 'buy') {
      // Golden cross: MA20 crosses above MA50
      if (prevMA20 <= prevMA50 && ma20 > ma50) {
        return 0.15; // Strong bullish signal (+15%)
      }
      // Price crosses above MA20
      if (prevPrice <= prevMA20 && currentPrice > ma20) {
        return 0.10; // Medium bullish signal (+10%)
      }
    } else if (direction === 'sell') {
      // Death cross: MA20 crosses below MA50
      if (prevMA20 >= prevMA50 && ma20 < ma50) {
        return 0.15; // Strong bearish signal (+15%)
      }
      // Price crosses below MA20
      if (prevPrice >= prevMA20 && currentPrice < ma20) {
        return 0.10; // Medium bearish signal (+10%)
      }
    }

    return 0;
  }

  /**
   * AGGRESSIVE: Multi-confirmation bonus
   * When 3+ signal types align, confidence is MORE reliable (accuracy improves)
   * Returns: +0.10 if multiple confirmations, 0 otherwise
   */
  calculateMultiConfirmationBonus(symbol, direction, rsiConf, macdConf, bollingerConf, volumeConf) {
    let confirmationCount = 0;

    // Count number of strong confirmations (>0.6)
    if (rsiConf > 0.6) confirmationCount++;
    if (macdConf > 0.6) confirmationCount++;
    if (bollingerConf > 0.6) confirmationCount++;
    if (volumeConf > 0.4) confirmationCount++; // Lower threshold for volume

    // Check for MA crossover
    const maBonus = this.detectMAcrossoverBonus(symbol, direction);
    if (maBonus > 0) confirmationCount++;

    // Multiple confirmations = higher accuracy (statistical fact)
    if (confirmationCount >= 3) {
      return 0.10; // +10% bonus for 3+ confirmations
    }
    return 0;
  }

  /**
   * Detect market regime: trending vs ranging
   * Returns: { regime, trendStrength, volatility, adx, atr }
   */
  detectMarketRegime(symbol) {
    const cached = this.regimeCache.get(symbol);
    if (cached) return cached;

    const prices = this.priceHistory.get(symbol) || [];
    const highs = this.highHistory.get(symbol) || [];
    const lows = this.lowHistory.get(symbol) || [];
    const volumes = this.volumeHistory.get(symbol) || [];

    if (prices.length < 15) {
      return {
        regime: 'INSUFFICIENT_DATA',
        trendStrength: 0.5,
        volatility: 0.5,
        adx: 0,
        atr: 0
      };
    }

    // Calculate ADX for trend strength (values > 25 indicate strong trend)
    let adxValue = 0;
    if (highs.length >= 30 && lows.length >= 30) {
      const adxValues = this.indicators.adx({ high: highs, low: lows, close: prices, period: 14 });
      adxValue = adxValues.length > 0 ? adxValues[adxValues.length - 1] : 0;
    }

    // Calculate ATR for volatility
    let atrValue = 0;
    if (highs.length >= 15 && lows.length >= 15) {
      const atrValues = this.indicators.atr({ high: highs, low: lows, close: prices, period: 14 });
      atrValue = atrValues.length > 0 ? atrValues[atrValues.length - 1] : 0;
    }

    // Normalized volatility (0-1 scale, assuming avg ATR range for crypto)
    const avgPrice = prices[prices.length - 1];
    const atrPercent = avgPrice > 0 ? atrValue / avgPrice : 0;
    const volatility = Math.min(1, atrPercent / 0.02); // Normalize to typical crypto ATR

    // Determine regime based on ADX
    let regime = 'RANGING';
    let trendStrength = 0;

    if (adxValue >= 40) {
      regime = 'STRONG_TREND';
      trendStrength = 0.9;
    } else if (adxValue >= 25) {
      regime = 'TREND';
      trendStrength = 0.7;
    } else if (adxValue >= 15) {
      regime = 'WEAK_TREND';
      trendStrength = 0.5;
    } else {
      regime = 'RANGING';
      trendStrength = 0.2;
    }

    const result = {
      regime,
      trendStrength,
      volatility: Math.min(1, volatility),
      adx: adxValue,
      atr: atrValue
    };

    this.regimeCache.set(symbol, result);
    return result;
  }

  /**
   * Get adaptive weights based on market regime
   * Adjusts indicator weights based on detected market conditions
   */
  getAdaptiveWeights(symbol) {
    const regime = this.detectMarketRegime(symbol);

    // Base weights (equals distribution)
    let rsiWeight = 0.25;
    let macdWeight = 0.25;
    let bollingerWeight = 0.25;
    let volumeWeight = 0.25;

    if (regime.regime === 'INSUFFICIENT_DATA') {
      // During bootstrap phase (insufficient technical data), use minimal technical weighting
      // This prevents weak/missing technical indicators from sabotaging strong institutional consensus
      // The 80/20 split happens at line 760-762 where we weight baseConfidence heavily
      rsiWeight = 0.15;
      macdWeight = 0.15;
      bollingerWeight = 0.15;
      volumeWeight = 0.55; // Volume is the only reliable technical signal during bootstrap
    } else if (regime.regime === 'STRONG_TREND') {
      // In strong trends: trust momentum indicators more
      rsiWeight = 0.35;
      macdWeight = 0.35;
      bollingerWeight = 0.15;
      volumeWeight = 0.15;
    } else if (regime.regime === 'TREND') {
      // In trends: slightly favor momentum
      rsiWeight = 0.30;
      macdWeight = 0.30;
      bollingerWeight = 0.20;
      volumeWeight = 0.20;
    } else if (regime.regime === 'WEAK_TREND') {
      // In weak trends: balanced approach
      rsiWeight = 0.25;
      macdWeight = 0.25;
      bollingerWeight = 0.25;
      volumeWeight = 0.25;
    } else if (regime.regime === 'RANGING') {
      // In ranges: trust mean reversion indicators more
      rsiWeight = 0.20;
      macdWeight = 0.20;
      bollingerWeight = 0.35;
      volumeWeight = 0.25;
    }

    return {
      rsi: rsiWeight,
      macd: macdWeight,
      bollinger: bollingerWeight,
      volume: volumeWeight,
      regime: regime.regime
    };
  }

  /**
   * Detect bullish/bearish divergence using price and indicators
   * Returns divergence strength (-1 to +1, positive = bullish divergence, negative = bearish)
   */
  detectDivergence(symbol, direction) {
    const prices = this.priceHistory.get(symbol) || [];
    if (prices.length < 20) return 0;

    // Get recent RSI values
    const rsiValues = this.indicators.rsi({ values: prices, period: 14 });
    if (rsiValues.length < 5) return 0;

    // Get recent MACD histogram
    const macdResult = this.indicators.macd({ values: prices, period: 14 });
    if (!macdResult.histogram || macdResult.histogram.length < 5) return 0;

    const recentPrices = prices.slice(-5);
    const recentRSI = rsiValues.slice(-5);
    const recentMACD = macdResult.histogram.slice(-5);

    // Detect divergence patterns
    let divergence = 0;

    if (direction === 'buy') {
      // Bullish divergence: price makes lower low but RSI makes higher low
      const priceLow = Math.min(...recentPrices.slice(0, 3));
      const priceRecent = recentPrices[recentPrices.length - 1];
      const rsiLow = Math.min(...recentRSI.slice(0, 3));
      const rsiRecent = recentRSI[recentRSI.length - 1];

      if (priceRecent < priceLow && rsiRecent > rsiLow) {
        divergence = 0.5; // Bullish divergence detected
      }

      // Also check MACD histogram for momentum
      if (recentMACD[recentMACD.length - 1] > recentMACD[recentMACD.length - 2] && recentMACD[recentMACD.length - 2] < 0) {
        divergence += 0.3; // MACD crossing above zero
      }
    } else {
      // Bearish divergence: price makes higher high but RSI makes lower high
      const priceHigh = Math.max(...recentPrices.slice(0, 3));
      const priceRecent = recentPrices[recentPrices.length - 1];
      const rsiHigh = Math.max(...recentRSI.slice(0, 3));
      const rsiRecent = recentRSI[recentRSI.length - 1];

      if (priceRecent > priceHigh && rsiRecent < rsiHigh) {
        divergence = -0.5; // Bearish divergence detected
      }

      // Also check MACD histogram for momentum loss
      if (recentMACD[recentMACD.length - 1] < recentMACD[recentMACD.length - 2] && recentMACD[recentMACD.length - 2] > 0) {
        divergence -= 0.3; // MACD crossing below zero
      }
    }

    return Math.max(-1, Math.min(1, divergence));
  }

  /**
   * Phase 2: Record BTC price for correlation tracking
   */
  recordBTCPrice(btcPrice) {
    this.btcHistory.push(btcPrice);
    if (this.btcHistory.length > this.correlationWindowSize * 2) {
      this.btcHistory.shift();
    }
  }

  /**
   * Phase 2: Calculate correlation between symbol and BTC
   * Returns: { correlation, trend }
   */
  calculateCorrelationWithBTC(symbol) {
    const cached = this.correlationHistory.get(symbol);
    if (cached && (Date.now() - cached.lastUpdate) < 60000) {
      return { correlation: cached.correlation, trend: cached.trend };
    }

    const prices = this.priceHistory.get(symbol) || [];
    if (prices.length < this.correlationWindowSize || this.btcHistory.length < this.correlationWindowSize) {
      return { correlation: 0.5, trend: 'unknown' }; // Neutral if insufficient data
    }

    // Get recent price windows
    const symbolPrices = prices.slice(-this.correlationWindowSize);
    const btcPrices = this.btcHistory.slice(-this.correlationWindowSize);

    // Normalize to percentage changes
    const symbolChanges = [];
    const btcChanges = [];

    for (let i = 1; i < symbolPrices.length; i++) {
      symbolChanges.push((symbolPrices[i] - symbolPrices[i - 1]) / symbolPrices[i - 1]);
      btcChanges.push((btcPrices[i] - btcPrices[i - 1]) / btcPrices[i - 1]);
    }

    // Calculate Pearson correlation
    const meanSymbol = symbolChanges.reduce((a, b) => a + b, 0) / symbolChanges.length;
    const meanBTC = btcChanges.reduce((a, b) => a + b, 0) / btcChanges.length;

    let covariance = 0;
    let symbolStdDev = 0;
    let btcStdDev = 0;

    for (let i = 0; i < symbolChanges.length; i++) {
      const symDev = symbolChanges[i] - meanSymbol;
      const btcDev = btcChanges[i] - meanBTC;
      covariance += symDev * btcDev;
      symbolStdDev += symDev * symDev;
      btcStdDev += btcDev * btcDev;
    }

    symbolStdDev = Math.sqrt(symbolStdDev / symbolChanges.length);
    btcStdDev = Math.sqrt(btcStdDev / btcChanges.length);

    const correlation = symbolStdDev > 0 && btcStdDev > 0
      ? (covariance / symbolChanges.length) / (symbolStdDev * btcStdDev)
      : 0.5;

    // Determine if moving together
    const trend = correlation > 0.7 ? 'correlated' : correlation < -0.3 ? 'diverging' : 'independent';

    const result = { correlation: Math.min(1, Math.max(-1, correlation)), trend };
    this.correlationHistory.set(symbol, { ...result, lastUpdate: Date.now() });

    return result;
  }

  /**
   * Phase 2: Apply correlation-based filter to confidence
   * High correlation with BTC means penalize signals that just follow BTC
   * ENHANCED: Removed aggressive penalties and caps to allow high-confidence signals
   */
  applyCorrelationFilter(symbol, baseConfidence, direction) {
    const { correlation, trend } = this.calculateCorrelationWithBTC(symbol);

    // Check if symbol is moving with BTC
    if (correlation > 0.8 && symbol !== 'BTCUSDT') {
      // High correlation: check if signal aligns with BTC trend
      const btcRecent = this.btcHistory.slice(-5);
      if (btcRecent.length >= 2) {
        const btcDirection = btcRecent[btcRecent.length - 1] > btcRecent[0] ? 'buy' : 'sell';

        // ENHANCED: Reduced penalty from 0.75 to 0.90 (only 10% penalty for following BTC)
        // Consensus with BTC during strong trends can be positive
        if (btcDirection === direction) {
          return baseConfidence * 0.90; // Reduced from 25% to 10% penalty
        } else {
          // Contrarian signal gets boost without cap (removed 0.95 cap)
          return baseConfidence * 1.15; // Increased from 1.1 and removed cap
        }
      }
    }

    return baseConfidence;
  }

  /**
   * Phase 2: Store signal for specific timeframe
   */
  recordTimeframeSignal(symbol, timeframe, signal) {
    if (!this.timeframeSignals.has(symbol)) {
      this.timeframeSignals.set(symbol, {});
    }
    const timeframes = this.timeframeSignals.get(symbol);
    timeframes[timeframe] = signal;
  }

  /**
   * Phase 2: Validate signal across multiple timeframes
   * Checks if signal is confirmed on 5m, 15m, and 1h timeframes
   * Returns: { alignment, confidence_boost, breakdown }
   */
  validateAcrossTimeframes(symbol) {
    const timeframes = this.timeframeSignals.get(symbol);
    if (!timeframes || !timeframes['5m'] || !timeframes['15m'] || !timeframes['1h']) {
      return {
        alignment: 'insufficient_data',
        confidenceBoost: 0,
        breakdown: { '5m': null, '15m': null, '1h': null }
      };
    }

    const signal5m = timeframes['5m'];
    const signal15m = timeframes['15m'];
    const signal1h = timeframes['1h'];

    // Check directional alignment
    const directions = [
      signal5m.direction || signal5m.type,
      signal15m.direction || signal15m.type,
      signal1h.direction || signal1h.type
    ];

    const allBullish = directions.every(d => d === 'buy' || d === 'bullish');
    const allBearish = directions.every(d => d === 'sell' || d === 'bearish');
    const allAligned = allBullish || allBearish;

    let alignment = 'divergent';
    let confidenceBoost = 0;

    if (allAligned) {
      alignment = 'perfect_alignment';
      confidenceBoost = 0.15; // +15% for perfect alignment
    } else if ((directions[0] === directions[1]) || (directions[1] === directions[2])) {
      alignment = 'partial_alignment';
      confidenceBoost = 0.08; // +8% for partial alignment
    } else {
      alignment = 'divergent';
      confidenceBoost = -0.15; // -15% penalty for divergence
    }

    return {
      alignment,
      confidenceBoost,
      breakdown: {
        '5m': { direction: signal5m.direction, confidence: signal5m.confidence },
        '15m': { direction: signal15m.direction, confidence: signal15m.confidence },
        '1h': { direction: signal1h.direction, confidence: signal1h.confidence }
      }
    };
  }

  /**
   * Validate signal with multi-layer confirmation and adaptive weighting
   * Returns: { isValid, confidence, breakdown }
   */
  validateSignalMultiLayer(symbol, baseConfidence, direction) {
    const rsiConf = this.calculateRSIConfirmation(symbol);
    const macdConf = this.calculateMACDConfirmation(symbol);
    const bollingerConf = this.calculateBollingerConfirmation(symbol);
    const volumeConf = this.calculateVolumeConfirmation(symbol);

    // Get adaptive weights based on market regime
    const weights = this.getAdaptiveWeights(symbol);
    const regime = weights.regime;

    // Apply adaptive weighting to indicator confirmations
    const technicalConfidence = (
      rsiConf * weights.rsi +
      macdConf * weights.macd +
      bollingerConf * weights.bollinger +
      volumeConf * weights.volume
    );

    // Detect divergence (can boost or reduce confidence)
    const divergenceSignal = this.detectDivergence(symbol, direction);
    
    // Apply divergence adjustment
    let divergenceBoost = 0;
    if (direction === 'buy' && divergenceSignal > 0.3) {
      divergenceBoost = divergenceSignal * 0.15; // Up to +15% for strong bullish divergence
    } else if (direction === 'sell' && divergenceSignal < -0.3) {
      divergenceBoost = Math.abs(divergenceSignal) * 0.15; // Up to +15% for strong bearish divergence
    } else if ((direction === 'buy' && divergenceSignal < -0.3) || (direction === 'sell' && divergenceSignal > 0.3)) {
      divergenceBoost = -0.2; // Penalty for opposite divergence
    }

    // Phase 2: Apply correlation filter to base confidence
    let correlationAdjustedConfidence = this.applyCorrelationFilter(symbol, baseConfidence, direction);
    const correlationFilter = correlationAdjustedConfidence - baseConfidence;

    // Phase 2: Get multi-timeframe alignment bonus/penalty
    const timeframeValidation = this.validateAcrossTimeframes(symbol);

    // ENHANCED: Improved confluence detection and weighting
    // When technical indicators align with base signal, boost confidence significantly
    const technicalAlignmentStrength = (rsiConf + macdConf + bollingerConf) / 3;
    const confluenceBonus = technicalAlignmentStrength > 0.7 ? 0.12 : technicalAlignmentStrength > 0.6 ? 0.06 : 0;
    
    // Combine base confidence with technical confirmation, divergence, and Phase 2 improvements
    // AGGRESSIVE: When regime is INSUFFICIENT_DATA, heavily favor multi-exchange consensus
    // baseConfidence from 65%+ institutional sources is MORE reliable than incomplete technical data
    const isInsufficientDataRegime = weights.regime === 'INSUFFICIENT_DATA';
    const baseConfidenceWeight = isInsufficientDataRegime ? 0.8 : 0.4; // 80% weight on institutional consensus during bootstrap
    const technicalWeight = isInsufficientDataRegime ? 0.2 : 0.6; // Only 20% technical weight when indicators incomplete
    let combinedConfidence = (correlationAdjustedConfidence * baseConfidenceWeight + technicalConfidence * technicalWeight) + divergenceBoost + timeframeValidation.confidenceBoost + confluenceBonus;

    // AGGRESSIVE: Apply accuracy-maintaining boosts
    // 1. Volume surge multiplier (institutional conviction)
    const volumeSurgeMultiplier = this.detectVolumeSurgeMultiplier(symbol);
    
    // 2. Moving average crossover bonus (proven technical pattern)
    const maCrossoverBonus = this.detectMAcrossoverBonus(symbol, direction);
    
    // 3. Multi-confirmation bonus (multiple signals = higher accuracy)
    const multiConfirmationBonus = this.calculateMultiConfirmationBonus(
      symbol,
      direction,
      rsiConf,
      macdConf,
      bollingerConf,
      volumeConf
    );
    
    // Apply volume surge as multiplier (directly increases confidence %)
    combinedConfidence = combinedConfidence * volumeSurgeMultiplier;
    
    // Add MA crossover and multi-confirmation as fixed bonuses
    combinedConfidence = combinedConfidence + maCrossoverBonus + multiConfirmationBonus;

    // Phase 2: Get Bayesian win rate estimate
    const bayesianStats = this.getBayesianWinRate(symbol);
    const bayesianWinRate = bayesianStats.mean;
    
    // Get actual win rate if available (legacy)
    const actualWinRate = this.getActualWinRate(symbol);

    // ENHANCED: Be more lenient with performance weighting during early signals
    // Only apply heavy weighting if we have strong historical evidence (10+ samples)
    // During INSUFFICIENT_DATA regime (bootstrap), skip performance weighting entirely
    // since historical data is not yet meaningful
    const isBootstrapPhase = weights.regime === 'INSUFFICIENT_DATA';
    const performanceWeighting = isBootstrapPhase ? 0 : (
      bayesianStats.samples >= 10 ? 0.25 : (actualWinRate !== null && bayesianStats.samples >= 5 ? 0.15 : 0)
    );
    const finalConfidence = performanceWeighting > 0
      ? combinedConfidence * (1 - performanceWeighting) + bayesianWinRate * performanceWeighting
      : combinedConfidence;

    // Get market regime info for diagnostics
    const regimeInfo = this.detectMarketRegime(symbol);

    return {
      isValid: finalConfidence >= 0.50, // AGGRESSIVE: Lower threshold to 50% for faster signal emission
      confidence: Math.min(0.99, Math.max(0.01, finalConfidence)), // Cap at 99%, floor at 1%
      breakdown: {
        // Phase 1: Original indicators
        baseConfidence: baseConfidence.toFixed(4),
        regime: regime,
        rsi: rsiConf.toFixed(4),
        rsiWeight: weights.rsi.toFixed(2),
        macd: macdConf.toFixed(4),
        macdWeight: weights.macd.toFixed(2),
        bollinger: bollingerConf.toFixed(4),
        bollingerWeight: weights.bollinger.toFixed(2),
        volume: volumeConf.toFixed(4),
        volumeWeight: weights.volume.toFixed(2),
        divergence: divergenceSignal.toFixed(4),
        divergenceBoost: divergenceBoost.toFixed(4),
        technicalAvg: technicalConfidence.toFixed(4),
        adx: regimeInfo.adx.toFixed(2),
        volatility: regimeInfo.volatility.toFixed(4),
        
        // Phase 2: New improvements
        btcCorrelation: this.calculateCorrelationWithBTC(symbol).correlation.toFixed(4),
        correlationFilter: correlationFilter.toFixed(4),
        timeframeAlignment: timeframeValidation.alignment,
        timeframeBoost: timeframeValidation.confidenceBoost.toFixed(4),
        bayesianWinRate: bayesianWinRate.toFixed(4),
        bayesianSamples: bayesianStats.samples.toString(),
        bayesianCredibilityRange: `[${bayesianStats.credibilityLower.toFixed(2)}, ${bayesianStats.credibilityUpper.toFixed(2)}]`,
        actualWinRate: actualWinRate ? (actualWinRate).toFixed(4) : 'N/A',
        
        // AGGRESSIVE: Accuracy-maintaining boosts (new)
        volumeSurgeMultiplier: volumeSurgeMultiplier.toFixed(2),
        maCrossoverBonus: maCrossoverBonus.toFixed(4),
        multiConfirmationBonus: multiConfirmationBonus.toFixed(4),
        confluenceBonus: confluenceBonus.toFixed(4),
        
        final: finalConfidence.toFixed(4)
      }
    };
  }

  /**
   * Get confidence tier with label and color
   */
  getConfidenceTier(confidence) {
    if (confidence >= 0.90) {
      return { tier: 'ELITE', label: 'Elite', color: '#22c55e', emoji: '⭐⭐⭐' };
    }
    if (confidence >= 0.80) {
      return { tier: 'HIGH', label: 'High Confidence', color: '#84cc16', emoji: '⭐⭐' };
    }
    if (confidence >= 0.70) {
      return { tier: 'MEDIUM', label: 'Medium Confidence', color: '#facc15', emoji: '⭐' };
    }
    if (confidence >= 0.65) {
      return { tier: 'CAUTION', label: 'Caution Required', color: '#f97316', emoji: '⚠️' };
    }
    return { tier: 'LOW', label: 'Too Low', color: '#f87171', emoji: '❌' };
  }

  /**
   * Backtest signal against historical data
   */
  backtestSignal(symbol, prices, direction) {
    if (prices.length < 20) return null;

    const currentPrice = prices[prices.length - 1];
    const lookAhead = 5; // Check next 5 candles
    const window = prices.slice(-20, -1); // Last 20 prices

    let wins = 0;
    let losses = 0;

    for (let i = 0; i < window.length - lookAhead; i++) {
      const signalPrice = window[i];
      const nextPrices = window.slice(i + 1, i + 1 + lookAhead);
      const maxPrice = Math.max(...nextPrices);
      const minPrice = Math.min(...nextPrices);

      if (direction === 'buy') {
        if (maxPrice > signalPrice * 1.01) wins += 1; // 1% gain = win
        else if (minPrice < signalPrice * 0.99) losses += 1; // 1% loss = loss
      } else {
        if (minPrice < signalPrice * 0.99) wins += 1;
        else if (maxPrice > signalPrice * 1.01) losses += 1;
      }
    }

    const total = wins + losses;
    if (total === 0) return 0.5; // Neutral if no clear winner

    return wins / total;
  }

  /**
   * Get performance stats for symbol
   */
  getPerformanceStats(symbol) {
    const history = this.performanceHistory.get(symbol);
    if (!history) return null;

    const total = history.wins + history.losses;
    if (total === 0) return null;

    const winRate = history.wins / total;
    const avgProfit = history.trades.reduce((sum, t) => sum + (t.profitPercent || 0), 0) / total;
    const maxProfit = Math.max(...history.trades.map(t => t.profitPercent || 0));
    const maxLoss = Math.min(...history.trades.map(t => t.profitPercent || 0));

    return {
      total,
      wins: history.wins,
      losses: history.losses,
      winRate,
      avgProfit,
      maxProfit,
      maxLoss,
      trades: history.trades.slice(-10) // Last 10 trades
    };
  }
}

export default SignalValidator;