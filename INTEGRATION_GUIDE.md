# Backend Integration Guide

## Overview

Your crypto dashboard now has a complete **Puppeteer bot backend** running separately from your frontend. This allows:
- **Continuous bot automation** (runs 24/7 on Render)
- **Auto-trading** without browser (iOS, desktop, etc.)
- **API-first architecture** (secure, scalable)

## Architecture

```
┌─────────────┐
│   iOS App   │
│  (PWA)      │
└──────┬──────┘
       │ API Calls
       ▼
┌─────────────┐      ┌──────────────┐
│  Frontend   │      │  Backend Bot │
│  (Vercel)   │◄────►│  (Render)    │
└─────────────┘      │ Puppeteer    │
                     │ Express      │
                     └──────────────┘
                            │
                            ▼
                     ┌──────────────┐
                     │  IQCent      │
                     │  Browser     │
                     └──────────────┘
```

## Setup Instructions

### Step 1: Deploy Backend to Render

1. **Create GitHub Repository** (if not already):
   ```bash
   cd f:\crypto-dashboard
   git init
   git add .
   git commit -m "Initial commit with PWA and backend"
   git remote add origin https://github.com/YOUR_USERNAME/crypto-dashboard.git
   git branch -M main
   git push -u origin main
   ```

2. **Deploy to Render**:
   - Go to https://render.com
   - Click **New +** → **Web Service**
   - Connect GitHub → Select your repository
   - Use these settings:
     - **Root Directory**: `backend`
     - **Build Command**: `npm install --legacy-peer-deps`
     - **Start Command**: `npm start`
   - Add Environment Variables (see BACKEND_DEPLOYMENT.md)
   - Deploy!

3. **Get Backend URL**:
   - After deployment, Render gives you: `https://crypto-dashboard-backend-xxxx.onrender.com`

### Step 2: Update Frontend Environment

1. **Create `.env.local`** in project root:
   ```
   VITE_BACKEND_URL=https://crypto-dashboard-backend-xxxx.onrender.com
   VITE_ENABLE_BOT_AUTOMATION=true
   ```

2. **Rebuild frontend**:
   ```bash
   npm run build
   ```

3. **Deploy to Vercel**:
   ```bash
   vercel --prod --yes
   ```

### Step 3: Test Integration

From your iOS app (or desktop):

```javascript
// Frontend code to call backend
import BackendBotAPI from './src/config/BackendAPI.js';

// Start bot
const result = await BackendBotAPI.startBot({
  symbol: 'EURUSD',
  signal: 'BUY',
  amount: 10
});

// Get status
const status = await BackendBotAPI.getBotStatus();
console.log('Bot Status:', status);

// Execute trade
await BackendBotAPI.executeTrade({
  symbol: 'EURUSD',
  action: 'BUY',
  amount: 10
});
```

## Backend API Reference

### Endpoints

**Base URL**: `https://your-backend.onrender.com`

#### `/api/bot/start` (POST)
Start the Puppeteer bot
```json
{
  "symbol": "EURUSD",
  "signal": "BUY",
  "amount": 10
}
```

#### `/api/bot/stop` (POST)
Stop the running bot

#### `/api/bot/status` (GET)
Get current bot status

#### `/api/bot/execute-trade` (POST)
Execute a single trade
```json
{
  "symbol": "EURUSD",
  "action": "BUY",
  "amount": 10
}
```

#### `/api/bot/trade-history` (GET)
Get list of past trades

#### `/api/bot/metrics` (GET)
Get bot performance metrics

## Local Development

### Test Backend Locally

```bash
cd backend
npm start
# Server runs on http://localhost:3001
```

### Test Frontend + Backend Together

```bash
# Terminal 1: Backend
cd backend
npm start

# Terminal 2: Frontend
cd ..
VITE_BACKEND_URL=http://localhost:3001 npm run dev
```

## Deployment Checklist

- [ ] Backend deployed to Render
- [ ] Backend URL copied
- [ ] Frontend `.env.local` updated with backend URL
- [ ] Frontend rebuilt with `npm run build`
- [ ] Frontend deployed to Vercel
- [ ] Tested API calls from frontend
- [ ] Tested bot execution from iOS app

## Troubleshooting

**"Failed to fetch from backend"**
- Check VITE_BACKEND_URL in .env
- Verify backend is running: `curl https://your-backend.onrender.com/api/bot/status`
- Check CORS is enabled (it is by default)

**"Bot times out on Render free tier"**
- Render free tier has limited resources
- Consider upgrading to Starter Plan ($7/mo)
- Or use Railway/Replit

**"Memory errors on backend"**
- Backend auto-manages memory
- Reduces concurrent trades if needed
- Restart on Render dashboard

**App works locally but not on iOS**
- Check both URLs are HTTPS
- Verify backend is publicly accessible
- Test with curl/Postman first

## Next Steps

1. Deploy backend to Render
2. Update frontend with backend URL
3. Rebuild and deploy frontend
4. Test API calls from iOS
5. Enable auto-trading signals from dashboard
