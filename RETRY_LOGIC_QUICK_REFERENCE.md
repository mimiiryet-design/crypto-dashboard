# 🔄 Retry Logic - Quick Reference

**Copy-paste commands for common retry operations.**

---

## 📊 Quick Commands

### Monitor Retries

```javascript
// View overall retry statistics
bot.getRetryStats()

// View retry performance summary (formatted)
console.log(bot.getRetryPerformanceSummary())

// Get retry info for specific trade
bot.getTradeRetryInfo('TRD-1735689123456-abc123')

// Get all trades that required retries
bot.getRetriedTrades()

// Check how many trades needed retries
bot.getRetriedTrades().length
```

### Configuration

```javascript
// Increase retries for network errors
bot.updateRetryConfig({ maxTransientRetries: 5 })

// Disable retry logging
bot.updateRetryConfig({ verbose: false })

// Reset all retry statistics
bot.resetRetryStats()
```

### Analysis

```javascript
// Error classification
bot.isTransientError(error)     // True = will be retried
bot.isPermanentError(error)      // True = won't be retried

// Trades requiring retries
bot.getRetriedTrades().length    // Count of retried trades

// Average retries
const stats = bot.getRetryStats();
stats.tradeHistory.avgRetriesPerTrade
```

---

## 🎯 Error Types Reference

### Transient (Will Retry 3x)
- Network errors (ECONNREFUSED, ECONNRESET, ETIMEDOUT, SOCKET_ERROR)
- Timeouts (408, 504)
- Server errors (5xx)
- Socket/connection lost

### Permanent (No Retry)
- Auth errors (401, 403, "Unauthorized")
- Validation errors (400, "Bad Request")
- Not found (404)
- Invalid API keys

---

## 📈 Key Metrics

```javascript
const stats = bot.getRetryStats();

// retryManager stats:
stats.retryManager.totalAttempts       // All API attempts
stats.retryManager.totalRetries        // Total times retried
stats.retryManager.successfulRetries   // Retries that succeeded
stats.retryManager.failedRetries       // Retries that failed
stats.retryManager.successRate         // Percentage string

// tradeHistory stats:
stats.tradeHistory.totalRetries           // Total retries
stats.tradeHistory.retriedTrades          // Trades needing retries
stats.tradeHistory.retriedPercent         // Percentage string
stats.tradeHistory.retrysByReason         // Object with error types
stats.tradeHistory.avgRetriesPerTrade     // Average retries/trade
```

---

## 🔍 Data Structure

### Trade with Retry Info

```javascript
{
  id: 'TRD-1735689123456-abc123',
  direction: 'BUY',
  symbol: 'EUR/USD',
  tradeSize: 3,
  confidence: 0.85,
  status: 'executed',
  result: 'WIN',
  
  // RETRY FIELDS (NEW):
  attempts: 2,            // Total attempts (1 = no retry)
  retries: 1,            // Retry count (attempts - 1)
  retryDuration: 4523,   // Total time in ms
  retryError: null,      // Error if failed (else null)
  retryDetails: [
    {
      timestamp: '2025-01-01T12:34:56.789Z',
      attempt: 2,
      error: 'Connection timeout',
      category: 'NETWORK_ERROR',
      reason: 'Attempt 1 of 3'
    }
  ]
}
```

---

## 💡 Common Scenarios

### Scenario 1: Monitor Success Rate

```javascript
const stats = bot.getRetryStats();
console.log(`Success Rate: ${stats.retryManager.successRate}`);

// More detailed:
const retry = stats.retryManager;
const total = retry.totalAttempts;
const failures = retry.failedRetries;
const success = total - failures;
console.log(`${success}/${total} attempts succeeded`);
```

### Scenario 2: Find Problematic Symbols

```javascript
const retriedTrades = bot.getRetriedTrades();
const bySymbol = {};

retriedTrades.forEach(trade => {
  bySymbol[trade.symbol] = (bySymbol[trade.symbol] || 0) + 1;
});

console.log('Symbols requiring retries:', bySymbol);
```

### Scenario 3: Export Retry Data

```javascript
// Export trades with retry info to JSON
const json = bot.exportTradesJSON();

// Parse and filter trades with retries
const data = JSON.parse(json);
const retriedTrades = data.trades.filter(t => t.retries > 0);

// Save to file
fs.writeFileSync('retried_trades.json', JSON.stringify(retriedTrades, null, 2));
```

### Scenario 4: Alert on High Retry Rate

```javascript
const stats = bot.getRetryStats();
const retryPercent = parseFloat(stats.tradeHistory.retriedPercent);

if (retryPercent > 10) {
  console.warn(`⚠️  High retry rate: ${retryPercent}% of trades needed retries`);
  console.log('Retries by reason:', stats.tradeHistory.retrysByReason);
}
```

### Scenario 5: Adjust Retry Strategy

```javascript
// If most failures are network:
if (stats.tradeHistory.retrysByReason.NETWORK_ERROR > 5) {
  console.warn('Network issues detected, increasing retry limit');
  bot.updateRetryConfig({ maxTransientRetries: 5 });
}

// If few retries succeed:
const successRate = parseFloat(stats.retryManager.successRate);
if (successRate < 50) {
  console.warn('Retry success rate low, may need server investigation');
}
```

---

## 📋 Configuration Options

```javascript
// All available options
bot.updateRetryConfig({
  maxTransientRetries: 3,     // Default: 3 (network errors)
  maxPermanentRetries: 0,     // Default: 0 (auth errors - never change)
  verbose: true               // Default: true (log to console)
})

// View current config
console.log(bot.retryManager.config)
```

---

## 🔧 Internal Error Classification

**RetryManager** classifies errors into categories:

| Error Type | Status | Max Retries |
|------------|--------|------------|
| NETWORK_ERROR | Transient | 3 |
| SERVER_ERROR | Transient | 3 |
| TIMEOUT_ERROR | Transient | 3 |
| AUTH_ERROR | Permanent | 0 |
| VALIDATION_ERROR | Permanent | 0 |
| NOT_FOUND_ERROR | Permanent | 0 |
| UNKNOWN_ERROR | Transient | 3 |

---

## 📊 Trade History Export

### JSON Export (includes all retry data)

```javascript
const json = bot.exportTradesJSON();
// Result: { trades: [...], exported: "2025-01-01T12:34:56.789Z" }
// Each trade includes: attempts, retries, retryDetails, retryDuration, retryError
```

### CSV Export (includes attempts and retries columns)

```javascript
const csv = bot.exportTradesCSV();
// Columns include: attempts, retries (in addition to regular trade data)
```

---

## 🚀 Performance Tips

1. **Check stats regularly** - Monitor retry rate to detect infrastructure issues
2. **Adjust timeouts** - If timeouts frequent, increase trade timeout
3. **Monitor error types** - Focus on most common retry reasons
4. **Set alerts** - Alert if retry rate exceeds threshold
5. **Export weekly** - Keep historical retry data for analysis

---

## ✅ Checklist

- [ ] Retries enabled (auto-enabled, nothing to do)
- [ ] Monitor `getRetryStats()` periodically
- [ ] Check `getRetryPerformanceSummary()` for issues
- [ ] Track `getRetriedTrades()` for problem symbols
- [ ] Export and analyze retry patterns weekly
- [ ] Adjust config if needed based on patterns

---

## 🎯 Related Docs

- **START_HERE**: `RETRY_LOGIC_START_HERE.md`
- **QUICK_START**: `RETRY_LOGIC_QUICK_START.md`
- **FULL GUIDE**: `RETRY_LOGIC_LOGGING_GUIDE.md`
- **CODE EXAMPLES**: `RETRY_LOGIC_INTEGRATION_EXAMPLES.md`
- **IMPLEMENTATION**: `RETRY_LOGIC_IMPLEMENTATION_SUMMARY.md`