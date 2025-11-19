# Phantom Trade Recovery System - Integration Guide

## 🎯 Overview

This guide shows you how to integrate the **Phantom Trade Recovery System** into your Puppeteer bot to:
- ✅ Detect when trades fail silently (phantom trades)
- ✅ Automatically recover by refreshing the page
- ✅ Retry trades that didn't execute
- ✅ Monitor IQCent health in real-time
- ✅ Eliminate ghost trades from your trading log

## 🚨 The Problem We're Solving

**Current Behavior:**
```
1. Bot sends trade to IQCent ✅ API returns 200 OK
2. Bot assumes trade executed ❌ WRONG!
3. Trade never actually happened in IQCent 💀 PHANTOM TRADE
4. Bot records the trade but IQCent doesn't have it
5. Manual cleanup required
```

**With Recovery System:**
```
1. Bot sends trade ✅
2. Bot verifies it appeared in pending trades ✅
3. If NOT found → PHANTOM TRADE DETECTED ⚠️
4. Page refreshes automatically 🔄
5. Trade retried with backoff 🔁
6. Success or fail reported accurately 📊
```

---

## 📦 System Components

### 1. **TradeExecutionValidator.js**
Verifies that trades actually executed by checking if they appear in IQCent's pending trades list.

```javascript
const validator = new TradeExecutionValidator(page, { debug: true });
const result = await validator.verifyTradeExecution(
  'BTCUSD',      // symbol
  'BUY',         // direction
  1,             // amount
  5000           // timeout
);

if (result.executed) {
  console.log('✅ Trade confirmed:', result.tradeId);
} else {
  console.log('❌ Phantom trade detected');
}
```

### 2. **IQCentStateMonitor.js**
Detects when IQCent becomes unresponsive or frozen.

```javascript
const monitor = new IQCentStateMonitor(page, { debug: true });
const health = await monitor.checkHealth();

console.log(health.status); // HEALTHY, DEGRADED, CRITICAL, ERROR
console.log(health.issues); // Specific problems found
```

### 3. **SmartPageRefresh.js**
Refreshes the page WITHOUT full restart, preserving session.

```javascript
const refresher = new SmartPageRefresh(page, { debug: true });

// Option 1: Standard F5 refresh
await refresher.refreshPage();

// Option 2: Soft reload (less aggressive)
await refresher.softReload();

// Option 3: Hard refresh (clears cache)
await refresher.hardRefresh();
```

### 4. **AutoRecoveryHandler.js** (Main orchestrator)
Ties everything together - executes trade, verifies, detects failures, recovers.

```javascript
const recovery = new AutoRecoveryHandler(page, { 
  debug: true,
  maxRetries: 3,
  enableAutoRecovery: true,
});

const result = await recovery.executeTradeWithRecovery(
  async (params) => {
    // Your trade execution code here
    return await sendTradeToIQCent(params);
  },
  {
    symbol: 'BTCUSD',
    direction: 'BUY',
    amount: 1,
  }
);

if (result.success) {
  console.log('✅ Trade executed:', result.recovery);
} else {
  console.log('❌ Trade failed:', result.recovery);
}
```

---

## 🔧 Step 1: Import the Services

Add to your Puppeteer bot file:

```javascript
import AutoRecoveryHandler from './services/AutoRecoveryHandler.js';
import IQCentStateMonitor from './services/IQCentStateMonitor.js';
import TradeExecutionValidator from './services/TradeExecutionValidator.js';
import SmartPageRefresh from './services/SmartPageRefresh.js';
```

---

## 🔧 Step 2: Initialize in Your Bot Class

```javascript
class PuppeteerBotClient {
  constructor(page, options = {}) {
    this.page = page;
    
    // Initialize recovery system
    this.recoveryHandler = new AutoRecoveryHandler(page, {
      maxRetries: 3,
      retryBackoffMs: 1000,
      enableAutoRecovery: true,
      debug: options.debug || false,
    });

    // Access individual components if needed
    this.validator = this.recoveryHandler.getServices().validator;
    this.monitor = this.recoveryHandler.getServices().monitor;
    this.refresher = this.recoveryHandler.getServices().refresher;
  }
}
```

---

## 🔧 Step 3: Wrap Your Trade Execution

**Before (Your current code):**
```javascript
async executeTrade(tradeParams) {
  try {
    const response = await this.sendTradeToIQCent(tradeParams);
    console.log('Trade sent:', response);
    this.trades.push(tradeParams);
    return response;
  } catch (error) {
    console.error('Trade failed:', error);
  }
}
```

**After (With recovery):**
```javascript
async executeTrade(tradeParams) {
  // Use recovery handler to execute with verification
  const result = await this.recoveryHandler.executeTradeWithRecovery(
    // Pass your trade executor function
    async (params) => this.sendTradeToIQCent(params),
    // Pass trade parameters
    tradeParams
  );

  if (result.success) {
    console.log('✅ Trade verified:', result.verification);
    this.trades.push(tradeParams);
    return result;
  } else {
    console.log('❌ Trade failed after retries:', result.recovery);
    return result;
  }
}
```

---

## 🔧 Step 4: Add Health Monitoring (Optional but Recommended)

Monitor IQCent health before/after trading sessions:

```javascript
async monitorIQCentHealth() {
  setInterval(async () => {
    const health = await this.monitor.checkHealth();
    
    if (health.status === 'CRITICAL') {
      console.log('🚨 CRITICAL: IQCent is unresponsive!');
      await this.triggerEmergencyRecovery();
    } else if (health.status === 'DEGRADED') {
      console.log('⚠️ WARNING: IQCent is degraded');
      console.log('Issues:', health.issues);
    } else {
      console.log('✅ IQCent is healthy');
    }
  }, 30000); // Check every 30 seconds
}

async triggerEmergencyRecovery() {
  console.log('🔄 Triggering emergency recovery...');
  const result = await this.recoveryHandler.getServices().refresher.hardRefresh();
  console.log('Recovery result:', result);
}
```

---

## 🔧 Step 5: Add Reporting

Get reports on phantom trades and recovery success:

```javascript
getRecoveryStats() {
  const report = this.recoveryHandler.getRecoveryReport();
  console.log('📊 Recovery Statistics:');
  console.log(`  Total Attempts: ${report.totalAttempts}`);
  console.log(`  Recoveries: ${report.totalRecoveries}`);
  console.log(`  Success Rate: ${report.successRate}`);
  console.log(`  Failed Trades: ${report.failedTrades}`);
  
  return report;
}

getDetailedRecoveryHistory() {
  return this.recoveryHandler.getDetailedHistory();
}
```

---

## 📋 Complete Integration Example

Here's a complete example integrating recovery into your bot:

```javascript
import AutoRecoveryHandler from './services/AutoRecoveryHandler.js';

export class PuppeteerBotClient {
  constructor(page, options = {}) {
    this.page = page;
    this.trades = [];
    
    // Initialize recovery system
    this.recoveryHandler = new AutoRecoveryHandler(page, {
      maxRetries: 3,
      retryBackoffMs: 1000,
      enableAutoRecovery: true,
      debug: options.debug || true,
    });

    this.monitor = this.recoveryHandler.getServices().monitor;
  }

  /**
   * Send a trade with automatic verification and recovery
   */
  async executeTrade(tradeParams) {
    console.log(`📨 Executing trade: ${tradeParams.direction} ${tradeParams.amount} ${tradeParams.symbol}`);

    const result = await this.recoveryHandler.executeTradeWithRecovery(
      // Trade executor function - your actual trade logic
      async (params) => {
        // Simulate/replace with your actual IQCent trade call
        return await this.sendTradeToIQCent(params);
      },
      // Trade parameters
      tradeParams
    );

    if (result.success) {
      console.log(`✅ Trade executed successfully`);
      this.trades.push({
        ...tradeParams,
        status: 'EXECUTED',
        timestamp: new Date(),
        recovery: result.recovery,
      });
      return { success: true, trade: result };
    } else {
      console.log(`❌ Trade failed after retries`);
      this.trades.push({
        ...tradeParams,
        status: 'FAILED',
        timestamp: new Date(),
        recovery: result.recovery,
        error: result.error,
      });
      return { success: false, trade: result };
    }
  }

  /**
   * Your actual trade execution code
   */
  async sendTradeToIQCent(tradeParams) {
    // This is where you send the trade to IQCent
    // Return API response
    const response = await this.page.evaluate(async (params) => {
      // Your IQCent API call here
      return {
        status: 200,
        tradeId: Date.now(),
      };
    }, tradeParams);

    return response;
  }

  /**
   * Monitor IQCent health
   */
  async startHealthMonitoring() {
    setInterval(async () => {
      const health = await this.monitor.checkHealth();
      
      if (health.status === 'CRITICAL') {
        console.log('🚨 CRITICAL IQCent Issue - Triggering emergency refresh');
        await this.recoveryHandler.getServices().refresher.hardRefresh();
      }
    }, 30000);
  }

  /**
   * Get recovery statistics
   */
  getStats() {
    return {
      recovery: this.recoveryHandler.getRecoveryReport(),
      trades: this.trades,
    };
  }
}
```

---

## 🎯 Configuration Options

### AutoRecoveryHandler Options

```javascript
{
  maxRetries: 3,              // How many times to retry a failed trade
  retryBackoffMs: 1000,       // Initial backoff (exponential: 1s, 2s, 4s)
  enableAutoRecovery: true,   // Enable auto-recovery on failure
  debug: true,                // Enable console logging
}
```

### TradeExecutionValidator Options

```javascript
{
  verificationTimeout: 5000,  // Wait 5s for trade to appear in pending list
  checkInterval: 500,         // Check every 500ms
  maxRetries: 3,              // Unused in validator directly
  debug: true,
}
```

### IQCentStateMonitor Options

```javascript
{
  healthCheckTimeout: 3000,   // Max time for health check
  priceUpdateThreshold: 5000, // Alert if price doesn't update for 5s
  debug: true,
}
```

### SmartPageRefresh Options

```javascript
{
  refreshTimeout: 10000,      // Max time to wait for page to load
  stabilizationTime: 2000,    // Wait for elements to settle
  closeStuckModals: true,     // Auto-close stuck dropdowns/modals
  debug: true,
}
```

---

## 🔍 Understanding Recovery Flow

### Scenario 1: Phantom Trade (API OK but Trade Doesn't Execute)

```
1. Execute Trade
   ↓ API returns 200 OK
   ↓
2. Verify Execution
   ↓ Trade NOT found in pending list
   ↓
3. PHANTOM TRADE DETECTED ⚠️
   ↓
4. Check IQCent Health
   ↓ Find issues (frozen UI, backend unresponsive, etc.)
   ↓
5. Trigger Page Refresh
   ↓ Type F5 or Ctrl+Shift+R
   ↓
6. Wait for Stabilization
   ↓ Wait for UI elements to reload
   ↓
7. Retry Trade (with backoff)
   ↓
8. Success or Fail
```

### Scenario 2: Trade Error (API Returns Error)

```
1. Execute Trade
   ↓ API throws error
   ↓
2. Error Caught ❌
   ↓
3. Run Diagnostics
   ↓ Check IQCent health
   ↓
4. Select Recovery Strategy
   ↓ Soft reload, hard refresh, or close modals
   ↓
5. Execute Recovery
   ↓
6. Retry Trade
   ↓
7. Success or Fail
```

---

## 📊 Monitoring Dashboard

Create a dashboard to monitor recovery stats:

```javascript
function createRecoveryDashboard(recoveryHandler) {
  const stats = recoveryHandler.getRecoveryReport();
  
  console.log('╔════════════════════════════════════════╗');
  console.log('║   Phantom Trade Recovery Dashboard     ║');
  console.log('╚════════════════════════════════════════╝');
  console.log(`Total Attempts:    ${stats.totalAttempts}`);
  console.log(`Successful Trades: ${stats.successfulTrades}`);
  console.log(`Failed Trades:     ${stats.failedTrades}`);
  console.log(`Success Rate:      ${stats.successRate}`);
  console.log('');
  console.log('Recent History:');
  stats.recentHistory.forEach((r, i) => {
    console.log(`  ${i + 1}. ${r.tradeKey} - ${r.finalStatus} (${r.attempts} attempts, ${r.duration}ms)`);
  });
}
```

---

## ⚠️ Common Issues & Solutions

### Issue 1: Trades still showing as phantom
**Solution:** Verify the trade selector matches your IQCent UI. Update `getPendingTrades()` in TradeExecutionValidator.js with correct selectors.

### Issue 2: Page refresh fails
**Solution:** IQCent might have anti-bot protection. Try adding delays between actions or switching to manual mouse mode for specific steps.

### Issue 3: Recovery loops (constant retries)
**Solution:** Check IQCent backend status. May indicate backend is genuinely down - add manual override to skip recovery after N attempts.

### Issue 4: Debug logs are too verbose
**Solution:** Set `debug: false` in initialization to reduce console noise.

---

## ✅ Next Steps

1. ✅ Import the 4 service files
2. ✅ Initialize AutoRecoveryHandler in your bot
3. ✅ Wrap your trade execution with `executeTradeWithRecovery()`
4. ✅ Start health monitoring with `monitor.checkHealth()`
5. ✅ Add reporting with `getRecoveryReport()`
6. ✅ Test with small trades first
7. ✅ Monitor recovery statistics
8. ✅ Adjust timeouts based on your network

---

## 🆘 Debugging Tips

Enable full debugging:
```javascript
const recovery = new AutoRecoveryHandler(page, {
  debug: true,  // This prints all steps
});
```

Get detailed recovery history:
```javascript
const history = recovery.getDetailedHistory();
console.log(JSON.stringify(history, null, 2));
```

Check specific health metrics:
```javascript
const health = await monitor.checkHealth();
console.log('Status:', health.status);
console.log('Issues:', health.issues);
console.log('Duration:', health.duration + 'ms');
```

---

## 📞 Support

If you encounter issues:

1. **Check console logs** - Look for `[AutoRecoveryHandler]` or `[TradeExecutionValidator]` messages
2. **Enable debug mode** - Set `debug: true` for detailed output
3. **Check IQCent UI** - Manual verification often reveals what's stuck
4. **Review recovery history** - `getDetailedHistory()` shows exactly what happened
5. **Adjust timeouts** - If network is slow, increase `verificationTimeout` and `refreshTimeout`
