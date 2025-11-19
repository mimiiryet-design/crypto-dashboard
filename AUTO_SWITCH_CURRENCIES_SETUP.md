# ⚡ Auto-Switch Currencies Feature - Setup Guide

## Overview
Implemented two key features for the Infinite Monitor:
1. **Pre-select all currencies** - All symbols are now pre-selected in the "Monitor Currencies (Multi-Select)" tab
2. **Auto-switch between currencies** - Automatically rotates to the next currency if no signal is triggered within the timeout period

## What's New

### 1. Pre-Selected All Symbols ✅
When you open the Infinite Monitor or switch exchanges, **all available symbols are automatically selected**:
- **Binance**: BTCUSDT, ETHUSDT, BNBUSDT, XRPUSDT, ADAUSDT, SOLUSDT, DOGEUSDT, LTCUSDT
- **Kraken**: XXBTZUSD, XETHZUSD, XXRPZUSD, XLTCZUSD, XZECZUSD, DOTUSD
- **Coinbase**: BTC-USD, ETH-USD, LINK-USD, XRP-USD, ADA-USD, SOL-USD, DOGE-USD, LTC-USD
- **OKX**: BTC-USDT, ETH-USDT, BNB-USDT, XRP-USDT, ADA-USDT, SOL-USDT, DOGE-USDT, LTC-USDT

### 2. Auto-Switch Currencies 🔄
When **Auto-Signals ON** is enabled, a new **Auto-Switch** control panel appears with:

#### Controls:
- **🔄 Auto-Switch Toggle**: Enable/disable automatic currency switching
- **No-Signal Timeout Slider**: Set how long to wait before switching (10-120 seconds, default: 30s)
- **📍 Current Focus Symbol**: Shows which symbol is currently being monitored

#### How It Works:
1. System monitors the currently focused symbol for signals
2. If no signal is triggered within the timeout period → system switches to the next symbol
3. Symbols without recent signals are available for switching
4. If all symbols have recent signals, the system cycles back to the first symbol
5. Checks occur every 5 seconds to ensure responsive switching

## Configuration Options

### Auto-Switch Timeout (seconds)
- **Minimum**: 10 seconds (very aggressive, switches frequently)
- **Default**: 30 seconds (balanced approach)
- **Maximum**: 120 seconds (conservative, waits longer per symbol)

Adjust based on your trading style:
- **Scalpers** (fast traders): Use 15-30 seconds
- **Day traders**: Use 30-45 seconds
- **Swing traders**: Use 60+ seconds

## State Tracking

The system tracks for each symbol:
- **Last signal emission time**: When was the last signal triggered
- **Time since last signal**: Automatically calculated
- **Signal emission count**: Total signals emitted per session

## Console Logging

Watch the browser console (F12) for detailed logging:
```
🔄 [AutoSwitch] Switching focus from BTCUSDT → ETHUSDT (3 symbols without recent signals)
📍 [AutoSwitch] Monitoring ETHUSDT (12s since last signal, timeout: 30s)
⏱️ [AutoSwitch] Updated last signal time for ETHUSDT
```

## UI Indicators

- **🔄 Auto-Switch Button**: 
  - Cyan/blue when ENABLED (auto-switching active)
  - Gray when DISABLED (manual focus only)

- **📍 Current Focus Symbol Badge**: 
  - Shows which symbol the system is currently monitoring
  - Only visible when Auto-Signals ON and monitoring active

- **No-Signal Timeout Display**: 
  - Shows current timeout setting in seconds
  - Adjustable via slider (10s to 120s)

## Technical Implementation

### State Management:
```javascript
const [currentFocusSymbol, setCurrentFocusSymbol] = useState(null);
const [autoSwitchEnabled, setAutoSwitchEnabled] = useState(true);
const [autoSwitchTimeout, setAutoSwitchTimeout] = useState(30000); // ms
const lastSignalTimePerSymbolRef = useRef({}); // Track per-symbol signal times
```

### Auto-Switch Logic:
- Runs every 5 seconds when Auto-Signals ON and Auto-Switch enabled
- Finds symbols without signals in the timeout window
- Randomly picks from available symbols (prevents predictable patterns)
- Resets signal times when exchange changes

### Signal Tracking:
- Updates `lastSignalTimePerSymbolRef` whenever a signal is emitted
- Used by the auto-switch algorithm to determine rotation timing

## Interaction Flow

```
User enables "Auto-Signals ON"
    ↓
Auto-Switch panel appears
    ↓
User can enable/disable "🔄 Auto-Switch"
    ↓
System monitors currently focused symbol
    ↓
If no signal in timeout period
    ↓
System picks next symbol without recent signals
    ↓
📍 Current Focus Symbol indicator updates
    ↓
Monitoring continues on new symbol
```

## Best Practices

### ✅ DO:
- Enable **Auto-Switch** for hands-free trading across multiple symbols
- Use moderate timeout (30-45s) for consistent signal generation
- Monitor the console to understand switching behavior
- Combine with confidence threshold for signal filtering

### ❌ DON'T:
- Set timeout too low (<10s) - causes constant switching with no signal generation
- Set timeout too high (>120s) - might miss profitable trades on switching symbols
- Disable Auto-Switch if you want passive monitoring of all symbols simultaneously

## Troubleshooting

### Symbols switching too frequently?
→ Increase "No-Signal Timeout" to 60+ seconds

### No switching happening?
→ Check console for errors
→ Ensure "Auto-Switch" toggle is enabled (🔄 button shows cyan)
→ Verify "Auto-Signals ON" is enabled first

### Symbol stuck on one currency?
→ All symbols may have recent signals
→ Check the "All Signals" banner below controls
→ Try lowering the confidence threshold to reduce signal requirements

### Can't see current focus symbol?
→ "Auto-Switch" controls only show when "Auto-Signals ON" is enabled
→ Toggle Auto-Signals ON to reveal the panel

## Integration with Existing Features

- ✅ Works with all supported exchanges (Binance, Kraken, Coinbase, OKX)
- ✅ Compatible with multi-symbol analysis
- ✅ Integrates with confidence threshold filtering
- ✅ Logs all signals to signal history
- ✅ Sends alerts for emitted signals

## Performance Notes

- Auto-switch check interval: 5 seconds
- No UI lag from auto-switching
- Minimal performance impact
- Refs used instead of state for signal timing (prevents re-renders)