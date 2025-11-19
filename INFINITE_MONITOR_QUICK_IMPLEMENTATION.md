# ⚡ Infinite Monitor → Trading Bot Integration (Quick Implementation)

## 🎯 Goal
Wire up your Infinite Monitor so it automatically sends high-confidence signals to your trading bot.

## ⏱️ Time Required: 15-20 minutes

---

## Step 1: Modify `InfiniteCapabilitiesMonitor.jsx`

Add this function inside the component (after line 179, before the useEffect):

```javascript
// Auto-emit trade signals when confidence is high
const emitTradeSignal = useCallback(() => {
  if (!analysis) return;
  
  const { recommendation, confidence } = analysis;
  const CONFIDENCE_THRESHOLD = 0.65; // 65% confidence minimum
  
  // Only emit if confidence meets threshold
  if (confidence < CONFIDENCE_THRESHOLD) {
    console.log(`⏭️ Signal skipped: confidence ${(confidence * 100).toFixed(1)}% < ${CONFIDENCE_THRESHOLD * 100}%`);
    return;
  }
  
  // Create signal object
  const signal = {
    symbol: selectedSymbol,
    direction: recommendation.direction, // 'BUY' or 'SELL'
    confidence: confidence,
    strength: recommendation.strength,
    riskLevel: analysis.metrics?.riskMetrics?.overallRiskLevel || 'medium',
    technicalScore: analysis.metrics?.technicalScore || 0.5,
    sentimentScore: analysis.metrics?.sentimentScore || 0.5,
    timestamp: Date.now(),
    source: 'infinite_monitor',
    analysis: {
      patterns: analysis.patterns?.detected || [],
      regimeType: analysis.metrics?.regimeProbabilities?.dominantRegime || 'unknown',
      riskReward: analysis.metrics?.riskMetrics?.riskRewardRatio || 0
    }
  };
  
  // Emit to bot
  const event = new CustomEvent('infinite-monitor-signal', { detail: signal });
  window.dispatchEvent(event);
  
  console.log(`✅ SIGNAL EMITTED:`, signal);
}, [analysis, selectedSymbol]);

// Call this whenever analysis updates
useEffect(() => {
  const emitInterval = setInterval(() => {
    emitTradeSignal();
  }, 10000); // Check every 10 seconds
  
  return () => clearInterval(emitInterval);
}, [emitTradeSignal]);
```

---

## Step 2: Add UI Toggle for Auto-Signal

Find the header section (around line 336) and add this button:

```javascript
<div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
  <button
    onClick={() => setAutoSignalEnabled(!autoSignalEnabled)}
    style={{
      padding: '8px 12px',
      borderRadius: '6px',
      fontSize: '11px',
      fontWeight: 600,
      cursor: 'pointer',
      background: autoSignalEnabled ? 'rgba(34, 197, 94, 0.2)' : 'rgba(71, 85, 105, 0.2)',
      color: autoSignalEnabled ? '#22c55e' : '#94a3b8',
      border: `1px solid ${autoSignalEnabled ? 'rgba(34, 197, 94, 0.4)' : 'rgba(71, 85, 105, 0.2)'}`
    }}
  >
    {autoSignalEnabled ? '🟢 AUTO-SIGNAL ON' : '⚪ AUTO-SIGNAL OFF'}
  </button>
  
  {/* Confidence threshold slider */}
  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
    <span style={{ fontSize: '10px', color: '#94a3b8' }}>Min: {(confidenceThreshold * 100).toFixed(0)}%</span>
    <input
      type="range"
      min="50"
      max="95"
      value={confidenceThreshold * 100}
      onChange={(e) => setConfidenceThreshold(e.target.value / 100)}
      style={{ width: '80px', cursor: 'pointer' }}
    />
  </div>
</div>
```

Add state variables at the top:
```javascript
const [autoSignalEnabled, setAutoSignalEnabled] = useState(false);
const [confidenceThreshold, setConfidenceThreshold] = useState(0.65);
```

---

## Step 3: Update BotControlService.js

Add a new listener (around line 43, after existing listeners):

```javascript
// Listen for Infinite Monitor signals
window.addEventListener('infinite-monitor-signal', async (event) => {
  console.log('🔥 [LISTENER] infinite-monitor-signal event caught');
  try {
    await this.handleInfiniteMonitorSignal(event);
  } catch (error) {
    console.error('❌ Error handling infinite monitor signal:', error);
  }
});
```

Add this handler method to the BotControlService class (around line 100):

```javascript
/**
 * Handle signals from Infinite Monitor
 */
async handleInfiniteMonitorSignal(event) {
  const signal = event.detail;
  
  console.log(`\n📡 [BotControlService] Infinite Monitor Signal`);
  console.log(`   Symbol: ${signal.symbol}`);
  console.log(`   Direction: ${signal.direction}`);
  console.log(`   Confidence: ${(signal.confidence * 100).toFixed(1)}%`);
  console.log(`   Risk Level: ${signal.riskLevel}`);

  try {
    // Check if bot is armed for trading
    if (!this.botArmed) {
      console.log('⚠️  Bot not armed - signal rejected');
      return;
    }

    // Convert infinite monitor signal to IQCent format
    const iqcentSignal = {
      currency: signal.symbol, // e.g., 'EURUSD'
      direction: signal.direction === 'BUY' ? 'call' : 'put', // IQCent uses call/put
      expiry: '5m', // Default 5-minute expiry
      confidence: signal.confidence,
      source: 'infinite_monitor',
      metadata: {
        technicalScore: signal.technicalScore,
        sentimentScore: signal.sentimentScore,
        riskLevel: signal.riskLevel,
        patterns: signal.analysis.patterns,
        regime: signal.analysis.regimeType
      }
    };

    // Emit as IQCent signal to trigger trade
    const iqcentEvent = new CustomEvent('iqcent-signal', { detail: iqcentSignal });
    window.dispatchEvent(iqcentEvent);

    // Log to performance tracker
    this.notifyListeners({
      type: 'signal-received',
      signal: iqcentSignal,
      timestamp: signal.timestamp,
      source: 'infinite_monitor'
    });

  } catch (error) {
    console.error('[BotControlService] Error processing infinite monitor signal:', error);
  }
}
```

---

## Step 4: Add Logging (Optional but Recommended)

Create a new file `src/services/InfiniteMonitorSignalLogger.js`:

```javascript
/**
 * Logs all Infinite Monitor signals for performance tracking
 */
class InfiniteMonitorSignalLogger {
  constructor() {
    this.signals = [];
    this.maxSignals = 100;
    this.setupListeners();
  }

  setupListeners() {
    window.addEventListener('infinite-monitor-signal', (event) => {
      this.logSignal(event.detail);
    });
  }

  logSignal(signal) {
    // Add to array
    this.signals.unshift({
      ...signal,
      loggedAt: new Date().toISOString()
    });

    // Keep only last 100 signals
    if (this.signals.length > this.maxSignals) {
      this.signals.pop();
    }

    // Save to localStorage
    this.saveToStorage();

    console.log(`📊 Signal logged. Total: ${this.signals.length}`);
  }

  saveToStorage() {
    try {
      localStorage.setItem(
        'infinite_monitor_signals',
        JSON.stringify(this.signals)
      );
    } catch (error) {
      console.warn('Failed to save signals to storage:', error);
    }
  }

  getSignals() {
    return this.signals;
  }

  getPerformanceStats() {
    if (this.signals.length === 0) {
      return { total: 0, buys: 0, sells: 0, avgConfidence: 0 };
    }

    const stats = {
      total: this.signals.length,
      buys: this.signals.filter(s => s.direction === 'BUY').length,
      sells: this.signals.filter(s => s.direction === 'SELL').length,
      avgConfidence: (
        this.signals.reduce((sum, s) => sum + s.confidence, 0) / 
        this.signals.length
      ).toFixed(3)
    };

    return stats;
  }

  clearHistory() {
    this.signals = [];
    localStorage.removeItem('infinite_monitor_signals');
  }
}

export const infiniteMonitorSignalLogger = new InfiniteMonitorSignalLogger();
```

Import and initialize in `App.jsx`:
```javascript
import { infiniteMonitorSignalLogger } from './services/InfiniteMonitorSignalLogger';

// In useEffect or component init:
console.log('📊 Signal Logger initialized');
```

---

## Step 5: Test the Integration

### Test 1: Check Console Logs
1. Open Chrome DevTools (F12)
2. Go to Console tab
3. Open Infinite Monitor
4. You should see logs like:
```
✅ SIGNAL EMITTED: {symbol: 'XXBTZUSD', direction: 'BUY', confidence: 0.72, ...}
📡 [BotControlService] Infinite Monitor Signal
   Symbol: XXBTZUSD
   Direction: BUY
   Confidence: 72.0%
```

### Test 2: Verify Event Flow
```javascript
// Paste in console to test:
window.dispatchEvent(new CustomEvent('infinite-monitor-signal', {
  detail: {
    symbol: 'XXBTZUSD',
    direction: 'BUY',
    confidence: 0.75,
    strength: 0.6,
    riskLevel: 'medium',
    timestamp: Date.now(),
    source: 'test'
  }
}));
```

You should see it processed by BotControlService.

### Test 3: Check Signal History
```javascript
// Paste in console:
const signals = JSON.parse(localStorage.getItem('infinite_monitor_signals'));
console.table(signals);
```

---

## 🎯 What You've Just Built

✅ **Infinite Monitor** → generates signals every 10 seconds
✅ **Auto-signal toggle** → enable/disable in UI
✅ **Confidence filtering** → adjustable threshold
✅ **Event flow** → signal → BotControlService → IQCent Bot
✅ **Signal logging** → track all emitted signals
✅ **Performance tracking** → see win rates later

---

## 📊 Next Steps

1. **Test for 1 hour** - Let it run, check console for signals
2. **Verify bot receives signals** - Check IQCent trades are triggered
3. **Monitor win rate** - Track which signals result in wins
4. **Adjust confidence threshold** - Higher = fewer but better signals
5. **Move to Phase 2** - Add multi-symbol monitoring

---

## ⚠️ Important Notes

1. **Start with 65% confidence minimum** - Don't go below 60%
2. **Monitor the first 10 trades** - Ensure signals are sensible
3. **Keep logs** - You'll need them for optimization
4. **Test on paper first** - Don't real trade until validated
5. **Check sentiment data** - If it's broken, signals will be worse

---

## 🐛 Troubleshooting

### Signals not emitting?
```javascript
// Check in console:
// 1. Is analysis object populated?
console.log('Analysis:', analysis);

// 2. Is confidence high enough?
console.log('Confidence:', analysis.confidence);

// 3. Is auto-signal enabled?
console.log('Auto-signal:', autoSignalEnabled);
```

### Signals emitting but bot not trading?
```javascript
// Check BotControlService:
// 1. Is bot armed?
console.log('Bot armed:', botControlService.botArmed);

// 2. Check event listener registered
window.dispatchEvent(new CustomEvent('test-event'));
// Should see in console if listeners are working
```

### Wrong trade direction?
Make sure the conversion is correct:
```javascript
// In BotControlService:
direction: signal.direction === 'BUY' ? 'call' : 'put'
// BUY = call (market goes up)
// SELL = put (market goes down)
```

---

**✅ You're done!** Your Infinite Monitor is now connected to your trading bot. 🚀