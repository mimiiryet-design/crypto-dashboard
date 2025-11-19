# 🚀 Retry Logic - Quick Start (5 Minutes)

**Hands-on guide to get retry logic working immediately.**

---

## ⏱️ 5-Minute Setup

Retry logic is **automatically enabled**. Nothing to do! Just use your bot normally:

```javascript
import { PuppeteerBotClient } from './services/PuppeteerBotClient.js';

// 1. Create bot (retry manager auto-initialized)
const bot = new PuppeteerBotClient('http://localhost:3001');

// 2. Initialize
await bot.initialize();

// 3. Execute trade (RETRY LOGIC AUTO-ENABLED)
const result = await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
// If network error: automatically retries up to 3 times

console.log('Trade executed:', result.tradeId);
```

**That's it!** ✅

---

## 🎯 Immediate Commands to Try

### 1. View Retry Statistics (30 seconds)

```javascript
// Option A: View detailed statistics
console.log(bot.getRetryStats());

// Option B: View formatted summary
console.log(bot.getRetryPerformanceSummary());
```

**Expected output:**
```
📊 Retry Performance Summary:
   Total Retries: 2
   Trades Requiring Retries: 1 (10.00%)
   Trades with Multiple Attempts: 1
   Avg Retries per Trade: 2.00
   
   Retries by Error Type:
     - NETWORK_ERROR: 2
```

### 2. Execute Trade with Automatic Retries (1 minute)

```javascript
try {
  // This automatically retries on network errors
  const result = await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
  console.log('✅ Trade successful:', result.tradeId);
  
  // View retry info for this trade
  const retryInfo = bot.getTradeRetryInfo(result.tradeId);
  console.log('Retry info:', retryInfo);
} catch (error) {
  console.error('❌ Trade failed:', error.message);
}
```

**Watch the console for retry messages:**
```
⚠️  [RetryManager] Attempt 1 failed (NETWORK_ERROR)
   → Retrying... (1/3)
✅ [RetryManager] Success on attempt 2
```

### 3. Get All Retried Trades (1 minute)

```javascript
const retriedTrades = bot.getRetriedTrades();

console.log(`Found ${retriedTrades.length} trades requiring retries:\n`);

retriedTrades.forEach(trade => {
  console.log(`
📊 Trade: ${trade.id}
   Symbol: ${trade.symbol}
   Direction: ${trade.direction}
   Attempts: ${trade.attempts}
   Retries: ${trade.retries}
   Status: ${trade.status}
   Result: ${trade.result}
  `);
});
```

### 4. Check Retry Performance (1 minute)

```javascript
const stats = bot.getRetryStats();

// Overall success rate
console.log('Overall Success Rate:', stats.retryManager.successRate);

// Breakdown by error type
console.log('Retries by Error Type:');
Object.entries(stats.tradeHistory.retrysByReason).forEach(([type, count]) => {
  console.log(`  - ${type}: ${count}`);
});

// Per-trade metrics
console.log(`Average Retries per Trade: ${stats.tradeHistory.avgRetriesPerTrade}`);
```

### 5. View Retry Details for a Specific Trade (1 minute)

```javascript
// Get a retried trade
const retriedTrades = bot.getRetriedTrades();
if (retriedTrades.length > 0) {
  const tradeId = retriedTrades[0].id;
  
  // Get detailed retry information
  const retryInfo = bot.getTradeRetryInfo(tradeId);
  
  console.log(`\n📊 Retry Details for ${tradeId}:`);
  console.log(`   Total Attempts: ${retryInfo.attempts}`);
  console.log(`   Total Retries: ${retryInfo.retries}`);
  console.log(`   Duration: ${retryInfo.duration}ms`);
  console.log(`   Error: ${retryInfo.error || 'None (succeeded)'}`);
  
  console.log(`\n   Retry History:`);
  retryInfo.retryDetails.forEach((detail, i) => {
    console.log(`     Retry ${i + 1}:`);
    console.log(`       - Timestamp: ${detail.timestamp}`);
    console.log(`       - Error: ${detail.error}`);
    console.log(`       - Category: ${detail.category}`);
  });
}
```

---

## 💻 Hands-On Tutorial

### Tutorial 1: Basic Trade with Retry Tracking

**Goal**: Execute a trade and see retry information

```javascript
// 1. Initialize bot
const bot = new PuppeteerBotClient('http://localhost:3001');
await bot.initialize();

// 2. Execute trade (may retry if network issues)
console.log('\n🚀 Executing trade...');
const result = await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
console.log(`✅ Trade ${result.tradeId} executed`);

// 3. View retry info
const retryInfo = bot.getTradeRetryInfo(result.tradeId);
console.log('\n📊 Retry Information:');
console.log(`   Attempts: ${retryInfo.attempts}`);
console.log(`   Retries: ${retryInfo.retries}`);
console.log(`   Duration: ${retryInfo.duration}ms`);

// 4. View all trades
const allTrades = bot.getTradeHistory();
console.log(`\n📈 Total trades: ${allTrades.length}`);
```

### Tutorial 2: Monitor Retry Performance Over Multiple Trades

**Goal**: Execute several trades and track overall retry metrics

```javascript
const bot = new PuppeteerBotClient('http://localhost:3001');
await bot.initialize();

// Trade 1
console.log('Trade 1...');
await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');

// Trade 2
console.log('Trade 2...');
await bot.executeTrade('SELL', 'GBP/USD', 3, 300, 'demo');

// Trade 3
console.log('Trade 3...');
await bot.executeTrade('BUY', 'USD/JPY', 3, 300, 'demo');

// View statistics
const stats = bot.getRetryStats();
console.log('\n📊 Retry Statistics After 3 Trades:');
console.log(stats.tradeHistory);
// Shows: total retries, retried trades, avg retries per trade, etc.
```

### Tutorial 3: Identify Problem Symbols

**Goal**: Find which symbols/directions have highest retry rate

```javascript
const bot = new PuppeteerBotClient('http://localhost:3001');
await bot.initialize();

// Execute several trades
const trades = [
  { direction: 'BUY', symbol: 'EUR/USD' },
  { direction: 'SELL', symbol: 'EUR/USD' },
  { direction: 'BUY', symbol: 'GBP/USD' },
  { direction: 'BUY', symbol: 'USD/JPY' }
];

for (const trade of trades) {
  try {
    await bot.executeTrade(trade.direction, trade.symbol, 3, 300, 'demo');
    console.log(`✅ ${trade.symbol} ${trade.direction} succeeded`);
  } catch (error) {
    console.error(`❌ ${trade.symbol} ${trade.direction} failed:`, error.message);
  }
}

// Analysis: Which symbols had most retries?
const retriedTrades = bot.getRetriedTrades();
const bySymbol = {};

retriedTrades.forEach(trade => {
  const key = `${trade.symbol} ${trade.direction}`;
  bySymbol[key] = (bySymbol[key] || 0) + 1;
});

console.log('\n📊 Retries by Symbol/Direction:');
Object.entries(bySymbol).forEach(([pair, count]) => {
  console.log(`   ${pair}: ${count} retries`);
});
```

### Tutorial 4: Error Type Analysis

**Goal**: Understand what types of errors are most common

```javascript
const bot = new PuppeteerBotClient('http://localhost:3001');
await bot.initialize();

// Execute some trades (with potential network issues)
for (let i = 0; i < 5; i++) {
  try {
    await bot.executeTrade('BUY', `EUR/USD`, 3, 300, 'demo');
  } catch (error) {
    // Retry logic already handled retries
  }
}

// Analyze error types
const stats = bot.getRetryStats();
const errorTypes = stats.tradeHistory.retrysByReason;

console.log('\n📊 Error Type Breakdown:');
console.log(JSON.stringify(errorTypes, null, 2));

// Find most common error
const mostCommon = Object.entries(errorTypes).sort(([, a], [, b]) => b - a)[0];
console.log(`\nMost common error: ${mostCommon[0]} (${mostCommon[1]} times)`);
```

### Tutorial 5: Configure Retry Behavior

**Goal**: Customize retry settings for your needs

```javascript
const bot = new PuppeteerBotClient('http://localhost:3001');

// View current config
console.log('Current config:', bot.retryManager.config);

// Increase retries for network-heavy environments
bot.updateRetryConfig({
  maxTransientRetries: 5,  // Up from 3
  verbose: true             // Keep logging enabled
});

console.log('Updated config:', bot.retryManager.config);

// Initialize and trade
await bot.initialize();
const result = await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');

// Check if more retries helped
const stats = bot.getRetryStats();
console.log('Success rate:', stats.retryManager.successRate);
```

---

## 🔍 Understanding the Output

### Console Output: Successful Trade (No Retry)

```
📊 Sending trade request: EUR/USD BUY 3% (demo account)
✅ [RetryManager] executeTrade(EUR/USD BUY): Success on attempt 1
✅ Trade executed: [backend result]
[TradeHistoryManager] Trade ID: TRD-1735689123456-abc123 (1 attempt)
```

### Console Output: Trade with Retry

```
📊 Sending trade request: EUR/USD BUY 3% (demo account)
⚠️  [RetryManager] executeTrade(EUR/USD BUY): Attempt 1 failed (NETWORK_ERROR)
   → Retrying... (1/3) - Network connectivity issue
🔄 [RetryManager] executeTrade(EUR/USD BUY): Retry recorded
✅ [RetryManager] executeTrade(EUR/USD BUY): Success on attempt 2
✅ Trade executed: [backend result]
[TradeHistoryManager] Trade ID: TRD-1735689123456-abc123 (2 attempts)
```

### Statistics Output

```javascript
bot.getRetryStats()
// Returns:
{
  retryManager: {
    totalAttempts: 50,
    totalRetries: 3,
    successfulRetries: 3,
    failedRetries: 0,
    successRate: '100%'
  },
  tradeHistory: {
    totalRetries: 3,
    retriedTrades: 3,
    tradesWithMultipleAttempts: 3,
    retriedPercent: '6.00%',
    retrysByReason: {
      NETWORK_ERROR: 2,
      TIMEOUT_ERROR: 1
    },
    avgRetriesPerTrade: '1.00'
  }
}
```

---

## ✅ Quick Test

Copy-paste this to test retry logic:

```javascript
import { PuppeteerBotClient } from './services/PuppeteerBotClient.js';

async function testRetryLogic() {
  console.log('🚀 Testing Retry Logic\n');
  
  // 1. Create and initialize bot
  const bot = new PuppeteerBotClient('http://localhost:3001');
  await bot.initialize();
  console.log('✅ Bot initialized\n');
  
  // 2. Execute trade
  console.log('📊 Executing trade...');
  try {
    const result = await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
    console.log(`✅ Trade executed: ${result.tradeId}\n`);
    
    // 3. View retry info
    const retryInfo = bot.getTradeRetryInfo(result.tradeId);
    console.log('📋 Retry Info:', retryInfo, '\n');
    
    // 4. View statistics
    console.log(bot.getRetryPerformanceSummary());
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

testRetryLogic();
```

---

## 🎓 Next Steps

1. ✅ **Try Quick Commands** - Copy commands from "Immediate Commands to Try" section
2. ✅ **Run Tutorials** - Pick one tutorial and run it
3. 📖 **Read Full Guide** - `RETRY_LOGIC_LOGGING_GUIDE.md` for complete reference
4. 💡 **See Examples** - `RETRY_LOGIC_INTEGRATION_EXAMPLES.md` for real-world code

---

## 🆘 Troubleshooting

**Q: Not seeing any retries?**  
A: Retry logic only activates on transient errors (network, timeouts, 5xx). If your API is working well, few/no retries needed!

**Q: Want to force a retry for testing?**  
A: Simulate network error by temporarily stopping the backend server, then execute a trade. It will retry automatically.

**Q: Can I disable retries?**  
A: Not recommended, but you can set `maxTransientRetries: 0` (not recommended for production).

**Q: How do I see retry details?**  
A: Use `bot.getTradeRetryInfo(tradeId)` or export trades with `bot.exportTradesJSON()`.

---

## 📚 Documentation Map

| File | Purpose | Time |
|------|---------|------|
| **RETRY_LOGIC_START_HERE.md** | Overview & concepts | 3 min |
| **RETRY_LOGIC_QUICK_START.md** | This file - hands-on | 5 min |
| **RETRY_LOGIC_QUICK_REFERENCE.md** | Copy-paste commands | 2 min |
| **RETRY_LOGIC_LOGGING_GUIDE.md** | Complete reference | 30 min |
| **RETRY_LOGIC_INTEGRATION_EXAMPLES.md** | Real code examples | 20 min |
| **RETRY_LOGIC_IMPLEMENTATION_SUMMARY.md** | Technical details | 10 min |

---

**Ready?** Run one of the Quick Commands above! 🚀