# Phase 2: Learning System API Reference

Quick reference for all 8 endpoints added in Phase 2.

---

## Endpoint Quick Reference

### 1. GET `/api/learning/status`
**Purpose**: Check if learning system is initialized and healthy

**Request**:
```bash
curl http://localhost:3001/api/learning/status
```

**Response**:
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

**Use case**: Verify learning system is running before trading

---

### 2. GET `/api/learning/recommend`
**Purpose**: Get the recommended currency based on learned data

**Request**:
```bash
# Get best currency overall
curl http://localhost:3001/api/learning/recommend

# Or filter by specific currencies
curl "http://localhost:3001/api/learning/recommend?currencies=EUR/USD,GBP/USD,BTC/USD"
```

**Response**:
```json
{
  "success": true,
  "recommended": "EUR/USD",
  "trades": 42,
  "winRate": 0.645,
  "avgProfit": 18.5
}
```

**Use case**: Get the best currency to trade next

**Important**: 
- Uses Thompson Sampling algorithm
- Recommends based on highest confidence
- Win rate is wins/total_trades
- Average profit is mean P/L

---

### 3. GET `/api/learning/leaderboard`
**Purpose**: See all currencies ranked by performance

**Request**:
```bash
# Get top 10 (default)
curl http://localhost:3001/api/learning/leaderboard

# Get top 5
curl "http://localhost:3001/api/learning/leaderboard?limit=5"

# Get top 20
curl "http://localhost:3001/api/learning/leaderboard?limit=20"
```

**Response**:
```json
{
  "success": true,
  "leaderboard": [
    {
      "currency": "EUR/USD",
      "alpha": 27,
      "beta": 15,
      "wins": 26,
      "losses": 14,
      "win_rate": 0.65,
      "mean_result": 22.3
    },
    {
      "currency": "GBP/USD",
      "alpha": 18,
      "beta": 22,
      "wins": 17,
      "losses": 21,
      "win_rate": 0.45,
      "mean_result": -5.2
    }
  ],
  "count": 2
}
```

**Use case**: Monitor which currencies are performing best

**Interpreting data**:
- `alpha`: Confidence it will WIN (higher = more confident)
- `beta`: Confidence it will LOSE (higher = less confident)
- `win_rate`: Percentage of winning trades (65% = 0.65)
- `mean_result`: Average profit per trade

---

### 4. GET `/api/learning/stats/:currency`
**Purpose**: Get detailed stats for a specific currency

**Request**:
```bash
# Get stats for EUR/USD
curl http://localhost:3001/api/learning/stats/EUR/USD

# Or with other formats
curl http://localhost:3001/api/learning/stats/EURUSD
```

**Response**:
```json
{
  "success": true,
  "stats": {
    "currency": "EUR/USD",
    "alpha": 27,
    "beta": 15,
    "wins": 26,
    "losses": 14,
    "total_trades": 40,
    "win_rate": 0.65,
    "mean_result": 22.3,
    "variance": 145.2
  }
}
```

**Use case**: Analyze performance of a specific currency

**Interpreting data**:
- `total_trades`: Number of trades for this currency
- `variance`: How consistent wins/losses are (lower = more consistent)
- `mean_result`: Average profit

---

### 5. GET `/api/learning/trends/:currency`
**Purpose**: See recent trades for a currency

**Request**:
```bash
# Get last 20 trades (default)
curl http://localhost:3001/api/learning/trends/EUR/USD

# Get last 50 trades
curl "http://localhost:3001/api/learning/trends/EUR/USD?limit=50"

# Get last 10 trades
curl "http://localhost:3001/api/learning/trends/EUR/USD?limit=10"
```

**Response**:
```json
{
  "success": true,
  "currency": "EUR/USD",
  "trades": [
    {
      "id": 1,
      "currency": "EUR/USD",
      "direction": "BUY",
      "profitLoss": 25.5,
      "timeframe": "1m",
      "confidence": 0.78,
      "timestamp": "2024-01-15T10:30:00.000Z",
      "isWin": true
    },
    {
      "id": 2,
      "currency": "EUR/USD",
      "direction": "SELL",
      "profitLoss": -5.2,
      "timeframe": "1m",
      "confidence": 0.62,
      "timestamp": "2024-01-15T10:31:00.000Z",
      "isWin": false
    }
  ],
  "count": 2
}
```

**Use case**: See what happened in recent trades

**Data fields**:
- `direction`: BUY or SELL
- `profitLoss`: Actual P/L in dollars
- `isWin`: true if profitLoss > 0
- `confidence`: How confident the AI was (0-1)

---

### 6. POST `/api/learning/trade`
**Purpose**: Manually record a trade (if not auto-recorded)

**Request**:
```bash
curl -X POST http://localhost:3001/api/learning/trade \
  -H "Content-Type: application/json" \
  -d '{
    "currency": "EUR/USD",
    "direction": "BUY",
    "profitLoss": 25.50,
    "timeframe": "1m",
    "confidence": 0.78
  }'
```

**Response**:
```json
{
  "success": true,
  "message": "Trade recorded"
}
```

**Use case**: 
- Manually test the system
- Record trades from other sources
- Backfill historical trade data

**Required fields**:
- `currency`: Currency pair (e.g., "EUR/USD")
- `direction`: "BUY" or "SELL"
- `profitLoss`: Numeric value (can be negative)

**Optional fields**:
- `timeframe`: Trading timeframe (e.g., "1m", "5m", "1h")
- `confidence`: Confidence level (0-1)

---

### 7. GET `/api/learning/export`
**Purpose**: Export ALL learning data (for backup/analysis)

**Request**:
```bash
curl http://localhost:3001/api/learning/export > learning_data.json
```

**Response**:
```json
{
  "success": true,
  "data": {
    "currencies": [
      {
        "currency": "EUR/USD",
        "alpha": 27,
        "beta": 15,
        "wins": 26,
        "losses": 14,
        "mean_result": 22.3,
        "variance": 145.2
      }
    ],
    "trades": [
      {
        "id": 1,
        "currency": "EUR/USD",
        "direction": "BUY",
        "profitLoss": 25.5,
        "timeframe": "1m",
        "confidence": 0.78,
        "timestamp": "2024-01-15T10:30:00.000Z"
      }
    ],
    "summary": {
      "totalTrades": 42,
      "totalWins": 27,
      "totalLosses": 15,
      "overallWinRate": 0.643,
      "overallMeanProfit": 18.5,
      "currencies": ["EUR/USD", "GBP/USD"]
    }
  }
}
```

**Use case**:
- Backup learning data
- Analyze trends in Excel/Python
- Share data with team
- Import into other systems

---

### 8. POST `/api/learning/reset`
**Purpose**: Clear ALL learning data and start fresh (⚠️ USE WITH CAUTION!)

**Request**:
```bash
curl -X POST http://localhost:3001/api/learning/reset
```

**Response**:
```json
{
  "success": true,
  "message": "Learning data reset"
}
```

**⚠️ WARNING**:
- This deletes ALL historical trades
- Cannot be undone
- System will start learning from scratch
- Win rate will drop to ~50% for next 100 trades

**Use case**:
- Start completely fresh after code changes
- Remove corrupted data
- Test system from zero state

**Recommended**: Export data BEFORE using reset:
```bash
# Backup first!
curl http://localhost:3001/api/learning/export > backup.json

# Then reset
curl -X POST http://localhost:3001/api/learning/reset
```

---

## Common Test Scenarios

### Scenario 1: First-Time Setup
```bash
# 1. Verify system is initialized
curl http://localhost:3001/api/learning/status

# 2. Check empty leaderboard
curl http://localhost:3001/api/learning/leaderboard

# 3. Verify recommendation (will be random)
curl http://localhost:3001/api/learning/recommend
```

### Scenario 2: Record Test Trades
```bash
# Win trade
curl -X POST http://localhost:3001/api/learning/trade \
  -H "Content-Type: application/json" \
  -d '{"currency":"EUR/USD","direction":"BUY","profitLoss":25.50,"confidence":0.78}'

# Loss trade
curl -X POST http://localhost:3001/api/learning/trade \
  -H "Content-Type: application/json" \
  -d '{"currency":"EUR/USD","direction":"SELL","profitLoss":-10.25,"confidence":0.62}'

# Win trade
curl -X POST http://localhost:3001/api/learning/trade \
  -H "Content-Type: application/json" \
  -d '{"currency":"GBP/USD","direction":"BUY","profitLoss":30.75,"confidence":0.85}'
```

### Scenario 3: Monitor Learning
```bash
# See all trades for a currency
curl "http://localhost:3001/api/learning/trends/EUR/USD?limit=20"

# Get stats
curl http://localhost:3001/api/learning/stats/EUR/USD

# See leaderboard
curl http://localhost:3001/api/learning/leaderboard

# Get recommendation
curl http://localhost:3001/api/learning/recommend
```

### Scenario 4: Backup & Reset
```bash
# Backup
curl http://localhost:3001/api/learning/export > my_learning_backup.json

# Verify backup
cat my_learning_backup.json | head -20

# Reset (start fresh)
curl -X POST http://localhost:3001/api/learning/reset

# Verify reset
curl http://localhost:3001/api/learning/leaderboard
# Should return empty array
```

---

## Response Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success - request completed |
| 400 | Bad request - invalid parameters |
| 503 | Learning system not initialized |
| 500 | Server error - check logs |

---

## Expected Behavior Over Time

### First 20 trades (Exploration Phase)
- Win rate: ~50% (random)
- Recommendation: Random currencies
- Alpha/Beta: Slowly building

### Trades 20-100 (Learning Phase)
- Win rate: 50-55% (starting to learn)
- Recommendation: Some preferences emerging
- Alpha/Beta: Clear patterns

### Trades 100-300 (Optimization Phase)
- Win rate: 55-65% (significant learning)
- Recommendation: Converging to best currencies
- Alpha/Beta: High confidence in winners

### Trades 300+ (Exploitation Phase)
- Win rate: 60-70%+ (stable learned behavior)
- Recommendation: Consistent top currencies
- Alpha/Beta: Very high confidence

---

## Debugging Tips

### If trades aren't recording:
1. Check `/api/learning/status` - is it initialized?
2. Look at backend logs for `[LEARNING]` messages
3. Try manually recording a trade with POST endpoint
4. Check P/L values are numeric, not null

### If recommendations are bad:
1. Not enough trades yet? (Need 100+ for reliable patterns)
2. Check leaderboard - any currencies have data?
3. Is P/L recording accurate?
4. Try `/api/learning/trends/:currency` to see recent trades

### If leaderboard is empty:
1. Have you recorded any trades?
2. Check with `/api/learning/export` to see all data
3. Try manual recording: POST `/api/learning/trade`
4. Check server logs for errors

---

## Performance Notes

- All queries are cached for speed
- Database persists across server restarts
- Each endpoint returns in <100ms typically
- Large exports (1000+ trades) may take 1-2 seconds

---

End of API Reference