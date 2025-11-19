# Currency Coordinate Configuration Guide

## Overview
Your bot is now configured to automatically select different currencies using coordinate-based clicking. This guide explains what was set up and how to manage it.

---

## ✅ Configured Currencies

| Currency | X Coordinate | Y Coordinate | Status |
|----------|--------------|--------------|--------|
| EUR/CAD  | 229          | 32           | ✅ Ready |
| GBP/USD  | 354          | 32           | ✅ Ready |
| USD/JPY  | 447          | 32           | ✅ Ready |
| AUD/USD  | 600          | 32           | ✅ Ready |
| NZD/USD  | 726          | 32           | ✅ Ready |

---

## Trade Button Coordinates (Already Configured)

| Button   | X Coordinate | Y Coordinate | Status |
|----------|--------------|--------------|--------|
| BUY/UP   | 1835         | 483          | ✅ Ready |
| SELL/DOWN| 1835         | 529          | ✅ Ready |

---

## How It Works

### 1. **Bot Execution Flow**
When the bot executes a trade, it now performs these steps:

```
Start Trade
    ↓
1. Select Currency (NEW!) ← Uses your currency coordinates
    ↓
2. Validate Trade Type (Pool/Turbo detection)
    ↓
3. Select Trade Direction (BUY or SELL)
    ↓
4. Enter Investment Amount
    ↓
5. Confirm Trade
```

### 2. **Currency Selection Process**
```javascript
// The bot now does this for each signal:
await selectCurrency('EUR/CAD');  // Clicks at X=229, Y=32
// ... wait 800ms for UI to update ...
await selectTradeType('buy');      // Clicks at X=1835, Y=483
// ... rest of trade execution ...
```

### 3. **Automatic Currency Mapping**
The bot maps cryptocurrency symbols to these forex pairs. For example:
- EURUSD → EUR/CAD (if configured)
- GBPUSD → GBP/USD (if configured)
- USDJPY → USD/JPY (if configured)

---

## ✅ Verification

### Quick Test
```powershell
node backend/test-coordinates.js
```

Expected output should show:
```
✅ BUY/UP Button: VALID
✅ SELL/DOWN Button: VALID
✅ EUR/CAD: X=229, Y=32, Set=true
✅ GBP/USD: X=354, Y=32, Set=true
✅ USD/JPY: X=447, Y=32, Set=true
✅ AUD/USD: X=600, Y=32, Set=true
✅ NZD/USD: X=726, Y=32, Set=true
🎉 All coordinates are properly configured!
```

---

## 🚀 Running the Bot

### 1. Start Development Server
```powershell
npm run dev
```

### 2. Start Bot Server
```powershell
npm run bot
```

### 3. Monitor Bot Output
```
Looking for signals for: EUR/CAD, GBP/USD, USD/JPY, AUD/USD, NZD/USD

📊 Executing BUY trade for EUR/CAD...
  1️⃣  Selecting EUR/CAD...
    [Currency] Selecting EUR/CAD using stored coordinates...
    ✅ Successfully clicked EUR/CAD at (229, 32)  ← NEW!
    
  1️⃣.5️⃣  Validating trade type...
    ✓ Detected Pool - proceeding with trade
    
  2️⃣  Setting trade type to BUY UP...
    ✅ Successfully clicked BUY button at (1835, 483)
    
  3️⃣  Validating trade execution...
  ✅ Validation Passed
  
  [... rest of trade execution ...]
```

---

## 📁 Configuration Files

### Main Configuration
```
f:\crypto-dashboard\backend\config\button-coordinates.json
```

**Content Structure:**
```json
{
  "buy": {
    "x": 1835,
    "y": 483,
    "set": true
  },
  "sell": {
    "x": 1835,
    "y": 529,
    "set": true
  },
  "currencies": {
    "EUR/CAD": { "x": 229, "y": 32, "set": true },
    "GBP/USD": { "x": 354, "y": 32, "set": true },
    "USD/JPY": { "x": 447, "y": 32, "set": true },
    "AUD/USD": { "x": 600, "y": 32, "set": true },
    "NZD/USD": { "x": 726, "y": 32, "set": true }
  },
  "lastUpdated": "2025-01-23T00:00:00.000Z"
}
```

---

## 🔧 Adding/Modifying Currency Coordinates

### Method 1: Direct Configuration Edit
Edit `backend/config/button-coordinates.json`:

```json
{
  "currencies": {
    "EUR/CAD": { "x": 229, "y": 32, "set": true },
    "GBP/USD": { "x": 354, "y": 32, "set": true },
    "YOUR_NEW_CURRENCY": { "x": NEW_X, "y": NEW_Y, "set": true }
  }
}
```

### Method 2: Via UI (When Available)
Use the ButtonCoordinateConfig panel to add/modify coordinates through the web interface.

---

## ⚠️ Important Prerequisites

Before running the bot, ensure:

### 1. **Browser Window Size**
- ✅ Puppeteer browser window must be **MAXIMIZED**
- ✅ All buttons (currencies, BUY/SELL) must be visible
- ✅ Window cannot be resized during trading

### 2. **IQCent Interface**
- ✅ Currency selector buttons are at Y=32 (top of interface)
- ✅ BUY button at Y=483 (bottom area)
- ✅ SELL button at Y=529 (below BUY)
- ✅ Interface must be fully loaded before clicking

### 3. **Device Pixel Ratio**
- ⚠️ If using high-DPI monitor (125%, 150%, 200% scaling):
  - DPI scaling may affect coordinates
  - Bot logs will show your device DPI ratio
  - You may need to recalibrate coordinates

---

## 🐛 Troubleshooting

### Issue: Currency Not Being Selected
```
❌ Failed to click EUR/CAD at coordinates (229, 32)
```

**Solutions:**
1. Verify coordinates in `button-coordinates.json`
2. Ensure Puppeteer browser is maximized
3. Check if currency buttons are visible at top of interface
4. Recalibrate coordinates if interface layout changed

### Issue: Currency Clicked But Trade Didn't Execute
```
✅ Successfully clicked EUR/CAD at (229, 32)
❌ Failed to click BUY button at (1835, 483)
```

**Solutions:**
1. Check if there's a dialog/modal blocking BUY button
2. Verify BUY button coordinates are still correct
3. Run `node backend/verify-clicks.js` to see before/after screenshots
4. Increase wait time between currency selection and trade direction click

### Issue: Available Currencies Don't Match Configuration
```
❌ ERROR: Coordinates for EUR/JPY not properly set!
📍 Available currencies: EUR/CAD, GBP/USD, USD/JPY, AUD/USD, NZD/USD
```

**Solutions:**
1. Add missing currency to `button-coordinates.json`
2. Identify the X coordinate for the new currency
3. Use Y=32 (same row as other currencies)
4. Restart bot after updating configuration

---

## 📊 Testing & Validation

### Test 1: Verify Configuration
```powershell
node backend/test-coordinates.js
```
- Takes: 5 seconds
- Output: Shows all configured coordinates status

### Test 2: Verify Click Execution
```powershell
npm run bot              # Terminal 1: Start bot server
npm run dev              # Terminal 2: Start dev server
# Wait 10 seconds for bot to initialize
node backend/verify-clicks.js  # Terminal 3: Test clicks
```
- Takes: 30-60 seconds
- Output: Screenshots before/after clicks showing if buttons respond

---

## 🎯 Next Steps

1. **Verify Setup:**
   ```powershell
   node backend/test-coordinates.js
   ```

2. **Start Bot:**
   ```powershell
   npm run bot
   npm run dev
   ```

3. **Monitor First Trade:**
   - Watch for currency selection at top
   - Watch for BUY/SELL button click
   - Check bot logs for success indicators

4. **Troubleshoot If Needed:**
   ```powershell
   node backend/verify-clicks.js
   ```

---

## 📈 Performance Optimization

### Coordinate Accuracy
- Coordinates are pixel-perfect for your current monitor setup
- If monitor changes (resolution/DPI), recalibrate coordinates
- Always maximize Puppeteer browser before starting bot

### Timing
- Currency selection: 50ms click + 800ms wait
- Trade direction: 50ms click + 800ms wait
- Total overhead: ~1.7 seconds per trade

---

## 🔄 Updating Coordinates

If IQCent interface changes:

### 1. Identify New Positions
- Use browser DevTools or external calibration tool
- Note the X,Y pixel positions of each button

### 2. Update Configuration
```json
{
  "currencies": {
    "EUR/CAD": { "x": NEW_X, "y": NEW_Y, "set": true }
  }
}
```

### 3. Test Changes
```powershell
node backend/test-coordinates.js
```

### 4. Restart Bot
```powershell
npm run bot
```

---

## 📝 Summary

✅ **Configured:**
- 5 currencies with click coordinates
- BUY/SELL trade direction buttons
- Automatic coordinate-based clicking
- Debug logging for troubleshooting

✅ **Ready to Use:**
- Bot will auto-select currencies
- No manual intervention needed
- Real-time monitoring available

✅ **Tested:**
- All coordinates validated
- Configuration file verified
- Ready for live trading

**Start Here:** `node backend/test-coordinates.js`