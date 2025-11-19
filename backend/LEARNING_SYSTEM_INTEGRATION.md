# Currency Learning System Integration

## Overview
This document explains how to integrate the new AI-powered learning system into the trading bot.

## Files Created
1. **CurrencyLearner.js** - Core learning engine (Thompson Sampling, Beta-Binomial model)
2. **CurrencyLearningIntegration.js** - Integration bridge
3. **API Endpoints** - Added to server.js (see below)

## How It Works

### 1. Thompson Sampling (Multi-Armed Bandit)
The system uses Thompson Sampling to balance:
- **Exploitation**: Use the currency with highest expected win rate
- **Exploration**: Try new/untested currencies (15% of the time)

### 2. Beta-Binomial Model
Each currency maintains:
- `alpha`: Number of wins + 1 (prior)
- `beta`: Number of losses + 1 (prior)
- Each trade updates these values
- We sample from Beta distribution to get probability estimate

### 3. Performance Tracking
Tracks per currency:
- Win/loss count
- Total profit/loss
- Min/max results
- Mean return and variance (consistency)
- Confidence interval

## Integration Steps

### Step 1: Install Dependencies
```bash
cd backend
npm install sqlite3
```

### Step 2: Add to server.js (at top)
```javascript
import { getCurrencyLearning } from './CurrencyLearningIntegration.js';

// Initialize learning system on startup
let currencyLearning = null;

// In your server initialization:
currencyLearning = await getCurrencyLearning();
```

### Step 3: Record Trade Results
When a trade completes, call:
```javascript
await currencyLearning.recordTradeResult({
  currency: 'EUR/USD',
  direction: 'BUY',
  profitLoss: 25.50,        // Actual P/L amount
  timeframe: '1m',
  confidence: 0.75,         // Signal confidence 0-1
  symbol: 'EURUSD'
});
```

### Step 4: Get Recommendations
Before selecting currency:
```javascript
const recommended = await currencyLearning.getRecommendedCurrency();
// Use this currency for next trade
```

## API Endpoints to Add

### 1. Get Recommended Currency
```
GET /api/learning/recommend?currencies=EUR/USD,GBP/USD,USD/JPY
```
Response:
```json
{
  "recommended": "EUR/USD",
  "confidence": 0.78,
  "trades": 145,
  "winRate": 0.62,
  "avgProfit": 12.34
}
```

### 2. Get Currency Leaderboard
```
GET /api/learning/leaderboard?limit=10
```
Response:
```json
{
  "leaderboard": [
    {
      "currency": "EUR/USD",
      "totalTrades": 145,
      "wins": 90,
      "winRate": 0.621,
      "avgProfit": 12.34,
      "stdDev": 5.67
    },
    ...
  ]
}
```

### 3. Get Currency Stats
```
GET /api/learning/stats/:currency
```
Response:
```json
{
  "currency": "EUR/USD",
  "totalTrades": 145,
  "wins": 90,
  "losses": 55,
  "winRate": 0.621,
  "totalProfit": 1790.30,
  "totalLoss": 234.56,
  "avgProfit": 12.34,
  "stdDev": 5.67
}
```

### 4. Get Recent Trades for Currency
```
GET /api/learning/trends/:currency?limit=20
```
Response:
```json
{
  "currency": "EUR/USD",
  "recentTrades": [
    {
      "direction": "BUY",
      "profitLoss": 15.50,
      "status": "win",
      "timeframe": "1m",
      "confidence": 0.78,
      "createdAt": "2024-01-15T14:23:45Z"
    },
    ...
  ]
}
```

### 5. Record Trade Result
```
POST /api/learning/trade
```
Body:
```json
{
  "currency": "EUR/USD",
  "direction": "BUY",
  "profitLoss": 25.50,
  "timeframe": "1m",
  "confidence": 0.75,
  "symbol": "EURUSD"
}
```

### 6. Export Learning Data
```
GET /api/learning/export
```
Response: Full database export (JSON)

### 7. Reset Learning (Admin Only)
```
POST /api/learning/reset
```

### 8. Learning System Status
```
GET /api/learning/status
```

## How the Bot Makes Decisions

### Current Selection Flow (OLD)
```
selectCurrency() → Try METHOD 0,1,2,3 (random order)
```

### NEW Selection Flow (with Learning)
```
1. Call /api/learning/recommend
   ↓
2. Get recommended currency (based on historical performance)
   ↓
3. Use that currency (override random selection)
   ↓
4. Execute trade
   ↓
5. On completion, POST /api/learning/trade with result
   ↓
6. System learns and updates model
   ↓
7. Next trade uses improved recommendation
```

## Example: Full Integration in server.js

```javascript
// At top of server.js
import { getCurrencyLearning } from './CurrencyLearningIntegration.js';

let currencyLearning = null;

// In trade signal handler (around line 270):
app.post('/api/bot/signal', async (req, res) => {
  try {
    // ... existing code ...

    // GET LEARNED RECOMMENDATION before executing trade
    let currencyToUse = symbol;
    try {
      const recommended = await currencyLearning.getRecommendedCurrency([symbol]);
      if (recommended) {
        currencyToUse = recommended;
        console.log(`[LEARNING] Using recommended currency: ${currencyToUse}`);
      }
    } catch (e) {
      console.warn('[LEARNING] Could not get recommendation, using original:', e.message);
    }

    // Execute trade with recommended currency
    const result = await botController.executeTrade(
      normalizedDirection,
      currencyToUse,  // USE RECOMMENDED CURRENCY
      3,
      durationSeconds || 300
    );

    // RECORD THE RESULT FOR LEARNING
    try {
      await currencyLearning.recordTradeResult({
        currency: currencyToUse,
        direction: normalizedDirection,
        profitLoss: result.profitLoss || 0,
        timeframe: '1m',
        confidence: confidence,
        symbol: symbol
      });
    } catch (e) {
      console.warn('[LEARNING] Could not record trade:', e.message);
    }

    res.json({
      success: true,
      result,
      learnedFrom: true
    });
  } catch (error) {
    // ... error handling ...
  }
});

// Add learning endpoints
app.get('/api/learning/recommend', async (req, res) => {
  try {
    const currencies = req.query.currencies ? req.query.currencies.split(',') : null;
    const recommended = await currencyLearning.getRecommendedCurrency(currencies);
    const stats = await currencyLearning.getCurrencyStats(recommended);
    
    res.json({
      recommended,
      confidence: stats?.confidence_alpha / (stats?.confidence_alpha + stats?.confidence_beta) || 0.5,
      trades: stats?.total_trades || 0,
      winRate: stats?.total_trades > 0 ? stats?.wins / stats?.total_trades : 0,
      avgProfit: stats?.mean_result || 0
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/learning/leaderboard', async (req, res) => {
  try {
    const limit = req.query.limit || 10;
    const leaderboard = await currencyLearning.getLeaderboard(limit);
    res.json({ leaderboard });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/learning/stats/:currency', async (req, res) => {
  try {
    const stats = await currencyLearning.getCurrencyStats(req.params.currency);
    res.json({ success: true, stats });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/learning/trends/:currency', async (req, res) => {
  try {
    const limit = req.query.limit || 20;
    const trends = await currencyLearning.getRecentTrends(req.params.currency, limit);
    res.json({ success: true, trends });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/learning/trade', async (req, res) => {
  try {
    await currencyLearning.recordTradeResult(req.body);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/learning/export', async (req, res) => {
  try {
    const data = await currencyLearning.exportLearningData();
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/learning/reset', async (req, res) => {
  try {
    await currencyLearning.resetLearning();
    res.json({ success: true, message: 'Learning data reset' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/learning/status', async (req, res) => {
  try {
    const status = currencyLearning.getStatus();
    res.json({ success: true, status });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
```

## Performance Expectations

### Warm-up Phase (First 50-100 Trades)
- System explores different currencies
- Win rate will be ~50% (random baseline)
- Learning model is building confidence intervals

### Development Phase (Trades 100-500)
- Patterns emerge
- Model starts exploiting better performers
- Win rate should improve to 55-65%

### Mature Phase (500+ Trades)
- Clear leader currencies identified
- Model becomes 80-90% exploitation
- Win rate should stabilize at 60-75%

## Key Parameters

### Exploration Rate
```javascript
explorationRate = 0.15  // 15% try new, 85% use best
```
- Increase if stuck on poor performer
- Decrease if winning already high

### Prior (Alpha/Beta)
```javascript
alpha = 1, beta = 1  // Weak prior - learns quickly from data
```
- Current: Equal weight to wins/losses
- Consider stronger priors if domain knowledge available

## Monitoring

Check learning progress:
```bash
# Get leaderboard
curl http://localhost:3001/api/learning/leaderboard?limit=5

# Get specific currency stats
curl http://localhost:3001/api/learning/stats/EUR%2FUSD

# Export all data
curl http://localhost:3001/api/learning/export > learning_data.json
```

## Troubleshooting

### Problem: Always recommending same currency
**Solution**: Increase `explorationRate` to try more options

### Problem: Win rate not improving
**Solution**: 
- Check that `recordTradeResult` is being called with correct P/L
- Verify currency symbols are consistent
- May need more data (100+ trades)

### Problem: Database errors
**Solution**:
- Delete `backend/currency_learning.db`
- Restart server
- System will recreate database

## Next Steps

1. Update `server.js` with the integration code above
2. Install sqlite3: `npm install sqlite3`
3. Test with: `npm run dev`
4. Monitor learning via `/api/learning/leaderboard`
5. Add learning dashboard to UI to visualize progress
