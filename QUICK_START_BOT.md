// Example validation:
validateSignal(signal) {
  // Check technical confirmations
  // Verify timeframe alignment
  // Calculate Bayesian win probability
  // Apply performance weights
  // Return confidence adjustment
}
// Example validation:
validateSignal(signal) {
  // Check technical confirmations
  // Verify timeframe alignment
  // Calculate Bayesian win probability
  // Apply performance weights
  // Return confidence adjustment
}
# 🚀 Crypto Dashboard Bot - Quick Start Guide

## Starting the Bot

You now have **two easy ways** to start your crypto dashboard with the Puppeteer bot:

### Option 1: Simple Batch File (Easiest) ⭐
**For non-technical users or quick launches:**

1. Navigate to: `f:\crypto-dashboard`
2. **Double-click** `START-BOT.bat`
3. Two windows will open automatically:
   - **Backend Server** (port 3001) - handles browser automation
   - **Frontend** (port 5173) - your dashboard

**That's it!** Go to http://localhost:5173 in your browser.

### Option 2: PowerShell Script (More Control)
**For developers or terminal users:**

1. Open PowerShell as Administrator
2. Run:
   ```powershell
   Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
   ```
3. Navigate to the project:
   ```powershell
   cd "f:\crypto-dashboard"
   ```
4. Run:
   ```powershell
   .\start-dev.ps1
   ```

---

## What Happens When You Start

### ✅ On Startup
- Backend server starts (listens on `http://localhost:3001`)
- Frontend dev server starts (opens at `http://localhost:5173`)
- Both run in **separate windows** so you can see what's happening

### 📍 Dashboard URL
Open your browser and go to: **http://localhost:5173**

### 🤖 Using the Bot
1. Go to **AITradingBotPanel** in the dashboard
2. Click **"Enable Bot"** or **"Turn On"**
3. The Puppeteer browser window will **automatically open**
4. Watch it navigate to IQCent and execute trades

---

## Important Requirements

⚠️ **Keep Both Windows Open**
- Backend window (port 3001) must stay open
- Frontend window must stay running
- If either closes, the bot won't work

📡 **Ports Must Be Available**
- Port 3001: Backend server
- Port 5173: Frontend dev server

If you get "Port already in use" errors, close other services using those ports.

---

## Stopping the Services

### Option 1: Close the Windows
Simply close both terminal windows.

### Option 2: Keyboard Shortcut
In either terminal:
- Press `Ctrl + C` to stop that service
- Press it twice if needed

---

## Troubleshooting

### ❌ Browser doesn't open when I enable the bot
- Check if backend window is running
- Look for error messages in backend window
- Make sure IQCent.com is accessible from your network

### ❌ "Cannot connect to backend" error
- Backend window needs to be open
- Make sure port 3001 is free: 
  ```powershell
  netstat -ano | findstr :3001
  ```
- If in use, close that application or restart your computer

### ❌ Frontend page won't load
- Check if port 5173 is available
- Try: `netstat -ano | findstr :5173`
- Clear browser cache and reload

### ❌ npm install fails
- Make sure Node.js is installed: `node --version`
- Delete `node_modules` and `package-lock.json`
- Run `npm install` again

---

## What You'll See

When bot is enabled:
1. **Backend console** shows:
   ```
   🚀 Launching Puppeteer browser...
   🌐 Navigating to https://iqcent.com...
   ✅ Successfully loaded IQCent
   ```

2. **Puppeteer browser window** opens showing:
   - IQCent trading platform loading
   - Bot executing trades on screen
   - All trading activity visible

3. **Dashboard** shows:
   - Real-time bot status
   - Executed trades
   - Account balance
   - Performance metrics

---

## Tips

✅ **Best Practices:**
- Start with demo account first
- Monitor the Puppeteer browser window
- Keep an eye on both console windows for errors
- Check bot status before leaving it running

⚡ **Performance:**
- Puppeteer uses significant CPU/RAM
- Keep other applications closed if possible
- Use SSD for better performance

---

## Still Having Issues?

Check these files for more details:
- `f:\crypto-dashboard\backend\server.js` - Backend setup
- `f:\crypto-dashboard\backend\PuppeteerBotController.js` - Browser automation
- `f:\crypto-dashboard\src\services\PuppeteerBotClient.js` - Frontend communication

Or check the error messages in the console windows - they're very descriptive!

---

**Enjoy your automated trading! 🎉**