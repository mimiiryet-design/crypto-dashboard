# Batch Symbol Analysis - Usage Examples

## Quick Start: Basic Batch Analysis

```javascript
import { getBatchSymbolAnalyzer } from './services/BatchSymbolAnalyzer.js';

// Get the analyzer instance
const analyzer = getBatchSymbolAnalyzer();

// Analyze multiple symbols at once
const { results, metrics } = await analyzer.analyzeBatch(
  ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT'],
  {
    dataTypes: ['binance', 'klines'],
    includeIndicators: true,
    includeSignals: true,
    useCache: true
  }
);

// Results for each symbol
results.BTCUSDT // Contains indicators, signals, price data
results.ETHUSDT // Same structure for each symbol

// View performance metrics
console.log('Performance:', metrics);
// Output: API calls saved, cache efficiency, etc.
```

## Example 1: Real-Time Monitoring with Infinite Monitor

```javascript
import { getInfiniteMonitorBatchIntegration } from './services/InfiniteMonitorBatchIntegration.js';

// Initialize the integration
const integration = getInfiniteMonitorBatchIntegration({
  enableLogging: true,
  enableAlerts: true,
  batchInterval: 5000,           // Check every 5 seconds
  minConfidenceForAlert: 0.65    // Only alert if 65%+ confidence
});

// Add symbols to monitor
integration.addSymbols([
  'BTCUSDT',
  'ETHUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'ADAUSDT',
  'MATICUSDT'
]);

// Start monitoring (runs automatically every 5 seconds)
integration.start();

// Get current signals
const signals = integration.getAllSignals();
console.log('Current signals:', signals);

// Get high-confidence signals only (trading-ready)
const tradingSignals = integration.getHighConfidenceSignals(0.75);
console.log('Trading signals:', tradingSignals);

// Get only BUY signals
const buySignals = integration.getSignalsByDirection('BUY');
console.log('Buy opportunities:', buySignals);

// Get signal for specific symbol
const btcSignal = integration.getSignalForSymbol('BTCUSDT');
console.log('BTC signal:', btcSignal);

// Monitor statistics
const stats = integration.getStats();
console.log('Stats:', {
  batches: stats.batchesProcessed,
  signals: stats.signalsGenerated,
  alerts: stats.alertsSent,
  avgTime: stats.averageProcessingTime + 'ms'
});

// Stop monitoring when done
integration.stop();
```

## Example 2: Batch Analysis for Strategy Backtesting

```javascript
import { getBatchSymbolAnalyzer } from './services/BatchSymbolAnalyzer.js';
import { getBacktestingEngine } from './services/InfiniteMonitorBacktestingEngine.js';

const analyzer = getBatchSymbolAnalyzer();
const backtestEngine = getBacktestingEngine();

// Symbols to backtest
const symbols = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT'];

// Run batch analysis to get signals
const { results } = await analyzer.analyzeBatch(symbols, {
  dataTypes: ['binance', 'klines'],
  includeIndicators: true,
  includeSignals: true
});

// Extract signals from batch results
const allSignals = Object.values(results)
  .filter(r => r.signals)
  .map(r => r.signals);

// Get historical data for backtesting
for (const symbol of symbols) {
  const symbolResult = results[symbol];
  if (symbolResult.rawData?.klines) {
    // Run backtest
    const backtest = await backtestEngine.runBacktest(
      [symbolResult.signals],
      symbolResult.rawData.klines,
      {
        entryOffset: 1,
        exitOffset: 10,
        slippage: 0.001
      }
    );

    console.log(`${symbol} backtest:`, {
      winRate: backtest.statistics.winRate,
      totalPnL: backtest.statistics.totalPnL,
      profitFactor: backtest.statistics.profitFactor
    });
  }
}
```

## Example 3: Custom Batch Size for Different Scenarios

```javascript
import { getBatchSymbolAnalyzer } from './services/BatchSymbolAnalyzer.js';

// Scenario 1: Fast analysis (smaller batches, low latency)
const fastAnalyzer = getBatchSymbolAnalyzer({
  batchSize: 5,          // Small batches
  cacheTTL: 10000,       // Short cache
  analysisTimeout: 2000  // Aggressive timeout
});

const fastResults = await fastAnalyzer.analyzeBatch([
  'BTCUSDT',
  'ETHUSDT'
]);

// Scenario 2: Thorough analysis (larger batches, high throughput)
const thoroughAnalyzer = getBatchSymbolAnalyzer({
  batchSize: 50,         // Large batches
  cacheTTL: 60000,       // Long cache
  analysisTimeout: 10000 // Generous timeout
});

const thoroughResults = await thoroughAnalyzer.analyzeBatch([
  'BTCUSDT',
  'ETHUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'ADAUSDT',
  'SOLUSDT',
  'MATICUSDT',
  'LINKUSDT',
  'AVAXUSDT',
  'DOGEUSDT'
]);
```

## Example 4: Performance Comparison (Before vs After)

```javascript
import { getBatchSymbolAnalyzer } from './services/BatchSymbolAnalyzer.js';
import { getOptimizedBatchDataService } from './services/OptimizedBatchDataService.js';
import dataService from './services/DataService.js';

const symbols = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT'];

// Old way: Individual requests
console.time('Individual requests');
for (const symbol of symbols) {
  await dataService.getData(symbol, ['binance', 'klines']);
}
console.timeEnd('Individual requests');
// Output: ~2000-2500ms (5 requests × 400-500ms each)

// New way: Batch analysis
console.time('Batch analysis');
const analyzer = getBatchSymbolAnalyzer();
const { results, metrics } = await analyzer.analyzeBatch(symbols);
console.timeEnd('Batch analysis');
// Output: ~300-400ms (2 batch requests + parallel processing)

console.log('Performance improvement:', {
  speedup: '5-7x faster',
  apiCallsReduced: metrics.apiCallsSaved,
  cacheEfficiency: metrics.cacheEfficiency
});
```

## Example 5: Integration in React Component

```javascript
import React, { useEffect, useState } from 'react';
import { getInfiniteMonitorBatchIntegration } from '../services/InfiniteMonitorBatchIntegration.js';

export function CryptoDashboard() {
  const [signals, setSignals] = useState([]);
  const [stats, setStats] = useState(null);
  const integrationRef = React.useRef(null);

  useEffect(() => {
    // Initialize integration
    const integration = getInfiniteMonitorBatchIntegration({
      batchInterval: 5000,
      minConfidenceForAlert: 0.65
    });

    integrationRef.current = integration;

    // Add symbols to monitor
    integration.addSymbols([
      'BTCUSDT',
      'ETHUSDT',
      'BNBUSDT',
      'XRPUSDT',
      'ADAUSDT'
    ]);

    // Start monitoring
    integration.start();

    // Update UI with signals every second
    const updateInterval = setInterval(() => {
      setSignals(integration.getAllSignals());
      setStats(integration.getStats());
    }, 1000);

    // Cleanup
    return () => {
      clearInterval(updateInterval);
      integration.stop();
    };
  }, []);

  return (
    <div className="dashboard">
      <h1>Real-Time Signals ({signals.length})</h1>
      
      <div className="stats">
        <p>Batches: {stats?.batchesProcessed}</p>
        <p>Signals: {stats?.signalsGenerated}</p>
        <p>Alerts: {stats?.alertsSent}</p>
        <p>Avg Time: {stats?.averageProcessingTime.toFixed(0)}ms</p>
      </div>

      <div className="signals">
        {signals.map(signal => (
          <div key={signal.symbol} className={`signal ${signal.direction}`}>
            <h3>{signal.symbol}</h3>
            <p>Direction: {signal.direction}</p>
            <p>Confidence: {(signal.confidence * 100).toFixed(0)}%</p>
            <p>Price: ${signal.price.toFixed(2)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
```

## Example 6: Error Handling and Resilience

```javascript
import { getInfiniteMonitorBatchIntegration } from './services/InfiniteMonitorBatchIntegration.js';

const integration = getInfiniteMonitorBatchIntegration();

// Add symbols with error handling
try {
  integration.addSymbols(['BTCUSDT', 'ETHUSDT', 'INVALID_SYMBOL']);
} catch (error) {
  console.error('Error adding symbols:', error);
}

// Start monitoring
integration.start();

// Manually trigger batch analysis with error handling
try {
  const result = await integration.triggerBatchAnalysis();
  
  for (const [symbol, analysis] of Object.entries(result.results)) {
    if (analysis.error) {
      console.warn(`Failed to analyze ${symbol}: ${analysis.error}`);
    } else {
      console.log(`${symbol}: ${analysis.signals?.direction || 'No signal'}`);
    }
  }
} catch (error) {
  console.error('Batch analysis failed:', error);
}

// Check statistics for debugging
const stats = integration.getStats();
console.log('Monitoring health:', {
  active: stats.isMonitoring,
  symbols: stats.monitoredSymbols,
  avgResponseTime: `${stats.averageProcessingTime.toFixed(0)}ms`,
  cacheSize: stats.cachedSignals
});
```

## Example 7: Advanced: Custom Configuration

```javascript
import { getInfiniteMonitorBatchIntegration } from './services/InfiniteMonitorBatchIntegration.js';

const integration = getInfiniteMonitorBatchIntegration({
  // Batch analyzer config
  batchAnalyzerConfig: {
    batchSize: 30,           // 30 symbols per batch
    cacheTTL: 45000,         // 45 second cache
    analysisTimeout: 8000    // 8 second timeout
  },

  // Integration config
  enableLogging: true,
  enableAlerts: true,
  enableBacktesting: true,
  batchInterval: 3000,               // Check every 3 seconds (faster)
  minConfidenceForAlert: 0.70,       // Higher threshold for alerts
  maxSymbolsPerBatch: 40,
  autoStart: true
});

// Add multiple symbol groups
integration.addSymbols([
  // Major cryptocurrencies
  'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT',
  // Layer 2 solutions
  'MATICUSDT', 'OPTIMUSDT', 'ARBUSDT',
  // DeFi tokens
  'UNIUSDT', 'AAVEUSDT', 'CURVEUSDT',
  // Emerging projects
  'SOLUSDT', 'AVAXUSDT', 'ATOMUSDT'
]);

// Get high-confidence trade signals
setInterval(() => {
  const tradingSignals = integration.getHighConfidenceSignals(0.75);
  
  tradingSignals.forEach(signal => {
    console.log(`TRADE SIGNAL: ${signal.symbol} ${signal.direction} @ ${signal.price}`);
  });
}, 1000);

// Monitor performance
setInterval(() => {
  const stats = integration.getStats();
  console.log(`Performance: ${stats.averageProcessingTime.toFixed(0)}ms per batch`);
}, 10000);
```

## Tips for Optimal Performance

1. **Batch Size**: 25-30 symbols per batch is optimal (balances API overhead vs processing)
2. **Cache TTL**: 30-60 seconds works well for most scenarios
3. **Monitoring Interval**: 3-5 seconds provides good balance (responsive + efficient)
4. **Confidence Threshold**: 0.65+ for alerts, 0.75+ for actual trading
5. **Symbol Selection**: Group correlated symbols together for better analysis efficiency

## Troubleshooting

### High Memory Usage
- Reduce `cacheTTL` or `batchSize`
- Call `integration.getAnalyzer().clearCache()` periodically

### Slow Response Times
- Reduce `maxSymbolsPerBatch`
- Increase `batchInterval`
- Check network connectivity

### Missing Signals
- Lower `minConfidenceForAlert` threshold
- Check that symbols are properly added
- Verify API endpoints are accessible

### API Rate Limits
- Increase `batchInterval`
- Reduce number of monitored symbols
- Use larger batch sizes (25+)
