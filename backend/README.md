# Puppeteer Bot Backend

**Automated Trading Bot using Puppeteer Browser Automation**

This backend solves the cross-origin iframe problem by using Puppeteer to control a real browser instance. This gives you full access to the IQCent trading interface without any security restrictions.

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

```bash
copy .env.example .env
```

(Modify `.env` if needed)

### 3. Start the Server

```bash
npm start
```

You should see:
```
🤖 Puppeteer Bot Server running on port 3001
📡 API endpoints ready for browser automation
🌐 CORS enabled - React dashboard can connect
```

## How It Works

1. **Frontend** (React) sends trade requests to backend
2. **Backend** (Node.js + Express) receives requests
3. **Puppeteer** controls a real browser instance
4. **Browser** accesses IQCent normally (no iframe restrictions)
5. **Bot** clicks buttons, enters amounts, executes trades
6. **Result** is sent back to frontend

## API Usage

```javascript
// From React component
import { PuppeteerBotClient } from '../services/PuppeteerBotClient.js';

const bot = new PuppeteerBotClient();

// Initialize browser
await bot.initialize();

// Execute trade
const result = await bot.executeTrade('buy', 'EUR/USD', 3, 300);

// Get balance
const balance = await bot.getAccountBalance();

// Get currencies
const currencies = await bot.getAvailableCurrencies();

// Close browser
await bot.close();
```

## Features

✅ Full browser automation with Puppeteer  
✅ No cross-origin restrictions  
✅ Real IQCent interaction  
✅ REST API interface  
✅ CORS enabled for React dashboard  
✅ Headed mode (see what bot is doing)  
✅ Error handling and retry logic  
✅ Balance and currency detection  

## API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/bot/init` | Initialize browser |
| POST | `/api/bot/execute-trade` | Execute a trade |
| GET | `/api/bot/balance` | Get account balance |
| GET | `/api/bot/currencies` | Get available currencies |
| GET | `/api/bot/status` | Get bot status |
| POST | `/api/bot/close` | Close browser |
| GET | `/api/health` | Health check |

## Configuration

Edit `.env` to customize:

```env
PORT=3001
IQCENT_URL=https://iqcent.com
HEADLESS=false
DEBUG=false
```

## Troubleshooting

**Backend won't start?**
- Check Node.js is installed: `node --version`
- Try deleting node_modules and reinstalling

**Can't connect from frontend?**
- Ensure backend is running on port 3001
- Check CORS is enabled in server.js

**Trade not executing?**
- Check browser window (should be visible)
- Verify you're logged in to IQCent
- Check console for error messages

**Browser window not showing?**
- Set `HEADLESS=false` in `.env`

## Development

Watch mode (auto-restart on file changes):

```bash
npm run dev
```

## Production

```bash
# Set to headless mode
HEADLESS=true npm start
```

---

**Now your bot can execute real trades! 🚀**