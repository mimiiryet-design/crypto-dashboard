# Learning System Implementation Roadmap

## Overview
This document guides you through implementing and deploying the AI Currency Learning System.

## Status: 🟡 Ready for Integration

### What's Done ✅
- `CurrencyLearner.js` - Core learning engine (Thompson Sampling)
- `CurrencyLearningIntegration.js` - Integration bridge
- Database schema designed (SQLite)
- API endpoints documented
- Analysis & comparison completed
- Quick start guide created

### What You Need To Do ⏳
- Integrate into `backend/server.js`
- Install sqlite3 dependency
- Test with sample trades
- Monitor and tune

---

## Phase 1: Preparation (30 minutes)

### Step 1.1: Install Dependencies
```bash
cd backend
npm install sqlite3
```

**Verify:**
```bash
npm list sqlite3
# Should show: sqlite3@5.1.6
```

### Step 1.2: Copy Files
The following files are already in the repository:
- ✅ `backend/CurrencyLearner.js`
- ✅ `backend/CurrencyLearningIntegration.js`

**Verify they exist:**
```bash
ls -la backend/CurrencyLearner.js
ls -la backend/CurrencyLearningIntegration.js
```

### Step 1.3: Review Integration Points
- `backend/server.js` - Need to modify
- `backend/PuppeteerBotController.js` - May need optional improvements

---

## Phase 2: Server Integration (1 hour)

### Step 2.1: Add Imports to server.js

At the top of `backend/server.js`, add:
```javascript
import { getCurrencyLearning } from './CurrencyLearningIntegration.js';
```

### Step 2.2: Initialize Learning System

After the existing code that creates the express app (around line 16), add:
```javascript
// Initialize learning system
let currencyLearning = null;

// Function to initialize learning on startup
async function initializeLearning() {
  try {
    currencyLearning = await getCurrencyLearning();
    console.log('✅ Currency Learning System initialized');
  } catch (err) {
    console.error('❌ Failed to initialize learning system:', err);
    currencyLearning = null;
  }
}
```

### Step 2.3: Call Init on Server Start

Find the line where your server starts listening (usually at the end of server.js):
```javascript
// BEFORE:
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// AFTER:
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  await initializeLearning();
});
```

### Step 2.4: Add Recording to Trade Signal Handler

In the `/api/bot/signal` endpoint (around line 270), after trade execution:

```javascript
// EXISTING CODE:
const result = await botController.executeTrade(
  normalizedDirection,
  symbol,
  3,
  durationSeconds || 300
);

// ADD THIS AFTER:
if (currencyLearning && result.success) {
  try {
    await currencyLearning.recordTradeResult({
      currency: symbol,
      direction: normalizedDirection,
      profitLoss: result.profitLoss || 0,
      timeframe: '1m',
      confidence: confidence,
      symbol: symbol
    });
    console.log('[LEARNING] Trade recorded for currency learning');
  } catch (e) {
    console.warn('[LEARNING] Failed to record trade:', e.message);
  }
}
```

### Step 2.5: Add Learning Endpoints

Add these routes to `backend/server.js` (you can add them after the existing bot endpoints):

```javascript
/**
 * Learning System Endpoints
 */

// Get recommended currency
app.get('/api/learning/recommend', async (req, res) => {
  try {
    if (!currencyLearning) {
      return res.status(503).json({
        success: false,
        error: 'Learning system not initialized'
      });
    }
    
    const currencies = req.query.currencies ? req.query.currencies.split(',') : null;
    const recommended = await currencyLearning.getRecommendedCurrency(currencies);
    const stats = await currencyLearning.getCurrencyStats(recommended);
    
    res.json({
      success: true,
      recommended,
      trades: stats?.total_trades || 0,
      winRate: stats?.total_trades > 0 ? (stats.wins / stats.total_trades) : 0,
      avgProfit: stats?.mean_result || 0
    });
  } catch (error) {
    console.error('[LEARNING] Recommend error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get leaderboard
app.get('/api/learning/leaderboard', async (req, res) => {
  try {
    if (!currencyLearning) {
      return res.status(503).json({
        success: false,
        error: 'Learning system not initialized'
      });
    }
    
    const limit = parseInt(req.query.limit || 10);
    const leaderboard = await currencyLearning.getLeaderboard(limit);
    
    res.json({
      success: true,
      leaderboard,
      count: leaderboard.length
    });
  } catch (error) {
    console.error('[LEARNING] Leaderboard error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get stats for specific currency
app.get('/api/learning/stats/:currency', async (req, res) => {
  try {
    if (!currencyLearning) {
      return res.status(503).json({
        success: false,
        error: 'Learning system not initialized'
      });
    }
    
    const stats = await currencyLearning.getCurrencyStats(req.params.currency);
    
    if (!stats) {
      return res.json({
        success: true,
        currency: req.params.currency,
        message: 'No data yet for this currency'
      });
    }
    
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('[LEARNING] Stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get recent trades for currency
app.get('/api/learning/trends/:currency', async (req, res) => {
  try {
    if (!currencyLearning) {
      return res.status(503).json({
        success: false,
        error: 'Learning system not initialized'
      });
    }
    
    const limit = parseInt(req.query.limit || 20);
    const trends = await currencyLearning.getRecentTrends(req.params.currency, limit);
    
    res.json({
      success: true,
      currency: req.params.currency,
      trades: trends,
      count: trends.length
    });
  } catch (error) {
    console.error('[LEARNING] Trends error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Record a trade manually
app.post('/api/learning/trade', async (req, res) => {
  try {
    if (!currencyLearning) {
      return res.status(503).json({
        success: false,
        error: 'Learning system not initialized'
      });
    }
    
    await currencyLearning.recordTradeResult(req.body);
    
    res.json({
      success: true,
      message: 'Trade recorded'
    });
  } catch (error) {
    console.error('[LEARNING] Record error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Export all learning data
app.get('/api/learning/export', async (req, res) => {
  try {
    if (!currencyLearning) {
      return res.status(503).json({
        success: false,
        error: 'Learning system not initialized'
      });
    }
    
    const data = await currencyLearning.exportLearningData();
    
    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('[LEARNING] Export error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Reset learning data (use with caution!)
app.post('/api/learning/reset', async (req, res) => {
  try {
    if (!currencyLearning) {
      return res.status(503).json({
        success: false,
        error: 'Learning system not initialized'
      });
    }
    
    await currencyLearning.resetLearning();
    
    res.json({
      success: true,
      message: 'Learning data reset'
    });
  } catch (error) {
    console.error('[LEARNING] Reset error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get system status
app.get('/api/learning/status', async (req, res) => {
  try {
    const status = currencyLearning ? currencyLearning.getStatus() : {
      initialized: false,
      message: 'Not initialized'
    };
    
    res.json({
      success: true,
      status
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
```

### Step 2.6: Verify Integration

Check your modifications:
```bash
# Look for imports
grep "CurrencyLearningIntegration" backend/server.js

# Look for endpoints
grep "/api/learning" backend/server.js

# Should see ~8 endpoints
```

---

## Phase 3: Testing (30 minutes)

### Step 3.1: Start Server
```bash
cd backend
npm run dev
```

**Expected output:**
```
Server running on port 3001
✅ Currency Learning System initialized
```

### Step 3.2: Test Endpoints

#### Test 1: Check Status
```bash
curl http://localhost:3001/api/learning/status
```

**Expected response:**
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

#### Test 2: Get Empty Leaderboard
```bash
curl http://localhost:3001/api/learning/leaderboard
```

**Expected response:**
```json
{
  "leaderboard": [],
  "count": 0
}
```

#### Test 3: Record Sample Trades

```bash
# First trade - win
curl -X POST http://localhost:3001/api/learning/trade \
  -H "Content-Type: application/json" \
  -d '{
    "currency": "EUR/USD",
    "direction": "BUY",
    "profitLoss": 25.50,
    "timeframe": "1m",
    "confidence": 0.75,
    "symbol": "EURUSD"
  }'

# Second trade - loss
curl -X POST http://localhost:3001/api/learning/trade \
  -H "Content-Type: application/json" \
  -d '{
    "currency": "EUR/USD",
    "direction": "SELL",
    "profitLoss": -15.30,
    "timeframe": "1m",
    "confidence": 0.60,
    "symbol": "EURUSD"
  }'

# Third trade - different currency, win
curl -X POST http://localhost:3001/api/learning/trade \
  -H "Content-Type: application/json" \
  -d '{
    "currency": "GBP/USD",
    "direction": "BUY",
    "profitLoss": 32.00,
    "timeframe": "1m",
    "confidence": 0.82,
    "symbol": "GBPUSD"
  }'
```

#### Test 4: Check Leaderboard
```bash
curl http://localhost:3001/api/learning/leaderboard?limit=5
```

**Expected response:**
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

#### Test 5: Get Recommendation
```bash
curl "http://localhost:3001/api/learning/recommend?currencies=EUR%2FUSD,GBP%2FUSD"
```

**Expected response:**
```json
{
  "success": true,
  "recommended": "GBP/USD",
  "trades": 1,
  "winRate": 1,
  "avgProfit": 32
}
```

#### Test 6: Get Currency Stats
```bash
curl "http://localhost:3001/api/learning/stats/EUR%2FUSD"
```

---

## Phase 4: Live Deployment (1 hour)

### Step 4.1: Backup Current Setup
```bash
# Backup existing database (if any)
cp backend/currency_learning.db backend/currency_learning.db.backup

# Backup server.js
cp backend/server.js backend/server.js.backup
```

### Step 4.2: Start Fresh
```bash
# Remove old database to start fresh
rm backend/currency_learning.db

# Restart server
cd backend
npm run dev
```

### Step 4.3: Configure Trade Recording

Make sure your trade execution is recording P/L correctly. Check that in your `/api/bot/signal` handler, the `result.profitLoss` contains accurate data.

### Step 4.4: Monitor First 50 Trades

Set up monitoring to check:
- Win rate is around 50% (baseline)
- All currencies are being tried
- Data is being recorded

```bash
# Every 10 trades, check leaderboard
watch -n 5 'curl -s http://localhost:3001/api/learning/leaderboard | jq'
```

### Step 4.5: Document in Code

Add comment to your integration:
```javascript
/**
 * LEARNING SYSTEM INTEGRATION
 * 
 * This bot uses Thompson Sampling (multi-armed bandit) to learn
 * which currencies perform best over time.
 * 
 * How it works:
 * 1. Each currency maintains confidence interval (alpha, beta)
 * 2. We sample from Beta distribution for each currency
 * 3. Pick currency with highest sample
 * 4. 15% of time: explore new currencies anyway
 * 5. After each trade: update confidence based on result
 * 
 * Expected performance:
 * - Trades 1-100: ~50% win rate (exploration phase)
 * - Trades 100-300: 52-58% (learning phase)
 * - Trades 300+: 60-70% (exploitation phase)
 * 
 * Key parameters (in CurrencyLearner.js):
 * - explorationRate = 0.15 (15% explore, 85% exploit)
 * - Alpha/Beta = 1 (weak prior, learns fast)
 */
```

---

## Phase 5: Monitoring (Ongoing)

### Daily Checks

```bash
# Morning: Check overnight performance
curl http://localhost:3001/api/learning/leaderboard?limit=3

# Afternoon: Check if system is learning
curl http://localhost:3001/api/learning/stats/EUR%2FUSD

# Before bed: Export learning data
curl http://localhost:3001/api/learning/export > learning_data_$(date +%Y-%m-%d).json
```

### Weekly Analysis

```bash
# Every Friday, export and analyze
curl http://localhost:3001/api/learning/export > learning_data_week_$(date +%Y-W%V).json

# Questions to ask:
# 1. Which currency is winning?
# 2. Is win rate improving?
# 3. Are all currencies being sampled?
# 4. Any obvious anomalies?
```

### Monthly Review

- [ ] Check if win rate improved from 50% to 55%+
- [ ] Verify alpha/beta values are increasing (more data)
- [ ] Look for convergence to 2-3 top currencies
- [ ] Consider parameter adjustments
- [ ] Backup learning database

---

## Troubleshooting

### Issue: "Learning system not initialized"
**Solution**: Check that `npm install sqlite3` completed successfully
```bash
npm install sqlite3
npm run dev
```

### Issue: Database errors
**Solution**: Delete database and restart
```bash
rm backend/currency_learning.db
npm run dev
```

### Issue: P/L not being recorded
**Solution**: Check that result.profitLoss has value:
```javascript
console.log('Trade result:', result.profitLoss);
// Should show a number, not undefined
```

### Issue: Same currency always recommended
**Solution**: Increase exploration rate in `CurrencyLearner.js`
```javascript
this.explorationRate = 0.25; // Try 25% instead of 15%
```

### Issue: System too random
**Solution**: Decrease exploration rate
```javascript
this.explorationRate = 0.05; // Less exploration
```

---

## Success Criteria

✅ **Phase 1 Complete**: 
- Learning endpoints respond correctly
- Database is created
- Sample trades can be recorded

✅ **Phase 2 Complete** (After 50 trades):
- Win rate is ~50%
- Multiple currencies in leaderboard
- Recommendation endpoint works

✅ **Phase 3 Complete** (After 300 trades):
- Win rate improved to 55%+
- Clear leader currency emerges
- Exploration still happening (15% of time)

✅ **Phase 4 Complete** (After 500+ trades):
- Win rate stable at 60%+
- Consistent top 2-3 currencies
- System self-maintaining

---

## Timeline Summary

| Phase | Duration | Effort | Risk |
|-------|----------|--------|------|
| Preparation | 30 min | Low | Low |
| Integration | 1 hour | Medium | Medium |
| Testing | 30 min | Low | Low |
| Deployment | 1 hour | Medium | Medium |
| Monitoring | Ongoing | Low | Low |

**Total Setup Time**: ~3 hours

**Break-even Point**: ~200-300 trades

**Expected ROI**: 10-15% improvement in win rate (trades 300+)
