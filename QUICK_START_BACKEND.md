# Quick Start: Puppeteer Bot Backend

Your backend is fully configured and ready to deploy. Follow these simple steps:

## 1️⃣ Deploy Backend to Render (2 minutes)

```bash
# Already in your backend/server.js and render.yaml
# Just push to GitHub and deploy
```

**Steps:**
1. Go to https://render.com
2. Sign up with GitHub
3. Click **New +** → **Web Service**
4. Select your crypto-dashboard repository
5. Configure:
   - Root Directory: `backend`
   - Build: `npm install --legacy-peer-deps`
   - Start: `npm start`
6. Set environment variables from `backend/.env.example`
7. Deploy!

**You'll get a URL**: `https://crypto-dashboard-backend-xxxx.onrender.com`

## 2️⃣ Update Frontend with Backend URL (1 minute)

Create `.env.local` in project root:

```env
VITE_BACKEND_URL=https://crypto-dashboard-backend-xxxx.onrender.com
VITE_ENABLE_BOT_AUTOMATION=true
```

Replace `xxxx` with your actual Render URL.

## 3️⃣ Rebuild & Deploy Frontend (2 minutes)

```bash
npm run build
vercel --prod --yes
```

## 4️⃣ Test from iOS (Optional)

1. Open your Vercel URL on iPhone/iPad
2. Add to Home Screen
3. The app now has backend bot automation!

## What You Now Have

✅ **Frontend (PWA)** - Installed on iOS  
✅ **Backend (Puppeteer)** - Runs on Render  
✅ **Auto-Trading** - 24/7 bot execution  
✅ **API Integration** - Frontend talks to backend  

## Use from Frontend

```javascript
// In your React components
import BackendBotAPI from './src/config/BackendAPI.js';

// Start trading
await BackendBotAPI.startBot({
  symbol: 'EURUSD',
  signal: 'BUY',
  amount: 10
});

// Get status
const status = await BackendBotAPI.getBotStatus();
console.log(status);
```

## Available APIs

```
POST   /api/bot/start              - Start bot
POST   /api/bot/stop               - Stop bot
GET    /api/bot/status             - Get status
POST   /api/bot/execute-trade      - Execute trade
GET    /api/bot/trade-history      - Get trades
GET    /api/bot/metrics            - Get metrics
```

## Cost Breakdown

- **Vercel Frontend**: Free (already deployed)
- **Render Backend**: Free tier (~15 min sleep after inactivity)
  - Upgrade to Starter ($7/mo) for continuous monitoring
- **Total**: Free or $7/mo

## Troubleshooting

**"Backend not working"**
→ Check Render dashboard, might need restart

**"Render free tier too slow"**  
→ Upgrade to Starter Plan ($7/mo) for guaranteed uptime

**"iOS app won't connect"**  
→ Verify both URLs are HTTPS and publicly accessible

## Next: Enable Signals

Once backend is live, enable auto-trading in your dashboard components by connecting to `BackendBotAPI`.

Need help? See `INTEGRATION_GUIDE.md` for detailed setup.
