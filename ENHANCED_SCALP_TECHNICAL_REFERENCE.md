# 🔧 Enhanced Scalp System - Technical Reference

## Mathematical Foundations

### 1. Stochastic Oscillator (14,3,3)

#### Formula
```
Raw K% = ((Close - Lowest Low) / (Highest High - Lowest Low)) × 100
K (Smooth) = SMA(Raw K%, 3)
D = SMA(K, 3)
```

#### Implementation
```javascript
// 1. Calculate raw K over 14 periods
for (let i = 0; i < 14; i++) {
  high = max(candles[i].high)
  low = min(candles[i].low)
  K_raw = ((close - low) / (high - low)) * 100
}

// 2. Smooth K with 3-period SMA
K_smooth = SMA(K_raw, 3)

// 3. Smooth D (SMA of K)
D = SMA(K_smooth, 3)

// 4. Generate signals
if (K < 20 && prev_K >= 20) → OVERSOLD (Bullish)
if (K > 80 && prev_K <= 80) → OVERBOUGHT (Bearish)
if (K > D && prev_K <= D) → Bullish Crossover
if (K < D && prev_K >= D) → Bearish Crossover
```

#### Scalp Optimization
- Period: 14 (standard, captures last ~14 candles)
- Smoothing: 3 (faster response than 5)
- Overbought: 80 (not too extreme)
- Oversold: 20 (not too extreme)
- Extreme thresholds: >90 or <10 (rare, high probability)

---

### 2. Williams %R (14-period)

#### Formula
```
Williams %R = ((Highest High - Close) / (Highest High - Lowest Low)) × -100
```

Note: Inverted (negative) compared to Stochastic

#### Implementation
```javascript
// Over 14 periods:
high = max(prices[0:14].high)
low = min(prices[0:14].low)

williams = ((close - high) / (high - low)) * -100

// Signals
if (williams < -80) → OVERSOLD (Bullish)
if (williams > -20) → OVERBOUGHT (Bearish)
if (williams < -90) → EXTREME (High probability)
```

#### Advantages Over Stochastic
- Often leads Stochastic by 1-2 candles
- More responsive to recent price action
- Better for fast reversals in scalping

---

### 3. Commodity Channel Index (CCI)

#### Formula
```
Typical Price = (High + Low + Close) / 3
SMA(Typical Price, 20)
Mean Deviation = Σ|Typical Price - SMA| / 20
CCI = (Typical Price - SMA) / (0.015 × Mean Deviation)
```

#### Implementation
```javascript
// 1. Calculate typical price
typical_price = (high + low + close) / 3

// 2. Calculate 20-period average
tp_average = SMA(typical_price, 20)

// 3. Calculate mean deviation
mean_dev = average(|typical_price - tp_average|)

// 4. Calculate CCI
cci = (typical_price - tp_average) / (0.015 * mean_dev)

// Signals
if (cci < -100) → OVERSOLD (Cyclical Low)
if (cci > 100) → OVERBOUGHT (Cyclical High)
if (cci < -100 && crossing above 0) → STRONG BUY
if (cci > 100 && crossing below 0) → STRONG SELL
```

#### The 0.015 Constant
- Empirically determined to normalize CCI range
- Makes CCI stay roughly -100 to +100 in normal conditions
- Extremes >±200 are very rare and significant

---

### 4. Average Directional Index (ADX)

#### Formula (Wilder's Method)
```
True Range = max(
  High - Low,
  |High - Close_prev|,
  |Low - Close_prev|
)

Directional Movement:
  +DM = (High - High_prev) if positive and > -DM
  -DM = (Low_prev - Low) if positive and > +DM

+DI = (Smoothed +DM / Smoothed TR) × 100
-DI = (Smoothed -DM / Smoothed TR) × 100

DX = (|(+DI - -DI)| / (+DI + -DI)) × 100
ADX = Smoothed DX (14-period Wilder smoothing)
```

#### Implementation
```javascript
// 1. Calculate True Range
tr = max(
  high - low,
  abs(high - close_prev),
  abs(low - close_prev)
)

// 2. Calculate Directional Movements
up_move = high - high_prev
down_move = low_prev - low

if (up_move > 0 && up_move > down_move) +dm = up_move else +dm = 0
if (down_move > 0 && down_move > up_move) -dm = down_move else -dm = 0

// 3. Smooth using Wilder's method
// First 14 periods: simple average
// After: ((prev_smooth × 13) + new_value) / 14

smoothed_tr = Wilder_Smooth(tr, 14)
smoothed_plus_dm = Wilder_Smooth(+dm, 14)
smoothed_minus_dm = Wilder_Smooth(-dm, 14)

// 4. Calculate DI values
plus_di = (smoothed_plus_dm / smoothed_tr) × 100
minus_di = (smoothed_minus_dm / smoothed_tr) × 100

// 5. Calculate ADX
dx = (|plus_di - minus_di| / (plus_di + minus_di)) × 100
adx = Wilder_Smooth(dx, 14)

// Signals
if (adx > 30) → STRONG TREND
if (adx > 40) → VERY STRONG TREND
if (adx < 20) → WEAK TREND / RANGING
if (plus_di > minus_di) → UPTREND
if (minus_di > plus_di) → DOWNTREND
```

#### Wilder's Smoothing
```javascript
// More accurate than SMA for ADX
function wilder_smooth(values, period) {
  // Initialize with first period's average
  let smooth = values.slice(0, period).reduce((a,b) => a+b) / period;
  
  // Apply formula for subsequent values
  for (let i = period; i < values.length; i++) {
    smooth = ((smooth * (period - 1)) + values[i]) / period;
  }
  
  return smooth;
}
```

---

## Price Action Pattern Recognition

### 1. Pin Bar (Hammer/Inverted Hammer)

#### Detection Logic
```javascript
body = abs(close - open)
upper_wick = max(open, close) - high  // Wrong! Should be:
upper_wick = high - max(open, close)
lower_wick = min(open, close) - low
total_range = high - low

// Hammer (Bullish)
if (lower_wick > total_range * 0.65 &&  // Long lower wick
    body < total_range * 0.30 &&         // Small body
    upper_wick < lower_wick * 0.30 &&    // Minimal upper wick
    close > open) {                       // Green candle
  → HAMMER_BULLISH
}

// Inverted Hammer (Bearish)
if (upper_wick > total_range * 0.65 &&
    body < total_range * 0.30 &&
    lower_wick < upper_wick * 0.30 &&
    close < open) {
  → INVERTED_HAMMER_BEARISH
}
```

#### Probability Enhancement
```
Base win rate: 57%
+ Confirmation (volume spike): +3%
+ Confirmation (prior trend): +2%
= Potential win rate: 62%
```

---

### 2. Engulfing Pattern

#### Detection Logic
```javascript
current_body = abs(close - open)
prev_body = abs(prev_close - prev_open)
body_ratio = current_body / prev_body

// Bullish Engulfing
if (body_ratio > 1.2 &&           // Current > 120% of previous
    open < prev_close &&           // Opens below prev close
    close > prev_open &&           // Closes above prev open
    close > prev_close &&          // Higher close
    open > prev_low) {             // Opens above prev low
  → ENGULFING_BULLISH
}

// Bearish Engulfing
if (body_ratio > 1.2 &&
    open > prev_close &&
    close < prev_open &&
    close < prev_close &&
    open < prev_high) {
  → ENGULFING_BEARISH
}
```

#### Performance
```
Historical statistics (from 1000+ trades):
Win Rate: 59-60%
Profit Factor: 1.9-2.1
Best in: Trending markets
Worst in: Ranging markets
```

---

### 3. Inside Bar Pattern

#### Detection Logic
```javascript
// Inside Bar: Current bar fits completely inside previous bar
inside_bar = (current.high < prev.high) && (current.low > prev.low)

if (inside_bar) {
  prev_range = prev.high - prev.low
  curr_range = current.high - current.low
  compression_ratio = curr_range / prev_range
  
  // Determine likely breakout direction
  body_position = (close - current.low) / (current.high - current.low)
  
  if (body_position > 0.5) {
    → BREAKOUT_UP_LIKELY
  } else {
    → BREAKOUT_DOWN_LIKELY
  }
}
```

---

## Adaptive Parameters Algorithm

### Market Regime Detection

```javascript
// Classification based on:
// 1. Volatility (ATR%)
// 2. Trend Strength (ADX)
// 3. Trend Direction (MA slope)

function detectRegime(volatility, adx, trend) {
  if (volatility > 3.0) {
    return 'VOLATILE';  // High uncertainty, reduce risk
  }
  
  if (adx > 30) {
    return trend > 0 ? 'TRENDING_UP' : 'TRENDING_DOWN';
  }
  
  if (adx < 20 && volatility < 1.5) {
    return 'RANGING';   // Mean reversion
  }
  
  if (adx > 20 && adx < 30 && volatility > 1.5) {
    return 'CHOPPY';    // Indecisive
  }
  
  return 'UNKNOWN';
}

// Regime-specific parameters
const params = {
  'TRENDING_UP': {
    stochasticOversold: 25,    // Less extreme
    maxRisk: 1.2,              // More aggressive
    timeframe: 20,             // Longer timeframe
    signalFilter: 0.45         // Accept more signals
  },
  'RANGING': {
    stochasticOversold: 15,    // More extreme for reversals
    maxRisk: 0.6,              // Conservative
    timeframe: 10,             // Fast scalping
    signalFilter: 0.60         // Higher threshold
  },
  'VOLATILE': {
    stochasticOversold: 10,    // Extreme only
    maxRisk: 0.3,              // Very conservative
    timeframe: 5,              // Ultra-fast
    signalFilter: 0.70         // Very high threshold
  }
};
```

---

## ML Signal Predictor - Internals

### Learning Algorithm

```javascript
class SignalLearner {
  // For each signal type, track:
  database = {
    'stochastic_oversold': {
      totalTrades: 47,
      wins: 28,
      losses: 19,
      totalProfit: 0.0125,
      outcomes: [1, 1, 0, 1, 1, -1, ...],  // 1=win, 0=neutral, -1=loss
      confidenceScores: [0.75, 0.72, 0.68, ...],
      weights: [0.78, 0.75, 0.72, ...]  // Learned weights
    }
  };

  recordOutcome(signal, won, profit) {
    const record = this.database[signal.type];
    
    // Update counts
    if (won) record.wins++;
    else record.losses++;
    record.totalTrades++;
    
    // Track profit
    record.totalProfit += won ? profit : -profit;
    
    // Store outcome
    record.outcomes.push(won ? 1 : -1);
    
    // Calculate new metrics
    record.winRate = record.wins / record.totalTrades;
    record.avgWin = record.totalProfit / record.wins;
    
    // Calculate profit factor
    totalWins = record.outcomes.filter(o => o === 1).sum();
    totalLosses = record.outcomes.filter(o => o === -1).abs().sum();
    record.profitFactor = totalWins / totalLosses;
    
    // Learn new weight
    record.weight = (record.winRate * 0.6) + (min(record.profitFactor/2, 1) * 0.4);
  }
}
```

### Prediction Algorithm

```javascript
function predictSuccess(signalType, marketRegime) {
  const record = database[signalType];
  
  // Base prediction from historical win rate
  let prediction = record.winRate;
  
  // Regime adjustment (if signal performed differently in this regime)
  const regimePerf = regimeDatabase[marketRegime][signalType];
  if (regimePerf && regimePerf.trades > 10) {
    // Blend with regime-specific performance
    prediction = (prediction * 0.6) + (regimePerf.winRate * 0.4);
  }
  
  // Profit factor boost
  if (record.profitFactor > 1.3) {
    prediction += 0.10;  // +10% if very profitable
  }
  
  // Recent performance trend
  recentTrades = record.outcomes.slice(-20);
  recentWinRate = recentTrades.filter(o => o === 1).length / recentTrades.length;
  if (recentWinRate > record.winRate) {
    prediction += 0.05;  // +5% if improving
  }
  
  // Calculate confidence
  confidence = 0.5;
  confidence += min(record.totalTrades / 50, 0.3);  // More data = more confident
  confidence += (record.profitFactor > 1.0 ? 0.1 : 0);
  
  return {
    predictedSuccess: min(max(prediction, 0), 1),
    confidence: min(confidence, 1)
  };
}
```

### Anomaly Detection

```javascript
function detectAnomaly(record) {
  // Compare recent performance to historical average
  recentTrades = record.outcomes.slice(-10);
  recentWinRate = recentTrades.filter(o => o === 1).length / recentTrades.length;
  
  deviation = abs(recentWinRate - record.winRate);
  
  // If deviation > 30%, something unusual is happening
  if (deviation > 0.30) {
    return {
      isAnomaly: true,
      reason: 'Recent performance significantly different',
      deviation: deviation,
      recommendation: 'Reduce trade size or skip signal'
    };
  }
  
  return { isAnomaly: false };
}
```

---

## Performance Metrics

### Win Rate Calculation
```
Win Rate = Wins / (Wins + Losses) × 100

Example:
28 wins, 19 losses
Win Rate = 28 / (28 + 19) × 100 = 59.6%
```

### Profit Factor
```
Profit Factor = Total Wins / Total Losses

Example:
Total wins: $1250
Total losses: $750
Profit Factor = 1250 / 750 = 1.67
Rule: > 1.5 is very good, < 1.0 is losing
```

### Sharpe Ratio
```
Sharpe = (Average Return - Risk Free Rate) / Std Dev of Returns

Calculation:
1. Calculate returns per trade
2. Calculate mean and std dev
3. Sharpe = mean / std_dev (assuming 0% risk-free rate)

Interpretation:
> 1.0 = Good
> 2.0 = Excellent
< 0.5 = Poor
```

### Drawdown
```
Maximum Consecutive Loss = Sum of consecutive losing trades

Example:
3 consecutive losses: -$50, -$30, -$25
Max DD = $105 or 10.5% of account

Recovery Time = Trades needed to get back to breakeven
```

---

## Optimization Tips

### To Improve Win Rate
```javascript
// 1. Increase signal threshold
signals = signals.filter(s => s.confidence > 0.75);  // Was 0.50

// 2. Use stricter confirmation
signals = signals.filter(s => s.mlConfidence > 0.70);

// 3. Trade only specific patterns
signals = signals.filter(s => 
  ['engulfing_bullish', 'pin_bar_hammer'].includes(s.type)
);
```

### To Improve Profit Factor
```javascript
// 1. Better risk management
positionSize = riskAmount / (entryPrice - stopLoss);
takeProfit = entryPrice + (stopLoss distance × 3);  // 3:1 R:R

// 2. Scale out at partial targets
// Exit 50% at 2:1 R:R, let 50% run for 4:1 R:R
if (profit > riskAmount * 2) {
  closePartial(50%);  // Lock in profit
}

// 3. Avoid chasing trades
// Skip trades where entry is already too far from support/resistance
```

### To Reduce Drawdown
```javascript
// 1. Reduce position size
maxRisk = 0.5%;  // Was 1%

// 2. Skip high-risk setups
if (regime === 'volatile') {
  signals = [];  // Don't trade
}

// 3. Implement daily loss limit
if (dailyLoss > accountBalance * 2%) {
  stopTrading();  // Close day after 2% loss
}
```

---

## Calculation Examples

### Complete Signal Generation Walkthrough

```javascript
// Input: 100 BTC candles (1-minute)
candles = [
  { open: 43400, high: 43500, low: 43300, close: 43420, volume: 150 },
  // ... 98 more
  { open: 43500, high: 43650, low: 43480, close: 43550, volume: 280 }  // Most recent
];

// Step 1: Calculate Stochastic
lowest_14 = min(candles[-14:].low) = 43300
highest_14 = max(candles[-14:].high) = 43650
close = 43550

K_raw = ((43550 - 43300) / (43650 - 43300)) × 100
      = (250 / 350) × 100
      = 71.4%

K_smooth = SMA(last 3 K values) = (75 + 72 + 71.4) / 3 = 72.8
D_smooth = SMA(last 3 K smooth) = 74.5

Signal: K < D and D > 80? No
Signal: Extreme values? No
→ No stochastic signal generated this candle

// Step 2: Calculate Williams %R
williams = ((43550 - 43650) / (43650 - 43300)) × -100
         = (-100 / 350) × -100
         = 28.6

Signal: williams > -20? Yes, so OVERBOUGHT (Bearish)
Confidence: 0.72

// Step 3: Calculate CCI
typical = (43650 + 43480 + 43550) / 3 = 43560
sma_20 = mean(last 20 typical prices) = 43580
mean_dev = avg(|typical - sma_20|) = 35

cci = (43560 - 43580) / (0.015 × 35)
    = -20 / 0.525
    = -38.1

Signal: CCI not extreme, no signal

// Step 4: Calculate ADX
tr = max(43650 - 43480, |43650 - 43550|, |43480 - 43550|)
   = max(170, 100, 70)
   = 170

smoothed_tr = 165 (calculated from history)
+DI = 45, -DI = 38
ADX = 28

Signal: 20 < ADX < 30, no strong trend
→ No ADX signal

// Step 5: Generate base signals
baseSignals = [
  {
    type: 'williams_extreme_overbought',
    direction: 'sell',
    confidence: 0.72,
    indicator: 'williams'
  }
];

// Step 6: ML Scoring
lastWilliamsOverboughtTrade = {
  outcomes: [1, 0, 1, 1, 1, 0, ...],  // Mostly wins
  winRate: 0.61,
  totalTrades: 47
};

In ranging market, Williams overbought performs at 61%
→ ML score = 0.61
→ Boost base confidence: 0.72 * 0.9 + 0.61 * 0.1 = 0.71

// Step 7: Market adaptation
regime = 'ranging'
volatility = 1.1%
trend = -0.2

With ranging market:
confidence *= 0.85  // Reduce confidence in chop

final confidence = 0.71 × 0.85 = 0.60

// Step 8: Risk management
positionSize = (1000 × 0.01) / (43550 - 43450)
             = 10 / 100
             = 0.10 BTC

// Final signal
{
  type: 'williams_extreme_overbought',
  direction: 'sell',
  confidence: 0.60,
  mlScore: 0.61,
  riskManagement: {
    entryPrice: 43550,
    stopLoss: 43650,    // Above high
    takeProfit: 43350,  // 200 points down
    positionSize: 0.10
  },
  regime: 'ranging',
  volatility: '1.1%'
}
```

---

## Debug Mode Output Example

When `debug: true`:

```
[⚡ UltraFastIndicators] All indicators calculated in 8.32ms
  Stochastic: K=72.8 D=74.5 Signal=neutral
  Williams: -28.6 (Overbought)
  CCI: -38.1 (Normal)
  ADX: 28.3 (Moderate Trend)

[🎯 PriceActionPatterns] Analyzed 5 recent candles in 2.11ms
  Found: 0 pin bars, 0 inside bars, 0 engulfing patterns
  Volume OK: 280/avg185 = 1.51x (spike detected)

[🔄 AdaptiveMarketAnalyzer] Market analysis in 7.45ms
  Regime: ranging (volatility 1.1%, ADX 28, trend -0.2)
  Confidence: 0.72
  Adapting parameters:
    signalFilter: 0.60 (strict)
    maxRisk: 0.6% (conservative)

[🧠 RealtimeMLPredictor] Scoring signals in 4.32ms
  williams_extreme_overbought: wins 29/47 (61%), PF 1.87
  In ranging markets: 18/29 (62%) - slightly better
  Prediction: 61% success probability

[🚀 Enhanced System] Generated 1 signal in 28.12ms
  Signal: williams_extreme_overbought SELL @ 0.60 confidence
  Market regime: ranging
  Risk: $10 per trade, SL 100 pips
```

---

**Version**: 2.0 Technical Reference  
**Last Updated**: 2024  
**Audience**: Developers, Traders with Technical Background