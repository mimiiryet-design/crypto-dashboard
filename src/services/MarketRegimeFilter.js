export class MarketRegimeFilter {
  constructor(config = {}) {
    this.debug = config.debug !== false;
    
    this.config = {
      adxWeakThreshold: 25,
      adxStrongThreshold: 50,
      adxVeryStrongThreshold: 75,
      volatilityWindow: 14,
      enabled: config.enabled !== false
    };

    this.stats = {
      regimeType: 'unknown',
      adxValue: 0,
      volatility: 0,
      signalsFiltered: 0,
      signalsPassed: 0
    };
  }

  analyzeRegime(priceData) {
    if (!priceData || priceData.length < 30) {
      return { regime: 'unknown', adx: 0, volatility: 0 };
    }

    const adx = this.calculateADX(priceData, 14);
    const volatility = this.calculateVolatility(priceData);

    let regime = 'unknown';
    if (adx < this.config.adxWeakThreshold) {
      regime = adx < 15 ? 'ranging' : 'ranging_weak';
    } else if (adx < this.config.adxStrongThreshold) {
      regime = 'trending_weak';
    } else if (adx < this.config.adxVeryStrongThreshold) {
      regime = 'trending_strong';
    } else {
      regime = 'trending_very_strong';
    }

    this.stats.regimeType = regime;
    this.stats.adxValue = adx;
    this.stats.volatility = volatility;

    return { regime, adx, volatility };
  }

  filterSignal(signal, regime) {
    if (!this.config.enabled) return true;

    const signalType = signal.type || '';

    const regimeRules = {
      'ranging': {
        allowed: ['stochastic_oversold', 'stochastic_overbought', 'williams_oversold', 'williams_overbought', 'cci_extreme_low', 'cci_extreme_high'],
        rejected: ['adx_uptrend_breakout', 'adx_downtrend_breakout', 'trend_reversal_bullish', 'trend_reversal_bearish']
      },
      'ranging_weak': {
        allowed: ['stochastic_oversold', 'stochastic_overbought', 'williams_oversold', 'williams_overbought', 'cci_extreme_low', 'cci_extreme_high', 'momentum_exhaustion_up', 'momentum_exhaustion_down'],
        rejected: ['adx_uptrend_breakout', 'adx_downtrend_breakout']
      },
      'trending_weak': {
        allowed: [],
        rejected: ['adx_uptrend_breakout', 'adx_downtrend_breakout']
      },
      'trending_strong': {
        allowed: ['adx_uptrend_breakout', 'adx_downtrend_breakout', 'trend_reversal_bullish', 'trend_reversal_bearish', 'momentum_exhaustion_up', 'momentum_exhaustion_down'],
        rejected: ['stochastic_oversold', 'stochastic_overbought']
      },
      'trending_very_strong': {
        allowed: ['adx_uptrend_breakout', 'adx_downtrend_breakout'],
        rejected: ['stochastic_oversold', 'stochastic_overbought', 'williams_oversold', 'williams_overbought']
      }
    };

    const rules = regimeRules[regime] || { allowed: [], rejected: [] };

    if (rules.allowed.length > 0 && !rules.allowed.some(s => signalType.includes(s))) {
      this.stats.signalsFiltered++;
      if (this.debug) {
        console.log(`[🔍 Regime] Filtered ${signalType}: not optimal for ${regime} regime`);
      }
      return false;
    }

    if (rules.rejected.some(s => signalType.includes(s))) {
      this.stats.signalsFiltered++;
      if (this.debug) {
        console.log(`[🔍 Regime] Filtered ${signalType}: BAD for ${regime} regime`);
      }
      return false;
    }

    this.stats.signalsPassed++;
    return true;
  }

  calculateADX(data, period = 14) {
    if (!data || data.length < period + 1) return 0;

    const closes = data.map(d => d.close);
    const highs = data.map(d => d.high);
    const lows = data.map(d => d.low);

    const trueRanges = [];
    const plusDM = [];
    const minusDM = [];

    for (let i = 1; i < data.length; i++) {
      const tr = Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      );
      trueRanges.push(tr);

      const upMove = highs[i] - highs[i - 1];
      const downMove = lows[i - 1] - lows[i];

      plusDM.push(upMove > downMove && upMove > 0 ? upMove : 0);
      minusDM.push(downMove > upMove && downMove > 0 ? downMove : 0);
    }

    const atrSum = trueRanges.slice(-period).reduce((a, b) => a + b, 0);
    const atr = atrSum / period;

    const plusDMSum = plusDM.slice(-period).reduce((a, b) => a + b, 0);
    const minusDMSum = minusDM.slice(-period).reduce((a, b) => a + b, 0);

    const diPlus = (plusDMSum / atr) * 100;
    const diMinus = (minusDMSum / atr) * 100;

    const adxValue = Math.abs(diPlus - diMinus) / (diPlus + diMinus + 0.0001) * 100;

    return Math.max(0, Math.min(100, adxValue));
  }

  calculateVolatility(data) {
    if (!data || data.length < this.config.volatilityWindow) return 0;

    const closes = data.map(d => d.close);
    const recentCloses = closes.slice(-this.config.volatilityWindow);

    const returns = [];
    for (let i = 1; i < recentCloses.length; i++) {
      returns.push(Math.log(recentCloses[i] / recentCloses[i - 1]));
    }

    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length;
    
    return Math.sqrt(variance) * 100;
  }

  getStats() {
    return { ...this.stats };
  }

  setEnabled(enabled) {
    this.config.enabled = enabled;
  }

  isEnabled() {
    return this.config.enabled;
  }
}
