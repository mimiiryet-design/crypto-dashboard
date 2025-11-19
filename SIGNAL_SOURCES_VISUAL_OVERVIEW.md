# 🎯 Puppeteer Bot Signal Sources - Visual Overview

## Quick Overview

Your AI Puppeteer bot gets trading signals from **3 sources**:

```
     🚀 INFINITE MONITOR           🎮 IQCENT PANEL          🔐 TRUSTED SIGNALS
     (Auto AI Trading)             (Manual Trading)         (Advanced/External)
           ↓                               ↓                         ↓
    Analyzes Markets              User clicks Trade         Pre-built Signals
    BTC, ETH, XRP, ADA            Picks Currency/Dir        Full Metadata
    Every 30 seconds              Instant Execution         Risk-Adjusted
    65% confidence min            50% confidence default    Programmatic
           ↓                               ↓                         ↓
    ┌──────────────────────────────────────────────────────────────┐
    │         window.dispatchEvent('signal-event')                 │
    └──────────────────────────────────────────────────────────────┘
                                   ↓
                   ┌───────────────────────────────┐
                   │   BotControlService.js        │
                   │   (Global Event Gateway)      │
                   └───────────────────────────────┘
                                   ↓
         ┌─────────────────────────────────────────┐
         │  Validate → Convert → Initialize Bot    │
         │  Check config → POST to Backend API     │
         └─────────────────────────────────────────┘
                                   ↓
             POST http://localhost:3001/api/bot/signal
                                   ↓
                  ┌──────────────────────────────┐
                  │  Backend Puppeteer Bot        │
                  │  - Launch Browser            │
                  │  - Open IQCent               │
                  │  - Execute Trade             │
                  └──────────────────────────────┘
```

---

## 📊 Source Comparison Matrix

```
┌─────────────────────┬──────────────────┬──────────────────┬──────────────────┐
│ Feature             │ Infinite Monitor │ IQCent Panel     │ Trusted Signals  │
├─────────────────────┼──────────────────┼──────────────────┼──────────────────┤
│ Type                │ Auto AI          │ Manual User      │ External/Prog    │
│ Component           │ InfiniteMonitor  │ IQCentTrading    │ TrustedSignal    │
│ Event Name          │ infinite-monitor │ iqcent-signal    │ iqcent-signal    │
│                     │ -signal          │                  │ (wrapped)        │
├─────────────────────┼──────────────────┼──────────────────┼──────────────────┤
│ How Triggered       │ Every 30 sec     │ User clicks      │ Programmatic     │
│ Symbols             │ Kraken (Crypto)  │ IQCent (Forex)   │ Any format       │
│ Min Confidence      │ 0.65 (65%)       │ 0.50 (50%)       │ Configurable     │
│ Signal Duration     │ N/A              │ 300 sec (5 min)  │ Configurable     │
│ Requires User       │ ❌ No            │ ✅ Yes           │ ❌ No            │
│ Full Metadata       │ ✅ Yes           │ ⚠️ Basic         │ ✅ Yes           │
├─────────────────────┼──────────────────┼──────────────────┼──────────────────┤
│ Symbol Conversion   │ ✅ Auto (Kraken  │ ❌ None needed   │ ❌ None needed   │
│                     │ →IQCent)         │                  │                  │
│ Risk Assessment     │ ✅ Yes (AI)      │ ⚠️ Manual        │ ✅ Yes           │
│ Technical Analysis  │ ✅ Yes           │ ❌ No            │ ⚠️ Optional      │
│ Sentiment Analysis  │ ✅ Yes           │ ❌ No            │ ⚠️ Optional      │
├─────────────────────┼──────────────────┼──────────────────┼──────────────────┤
│ Use When You Want   │ 24/7 automation  │ Full control     │ Integration w/   │
│                     │ & hands-off      │ & flexibility    │ other systems    │
├─────────────────────┼──────────────────┼──────────────────┼──────────────────┤
│ Best For            │ Experienced      │ Learning/Testing │ Advanced/API     │
│                     │ traders          │ & Manual control │ integration      │
└─────────────────────┴──────────────────┴──────────────────┴──────────────────┘
```

---

## 🔄 Signal Processing Pipeline

```
STEP 1: SIGNAL GENERATION
┌────────────────────────────────────────────────┐
│ Choose Your Signal Source:                      │
│                                                 │
│ 1️⃣  Auto-AI: Infinite Monitor analyzes markets│
│ 2️⃣  Manual: IQCent Panel user clicks trade    │
│ 3️⃣  External: TrustedSignal API call          │
└────────────────────────────────────────────────┘
        ↓
STEP 2: EVENT DISPATCH
┌────────────────────────────────────────────────┐
│ window.dispatchEvent('signal-event')           │
│ Broadcast to all listening components          │
└────────────────────────────────────────────────┘
        ↓
STEP 3: EVENT LISTENER
┌────────────────────────────────────────────────┐
│ BotControlService.setupEventListeners()        │
│ Catches signal event globally                  │
│ Calls appropriate handler function             │
└────────────────────────────────────────────────┘
        ↓
STEP 4: SIGNAL VALIDATION
┌────────────────────────────────────────────────┐
│ Check:                                         │
│ ✅ Symbol present                              │
│ ✅ Direction (BUY/SELL) present               │
│ ✅ Confidence value valid                      │
│ ✅ Signal not expired                          │
│                                                 │
│ If invalid → Log error & stop processing       │
└────────────────────────────────────────────────┘
        ↓
STEP 5: BOT INITIALIZATION
┌────────────────────────────────────────────────┐
│ Is bot initialized?                            │
│ ├─ YES ✅  → Continue to next step            │
│ └─ NO ❌   → Call /api/bot/init first         │
│           Wait 2 seconds for startup           │
│           Then continue                        │
└────────────────────────────────────────────────┘
        ↓
STEP 6: SYMBOL CONVERSION (Infinite Monitor only)
┌────────────────────────────────────────────────┐
│ If from Infinite Monitor:                      │
│ XXBTZUSD → BTCUSD                             │
│ XETHZUSD → ETHUSD                             │
│ XXRPZUSD → XRPUSD                             │
│ XADAZUSD → ADAUSD                             │
│ SOLZUSD  → SOLUSD                             │
│                                                 │
│ If from IQCent/Trusted: No conversion needed   │
└────────────────────────────────────────────────┘
        ↓
STEP 7: REQUEST PREPARATION
┌────────────────────────────────────────────────┐
│ Create HTTP request:                           │
│ Method: POST                                   │
│ URL: http://localhost:3001/api/bot/signal     │
│ Headers: Content-Type: application/json        │
│ Body: {                                        │
│   symbol: "BTCUSD",                            │
│   direction: "BUY",                            │
│   confidence: 0.75,                            │
│   durationSeconds: 300,                        │
│   expiresAt: "2024-...",                       │
│   accountType: "demo",                         │
│   metadata: { ... }                            │
│ }                                              │
└────────────────────────────────────────────────┘
        ↓
STEP 8: BACKEND API CALL
┌────────────────────────────────────────────────┐
│ POST /api/bot/signal                           │
│                                                 │
│ Backend receives signal & queues for execution │
│ Timeout: 30 seconds                            │
└────────────────────────────────────────────────┘
        ↓
STEP 9: RESPONSE HANDLING
┌────────────────────────────────────────────────┐
│ Backend responds:                              │
│                                                 │
│ ✅ HTTP 200 OK                                 │
│    ├─ Parse JSON response                      │
│    ├─ Check for data.success flag              │
│    └─ Log success & notify listeners           │
│                                                 │
│ ❌ HTTP Error or timeout                       │
│    ├─ Extract error message                    │
│    ├─ Log error details                        │
│    └─ Notify listeners with error              │
│                                                 │
│ ⚠️  Backend unreachable (port 3001)            │
│    ├─ Network error                            │
│    └─ Message: "Is backend running on 3001?"   │
└────────────────────────────────────────────────┘
        ↓
STEP 10: TRADE EXECUTION
┌────────────────────────────────────────────────┐
│ Puppeteer Bot:                                 │
│                                                 │
│ 1. Launch browser                              │
│ 2. Navigate to IQCent platform                 │
│ 3. Execute trade:                              │
│    ├─ Click direction button (BUY/SELL)        │
│    ├─ Select symbol if needed                  │
│    └─ Confirm trade                            │
│ 4. Record in trade history                     │
└────────────────────────────────────────────────┘
        ↓
STEP 11: RESULT NOTIFICATION
┌────────────────────────────────────────────────┐
│ Broadcast result via window events:            │
│ - 'signal-processed' (success)                 │
│ - 'signal-error' (failure)                     │
│ - 'bot-service-event' (any status)             │
│                                                 │
│ UI components receive notification & update    │
└────────────────────────────────────────────────┘
```

---

## 🗂️ Component Organization

```
FRONTEND (Browser)
│
├─ InfiniteCapabilitiesMonitor.jsx
│  ├─ Analyzes: Kraken OHLC data
│  ├─ Emits: 'infinite-monitor-signal'
│  ├─ Confidence: > 0.65 required
│  └─ Frequency: Every 30 seconds
│
├─ IQCentTradingPanel.jsx
│  ├─ User selects currency
│  ├─ Emits: 'iqcent-signal'
│  ├─ Confidence: User set
│  └─ Frequency: On click
│
├─ TrustedSignalPanel.jsx
│  ├─ Pre-built signals
│  ├─ Emits: 'iqcent-signal' (wrapped)
│  ├─ Confidence: Varies
│  └─ Frequency: Programmatic
│
└─ BotControlService.js (🌟 CENTRAL GATEWAY 🌟)
   ├─ setupEventListeners() [Line 20]
   │  ├─ Listens: 'infinite-monitor-signal'
   │  ├─ Listens: 'iqcent-signal'
   │  └─ Listens: 'bot-control'
   │
   ├─ handleInfiniteMonitorSignal() [Line 361]
   │  ├─ Validate
   │  ├─ Convert symbols
   │  ├─ Initialize bot
   │  └─ POST to API
   │
   ├─ handleIQCentSignal() [Line 236]
   │  ├─ Validate
   │  ├─ No conversion
   │  ├─ Initialize bot
   │  └─ POST to API
   │
   └─ notifyListeners() [Line 475]
      └─ Broadcast result to UI

BACKEND (Node.js / Port 3001)
│
└─ /api/bot/signal
   ├─ Receives POST request
   ├─ Queues trade
   └─ Puppeteer Bot executes
      ├─ Launches browser
      ├─ Navigates to IQCent
      └─ Executes trade
```

---

## 📈 Signal Flow Sequence

```
TIME    INFINITE MONITOR          IQCENT PANEL            BOT CONTROL SERVICE
────────────────────────────────────────────────────────────────────────────────

T=0s    ⏱️  Start analysis
        Fetch Kraken data
        │
        │                                                 
        │
T=5s    🔍 Analyze BTC, ETH, XRP
        Calculate indicators
        │
        │
        │
T=10s   📊 Assessment complete
        Confidence = 0.78
        Direction = BUY
        │
        │
T=15s   ✅ Confidence > 0.65?                           
        YES → Emit signal          
        │                            
        └──────────dispatch('infinite-monitor-signal')────→ 🚀 Event caught!
                                                             validateSignal()
                                                             ├─ Check: symbol ✅
                                                             ├─ Check: direction ✅
                                                             └─ Check: confidence ✅
T=16s                              🎮 User clicks                │
                                   "Execute Trade"               │
                                   │                             │
                                   └──dispatch('iqcent-signal')→ 📊 Event caught!
                                                                 validateSignal()
                                                                 ├─ Check: symbol ✅
                                                                 ├─ Check: direction ✅
                                                                 └─ Check: confidence ✅

T=17s                                                          Check bot status
                                                                bot.isInitialized?
                                                                ├─ YES ✅
                                                                └─ Continue

T=18s                                                          Convert symbols
                                                                (if Infinite Monitor)
                                                                XXBTZUSD → BTCUSD ✅

T=19s                                                          Create request body
                                                                {
                                                                  symbol: "BTCUSD",
                                                                  direction: "BUY",
                                                                  confidence: 0.75,
                                                                  ...
                                                                }

T=20s                                                          POST API call
                                                                │
                                                    ┌───────────↓───────────┐
                                                    │ Backend /api/signal   │
                                                    │ Queue trade           │
                                                    │ Execute via Puppeteer │
                                                    └───────────────────────┘

T=25s                                                          Backend responds
                                                                { success: true }
                                                                ✅ Signal logged

T=30s   ⏱️  Start next analysis
        (Cycle repeats every 30s)
```

---

## 🎛️ Configuration Reference

### Infinite Monitor Settings
```javascript
// File: InfiniteCapabilitiesMonitor.jsx

// Line 108: Enable/disable auto-signals
const [autoSignalEnabled, setAutoSignalEnabled] = useState(false);

// Line 109: Minimum confidence threshold (0-1)
const [confidenceThreshold, setConfidenceThreshold] = useState(0.65);

// Line 294: Analysis debounce interval (milliseconds)
const ANALYSIS_DEBOUNCE = 5000; // 5 seconds

// Line 90: Supported symbols
const SUPPORTED_SYMBOLS = [
  'XXBTZUSD', 'XETHZUSD', 'XXRPZUSD', 'XADAZUSD', 'SOLZUSD', 'XDOTZUSD'
];
```

### IQCent Panel Settings
```javascript
// File: IQCentTradingPanel.jsx

// Default confidence when user doesn't set it
confidence: 0.50

// Signal duration (5 minutes)
durationSeconds: 300
```

### BotControlService Settings
```javascript
// File: BotControlService.js

// Backend API endpoint (Line 275 or 401)
const backendUrl = 'http://localhost:3001/api/bot/signal';

// Signal expiration (5 minutes) - Lines 282, 408
expiresAt: new Date(Date.now() + 5 * 60000).toISOString()

// Account type - Lines 283, 409
accountType: 'demo'

// Signal timeout - handleIQCentSignal, ~line 290
timeout: 30000ms // 30 seconds
```

---

## 🔍 Console Debugging

### See All Signals
```javascript
// Paste in browser DevTools Console (F12)

// See Infinite Monitor signals
window.addEventListener('infinite-monitor-signal', (e) => {
  console.log('%c🚀 INFINITE MONITOR SIGNAL', 'color: cyan; font-weight: bold;', e.detail);
});

// See IQCent signals  
window.addEventListener('iqcent-signal', (e) => {
  console.log('%c📊 IQCENT SIGNAL', 'color: orange; font-weight: bold;', e.detail);
});

// See all bot service events
window.addEventListener('bot-service-event', (e) => {
  console.log('%c🤖 BOT SERVICE EVENT', 'color: lime; font-weight: bold;', e.detail);
});
```

### Monitor API Calls
```javascript
// In DevTools Network tab:
// 1. Open Network tab (F12)
// 2. Filter by: 'signal'
// 3. Look for: POST /api/bot/signal
// 4. Click to see:
//    - Request body (what was sent)
//    - Response (what backend returned)
//    - Status code (should be 200)
```

---

## ⚙️ How to Modify Behavior

### Change Confidence Threshold
```
File: InfiniteCapabilitiesMonitor.jsx
Line: 109

Change:
const [confidenceThreshold, setConfidenceThreshold] = useState(0.65);

To (example):
const [confidenceThreshold, setConfidenceThreshold] = useState(0.75);

Effect: Only signals with confidence >= 75% will be emitted
```

### Change Analysis Interval
```
File: InfiniteCapabilitiesMonitor.jsx
Line: 294

Change:
const ANALYSIS_DEBOUNCE = 5000; // 5 seconds

To (example):
const ANALYSIS_DEBOUNCE = 10000; // 10 seconds

Effect: Analyses run max every 10 seconds instead of 5
```

### Change Backend URL
```
File: BotControlService.js
Lines: 275 and 401

Change:
const backendUrl = 'http://localhost:3001/api/bot/signal';

To (example):
const backendUrl = 'http://192.168.1.100:3001/api/bot/signal';

Effect: Signals sent to different backend address
```

### Change Signal Expiration
```
File: BotControlService.js
Lines: 282, 408

Change:
expiresAt: new Date(Date.now() + 5 * 60000).toISOString()

To (example for 10 minutes):
expiresAt: new Date(Date.now() + 10 * 60000).toISOString()

Effect: Signals remain valid for longer
```

---

## 🎯 Troubleshooting Guide

### Problem: No signals being sent
**Solution:**
1. ✅ Check Infinite Monitor enabled (checkbox in UI)
2. ✅ Check confidence > threshold (default 0.65)
3. ✅ Open DevTools (F12) → Console
4. ✅ Look for: `🎯 [LISTENER] infinite-monitor-signal event caught`

### Problem: Backend not receiving signals
**Solution:**
1. ✅ Verify backend running: `http://localhost:3001`
2. ✅ Check DevTools Network tab for `/api/bot/signal` POST
3. ✅ Should see HTTP 200 response
4. ✅ Look for error: "Failed to connect to backend on port 3001"

### Problem: Signal sent but trade not executing
**Solution:**
1. ✅ Check bot initialized: Console should show "Bot enabled"
2. ✅ Check symbol format (should be BTCUSD, not XXBTZUSD)
3. ✅ Check confidence meets minimum
4. ✅ Check backend logs for trade execution errors

### Problem: Symbol mismatch error
**Solution:**
- ✅ Infinite Monitor → BotControlService converts automatically
- ✅ IQCent Panel → Use IQCent symbols directly (BTCUSD)
- ✅ Check conversion table (BotControlService.js:387-393)

---

## 📊 Current System Status

| Component | Status | Details |
|-----------|--------|---------|
| Infinite Monitor | ✅ Ready | Analyzes every 30 seconds |
| IQCent Panel | ✅ Ready | Manual trading available |
| Trusted Signals | ✅ Ready | Programmatic integration ready |
| BotControlService | ✅ Ready | All listeners active |
| Backend API | ⚠️ Check | Verify running on :3001 |
| Puppeteer Bot | ⚠️ Check | Verify initialization |

---

## 🚀 Next Steps

1. **Test Signals:**
   - Open component in browser
   - Enable Infinite Monitor
   - Watch console (F12) for signal events
   - Check Network tab for API calls

2. **Monitor Execution:**
   - Open DevTools Console
   - Run debug listeners above
   - Observe signal flow in real-time

3. **Verify Backend:**
   - Ensure backend running on port 3001
   - Check `/api/health` endpoint responds
   - Monitor `/api/bot/signal` requests

4. **Custom Signals:**
   - Follow signal structure in docs
   - Dispatch CustomEvent
   - BotControlService handles rest ✅

---

**Created:** 2024  
**Last Updated:** Current Session  
**Total Signal Sources:** 3 (extensible)  
**Files Included:** 4 documentation files  