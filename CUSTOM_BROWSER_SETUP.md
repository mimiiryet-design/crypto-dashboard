# 🎯 Custom Browser Setup Guide

## Overview

The **Custom Browser Controller** replaces Puppeteer with a **full-system-access** browser automation solution that:

✅ **Full System Access** - No sandboxing, direct OS interaction  
✅ **Visible GUI** - See browser window and all actions in real-time  
✅ **Faster Execution** - Direct Chrome DevTools Protocol communication  
✅ **Better Control** - Native click/keyboard automation  
✅ **IQCent Optimized** - Designed specifically for trading platform automation  

---

## 📋 Requirements

### System Requirements
- **OS**: Windows (Chrome/Edge must be installed)
- **Chrome or Edge**: Version 90+ installed
- **Node.js**: v16+ with npm
- **Port 9222**: Available (Chrome debugging protocol)

### Verify Chrome Installation

```powershell
# Check if Chrome is installed
Get-Item "C:\Program Files\Google\Chrome\Application\chrome.exe"

# Or Edge
Get-Item "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
```

---

## 🚀 Installation & Setup

### Step 1: Install Dependencies

```bash
cd f:\crypto-dashboard
npm install ws  # WebSocket library needed for DevTools Protocol
```

### Step 2: Configure Environment

**Create/Update `.env` file:**

```env
# Enable Custom Browser Controller (full system access)
USE_CUSTOM_BROWSER=true

# Performance mode: fast | balanced | stable
BROWSER_PERFORMANCE=balanced

# Server settings
PORT=3001
NODE_ENV=development
```

### Step 3: Verify Installation

Run the verification script:

```powershell
cd f:\crypto-dashboard
node backend/verify-custom-browser.js
```

Expected output:
```
✅ Chrome detected at: C:\Program Files\Google\Chrome\Application\chrome.exe
✅ WebSocket module available
✅ Custom Browser Controller ready
```

---

## 🎮 How to Use

### Option A: Dashboard Integration (Recommended)

1. Start the React dashboard:
```bash
npm run dev
```

2. Start the backend server:
```bash
node backend/server.js
```

3. In the dashboard, click **"START BOT"** button
   - Browser window will open automatically
   - IQCent will load in the browser
   - Trading signals will execute automatically

### Option B: Direct API

```bash
# Initialize browser
curl -X POST http://localhost:3001/api/bot/init

# Execute trade
curl -X POST http://localhost:3001/api/bot/execute-trade \
  -H "Content-Type: application/json" \
  -d '{
    "direction": "buy",
    "symbol": "EURUSD",
    "tradeSize": 3,
    "expirySeconds": 300,
    "accountType": "demo"
  }'

# Get balance
curl http://localhost:3001/api/bot/balance?accountType=demo
```

---

## 🔧 Configuration

### Browser Performance Modes

Edit `backend/CustomBrowserController.js` to adjust performance:

```javascript
// Performance mode: 'fast', 'balanced', or 'stable'
this.performanceMode = options.performanceMode || 'balanced';

// Timing configuration (milliseconds):
// fast:     click: 50ms,  input: 30ms,  navigation: 2s,    tradeAction: 500ms
// balanced: click: 150ms, input: 100ms, navigation: 3s,    tradeAction: 1s
// stable:   click: 300ms, input: 200ms, navigation: 5s,    tradeAction: 2s
```

### Chrome Debugging Port

Default: **9222**

To use a different port, set environment variable:
```env
CHROME_DEBUG_PORT=9223
```

### Chrome User Data Directory

Custom data directory is created at:
```
C:\temp\chrome-iqcent\
```

This keeps trading profile separate from regular browsing.

---

## 📊 Features Included

### 1. Symbol Selection
```javascript
// Automatically selects trading pair
await controller.selectSymbol('EURUSD');
```

### 2. Expiry Time Setup
```javascript
// Sets trade expiration time (converts seconds to minutes)
await controller.setExpiryTime(300); // 5 minutes
```

### 3. Trade Amount Configuration
```javascript
// Calculates and sets trade amount based on balance
// Uses percentage of current balance
await controller.setTradeAmount(3); // 3% of balance
```

### 4. Buy/Sell Execution
```javascript
// Executes buy or sell order
await controller.executeBuySell('buy');
await controller.executeBuySell('sell');
```

### 5. Balance Retrieval
```javascript
// Gets current account balance (demo or real)
const balance = await controller.getAccountBalance();
```

### 6. Health Monitoring
```javascript
// Automatic health checks every 3 seconds
// Detects browser crashes and connection loss
// Auto-recovery capability
```

---

## 🔍 Debugging

### Check Browser Connection

```powershell
# Test debugging port
Invoke-WebRequest http://localhost:9222/json
```

### View Browser Logs

The Custom Browser Controller logs all actions to console:

```
✅ Browser process started (PID: 12345)
✅ Browser debugging port ready
🤖 Executing BUY trade:
   Symbol: EURUSD
   Trade Size: 3%
   Expiry: 300s
📍 Step 1: Selecting symbol...
✅ Selected symbol: EURUSD
```

### Common Issues

**Issue: "Chrome not found"**
```
Solution: Install Chrome or Edge, or set CHROME_PATH environment variable
```

**Issue: "Port 9222 already in use"**
```
Solution: Close other Chrome instances, or use CHROME_DEBUG_PORT=9223
```

**Issue: "No page found in browser"**
```
Solution: Wait for browser to fully load before executing trades
```

---

## 🎯 Switching Between Puppeteer and Custom Browser

Both controllers have identical APIs, so switching is simple:

### To use Puppeteer (legacy):
```env
USE_CUSTOM_BROWSER=false
```

### To use Custom Browser:
```env
USE_CUSTOM_BROWSER=true
```

No code changes needed - they're drop-in replacements!

---

## 📈 Performance Comparison

| Feature | Puppeteer | Custom Browser |
|---------|-----------|-----------------|
| System Access | Sandboxed | Full Access ✅ |
| Visible GUI | Headless | Visible ✅ |
| Click Speed | ~200ms | ~150ms ✅ |
| Memory Usage | Low | Medium |
| Setup Complexity | Auto | Manual |
| IQCent Compatibility | Good | Excellent ✅ |
| Direct OS Control | No | Yes ✅ |

---

## 🛡️ Security Notes

- Custom Browser Controller runs with full system access
- Chrome user data is stored in `C:\temp\chrome-iqcent\`
- API keys should never be passed through browser UI
- Use `.env` file for sensitive credentials
- Backend server handles authentication

---

## 📝 Advanced Configuration

### Custom IQCent Selectors

If IQCent UI changes, update selectors in `CustomBrowserController.js`:

```javascript
// Example: Update symbol selector
const symbolSelectors = [
  `.instrument[data-symbol="${symbol}"]`,  // Try first
  `[data-symbol="${symbol}"]`,              // Try second
  `.pair[data-pair="${symbol}"]`,           // Try third
  `button:contains("${symbol}")`            // Fallback
];
```

### Add Custom Automation

```javascript
// Add new method to CustomBrowserController class
async customAction(param) {
  const script = `
    // Your JavaScript code here
    return result;
  `;
  return await this.executeScript(script);
}
```

---

## 🚨 Troubleshooting

### Browser Crashes

The controller has automatic recovery:

```javascript
// Automatic recovery on crash
const recovered = await controller.attemptRecovery();
if (recovered) {
  console.log('✅ Browser recovered');
}
```

### Trade Execution Fails

Check these in order:
1. Browser is visible and running
2. IQCent page has loaded
3. Balance is displayed correctly
4. Symbol is available on platform

```powershell
# Get browser info
curl http://localhost:3001/api/bot/balance
```

### DevTools Connection Issues

```powershell
# Restart browser
curl -X POST http://localhost:3001/api/bot/init

# Or restart server
node backend/server.js
```

---

## 📚 API Reference

### POST /api/bot/init
Initialize browser (opens IQCent)

### POST /api/bot/enable  
Enable trading mode (after init)

### POST /api/bot/execute-trade
Execute a single trade

```json
{
  "direction": "buy|sell",
  "symbol": "EURUSD",
  "tradeSize": 3,
  "expirySeconds": 300,
  "accountType": "demo|real"
}
```

### GET /api/bot/balance
Get account balance

### POST /api/bot/signal
Process trading signal

---

## 📞 Support

For issues or questions:

1. Check logs in console
2. Verify Chrome is installed
3. Ensure port 9222 is available
4. Check `.env` configuration
5. Review CustomBrowserController.js for timing adjustments

---

## 🎉 What's Next?

1. ✅ Custom Browser is set up
2. Configure your IQCent credentials
3. Start the React dashboard
4. Click "START BOT" to begin trading
5. Monitor signals in real-time

Happy automated trading! 🚀