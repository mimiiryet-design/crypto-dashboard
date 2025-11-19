/**
 * Test Coinbase API permissions and endpoints
 */

import { CoinbaseJWTSigner } from './src/utils/CoinbaseJWTSigner.js';
import { apiConfig } from './src/utils/ApiConfig.js';

const API_KEY = 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc';
const PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`;

async function testEndpoint(endpoint, description) {
  console.log(`\n🔍 Testing: ${description}`);
  console.log(`Endpoint: ${endpoint}`);
  
  try {
    // Generate JWT
    const jwt = await CoinbaseJWTSigner.generateJWT(API_KEY, PRIVATE_KEY, 'GET', endpoint);
    
    // Make request
    const fullUrl = `https://api.coinbase.com${endpoint}`;
    console.log(`URL: ${fullUrl}`);
    
    const response = await fetch(fullUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${jwt}`,
        'Content-Type': 'application/json',
        'User-Agent': 'crypto-dashboard/1.0.0'
      }
    });
    
    const responseText = await response.text();
    
    console.log(`Status: ${response.status} ${response.statusText}`);
    
    if (response.ok) {
      console.log('✅ SUCCESS');
      try {
        const data = JSON.parse(responseText);
        console.log('Response data:', JSON.stringify(data, null, 2));
      } catch (e) {
        console.log('Response text:', responseText);
      }
    } else {
      console.log('❌ FAILED');
      console.log('Error:', responseText);
      
      // Check for specific error types
      if (response.status === 401) {
        console.log('🔐 Authentication issue - check API key permissions');
      } else if (response.status === 403) {
        console.log('🚫 Forbidden - API key lacks required permissions');
      } else if (response.status === 404) {
        console.log('🔍 Endpoint not found - check URL');
      }
    }
    
    return {
      endpoint,
      status: response.status,
      success: response.ok,
      response: responseText.substring(0, 200)
    };
    
  } catch (error) {
    console.log('💥 ERROR:', error.message);
    return {
      endpoint,
      error: error.message,
      success: false
    };
  }
}

async function runPermissionTests() {
  console.log('🚀 Testing Coinbase Advanced Trade API Permissions...');
  
  const endpoints = [
    // Public endpoints (should work without auth)
    { path: '/api/v3/brokerage/time', desc: 'Server Time (Public)' },
    { path: '/api/v3/brokerage/products', desc: 'Products List (Public)' },
    
    // Private endpoints (require authentication)
    { path: '/api/v3/brokerage/accounts', desc: 'Accounts (Private)' },
    { path: '/api/v3/brokerage/portfolios', desc: 'Portfolios (Private)' },
    { path: '/api/v3/brokerage/orders/historical/batch', desc: 'Order History (Private)' },
    { path: '/api/v3/brokerage/transaction_summary', desc: 'Transaction Summary (Private)' },
    
    // Alternative endpoints
    { path: '/accounts', desc: 'Simple Accounts Endpoint' },
    { path: '/orders', desc: 'Simple Orders Endpoint' },
  ];
  
  const results = [];
  
  for (const endpoint of endpoints) {
    const result = await testEndpoint(endpoint.path, endpoint.desc);
    results.push(result);
    
    // Add delay between requests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.log('\n📊 SUMMARY:');
  console.log('='.repeat(50));
  
  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);
  
  console.log(`✅ Successful: ${successful.length}`);
  successful.forEach(r => console.log(`  - ${r.endpoint}`));
  
  console.log(`❌ Failed: ${failed.length}`);
  failed.forEach(r => console.log(`  - ${r.endpoint} (${r.status || 'Error'})`));
  
  // Check for patterns
  console.log('\n🔍 ANALYSIS:');
  const authErrors = failed.filter(r => r.status === 401 || r.status === 403);
  if (authErrors.length > 0) {
    console.log('🔐 Authentication/Permission issues detected:');
    console.log('   - API key may not have required permissions');
    console.log('   - Check Coinbase Developer Console for API key settings');
    console.log('   - Ensure API key is for Advanced Trade (not Pro)');
  }
  
  const notFoundErrors = failed.filter(r => r.status === 404);
  if (notFoundErrors.length > 0) {
    console.log('🔍 Endpoint not found issues:');
    console.log('   - Some endpoints may not exist or have different paths');
  }
  
  return results;
}

runPermissionTests().catch(console.error);