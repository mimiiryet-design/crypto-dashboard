# Coinbase Real Exchange Integration

This document explains how to set up and use the real Coinbase exchange integration to automatically sync your actual account balances.

## 🚀 Features

- **Real-time Balance Sync**: Automatically syncs your Coinbase account balances every 60 seconds
- **Portfolio Overview**: View your total portfolio value, asset allocation, and diversification metrics
- **Secure API Integration**: Uses Coinbase Advanced Trade API with proper authentication
- **Live Trading Data**: Access to real trading pairs, order history, and market data
- **Comprehensive Testing**: Built-in integration tests to verify everything works correctly
- **Setup Guide**: Step-by-step guide to help you configure the integration

## 📋 Prerequisites

1. **Coinbase Account**: You need an active Coinbase account
2. **Coinbase Developer Access**: Sign up at [cloud.coinbase.com](https://cloud.coinbase.com)
3. **API Key**: Create an Advanced Trade API key with appropriate permissions

## 🔧 Setup Instructions

### Step 1: Create Coinbase Developer Account

1. Go to [cloud.coinbase.com](https://cloud.coinbase.com)
2. Sign up using your existing Coinbase account
3. Complete the verification process

### Step 2: Create API Key

1. Log into Coinbase Developer Platform
2. Navigate to "API Keys" section
3. Click "Create API Key"
4. Select "Advanced Trade" as the product
5. Configure permissions:
   - ✅ **wallet:accounts:read** - View account balances
   - ✅ **wallet:transactions:read** - View transaction history
   - ⚠️ **wallet:trades:create** - Place trades (optional)
   - ⚠️ **wallet:orders:read** - View orders (optional)
6. Add IP whitelist (recommended for security)
7. Click "Create API Key"

### Step 3: Save Your Credentials

You'll receive two important pieces of information:

1. **API Key Name**: Public identifier (e.g., `organizations/your-org-id/apiKeys/your-key-id`)
2. **Private Key**: Secret key in PEM format (starts with `-----BEGIN EC PRIVATE KEY-----`)

⚠️ **Important**: Save your Private Key immediately! You won't be able to see it again.

### Step 4: Configure in Dashboard

1. Open the crypto dashboard
2. Click the "💰 Show Real Portfolio" button in the header
3. Click the setup guide icon (📖) for detailed instructions
4. Enter your API Key Name and Private Key
5. Click "Connect to Coinbase"
6. Verify successful connection

## 🎯 Using the Integration

### Real Portfolio Tracker

The Real Portfolio Tracker provides:

- **Total Portfolio Value**: Your complete portfolio value in USD
- **Asset Breakdown**: Individual asset balances and USD values
- **Allocation Percentages**: How your portfolio is distributed
- **Available vs Hold**: See available balance vs held amounts
- **Auto-refresh**: Updates every 60 seconds automatically

### Integration Demo

Use the Integration Demo to:

- Test your API connection
- Run comprehensive integration tests
- Verify all features work correctly
- Debug any connection issues

### Features Available

1. **Balance Synchronization**
   - Real-time account balances
   - Available vs held amounts
   - Multi-currency support

2. **Portfolio Analytics**
   - Total portfolio value calculation
   - Asset allocation breakdown
   - Diversification metrics
   - Performance tracking

3. **Trading Information**
   - Available trading pairs
   - Order history
   - Market data integration

## 🔒 Security

### API Key Security

- **Never share your private key** with anyone
- **Don't commit keys to version control**
- **Use IP whitelisting** when possible
- **Regularly rotate your API keys**
- **Only grant necessary permissions**

### Data Protection

- API keys are stored securely in the browser
- All API calls use proper HMAC-SHA256 signatures
- No sensitive data is logged or transmitted to third parties
- Connection uses HTTPS encryption

## 🛠️ Technical Details

### Architecture

```
┌─────────────────┐    ┌──────────────────────┐    ┌─────────────────┐
│   Dashboard     │    │  CoinbaseAdvanced    │    │   Coinbase      │
│   Components    │◄──►│  TradeService        │◄──►│   API           │
└─────────────────┘    └──────────────────────┘    └─────────────────┘
         │                        │
         ▼                        ▼
┌─────────────────┐    ┌──────────────────────┐
│  useRealPortfolio│    │   ApiKeyManager      │
│  Hook           │    │   ErrorHandler       │
└─────────────────┘    └──────────────────────┘
```

### Key Components

1. **CoinbaseAdvancedTradeService**: Main service for API communication
2. **CoinbaseConnectionManager**: UI component for managing connections
3. **RealPortfolioTracker**: Main portfolio display component
4. **useRealPortfolio**: React hook for portfolio state management
5. **CoinbaseIntegrationDemo**: Testing and debugging component

### API Endpoints Used

- `GET /accounts` - Fetch account balances
- `GET /products` - Get trading pairs
- `GET /orders/historical/batch` - Order history
- `GET /products/{product-id}/ticker` - Price data

## 🧪 Testing

### Integration Tests

The built-in integration demo runs these tests:

1. **Service Initialization**: Verify service is properly loaded
2. **Connection Status**: Check API connection
3. **Account Information**: Load account details
4. **Balance Retrieval**: Fetch current balances
5. **Portfolio Value**: Calculate total portfolio value
6. **Trading Pairs**: Verify market data access

### Manual Testing

1. Connect with your API credentials
2. Verify balances match your Coinbase account
3. Check that auto-refresh works (wait 60 seconds)
4. Test the integration demo
5. Verify error handling with invalid credentials

## 🐛 Troubleshooting

### Common Issues

1. **"API credentials not configured"**
   - Ensure you've entered both API Key Name and Private Key
   - Check for extra spaces or formatting issues

2. **"Connection test failed"**
   - Verify your API key has correct permissions
   - Check if your IP is whitelisted (if required)
   - Ensure the API key is active

3. **"Failed to fetch balances"**
   - Check your API key permissions include `wallet:accounts:read`
   - Verify your Coinbase account has funds

4. **"Signature creation failed"**
   - Ensure your Private Key is in correct PEM format
   - Check for line breaks and formatting

### Debug Steps

1. Open browser developer tools (F12)
2. Check the Console tab for error messages
3. Use the Integration Demo to run tests
4. Verify API key format and permissions
5. Check network connectivity

## 📊 Supported Features

### ✅ Currently Supported

- Real-time balance synchronization
- Portfolio value calculation
- Asset allocation analysis
- Account information retrieval
- Trading pair data
- Order history viewing
- Comprehensive error handling
- Security best practices

### 🚧 Future Enhancements

- Live trading execution
- Advanced order types
- Real-time price alerts
- Historical performance tracking
- Multi-exchange support
- Advanced analytics

## 📞 Support

If you encounter issues:

1. Check this documentation
2. Use the built-in Integration Demo
3. Review browser console for errors
4. Verify your API key setup
5. Check Coinbase API status

## 🔄 Updates

This integration uses Coinbase's Advanced Trade API, which is their latest and most robust API. Regular updates ensure compatibility with new features and security requirements.

---

**Last Updated**: December 2024
**API Version**: Coinbase Advanced Trade API v3
**Compatibility**: Modern browsers with ES6+ support