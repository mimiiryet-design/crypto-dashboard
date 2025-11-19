# 📐 Coordinate Layout Reference

## Visual Layout of IQCent Interface

```
╔══════════════════════════════════════════════════════════════════════════════╗
║  IQCent Trading Interface Layout                                            ║
╠══════════════════════════════════════════════════════════════════════════════╣
║                                                                              ║
║  Y=32 (Currency Selector Row - Top)                                         ║
║  ┌────────────────────────────────────────────────────────────────────────┐ ║
║  │ EUR/CAD │ GBP/USD │ USD/JPY │ AUD/USD │ NZD/USD │ ... More ...        │ ║
║  │ X=229   │ X=354   │ X=447   │ X=600   │ X=726   │                     │ ║
║  └────────────────────────────────────────────────────────────────────────┘ ║
║                                                                              ║
║  (Market Data Rows - Middle)                                                ║
║  ┌────────────────────────────────────────────────────────────────────────┐ ║
║  │  Candlestick Charts, Price Information, Technical Indicators          │ ║
║  │  ... (Multiple rows of data) ...                                       │ ║
║  └────────────────────────────────────────────────────────────────────────┘ ║
║                                                                              ║
║  Y=483 (BUY Button) & Y=529 (SELL Button - Bottom)                         ║
║  ┌────────────────────────────────────────────────────────────────────────┐ ║
║  │                                    [BUY UP ↑]        [SELL DOWN ↓]    │ ║
║  │                                       X=1835            X=1835        │ ║
║  │                                       Y=483             Y=529         │ ║
║  └────────────────────────────────────────────────────────────────────────┘ ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
```

---

## Coordinate System

### X-Axis (Horizontal)
- **Left side:** X values near 0
- **Right side:** X values approach browser width
- **Currency buttons:** X = 229 to 726 (left-center area, top row)
- **Trade buttons:** X = 1835 (far right)

### Y-Axis (Vertical)
- **Top:** Y = 0 to 50 (browser top, toolbar)
- **Currency row:** Y = 32 (navigation/selector area)
- **Middle:** Y = 100 to 400 (chart/data area)
- **Trade buttons:** Y = 483 (BUY) and Y = 529 (SELL)
- **Bottom:** Y = browser height

---

## Configuration Breakdown

### Trade Direction Buttons
```javascript
{
  "buy": {
    "x": 1835,      // Far right of screen
    "y": 483,       // Upper of the two buttons
    "set": true     // Enabled and ready
  },
  "sell": {
    "x": 1835,      // Same X as BUY (same column)
    "y": 529,       // Below BUY button
    "set": true
  }
}
```

### Currency Selection Buttons
```javascript
{
  "currencies": {
    "EUR/CAD": { "x": 229,  "y": 32, "set": true },  // Leftmost
    "GBP/USD": { "x": 354,  "y": 32, "set": true },  // +125px
    "USD/JPY": { "x": 447,  "y": 32, "set": true },  // +93px
    "AUD/USD": { "x": 600,  "y": 32, "set": true },  // +153px
    "NZD/USD": { "x": 726,  "y": 32, "set": true }   // +126px (Rightmost)
  }
}
```

---

## Spacing Analysis

### Currency Button Spacing (All at Y=32)
```
EUR/CAD  ←→  GBP/USD  ←→  USD/JPY  ←→  AUD/USD  ←→  NZD/USD
  229        354         447         600         726
      125px       93px        153px       126px
```

**Pattern:** Currency buttons are spread across approximately 500 pixels horizontally
- Each button roughly 100-150 pixels apart (varies)
- All in same Y-row (Y=32)
- Covers left-center area of interface

### Trade Button Stacking (Both at X=1835)
```
BUY/UP (1835, 483)
       ↓ 46px
SELL/DOWN (1835, 529)
```

**Pattern:** Trade buttons are vertically stacked
- Same X coordinate (1835)
- Vertically separated by 46 pixels
- Located on far right of interface

---

## Browser Viewport Relationship

When Puppeteer browser is **MAXIMIZED**:

```
┌─ Puppeteer Browser Window (Maximized) ─────┐
│                                              │
│  X: 0 ──→ 1835 (Your trade button X)       │
│  Y: 0 ──→ 483 (BUY button Y)               │
│  Y: 0 ──→ 529 (SELL button Y)              │
│  Y: 0 ──→ 32 (Currency buttons Y)          │
│                                              │
│  Width:  ~2000+ pixels (depends on monitor) │
│  Height: ~600+ pixels (depends on monitor)  │
│                                              │
└──────────────────────────────────────────────┘
```

**⚠️ Important:** 
- Coordinates are relative to browser window, NOT monitor
- Browser MUST be maximized for coordinates to be valid
- If window is smaller, coordinates fall outside viewport
- If window is larger, coordinates might be off-screen

---

## Click Execution Flow

### Step 1: Currency Selection
```
Bot Decision: Trade EUR/CAD
        ↓
Look up coordinates: EUR/CAD → { x: 229, y: 32 }
        ↓
Move mouse to (229, 32)
        ↓
Send click event
        ↓
Wait 800ms for UI to update
        ↓
✅ Currency changed to EUR/CAD
```

### Step 2: Trade Direction Selection
```
Bot Decision: BUY (UP)
        ↓
Look up coordinates: buy → { x: 1835, y: 483 }
        ↓
Move mouse to (1835, 483)
        ↓
Send click event
        ↓
Wait 800ms for UI to update
        ↓
✅ Trade direction set to BUY
```

### Step 3: Complete Flow
```
Currency Selection (229, 32) → Wait 800ms
        ↓
Trade Direction (1835, 483 or 1835, 529) → Wait 800ms
        ↓
Validate Trade Type → Wait 500ms
        ↓
Enter Investment Amount → Wait 100ms
        ↓
Confirm Trade → Execute
        ↓
Record Result → Next Signal
```

---

## Coordinate Validation Checklist

### When Testing Coordinates
- [ ] Puppeteer window is **MAXIMIZED**
- [ ] All buttons fit within window
- [ ] Currency buttons visible at Y=32
- [ ] BUY button visible at Y=483
- [ ] SELL button visible at Y=529
- [ ] No modal dialogs blocking buttons
- [ ] Interface fully loaded (2-3 second wait)
- [ ] No browser zoom (100% zoom level)
- [ ] No DPI scaling issues (or accounted for)

### Configuration File Check
```json
{
  "buy": { "x": 1835, "y": 483, "set": true },     ✅
  "sell": { "x": 1835, "y": 529, "set": true },    ✅
  "currencies": {
    "EUR/CAD": { "x": 229, "y": 32, "set": true }, ✅
    "GBP/USD": { "x": 354, "y": 32, "set": true }, ✅
    ...
  }
}
```

---

## Troubleshooting by Coordinates

### Coordinates Outside Viewport
**Symptoms:** Clicks fail silently or nothing happens

```
❌ Click at (229, 32) - Nothing happens
↓
Check if browser is maximized
Check if viewport width > 229 and height > 32
Check browser logs for "out of bounds" errors
```

**Fix:** 
- Maximize Puppeteer window
- Ensure no scrollbars reducing viewport
- Recalibrate if interface changed

### Wrong Button Clicked
**Symptoms:** Currency changes but wrong one selected

```
Tried to click EUR/CAD (229, 32)
✅ Button clicked
❌ But GBP/USD selected instead
↓
Coordinates might be offset by a few pixels
```

**Fix:**
- Verify coordinates match actual button centers
- Use ButtonCoordinateConfig to recalibrate
- Take screenshot to verify button placement

### Inconsistent Clicks
**Symptoms:** Sometimes works, sometimes doesn't

```
First trade: ✅ EUR/CAD clicked successfully
Second trade: ❌ EUR/CAD not responding
Third trade: ✅ EUR/CAD clicked successfully
↓
Interface might be sliding or resizing
```

**Fix:**
- Don't resize browser during trading
- Ensure window stays maximized
- Increase wait time between clicks
- Check for interface animations

---

## DPI Scaling Impact

### Standard Display (DPI 100%, DPI Ratio 1.0)
```
Physical Monitor: 1920x1080
Browser Viewport: 1920x1080 (when maximized)
Coordinates: Use as-is (1835, 483, etc.)
```

### High DPI Display (DPI 150%, DPI Ratio 1.5)
```
Physical Monitor: 2560x1440
Browser Viewport: 1707x960 (scaled)
Coordinates: May need adjustment
↓ Multiply by DPI ratio ↓
1835 × 1.5 = 2752 (might be out of bounds)
```

**Solution:** 
- Bot detects DPI ratio
- Bot logs warn if ratio ≠ 1.0
- Recalibrate coordinates if DPI changes
- Or use alternative browser zoom settings

---

## Summary

### Your Coordinates Are:
```
EUR/CAD:  (229,  32) ✅
GBP/USD:  (354,  32) ✅
USD/JPY:  (447,  32) ✅
AUD/USD:  (600,  32) ✅
NZD/USD:  (726,  32) ✅
BUY:      (1835, 483) ✅
SELL:     (1835, 529) ✅
```

### Critical Requirements:
1. **Browser MUST be maximized** (non-negotiable)
2. **All buttons visible** in viewport
3. **No DPI scaling** (or accounted for)
4. **No resizing** during trading

### Testing:
```powershell
node backend/test-coordinates.js
```

---

**Reference:** Last Updated January 23, 2025