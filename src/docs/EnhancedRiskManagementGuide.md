# Enhanced Risk Management System Guide

This guide explains how to use the Enhanced Risk Management System to protect your capital while trading cryptocurrencies.

## Overview

The Enhanced Risk Management System provides advanced risk control features:

1. **Dynamic Stop-Loss Adjustment**: Automatically adjusts stop-losses based on market volatility
2. **Maximum Drawdown Protection**: Reduces position sizes or pauses trading when drawdown thresholds are reached
3. **Correlation-Based Risk Assessment**: Considers correlations between assets to prevent overexposure
4. **Adaptive Position Sizing**: Adjusts position sizes based on market conditions and risk factors
5. **Recovery Mode**: Automatically reduces risk when account drawdown exceeds thresholds

## Key Components

### EnhancedRiskManagement

The core risk management service that provides:

- Position sizing calculations
- Stop loss adjustments
- Drawdown monitoring
- Risk validation for trades

```javascript
import { enhancedRiskManagement } from '../services/EnhancedRiskManagement';

// Calculate position size
const positionSize = enhancedRiskManagement.calculatePositionSize({
  symbol: 'BTC/USDT',
  entryPrice: 50000,
  accountBalance: 10000,
  marketData: { /* market data */ }
});

// Validate trade risk
const validation = enhancedRiskManagement.validateTradeRisk({
  symbol: 'BTC/USDT',
  side: 'BUY',
  quantity: 0.1,
  entryPrice: 50000,
  stopLossPrice: 47500,
  accountBalance: 10000
});

// Adjust stop loss
const stopLossAdjustment = enhancedRiskManagement.adjustStopLoss({
  symbol: 'BTC/USDT',
  entryPrice: 50000,
  currentPrice: 52000,
  currentStopLoss: 47500,
  marketData: { /* market data */ }
});
```

### EnhancedTradingBot

A trading bot that uses the enhanced risk management system:

- Multi-timeframe analysis
- Position management
- Trade execution with risk controls
- Recovery mode integration

```javascript
import { enhancedTradingBot } from '../ai/EnhancedTradingBot';

// Analyze market
const signal = await enhancedTradingBot.analyzeMarket(
  'BTC/USDT',
  marketData,
  technicalData
);

// Execute trade
const result = await enhancedTradingBot.executeTrade(
  'BTC/USDT',
  signal,
  { marketData }
);

// Close position
const closeResult = await enhancedTradingBot.closePosition(
  'BTC/USDT',
  'Manual close',
  currentPrice
);
```

## Risk Management Settings

The risk management system has configurable settings:

```javascript
// Update risk management settings
enhancedRiskManagement.updateSettings({
  // Maximum drawdown settings
  maxAccountDrawdown: 0.15, // 15% maximum account drawdown
  maxPositionDrawdown: 0.25, // 25% maximum position drawdown
  
  // Position sizing settings
  defaultRiskPerTrade: 0.02, // 2% of account per trade by default
  maxRiskPerTrade: 0.05, // Maximum 5% risk per trade
  maxPositionSize: 0.20, // Maximum 20% of account in a single position
  
  // Stop loss settings
  baseStopLossPercent: 0.05, // 5% base stop loss
  volatilityMultiplier: 1.5, // Multiplier for volatility-based stops
  minStopLossPercent: 0.02, // Minimum 2% stop loss
  maxStopLossPercent: 0.15, // Maximum 15% stop loss
  
  // Recovery mode settings
  recoveryModeThreshold: 0.10, // Enter recovery mode after 10% drawdown
  recoveryModeRiskReduction: 0.5, // Reduce risk by 50% in recovery mode
});
```

## Recovery Mode

Recovery mode is automatically activated when account drawdown exceeds the `recoveryModeThreshold` setting. When active:

1. Position sizes are reduced by the `recoveryModeRiskReduction` factor
2. Risk per trade is reduced
3. The system becomes more conservative in its trading decisions

Recovery mode is deactivated when drawdown falls below half the threshold.

## Dynamic Stop-Loss Adjustment

The system can automatically adjust stop-losses based on:

1. Price movement (trailing stops)
2. Market volatility
3. Technical indicators

Example of trailing stop adjustment:

```javascript
const stopLossAdjustment = enhancedRiskManagement.adjustStopLoss({
  symbol: 'BTC/USDT',
  entryPrice: 50000,
  currentPrice: 52000,
  currentStopLoss: 47500,
  marketData: { /* market data */ },
  trailingPercent: 0.5 // Trail 50% of the move
});

if (stopLossAdjustment.isAdjusted) {
  console.log(`New stop loss: ${stopLossAdjustment.newStopLoss}`);
}
```

## Position Sizing

The system calculates position sizes based on:

1. Account balance
2. Risk per trade setting
3. Stop loss distance
4. Market volatility
5. Correlation with existing positions
6. Recovery mode status

Example position sizing calculation:

```javascript
const positionSize = enhancedRiskManagement.calculatePositionSize({
  symbol: 'BTC/USDT',
  entryPrice: 50000,
  stopLossPrice: 47500, // Optional - will calculate dynamic stop if not provided
  accountBalance: 10000,
  marketData: { /* market data */ },
  riskPercent: 0.02 // Optional - uses default if not provided
});

console.log(`Position size: ${positionSize.positionSize}`);
console.log(`Position value: ${positionSize.positionValue}`);
console.log(`Stop loss: ${positionSize.stopLossPrice} (${positionSize.stopLossPercent * 100}%)`);
```

## Integration with Trading Bot

The Enhanced Trading Bot integrates with the risk management system to:

1. Calculate appropriate position sizes
2. Validate trades before execution
3. Adjust stop losses as price moves
4. Take profits at predetermined levels
5. Adapt to changing market conditions

## UI Components

Two React components are provided:

1. `EnhancedTradingBotPanel`: Main trading interface with risk management
2. `EnhancedRiskManagementDemo`: Demo component to test risk management features

## Best Practices

1. **Start Conservative**: Begin with lower risk settings (1-2% risk per trade)
2. **Monitor Drawdown**: Keep an eye on your account drawdown
3. **Use Trailing Stops**: Enable trailing stops to protect profits
4. **Respect Recovery Mode**: Don't override recovery mode - it's there to protect you
5. **Diversify**: Use correlation-based risk assessment to maintain a diversified portfolio
6. **Backtest**: Test your risk settings with historical data before trading real funds

## Troubleshooting

If you encounter issues:

1. Check the risk validation results for specific errors
2. Verify that position sizes are appropriate for your account size
3. Ensure stop losses are set at reasonable distances
4. Monitor recovery mode status to understand risk reductions

For more information, see the API documentation in the code comments.