# 🏗️ CORS Fix - Architecture Diagrams

## Problem Architecture (Before Fix)

```
┌─────────────────────────────────────────────────────────────────┐
│                    WEB BROWSER (Frontend)                       │
│                    React App @ localhost:5173                   │
│                                                                 │
│    ┌──────────────────────────────────────────────────┐        │
│    │ InfiniteCapabilitiesMonitor.jsx                 │        │
│    │                                                  │        │
│    │  fetchHistoricalData() {                         │        │
│    │    axios.get('https://api.kraken.com/...')      │        │
│    │  }                                               │        │
│    └──────────────────┬───────────────────────────────┘        │
│                       │                                        │
│                       │ XMLHttpRequest                        │
│                       │ (CORS: No 'Access-Control-Allow...')  │
│                       ↓                                        │
│                   ❌ BLOCKED ❌                                │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                    KRAKEN API                                    │
│              https://api.kraken.com/0/public/OHLC               │
│                                                                 │
│  ❌ Doesn't send CORS headers                                   │
│  ❌ Browser blocks the request for security                     │
│  ❌ Data never reaches frontend                                 │
└─────────────────────────────────────────────────────────────────┘

RESULT: ❌ CORS Error - Infinite Monitor doesn't work
```

---

## Solution Architecture (After Fix)

```
┌──────────────────────────────────────────────────────────────────┐
│                 WEB BROWSER (Frontend)                          │
│                 React App @ localhost:5173                      │
│                                                                 │
│    ┌────────────────────────────────────────────────┐          │
│    │ InfiniteCapabilitiesMonitor.jsx              │          │
│    │                                                │          │
│    │  fetchHistoricalData() {                       │          │
│    │    axios.post(                                │          │
│    │      'http://localhost:3001/api/market-data', │          │
│    │      {symbol: 'XXBTZUSD'}                      │          │
│    │    )                                           │          │
│    │  }                                             │          │
│    └────────────────┬─────────────────────────────┘          │
│                     │                                        │
│                     │ POST Request (Same-Origin)            │
│                     │ ✅ ALLOWED (same origin)              │
│                     ↓                                        │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│           BACKEND SERVER (Node.js)                              │
│           Express App @ localhost:3001                          │
│                                                                 │
│  ┌───────────────────────────────────────────────┐             │
│  │ POST /api/market-data/ohlc                  │             │
│  │                                               │             │
│  │  1. Receive request from browser            │             │
│  │  2. Validate symbol & interval              │             │
│  │  3. Make HTTP request to Kraken             │             │
│  │  4. Transform data                          │             │
│  │  5. Return with CORS headers                │             │
│  │                                               │             │
│  │  axios.get('https://api.kraken.com/...')   │             │
│  └────────────────┬──────────────────────────────┘             │
│                   │                                            │
│                   │ HTTP Request (Server-to-Server)          │
│                   │ ✅ NO CORS RESTRICTIONS                   │
│                   ↓                                            │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                      KRAKEN API                                  │
│             https://api.kraken.com/0/public/OHLC                │
│                                                                 │
│  ✅ Responds with data                                          │
│  ✅ No CORS headers needed (server-to-server)                  │
│  ✅ Backend receives data successfully                          │
└──────────────────────────────────────────────────────────────────┘

RESULT: ✅ SUCCESS - Infinite Monitor works perfectly
```

---

## Detailed Request/Response Flow

```
STEP 1: Browser Request
┌─────────────────────────────────────────────────────┐
│ Browser sends:                                      │
│                                                     │
│ POST http://localhost:3001/api/market-data/ohlc   │
│ Content-Type: application/json                     │
│                                                     │
│ {                                                   │
│   "symbol": "XXBTZUSD",                            │
│   "interval": 60                                    │
│ }                                                   │
└─────────────────────────────────────────────────────┘
         │
         │ Same-Origin Request ✅
         │ (localhost:5173 → localhost:3001)
         ↓

STEP 2: Backend Processing
┌─────────────────────────────────────────────────────┐
│ Backend server receives request                    │
│ - Validates symbol exists                         │
│ - Validates interval is numeric                   │
│ - Creates Kraken API request                      │
│                                                     │
│ axios.get(                                          │
│   'https://api.kraken.com/0/public/OHLC',        │
│   { params: { pair: 'XXBTZUSD', interval: 60 } }  │
│ )                                                   │
└─────────────────────────────────────────────────────┘
         │
         │ Server-to-Server Request ✅
         │ (No CORS restrictions at this layer)
         ↓

STEP 3: Kraken API Response
┌─────────────────────────────────────────────────────┐
│ Kraken responds with OHLC data:                    │
│                                                     │
│ {                                                   │
│   "error": [],                                      │
│   "result": {                                       │
│     "XXBTZUSD": [                                   │
│       [1234567890, "27000", "27100", ...],        │
│       [1234567950, "27050", "27150", ...],        │
│       ...                                           │
│     ]                                               │
│   }                                                 │
│ }                                                   │
└─────────────────────────────────────────────────────┘
         │
         │ Raw data to backend
         ↓

STEP 4: Backend Transformation & Response
┌─────────────────────────────────────────────────────┐
│ Backend processes data:                            │
│ 1. Extract the array from Kraken response         │
│ 2. Transform to standard format                    │
│ 3. Send back to browser                            │
│                                                     │
│ {                                                   │
│   "success": true,                                  │
│   "data": [                                         │
│     {                                               │
│       "timestamp": 1234567890000,                  │
│       "open": 27000,                               │
│       "high": 27100,                               │
│       "low": 26900,                                │
│       "close": 27050,                              │
│       "volume": 12.5                               │
│     },                                              │
│     ...                                             │
│   ],                                                │
│   "symbol": "XXBTZUSD",                            │
│   "interval": 60                                    │
│ }                                                   │
└─────────────────────────────────────────────────────┘
         │
         │ Same-Origin Response ✅
         │ (with CORS headers added by Express)
         ↓

STEP 5: Browser Receives Data
┌─────────────────────────────────────────────────────┐
│ React component receives data                      │
│ - Validates success flag                          │
│ - Extracts data array                             │
│ - Passes to analysis engine                       │
│ - Generates trading signals                       │
│                                                     │
│ ✅ SUCCESS!                                         │
└─────────────────────────────────────────────────────┘
```

---

## Protocol Comparison

### Direct API Call (Before - ❌ Blocked)

```
Browser
  ├─ Make XMLHttpRequest
  ├─ Target: https://api.kraken.com/...
  └─ Browser Security Check:
     ├─ Is target same origin? NO (different domain)
     ├─ Does response have CORS headers? NO
     └─ Result: 🚫 BLOCKED

Kraken API Response:
  ├─ Status: 200 OK
  ├─ Has CORS headers? NO
  └─ Browser receives: ERROR (CORS blocked)
```

### Backend Proxy (After - ✅ Works)

```
Browser
  ├─ Make XMLHttpRequest
  ├─ Target: http://localhost:3001/...
  └─ Browser Security Check:
     ├─ Is target same origin? YES (localhost → localhost)
     ├─ Does response have CORS headers? YES (Express adds them)
     └─ Result: ✅ ALLOWED

Express Backend
  ├─ Receive browser request
  ├─ Make HTTP request to Kraken
  ├─ NO CORS check (server-to-server)
  ├─ Kraken responds with data
  ├─ Transform data
  └─ Send to browser with CORS headers

Browser receives:
  ├─ Status: 200 OK
  ├─ Has CORS headers? YES
  ├─ Data format: JSON
  └─ Result: ✅ SUCCESS
```

---

## Component Diagram

```
┌───────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                       │
│                                                           │
│  ┌─────────────────────────────────────────────────┐    │
│  │ InfiniteCapabilitiesMonitor.jsx                │    │
│  │                                                  │    │
│  │  State:                                         │    │
│  │  - selectedSymbols (e.g., XXBTZUSD, XETHZUSD) │    │
│  │  - analysisMap (results by symbol)             │    │
│  │  - autoSignalEnabled                           │    │
│  │                                                  │    │
│  │  Functions:                                     │    │
│  │  - fetchHistoricalData()  ← UPDATED            │    │
│  │    (now uses backend proxy)                     │    │
│  │  - runAnalysisForSymbol()                      │    │
│  │  - emitTradeSignalForSymbol()                  │    │
│  └─────────────────────────────────────────────────┘    │
│                                                           │
│  ┌─────────────────────────────────────────────────┐    │
│  │ axios                                           │    │
│  │ (HTTP client library)                           │    │
│  └─────────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────────┘
                          ↓ POST
┌───────────────────────────────────────────────────────────┐
│                    BACKEND (Node.js)                      │
│                    port 3001                              │
│                                                           │
│  ┌─────────────────────────────────────────────────┐    │
│  │ Express Server (server.js)                      │    │
│  │                                                  │    │
│  │  Middleware:                                    │    │
│  │  - cors() ← Enables CORS for browser requests  │    │
│  │  - express.json() ← Parse JSON                 │    │
│  │                                                  │    │
│  │  Endpoints:                                     │    │
│  │  - POST /api/market-data/ohlc ← NEW            │    │
│  │  - POST /api/market-data/ticker ← NEW          │    │
│  │  - POST /api/bot/signal                        │    │
│  │  - POST /api/bot/enable                        │    │
│  │  - GET /api/bot/balance                        │    │
│  │  - ... other endpoints                         │    │
│  └─────────────────────────────────────────────────┘    │
│                                                           │
│  ┌─────────────────────────────────────────────────┐    │
│  │ axios                                           │    │
│  │ (HTTP client library)                           │    │
│  └─────────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────────┘
                          ↓ GET
┌───────────────────────────────────────────────────────────┐
│                 EXTERNAL APIs                             │
│                                                           │
│  ┌─────────────────────────────────────────────────┐    │
│  │ Kraken API                                      │    │
│  │ https://api.kraken.com/0/public/               │    │
│  │                                                  │    │
│  │ - OHLC (historical candles)                    │    │
│  │ - Ticker (current price)                       │    │
│  └─────────────────────────────────────────────────┘    │
│                                                           │
│  ┌─────────────────────────────────────────────────┐    │
│  │ Other APIs (Binance, Coinbase, etc.)           │    │
│  │ (Can be added with similar endpoints)          │    │
│  └─────────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────────┘
```

---

## Data Flow Timing

```
Timeline (milliseconds):

T=0ms:    Browser sends POST /api/market-data/ohlc
          ├─ Symbol: XXBTZUSD
          └─ Interval: 60

T=5ms:    Backend receives request
          └─ Validates input

T=10ms:   Backend makes Kraken API request
          └─ Creates axios.get() to https://api.kraken.com/...

T=100ms:  Kraken API responds with data
          └─ ~100KB of OHLC data

T=105ms:  Backend processes response
          ├─ Extracts candles from result
          ├─ Transforms to standard format
          └─ Serializes to JSON

T=110ms:  Backend sends response to browser
          └─ Status 200 OK

T=115ms:  Browser receives response
          ├─ axios resolves promise
          └─ React state updates

T=120ms:  Component re-renders with new data
          └─ UniversalMarketAnalysisEngine processes data

T=200ms:  Analysis complete
          ├─ Calculates technical indicators
          ├─ Sentiment analysis
          ├─ Pattern recognition
          └─ Generates confidence score

T=250ms:  UI updates with results
          ├─ Displays analysis
          ├─ Shows recommendation
          └─ Emits signal if threshold met

⚡ TOTAL TIME: ~250ms from user interaction to trading signal
```

---

## Error Handling Flow

```
Error Scenarios and Recovery:

1. CORS ERROR (Before Fix)
   Frontend Request → Browser blocks → ❌ Error
   Recovery: Use backend proxy ← YOU ARE HERE NOW ✅

2. BACKEND NOT RUNNING
   Frontend Request → localhost:3001 → ❌ Connection Refused
   Recovery: Start backend with `npm run bot`

3. KRAKEN API RATE LIMIT
   Frontend → Backend → Kraken → ❌ 429 Too Many Requests
   Recovery: Implement caching on backend

4. INVALID SYMBOL
   Frontend → Backend → Kraken → ❌ Invalid pair
   Recovery: Validate symbols client-side before request

5. NETWORK TIMEOUT
   Frontend → Backend → [timeout] → ❌ ECONNABORTED
   Recovery: Increase timeout or retry logic

Recovery Flow:
┌─────────────────────────────────────────┐
│ Error Occurs                            │
└────────────────┬────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Backend/Frontend checks error.code      │
└────────────────┬────────────────────────┘
                 ↓
        ┌────────┴────────┐
        ↓                 ↓
   TIMEOUT          CONNECTION ERROR
    (504)           (ECONNREFUSED)
     │                   │
     ↓                   ↓
   Retry        Start Backend
   (2-5x)       (npm run bot)
```

---

## Port & URL Reference

```
LOCAL DEVELOPMENT SETUP:

Frontend (React):
  Port: 5173
  URL: http://localhost:5173
  npm command: npm run dev
  
Backend (Node.js):
  Port: 3001
  URL: http://localhost:3001
  npm command: cd backend && npm run bot
  
External APIs:
  Kraken: https://api.kraken.com/0/public/
  (No auth required for public endpoints)

Required Connections:
  ✅ Browser → Backend (http://localhost:3001)
  ✅ Backend → Kraken (https://api.kraken.com/)
  ✅ (Both directions must be open)
```

---

## Security Implications

```
CORS Security Model:

Before (Direct Call):
  Browser enforces CORS
  ├─ Prevents malicious scripts
  ├─ Blocks requests to external APIs
  ├─ ✅ Protects user data
  └─ ❌ Also blocks legitimate requests

After (Backend Proxy):
  Backend controls access
  ├─ Can add authentication
  ├─ Can rate-limit requests
  ├─ Can validate requests
  ├─ ✅ More flexible
  ├─ ✅ More secure
  └─ Requires backend to be secure

Important:
  🔒 Backend listens on localhost only
  🔒 Frontend and Backend run on same machine
  🔒 No sensitive data exposed to external APIs
  🔒 No API keys stored in frontend (would be in backend)
```

---

## Scalability Considerations

```
Current Single Backend Approach:
┌─────────────────────┐
│ Frontend (React)    │
└──────────┬──────────┘
           │
        ┌──┴──┐
        │     │
      Req1   Req2
        │     │
        └──┬──┘
           │
    ┌──────▼──────┐
    │ Backend     │
    │ (single)    │
    └──────┬──────┘
           │
    ┌──────┴──────┐
    │ Kraken API  │
    └─────────────┘

Potential Bottlenecks:
  ❓ Single backend instance
  ❓ Rate limiting on Kraken API
  ❓ Database queries (if added)

Future: Multiple Backends
┌─────────────────────┐
│ Frontend (React)    │
└──────────┬──────────┘
           │
      ┌────┴────┐
      │ Load    │
      │ Balancer│
      └────┬────┘
      ┌────┴────┬────────┐
      │    │    │        │
  Backend1 Backend2 Backend3
      │    │    │
      └────┴────┴────────┘
           │
      ┌────┴──────────┐
      │ Kraken API   │
      │ (with cache) │
      └──────────────┘
```

---

This completes the visual architecture documentation. Use these diagrams to understand:
- What changed and why
- How data flows through the system
- What happens at each step
- How to debug if something goes wrong