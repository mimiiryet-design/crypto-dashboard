/**
 * Comprehensive Coinbase Advanced Trade Authentication Test
 * Tests both public and private endpoints with proper authentication
 */

import { CoinbaseJWTSigner } from './src/utils/CoinbaseJWTSigner.js';
import { apiConfig } from './src/utils/ApiConfig.js';

const API_KEY = 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc';
const PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`;

async function testEndpoint(endpoint, description, requiresAuth = false) {
  console.log(`\n🔍 Testing: ${description}`);
  console.log(`Endpoint: ${endpoint}`);
  console.log(`Requires Auth: ${requiresAuth ? 'YES' : 'NO'}`);
  
  try {
    const fullUrl = `https://api.coinbase.com${endpoint}`;
    console.log(`URL: ${fullUrl}`);
    
    const headers = {
      'Content-Type': 'application/json',
      'User-Agent': 'crypto-dashboard/1.0.0'
    };
    
    // Add JWT for private endpoints
    if (requiresAuth) {
      const jwt = await CoinbaseJWTSigner.generateJWT(API_KEY, PRIVATE_KEY, 'GET', endpoint);
      headers['Authorization'] = `Bearer ${jwt}`;
      console.log('JWT added to request');
    }
    
    const response = await fetch(fullUrl, {
      method: 'GET',
      headers
    });
    
    const responseText = await response.text();
    
    console.log(`Status: ${response.status} ${response.statusText}`);
    
    if (response.ok) {
      console.log('✅ SUCCESS');
      try {
        const data = JSON.parse(responseText);
        
        // Log relevant data counts
        if (data.accounts) {
          console.log(`   Accounts found: ${data.accounts.length}`);
        }
        if (data.products) {
          console.log(`   Products found: ${data.products.length}`);
        }
        if (data.portfolios) {
          console.log(`   Portfolios found: ${data.portfolios.length}`);
        }
        if (data.iso) {
          console.log(`   Server time: ${data.iso}`);
        }
        
        // Show first few items for verification
        if (data.accounts && data.accounts.length > 0) {
          console.log(`   First account: ${data.accounts[0].name || data.accounts[0].currency}`);
        }
        if (data.products && data.products.length > 0) {
          console.log(`   First product: ${data.products[0].product_id}`);
        }
        
      } catch (e) {
        console.log('   Response (text):', responseText.substring(0, 100));
      }
    } else {
      console.log('❌ FAILED');
      console.log('   Error:', responseText);
      
      // Analyze error type
      if (response.status === 401) {
        console.log('   🔐 Authentication issue');
        if (requiresAuth) {
          console.log('   - Check API key permissions');
          console.log('   - Verify JWT generation');
          console.log('   - Ensure API key has "view" permission');
        } else {
          console.log('   - Unexpected auth error on public endpoint');
        }
      } else if (response.status === 403) {
        console.log('   🚫 Forbidden - insufficient permissions');
      } else if (response.status === 404) {
        console.log('   🔍 Endpoint not found');
      } else if (response.status === 429) {
        console.log('   ⏱️ Rate limited');
      }
    }
    
    return {
      endpoint,
      status: response.status,
      success: response.ok,
      requiresAuth,
      response: responseText.substring(0, 200)
    };
    
  } catch (error) {
    console.log('💥 ERROR:', error.message);
    return {
      endpoint,
      error: error.message,
      success: false,
      requiresAuth
    };
  }
}

async function testJWTGeneration() {
  console.log('\n🔧 Testing JWT Generation...');
  console.log('='.repeat(50));
  
  try {
    const testEndpoint = '/api/v3/brokerage/accounts';
    const jwt = await CoinbaseJWTSigner.generateJWT(API_KEY, PRIVATE_KEY, 'GET', testEndpoint);
    
    // Decode JWT to inspect
    const parts = jwt.split('.');
    const header = JSON.parse(atob(parts[0]));
    const payload = JSON.parse(atob(parts[1]));
    
    console.log('✅ JWT Generation Successful');
    console.log('Header:', JSON.stringify(header, null, 2));
    console.log('Payload:', JSON.stringify(payload, null, 2));
    
    // Validate JWT structure
    const issues = [];
    
    if (header.alg !== 'ES256') {
      issues.push(`Algorithm should be ES256, got ${header.alg}`);
    }
    
    if (header.kid !== API_KEY) {
      issues.push('Header kid should match API key name');
    }
    
    if (payload.iss !== 'cdp') {
      issues.push(`Issuer should be "cdp", got "${payload.iss}"`);
    }
    
    if (payload.sub !== API_KEY) {
      issues.push('Subject should match API key name');
    }
    
    if (!payload.uri || !payload.uri.includes('GET')) {
      issues.push('URI should contain request method and path');
    }
    
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) {
      issues.push('JWT is expired');
    }
    
    if (payload.nbf > now + 10) {
      issues.push('JWT not valid yet (nbf too far in future)');
    }
    
    if (issues.length === 0) {
      console.log('✅ JWT structure is valid');
    } else {
      console.log('⚠️ JWT structure issues:');
      issues.forEach(issue => console.log(`   - ${issue}`));
    }
    
    return { success: true, jwt, header, payload, issues };
    
  } catch (error) {
    console.log('❌ JWT Generation Failed:', error.message);
    return { success: false, error: error.message };
  }
}

async function runComprehensiveTest() {
  console.log('🚀 Comprehensive Coinbase Advanced Trade Authentication Test');
  console.log('='.repeat(60));
  
  // Test 1: JWT Generation
  const jwtTest = await testJWTGeneration();
  if (!jwtTest.success) {
    console.log('\n🛑 JWT generation failed. Cannot proceed with API tests.');
    return;
  }
  
  // Test 2: Public Endpoints (no auth required)
  console.log('\n📖 Testing Public Endpoints...');
  console.log('='.repeat(50));
  
  const publicTests = [
    { path: '/api/v3/brokerage/time', desc: 'Server Time' },
    { path: '/api/v3/brokerage/market/products', desc: 'Public Products List' },
    { path: '/api/v3/brokerage/market/products/BTC-USD', desc: 'Public Product Details' }
  ];
  
  const publicResults = [];
  for (const test of publicTests) {
    const result = await testEndpoint(test.path, test.desc, false);
    publicResults.push(result);
    await new Promise(resolve => setTimeout(resolve, 500)); // Rate limiting
  }
  
  // Test 3: Private Endpoints (auth required)
  console.log('\n🔒 Testing Private Endpoints...');
  console.log('='.repeat(50));
  
  const privateTests = [
    { path: '/api/v3/brokerage/accounts', desc: 'List Accounts' },
    { path: '/api/v3/brokerage/products', desc: 'Private Products List' },
    { path: '/api/v3/brokerage/portfolios', desc: 'List Portfolios' },
    { path: '/api/v3/brokerage/key_permissions', desc: 'API Key Permissions' }
  ];
  
  const privateResults = [];
  for (const test of privateTests) {
    const result = await testEndpoint(test.path, test.desc, true);
    privateResults.push(result);
    await new Promise(resolve => setTimeout(resolve, 1000)); // Rate limiting
  }
  
  // Summary
  console.log('\n📊 TEST SUMMARY');
  console.log('='.repeat(60));
  
  const publicSuccess = publicResults.filter(r => r.success).length;
  const privateSuccess = privateResults.filter(r => r.success).length;
  
  console.log(`Public Endpoints: ${publicSuccess}/${publicResults.length} successful`);
  console.log(`Private Endpoints: ${privateSuccess}/${privateResults.length} successful`);
  
  // Analysis
  console.log('\n🔍 ANALYSIS:');
  
  if (publicSuccess === 0) {
    console.log('❌ No public endpoints working - network or API issue');
  } else if (publicSuccess < publicResults.length) {
    console.log('⚠️ Some public endpoints failing - check endpoint URLs');
  } else {
    console.log('✅ All public endpoints working');
  }
  
  if (privateSuccess === 0) {
    console.log('❌ No private endpoints working - authentication issue');
    console.log('   Possible causes:');
    console.log('   - API key lacks required permissions');
    console.log('   - API key is not active');
    console.log('   - JWT generation issue');
    console.log('   - IP address not allowlisted (if IP restrictions enabled)');
  } else if (privateSuccess < privateResults.length) {
    console.log('⚠️ Some private endpoints failing - check specific permissions');
  } else {
    console.log('✅ All private endpoints working - authentication successful!');
  }
  
  // Specific recommendations
  console.log('\n💡 RECOMMENDATIONS:');
  
  if (privateSuccess === 0) {
    console.log('1. Check Coinbase Developer Console:');
    console.log('   - Verify API key is active');
    console.log('   - Ensure "view" permission is enabled');
    console.log('   - Check IP allowlist (if configured)');
    console.log('2. Verify API key format matches CDP requirements');
    console.log('3. Ensure private key is ECDSA (not Ed25519)');
  }
  
  if (publicSuccess > 0 && privateSuccess > 0) {
    console.log('🎉 Authentication is working! You can proceed with development.');
  }
  
  return {
    jwtTest,
    publicResults,
    privateResults,
    summary: {
      publicSuccess,
      privateSuccess,
      overallSuccess: publicSuccess > 0 && privateSuccess > 0
    }
  };
}

runComprehensiveTest().catch(console.error);