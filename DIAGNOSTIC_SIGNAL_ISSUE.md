# Signal Generation Diagnosis - Only SELL at 35%

## Problem Observed
- All symbols showing SELL at exactly 35% confidence
- No UP/DOWN directional signals appearing
- No BUY signals
- Confidence stuck at 35%

## Root Cause Analysis

### 1. Prediction Engine Issue
The `NeuralPricePrediction.predict()` method uses sigmoid activation with initial weights:
```javascript
weights = {
  price: 0.3, volume: 0.2, rsi: 0.15, macd: 0.15, sentiment: 0.1, momentum: 0.1
}
```

**Problem**: These weights, combined with the features being generated, likely produce sigmoid outputs in the 0.4-0.7 range, which returns "Hold" signals (confidence: 0.5).

### 2. Confidence Calculation Issue
`calculateConfidence()` averages:
- Technical: 0.8 (if exists)
- Patterns: 0.5 or 0.9 (usually 0.5 if no patterns detected)
- Sentiment: absolute value (likely 0.2-0.3)
- Predictions: 0.5 (default Hold signal confidence)

**Result**: Average ≈ 0.35-0.4, then -0.1 convergence penalty = 0.25-0.35 ≈ **35%**

### 3. Direction Determination Fallback
Since predictions are "Hold" with low confidence, `determineDirection()` falls back to technical thresholds:
```javascript
if (synthesizedScore > 0.06) return 'BUY';
if (synthesizedScore < -0.06) return 'SELL';
return 'HOLD';
```

**Result**: Technical score is consistently negative, so all signals become SELL.

## Solution Strategy

The issue is a combination of:
1. **Weak prediction engine** - needs better feature normalization and weight initialization
2. **Weak technical analysis** - technical scores consistently negative
3. **Weak confidence calculation** - no bonus for strong signals, only penalties

### Next Steps
1. ✅ Verify NeuralPricePrediction is calculating direction correctly
2. ✅ Check why technical scores are consistently negative
3. ✅ Increase prediction bias and improve feature scaling
4. ✅ Add debugging to see actual values being used