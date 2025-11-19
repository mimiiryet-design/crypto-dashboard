# 🔐 API Key Management System

Your crypto dashboard now includes a comprehensive API key management system that provides secure storage, validation, and automatic fallback across multiple crypto data providers.

## 🌟 Features

### ✅ Multi-Provider Support
- **CoinGecko** - Free tier available, excellent for general market data
- **CoinAPI** - Professional API with comprehensive data coverage
- **Binance** - High-performance trading data and real-time feeds
- **Binance US** - US-compliant trading data

### 🔒 Security Options
- **Basic Storage** - Local storage for quick setup
- **Encrypted Storage** - Password-protected encryption for sensitive keys
- **Automatic Key Validation** - Real-time health monitoring
- **Rate Limit Management** - Prevents API quota exhaustion

### 🚀 Smart Features
- **Automatic Fallback** - Switches providers when one fails
- **Health Monitoring** - Real-time status of all providers
- **Priority System** - Uses best available provider first
- **Cache Management** - Optimizes API usage and performance

## 🎯 Quick Setup

### 1. Access API Key Manager
Click the **🔑** button in the floating action menu (bottom right of your dashboard)

### 2. Choose Storage Method
- **Local Storage**: Quick setup, keys stored in browser
- **Encrypted Storage**: Enter a password to encrypt your keys

### 3. Add Your API Keys

#### CoinGecko (Recommended - Free Tier Available)
1. Visit [CoinGecko API](https://www.coingecko.com/en/api)
2. Sign up for free account
3. Get your API key from dashboard
4. Add to dashboard (or leave blank for free tier)

#### CoinAPI (Professional)
1. Visit [CoinAPI.io](https://www.coinapi.io/)
2. Create account and choose plan
3. Copy your API key
4. Add to dashboard

#### Binance (Trading Data)
1. Create account at [Binance.com](https://www.binance.com/)
2. Go to Account → API Management
3. Create new API key
4. Add both API key and secret (secret optional for public data)

## 📊 Provider Comparison

| Provider | Free Tier | Rate Limit | Best For | Features |
|----------|-----------|------------|----------|----------|
| CoinGecko | ✅ Yes | 50/min | General market data | Price, market cap, volume |
| CoinAPI | ❌ No | 100/day free | Professional data | OHLCV, real-time, trading |
| Binance | ✅ Public data | 1200/min | Trading data | Real-time, high frequency |
| Binance US | ✅ Public data | 1200/min | US compliance | Real-time, US markets |

## 🔧 Configuration

### Environment Variables (Optional)
Create a `.env` file in your project root:

```env
# CoinGecko API Key (Optional - Free tier available)
VITE_COINGECKO_API_KEY=your_coingecko_api_key_here

# CoinAPI Key (Required for CoinAPI)
VITE_COINAPI_KEY=your_coinapi_key_here

# Binance API Keys (Optional for public data)
VITE_BINANCE_API_KEY=your_binance_api_key_here
VITE_BINANCE_SECRET_KEY=your_binance_secret_key_here

# Security Settings
VITE_STORAGE_METHOD=localStorage
```

### Manual Configuration
Use the API Key Manager UI to add keys directly in the dashboard.

## 🏥 Health Monitoring

The system continuously monitors all providers:

- **🟢 Healthy** - Provider responding normally
- **🟡 Unknown** - Status being checked
- **🔴 Error** - Provider experiencing issues

### Automatic Actions
- **Fallback** - Switches to backup provider on failure
- **Rate Limiting** - Prevents quota exhaustion
- **Retry Logic** - Attempts reconnection with exponential backoff
- **Notifications** - Alerts you to provider issues

## 🔄 How Fallback Works

1. **Primary Provider** - Uses highest priority healthy provider
2. **Automatic Switch** - Detects failures and switches instantly
3. **Health Recovery** - Monitors failed providers for recovery
4. **Smart Routing** - Routes requests to best available provider

## 📈 Performance Benefits

### Before API Key Management
- Single provider dependency
- No fallback on failures
- Manual API key handling
- No rate limit protection

### After API Key Management
- ✅ Multiple provider redundancy
- ✅ Automatic failover
- ✅ Secure key storage
- ✅ Rate limit management
- ✅ Health monitoring
- ✅ Performance optimization

## 🛠️ Troubleshooting

### Common Issues

#### "All providers failed"
- Check your internet connection
- Verify API keys are correct
- Check provider status pages
- Try refreshing the dashboard

#### "Rate limit exceeded"
- Wait for rate limit reset
- Add more providers for load balancing
- Upgrade to higher tier plans

#### "Invalid API key"
- Double-check key format
- Ensure key has correct permissions
- Regenerate key if needed

### Debug Information
The API Key Manager shows:
- Provider health status
- Rate limit usage
- Last check timestamps
- Error messages

## 🔐 Security Best Practices

### API Key Security
1. **Never share** your API keys
2. **Use encrypted storage** for sensitive keys
3. **Regularly rotate** your keys
4. **Monitor usage** for unauthorized access
5. **Use read-only permissions** when possible

### Dashboard Security
1. **Use strong passwords** for encryption
2. **Clear browser data** on shared computers
3. **Log out** when finished
4. **Keep dashboard updated**

## 🚀 Advanced Features

### Custom Provider Priority
Providers are automatically prioritized by:
1. Health status
2. Response time
3. Feature availability
4. Rate limit remaining

### Batch Requests
The system optimizes API usage by:
- Batching multiple symbol requests
- Caching frequently requested data
- Intelligent request scheduling

### Real-time Monitoring
- WebSocket connections for live data
- Automatic reconnection on failures
- Connection status indicators

## 📞 Support

### Getting Help
1. Check this documentation
2. Review provider documentation
3. Check browser console for errors
4. Verify API key permissions

### Provider Support
- **CoinGecko**: [Support Center](https://www.coingecko.com/en/api/documentation)
- **CoinAPI**: [Documentation](https://docs.coinapi.io/)
- **Binance**: [API Documentation](https://binance-docs.github.io/apidocs/)

## 🎉 Success!

Your crypto dashboard now has enterprise-grade API key management with:
- ✅ Secure multi-provider support
- ✅ Automatic failover and redundancy
- ✅ Real-time health monitoring
- ✅ Rate limit protection
- ✅ Performance optimization

Enjoy reliable, fast crypto data with professional-grade infrastructure! 🚀