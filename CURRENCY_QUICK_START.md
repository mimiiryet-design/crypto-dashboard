# 🚀 Currency Coordinates - Quick Start

## ✅ What's Configured

| Item | Value | Status |
|------|-------|--------|
| **BUY Button** | X=1835, Y=483 | ✅ Ready |
| **SELL Button** | X=1835, Y=529 | ✅ Ready |
| **EUR/CAD** | X=229, Y=32 | ✅ Ready |
| **GBP/USD** | X=354, Y=32 | ✅ Ready |
| **USD/JPY** | X=447, Y=32 | ✅ Ready |
| **AUD/USD** | X=600, Y=32 | ✅ Ready |
| **NZD/USD** | X=726, Y=32 | ✅ Ready |

---

## 🧪 Quick Test (30 seconds)

```powershell
cd f:\crypto-dashboard
node backend/test-coordinates.js
```

✅ Should show: `🎉 All coordinates are properly configured!`

---

## 🚀 Start Bot

### Terminal 1: Bot Server
```powershell
npm run bot
```
Watch for: `✓ Successfully clicked EUR/CAD at (229, 32)`

### Terminal 2: Dev Server
```powershell
npm run dev
```
Open: http://localhost:5173

---

## ⚠️ Before Running

- [ ] Puppeteer browser is **MAXIMIZED**
- [ ] Currency buttons visible at top
- [ ] BUY/SELL buttons visible in middle
- [ ] No dialogs blocking buttons

---

## 🔍 If Clicks Fail

```powershell
# Check configuration
node backend/test-coordinates.js

# Debug clicks (see screenshots)
node backend/verify-clicks.js

# Check bot logs for errors
# Look for: ❌ Failed to click
```

---

## 📝 Expected Trade Log

```
📊 Executing BUY trade for EUR/CAD...
  1️⃣  Selecting EUR/CAD...
    ✓ Successfully clicked EUR/CAD at (229, 32)  ← Currency clicked!
  2️⃣  Setting trade type to BUY UP...
    ✓ Successfully clicked BUY button at (1835, 483)
  ... trade continues ...
```

---

## 🔧 Add New Currency

1. Get coordinates (X, Y)
2. Edit: `backend/config/button-coordinates.json`
3. Add entry: `"CURRENCY": { "x": X, "y": Y, "set": true }`
4. Test: `node backend/test-coordinates.js`
5. Restart bot

---

## 📁 Key Files

| File | Purpose |
|------|---------|
| `backend/config/button-coordinates.json` | All coordinates stored here |
| `backend/PuppeteerBotController.js` | Bot logic (lines 1257-1300) |
| `backend/test-coordinates.js` | Validation script |
| `CURRENCY_COORDINATE_SETUP.md` | Full documentation |

---

## 💡 Pro Tips

✅ **Maximize browser** before starting  
✅ **All currencies in one row** (Y=32)  
✅ **X values spread across** (229, 354, 447, 600, 726)  
✅ **Trade buttons lower** (Y=483, Y=529)  
✅ **Test before trading** with `test-coordinates.js`

---

## 🎯 Status

```
Configuration:  ✅ COMPLETE
Coordinates:    ✅ VALIDATED  
Ready to Trade: ✅ YES
```

**Start here:** `node backend/test-coordinates.js`