# Binance Real-Time WebSocket Setup

## Overview
Your Infinite Monitor now supports **authenticated Binance WebSocket streams** for real-time market data with low-latency updates.

## Prerequisites
1. Binance account (free or with API keys)
2. Binance API key and secret

## Getting Your API Keys

### Step 1: Create Binance Account
- Go to https://www.binance.com (or https://www.binance.us if you're in the US)
- Sign up and complete verification

### Step 2: Create API Key
1. Login to your Binance account
2. Go to **Account** → **API Management**
3. Create a new API key:
   - Label: `Crypto Dashboard` (or any name)
   - Restrictions: **ReadOnly** (since we're only monitoring, not trading)
   - Restricted IP: Optional (add your IP for extra security)
4. Copy your **API Key** and **Secret Key**

### Step 3: Configure Backend
Create or update `backend/.env` with:

```bash
BINANCE_API_KEY=your_api_key_here
BINANCE_API_SECRET=your_api_secret_here
PORT=3001
NODE_ENV=development
```

**Do NOT commit `.env` to git** - it contains sensitive credentials.

## How to Use

### Start Backend with Real-Time Streams
```bash
npm run bot
```

The backend will initialize the Binance WebSocket service automatically if API keys are configured.

### Frontend Integration
Your Infinite Monitor will automatically:
1. Detect real-time stream availability
2. Subscribe to selected symbols
3. Receive live candle updates via WebSocket
4. Run analysis on fresh data

### Check WebSocket Status
```bash
curl http://localhost:3001/api/binance/ws-status
```

Returns:
```json
{
  "success": true,
  "configured": true,
  "listenKey": "abc123...",
  "activeSubscriptions": 2,
  "subscriptions": ["MULTI_BTCUSDT_ETHUSDT_1m"]
}
```

## Features Unlocked

✅ **Real-time candle updates** - Get data every tick instead of polling every 30 seconds
✅ **Lower latency** - Instant price updates for faster signal detection
✅ **Better accuracy** - Analysis runs on fresher data
✅ **Multiple symbols** - Monitor 10+ symbols simultaneously with single connection

## Rate Limits

With Binance authenticated streams:
- **Kline streams**: Unlimited (no weight cost)
- **WebSocket messages**: Burst limit 100/sec, ~1000/sec sustained
- **HTTP API calls**: 1200/minute weight (not used with WebSocket streams)

## Troubleshooting

### "Binance WebSocket service not configured"
- Check that `backend/.env` has `BINANCE_API_KEY` and `BINANCE_API_SECRET`
- Restart backend: `npm run bot`

### "Listen key creation failed"
- Verify API keys are correct (check Binance dashboard)
- Ensure API key has at least ReadOnly permissions
- Check your network connection

### No real-time updates showing
- Check browser console for WebSocket connection errors
- Verify `npm run bot` is running
- Check backend logs for connection messages

## Security Notes

⚠️ **API Key Safety:**
- Never commit `.env` to version control
- Use **ReadOnly** API keys for monitoring
- Restrict IP addresses if possible
- Rotate keys periodically

⚠️ **Data Privacy:**
- Real-time streams are encrypted (WSS)
- Your API secret is used only for authentication
- Backend proxies all Binance requests securely

## Cost

✅ **Free** - Binance provides free WebSocket streams for all account types
✅ **No additional fees** - Real-time streams don't consume API weight limits

## Next Steps

1. Get your Binance API keys (follow steps above)
2. Add them to `backend/.env`
3. Restart backend: `npm run bot`
4. Select Binance exchange in Infinite Monitor
5. Watch real-time candles update instantly!

---

Questions? Check Binance API docs: https://binance-docs.github.io/apidocs/spot/en/
