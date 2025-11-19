# Trade History - Quick Reference

## 🚀 Quickest Start

```javascript
import { PuppeteerBotClient } from './src/services/PuppeteerBotClient.js';

const bot = new PuppeteerBotClient('http://localhost:3001');
await bot.initialize();

// Trade automatically logged
const result = await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
console.log(bot.getTradeHistorySummary());
```

---

## 📊 Most Common Operations

| What You Want | Code |
|---|---|
| **Get all trades** | `bot.getTradeHistory()` |
| **Get last 10 trades** | `bot.getRecentTrades(10)` |
| **Find specific trade** | `bot.getTradeById(tradeId)` |
| **Get performance stats** | `bot.getPerformanceStats()` |
| **Get stats by symbol** | `bot.getSymbolStats()` |
| **Get stats by direction** | `bot.getDirectionStats()` |
| **Get summary string** | `bot.getTradeHistorySummary()` |
| **Export as JSON** | `bot.exportTradesJSON()` |
| **Export as CSV** | `bot.exportTradesCSV()` |
| **Close a trade** | `bot.closeTradeWithResult(id, 'WIN', 25.50, 1.7)` |
| **Clear history** | `bot.clearTradeHistory()` |

---

## 🎯 Filtering Examples

```javascript
// By symbol
bot.filterTrades({ symbol: 'EUR/USD' })

// By direction
bot.filterTrades({ direction: 'BUY' })

// By status
bot.filterTrades({ status: 'closed' })

// By result
bot.filterTrades({ result: 'WIN' })

// By confidence
bot.filterTrades({ minConfidence: 0.75 })

// By date
bot.filterTrades({
  startDate: new Date('2024-01-08'),
  endDate: new Date('2024-01-15')
})

// Combined
bot.filterTrades({
  symbol: 'EUR/USD',
  result: 'WIN',
  minConfidence: 0.7
})
```

---

## 📈 Statistics Quick View

```javascript
const stats = bot.getPerformanceStats();

// Available fields:
// totalTrades, totalWins, totalLosses, totalBreakEven
// winRate, profitLoss, profitLossPercent
// avgProfitPerTrade, largestWin, largestLoss
// consecutiveWins, consecutiveLosses
```

---

## 🏆 Real-World Snippets

### Daily Summary
```javascript
const today = new Date();
today.setHours(0, 0, 0, 0);

const stats = bot.getPerformanceStats({
  startDate: today
});

console.log(`Today: ${stats.totalTrades} trades, ${stats.winRate}% win rate, P/L: ${stats.profitLoss}`);
```

### Best Symbol
```javascript
const best = bot.getSymbolStats()
  .sort((a, b) => b.winRate - a.winRate)[0];
  
console.log(`Best: ${best.symbol} (${best.winRate}% win rate)`);
```

### High-Confidence Wins
```javascript
bot.filterTrades({
  status: 'closed',
  result: 'WIN',
  minConfidence: 0.8
}).forEach(t => {
  console.log(`${t.symbol}: +${t.profitLoss}`);
});
```

### Save Backup
```javascript
const backup = bot.exportTradesJSON();
localStorage.setItem('trades_backup_' + Date.now(), backup);
```

---

## 💾 Trade States

```
PENDING    → Created, waiting for execution
  ↓
EXECUTED   → Backend accepted the trade
  ↓
CLOSED     → Trade finished (WIN/LOSS/BREAK_EVEN)

OR

FAILED     → Error at any stage
```

---

## 🔍 Available Filters

| Filter | Type | Example |
|--------|------|---------|
| `symbol` | string | `'EUR/USD'` |
| `direction` | string | `'BUY'` or `'SELL'` |
| `status` | string | `'executed'`, `'closed'`, `'failed'` |
| `result` | string | `'WIN'`, `'LOSS'`, `'BREAK_EVEN'` |
| `accountType` | string | `'demo'` or `'real'` |
| `minConfidence` | number | `0.75` |
| `startDate` | Date | `new Date('2024-01-08')` |
| `endDate` | Date | `new Date('2024-01-15')` |

---

## 📥 Trade Object Fields

```javascript
{
  id: 'TRD-1234567890-abc123',
  timestamp: '2024-01-15T14:30:00.000Z',
  direction: 'BUY',
  symbol: 'EUR/USD',
  tradeSize: 3,
  confidence: 0.85,
  accountType: 'demo',
  status: 'closed',
  entryTime: '2024-01-15T14:30:05.123Z',
  exitTime: '2024-01-15T14:35:00.456Z',
  result: 'WIN',
  profitLoss: 25.75,
  profitLossPercent: 1.7,
  comments: 'Pattern signal',
  backendResponse: {...},
  error: null
}
```

---

## ⚡ Performance Stats Output

```javascript
{
  totalTrades: 150,
  totalWins: 95,
  totalLosses: 50,
  totalBreakEven: 5,
  winRate: 63.33,              // percentage
  profitLoss: 1250.75,         // total
  profitLossPercent: 8.34,     // per trade
  avgProfitPerTrade: 8.34,
  largestWin: 125.50,
  largestLoss: -75.25,
  consecutiveWins: 8,
  consecutiveLosses: 3
}
```

---

## 🎨 Symbol Stats Output

```javascript
[
  {
    symbol: 'EUR/USD',
    totalTrades: 50,
    wins: 32,
    losses: 18,
    breakEven: 0,
    winRate: 64.0,
    profitLoss: 425.50
  },
  // ... more symbols
]
```

---

## 💬 Direction Stats Output

```javascript
{
  BUY: {
    direction: 'BUY',
    totalTrades: 80,
    wins: 52,
    losses: 28,
    winRate: 65.0,
    profitLoss: 650.75
  },
  SELL: {
    direction: 'SELL',
    totalTrades: 70,
    wins: 43,
    losses: 27,
    winRate: 61.43,
    profitLoss: 599.75
  }
}
```

---

## 🔗 Methods By Category

### Read Operations
- `getTradeHistory()` - all trades
- `getTradeById(id)` - specific trade
- `getRecentTrades(n)` - last n trades
- `getExecutedTrades()` - status: executed
- `getClosedTrades()` - status: closed
- `getFailedTrades()` - status: failed
- `filterTrades(criteria)` - advanced filter

### Analytics
- `getPerformanceStats(criteria?)` - overall stats
- `getSymbolStats()` - per symbol
- `getDirectionStats()` - BUY vs SELL
- `getTradeHistorySummary()` - summary string

### Write Operations
- `closeTradeWithResult(id, result, pl, plPercent)` - mark closed
- `clearTradeHistory()` - delete all

### Export/Import
- `exportTradesJSON()` - JSON export
- `exportTradesCSV()` - CSV export
- `importTradesJSON(json)` - JSON import

---

## 📝 Logging on Console

Automatic console logs you'll see:

```
[TradeHistoryManager] ✅ Trade logged: TRD-123 - BUY EUR/USD (executed)
[TradeHistoryManager] 🔄 Trade updated: TRD-123 - Status: closed
[TradeHistoryManager] 💾 Saved 150 trades to storage
[TradeHistoryManager] 📂 Loaded 150 trades from storage
[TradeHistoryManager] 🗑️  Cleared 150 trades from history
```

---

## 🐛 Debug Check

```javascript
// See all diagnostic info
console.log(bot.getDiagnostics());

// Look for:
// tradeHistorySize: 150  ← Number of stored trades
```

---

## 📦 Persistence

✅ Automatically persists to:
- Browser localStorage (key: `puppeteer_bot_trades`)
- Survives page refresh, browser restart

❌ Cleared on:
- Manual `clearTradeHistory()` call
- Browser cache clear
- localStorage disabled

---

## 🎯 Step-by-Step: Set Up Daily Reporting

```javascript
// 1. At app start
const bot = new PuppeteerBotClient();
await bot.initialize();

// 2. Every hour (or on demand)
function generateReport() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const stats = bot.getPerformanceStats({ startDate: today });
  
  console.log(`📊 Daily Report:`);
  console.log(`   Trades: ${stats.totalTrades}`);
  console.log(`   Win Rate: ${stats.winRate}%`);
  console.log(`   Profit: ${stats.profitLoss}`);
}

// 3. Call it
generateReport();
```

---

## 🚨 Common Mistakes to Avoid

```javascript
// ❌ Don't reload on every stat check
const stats = bot.getPerformanceStats();
const rate1 = stats.winRate;
const rate2 = stats.winRate;  // DON'T call again

// ✅ Do this instead
const stats = bot.getPerformanceStats();
const rate = stats.winRate;

// ❌ Don't filter the entire history manually
const all = bot.getTradeHistory().filter(t => t.symbol === 'EUR/USD');

// ✅ Use built-in filter
const eur = bot.filterTrades({ symbol: 'EUR/USD' });

// ❌ Don't mix up trade IDs
const wrongTrade = bot.getTradeById('EUR/USD');  // Wrong!

// ✅ Use correct trade ID format
const correctTrade = bot.getTradeById('TRD-1234567890-abc123');
```

---

## 📊 Dashboard Ideas

You can build:
- Real-time trade monitor
- Performance chart (win rate over time)
- Symbol heatmap
- Profit/Loss tracker
- Winning/losing streaks display
- Export reports button

All data is available through the bot's trade history API.

---

## 💡 Need Help?

```javascript
// View all trades
console.log('All trades:', bot.getTradeHistory());

// View performance
console.log('Performance:', bot.getPerformanceStats());

// View summary
console.log(bot.getTradeHistorySummary());

// Export for backup
console.log(bot.exportTradesJSON());
```