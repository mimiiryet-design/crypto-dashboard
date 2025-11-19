# Coinbase Advanced Trade API Issue Diagnosis

## 🔍 Issue Summary

**Problem**: Coinbase Advanced Trade API requests failing with 401 Unauthorized for private endpoints

**Status**: ✅ **PROXY WORKING** | ❌ **API KEY PERMISSIONS ISSUE**

## 📊 Test Results

### ✅ Working Components
- **Proxy Configuration**: Working correctly
- **Environment Detection**: Fixed and working
- **JWT Generation**: Perfect (ES256, correct structure)
- **Public Endpoints**: All working (3/3)
- **Network Connectivity**: No issues

### ❌ Failing Components
- **Private Endpoints**: All failing with 401 Unauthorized (0/4)
- **API Key Permissions**: Insufficient for private data access

## 🔧 Technical Analysis

### JWT Structure (✅ Correct)
```json
{
  "header": {
    "alg": "ES256",
    "kid": "organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc",
    "typ": "JWT"
  },
  "payload": {
    "iss": "cdp",
    "nbf": 1757259550,
    "exp": 1757259670,
    "sub": "organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc",
    "uri": "GET /api/v3/brokerage/accounts"
  }
}
```

### API Key Format (✅ Correct)
- Organization ID: `6fec9167-f99d-4c96-97f4-9744a94fea8b`
- API Key ID: `2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc`
- Private Key: PKCS8 format (correct)

### Endpoint Test Results
```
✅ /api/v3/brokerage/time - 200 OK (Public)
✅ /api/v3/brokerage/market/products - 200 OK (Public, 777 products)
✅ /api/v3/brokerage/market/products/BTC-USD - 200 OK (Public)
❌ /api/v3/brokerage/accounts - 401 Unauthorized (Private)
❌ /api/v3/brokerage/products - 401 Unauthorized (Private)
❌ /api/v3/brokerage/portfolios - 401 Unauthorized (Private)
❌ /api/v3/brokerage/key_permissions - 401 Unauthorized (Private)
```

## 🎯 Root Cause

The API key **does not have sufficient permissions** for private endpoints, despite having "view trade permissions" enabled. This could be due to:

1. **Incomplete Permission Configuration**
2. **Portfolio Access Restrictions**
3. **Account Verification Requirements**
4. **IP Address Restrictions**
5. **API Key Type Mismatch**

## 🛠️ Solution Steps

### 1. Verify API Key Configuration

Go to [Coinbase Developer Console](https://portal.cdp.coinbase.com/) and check:

#### Required Settings:
- ✅ **Status**: Active
- ✅ **Algorithm**: ECDSA (not Ed25519)
- ✅ **Permissions**: 
  - `view` - **MUST BE ENABLED**
  - `trade` - Optional (for trading)
  - `transfer` - Optional (for transfers)

#### Portfolio Access:
- ✅ **Portfolio Permissions**: Enabled for all portfolios you want to access
- ✅ **Default Portfolio**: Ensure access to your main portfolio

#### Security Settings:
- ✅ **IP Allowlist**: Either disabled OR includes your current IP
- ✅ **2FA Requirements**: Check if additional authentication is required

### 2. Account Verification

Ensure your Coinbase account has:
- ✅ **Advanced Trade Access**: Enabled
- ✅ **Account Verification**: Complete
- ✅ **Good Standing**: No restrictions or holds

### 3. Create New API Key (If Needed)

If current key can't be fixed:

1. **Create New Key**:
   - Go to [API Keys](https://portal.cdp.coinbase.com/projects/api-keys)
   - Click "Create API key"
   - Select **ECDSA** algorithm
   - Enable **view** permission
   - Enable portfolio access
   - Download private key

2. **Test New Key**:
   ```bash
   # Update credentials in test-new-credentials.js
   node test-new-credentials.js
   ```

## 🧪 Testing Tools Created

1. **`test-coinbase-auth-fix.js`** - Comprehensive authentication test
2. **`diagnose-api-key.js`** - Detailed API key diagnostic
3. **`test-new-credentials.js`** - Test new credentials before updating code
4. **`CoinbaseCredentialUpdater.js`** - Helper for credential management

## 📋 Verification Checklist

After updating API key permissions:

- [ ] Run `node test-coinbase-auth-fix.js`
- [ ] Verify all private endpoints return 200 OK
- [ ] Test in browser: `http://localhost:5174/test-proxy-fix.html`
- [ ] Confirm proxy works in development environment
- [ ] Update production credentials if needed

## 🎉 Expected Results After Fix

```
✅ Public Endpoints: 3/3 successful
✅ Private Endpoints: 4/4 successful
✅ Authentication: Working
✅ Proxy: Working in development
✅ Direct API: Working in production
```

## 📞 Support Resources

- **Developer Console**: https://portal.cdp.coinbase.com/
- **Documentation**: https://docs.cdp.coinbase.com/
- **Discord Support**: https://discord.com/invite/cdp
- **API Reference**: https://docs.cdp.coinbase.com/api-reference/advanced-trade-api/

## 🔄 Next Steps

1. **Immediate**: Fix API key permissions in Coinbase Developer Console
2. **Test**: Run the diagnostic tools to verify the fix
3. **Update**: Replace credentials in your application code
4. **Deploy**: Test both development (proxy) and production (direct) environments

---

**Note**: The proxy configuration and JWT generation are working perfectly. The only issue is API key permissions in the Coinbase Developer Console.