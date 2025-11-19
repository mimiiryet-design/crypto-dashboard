# 🎯 Real-Time Signal Execution Monitor Guide

## Overview

The **Signal Execution Monitor** allows you to see signals getting executed in **real-time** with detailed metrics, execution times, and statistics.

---

## 🌐 Access the Monitor

### Option 1: Live Dashboard (HTML)
Open in your browser:
```
http://localhost:3002/api/fast/monitor
```

**Features:**
- 🔴 Live indicator showing server is running
- 📊 Real-time stats (uptime, signals, trades, execution rate)
- 📍 Signals received (with confidence, status, timestamp)
- ✅ Trades executed (with execution time in milliseconds)
- 🔄 Auto-refreshes every 2 seconds

---

## 📊 API Endpoints

### 1. **Get Signals** (JSON)
```bash
GET http://localhost:3002/api/fast/monitor/signals
```

**Response:**
```json
{
  "success": true,
  "count": 5,
  "signals": [
    {
      "id": "sig-1234567890-abc123",
      "timestamp": "2024-01-15T10:30:45.123Z",
      "symbol": "BTCUSDT",
      "direction": "buy",
      "confidence": 0.85,
      "tradeSize": 3,
      "status": "executed",
      "executedAt": "2024-01-15T10:30:45.200Z"
    }
  ],
  "stats": {
    "uptime": "45s",
    "signalsReceived": 5,
    "tradesExecuted": 5,
    "executionRate": "100%",
    "averageExecutionTime": "95ms"
  }
}
```

**Query Parameters:**
- `limit=10` - Get only last 10 signals

Example:
```bash
GET http://localhost:3002/api/fast/monitor/signals?limit=5
```

---

### 2. **Get Executed Trades** (JSON)
```bash
GET http://localhost:3002/api/fast/monitor/trades
```

**Response:**
```json
{
  "success": true,
  "count": 3,
  "trades": [
    {
      "id": "sig-1234567890-abc123",
      "timestamp": "2024-01-15T10:30:45.200Z",
      "symbol": "BTCUSDT",
      "direction": "buy",
      "executionTime": 87,
      "mode": "TEST",
      "type": "TRADE_EXECUTED",
      "status": "executed"
    }
  ],
  "stats": {
    "uptime": "45s",
    "signalsReceived": 5,
    "tradesExecuted": 3,
    "executionRate": "60%",
    "averageExecutionTime": "95ms"
  }
}
```

---

### 3. **Get Monitor Stats**
```bash
GET http://localhost:3002/api/fast/monitor/stats
```

**Response:**
```json
{
  "success": true,
  "stats": {
    "uptime": "2m 15s",
    "signalsReceived": 12,
    "tradesExecuted": 10,
    "executionRate": "83%",
    "averageExecutionTime": "102ms"
  },
  "signalCount": 12,
  "tradeCount": 10
}
```

---

### 4. **Clear History**
```bash
POST http://localhost:3002/api/fast/monitor/clear
```

**Response:**
```json
{
  "success": true,
  "message": "Monitor history cleared"
}
```

---

## 🧪 Testing the Monitor

### Step 1: Start the Server (if not already running)
```powershell
cd f:\crypto-dashboard\backend
node server-fast.js
```

### Step 2: Enable Trading Mode
```powershell
$body = @{ } | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:3002/api/fast/bot/enable" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body `
  -UseBasicParsing
```

### Step 3: Send Test Signals
```powershell
# Test Signal 1: BTC Buy
$body = @{
    direction = "buy"
    symbol = "BTCUSDT"
    tradeSize = 3
    confidence = 0.9
} | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:3002/api/fast/bot/trade" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body `
  -UseBasicParsing | Select-Object -ExpandProperty Content | ConvertFrom-Json | Format-List

# Test Signal 2: ETH Sell
$body = @{
    direction = "sell"
    symbol = "ETHUSDT"
    tradeSize = 2
    confidence = 0.75
} | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:3002/api/fast/bot/trade" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body `
  -UseBasicParsing | Select-Object -ExpandProperty Content | ConvertFrom-Json | Format-List
```

### Step 4: View Live Monitor
Open in browser:
```
http://localhost:3002/api/fast/monitor
```

Watch the dashboard update in real-time! ✨

---

## 📈 Understanding the Metrics

### **Uptime**
How long the monitor has been running
- Format: `Xs`, `Xm XXs`, `Xh XXm`

### **Signals Received**
Total number of trading signals received
- Includes pending and executed signals
- Does not clear until monitor is restarted or manually cleared

### **Trades Executed**
Total number of trades that completed execution
- Only counts successful trade executions
- May be less than signals if some are still pending

### **Execution Rate**
Percentage of signals that have been executed
- Formula: `(Trades Executed / Signals Received) × 100%`
- 100% = All signals executed
- <100% = Some signals pending or failed

### **Average Execution Time**
Average time (in milliseconds) from signal to trade execution
- Includes network latency, validation, and execution
- In TEST MODE: 50-150ms (simulated)
- In REAL MODE: Depends on API response time

---

## 🎬 Real-Time Flow

Here's what happens when you send a signal:

```
1. Signal arrives at /api/fast/bot/trade
   ↓
2. Signal logged to monitor (📍 SIGNAL_RECEIVED)
   ├─ Symbol: BTCUSDT
   ├─ Direction: buy
   ├─ Confidence: 0.9
   └─ Status: pending
   ↓
3. Trade execution begins
   ├─ Validation
   ├─ API request
   └─ Execution (50-150ms in TEST MODE)
   ↓
4. Trade execution logged (✅ TRADE_EXECUTED)
   ├─ Execution Time: 87ms
   ├─ Mode: TEST or REAL
   └─ Status: executed
   ↓
5. Signal status updated to "executed"
   ↓
6. Response sent back with signalId
   ↓
7. Monitor displays updated stats and history
```

---

## 🔍 Troubleshooting

### Q: Monitor shows "No signals yet"
**A:** You need to send a signal first using the `/api/fast/bot/trade` endpoint

### Q: Execution rate shows 0%
**A:** Wait a moment - trades take 50-150ms to complete. Refresh the page.

### Q: I want to see signals from before the monitor started
**A:** Monitor keeps history from server startup. To preserve history across server restarts, you'll need to persist to a database.

### Q: How do I integrate this with my dashboard?
**See below:** Dashboard Integration section

---

## 🔗 Dashboard Integration

You can integrate the monitor into your dashboard components:

### Display Live Stats
```javascript
async function getStats() {
  const response = await fetch('http://localhost:3002/api/fast/monitor/stats');
  const data = await response.json();
  
  console.log('Uptime:', data.stats.uptime);
  console.log('Signals:', data.stats.signalsReceived);
  console.log('Trades:', data.stats.tradesExecuted);
  console.log('Execution Rate:', data.stats.executionRate);
}
```

### Display Recent Signals
```javascript
async function getRecentSignals(limit = 10) {
  const response = await fetch(
    `http://localhost:3002/api/fast/monitor/signals?limit=${limit}`
  );
  const data = await response.json();
  
  data.signals.forEach(signal => {
    console.log(
      `[${signal.timestamp}] ${signal.symbol} - ${signal.direction} (${signal.status})`
    );
  });
}
```

### Display Recent Trades
```javascript
async function getRecentTrades(limit = 10) {
  const response = await fetch(
    `http://localhost:3002/api/fast/monitor/trades?limit=${limit}`
  );
  const data = await response.json();
  
  data.trades.forEach(trade => {
    console.log(
      `✅ ${trade.symbol} - ${trade.direction} (${trade.executionTime}ms)`
    );
  });
}
```

---

## 💡 Advanced Usage

### Monitor Only Recent Signals
```bash
# Get only last 5 signals
curl http://localhost:3002/api/fast/monitor/signals?limit=5

# Get only last 3 trades
curl http://localhost:3002/api/fast/monitor/trades?limit=3
```

### Polling for New Trades (Every 2 seconds)
```javascript
setInterval(async () => {
  const response = await fetch('http://localhost:3002/api/fast/monitor/stats');
  const data = await response.json();
  
  // Update UI with latest stats
  updateDashboard(data.stats);
}, 2000);
```

### Export Signal History to JSON
```bash
Invoke-WebRequest -Uri "http://localhost:3002/api/fast/monitor/signals" `
  -UseBasicParsing | Select-Object -ExpandProperty Content | Out-File signals.json
```

---

## 📊 What's Being Tracked

### Per-Signal Information
- ✅ Signal ID (unique)
- ✅ Timestamp received
- ✅ Symbol (BTCUSDT, ETHUSDT, etc)
- ✅ Direction (buy/sell)
- ✅ Confidence level
- ✅ Trade size
- ✅ Current status (pending/executed)
- ✅ Execution timestamp (if executed)

### Per-Trade Information
- ✅ Trade ID (matches signal ID)
- ✅ Timestamp executed
- ✅ Execution time in milliseconds
- ✅ Mode (TEST or REAL)
- ✅ Symbol traded
- ✅ Direction (buy/sell)

### Overall Statistics
- ✅ Server uptime
- ✅ Total signals received
- ✅ Total trades executed
- ✅ Execution rate percentage
- ✅ Average execution time

---

## 🚀 Performance Characteristics

| Metric | Value |
|--------|-------|
| **Signal Reception Latency** | <1ms |
| **Trade Execution Time (TEST MODE)** | 50-150ms |
| **Trade Execution Time (REAL MODE)** | 100-500ms (varies by API) |
| **Monitor Dashboard Update** | Every 2 seconds (auto-refresh) |
| **Maximum Concurrent Trades** | 100+ |
| **Signal History Retained** | 50 most recent |

---

## 🔐 Security Notes

**Current Status:** Monitor is accessible locally on port 3002

**For Production:** Consider:
- ✅ Restricting access to authenticated users
- ✅ Adding CORS restrictions
- ✅ Implementing rate limiting
- ✅ Using HTTPS for remote access
- ✅ Adding authentication tokens

---

## ✨ Next Steps

1. **View Monitor Dashboard:**
   ```
   http://localhost:3002/api/fast/monitor
   ```

2. **Send Test Signals:**
   See "Testing the Monitor" section above

3. **Integrate with Dashboard:**
   Use the JSON endpoints to display signals and trades in your React components

4. **Monitor Performance:**
   Track execution times to optimize trading strategies

---

## 🆘 Support

For issues with:
- **Server not responding:** Check if `node server-fast.js` is running
- **No signals appearing:** Verify signals are being sent to `/api/fast/bot/trade`
- **High execution times:** May indicate network issues or API delays
- **Monitor won't load:** Try clearing browser cache and hard refresh (Ctrl+Shift+R)

---

**Happy Trading! 🚀**