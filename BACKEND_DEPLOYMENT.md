# Backend Deployment Guide (Render)

Your Puppeteer bot backend is ready to deploy to Render for continuous monitoring and trading automation.

## Quick Deploy Steps

### 1. Connect Repository to Render
1. Go to [render.com](https://render.com)
2. Sign up/login with GitHub
3. Click **New +** → **Web Service**
4. Connect your GitHub repository
5. Select your repository and configure:

**Configuration:**
- **Name**: `crypto-dashboard-backend`
- **Environment**: `Node`
- **Build Command**: `npm install --legacy-peer-deps`
- **Start Command**: `npm start`
- **Plan**: Free (or Starter for production)

### 2. Set Environment Variables
Add these in **Environment** section:
```
PORT=3001
NODE_ENV=production
IQCENT_URL=https://iqcent.com
HEADLESS=true
NAVIGATION_TIMEOUT=30000
TRADE_TIMEOUT=15000
DEBUG=false
```

### 3. Deploy
Click **Deploy** and wait 3-5 minutes. You'll get a URL like:
```
https://crypto-dashboard-backend-xxxx.onrender.com
```

## Connect Frontend to Backend

Once backend is deployed, update your frontend `.env` (or config):

```javascript
// src/config/api.js or similar
export const API_BASE_URL = 'https://crypto-dashboard-backend-xxxx.onrender.com';
```

## Backend API Endpoints

### Start Bot
```
POST /api/bot/start
Body: {
  symbol: "EURUSD",
  signal: "BUY",
  amount: 10
}
```

### Stop Bot
```
POST /api/bot/stop
```

### Get Bot Status
```
GET /api/bot/status
```

### Execute Trade
```
POST /api/bot/execute-trade
Body: {
  symbol: "EURUSD",
  action: "BUY",
  amount: 10
}
```

## Local Testing

Test backend locally before deploying:

```bash
cd backend
npm start
```

Visit: `http://localhost:3001/api/bot/status`

## Render Free Tier Limitations

- App goes to sleep after 15 min of inactivity (wakes on traffic)
- ~0.5 CPU / 512 MB RAM
- Perfect for on-demand trading, not continuous monitoring

For continuous monitoring, upgrade to **Starter Plan** ($7/mo)

## Troubleshooting

**Backend times out on Render?**
- Free tier may be too limited for Puppeteer
- Consider upgrading to Starter or Pro plan
- Or use Railway/Replit which handle better

**Rate Limiting Errors?**
- Add retry logic in frontend
- Increase timeout values in .env

**Memory Issues?**
- Backend has memory management built-in
- Max 2 concurrent trades on free tier
