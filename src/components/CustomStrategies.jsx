/* -------------------------------
   Custom Trading Strategies
   
   This file contains additional trading strategies that can be
   easily added to the backtesting engine.
---------------------------------*/

// Bollinger Bands Mean Reversion Strategy
class BollingerBandsStrategy {
  constructor() {
    this.name = 'Bollinger Bands';
    this.period = 20;
    this.stdDev = 2;
    this.positionSize = 0.5;
  }

  initialize(params) {
    this.period = params.period || 20;
    this.stdDev = params.stdDev || 2;
    this.positionSize = params.positionSize || 0.5;
  }

  getSignal(currentBar, historicalData, portfolio) {
    if (historicalData.length < this.period) {
      return { action: 'HOLD', size: 0 };
    }

    const { upperBand, lowerBand, middleBand } = this.calculateBollingerBands(historicalData);
    const currentPrice = currentBar.close;

    // Buy when price touches lower band (oversold)
    if (currentPrice <= lowerBand && portfolio.position <= 0) {
      return {
        action: 'BUY',
        size: this.positionSize,
        reason: `Price ${currentPrice.toFixed(2)} touched lower Bollinger Band ${lowerBand.toFixed(2)}`
      };
    }

    // Sell when price touches upper band (overbought)
    if (currentPrice >= upperBand && portfolio.position > 0) {
      return {
        action: 'SELL',
        size: this.positionSize,
        reason: `Price ${currentPrice.toFixed(2)} touched upper Bollinger Band ${upperBand.toFixed(2)}`
      };
    }

    // Exit when price returns to middle band
    if (portfolio.position > 0 && currentPrice >= middleBand) {
      return {
        action: 'SELL',
        size: 0.5,
        reason: `Price returned to middle band ${middleBand.toFixed(2)}`
      };
    }

    return { action: 'HOLD', size: 0 };
  }

  calculateBollingerBands(data) {
    const prices = data.slice(-this.period).map(bar => bar.close);
    const sma = prices.reduce((sum, price) => sum + price, 0) / prices.length;
    
    const variance = prices.reduce((sum, price) => sum + Math.pow(price - sma, 2), 0) / prices.length;
    const stdDev = Math.sqrt(variance);
    
    return {
      upperBand: sma + (this.stdDev * stdDev),
      lowerBand: sma - (this.stdDev * stdDev),
      middleBand: sma
    };
  }
}

// Stochastic Oscillator Strategy
class StochasticStrategy {
  constructor() {
    this.name = 'Stochastic Oscillator';
    this.kPeriod = 14;
    this.dPeriod = 3;
    this.oversoldLevel = 20;
    this.overboughtLevel = 80;
    this.positionSize = 0.6;
  }

  initialize(params) {
    this.kPeriod = params.kPeriod || 14;
    this.dPeriod = params.dPeriod || 3;
    this.oversoldLevel = params.oversoldLevel || 20;
    this.overboughtLevel = params.overboughtLevel || 80;
    this.positionSize = params.positionSize || 0.6;
  }

  getSignal(currentBar, historicalData, portfolio) {
    if (historicalData.length < this.kPeriod + this.dPeriod) {
      return { action: 'HOLD', size: 0 };
    }

    const stochastic = this.calculateStochastic(historicalData);
    const prevStochastic = this.calculateStochastic(historicalData.slice(0, -1));

    // Buy signal: %K crosses above %D in oversold territory
    if (stochastic.k > stochastic.d && 
        prevStochastic.k <= prevStochastic.d && 
        stochastic.k < this.oversoldLevel) {
      return {
        action: 'BUY',
        size: this.positionSize,
        reason: `Stochastic bullish crossover in oversold territory: %K=${stochastic.k.toFixed(2)}, %D=${stochastic.d.toFixed(2)}`
      };
    }

    // Sell signal: %K crosses below %D in overbought territory
    if (stochastic.k < stochastic.d && 
        prevStochastic.k >= prevStochastic.d && 
        stochastic.k > this.overboughtLevel) {
      return {
        action: 'SELL',
        size: this.positionSize,
        reason: `Stochastic bearish crossover in overbought territory: %K=${stochastic.k.toFixed(2)}, %D=${stochastic.d.toFixed(2)}`
      };
    }

    return { action: 'HOLD', size: 0 };
  }

  calculateStochastic(data) {
    const recentData = data.slice(-this.kPeriod);
    const currentClose = data[data.length - 1].close;
    
    const highestHigh = Math.max(...recentData.map(bar => bar.high));
    const lowestLow = Math.min(...recentData.map(bar => bar.low));
    
    const k = ((currentClose - lowestLow) / (highestHigh - lowestLow)) * 100;
    
    // Calculate %D as SMA of %K
    const kValues = [];
    for (let i = this.dPeriod - 1; i >= 0; i--) {
      if (data.length - 1 - i >= this.kPeriod - 1) {
        const sliceData = data.slice(-(this.kPeriod + i), data.length - i);
        const sliceClose = sliceData[sliceData.length - 1].close;
        const sliceHigh = Math.max(...sliceData.map(bar => bar.high));
        const sliceLow = Math.min(...sliceData.map(bar => bar.low));
        kValues.push(((sliceClose - sliceLow) / (sliceHigh - sliceLow)) * 100);
      }
    }
    
    const d = kValues.length > 0 ? kValues.reduce((sum, val) => sum + val, 0) / kValues.length : k;
    
    return { k, d };
  }
}

// Williams %R Strategy
class WilliamsRStrategy {
  constructor() {
    this.name = 'Williams %R';
    this.period = 14;
    this.oversoldLevel = -80;
    this.overboughtLevel = -20;
    this.positionSize = 0.4;
  }

  initialize(params) {
    this.period = params.period || 14;
    this.oversoldLevel = params.oversoldLevel || -80;
    this.overboughtLevel = params.overboughtLevel || -20;
    this.positionSize = params.positionSize || 0.4;
  }

  getSignal(currentBar, historicalData, portfolio) {
    if (historicalData.length < this.period) {
      return { action: 'HOLD', size: 0 };
    }

    const williamsR = this.calculateWilliamsR(historicalData);
    const prevWilliamsR = this.calculateWilliamsR(historicalData.slice(0, -1));

    // Buy when Williams %R crosses above oversold level
    if (williamsR > this.oversoldLevel && prevWilliamsR <= this.oversoldLevel) {
      return {
        action: 'BUY',
        size: this.positionSize,
        reason: `Williams %R oversold recovery: ${williamsR.toFixed(2)} crossed above ${this.oversoldLevel}`
      };
    }

    // Sell when Williams %R crosses below overbought level
    if (williamsR < this.overboughtLevel && prevWilliamsR >= this.overboughtLevel) {
      return {
        action: 'SELL',
        size: this.positionSize,
        reason: `Williams %R overbought correction: ${williamsR.toFixed(2)} crossed below ${this.overboughtLevel}`
      };
    }

    return { action: 'HOLD', size: 0 };
  }

  calculateWilliamsR(data) {
    const recentData = data.slice(-this.period);
    const currentClose = data[data.length - 1].close;
    
    const highestHigh = Math.max(...recentData.map(bar => bar.high));
    const lowestLow = Math.min(...recentData.map(bar => bar.low));
    
    return ((highestHigh - currentClose) / (highestHigh - lowestLow)) * -100;
  }
}

// Momentum Strategy
class MomentumStrategy {
  constructor() {
    this.name = 'Momentum';
    this.lookbackPeriod = 10;
    this.momentumThreshold = 2; // Percentage
    this.positionSize = 0.7;
  }

  initialize(params) {
    this.lookbackPeriod = params.lookbackPeriod || 10;
    this.momentumThreshold = params.momentumThreshold || 2;
    this.positionSize = params.positionSize || 0.7;
  }

  getSignal(currentBar, historicalData, portfolio) {
    if (historicalData.length < this.lookbackPeriod + 1) {
      return { action: 'HOLD', size: 0 };
    }

    const momentum = this.calculateMomentum(historicalData);
    const prevMomentum = this.calculateMomentum(historicalData.slice(0, -1));

    // Buy on positive momentum acceleration
    if (momentum > this.momentumThreshold && prevMomentum <= this.momentumThreshold) {
      return {
        action: 'BUY',
        size: this.positionSize,
        reason: `Positive momentum acceleration: ${momentum.toFixed(2)}% over ${this.lookbackPeriod} periods`
      };
    }

    // Sell on negative momentum acceleration
    if (momentum < -this.momentumThreshold && prevMomentum >= -this.momentumThreshold) {
      return {
        action: 'SELL',
        size: this.positionSize,
        reason: `Negative momentum acceleration: ${momentum.toFixed(2)}% over ${this.lookbackPeriod} periods`
      };
    }

    return { action: 'HOLD', size: 0 };
  }

  calculateMomentum(data) {
    const currentPrice = data[data.length - 1].close;
    const pastPrice = data[data.length - 1 - this.lookbackPeriod].close;
    
    return ((currentPrice - pastPrice) / pastPrice) * 100;
  }
}

// Mean Reversion Strategy
class MeanReversionStrategy {
  constructor() {
    this.name = 'Mean Reversion';
    this.period = 20;
    this.deviationThreshold = 2; // Standard deviations
    this.positionSize = 0.5;
  }

  initialize(params) {
    this.period = params.period || 20;
    this.deviationThreshold = params.deviationThreshold || 2;
    this.positionSize = params.positionSize || 0.5;
  }

  getSignal(currentBar, historicalData, portfolio) {
    if (historicalData.length < this.period) {
      return { action: 'HOLD', size: 0 };
    }

    const { mean, stdDev } = this.calculateMeanAndStdDev(historicalData);
    const currentPrice = currentBar.close;
    const deviation = (currentPrice - mean) / stdDev;

    // Buy when price is significantly below mean
    if (deviation < -this.deviationThreshold && portfolio.position <= 0) {
      return {
        action: 'BUY',
        size: this.positionSize,
        reason: `Price ${currentPrice.toFixed(2)} is ${Math.abs(deviation).toFixed(2)} std devs below mean ${mean.toFixed(2)}`
      };
    }

    // Sell when price is significantly above mean
    if (deviation > this.deviationThreshold && portfolio.position > 0) {
      return {
        action: 'SELL',
        size: this.positionSize,
        reason: `Price ${currentPrice.toFixed(2)} is ${deviation.toFixed(2)} std devs above mean ${mean.toFixed(2)}`
      };
    }

    // Exit when price returns close to mean
    if (Math.abs(deviation) < 0.5 && portfolio.position !== 0) {
      return {
        action: portfolio.position > 0 ? 'SELL' : 'BUY',
        size: 0.3,
        reason: `Price returned close to mean, deviation: ${deviation.toFixed(2)}`
      };
    }

    return { action: 'HOLD', size: 0 };
  }

  calculateMeanAndStdDev(data) {
    const prices = data.slice(-this.period).map(bar => bar.close);
    const mean = prices.reduce((sum, price) => sum + price, 0) / prices.length;
    
    const variance = prices.reduce((sum, price) => sum + Math.pow(price - mean, 2), 0) / prices.length;
    const stdDev = Math.sqrt(variance);
    
    return { mean, stdDev };
  }
}

// Breakout Strategy
class BreakoutStrategy {
  constructor() {
    this.name = 'Breakout';
    this.period = 20;
    this.volumeMultiplier = 1.5;
    this.positionSize = 0.8;
  }

  initialize(params) {
    this.period = params.period || 20;
    this.volumeMultiplier = params.volumeMultiplier || 1.5;
    this.positionSize = params.positionSize || 0.8;
  }

  getSignal(currentBar, historicalData, portfolio) {
    if (historicalData.length < this.period) {
      return { action: 'HOLD', size: 0 };
    }

    const recentData = historicalData.slice(-this.period);
    const highestHigh = Math.max(...recentData.map(bar => bar.high));
    const lowestLow = Math.min(...recentData.map(bar => bar.low));
    const avgVolume = recentData.reduce((sum, bar) => sum + bar.volume, 0) / recentData.length;
    
    const currentPrice = currentBar.close;
    const currentVolume = currentBar.volume;

    // Bullish breakout above resistance with volume confirmation
    if (currentPrice > highestHigh && currentVolume > avgVolume * this.volumeMultiplier) {
      return {
        action: 'BUY',
        size: this.positionSize,
        reason: `Bullish breakout: Price ${currentPrice.toFixed(2)} broke above ${highestHigh.toFixed(2)} with volume ${(currentVolume / avgVolume).toFixed(2)}x average`
      };
    }

    // Bearish breakdown below support with volume confirmation
    if (currentPrice < lowestLow && currentVolume > avgVolume * this.volumeMultiplier) {
      return {
        action: 'SELL',
        size: this.positionSize,
        reason: `Bearish breakdown: Price ${currentPrice.toFixed(2)} broke below ${lowestLow.toFixed(2)} with volume ${(currentVolume / avgVolume).toFixed(2)}x average`
      };
    }

    return { action: 'HOLD', size: 0 };
  }
}

export {
  BollingerBandsStrategy,
  StochasticStrategy,
  WilliamsRStrategy,
  MomentumStrategy,
  MeanReversionStrategy,
  BreakoutStrategy
};