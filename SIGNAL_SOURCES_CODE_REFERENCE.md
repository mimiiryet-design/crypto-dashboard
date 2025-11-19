# 🔍 Signal Sources - Code Reference & File Locations

## File Structure & Locations

```
src/
├── components/
│   ├── InfiniteCapabilitiesMonitor.jsx          ← SIGNAL SOURCE #1 (Auto-AI)
│   ├── IQCentTradingPanel.jsx                    ← SIGNAL SOURCE #2 (Manual)
│   └── TrustedSignalPanel.jsx                    ← SIGNAL SOURCE #3 (Advanced)
│
└── services/
    └── BotControlService.js                      ← SIGNAL RECEIVER (Gateway)
```

---

## 🚀 SIGNAL SOURCE #1: Infinite Monitor

**File:** `src/components/InfiniteCapabilitiesMonitor.jsx`  
**Type:** Auto-generated AI analysis  
**Event:** `'infinite-monitor-signal'`

### Key Code Locations:

#### 1. Auto-Signal Toggle (Enable/Disable)
```
Lines: 108-109
Configuration: autoSignalEnabled, confidenceThreshold

const [autoSignalEnabled, setAutoSignalEnabled] = useState(false);
const [confidenceThreshold, setConfidenceThreshold] = useState(0.65);
```

#### 2. Signal Emission Function
```
Lines: 227-279
Function: emitTradeSignalForSymbol()

Purpose: Emits single symbol signal if confidence exceeds threshold
- Checks confidence: analysisResult.confidence < confidenceThreshold
- Creates signal object with: symbol, direction, strength, confidence, etc.
- Calls: window.dispatchEvent('infinite-monitor-signal')
- Logs signal details to console
- Updates UI signal stats
```

#### 3. Signal Emission for All Symbols
```
Lines: 282-286
Function: emitAllSignals()

Purpose: Emits signals for all analyzed symbols
- Iterates Object.entries(analysisMap)
- Calls emitTradeSignalForSymbol for each
```

#### 4. Multi-Symbol Analysis Runner
```
Lines: 192-221
Function: runAllAnalyses()

Purpose: Analyzes all selected symbols in parallel
- Maps selectedSymbols to analysis promises
- Updates analysisMap with results
- Triggers emitAllSignals() if autoSignalEnabled
```

#### 5. Analysis Debounce (30 second interval)
```
Lines: 288-485 (useEffect)
Location: Main effect hook

Features:
- Debounce interval: 5000ms (prevents rapid re-analysis)
- Analysis runs every 30 seconds if enabled
- Fetches historical data from Kraken API
- Runs initial analysis on mount
- Sets up WebSocket listeners for live ticker updates
```

#### 6. WebSocket Subscription
```
Lines: 373-404 (within useEffect)
Function: marketDataService.subscribe()

Purpose: Real-time price updates (doesn't trigger analysis)
- Subscribes to live ticker for each symbol
- Updates currentPriceMap with live prices
- Does NOT trigger immediate analysis (uses debounce)
```

#### 7. Signal Structure Definition
```
Lines: 236-249

const signal = {
  symbol: symbol,
  direction: analysisResult.recommendation.direction,
  strength: analysisResult.recommendation.strength,
  confidence: analysisResult.confidence,
  timestamp: Date.now(),
  riskLevel: analysisResult.metrics?.riskMetrics?.overallRiskLevel,
  technicalScore: analysisResult.signals?.technical?.score || 0,
  sentimentScore: analysisResult.signals?.sentiment?.score || 0,
  analysisMetadata: {
    patterns: analysisResult.signals?.patterns?.detected?.length || 0,
    regime: analysisResult.metrics?.regimeProbabilities?.dominantRegime
  }
};
```

#### 8. Event Dispatch (The Actual Signal Emission)
```
Lines: 251-255

const event = new CustomEvent('infinite-monitor-signal', {
  detail: signal
});
window.dispatchEvent(event);
```

#### 9. Signal Logging & Alerts
```
Lines: 258-271

- Logs signal with signalLoggerRef.current.logSignal(signal)
- Sends alerts with alertsRef.current.sendSignalAlert(signal)
- Updates UI: setLastEmittedSignals([signal, ...prev].slice(0, 10))
- Increments counter: signalStats.emitted++
```

#### 10. Symbols Supported
```
Lines: 90

const SUPPORTED_SYMBOLS = [
  'XXBTZUSD',   // Bitcoin
  'XETHZUSD',   // Ethereum
  'XXRPZUSD',   // Ripple
  'XADAZUSD',   // Cardano
  'SOLZUSD',    // Solana
  'XDOTZUSD'    // Polkadot
];
```

#### 11. Data Fetching (Kraken API)
```
Lines: 119-154
Function: fetchHistoricalData()

Purpose: Fetch 100 last candles from Kraken
- Endpoint: https://api.kraken.com/0/public/OHLC
- Interval: 60 minutes (1 hour candles)
- Returns: Array of { timestamp, open, high, low, close, volume }
```

#### 12. Analysis Engine Integration
```
Lines: 177-184

const result = await engine.analyzeMarket(
  symbol,
  data,
  volumeData,
  correlations
);

Returns: Complete analysis with confidence, signals, metrics
```

---

## 🎮 SIGNAL SOURCE #2: IQCent Trading Panel

**File:** `src/components/IQCentTradingPanel.jsx`  
**Type:** Manual user trading  
**Event:** `'iqcent-signal'`

### Key Code Locations:

#### 1. Manual Trade Execution
```
Lines: 270-327
Function: handleExecuteTrade()

Purpose: User selects currency and clicks "Execute Trade"
- Gets symbol from UI input
- Gets direction from radio buttons (BUY/SELL)
- Creates signal object
- Calls window.dispatchEvent('iqcent-signal')
```

#### 2. Signal Object Creation
```
Lines: 308-322

const signal = {
  symbol: selectedCurrency,           // User selected
  direction: selectedDirection,        // BUY or SELL
  confidence: 0.5,                    // Default
  durationSeconds: 300,               // 5 minutes
  expiresAt: new Date(Date.now() + 5 * 60000).toISOString(),
  accountType: 'demo',
  source: 'iqcent-panel'
};
```

#### 3. Event Dispatch
```
Lines: 324-327

const event = new CustomEvent('iqcent-signal', {
  detail: signal
});
window.dispatchEvent(event);
```

#### 4. Retry from Signal History
```
Lines: 340-358
Function: Clicking past signal in history list

Purpose: Re-execute a previously sent signal
- Gets signal from history list
- Re-emits with same parameters
- Useful for retrying failed trades
```

#### 5. UI Components
```
Lines: 150-400+

- Currency selector dropdown
- BUY/SELL direction buttons
- Confidence input (optional)
- Execute button
- Signal history list
- Status display
```

---

## 🔐 SIGNAL SOURCE #3: Trusted Signal Panel

**File:** `src/components/TrustedSignalPanel.jsx`  
**Type:** External/advanced signals  
**Event:** `'iqcent-signal'` (with wrapper)

### Key Code Locations:

#### 1. Signal Generation
```
Lines: 800-850 (approximate)
Function: Signal validation and emission

Purpose: Pre-built signals with full metadata
- Accepts external signal objects
- Validates all required fields
- Wraps in detail.signal for backward compatibility
```

#### 2. Signal Emission with Metadata
```
Lines: 827-830

const signalEvent = new CustomEvent('iqcent-signal', {
  detail: { signal: signalPayload }  // Wrapped format
});
window.dispatchEvent(signalEvent);
```

#### 3. Risk Assessment Integration
```
Lines: 820-825 (approximate)

Includes:
- Risk level calculation
- Confidence validation
- Expiration time setting
- Metadata enrichment
```

#### 4. Backward Compatibility
```
BotControlService automatically handles both formats:
- { signal: {...} }  ← TrustedSignal format
- { symbol, direction, ... }  ← IQCent format
```

---

## 🔄 SIGNAL RECEIVER: BotControlService

**File:** `src/services/BotControlService.js`  
**Role:** Central gateway for ALL signals

### Key Code Locations:

#### 1. Event Listeners Registration
```
Lines: 20-54
Function: setupEventListeners()

Registers three listeners:
- Line 24: 'bot-control' → handleBotControl()
- Line 34: 'iqcent-signal' → handleIQCentSignal()
- Line 44: 'infinite-monitor-signal' → handleInfiniteMonitorSignal()

Called automatically in constructor (lines 8-15)
```

#### 2. Constructor
```
Lines: 7-15

Initializes:
- this.isInitialized = false
- this.listeners = new Set()
- Calls setupEventListeners()
```

#### 3. IQCent Signal Handler
```
Lines: 236-355
Function: handleIQCentSignal(event)

Process:
1. Lines 238-243: Extract signal (handle wrapped format)
2. Lines 245-256: Validate signal (symbol, direction required)
3. Lines 258-262: Log signal details
4. Lines 265-272: Check bot initialized
5. Lines 274-285: Create request body
6. Lines 289-296: Fetch to backend API
7. Lines 302-330: Handle response
8. Lines 334-344: Success notification
9. Lines 345-354: Error handling
```

#### 4. Infinite Monitor Signal Handler
```
Lines: 361-450+
Function: handleInfiniteMonitorSignal(event)

Process:
1. Lines 362-367: Extract & validate signal
2. Lines 369-373: Log signal details
3. Lines 376-381: Ensure bot initialized
4. Lines 384-398: Convert symbols (Kraken → IQCent)
5. Lines 402-418: Create request with metadata
6. Lines 421-425: Send to backend
7. Lines 427+: Error handling
```

#### 5. Symbol Conversion Table
```
Lines: 387-393

const cryptoToForex = {
  'XXBTZUSD': 'BTCUSD',
  'XETHZUSD': 'ETHUSD',
  'XXRPZUSD': 'XRPUSD',
  'XADAZUSD': 'ADAUSD',
  'SOLZUSD': 'SOLUSD'
};
```

#### 6. Backend API Call
```
Lines: 275 (IQCent) | 401 (Infinite Monitor)

URL: 'http://localhost:3001/api/bot/signal'

Request Body:
{
  symbol: string,
  direction: 'BUY' | 'SELL',
  confidence: 0-1,
  durationSeconds: number,
  expiresAt: ISO timestamp,
  accountType: 'demo' | 'live',
  metadata: {} (optional)
}
```

#### 7. Bot Initialization
```
Lines: 86-180
Function: startBot()

Process:
1. Lines 89-97: Check if already initialized
2. Lines 99-102: Check if already initializing
3. Lines 108-130: Try /api/bot/enable
4. Lines 133-160: If failed, try /api/bot/init
5. Lines 162-180: Set initialized flag

Note: Bot is backend service, not launched from frontend
```

#### 8. Response Handling
```
Lines: 298-344 (IQCent) | 427-450+ (Infinite Monitor)

Error checking:
- response.ok (HTTP status)
- Content-Type validation
- JSON parsing with error details
- Try/catch for network errors
```

#### 9. Listener Notification
```
Lines: 336-341 (success) | 348-353 (error)

Calls: this.notifyListeners(event)
Where event.type can be:
- 'signal-processed'
- 'signal-error'
- 'bot-control-error'
```

#### 10. Listener Management
```
Lines: 475-493
Function: notifyListeners(event)

Broadcasts event to all registered listeners:
1. For each listener in this.listeners
2. Call listener(event)
3. Also dispatch as window event
```

---

## 📊 Signal Flow - Step by Step

### Infinite Monitor Signal Flow

```
InfiniteCapabilitiesMonitor.jsx
  ↓
emitTradeSignalForSymbol() [Line 227]
  ├─ Check confidence > threshold [Line 231]
  ├─ Create signal object [Lines 236-249]
  ├─ Dispatch CustomEvent [Lines 252-255]
  └─ Log to console [Lines 273-278]
  
window.dispatchEvent('infinite-monitor-signal')
  ↓
BotControlService
  ├─ Listener triggered [Line 44]
  └─ handleInfiniteMonitorSignal() called [Line 47]
  
handleInfiniteMonitorSignal() [Line 361]
  ├─ Validate signal [Lines 364-367]
  ├─ Initialize bot if needed [Lines 377-381]
  ├─ Convert symbol (XXBTZUSD → BTCUSD) [Lines 384-398]
  ├─ POST to /api/bot/signal [Lines 421-425]
  └─ Handle response [Lines 427+]
  
Backend /api/bot/signal
  ├─ Queue trade
  └─ Execute via Puppeteer
```

### IQCent Manual Signal Flow

```
User clicks "Execute Trade" [IQCentTradingPanel.jsx]
  ↓
handleExecuteTrade() [Line 270]
  ├─ Get symbol from UI [~Line 280]
  ├─ Get direction (BUY/SELL) [~Line 290]
  ├─ Create signal [Lines 308-322]
  ├─ Dispatch CustomEvent [Lines 324-327]
  └─ Console log [~Line 330]
  
window.dispatchEvent('iqcent-signal')
  ↓
BotControlService
  ├─ Listener triggered [Line 34]
  └─ handleIQCentSignal() called [Line 37]
  
handleIQCentSignal() [Line 236]
  ├─ Validate signal [Lines 245-256]
  ├─ Initialize bot if needed [Lines 265-272]
  ├─ No conversion needed (already IQCent format)
  ├─ POST to /api/bot/signal [Lines 289-296]
  └─ Handle response [Lines 302-344]
  
Backend /api/bot/signal
  ├─ Queue trade
  └─ Execute via Puppeteer
```

---

## 🧪 Testing & Debugging

### Check if Signal Emitted
```javascript
// In browser console:
window.addEventListener('infinite-monitor-signal', e => {
  console.log('🚀 INFINITE SIGNAL:', e.detail);
});

window.addEventListener('iqcent-signal', e => {
  console.log('📊 IQCENT SIGNAL:', e.detail);
});
```

### Check BotControlService Logs
```
DevTools Console → Search: [BotControlService]
Look for:
- 🎯 [LISTENER] event caught
- 🚀 [BotControlService] Signal Received
- ✅ Signal sent to backend successfully!
```

### Check Network Request
```
DevTools Network → Filter: 'signal'
Look for: POST http://localhost:3001/api/bot/signal
Status should be: ✅ 200 OK
```

### Verify Signal Structure
```javascript
// See exactly what was sent:
// 1. Look at Request tab
// 2. Copy Request Payload
// 3. Parse and verify: symbol, direction, confidence, etc.
```

---

## 🔄 Data Flow Diagram

```
User Action / Automated Process
  ↓
Signal Generated in Component
  ├─ InfiniteCapabilitiesMonitor (auto)
  ├─ IQCentTradingPanel (manual)
  └─ TrustedSignalPanel (external)
  ↓
window.dispatchEvent('event-name')
  ├─ 'infinite-monitor-signal'
  ├─ 'iqcent-signal'
  └─ 'bot-control'
  ↓
BotControlService Listener
  ├─ Listener callback invoked (global)
  ├─ Handler function called
  └─ setupEventListeners() registered these
  ↓
Handler Function (handleInfiniteMonitorSignal or handleIQCentSignal)
  ├─ Validate signal
  ├─ Check bot status
  ├─ Convert symbols if needed
  ├─ Create request body
  └─ Log details
  ↓
HTTP POST /api/bot/signal
  ├─ Target: http://localhost:3001
  ├─ Method: POST
  ├─ Headers: application/json
  └─ Body: signal object + metadata
  ↓
Backend Puppeteer Bot
  ├─ Receives signal
  ├─ Launches browser if needed
  ├─ Navigates to IQCent platform
  └─ Executes trade
  ↓
Trade Result
  ├─ Success: Log + notify UI
  └─ Error: Log + show error to user
```

---

## 📍 Key Line References

| Purpose | File | Lines |
|---------|------|-------|
| Auto-signal enable/disable | InfiniteCapabilitiesMonitor.jsx | 108-109 |
| Confidence threshold | InfiniteCapabilitiesMonitor.jsx | 109 |
| Signal emission function | InfiniteCapabilitiesMonitor.jsx | 227-279 |
| Analysis debounce | InfiniteCapabilitiesMonitor.jsx | 294 |
| Kraken data fetch | InfiniteCapabilitiesMonitor.jsx | 119-154 |
| Signal structure | InfiniteCapabilitiesMonitor.jsx | 236-249 |
| Manual trade handler | IQCentTradingPanel.jsx | 270-327 |
| Event listeners setup | BotControlService.js | 20-54 |
| IQCent signal handler | BotControlService.js | 236-355 |
| Infinite Monitor handler | BotControlService.js | 361-450+ |
| Symbol conversion | BotControlService.js | 387-393 |
| Backend API endpoint | BotControlService.js | 275, 401 |
| Bot initialization | BotControlService.js | 86-180 |
| Listener broadcast | BotControlService.js | 475-493 |

---

## 🎯 Quick Lookup Guide

**Want to change signal configuration?**
→ `InfiniteCapabilitiesMonitor.jsx` lines 108-109

**Want to see actual signal emission?**
→ `InfiniteCapabilitiesMonitor.jsx` lines 252-255

**Want to debug signal reception?**
→ `BotControlService.js` lines 44-50

**Want to check symbol conversion?**
→ `BotControlService.js` lines 387-393

**Want to modify backend API call?**
→ `BotControlService.js` lines 275 or 401

**Want to see manual trading code?**
→ `IQCentTradingPanel.jsx` lines 270-327

**Want to add new signal source?**
→ Add listener in `BotControlService.js` line 20-54

---

## 🚀 Adding Custom Signal Source

1. **Create signal in your component:**
```javascript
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
```

2. **BotControlService already listens to 'iqcent-signal'** ✅
   - No changes needed
   - Signal flows automatically

3. **Or create custom event listener:**
   - Add new `window.addEventListener()` in `BotControlService.js`
   - Create matching handler function
   - Follow same pattern as IQCent/Infinite handlers

---

## 📞 Support References

**File Tree:** `src/components/` + `src/services/`  
**Main Gateway:** `BotControlService.js`  
**Config File:** `.env` (backend URL)  
**Backend Port:** 3001  
**API Endpoint:** `/api/bot/signal`

---

**Last Updated:** 2024  
**Total Signal Sources:** 3 (+ extensible)  
**Main Handler:** `BotControlService.js`  
**Backend Integration:** HTTP POST to localhost:3001