# 🤖 Puppeteer Bot - Signal Sources Map

## Overview
Your AI Puppeteer bot receives trading signals from **3 primary sources**, all flowing through the **BotControlService** gateway:

```
┌─────────────────────────────────────────────────────────────────┐
│                    SIGNAL SOURCES DIAGRAM                         │
└─────────────────────────────────────────────────────────────────┘

SOURCE 1: INFINITE MONITOR                   SOURCE 2: IQCENT PANEL              SOURCE 3: TRUSTED SIGNALS
    (Auto-Generated AI)                      (Manual Trading UI)                 (External/Advanced)
        │                                            │                                  │
        │ Analyzes Kraken symbols                   │ User clicks trade buttons         │ Pre-built signal objects
        │ BTC, ETH, XRP, ADA, SOL                  │ Emits: BTCUSD, ETHUSD, etc       │ Comprehensive metadata
        │ Runs every 30 seconds                    │ Manual control + threshold        │ Risk-adjusted signals
        │ Confidence: 0.65+ (configurable)         │ Confidence: 0.5+ (default)       │ Expires after timeout
        │                                            │                                  │
        └──────────────────┬───────────────────────┴──────────────────┬──────────────┘
                           │                                          │
                    window.dispatchEvent                      window.dispatchEvent
                    'infinite-monitor-signal'                 'iqcent-signal'
                           │                                          │
                           └──────────────────┬───────────────────────┘
                                              ▼
                        ┌─────────────────────────────────────┐
                        │   BotControlService Listeners        │
                        │   (src/services/BotControlService)  │
                        └─────────────────────────────────────┘
                                              │
                                    (SIGNAL PROCESSING)
                                              │
                                  ┌───────────┴──────────┐
                                  │                      │
                        ┌─────────────────────┐  ┌──────────────────┐
                        │ Validate Signal     │  │ Convert Symbols  │
                        │ Check bot status    │  │ Crypto → Forex   │
                        │ Handle errors       │  │ XXBTZUSD→BTCUSD  │
                        └─────────────────────┘  └──────────────────┘
                                  │                      │
                                  └──────────┬───────────┘
                                             ▼
                        ┌─────────────────────────────────────┐
                        │  Backend Puppeteer Bot API           │
                        │  POST /api/bot/signal                │
                        │  http://localhost:3001/api/bot/signal│
                        └─────────────────────────────────────┘
                                             │
                                    (EXECUTION)
                                             │
                        ┌────────────────────────────────────┐
                        │ Puppeteer Bot Process               │
                        │ - Launches browser                  │
                        │ - Navigates to IQCent              │
                        │ - Clicks buttons                    │
                        │ - Executes trade                    │
                        └────────────────────────────────────┘
```

---

## 📊 **SIGNAL SOURCE #1: Infinite Capabilities Monitor**

**Type:** Auto-Generated AI Analysis  
**Component:** `src/components/InfiniteCapabilitiesMonitor.jsx`  
**Frequency:** Every 30 seconds (debounced)  
**Event Name:** `'infinite-monitor-signal'`

### How it Works:
1. Monitors 1+ Kraken crypto symbols (XXBTZUSD, XETHZUSD, etc.)
2. Analyzes using UniversalMarketAnalysisEngine:
   - Technical indicators
   - Sentiment analysis
   - Pattern recognition
   - Price predictions
3. Auto-emits signal if confidence > 65% (configurable)

### Signal Structure:
```javascript
{
  symbol: "XXBTZUSD",              // Kraken symbol
  direction: "BUY" | "SELL",       // Trade direction
  strength: 0.75,                  // 0-1 (75%)
  confidence: 0.78,                // 0-1 (78%)
  timestamp: 1699564800000,        // When signal generated
  riskLevel: "MEDIUM",             // Risk assessment
  technicalScore: 0.82,            // Technical strength
  sentimentScore: 0.65,            // Sentiment strength
  analysisMetadata: {
    patterns: 5,                   // # patterns detected
    regime: "UPTREND"              // Market regime
  }
}
```

### Conversion to IQCent:
```
XXBTZUSD → BTCUSD
XETHZUSD → ETHUSD
XXRPZUSD → XRPUSD
XADAZUSD → ADAUSD
SOLZUSD  → SOLUSD
```

### Configuration (InfiniteCapabilitiesMonitor.jsx, lines 108-109):
```javascript
const [autoSignalEnabled, setAutoSignalEnabled] = useState(false);
const [confidenceThreshold, setConfidenceThreshold] = useState(0.65);
```

---

## 🎮 **SIGNAL SOURCE #2: IQCent Trading Panel**

**Type:** Manual User Trading  
**Component:** `src/components/IQCentTradingPanel.jsx`  
**Frequency:** On user click/interaction  
**Event Name:** `'iqcent-signal'`

### How it Works:
1. User selects currency/direction in UI
2. Optionally sets confidence (default: 0.5)
3. Clicks "Execute Trade" button
4. Signal emitted to bot for trading

### Signal Structure:
```javascript
{
  symbol: "BTCUSD",                // IQCent symbol
  direction: "BUY" | "SELL",       // User selected
  confidence: 0.50,                // User confidence
  durationSeconds: 300,            // 5 min default
  expiresAt: "2024-01-15T...",    // Expiration time
  accountType: "demo"              // Account type
}
```

### Two Signal Emission Points:
1. **Manual Currency Selection** (IQCentTradingPanel.jsx:280-327)
   - User selects currency from dropdown
   - Clicks "Execute Trade"
   - Signal emits with custom direction

2. **From Signal History** (IQCentTradingPanel.jsx:340-358)
   - User clicks on past signal in history
   - Resends signal to bot
   - Useful for retrying trades

---

## 🔐 **SIGNAL SOURCE #3: Trusted Signal Panel**

**Type:** External/Advanced Signals  
**Component:** `src/components/TrustedSignalPanel.jsx`  
**Frequency:** Manual/programmatic  
**Event Name:** `'iqcent-signal'`

### How it Works:
1. Pre-built signal objects with full metadata
2. Includes risk assessment & validation
3. Can be triggered programmatically
4. Wrapped in `detail.signal` for backward compatibility

### Signal Structure:
```javascript
{
  signal: {
    symbol: "ETHUSD",
    direction: "BUY",
    confidence: 0.72,
    durationSeconds: 600,
    expiresAt: "2024-01-15T...",
    accountType: "demo",
    // Extended metadata
    riskLevel: "LOW",
    analysisType: "TECHNICAL",
    // ... additional fields
  }
}
```

### Backward Compatibility:
```javascript
// Format 1: Direct signal
{ symbol: "BTC", direction: "BUY", ... }

// Format 2: Wrapped signal (TrustedSignalPanel)
{ signal: { symbol: "BTC", direction: "BUY", ... } }

// BotControlService handles both ✅
```

---

## 🔄 **BotControlService Signal Processing Pipeline**

**File:** `src/services/BotControlService.js`

### Step 1: Event Listeners Setup (Lines 20-54)
```javascript
// Three listeners registered on startup:
window.addEventListener('bot-control', handleBotControl);           // Start/Stop bot
window.addEventListener('iqcent-signal', handleIQCentSignal);       // IQCent + TrustedSignal
window.addEventListener('infinite-monitor-signal', handleInfiniteMonitorSignal);
```

### Step 2: Signal Validation
Each signal handler validates:
- ✅ Required fields present (symbol, direction)
- ✅ Valid confidence value
- ✅ Proper signal structure
- ❌ Rejects malformed signals

### Step 3: Symbol Conversion (for Infinite Monitor)
```javascript
const cryptoToForex = {
  'XXBTZUSD': 'BTCUSD',
  'XETHZUSD': 'ETHUSD',
  'XXRPZUSD': 'XRPUSD',
  'XADAZUSD': 'ADAUSD',
  'SOLZUSD': 'SOLUSD'
};
```

### Step 4: Bot Initialization Check
```javascript
if (!this.isInitialized) {
  console.log('⚠️  Bot not initialized. Starting bot...');
  await this.startBot();
  await new Promise(resolve => setTimeout(resolve, 2000)); // Wait for startup
}
```

### Step 5: Backend API Call
```javascript
POST http://localhost:3001/api/bot/signal
{
  symbol: "BTCUSD",
  direction: "BUY",
  confidence: 0.65,
  durationSeconds: 300,
  expiresAt: "2024-01-15T14:30:00Z",
  accountType: "demo",
  metadata: { ... }
}
```

### Step 6: Response Handling
- ✅ Success: Log & notify listeners
- ❌ Error: Catch, log, notify with error details
- ⚠️  Backend offline: Error mentions port 3001

---

## 🧠 **Signal Priority & Conflict Resolution**

**What if multiple signals arrive simultaneously?**

All three signal sources feed into the same `BotControlService` listener. They are processed **sequentially**:

1. **Validation Phase** - Check signal integrity
2. **Initialization Phase** - Ensure bot is ready
3. **Conversion Phase** - Normalize symbols if needed
4. **Execution Phase** - Send to backend API
5. **Notification Phase** - Broadcast to listeners

**Priority:** First signal processed = first trade executed  
**Queuing:** Backend handles queueing (not frontend)

---

## 📋 **Signal Lifecycle**

```
User/System Action
        ↓
Signal Event Generated
        ↓
window.dispatchEvent('*-signal')
        ↓
BotControlService Listener Triggered
        ↓
Validate Signal Structure
        ↓
Is Bot Initialized?
    ├─ NO  → Initialize bot (calls /api/bot/init)
    └─ YES → Proceed
        ↓
Convert Symbol (if Kraken → IQCent)
        ↓
POST to /api/bot/signal
        ↓
Backend Response
    ├─ ✅ SUCCESS → Log & notify listeners
    ├─ ❌ ERROR   → Log error & notify
    └─ ⏸️  TIMEOUT → Retry or fail
```

---

## 🔍 **Debugging Signal Sources**

### To see ALL signals in console:
```javascript
// Add to browser console while trading:
window.addEventListener('infinite-monitor-signal', (e) => {
  console.log('🚀 INFINITE MONITOR SIGNAL:', e.detail);
});

window.addEventListener('iqcent-signal', (e) => {
  console.log('📊 IQCENT SIGNAL:', e.detail);
});

window.addEventListener('bot-service-event', (e) => {
  console.log('🤖 BOT SERVICE EVENT:', e.detail);
});
```

### Check BotControlService logs:
Open browser DevTools (F12) → Console → Filter by `[BotControlService]`

Example output:
```
🎯 [LISTENER] infinite-monitor-signal event caught
🚀 [BotControlService] Infinite Monitor Signal Received
   Symbol: XXBTZUSD
   Direction: BUY
   Confidence: 78%
   Strength: 75%
🚀 Sending signal to backend...
📤 Request body: {...}
✅ Signal sent to backend successfully!
```

---

## 🚨 **Troubleshooting Signal Issues**

### Signal not being received?
1. Check `autoSignalEnabled` state in Infinite Monitor UI
2. Verify confidence > configured threshold
3. Check `confidence: 0.65+` for auto-signals
4. Review console for validation errors

### Bot not responding to signals?
1. Is backend running? `http://localhost:3001/api/health`
2. Is bot initialized? Check for `/api/bot/init` call
3. Check `/api/bot/signal` response in Network tab
4. Review backend logs at `http://localhost:3001/logs`

### Symbol mismatch?
- Infinite Monitor: Uses Kraken symbols (XXBTZUSD)
- IQCent Panel: Uses forex symbols (BTCUSD)
- BotControlService: Converts automatically ✅

---

## 📡 **Advanced: Adding Custom Signal Source**

To add a 4th signal source:

```javascript
// 1. In your component, emit signal:
const signal = {
  symbol: "BTCUSD",
  direction: "BUY",
  confidence: 0.70,
  durationSeconds: 300,
  expiresAt: new Date(Date.now() + 5*60000).toISOString(),
  accountType: "demo"
};

const event = new CustomEvent('iqcent-signal', { detail: signal });
window.dispatchEvent(event);

// 2. BotControlService already listens for 'iqcent-signal' ✅
// 3. Signal flows to bot automatically!
```

---

## 📊 **Current Configuration**

| Setting | Value | Source |
|---------|-------|--------|
| Infinite Monitor Enabled | ❓ Check UI | InfiniteCapabilitiesMonitor.jsx:108 |
| Auto-Signal Threshold | 0.65 (65%) | InfiniteCapabilitiesMonitor.jsx:109 |
| Analysis Interval | 30 seconds | InfiniteCapabilitiesMonitor.jsx:294 |
| IQCent Default Confidence | 0.50 (50%) | IQCentTradingPanel.jsx:~280 |
| Signal Expiration | 5 minutes | BotControlService.js:282, 408 |
| Backend API | http://localhost:3001 | BotControlService.js:275, 401 |

---

## 🎯 **Summary**

Your Puppeteer bot gets signals from **3 sources**:

1. **🚀 Infinite Monitor** (Auto-AI)
   - Analyzes crypto markets 24/7
   - Emits signals when confidence > 65%
   - Converts Kraken→IQCent symbols

2. **🎮 IQCent Panel** (Manual)
   - User clicks to trade
   - Full control over direction/confidence
   - Instant execution

3. **🔐 Trusted Signals** (Advanced)
   - External/programmatic signals
   - Full metadata support
   - Pre-validated signals

All flow through **BotControlService** → **Backend API** → **Puppeteer Bot**

💡 **Tip:** Monitor DevTools console during trading to see signal flow in real-time!