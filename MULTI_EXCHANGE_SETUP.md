# 🏦 Multi-Exchange Support - Quick Setup Guide

## ✨ What's New

The **Infinite Monitor** now supports **4 major exchanges**:
- ✅ **Kraken** (Default)
- ✅ **Binance**
- ✅ **Coinbase**
- ✅ **OKX**

## 🚀 Quick Start

### 1. Start the Backend Server
```powershell
npm run bot
```
Wait for: `Server running on port 3001`

### 2. Open Infinite Monitor
- In Dashboard → Panels tab → Find "⚡ Infinite Monitor"

### 3. Select an Exchange
You'll see 4 buttons at the top:
```
[KRAKEN]  [BINANCE]  [COINBASE]  [OKX]
```
- Click any button to switch exchanges
- **Symbols automatically update** for the selected exchange
- Connection status shows current exchange: `✅ Connected to BINANCE via backend (2 symbols)`

### 4. Select Currencies
Each exchange has different symbol formats:

**Kraken** (Format: `X[ASSET]ZUSD`)
- XXBTZUSD (Bitcoin)
- XETHZUSD (Ethereum)
- XXRPZUSD (Ripple)
- XLTCZUSD (Litecoin)
- XZECZUSD (Zcash)
- DOTUSD (Polkadot)

**Binance** (Format: `[ASSET]USDT`)
- BTCUSDT
- ETHUSDT
- BNBUSDT
- XRPUSDT
- ADAUSDT
- SOLUSDT
- DOGEUSDT
- LTCUSDT

**Coinbase** (Format: `[ASSET]-USD`)
- BTC-USD
- ETH-USD
- LINK-USD
- XRP-USD
- ADA-USD
- SOL-USD
- DOGE-USD
- LTC-USD

**OKX** (Format: `[ASSET]-USDT`)
- BTC-USDT
- ETH-USDT
- BNB-USDT
- XRP-USDT
- ADA-USDT
- SOL-USDT
- DOGE-USDT
- LTC-USDT

### 5. Enable Auto-Signals
- Toggle "🚀 Auto-Signal ON"
- Adjust confidence threshold (0-100%)
- Monitor will emit signals based on analysis

## 🔄 How It Works

### Architecture
```
Frontend (Browser)
    ↓ (Can't call external APIs - CORS restrictions)
Backend Server (Node.js port 3001)
    ↓ (No CORS restrictions - can call any API)
Exchange APIs (Kraken, Binance, Coinbase, OKX)
```

### Data Flow
1. **Exchange Selection** → Frontend sends `exchange: "binance"` parameter
2. **Backend Proxy** → Routes request to correct exchange API
3. **Symbol Conversion** → Crypto pairs converted to Forex for IQCent trading
4. **Analysis** → UniversalMarketAnalysisEngine analyzes the data
5. **Signal Emission** → If confidence ≥ threshold → signal sent to trading bot

### Symbol Mapping
Each exchange symbol maps to an IQCent Forex pair:
```javascript
Binance:
  BTCUSDT → EUR/USD
  ETHUSDT → GBP/USD
  BNBUSDT → USD/JPY
  
Coinbase:
  BTC-USD → EUR/USD
  ETH-USD → GBP/USD
  LINK-USD → USD/JPY
```

## 🧪 Testing Multi-Exchange

### Test Kraken Connection
```javascript
// Browser Console (F12)
fetch('http://localhost:3001/api/market-data/ohlc', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    symbol: 'XXBTZUSD', 
    interval: 1,
    exchange: 'kraken'
  })
}).then(r => r.json()).then(d => console.log('✅ Kraken:', d.data?.length, 'candles'));
```

### Test Binance Connection
```javascript
fetch('http://localhost:3001/api/market-data/ohlc', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    symbol: 'BTCUSDT', 
    interval: 1,
    exchange: 'binance'
  })
}).then(r => r.json()).then(d => console.log('✅ Binance:', d.data?.length, 'candles'));
```

### Test Coinbase Connection
```javascript
fetch('http://localhost:3001/api/market-data/ohlc', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    symbol: 'BTC-USD', 
    interval: 1,
    exchange: 'coinbase'
  })
}).then(r => r.json()).then(d => console.log('✅ Coinbase:', d.data?.length, 'candles'));
```

### Test OKX Connection
```javascript
fetch('http://localhost:3001/api/market-data/ohlc', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    symbol: 'BTC-USDT', 
    interval: 1,
    exchange: 'okx'
  })
}).then(r => r.json()).then(d => console.log('✅ OKX:', d.data?.length, 'candles'));
```

## 🔴 Troubleshooting

### Connection Status Indicators

**✅ LIVE** (Green)
```
✅ Connected to BINANCE via backend (2 symbols)
```
- Exchange connected successfully
- Receiving real-time data
- Ready to analyze

**⟳ Connecting** (Yellow)
```
⟳ Fetching BINANCE OHLC data via backend...
```
- Fetching historical data
- Should complete in 2-5 seconds

**🔴 OFFLINE** (Red)
```
🔴 Backend not running on localhost:3001 - Start with: npm run bot
🔴 Cannot fetch BINANCE data - Backend server not responding
```
- Backend server crashed or not started
- Fix: Run `npm run bot` in PowerShell

### Common Issues

| Issue | Solution |
|-------|----------|
| "Backend not running" | Run `npm run bot` in new PowerShell |
| "Timeout connecting" | Check internet connection, try again |
| "CORS error" | Restart backend with `npm run bot` |
| No symbols appear | Select exchange button first |
| No signals emitting | Enable "Auto-Signal ON" and check confidence level |

## 📊 Exchange Comparison

| Exchange | Symbol Format | Availability | Speed | Reliability |
|----------|---------------|--------------|-------|-------------|
| Kraken | XXBTZUSD | 6 pairs | Fast | Excellent |
| Binance | BTCUSDT | 8 pairs | Very Fast | Excellent |
| Coinbase | BTC-USD | 8 pairs | Medium | Excellent |
| OKX | BTC-USDT | 8 pairs | Fast | Good |

## 💡 Tips

1. **Multi-Symbol Monitoring**: Select 2-3 symbols for best balance of coverage and analysis speed
2. **Exchange Switching**: Click exchange button → symbols auto-update
3. **Signal Filtering**: Adjust confidence slider to control signal frequency
4. **Testing**: Use browser console to verify backend responses before enabling live trading
5. **Backend Logs**: Watch backend console to see detailed exchange connection logs

## 🎯 Next Steps

1. ✅ Start backend: `npm run bot`
2. ✅ Select exchange
3. ✅ Choose 2-3 currencies
4. ✅ Enable Auto-Signals
5. ✅ Monitor signals in bot console
6. ✅ Verify trades executing correctly

---

**Questions?** Check the connection details box in the Infinite Monitor - it will explain exactly what's failing!