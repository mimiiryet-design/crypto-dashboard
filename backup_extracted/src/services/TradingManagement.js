// Position Sizing Calculator
export class PositionSizingCalculator {
  constructor() {
    this.methods = {
      FIXED_AMOUNT: 'fixed_amount',
      PERCENTAGE_RISK: 'percentage_risk',
      KELLY_CRITERION: 'kelly_criterion',
      VOLATILITY_ADJUSTED: 'volatility_adjusted',
      MARTINGALE: 'martingale',
      ANTI_MARTINGALE: 'anti_martingale'
    };
  }

  // Calculate position size based on different methods
  calculatePositionSize(method, params) {
    switch (method) {
      case this.methods.FIXED_AMOUNT:
        return this.fixedAmountSizing(params);
      case this.methods.PERCENTAGE_RISK:
        return this.percentageRiskSizing(params);
      case this.methods.KELLY_CRITERION:
        return this.kellyCriterionSizing(params);
      case this.methods.VOLATILITY_ADJUSTED:
        return this.volatilityAdjustedSizing(params);
      case this.methods.MARTINGALE:
        return this.martingaleSizing(params);
      case this.methods.ANTI_MARTINGALE:
        return this.antiMartingaleSizing(params);
      default:
        return this.percentageRiskSizing(params);
    }
  }

  // Fixed amount per trade
  fixedAmountSizing({ fixedAmount }) {
    return {
      positionSize: fixedAmount,
      reasoning: `Fixed amount of $${fixedAmount.toLocaleString()}`,
      riskLevel: 'Medium'
    };
  }

  // Risk percentage of total portfolio
  percentageRiskSizing({ portfolioValue, riskPercentage, entryPrice, stopLossPrice }) {
    const riskAmount = portfolioValue * (riskPercentage / 100);
    const riskPerShare = Math.abs(entryPrice - stopLossPrice);
    const positionSize = riskPerShare > 0 ? riskAmount / riskPerShare : 0;
    
    return {
      positionSize: Math.min(positionSize, portfolioValue * 0.2), // Max 20% of portfolio
      riskAmount,
      reasoning: `Risking ${riskPercentage}% of portfolio ($${riskAmount.toLocaleString()})`,
      riskLevel: riskPercentage <= 1 ? 'Low' : riskPercentage <= 2 ? 'Medium' : 'High'
    };
  }

  // Kelly Criterion for optimal position sizing
  kellyCriterionSizing({ winRate, avgWin, avgLoss, portfolioValue }) {
    const kellyPercentage = (winRate * avgWin - (1 - winRate) * avgLoss) / avgWin;
    const adjustedKelly = Math.max(0, Math.min(kellyPercentage * 0.25, 0.1)); // Conservative Kelly
    const positionSize = portfolioValue * adjustedKelly;
    
    return {
      positionSize,
      kellyPercentage: kellyPercentage * 100,
      reasoning: `Kelly Criterion suggests ${(adjustedKelly * 100).toFixed(1)}% allocation`,
      riskLevel: adjustedKelly <= 0.05 ? 'Low' : adjustedKelly <= 0.1 ? 'Medium' : 'High'
    };
  }

  // Volatility-adjusted position sizing
  volatilityAdjustedSizing({ portfolioValue, baseRisk, volatility, avgVolatility }) {
    const volatilityMultiplier = avgVolatility / Math.max(volatility, 0.01);
    const adjustedRisk = baseRisk * Math.min(volatilityMultiplier, 2); // Cap at 2x
    const positionSize = portfolioValue * (adjustedRisk / 100);
    
    return {
      positionSize,
      volatilityMultiplier,
      reasoning: `Volatility-adjusted: ${adjustedRisk.toFixed(1)}% risk (vol: ${(volatility * 100).toFixed(1)}%)`,
      riskLevel: adjustedRisk <= 1 ? 'Low' : adjustedRisk <= 3 ? 'Medium' : 'High'
    };
  }

  // Martingale system (increase after losses)
  martingaleSizing({ baseAmount, consecutiveLosses, maxMultiplier = 4 }) {
    const multiplier = Math.min(Math.pow(2, consecutiveLosses), maxMultiplier);
    const positionSize = baseAmount * multiplier;
    
    return {
      positionSize,
      multiplier,
      reasoning: `Martingale: ${multiplier}x base amount after ${consecutiveLosses} losses`,
      riskLevel: multiplier <= 2 ? 'Medium' : 'High'
    };
  }

  // Anti-Martingale system (increase after wins)
  antiMartingaleSizing({ baseAmount, consecutiveWins, maxMultiplier = 3 }) {
    const multiplier = Math.min(1 + (consecutiveWins * 0.5), maxMultiplier);
    const positionSize = baseAmount * multiplier;
    
    return {
      positionSize,
      multiplier,
      reasoning: `Anti-Martingale: ${multiplier.toFixed(1)}x base amount after ${consecutiveWins} wins`,
      riskLevel: multiplier <= 1.5 ? 'Low' : multiplier <= 2.5 ? 'Medium' : 'High'
    };
  }
}

// Stop Loss Manager
export class StopLossManager {
  constructor() {
    this.types = {
      FIXED_PERCENTAGE: 'fixed_percentage',
      ATR_BASED: 'atr_based',
      SUPPORT_RESISTANCE: 'support_resistance',
      TRAILING: 'trailing',
      TIME_BASED: 'time_based',
      VOLATILITY_ADJUSTED: 'volatility_adjusted'
    };
    this.activeStops = new Map();
  }

  // Calculate stop loss based on different methods
  calculateStopLoss(type, params) {
    switch (type) {
      case this.types.FIXED_PERCENTAGE:
        return this.fixedPercentageStop(params);
      case this.types.ATR_BASED:
        return this.atrBasedStop(params);
      case this.types.SUPPORT_RESISTANCE:
        return this.supportResistanceStop(params);
      case this.types.TRAILING:
        return this.trailingStop(params);
      case this.types.TIME_BASED:
        return this.timeBasedStop(params);
      case this.types.VOLATILITY_ADJUSTED:
        return this.volatilityAdjustedStop(params);
      default:
        return this.fixedPercentageStop(params);
    }
  }

  // Fixed percentage stop loss
  fixedPercentageStop({ entryPrice, isLong, stopPercentage }) {
    const stopPrice = isLong 
      ? entryPrice * (1 - stopPercentage / 100)
      : entryPrice * (1 + stopPercentage / 100);
    
    return {
      stopPrice,
      type: 'Fixed Percentage',
      reasoning: `${stopPercentage}% stop loss`,
      riskAmount: Math.abs(entryPrice - stopPrice)
    };
  }

  // ATR-based stop loss
  atrBasedStop({ entryPrice, isLong, atr, atrMultiplier = 2 }) {
    const stopDistance = atr * atrMultiplier;
    const stopPrice = isLong 
      ? entryPrice - stopDistance
      : entryPrice + stopDistance;
    
    return {
      stopPrice,
      type: 'ATR-Based',
      reasoning: `${atrMultiplier}x ATR stop (ATR: ${atr.toFixed(4)})`,
      riskAmount: stopDistance
    };
  }

  // Support/Resistance based stop loss
  supportResistanceStop({ entryPrice, isLong, supportLevel, resistanceLevel, buffer = 0.001 }) {
    const stopPrice = isLong 
      ? supportLevel * (1 - buffer)
      : resistanceLevel * (1 + buffer);
    
    return {
      stopPrice,
      type: 'Support/Resistance',
      reasoning: `Based on ${isLong ? 'support' : 'resistance'} level with ${(buffer * 100).toFixed(1)}% buffer`,
      riskAmount: Math.abs(entryPrice - stopPrice)
    };
  }

  // Trailing stop loss
  trailingStop({ currentPrice, entryPrice, isLong, trailPercentage, highestPrice, lowestPrice }) {
    let stopPrice;
    
    if (isLong) {
      const trailPrice = Math.max(highestPrice || currentPrice, currentPrice);
      stopPrice = trailPrice * (1 - trailPercentage / 100);
    } else {
      const trailPrice = Math.min(lowestPrice || currentPrice, currentPrice);
      stopPrice = trailPrice * (1 + trailPercentage / 100);
    }
    
    return {
      stopPrice,
      type: 'Trailing',
      reasoning: `${trailPercentage}% trailing stop`,
      riskAmount: Math.abs(currentPrice - stopPrice)
    };
  }

  // Time-based stop loss
  timeBasedStop({ entryTime, maxHoldTime, currentPrice, entryPrice }) {
    const timeElapsed = Date.now() - entryTime;
    const shouldExit = timeElapsed > maxHoldTime;
    
    return {
      stopPrice: currentPrice,
      type: 'Time-Based',
      reasoning: `Maximum hold time of ${maxHoldTime / (1000 * 60 * 60)} hours reached`,
      shouldExit,
      timeElapsed: timeElapsed / (1000 * 60 * 60) // hours
    };
  }

  // Volatility-adjusted stop loss
  volatilityAdjustedStop({ entryPrice, isLong, volatility, baseStopPercentage }) {
    const adjustedPercentage = baseStopPercentage * (1 + volatility);
    const stopPrice = isLong 
      ? entryPrice * (1 - adjustedPercentage / 100)
      : entryPrice * (1 + adjustedPercentage / 100);
    
    return {
      stopPrice,
      type: 'Volatility-Adjusted',
      reasoning: `${adjustedPercentage.toFixed(1)}% stop (volatility: ${(volatility * 100).toFixed(1)}%)`,
      riskAmount: Math.abs(entryPrice - stopPrice)
    };
  }
}

// Take Profit Manager
export class TakeProfitManager {
  constructor() {
    this.types = {
      FIXED_PERCENTAGE: 'fixed_percentage',
      RISK_REWARD_RATIO: 'risk_reward_ratio',
      FIBONACCI_LEVELS: 'fibonacci_levels',
      RESISTANCE_LEVELS: 'resistance_levels',
      TRAILING_PROFIT: 'trailing_profit',
      PARTIAL_PROFITS: 'partial_profits'
    };
  }

  // Calculate take profit based on different methods
  calculateTakeProfit(type, params) {
    switch (type) {
      case this.types.FIXED_PERCENTAGE:
        return this.fixedPercentageProfit(params);
      case this.types.RISK_REWARD_RATIO:
        return this.riskRewardRatioProfit(params);
      case this.types.FIBONACCI_LEVELS:
        return this.fibonacciLevelsProfit(params);
      case this.types.RESISTANCE_LEVELS:
        return this.resistanceLevelsProfit(params);
      case this.types.TRAILING_PROFIT:
        return this.trailingProfit(params);
      case this.types.PARTIAL_PROFITS:
        return this.partialProfitsProfit(params);
      default:
        return this.fixedPercentageProfit(params);
    }
  }

  // Fixed percentage take profit
  fixedPercentageProfit({ entryPrice, isLong, profitPercentage }) {
    const profitPrice = isLong 
      ? entryPrice * (1 + profitPercentage / 100)
      : entryPrice * (1 - profitPercentage / 100);
    
    return {
      profitPrice,
      type: 'Fixed Percentage',
      reasoning: `${profitPercentage}% profit target`,
      profitAmount: Math.abs(profitPrice - entryPrice)
    };
  }

  // Risk-reward ratio based take profit
  riskRewardRatioProfit({ entryPrice, stopLossPrice, isLong, riskRewardRatio }) {
    const riskAmount = Math.abs(entryPrice - stopLossPrice);
    const profitAmount = riskAmount * riskRewardRatio;
    const profitPrice = isLong 
      ? entryPrice + profitAmount
      : entryPrice - profitAmount;
    
    return {
      profitPrice,
      type: 'Risk-Reward Ratio',
      reasoning: `${riskRewardRatio}:1 risk-reward ratio`,
      profitAmount,
      riskAmount
    };
  }

  // Fibonacci levels take profit
  fibonacciLevelsProfit({ entryPrice, swingHigh, swingLow, isLong }) {
    const range = swingHigh - swingLow;
    const fibLevels = [0.236, 0.382, 0.618, 0.786, 1.0];
    
    const targets = fibLevels.map(level => {
      const price = isLong 
        ? entryPrice + (range * level)
        : entryPrice - (range * level);
      return {
        level: `${(level * 100).toFixed(1)}%`,
        price,
        profitAmount: Math.abs(price - entryPrice)
      };
    });
    
    return {
      targets,
      type: 'Fibonacci Levels',
      reasoning: 'Multiple Fibonacci retracement levels',
      primaryTarget: targets[2] // 61.8% level
    };
  }

  // Resistance levels take profit
  resistanceLevelsProfit({ entryPrice, resistanceLevels, isLong }) {
    const relevantLevels = isLong 
      ? resistanceLevels.filter(level => level > entryPrice)
      : resistanceLevels.filter(level => level < entryPrice);
    
    const targets = relevantLevels.slice(0, 3).map((level, index) => ({
      level: `R${index + 1}`,
      price: level,
      profitAmount: Math.abs(level - entryPrice)
    }));
    
    return {
      targets,
      type: 'Resistance Levels',
      reasoning: 'Key resistance/support levels',
      primaryTarget: targets[0]
    };
  }

  // Trailing profit take profit
  trailingProfit({ currentPrice, entryPrice, isLong, trailPercentage, bestPrice }) {
    const currentProfit = isLong 
      ? currentPrice - entryPrice
      : entryPrice - currentPrice;
    
    const bestProfit = bestPrice ? (isLong 
      ? bestPrice - entryPrice
      : entryPrice - bestPrice) : currentProfit;
    
    const trailAmount = bestProfit * (trailPercentage / 100);
    const profitPrice = isLong 
      ? bestPrice - trailAmount
      : bestPrice + trailAmount;
    
    return {
      profitPrice,
      type: 'Trailing Profit',
      reasoning: `${trailPercentage}% trailing from best price`,
      currentProfit,
      bestProfit,
      shouldExit: currentProfit < (bestProfit - trailAmount)
    };
  }

  // Partial profits take profit
  partialProfitsProfit({ entryPrice, isLong, profitLevels }) {
    const targets = profitLevels.map(level => {
      const price = isLong 
        ? entryPrice * (1 + level.percentage / 100)
        : entryPrice * (1 - level.percentage / 100);
      
      return {
        percentage: level.percentage,
        price,
        quantity: level.quantity,
        profitAmount: Math.abs(price - entryPrice)
      };
    });
    
    return {
      targets,
      type: 'Partial Profits',
      reasoning: 'Multiple profit-taking levels',
      totalQuantity: profitLevels.reduce((sum, level) => sum + level.quantity, 0)
    };
  }
}