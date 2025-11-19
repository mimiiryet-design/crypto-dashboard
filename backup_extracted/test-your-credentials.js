/**
 * Test Your Actual CDP API Credentials
 * This script will test your actual CDP API key from the JSON file
 */

import { readFileSync } from 'fs';
import { CoinbaseJWTSigner } from './src/utils/CoinbaseJWTSigner.js';

// Load your actual credentials
const loadCredentials = () => {
  try {
    // Try the fixed credentials file first, then fall back to original
    let credentialsPath = 'c:\\Users\\fomen\\Downloads\\cdp_api_key_fixed.json';
    let credentialsData;
    
    try {
      credentialsData = readFileSync(credentialsPath, 'utf8');
    } catch (error) {
      // Fall back to original file
      credentialsPath = 'c:\\Users\\fomen\\Downloads\\cdp_api_key.json';
      credentialsData = readFileSync(credentialsPath, 'utf8');
    }
    
    const credentials = JSON.parse(credentialsData);
    
    console.log(`Using credentials from: ${credentialsPath}`);
    
    return {
      apiKeyName: credentials.id,
      privateKey: credentials.privateKey
    };
  } catch (error) {
    console.error('❌ Failed to load credentials:', error.message);
    console.log('\n📋 Make sure your cdp_api_key.json file is at the correct path');
    console.log('   Expected paths:');
    console.log('   - c:\\Users\\fomen\\Downloads\\cdp_api_key_fixed.json');
    console.log('   - c:\\Users\\fomen\\Downloads\\cdp_api_key.json');
    return null;
  }
};

const testCredentials = async () => {
  console.log('🔍 Testing Your Actual CDP API Credentials');
  console.log('='.repeat(50));
  
  // Load credentials
  const credentials = loadCredentials();
  if (!credentials) {
    return;
  }
  
  console.log(`✅ Loaded credentials for API Key: ${credentials.apiKeyName}`);
  
  // Test 1: Validate private key format
  console.log('\n1️⃣ Private Key Format Validation:');
  const keyValidation = CoinbaseJWTSigner.validatePrivateKey(credentials.privateKey);
  
  if (keyValidation.valid) {
    console.log(`✅ Private key format is valid (${keyValidation.format})`);
  } else {
    console.log('❌ Private key format issues:');
    keyValidation.issues.forEach(issue => console.log(`   - ${issue}`));
    return;
  }
  
  // Test 2: JWT Generation
  console.log('\n2️⃣ JWT Generation Test:');
  try {
    const jwt = await CoinbaseJWTSigner.generateJWT(
      credentials.apiKeyName,
      credentials.privateKey,
      'GET',
      '/api/v3/brokerage/accounts'
    );
    
    console.log('✅ JWT generated successfully');
    
    // Decode and show JWT details
    const parts = jwt.split('.');
    const header = JSON.parse(atob(parts[0].replace(/-/g, '+').replace(/_/g, '/')));
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    
    console.log(`   Algorithm: ${header.alg}`);
    console.log(`   Key ID: ${header.kid}`);
    console.log(`   Subject: ${payload.sub}`);
    console.log(`   Expires: ${new Date(payload.exp * 1000).toISOString()}`);
    
  } catch (error) {
    console.log(`❌ JWT generation failed: ${error.message}`);
    return;
  }
  
  // Test 3: API Authentication
  console.log('\n3️⃣ API Authentication Test:');
  try {
    const jwt = await CoinbaseJWTSigner.generateJWT(
      credentials.apiKeyName,
      credentials.privateKey,
      'GET',
      '/api/v3/brokerage/accounts'
    );
    
    const response = await fetch('https://api.coinbase.com/api/v3/brokerage/accounts', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${jwt}`,
        'Content-Type': 'application/json',
        'User-Agent': 'crypto-dashboard/1.0.0'
      }
    });
    
    console.log(`Response Status: ${response.status} ${response.statusText}`);
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ API authentication successful!');
      console.log(`   Found ${data.accounts?.length || 0} accounts`);
      
      if (data.accounts && data.accounts.length > 0) {
        console.log('   Account details:');
        data.accounts.forEach((account, index) => {
          console.log(`     ${index + 1}. ${account.name} (${account.currency}): ${account.available_balance?.value || '0'}`);
        });
      }
    } else {
      const errorText = await response.text();
      console.log('❌ API authentication failed');
      console.log(`   Response: ${errorText}`);
      
      // Provide specific troubleshooting based on error
      if (response.status === 401) {
        console.log('\n🔍 Troubleshooting 401 Unauthorized:');
        console.log('   1. Check that your API key is active in CDP console');
        console.log('   2. Verify the private key matches the API key');
        console.log('   3. Ensure "view" permission is enabled');
        console.log('   4. Check if your account has Advanced Trade access');
      } else if (response.status === 403) {
        console.log('\n🔍 Troubleshooting 403 Forbidden:');
        console.log('   1. API key may lack required permissions');
        console.log('   2. Enable "view" and "trade" permissions in CDP console');
        console.log('   3. Ensure your account is verified');
      }
    }
    
  } catch (error) {
    console.log(`❌ API call failed: ${error.message}`);
  }
  
  // Test 4: Test different endpoints
  console.log('\n4️⃣ Testing Different Endpoints:');
  const endpoints = [
    { path: '/accounts', name: 'Accounts' },
    { path: '/products', name: 'Products' },
    { path: '/time', name: 'Server Time' }
  ];
  
  for (const endpoint of endpoints) {
    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(
        credentials.apiKeyName,
        credentials.privateKey,
        'GET',
        `/api/v3/brokerage${endpoint.path}`
      );
      
      const response = await fetch(`https://api.coinbase.com/api/v3/brokerage${endpoint.path}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json',
          'User-Agent': 'crypto-dashboard/1.0.0'
        }
      });
      
      if (response.ok) {
        console.log(`   ✅ ${endpoint.name}: Working`);
      } else {
        console.log(`   ❌ ${endpoint.name}: Failed (${response.status})`);
      }
    } catch (error) {
      console.log(`   ❌ ${endpoint.name}: Error (${error.message})`);
    }
  }
  
  console.log('\n📋 Next Steps:');
  console.log('1. If authentication is successful, update your app to use these credentials');
  console.log('2. If authentication fails, check the CDP console for API key status');
  console.log('3. Ensure your Coinbase account has Advanced Trade enabled');
  console.log('4. Verify all required permissions are enabled for the API key');
};

testCredentials().catch(console.error);