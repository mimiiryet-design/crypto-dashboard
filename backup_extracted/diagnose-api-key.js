/**
 * Coinbase API Key Diagnostic Tool
 * Helps identify specific permission and configuration issues
 */

import { CoinbaseJWTSigner } from './src/utils/CoinbaseJWTSigner.js';

const API_KEY = 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc';
const PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`;

async function diagnoseAPIKey() {
  console.log('🔍 Coinbase API Key Diagnostic Tool');
  console.log('='.repeat(50));
  
  // Step 1: Analyze API Key Format
  console.log('\n1️⃣ API Key Format Analysis:');
  console.log(`API Key: ${API_KEY}`);
  
  const keyParts = API_KEY.split('/');
  if (keyParts.length >= 4) {
    console.log(`✅ Organization ID: ${keyParts[1]}`);
    console.log(`✅ API Key ID: ${keyParts[3]}`);
  } else {
    console.log('❌ API Key format appears invalid');
    return;
  }
  
  // Step 2: Analyze Private Key
  console.log('\n2️⃣ Private Key Analysis:');
  if (PRIVATE_KEY.includes('BEGIN PRIVATE KEY')) {
    console.log('✅ Private key format: PKCS8 (correct)');
  } else if (PRIVATE_KEY.includes('BEGIN EC PRIVATE KEY')) {
    console.log('⚠️ Private key format: EC (may need conversion to PKCS8)');
  } else {
    console.log('❌ Private key format: Unknown');
  }
  
  // Step 3: Test JWT Generation with Different Scenarios
  console.log('\n3️⃣ JWT Generation Tests:');
  
  const testScenarios = [
    { method: 'GET', path: '/api/v3/brokerage/accounts', desc: 'Standard accounts endpoint' },
    { method: 'GET', path: '/api/v3/brokerage/time', desc: 'Public time endpoint' },
    { method: 'GET', path: '/api/v3/brokerage/key_permissions', desc: 'Key permissions endpoint' }
  ];
  
  for (const scenario of testScenarios) {
    try {
      console.log(`\n   Testing: ${scenario.desc}`);
      const jwt = await CoinbaseJWTSigner.generateJWT(API_KEY, PRIVATE_KEY, scenario.method, scenario.path);
      
      // Decode and analyze JWT
      const parts = jwt.split('.');
      const payload = JSON.parse(atob(parts[1]));
      
      console.log(`   ✅ JWT generated successfully`);
      console.log(`   URI: ${payload.uri}`);
      console.log(`   Expires: ${new Date(payload.exp * 1000).toISOString()}`);
      
    } catch (error) {
      console.log(`   ❌ JWT generation failed: ${error.message}`);
    }
  }
  
  // Step 4: Test API Responses with Detailed Error Analysis
  console.log('\n4️⃣ API Response Analysis:');
  
  try {
    const jwt = await CoinbaseJWTSigner.generateJWT(API_KEY, PRIVATE_KEY, 'GET', '/api/v3/brokerage/accounts');
    
    const response = await fetch('https://api.coinbase.com/api/v3/brokerage/accounts', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${jwt}`,
        'Content-Type': 'application/json',
        'User-Agent': 'crypto-dashboard/1.0.0'
      }
    });
    
    console.log(`\n   Response Status: ${response.status} ${response.statusText}`);
    console.log(`   Response Headers:`);
    
    // Log important headers
    const importantHeaders = ['content-type', 'trace-id', 'cf-ray', 'date'];
    importantHeaders.forEach(header => {
      const value = response.headers.get(header);
      if (value) {
        console.log(`     ${header}: ${value}`);
      }
    });
    
    const responseText = await response.text();
    console.log(`   Response Body: ${responseText}`);
    
    // Analyze specific error patterns
    if (response.status === 401) {
      console.log('\n   🔍 401 Unauthorized Analysis:');
      
      if (responseText.toLowerCase().includes('invalid')) {
        console.log('   - Response indicates invalid credentials');
      } else if (responseText.toLowerCase().includes('expired')) {
        console.log('   - Response indicates expired token');
      } else if (responseText.toLowerCase().includes('permission')) {
        console.log('   - Response indicates permission issue');
      } else {
        console.log('   - Generic unauthorized error');
      }
      
      console.log('\n   📋 Troubleshooting Steps:');
      console.log('   1. Verify API key is active in Coinbase Developer Console');
      console.log('   2. Check that "view" permission is enabled');
      console.log('   3. Ensure API key is for Advanced Trade (not Pro)');
      console.log('   4. Verify no IP restrictions are blocking your requests');
      console.log('   5. Check if 2FA is required for API access');
      console.log('   6. Ensure account is verified and in good standing');
    }
    
  } catch (error) {
    console.log(`   ❌ API request failed: ${error.message}`);
  }
  
  // Step 5: Check Public Endpoint for Comparison
  console.log('\n5️⃣ Public Endpoint Comparison:');
  
  try {
    const publicResponse = await fetch('https://api.coinbase.com/api/v3/brokerage/time', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'crypto-dashboard/1.0.0'
      }
    });
    
    console.log(`   Public endpoint status: ${publicResponse.status}`);
    
    if (publicResponse.ok) {
      console.log('   ✅ Public endpoints working - network connectivity OK');
    } else {
      console.log('   ❌ Public endpoints failing - network issue');
    }
    
  } catch (error) {
    console.log(`   ❌ Public endpoint test failed: ${error.message}`);
  }
  
  // Step 6: Recommendations
  console.log('\n6️⃣ Recommendations:');
  console.log('='.repeat(30));
  
  console.log('\n📋 Immediate Actions:');
  console.log('1. Log into Coinbase Developer Console: https://portal.cdp.coinbase.com/');
  console.log('2. Navigate to your API key settings');
  console.log('3. Verify these settings:');
  console.log('   ✓ API key status: Active');
  console.log('   ✓ Permissions: "view" enabled');
  console.log('   ✓ Algorithm: ECDSA (not Ed25519)');
  console.log('   ✓ IP restrictions: None or your IP included');
  console.log('   ✓ Portfolio access: Enabled for your portfolios');
  
  console.log('\n🔧 If Issues Persist:');
  console.log('1. Try creating a new API key with full permissions');
  console.log('2. Ensure your Coinbase account has Advanced Trade access');
  console.log('3. Check if additional verification is required');
  console.log('4. Contact Coinbase Developer Support with this diagnostic info');
  
  console.log('\n📞 Support Information:');
  console.log('- Developer Console: https://portal.cdp.coinbase.com/');
  console.log('- Documentation: https://docs.cdp.coinbase.com/');
  console.log('- Discord: https://discord.com/invite/cdp');
}

diagnoseAPIKey().catch(console.error);