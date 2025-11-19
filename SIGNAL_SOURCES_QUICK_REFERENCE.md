# 🚀 Puppeteer Bot Signal Sources - Quick Reference

## Three Signal Sources At A Glance

```
┌────────────────────┐    ┌────────────────────┐    ┌────────────────────┐
│ INFINITE MONITOR   │    │   IQCENT PANEL     │    │  TRUSTED SIGNALS   │
│  (AI Auto-Trade)   │    │ (Manual Trading)   │    │  (Advanced/Ext)    │
├────────────────────┤    ├────────────────────┤    ├────────────────────┤
│ ✅ Always running  │    │ 🎮 User controlled │    │ 🔐 Pre-built       │
│ 📊 Analyzes BTC,   │    │ 📈 Manual direction│    │ 📋 Full metadata   │
│    ETH, XRP, ADA   │    │ 🎯 Custom conf     │    │ ⏱️  Auto-expiring  │
│ ⏱️  Every 30 sec   │    │ 🖱️  Click to trade │    │ 🛡️  Risk-adjusted  │
│ 🎯 Min 65% conf    │    │ 💯 50%+ default    │    │ 🚀 Auto-execute   │
└────────────────────┘    └────────────────────┘    └────────────────────┘
         │                         │                         │
         └─────────────────────────┴─────────────────────────┘
                            ▼
            BotControlService Gateway
                   ↓
         http://localhost:3001/api/bot/signal
```

---

## 🚀 Signal Source 1: Infinite Monitor (AI Auto-Trading)

| Property | Value |
|----------|-------|
| **Component** | `InfiniteCapabilitiesMonitor.jsx` |
| **Event Name** | `'infinite-monitor-signal'` |
| **What it does** | Analyzes Kraken crypto symbols auto-generates BUY/SELL signals |
| **Symbols** | XXBTZUSD, XETHZUSD, XXRPZUSD, XADAZUSD, SOLZUSD |
| **Frequency** | Every 30 seconds (if enabled) |
| **Min Confidence** | 0.65 (65%) - configurable |
| **Converts to** | BTCUSD, ETHUSD, XRPUSD, ADAUSD, SOLUSD |
| **Status Toggle** | Checkbox in Infinite Monitor UI |
| **Auto-Execute** | ✅ Works if backend running |

### Signal Format:
```javascript
{
  symbol: "XXBTZUSD",
  direction: "BUY" | "SELL",
  strength: 0.75,
  confidence: 0.78,
  riskLevel: "MEDIUM",
  technicalScore: 0.82,
  sentimentScore: 0.65,
  timestamp: 1699564800000,
  analysisMetadata: { patterns: 5, regime: "UPTREND" }
}
```

### How to Enable:
1. Find "⚡ Infinite Monitor" component
2. Enable "Auto-Signal" toggle
3. Set confidence threshold (default 0.65)
4. Select currencies to monitor
5. Signals emit automatically every 30 seconds

### Debug in Console:
```javascript
// See all signals:
window.addEventListener('infinite-monitor-signal', e => {
  console.log('🚀 Signal:', e.detail);
});
```

---

## 🎮 Signal Source 2: IQCent Trading Panel (Manual)

| Property | Value |
|----------|-------|
| **Component** | `IQCentTradingPanel.jsx` |
| **Event Name** | `'iqcent-signal'` |
| **What it does** | User manually selects currency & clicks trade |
| **Symbols** | Any forex pair (BTCUSD, ETHUSD, GBPUSD, etc) |
| **Frequency** | On click |
| **Default Confidence** | 0.50 (50%) |
| **Duration** | 5 minutes (300 seconds) |
| **Account Type** | demo/live (configurable) |
| **Manual Override** | Full user control |

### Signal Format:
```javascript
{
  symbol: "BTCUSD",                    // User selected
  direction: "BUY" | "SELL",           // User selected
  confidence: 0.50,                    // Adjustable
  durationSeconds: 300,
  expiresAt: "2024-01-15T14:30:00Z",
  accountType: "demo",
  source: "iqcent-panel"
}
```

### How to Use:
1. Open "🎮 IQCent Trading Panel" tab
2. Click currency dropdown
3. Select direction (BUY/SELL)
4. Adjust confidence if desired
5. Click "Execute Trade" button
6. Signal sent to bot immediately

### Two Ways to Send Signals from IQCent:
- **Manual Selection** (lines 280-327): User picks symbol & direction
- **From History** (lines 340-358): User clicks past signal to retry

---

## 🔐 Signal Source 3: Trusted Signals (Advanced)

| Property | Value |
|----------|-------|
| **Component** | `TrustedSignalPanel.jsx` |
| **Event Name** | `'iqcent-signal'` (with wrapper) |
| **What it does** | Pre-built signal objects with full analysis |
| **Symbols** | Any pair |
| **Frequency** | Manual trigger |
| **Confidence Range** | 0-1 (configurable) |
| **Format** | `{ signal: {...} }` (backward compatible) |
| **Risk Assessment** | Yes, included in metadata |
| **Auto-Expiring** | Yes, timestamp-based |

### Signal Format:
```javascript
{
  signal: {
    symbol: "ETHUSD",
    direction: "BUY",
    confidence: 0.72,
    durationSeconds: 600,
    expiresAt: "2024-01-15T14:30:00Z",
    accountType: "demo",
    riskLevel: "LOW",
    analysisType: "TECHNICAL",
    // ... other metadata
  }
}
```

### Backward Compatibility:
BotControlService automatically handles both formats:
```javascript
// Format 1: Direct (IQCent)
{ symbol: "BTC", direction: "BUY", ... }

// Format 2: Wrapped (TrustedSignal)  
{ signal: { symbol: "BTC", direction: "BUY", ... } }

// Both work! ✅
```

---

## 🔄 Signal Processing Pipeline

```
SIGNAL SOURCE
    ↓
window.dispatchEvent('*-signal')
    ↓
BotControlService.setupEventListeners()
    ├─ window.addEventListener('infinite-monitor-signal', ...)
    ├─ window.addEventListener('iqcent-signal', ...)
    └─ window.addEventListener('bot-control', ...)
    ↓
handleInfiniteMonitorSignal() OR handleIQCentSignal()
    ├─ Validate signal (symbol, direction required)
    ├─ Check bot initialized (init if needed)
    ├─ Convert symbols (Kraken→IQCent if needed)
    └─ Log signal details
    ↓
POST http://localhost:3001/api/bot/signal
    ├─ symbol, direction, confidence, duration
    ├─ expiresAt, accountType, metadata
    └─ Request timeout: 30 seconds
    ↓
Backend Response
    ├─ ✅ 200 OK: Signal queued
    ├─ ❌ Error: Logged & notified
    └─ ⏸️  No response: Timeout error
```

---

## 🔄 Symbol Conversion (Infinite Monitor → IQCent)

When Infinite Monitor sends signals, symbols are auto-converted:

| Kraken Symbol | → | IQCent Symbol |
|---------------|---|---------------|
| XXBTZUSD | → | BTCUSD |
| XETHZUSD | → | ETHUSD |
| XXRPZUSD | → | XRPUSD |
| XADAZUSD | → | ADAUSD |
| SOLZUSD | → | SOLUSD |

**Location:** `BotControlService.js` lines 387-398

---

## 🎯 Which Source Should I Use?

### Use **Infinite Monitor** If You Want:
- ✅ Fully automated trading 24/7
- ✅ AI-powered signals with technical analysis
- ✅ Confidence-based filtering (skip low-confidence trades)
- ✅ "Set and forget" approach
- ⚠️ Requires crypto API key for Kraken data

### Use **IQCent Panel** If You Want:
- ✅ Manual control over each trade
- ✅ Instant execution with custom confidence
- ✅ Flexibility in symbol selection
- ✅ Testing & learning mode
- ✅ One-click trading

### Use **Trusted Signals** If You Want:
- ✅ External signal integration
- ✅ Pre-validated, risk-assessed signals
- ✅ Programmatic signal generation
- ✅ Advanced metadata tracking
- ✅ Integration with other systems

---

## 🧪 Testing Signals

### 1. Check Console Logs
Open DevTools (F12) → Console, look for:
```
🎯 [LISTENER] infinite-monitor-signal event caught
🚀 [BotControlService] Infinite Monitor Signal Received
   Symbol: XXBTZUSD
   Direction: BUY
   Confidence: 78%
📤 Sending signal to backend...
✅ Signal sent to backend successfully!
```

### 2. Listen to All Signals
```javascript
// Paste in console while trading:
window.addEventListener('infinite-monitor-signal', e => {
  console.log('🚀 INFINITE MONITOR:', e.detail);
});

window.addEventListener('iqcent-signal', e => {
  console.log('📊 IQCENT:', e.detail);
});

window.addEventListener('bot-service-event', e => {
  console.log('🤖 BOT SERVICE:', e.detail);
});
```

### 3. Check Backend Connection
```
Network Tab (F12) → filter 'signal'
Look for: POST http://localhost:3001/api/bot/signal
Status should be: ✅ 200 (success)
```

### 4. Verify Bot Initialized
Check console for:
```
✅ [BotControlService] Bot already initialized and enabled!
```

If not initialized, you'll see:
```
⚠️  Bot not initialized. Starting bot...
```

---

## 🚨 Troubleshooting

### Signal Sent But No Trade Executed
1. ✅ Check backend is running: `http://localhost:3001/`
2. ✅ Check bot is initialized: Console should show "Bot enabled"
3. ✅ Check confidence meets threshold (>0.65 for auto-signals)
4. ✅ Check symbol is correct (should be IQCent format)

### "Failed to connect to backend" Error
- Backend server not running on port 3001
- Start backend: `npm run bot` (or check startup instructions)

### Signal "No trading opportunity" Message
- Infinite Monitor confidence too low
- Increase threshold or wait for stronger signal
- Check technical indicators in Monitor UI

### Symbol Conversion Not Working
- Only happens for Infinite Monitor signals
- IQCent & Trusted Signals use symbols as-is
- Conversion table at lines 387-398 of BotControlService.js

---

## 📊 Signal Configuration Values

| Config | Default | Range | Location |
|--------|---------|-------|----------|
| Infinite Monitor Threshold | 0.65 | 0-1 | InfiniteCapabilitiesMonitor.jsx:109 |
| IQCent Confidence | 0.50 | 0-1 | IQCentTradingPanel.jsx |
| Signal Duration | 300s (5min) | Any | BotControlService.js:282 |
| Backend URL | localhost:3001 | Any | BotControlService.js:275 |
| Confidence Threshold | 0.65 | 0-1 | InfiniteCapabilitiesMonitor.jsx:109 |
| Analysis Interval | 30s | Any | InfiniteCapabilitiesMonitor.jsx:294 |

---

## 🎓 How Signals Flow

```
Step 1️⃣  Source generates signal
           (AI analysis, user click, or external)

Step 2️⃣  window.dispatchEvent('signal-event')
           (Signal broadcast to all listeners)

Step 3️⃣  BotControlService listener catches it
           (setupEventListeners() registered globally)

Step 4️⃣  handleSignal() method processes it
           (Validation, symbol conversion, etc)

Step 5️⃣  POST /api/bot/signal to backend
           (Backend queues & executes trade)

Step 6️⃣  notifyListeners() with result
           (UI updated with status/result)

Step 7️⃣  Trade executed in browser
           (Puppeteer bot clicks buttons in IQCent)
```

---

## 💡 Pro Tips

1. **Combine Sources:** Run Infinite Monitor + manually override with IQCent when needed
2. **Confidence Filtering:** Set threshold high (0.75+) for quality signals
3. **Monitor Duration:** Longer durations (600s) give more time to execute
4. **Backend Logs:** Check `/api/logs` endpoint for backend signal history
5. **Signal History:** IQCent Panel shows all past signals - click to retry
6. **Auto-Expiring:** Signals that expire are skipped by bot
7. **Symbol Validation:** Always use correct symbol format for your source

---

## 📞 Get Help

- **Logs:** DevTools Console (F12) → filter by "[BotControlService]"
- **Network:** DevTools Network tab → POST to /api/bot/signal
- **Status:** Check console for initialization messages
- **Errors:** Look for red ❌ errors with "BotControlService"

---

**Last Updated:** 2024  
**Files:** 
- `BotControlService.js` (signal processing)
- `InfiniteCapabilitiesMonitor.jsx` (AI signals)
- `IQCentTradingPanel.jsx` (manual signals)
- `TrustedSignalPanel.jsx` (advanced signals)