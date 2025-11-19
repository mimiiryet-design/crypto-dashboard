# Backtesting & Strategy Optimization Guide

## Overview

Your crypto dashboard now includes advanced backtesting and strategy optimization capabilities. These features allow you to:

- Test trading strategies on historical data
- Optimize strategy parameters for better performance
- Compare multiple strategies side-by-side
- Analyze risk and performance metrics

## Features

### 1. Backtesting Engine

The backtesting engine simulates trading strategies on historical data to evaluate their performance.

#### Key Features:
- **Historical Data Simulation**: Tests strategies on 365 days of hourly price data
- **Realistic Trading Costs**: Includes commission (0.1%) and slippage (0.05%)
- **Comprehensive Metrics**: Calculates 15+ performance metrics
- **Trade Analysis**: Tracks individual trades and portfolio evolution

#### Supported Strategies:
1. **SMA Crossover**: Moving average crossover strategy
2. **RSI Mean Reversion**: RSI-based oversold/overbought strategy  
3. **MACD Crossover**: MACD signal line crossover strategy

### 2. Strategy Optimization

Multiple optimization methods to find the best strategy parameters:

#### Grid Search Optimization:
- Tests all parameter combinations within specified ranges
- Systematic approach ensuring no combinations are missed
- Best for smaller parameter spaces

#### Genetic Algorithm Optimization:
- Uses evolutionary algorithms to find optimal parameters
- More efficient for large parameter spaces
- Includes mutation, crossover, and selection mechanisms

#### Walk-Forward Optimization:
- Tests strategy robustness over time
- Optimizes on one period, tests on the next
- Prevents overfitting to specific market conditions

#### Monte Carlo Simulation:
- Tests strategy robustness with random market noise
- Provides statistical confidence intervals
- Helps understand strategy stability

### 3. Strategy Comparison

Compare multiple strategies across key metrics:

#### Comparison Features:
- Side-by-side performance comparison
- Ranking system across multiple metrics
- Best strategy identification
- Performance summary statistics

## How to Use

### Running a Backtest

1. **Select Strategy**: Choose from SMA Crossover, RSI Mean Reversion, or MACD Crossover
2. **Set Parameters**: Adjust strategy parameters (periods, thresholds, position sizes)
3. **Set Capital**: Define initial capital amount
4. **Run Backtest**: Click "Run Backtest" to execute

### Optimizing a Strategy

1. **Go to Optimize Tab**: Switch to the optimization tab
2. **Choose Target**: Select optimization target (Sharpe Ratio, Total Return, etc.)
3. **Select Method**: Choose Grid Search or Genetic Algorithm
4. **Run Optimization**: Click "Run Optimization"
5. **Review Results**: Check optimized parameters and apply them

### Comparing Strategies

1. **Open Strategy Comparison Panel**: Available in the main dashboard
2. **Run Comparison**: Click "Run Comparison" to test all strategies
3. **Analyze Results**: Review performance table and rankings
4. **Sort by Metric**: Sort results by different performance metrics

## Performance Metrics Explained

### Return Metrics
- **Total Return**: Overall percentage gain/loss
- **Annualized Return**: Return adjusted for time period

### Risk Metrics
- **Sharpe Ratio**: Risk-adjusted return (higher is better)
- **Maximum Drawdown**: Largest peak-to-trough decline
- **Volatility**: Standard deviation of returns

### Trading Metrics
- **Win Rate**: Percentage of profitable trades
- **Profit Factor**: Ratio of gross profits to gross losses
- **Average Win/Loss**: Average profit/loss per trade

### Advanced Metrics
- **Calmar Ratio**: Annual return divided by max drawdown
- **Sortino Ratio**: Downside deviation adjusted return
- **Recovery Factor**: Net profit divided by max drawdown

## Strategy Parameters

### SMA Crossover Strategy
- **Short Period**: Fast moving average period (5-30)
- **Long Period**: Slow moving average period (30-100)
- **Position Size**: Fraction of capital to use (0.1-1.0)

### RSI Mean Reversion Strategy
- **RSI Period**: RSI calculation period (10-20)
- **Oversold Level**: Buy signal threshold (20-35)
- **Overbought Level**: Sell signal threshold (65-80)
- **Position Size**: Fraction of capital to use (0.1-1.0)

### MACD Crossover Strategy
- **Fast Period**: Fast EMA period (8-16)
- **Slow Period**: Slow EMA period (20-30)
- **Signal Period**: Signal line EMA period (5-15)
- **Position Size**: Fraction of capital to use (0.1-1.0)

## Best Practices

### Parameter Optimization
1. **Start with Wide Ranges**: Begin with broad parameter ranges
2. **Use Multiple Targets**: Optimize for different metrics
3. **Validate Results**: Test optimized parameters on out-of-sample data
4. **Avoid Overfitting**: Don't over-optimize to historical data

### Strategy Development
1. **Keep It Simple**: Start with simple strategies
2. **Test Robustness**: Use Monte Carlo and walk-forward analysis
3. **Consider Costs**: Include realistic trading costs
4. **Diversify**: Use multiple uncorrelated strategies

### Risk Management
1. **Set Stop Losses**: Implement maximum drawdown limits
2. **Position Sizing**: Use appropriate position sizes
3. **Diversification**: Don't put all capital in one strategy
4. **Regular Review**: Periodically review and update strategies

## Interpretation Guidelines

### Good Performance Indicators
- **Sharpe Ratio > 1.0**: Good risk-adjusted returns
- **Win Rate > 50%**: More winning than losing trades
- **Profit Factor > 1.5**: Profits significantly exceed losses
- **Max Drawdown < 20%**: Reasonable risk levels

### Warning Signs
- **Very High Returns**: May indicate overfitting
- **Low Number of Trades**: Insufficient statistical significance
- **High Drawdowns**: Excessive risk
- **Inconsistent Performance**: Strategy may not be robust

## Technical Implementation

### Data Requirements
- Minimum 252 trading periods for reliable results
- OHLCV data with technical indicators
- Clean, adjusted price data

### Performance Considerations
- Grid search: O(n^parameters) complexity
- Genetic algorithm: More efficient for large spaces
- Memory usage scales with data size and strategies

### Limitations
- Historical performance doesn't guarantee future results
- Simulated data may not reflect real market conditions
- Transaction costs and slippage are estimates

## Troubleshooting

### Common Issues
1. **"No historical data"**: Wait for data to load
2. **"Optimization failed"**: Check parameter ranges
3. **"Poor performance"**: Try different parameters or strategies
4. **"High drawdown"**: Reduce position sizes or add stop losses

### Performance Tips
1. **Reduce Data Size**: Use shorter time periods for faster testing
2. **Limit Parameters**: Fewer parameters = faster optimization
3. **Use Genetic Algorithm**: More efficient for complex optimizations
4. **Batch Processing**: Run multiple optimizations overnight

## Future Enhancements

Planned improvements include:
- More trading strategies (Bollinger Bands, Stochastic, etc.)
- Portfolio optimization across multiple assets
- Real-time strategy execution
- Advanced risk management features
- Machine learning-based strategy generation

## Support

For questions or issues:
1. Check the console for error messages
2. Verify historical data is loaded
3. Ensure parameters are within valid ranges
4. Try simpler strategies first

Remember: Past performance is not indicative of future results. Always test strategies thoroughly before using real money.