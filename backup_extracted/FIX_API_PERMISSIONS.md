# 🔧 Fix Coinbase API Key Permissions - Step by Step Guide

## 🚨 **Issue Identified**
Your API key is missing required permissions/scopes. The diagnostic shows:
- ✅ JWT generation works correctly
- ✅ Public endpoints work (like `/time`)
- ❌ All authenticated endpoints fail with 401 Unauthorized
- ❌ Missing scopes: `wallet:accounts:read`, `wallet:trades:read`

## 🛠️ **Solution: Add Required Permissions**

### Step 1: Access Coinbase Developer Portal
1. Go to [Coinbase Developer Portal](https://portal.cdp.coinbase.com/)
2. Sign in with your Coinbase account
3. Navigate to "API Keys" section

### Step 2: Find Your API Key
1. Look for your API key with ID: `6e9037ba-47a9-44cf-a458-3d5e0b567254`
2. Click on it to view/edit permissions

### Step 3: Enable Required Scopes
You need to enable these permissions:

#### ✅ **Essential Scopes (Required)**
- `wallet:accounts:read` - View account balances and details
- `wallet:trades:read` - View trading history and orders
- `wallet:user:read` - Basic user information

#### 🔄 **Additional Recommended Scopes**
- `wallet:buys:read` - View buy orders
- `wallet:sells:read` - View sell orders
- `wallet:transactions:read` - View all transactions
- `wallet:payment-methods:read` - View payment methods

#### ⚠️ **Trading Scopes (Only if you plan to trade)**
- `wallet:trades:create` - Place trades
- `wallet:buys:create` - Create buy orders
- `wallet:sells:create` - Create sell orders

### Step 4: Save and Wait
1. Save the permission changes
2. **Wait 5-10 minutes** for changes to propagate
3. The changes may take time to become active

### Step 5: Verify the Fix
Run this command to test your permissions:
```bash
node check-api-permissions.js "c:\Users\fomen\Downloads\cdp_api_key.json"
```

## 🔍 **Alternative: Create New API Key**

If editing permissions doesn't work, create a new API key:

### Step 1: Create New API Key
1. In Coinbase Developer Portal, click "Create API Key"
2. Choose "Advanced Trade API" (not Legacy API)
3. Select all required scopes from the start:
   - `wallet:accounts:read`
   - `wallet:trades:read`
   - `wallet:user:read`
   - Any other scopes you need

### Step 2: Download New Credentials
1. Download the new API key file
2. Replace your current file with the new one
3. Update the path in your application if needed

## 🚨 **Important Notes**

### Account Requirements
- Your Coinbase account must be **verified**
- You need access to **Coinbase Advanced Trade** (not just basic Coinbase)
- Some features require **Coinbase Pro** migration to Advanced Trade

### API Key Types
- Make sure you're creating **Advanced Trade API** keys
- **NOT** the legacy Coinbase Pro API keys
- **NOT** the basic Coinbase API keys

### Common Issues
1. **Wrong API Type**: Using Coinbase Pro API instead of Advanced Trade API
2. **Account Not Verified**: Coinbase account needs full verification
3. **No Advanced Trade Access**: Some accounts need to be migrated
4. **Scope Propagation Delay**: Changes can take 5-10 minutes

## 🧪 **Test Your Fix**

After making changes, run these tests:

### Quick Test
```bash
node diagnose-api-issue.js "c:\Users\fomen\Downloads\cdp_api_key.json"
```

### Detailed Permission Test
```bash
node check-api-permissions.js "c:\Users\fomen\Downloads\cdp_api_key.json"
```

### Expected Results After Fix
- ✅ `/api/v3/brokerage/accounts` should return 200 OK
- ✅ `/api/v3/brokerage/portfolios` should return 200 OK
- ✅ All authenticated endpoints should work

## 📞 **If Still Not Working**

### Check These:
1. **Account Status**: Ensure your Coinbase account is in good standing
2. **Advanced Trade Access**: Verify you have access to Advanced Trade
3. **API Key Age**: Very new API keys might need time to activate
4. **Rate Limits**: Make sure you're not hitting rate limits

### Contact Support:
If permissions still don't work after following these steps:
1. Contact Coinbase Support
2. Mention you're using Advanced Trade API
3. Provide your API key ID: `6e9037ba-47a9-44cf-a458-3d5e0b567254`
4. Explain that authenticated endpoints return 401 despite correct JWT

## 🎯 **Summary**

**The Fix**: Add `wallet:accounts:read` and `wallet:trades:read` scopes to your API key in the Coinbase Developer Portal.

**Why This Happened**: Your API key was created without the necessary permissions to access account data.

**Next Steps**: 
1. Add permissions in Developer Portal
2. Wait 5-10 minutes
3. Test with the diagnostic scripts
4. Your crypto dashboard should work correctly!