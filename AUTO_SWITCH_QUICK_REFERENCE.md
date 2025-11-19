# 🚀 Auto-Switch Currencies - Quick Reference

## 5-Second Setup

1. **Open Infinite Monitor** → All symbols are auto-selected ✅
2. **Click "Auto-Signals ON"** → Control panel appears
3. **Click "🔄 Auto-Switch"** → Monitoring starts automatically

That's it! The system will now rotate through symbols automatically.

---

## What You'll See

### Before Auto-Switch
```
Auto-Signals OFF ⭕
↓
Auto-Signals ON ✅
↓
[No Auto-Switch controls visible]
```

### After Enabling Auto-Switch
```
Auto-Signals ON ✅ | 🔄 Auto-Switch | No-Signal Timeout: 30s | 📍 BTCUSDT
```

- **🔄 Auto-Switch**: Toggle button (cyan = ON, gray = OFF)
- **No-Signal Timeout slider**: Set how long to wait before switching (10-120s)
- **📍 Current Focus Symbol**: Shows which symbol is being monitored right now

---

## Real-Time Console (F12 → Console tab)

```
📍 [AutoSwitch] Monitoring BTCUSDT (2s since last signal, timeout: 30s)
📍 [AutoSwitch] Monitoring BTCUSDT (7s since last signal, timeout: 30s)
✅ Signal emitted for BTCUSDT!
⏱️ [AutoSwitch] Updated last signal time for BTCUSDT
📍 [AutoSwitch] Monitoring BTCUSDT (1s since last signal, timeout: 30s)
```

After 30 seconds of no new signal:
```
⏱️ [AutoSwitch] BTCUSDT has no signal for 30s, triggering switch...
🔄 [AutoSwitch] Switching focus from BTCUSDT → ETHUSDT (4 symbols without recent signals)
📍 [AutoSwitch] Monitoring ETHUSDT (0s since last signal, timeout: 30s)
```

---

## Timeout Recommendations

### ⚡ Aggressive (10-20s) - Fast Traders
- Switches currencies frequently
- Catches more trading opportunities
- Higher signal spam risk
- Best for scalpers

### ⚖️ Balanced (25-35s) - Day Traders
- Sweet spot for most traders
- Good mix of opportunities & stability
- Default 30 seconds recommended
- Works well with 60% confidence threshold

### 🛡️ Conservative (40-120s) - Long-term Traders
- Spends more time per symbol
- Fewer switches (less noise)
- Catches sustained trends
- Best for swing traders

---

## When Symbol Switches

The system switches symbols when:

✅ **30 seconds pass** without any signals on the current symbol (default timeout)

The system picks a new symbol based on:
1. **Symbols without recent signals** (haven't triggered in last 30s)
2. **Random selection** from available symbols (prevents bias)
3. **Falls back to first symbol** if all have recent signals

---

## Expected Behavior

### ✅ Normal
```
BTCUSDT monitoring → No signal for 30s → Switch to ETHUSDT
ETHUSDT monitoring → Signal emitted @ 15s → Reset timer
ETHUSDT monitoring → No signal for 30s → Switch to BNBUSDT
```

### ⚠️ Too Frequent Switching
```
If switching every 5-10 seconds:
→ Timeout too low
→ Increase timeout to 45-60s
→ Or signals not generating fast enough (lower confidence threshold)
```

### ⚠️ No Switching at All
```
If staying on same symbol > 60s:
→ Symbol keeps generating signals (don't switch yet!)
→ This is normal and good - signals are strong
→ Wait for signal to stop, then switching occurs
```

---

## Keyboard Controls

| Action | How |
|--------|-----|
| Disable Auto-Switch | Click 🔔 button |
| Change timeout | Drag the slider left/right |
| Switch exchange | Click KRAKEN / BINANCE / COINBASE / OKX button |
| See console logs | Press F12 and go to Console tab |

---

## Signal Flow

```
┌─────────────────────────────────────┐
│   Monitor BTCUSDT                   │
│   (Max 30 seconds)                  │
└──────────────┬──────────────────────┘
               │
         ┌─────┴──────┐
         │            │
      Signal ✅   No Signal ❌
         │            │
         │     ┌──────▼──────┐
         │     │ Switch to   │
         │     │ ETHUSDT     │
         │     │ Reset Timer │
         │     └──────┬──────┘
         │            │
         └────────┬───┘
                  │
              [REPEAT]
```

---

## Settings Combinations

### 📈 Maximum Opportunities
- **Timeout**: 15 seconds
- **Confidence**: 55% (lower = more signals)
- **Result**: Switches frequently, high signal volume

### ⚖️ Recommended Balance
- **Timeout**: 30 seconds ⭐ (default)
- **Confidence**: 60%
- **Result**: Good mix of signals and stability

### 🎯 High Quality Signals
- **Timeout**: 60 seconds
- **Confidence**: 75% (higher = fewer signals)
- **Result**: Fewer switches, higher quality signals

### 🛡️ Conservative Trading
- **Timeout**: 120 seconds
- **Confidence**: 80%
- **Result**: Minimal switches, very selective signals

---

## Troubleshooting

### ❌ Auto-Switch Button Doesn't Show
**Solution**: Enable "Auto-Signals ON" first (green button at bottom)

### ❌ Not Switching Every 30 Seconds
**Solution**: Signals are being emitted! This is normal. Symbol only switches when NO signals occur.

### ❌ All Symbols Showing Recent Signals
**Check Console**: Look for `🔄 [AutoSwitch] All symbols have recent signals, cycling back to first`
**Meaning**: Signals are being generated frequently (good!) - try increasing timeout.

### ❌ Only 1-2 Symbols in Currency List
**Solution**: You're on the wrong exchange. Each exchange has different symbols:
- Binance: 8 symbols
- Kraken: 6 symbols
- Coinbase: 8 symbols
- OKX: 8 symbols

---

## What Gets Tracked

Per symbol, the system tracks:
- ⏰ **Last signal time**: When signal was last emitted
- 📊 **Time elapsed**: How long since last signal
- 🔄 **Switch eligibility**: Whether symbol is ready for switching

All tracking happens **in real-time** using browser memory (no server calls).

---

## Tips & Tricks

### 💡 Monitor Console While Trading
- Open F12 Console tab
- Watch 📍 and ⏱️ messages
- Understand when/why symbols switch
- Helps optimize timeout settings

### 💡 Mix with Confidence Threshold
- Lower confidence = more signals = less switching
- Higher confidence = fewer signals = more switching
- Balance both settings for your trading style

### 💡 Test with Different Timeouts
- Start at 30s (default)
- If too many switches: increase to 45s or 60s
- If too few switches: decrease to 20s or 25s

### 💡 Combine with Other Features
- Works with all exchanges
- Works with multi-symbol analysis
- Works with confidence filtering
- Works with risk management

---

## Performance Impact

✅ **CPU**: Minimal (checks every 5 seconds)
✅ **Memory**: ~1KB per symbol tracked
✅ **Network**: None (everything local)
✅ **Browser UI**: No lag or freezing
✅ **Can run 24/7**: No performance degradation

---

## Sample Trading Session

```
09:26:15 AM - System starts monitoring BTCUSDT
09:26:25 AM - BTC signal emitted (70% confidence)
             Timer resets - will check in 30s
09:26:35 AM - Still monitoring BTCUSDT (10s since signal)
09:26:45 AM - Still monitoring BTCUSDT (20s since signal)
09:26:55 AM - No signal for 30s - SWITCHING...
             Now monitoring ETHUSDT
09:27:00 AM - ETH signal emitted (68% confidence)
             Timer resets
09:27:05 AM - Still monitoring ETHUSDT (5s since signal)
09:27:10 AM - BNB signal would trigger, but we're on ETH, so ignored
             (Only current symbol matters for switching)
09:27:15 AM - Still monitoring ETHUSDT (15s since signal)
09:27:25 AM - Still monitoring ETHUSDT (25s since signal)
09:27:35 AM - No signal for 30s - SWITCHING...
             Now monitoring XRP...
```

---

## Command Reference (Console)

You can manually check states in browser console:

```javascript
// See current focus symbol
window.currentFocusSymbol  // Returns 'BTCUSDT' or similar

// See signal timing data (if component exposes it)
window.lastSignalTimes  // Returns { 'BTCUSDT': 1234567890, ... }

// View console logs with 'AutoSwitch' filter:
// F12 → Console → filter: "AutoSwitch"
```

---

## Next Steps

1. ✅ Enable Auto-Signals ON
2. ✅ Enable Auto-Switch 🔄
3. ✅ Set timeout to 30 seconds (default)
4. ✅ Open Console (F12) to watch activity
5. ✅ Let it monitor - switch happens automatically
6. ✅ Adjust timeout based on your trading style

**That's it! You're ready to go.** 🚀