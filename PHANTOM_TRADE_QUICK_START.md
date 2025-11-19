# Phantom Trade Recovery - Quick Start (5 Minutes)

## ⚡ Fastest Integration (Copy-Paste Ready)

### Step 1: Add to Your Bot File

```javascript
import AutoRecoveryHandler from './services/AutoRecoveryHandler.js';

// In your bot constructor:
this.recovery = new AutoRecoveryHandler(this.page, {
  maxRetries: 3,
  debug: true,
});
```

### Step 2: Replace Your Trade Execution

**Old:**
```javascript
async sendTrade(symbol, direction, amount) {
  const response = await this.api.trade(symbol, direction, amount);
  return response;
}
```

**New:**
```javascript
async sendTrade(symbol, direction, amount) {
  const result = await this.recovery.executeTradeWithRecovery(
    async (params) => this.api.trade(params.symbol, params.direction, params.amount),
    { symbol, direction, amount }
  );
  return result;
}
```

### Step 3: Done! ✅

That's it. The bot now:
- ✅ Detects phantom trades
- ✅ Automatically refreshes page when needed
- ✅ Retries with backoff
- ✅ Reports success/failure accurately

---

## 🎯 Common Tasks

### Task 1: Check Recovery Stats
```javascript
const stats = this.recovery.getRecoveryReport();
console.log(`Success Rate: ${stats.successRate}`);
console.log(`Failed: ${stats.failedTrades.length}`);
```

### Task 2: Monitor IQCent Health (Background)
```javascript
const { monitor } = this.recovery.getServices();

setInterval(async () => {
  const health = await monitor.checkHealth();
  if (health.status === 'CRITICAL') {
    console.log('⚠️ CRITICAL: IQCent needs attention');
  }
}, 30000);
```

### Task 3: Manual Page Refresh
```javascript
const { refresher } = this.recovery.getServices();
await refresher.softReload();  // Light refresh
// or
await refresher.hardRefresh(); // Full refresh
```

### Task 4: Check Pending Trades
```javascript
const { validator } = this.recovery.getServices();
const pending = await validator.getPendingTrades();
console.log('Pending trades:', pending);
```

### Task 5: Get Detailed History
```javascript
const history = this.recovery.getDetailedHistory();
console.log(JSON.stringify(history, null, 2));
```

---

## 🚨 Emergency Response

### If Trade Keeps Failing:
```javascript
// Trigger hard refresh
const { refresher } = this.recovery.getServices();
await refresher.hardRefresh();

// Get diagnostics
const { monitor } = this.recovery.getServices();
const diag = await monitor.getDiagnostics();
console.log(diag.recommendations);
```

### If You See "PHANTOM TRADE":
This is **normal and expected** - it means the system detected that the trade API returned OK but the trade didn't actually execute. The bot will automatically:
1. 🔄 Refresh the page
2. ⏳ Wait for things to settle
3. 🔁 Retry the trade
4. ✅ Report final result

---

## 📊 API Reference (One-Liner Versions)

```javascript
// Execute trade with automatic recovery
this.recovery.executeTradeWithRecovery(executorFn, tradeParams)

// Check if IQCent is healthy
const health = await this.recovery.getServices().monitor.checkHealth()

// Get all recovery statistics
this.recovery.getRecoveryReport()

// Get detailed history with all attempts
this.recovery.getDetailedHistory()

// Refresh page (various intensities)
await this.recovery.getServices().refresher.refreshPage()      // F5
await this.recovery.getServices().refresher.softReload()       // Reload
await this.recovery.getServices().refresher.hardRefresh()      // Ctrl+Shift+R

// Verify specific trade executed
const result = await this.recovery.getServices().validator
  .verifyTradeExecution(symbol, direction, amount, timeout)

// Get pending trades from UI
const trades = await this.recovery.getServices().validator
  .getPendingTrades()
```

---

## 🎛️ Configuration Tweaks

### For Faster Retries:
```javascript
{
  maxRetries: 5,           // Try more times
  retryBackoffMs: 500,     // Shorter waits (500ms, 1s, 2s...)
}
```

### For Aggressive Verification:
```javascript
{
  verificationTimeout: 10000,  // Wait longer for trade to appear
  checkInterval: 250,           // Check more frequently
}
```

### For Slow Network:
```javascript
{
  refreshTimeout: 15000,       // Page might load slower
  stabilizationTime: 3000,     // More time to settle
}
```

### For Silent Mode (Production):
```javascript
{
  debug: false,  // Disable console logs
}
```

---

## 🔍 Understanding the Output

### Success Output:
```
🚀 Executing trade with recovery: BTCUSDT_BUY_1
📍 Attempt 1/3
✅ Trade API call returned: OK
🔍 Verifying trade: BUY 1 BTCUSDT
📊 Initial pending trades: 3
✅ TRADE EXECUTED: trade_12345
✅ Trade successfully verified and executed
```

### Phantom Trade Detected:
```
🚀 Executing trade with recovery: ETHUSDT_SELL_2
📍 Attempt 1/3
✅ Trade API call returned: OK
🔍 Verifying trade: SELL 2 ETHUSDT
⚠️ PHANTOM TRADE DETECTED - API said OK but trade didn't appear
1️⃣ Checking IQCent state...
   State: DEGRADED
2️⃣ IQCent is not healthy - triggering page refresh...
   Using soft reload for frozen UI...
✅ Page refreshed successfully
⏳ Waiting 1000ms before retry...
📍 Attempt 2/3
✅ Trade API call returned: OK
✅ TRADE EXECUTED: trade_12346
```

---

## ❌ Troubleshooting (Quick Fixes)

| Problem | Solution |
|---------|----------|
| Trades still phantom | Verify IQCent UI selectors match reality |
| Page refresh fails | Check if IQCent URL changed or blocked |
| Too many retries | Increase `stabilizationTime` or `refreshTimeout` |
| High memory usage | Reduce history with `recovery.resetHistory()` |
| Slow performance | Set `debug: false` to reduce logging |

---

## 📋 Minimal Working Example

```javascript
import AutoRecoveryHandler from './services/AutoRecoveryHandler.js';

export class Bot {
  constructor(page) {
    this.page = page;
    this.recovery = new AutoRecoveryHandler(page, {
      maxRetries: 3,
      debug: true,
    });
  }

  async trade(symbol, direction, amount) {
    // This automatically:
    // 1. Executes trade
    // 2. Verifies it happened
    // 3. If phantom: refresh page + retry
    // 4. Return result
    return await this.recovery.executeTradeWithRecovery(
      async (p) => ({
        status: 200,
        tradeId: Math.random(),
      }),
      { symbol, direction, amount }
    );
  }

  async status() {
    const report = this.recovery.getRecoveryReport();
    console.log(`Trades: ${report.successfulTrades} ✅ / ${report.failedTrades} ❌`);
  }
}
```

---

## 🚀 You're Ready!

1. ✅ Copy the 4 service files to `src/services/`
2. ✅ Add 3 lines of code to your bot
3. ✅ Wrap your trade execution
4. ✅ Start trading with confidence

**The system handles phantom trades automatically now.**

No more manual checking!
No more ghost trades in your log!
Just clean, verified trading.
