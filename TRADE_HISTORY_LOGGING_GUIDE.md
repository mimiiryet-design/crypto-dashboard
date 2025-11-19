# Trade History & Logging System - Complete Guide

## Overview

Your Puppeteer bot now includes a **comprehensive trade history system** that automatically tracks all executed trades, maintains persistent storage, and provides detailed analytics and performance metrics.

**Key Features:**
- ✅ Automatic trade logging on every execution
- ✅ Persistent browser storage (localStorage)
- ✅ Detailed performance metrics
- ✅ Per-symbol and per-direction analytics
- ✅ Export/import capabilities (JSON & CSV)
- ✅ Advanced filtering and querying
- ✅ Win rate tracking and statistics

---

## Quick Start

### Basic Usage

```javascript
import { PuppeteerBotClient } from './src/services/PuppeteerBotClient.js';

// Initialize bot (trade history auto-enabled)
const bot = new PuppeteerBotClient('http://localhost:3001');
await bot.initialize();

// Execute trade - automatically logged
const result = await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
console.log('Trade ID:', result.tradeId); // ← Use this to track the trade

// View trade history
const history = bot.getTradeHistory();
console.log(`Total trades: ${history.length}`);

// Get performance summary
console.log(bot.getTradeHistorySummary());
```

---

## Trade Lifecycle

When you execute a trade, it goes through these states:

```
1. PENDING     → Trade logged but not yet sent to backend
   ↓
2. EXECUTED    → Trade successfully sent to backend (backend accepted it)
   ↓
3. CLOSED      → Trade finished (WIN/LOSS/BREAK_EVEN result recorded)
   
   OR
   
   FAILED       → Trade failed at any point
```

### Example: Full Trade Lifecycle

```javascript
// 1. Trade created - automatically logged as PENDING
const result = await bot.executeTrade('BUY', 'EUR/USD', 3, 300, 'demo');
const tradeId = result.tradeId;

// Get the trade
let trade = bot.getTradeById(tradeId);
console.log(trade.status);  // → 'executed' (backend accepted it)

// 2. Later, when trade closes (external event or polling)
// You close it with result
bot.closeTradeWithResult(
  tradeId,
  'WIN',           // result: WIN, LOSS, or BREAK_EVEN
  15.50,           // profitLoss amount
  2.5              // profitLossPercent
);

// Get updated trade
trade = bot.getTradeById(tradeId);
console.log(trade.status);      // → 'closed'
console.log(trade.result);      // → 'WIN'
console.log(trade.profitLoss);  // → 15.50
```

---

## API Reference

### Basic Methods

#### `getTradeHistory()` - Get all trades
```javascript
const allTrades = bot.getTradeHistory();
// Returns: Trade[] - Array of all trades

allTrades.forEach(trade => {
  console.log(`${trade.id}: ${trade.direction} ${trade.symbol} - ${trade.status}`);
});
```

#### `getRecentTrades(count)`  - Get last N trades
```javascript
const recent10 = bot.getRecentTrades(10);
recent10.forEach(trade => {
  console.log(`${trade.direction} ${trade.symbol}: ${trade.result}`);
});
```

#### `getTradeById(tradeId)` - Find specific trade
```javascript
const trade = bot.getTradeById('TRD-1234567890-abc123');
console.log(trade);
// {
//   id: 'TRD-1234567890-abc123',
//   timestamp: '2024-01-15T14:30:00.000Z',
//   direction: 'BUY',
//   symbol: 'EUR/USD',
//   tradeSize: 3,
//   confidence: 0.85,
//   status: 'closed',
//   result: 'WIN',
//   profitLoss: 25.75,
//   ...
// }
```

---

### Filtering & Querying

#### `filterTrades(criteria)` - Advanced filtering
```javascript
// By symbol
const eurusd = bot.filterTrades({ symbol: 'EUR/USD' });

// By direction
const buyTrades = bot.filterTrades({ direction: 'BUY' });

// By status
const openTrades = bot.filterTrades({ status: 'executed' });

// By result
const wins = bot.filterTrades({ result: 'WIN' });

// By date range
const thisWeek = bot.filterTrades({
  startDate: new Date('2024-01-08'),
  endDate: new Date('2024-01-15')
});

// By confidence level
const highConfidence = bot.filterTrades({ minConfidence: 0.7 });

// Combine multiple filters
const bestTrades = bot.filterTrades({
  status: 'closed',
  result: 'WIN',
  minConfidence: 0.75,
  symbol: 'GBP/USD'
});
```

#### `getExecutedTrades()` - Get all executed trades
```javascript
const executed = bot.getExecutedTrades();
// Returns trades with status: 'executed'
```

#### `getClosedTrades()` - Get all closed trades
```javascript
const closed = bot.getClosedTrades();
// Returns trades with status: 'closed'
```

#### `getFailedTrades()` - Get all failed trades
```javascript
const failed = bot.getFailedTrades();
// Returns trades with status: 'failed'
```

---

### Analytics & Statistics

#### `getPerformanceStats(criteria?)` - Overall performance
```javascript
const stats = bot.getPerformanceStats();
console.log(stats);
// {
//   totalTrades: 150,
//   totalWins: 95,
//   totalLosses: 50,
//   totalBreakEven: 5,
//   winRate: 63.33,                    // Percentage
//   profitLoss: 1250.75,               // Total P/L
//   profitLossPercent: 8.34,           // Average P/L per trade
//   avgProfitPerTrade: 8.34,
//   largestWin: 125.50,
//   largestLoss: -75.25,
//   consecutiveWins: 8,
//   consecutiveLosses: 3
// }

// Filter to specific symbol
const eurStats = bot.getPerformanceStats({ symbol: 'EUR/USD' });

// Filter by date range
const monthStats = bot.getPerformanceStats({
  startDate: new Date('2024-01-01'),
  endDate: new Date('2024-01-31')
});
```

#### `getSymbolStats()` - Per-symbol breakdown
```javascript
const symbolStats = bot.getSymbolStats();
// [
//   {
//     symbol: 'EUR/USD',
//     totalTrades: 50,
//     wins: 32,
//     losses: 18,
//     breakEven: 0,
//     winRate: 64.0,
//     profitLoss: 425.50
//   },
//   {
//     symbol: 'GBP/USD',
//     totalTrades: 45,
//     wins: 28,
//     losses: 17,
//     breakEven: 0,
//     winRate: 62.22,
//     profitLoss: 385.25
//   },
//   ...
// ]
```

#### `getDirectionStats()` - BUY vs SELL analysis
```javascript
const directionStats = bot.getDirectionStats();
console.log(directionStats.BUY);
// {
//   direction: 'BUY',
//   totalTrades: 80,
//   wins: 52,
//   losses: 28,
//   winRate: 65.0,
//   profitLoss: 650.75
// }

console.log(directionStats.SELL);
// {
//   direction: 'SELL',
//   totalTrades: 70,
//   wins: 43,
//   losses: 27,
//   winRate: 61.43,
//   profitLoss: 599.75
// }
```

#### `getTradeHistorySummary()` - Summary string
```javascript
console.log(bot.getTradeHistorySummary());
// Output:
// 📊 Trade History Summary:
//    Total Trades: 150
//    Wins: 95 | Losses: 50 | Break Even: 5
//    Win Rate: 63.33%
//    Total P/L: +1250.75
//    Avg P/L per Trade: +8.34
//    Largest Win: +125.50
//    Largest Loss: -75.25
//    Max Consecutive Wins: 8
//    Max Consecutive Losses: 3
```

---

### Data Management

#### `closeTradeWithResult()` - Mark trade as closed
```javascript
// Close a specific trade
bot.closeTradeWithResult(
  'TRD-1234567890-abc123',  // tradeId
  'WIN',                     // result: 'WIN', 'LOSS', or 'BREAK_EVEN'
  25.50,                     // profitLoss
  1.7                        // profitLossPercent (optional)
);

// Mark as loss
bot.closeTradeWithResult(tradeId, 'LOSS', -15.75, -1.05);

// Mark as break-even
bot.closeTradeWithResult(tradeId, 'BREAK_EVEN', 0, 0);
```

#### `exportTradesJSON()` - Export as JSON
```javascript
const jsonString = bot.exportTradesJSON();
console.log(jsonString);
// Large JSON with all trades and stats

// Save to file
fetch('/api/export/trades', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: jsonString
});

// Or save locally
const blob = new Blob([jsonString], { type: 'application/json' });
const url = URL.createObjectURL(blob);
const link = document.createElement('a');
link.href = url;
link.download = `trades_${new Date().toISOString()}.json`;
link.click();
```

#### `exportTradesCSV()` - Export as CSV
```javascript
const csvString = bot.exportTradesCSV();
console.log(csvString);
// Trade ID,Timestamp,Direction,Symbol,Trade Size,Confidence,...
// TRD-123,2024-01-15T14:30:00Z,BUY,EUR/USD,3,0.85,...

// Save to file
const blob = new Blob([csvString], { type: 'text/csv' });
const url = URL.createObjectURL(blob);
const link = document.createElement('a');
link.href = url;
link.download = `trades_${new Date().toISOString()}.csv`;
link.click();
```

#### `importTradesJSON()` - Import from JSON
```javascript
const jsonString = '{"trades": [...], "stats": {...}}';
const success = bot.importTradesJSON(jsonString);
if (success) {
  console.log('✅ Trades imported');
} else {
  console.error('❌ Import failed');
}
```

#### `clearTradeHistory()` - Clear all trades
```javascript
const count = bot.clearTradeHistory();
console.log(`✅ Cleared ${count} trades`);
```

---

## Trade Object Structure

Here's what each trade record contains:

```javascript
{
  // Identifiers
  id: 'TRD-1234567890-abc123',              // Unique trade ID
  
  // Timing
  timestamp: '2024-01-15T14:30:00.000Z',   // When trade was created
  entryTime: '2024-01-15T14:30:05.123Z',   // When trade executed
  exitTime: '2024-01-15T14:35:00.456Z',    // When trade closed
  
  // Trade Details
  direction: 'BUY',                          // BUY or SELL
  symbol: 'EUR/USD',                         // Currency pair
  tradeSize: 3,                              // Size percentage
  confidence: 0.85,                          // Confidence 0-1
  accountType: 'demo',                       // demo or real
  
  // Status & Result
  status: 'closed',                          // pending, executed, closed, failed
  result: 'WIN',                             // WIN, LOSS, BREAK_EVEN
  profitLoss: 25.75,                        // Actual profit/loss amount
  profitLossPercent: 1.7,                   // Profit/loss percentage
  
  // Additional Info
  comments: 'Entry signal from pattern',    // Optional notes
  backendResponse: {...},                   // Backend response data
  error: null                                // Error message if failed
}
```

---

## Real-World Examples

### Example 1: Daily Performance Report

```javascript
// Get today's trades
const today = new Date();
today.setHours(0, 0, 0, 0);

const todayStats = bot.getPerformanceStats({
  startDate: today,
  endDate: new Date()
});

console.log(`📊 Today's Performance:`);
console.log(`   Trades: ${todayStats.totalTrades}`);
console.log(`   Win Rate: ${todayStats.winRate}%`);
console.log(`   Profit: ${todayStats.profitLoss > 0 ? '+' : ''}${todayStats.profitLoss}`);
console.log(`   Best Symbol: ${bot.getSymbolStats()[0].symbol}`);
```

### Example 2: Track Best Performing Symbol

```javascript
const symbolStats = bot.getSymbolStats();
const bestSymbol = symbolStats.reduce((prev, current) => 
  (prev.winRate > current.winRate) ? prev : current
);

console.log(`🏆 Best Performing Symbol:`);
console.log(`   Symbol: ${bestSymbol.symbol}`);
console.log(`   Win Rate: ${bestSymbol.winRate}%`);
console.log(`   Profit: ${bestSymbol.profitLoss}`);
```

### Example 3: Find High-Confidence Winners

```javascript
const highConfidenceWins = bot.filterTrades({
  status: 'closed',
  result: 'WIN',
  minConfidence: 0.8
});

console.log(`💎 High-Confidence Wins: ${highConfidenceWins.length}`);
highConfidenceWins.forEach(trade => {
  console.log(`   ${trade.symbol}: +${trade.profitLoss} (${(trade.confidence*100).toFixed(1)}%)`);
});
```

### Example 4: Analyze Losing Streak

```javascript
const closed = bot.getClosedTrades();
let maxLossStreak = 0;
let currentStreak = 0;

closed.forEach(trade => {
  if (trade.result === 'LOSS') {
    currentStreak++;
    maxLossStreak = Math.max(maxLossStreak, currentStreak);
  } else {
    currentStreak = 0;
  }
});

console.log(`📉 Longest Losing Streak: ${maxLossStreak} trades`);
```

### Example 5: Export Daily Summary

```javascript
const timestamp = new Date().toISOString().split('T')[0];
const stats = bot.getPerformanceStats();

const report = `
=== Trade Report: ${timestamp} ===
Total Trades: ${stats.totalTrades}
Wins: ${stats.totalWins} (${stats.winRate}%)
Losses: ${stats.totalLosses}
Total P/L: ${stats.profitLoss}

=== By Symbol ===
${bot.getSymbolStats()
  .map(s => `${s.symbol}: ${s.wins}W/${s.losses}L (${s.winRate}%)`)
  .join('\n')}

=== By Direction ===
BUY: ${bot.getDirectionStats().BUY.wins}W/${bot.getDirectionStats().BUY.losses}L
SELL: ${bot.getDirectionStats().SELL.wins}W/${bot.getDirectionStats().SELL.losses}L
`;

console.log(report);
```

---

## Persistence & Storage

### Browser Storage

The trade history is **automatically saved** to browser localStorage under the key `puppeteer_bot_trades`.

```javascript
// Manually check what's in storage
const stored = localStorage.getItem('puppeteer_bot_trades');
console.log(JSON.parse(stored));

// Or export it
const exported = bot.exportTradesJSON();
```

### Storage Limits

- Browser localStorage typically has a **5-10MB limit**
- Max 10,000 trades are kept in memory by default
- When limit reached, oldest trades are removed

### Persistent Features

✅ Trades persist across:
- Page refreshes
- Browser restarts
- Tab closures

❌ Trades are cleared on:
- Browser cache clear
- Incognito mode exit
- localStorage disabled
- Manual `clearTradeHistory()` call

---

## Debugging Tips

### Enable Detailed Logging

```javascript
// Trade history operations log to console automatically
// Watch browser console for messages like:
// [TradeHistoryManager] ✅ Trade logged: TRD-123 - BUY EUR/USD (executed)
// [TradeHistoryManager] 🔄 Trade updated: TRD-123 - Status: closed
// [TradeHistoryManager] 💾 Saved 150 trades to storage
```

### Check Trade History Size

```javascript
const diags = bot.getDiagnostics();
console.log(`Stored trades: ${diags.tradeHistorySize}`);
```

### Validate Trade Data

```javascript
const trades = bot.getTradeHistory();
trades.forEach(trade => {
  if (!trade.id || !trade.symbol || !trade.direction) {
    console.warn('Invalid trade:', trade);
  }
});
```

### Export for Backup

```javascript
// Weekly backup
const backup = bot.exportTradesJSON();
// Send to server or save locally
```

---

## Performance Tips

1. **Don't fetch all trades frequently** - Use filters instead
   ```javascript
   // ❌ Slow
   const allTrades = bot.getTradeHistory();
   const mySymbolTrades = allTrades.filter(t => t.symbol === 'EUR/USD');
   
   // ✅ Fast
   const mySymbolTrades = bot.filterTrades({ symbol: 'EUR/USD' });
   ```

2. **Limit date range queries** - Narrower ranges are faster
   ```javascript
   // ✅ Fast - specific date range
   const weekStats = bot.getPerformanceStats({
     startDate: new Date('2024-01-08'),
     endDate: new Date('2024-01-15')
   });
   
   // ❌ Slow - entire history
   const allStats = bot.getPerformanceStats();
   ```

3. **Cache expensive calculations**
   ```javascript
   // Calculate once, reuse
   const stats = bot.getPerformanceStats();
   const winRate1 = stats.winRate;
   const winRate2 = stats.winRate;  // Reuse, don't recalculate
   ```

---

## Troubleshooting

### "Trade history empty"

```javascript
const count = bot.getTradeHistory().length;
if (count === 0) {
  // Check if trades are being logged
  // Execute a test trade
  await bot.executeTrade('BUY', 'EUR/USD', 1, 30, 'demo');
  
  // Check again
  console.log('Trades after:', bot.getTradeHistory().length);
}
```

### "Storage not persisting"

```javascript
// Check if localStorage is available
if (typeof localStorage === 'undefined') {
  console.warn('localStorage not available - trades in-memory only');
}

// Disable persistence if needed
const bot = new PuppeteerBotClient(url, {
  // ... other options
});
// Check TradeHistoryManager options in code
```

### "Performance is slow"

```javascript
// Check if you have too many trades
const count = bot.getTradeHistory().length;
if (count > 5000) {
  // Consider exporting and clearing old trades
  const backup = bot.exportTradesJSON();
  // Send backup to server...
  bot.clearTradeHistory();
}
```

---

## Summary

Your Puppeteer bot now has **professional-grade trade tracking** with:

✅ Automatic logging on every trade  
✅ Persistent storage across sessions  
✅ Detailed performance analytics  
✅ Export/import capabilities  
✅ Advanced filtering and querying  
✅ Real-time statistics  

You can now:
- Track every trade precisely
- Analyze performance by symbol/direction
- Export reports for external analysis
- Debug failed trades
- Maintain backups
- Monitor win rates and streaks

**Next steps:**
1. Create a UI dashboard to visualize trade history
2. Set up automated daily reports
3. Export weekly/monthly summaries for analysis
4. Monitor performance metrics over time