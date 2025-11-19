# Phase 3: Learning System Testing

## Overview
This phase verifies all learning system endpoints and functionality are working correctly after Phase 2 integration.

**Time Required**: 30-45 minutes  
**Success Criteria**: All 8 endpoints responding with correct data

---

## Step 3.1: Server Startup ✅

### Start the Backend Server
```powershell
Set-Location "f:\crypto-dashboard\backend"
npm run dev
```

### Expected Output
```
Server running on port 3001
✅ Currency Learning System initialized
```

**Status**: ⏳ Ready for testing

---

## Step 3.2: Endpoint Testing

### Test 1: System Status Check
**Purpose**: Verify learning system is initialized

```powershell
$uri = "http://localhost:3001/api/learning/status"
Invoke-WebRequest -Uri $uri | ConvertTo-Json
```

**Expected Response**:
```json
{
  "success": true,
  "status": {
    "initialized": true,
    "queuedTrades": 0,
    "timestamp": "2024-01-15T10:30:00.000Z"
  }
}
```

✅ **Pass Criteria**: `success: true` and `initialized: true`

---

### Test 2: Empty Leaderboard
**Purpose**: Verify leaderboard returns empty initially

```powershell
$uri = "http://localhost:3001/api/learning/leaderboard"
Invoke-WebRequest -Uri $uri | ConvertTo-Json
```

**Expected Response**:
```json
{
  "success": true,
  "leaderboard": [],
  "count": 0
}
```

✅ **Pass Criteria**: `leaderboard: []` and `count: 0`

---

### Test 3: Record Sample Trades

#### Trade 1 - EUR/USD WIN
```powershell
$uri = "http://localhost:3001/api/learning/trade"
$body = @{
    "currency" = "EUR/USD"
    "direction" = "BUY"
    "profitLoss" = 25.50
    "timeframe" = "1m"
    "confidence" = 0.75
    "symbol" = "EURUSD"
} | ConvertTo-Json

Invoke-WebRequest -Uri $uri -Method POST -Body $body -ContentType "application/json" | ConvertTo-Json
```

**Expected Response**:
```json
{
  "success": true,
  "message": "Trade recorded"
}
```

---

#### Trade 2 - EUR/USD LOSS
```powershell
$uri = "http://localhost:3001/api/learning/trade"
$body = @{
    "currency" = "EUR/USD"
    "direction" = "SELL"
    "profitLoss" = -15.30
    "timeframe" = "1m"
    "confidence" = 0.60
    "symbol" = "EURUSD"
} | ConvertTo-Json

Invoke-WebRequest -Uri $uri -Method POST -Body $body -ContentType "application/json" | ConvertTo-Json
```

✅ **Pass Criteria**: `success: true` for each trade

---

#### Trade 3 - GBP/USD WIN
```powershell
$uri = "http://localhost:3001/api/learning/trade"
$body = @{
    "currency" = "GBP/USD"
    "direction" = "BUY"
    "profitLoss" = 32.00
    "timeframe" = "1m"
    "confidence" = 0.82
    "symbol" = "GBPUSD"
} | ConvertTo-Json

Invoke-WebRequest -Uri $uri -Method POST -Body $body -ContentType "application/json" | ConvertTo-Json
```

---

### Test 4: Check Updated Leaderboard
**Purpose**: Verify trades were recorded and leaderboard is populated

```powershell
$uri = "http://localhost:3001/api/learning/leaderboard?limit=5"
Invoke-WebRequest -Uri $uri | ConvertTo-Json
```

**Expected Response** (should show 2 currencies):
```json
{
  "success": true,
  "leaderboard": [
    {
      "currency": "GBP/USD",
      "total_trades": 1,
      "wins": 1,
      "win_rate": 1,
      "avg_profit": 32.00,
      "std_dev": 0
    },
    {
      "currency": "EUR/USD",
      "total_trades": 2,
      "wins": 1,
      "win_rate": 0.5,
      "avg_profit": 5.10,
      "std_dev": 20.40
    }
  ],
  "count": 2
}
```

✅ **Pass Criteria**: 
- `count: 2` (both currencies)
- GBP/USD has 100% win rate
- EUR/USD has 50% win rate

---

### Test 5: Get Recommendation
**Purpose**: Verify Thompson Sampling recommends best currency

```powershell
$uri = "http://localhost:3001/api/learning/recommend?currencies=EUR%2FUSD,GBP%2FUSD"
Invoke-WebRequest -Uri $uri | ConvertTo-Json
```

**Expected Response**:
```json
{
  "success": true,
  "recommended": "GBP/USD",
  "trades": 1,
  "winRate": 1,
  "avgProfit": 32
}
```

✅ **Pass Criteria**: 
- `success: true`
- `recommended` should be GBP/USD (better performance)

---

### Test 6: Get Currency Stats
**Purpose**: Verify detailed stats for specific currency

```powershell
$uri = "http://localhost:3001/api/learning/stats/EUR%2FUSD"
Invoke-WebRequest -Uri $uri | ConvertTo-Json
```

**Expected Response**:
```json
{
  "success": true,
  "stats": {
    "currency": "EUR/USD",
    "total_trades": 2,
    "wins": 1,
    "losses": 1,
    "win_rate": 0.5,
    "avg_profit": 5.10,
    "std_dev": 20.40,
    "alpha": 2,
    "beta": 2
  }
}
```

✅ **Pass Criteria**: 
- Stats show correct trade count (2)
- Win rate is 50% (1 win, 1 loss)

---

### Test 7: Get Recent Trends
**Purpose**: Verify recent trade history for currency

```powershell
$uri = "http://localhost:3001/api/learning/trends/EUR%2FUSD?limit=10"
Invoke-WebRequest -Uri $uri | ConvertTo-Json
```

**Expected Response**:
```json
{
  "success": true,
  "currency": "EUR/USD",
  "trades": [
    {
      "direction": "BUY",
      "profitLoss": 25.50,
      "timeframe": "1m"
    },
    {
      "direction": "SELL",
      "profitLoss": -15.30,
      "timeframe": "1m"
    }
  ],
  "count": 2
}
```

✅ **Pass Criteria**: 
- `count: 2`
- Both trades shown in order

---

### Test 8: Export Learning Data
**Purpose**: Verify data export for backup

```powershell
$uri = "http://localhost:3001/api/learning/export"
$response = Invoke-WebRequest -Uri $uri
$response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
```

**Expected Response**: Complete export of all learning data
```json
{
  "success": true,
  "data": {
    "currencies": [...],
    "trades": [...],
    "exportDate": "2024-01-15T10:30:00.000Z"
  }
}
```

✅ **Pass Criteria**: 
- `success: true`
- `data` contains all currencies and trades

---

## Test Results Summary

| Test | Status | Details |
|------|--------|---------|
| 1. System Status | ⏳ | Verify initialized |
| 2. Empty Leaderboard | ⏳ | Verify initial state |
| 3a. Record EUR/USD WIN | ⏳ | First trade |
| 3b. Record EUR/USD LOSS | ⏳ | Second trade |
| 3c. Record GBP/USD WIN | ⏳ | Third trade |
| 4. Updated Leaderboard | ⏳ | Verify 2 currencies |
| 5. Get Recommendation | ⏳ | GBP/USD recommended |
| 6. Currency Stats | ⏳ | EUR/USD detailed stats |
| 7. Recent Trends | ⏳ | Trade history |
| 8. Export Data | ⏳ | Full export |

---

## Troubleshooting

### Error: "Cannot GET /api/learning/status"
**Solution**: Server not running. Check:
```powershell
netstat -ano | findstr :3001
# If nothing, start: npm run dev
```

### Error: "Learning system not initialized"
**Response**: 503 status
**Solution**: Check sqlite3 is installed:
```powershell
npm list sqlite3
# If missing: npm install sqlite3
# Then restart: npm run dev
```

### Error: "Database is locked"
**Solution**: Kill server and restart:
```powershell
Stop-Process -Name "node" -Force
npm run dev
```

### Trades not appearing in leaderboard
**Solution**: Check POST requests are returning success
```powershell
# Verify response.success = true
# Check console logs for [LEARNING] messages
```

---

## Success Checklist

- [ ] Server started with "✅ Currency Learning System initialized"
- [ ] Test 1: Status endpoint returns initialized: true
- [ ] Test 2: Leaderboard empty initially (count: 0)
- [ ] Test 3a-3c: All 3 trades recorded successfully
- [ ] Test 4: Leaderboard shows 2 currencies
- [ ] Test 5: Recommendation returns GBP/USD
- [ ] Test 6: Currency stats show correct data
- [ ] Test 7: Trends show both trades
- [ ] Test 8: Export contains all data
- [ ] All 8 tests passing ✅

---

## Next Steps

Once all tests pass:
1. ✅ Proceed to Phase 4: Live Deployment
2. Create `PHASE3_TEST_RESULTS.md` with test output
3. Document any issues encountered

**Estimated Time**: 30-45 minutes  
**Status**: Ready to execute 🚀