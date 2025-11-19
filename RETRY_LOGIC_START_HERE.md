# 🔄 Retry Logic - START HERE

**Retry logic** automatically retries failed trade executions when transient errors occur (network timeouts, server errors, etc.). No manual configuration needed - it just works!

---

## 📊 Visual Overview

```
┌─────────────────────────────────────────────────┐
│        Trade Execution Request                  │
│  executeTrade() or processSignal()              │
└────────────┬────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────┐
│   Attempt #1: Send to Backend                   │
│   ⏱️  Timeout, 503 Server Error, Network Lost   │
└────────────┬────────────────────────────────────┘
             │ (Transient Error)
             ▼
🔄 RETRY #1: Automatically Retried
             │
             ▼
┌─────────────────────────────────────────────────┐
│   Attempt #2: Send to Backend                   │
│   ⏱️  Timeout Again...                          │
└────────────┬────────────────────────────────────┘
             │ (Transient Error)
             ▼
🔄 RETRY #2: Automatically Retried
             │
             ▼
┌─────────────────────────────────────────────────┐
│   Attempt #3: Send to Backend                   │
│   ✅ SUCCESS!                                   │
└────────────┬────────────────────────────────────┘
             │
             ▼
✅ Trade Executed on Attempt #3
   Retry count: 2 (recorded in trade history)
   Total attempts: 3 (recorded in trade history)
```

---

## 🎯 What Gets Retried?

### ✅ Transient Errors (Retried up to 3 times)
- 🌐 Network timeouts
- 🔗 Connection lost/refused
- 🔁 ECONNRESET, ETIMEDOUT
- 5️⃣ 5xx Server errors (500, 502, 503, 504, etc.)
- ⏰ Request timeouts (408)
- 🚪 Gateway timeouts (504)

### ❌ Permanent Errors (Failed immediately - NO RETRY)
- 🔐 Authentication errors (401, "Unauthorized")
- 🚫 Authorization errors (403, "Forbidden")
- ❌ Validation errors (400, "Bad Request")
- 📍 Not found errors (404)
- Invalid API keys
- Bad request format

---

## ⚡ Quick Start (30 seconds)

```javascript
// 1. Create bot (retry logic auto-enabled)
const bot = new PuppeteerBotClient();

// 2. Initialize
await bot.initialize();

// 3. Execute trade (AUTO-RETRIES on transient errors)
const result = await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
// If network error: ⚠️ Retry #1 → ⚠️ Retry #2 → ⚠️ Retry #3 → ✅ Success!

// 4. View retry stats
console.log(bot.getRetryStats());

// 5. View trade's retry info
console.log(bot.getTradeRetryInfo(result.tradeId));

// 6. View retry performance summary
console.log(bot.getRetryPerformanceSummary());
```

**That's it!** Retries happen automatically. ✅

---

## 📈 Automatic Logging

Every retry attempt is automatically logged in trade history:

```
Trade ID: TRD-1735689123456-abc123
Status: executed
Attempts: 3              ← Total attempts needed
Retries: 2              ← Number of retries (attempts - 1)

Retry Details:
  ⚠️  Attempt #2: NETWORK_ERROR - Connection timeout
  ⚠️  Attempt #3: SERVER_ERROR - 503 Service Unavailable
  ✅ Attempt #3: SUCCESS
```

---

## 🔍 Key Numbers

| What | Value |
|------|-------|
| Transient Error Max Retries | 3 |
| Permanent Error Max Retries | 0 |
| Delay Between Retries | Immediate (0ms) |
| Timeout per Attempt | 30 seconds (configurable) |

---

## 🛠️ Configuration (Optional)

All configuration happens automatically with sensible defaults, but you can customize if needed:

```javascript
// Increase retries for transient errors
bot.updateRetryConfig({
  maxTransientRetries: 5,      // Default: 3
  maxPermanentRetries: 0,      // Default: 0 (don't change)
  verbose: true                // Default: true (log retries)
});
```

---

## 📊 Monitoring Retries

```javascript
// Get overall retry statistics
const stats = bot.getRetryStats();
console.log(stats);
// Output:
// {
//   retryManager: {
//     totalAttempts: 150,
//     totalRetries: 8,
//     successfulRetries: 7,
//     failedRetries: 1,
//     successRate: '99.33%'
//   },
//   tradeHistory: {
//     totalRetries: 8,
//     retriedTrades: 5,
//     retriedPercent: '3.33%',
//     retrysByReason: {
//       'NETWORK_ERROR': 4,
//       'SERVER_ERROR': 3,
//       'TIMEOUT_ERROR': 1
//     }
//   }
// }

// Get retry info for a specific trade
const tradeRetryInfo = bot.getTradeRetryInfo('TRD-1735689123456-abc123');
console.log(tradeRetryInfo);
// Output:
// {
//   id: 'TRD-1735689123456-abc123',
//   attempts: 3,
//   retries: 2,
//   duration: 8234,  // ms
//   retryDetails: [
//     { timestamp: '...', attempt: 2, error: 'Connection timeout', category: 'NETWORK_ERROR' },
//     { timestamp: '...', attempt: 3, error: 'Service unavailable', category: 'SERVER_ERROR' }
//   ]
// }

// View summary text
console.log(bot.getRetryPerformanceSummary());
// Output:
// 📊 Retry Performance Summary:
//    Total Retries: 8
//    Trades Requiring Retries: 5 (3.33%)
//    Trades with Multiple Attempts: 5
//    Avg Retries per Trade: 1.60
//    
//    Retries by Error Type:
//      - NETWORK_ERROR: 4
//      - SERVER_ERROR: 3
//      - TIMEOUT_ERROR: 1
```

---

## 🎮 Working with Retries

### Check if Trade Required Retries

```javascript
const trade = bot.getTradeById(tradeId);
console.log(`This trade required ${trade.retries} retries`);
```

### Get All Trades That Were Retried

```javascript
const retriedTrades = bot.getRetriedTrades();
console.log(`${retriedTrades.length} trades required retries`);

retriedTrades.forEach(trade => {
  console.log(`${trade.symbol}: ${trade.retries} retries`);
});
```

### Check Error Type

```javascript
try {
  await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
} catch (error) {
  if (bot.isTransientError(error)) {
    console.log('Transient error (would be retried):', error.message);
  } else if (bot.isPermanentError(error)) {
    console.log('Permanent error (no retry):', error.message);
  }
}
```

---

## 🔧 Reset Statistics

```javascript
// Clear retry statistics (doesn't delete trades)
bot.resetRetryStats();
console.log('Retry stats reset');
```

---

## 📝 Trade History Integration

Retry data is automatically stored in trade history. Access it like:

```javascript
// Get all trades
const allTrades = bot.getTradeHistory();

// Check retry count for each trade
allTrades.forEach(trade => {
  console.log(`${trade.id}: ${trade.attempts} attempts (${trade.retries} retries)`);
});

// Export with retry data included
const json = bot.exportTradesJSON();
// JSON includes attempts, retries, and retryDetails for each trade

const csv = bot.exportTradesCSV();
// CSV includes attempts and retries columns
```

---

## 🚨 Console Output Examples

**Successful Trade (No Retry):**
```
📊 Sending trade request: EUR/USD BUY 3% (demo account)
✅ [RetryManager] executeTrade(EUR/USD BUY): Success on attempt 1
✅ Trade executed
[TradeHistoryManager] Trade ID: TRD-1735689123456-abc123 (1 attempt)
```

**Trade with Retry:**
```
📊 Sending trade request: EUR/USD BUY 3% (demo account)
⚠️  [RetryManager] executeTrade(EUR/USD BUY): Attempt 1 failed (NETWORK_ERROR)
   → Retrying... (1/3) - Network connectivity issue
✅ [RetryManager] executeTrade(EUR/USD BUY): Success on attempt 2
✅ Trade executed
[TradeHistoryManager] Trade ID: TRD-1735689123456-abc123 (2 attempts)
```

**Failed After All Retries:**
```
📊 Sending trade request: EUR/USD BUY 3% (demo account)
⚠️  [RetryManager] executeTrade(EUR/USD BUY): Attempt 1 failed (SERVER_ERROR)
   → Retrying... (1/3)
⚠️  [RetryManager] executeTrade(EUR/USD BUY): Attempt 2 failed (SERVER_ERROR)
   → Retrying... (2/3)
⚠️  [RetryManager] executeTrade(EUR/USD BUY): Attempt 3 failed (SERVER_ERROR)
   → Retrying... (3/3)
❌ [RetryManager] executeTrade(EUR/USD BUY): Failed after 3 attempt(s)
   → Server error 503
❌ Trade error: Trade execution failed after all retries
```

---

## 🎯 When to Use What

| Scenario | What Happens | Result |
|----------|-------------|--------|
| Network timeout | Retried 3 times | Usually succeeds |
| 503 Server Error | Retried 3 times | Usually succeeds |
| 401 Auth Error | NOT retried | Fails immediately |
| Invalid symbol | NOT retried | Fails immediately |
| All 3 retries fail | Marked as failed | Trade failed |

---

## ✅ Next Steps

1. **Read**: `RETRY_LOGIC_QUICK_REFERENCE.md` for fast lookup
2. **Learn**: `RETRY_LOGIC_QUICK_START.md` for 5-minute hands-on tutorial
3. **Deep Dive**: `RETRY_LOGIC_LOGGING_GUIDE.md` for complete reference
4. **Examples**: `RETRY_LOGIC_INTEGRATION_EXAMPLES.md` for code samples

---

**Status**: ✅ **FULLY IMPLEMENTED & AUTO-ENABLED**

Retry logic is already active. No setup needed. Just use `executeTrade()` or `processSignal()` normally!