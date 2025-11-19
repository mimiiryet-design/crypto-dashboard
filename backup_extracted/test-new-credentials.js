/**
 * Test New Coinbase Credentials
 * Run this script to test new API credentials before updating the main code
 */

import { CoinbaseCredentialUpdater } from './src/utils/CoinbaseCredentialUpdater.js';

// ⚠️ REPLACE THESE WITH YOUR NEW CREDENTIALS ⚠️
const NEW_API_KEY = 'organizations/YOUR_ORG_ID/apiKeys/YOUR_API_KEY_ID';
const NEW_PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
YOUR_PRIVATE_KEY_CONTENT_HERE
-----END PRIVATE KEY-----`;

async function testNewCredentials() {
  console.log('🔍 Testing New Coinbase Advanced Trade Credentials...');
  console.log('=' .repeat(60));
  
  // Step 1: Validate format
  console.log('\n1️⃣ Validating credential format...');
  const formatValidation = CoinbaseCredentialUpdater.validateCredentialFormat(NEW_API_KEY, NEW_PRIVATE_KEY);
  
  if (formatValidation.valid) {
    console.log('✅ Credential format is valid');
  } else {
    console.log('❌ Credential format issues:');
    formatValidation.issues.forEach(issue => console.log(`   - ${issue}`));
    console.log('\n🛑 Please fix format issues before continuing.');
    return;
  }
  
  // Step 2: Test credentials
  console.log('\n2️⃣ Testing API connectivity...');
  const testResults = await CoinbaseCredentialUpdater.testCredentials(NEW_API_KEY, NEW_PRIVATE_KEY);
  
  // Display results
  console.log('\n📊 TEST RESULTS:');
  console.log('-'.repeat(40));
  
  Object.entries(testResults.tests).forEach(([testName, result]) => {
    const status = result.success ? '✅' : '❌';
    console.log(`${status} ${testName}: ${result.success ? 'PASSED' : 'FAILED'}`);
    
    if (!result.success && result.error) {
      console.log(`   Error: ${result.error}`);
    }
    
    if (result.success && result.accountCount !== null) {
      console.log(`   Accounts found: ${result.accountCount}`);
    }
    
    if (result.success && result.productCount !== null) {
      console.log(`   Products found: ${result.productCount}`);
    }
  });
  
  // Summary
  console.log('\n📋 SUMMARY:');
  console.log('-'.repeat(40));
  console.log(`Tests passed: ${testResults.summary.successfulTests}/${testResults.summary.totalTests}`);
  console.log(`Overall success: ${testResults.summary.overallSuccess ? 'YES' : 'NO'}`);
  console.log(`Recommendation: ${testResults.summary.recommendation}`);
  
  // Next steps
  if (testResults.summary.overallSuccess) {
    console.log('\n🎉 CREDENTIALS ARE WORKING!');
    console.log('\nNext steps:');
    console.log('1. Update CoinbaseDebugger.js with these credentials');
    console.log('2. Update any other files that use hardcoded credentials');
    console.log('3. Test the full application');
    
    console.log('\n📝 Code to update CoinbaseDebugger.js:');
    console.log(CoinbaseCredentialUpdater.generateUpdateCode(NEW_API_KEY, NEW_PRIVATE_KEY));
  } else {
    console.log('\n⚠️ CREDENTIALS NEED ATTENTION');
    console.log('\nPossible issues:');
    
    if (!testResults.tests.privateEndpoint?.success) {
      console.log('- API key lacks permissions for private endpoints');
      console.log('- Check Coinbase Developer Console for API key permissions');
      console.log('- Ensure these permissions are enabled:');
      console.log('  * wallet:accounts:read');
      console.log('  * wallet:transactions:read');
      console.log('  * wallet:orders:read');
      console.log('  * wallet:portfolios:read');
    }
    
    if (!testResults.tests.jwtGeneration?.success) {
      console.log('- Private key format may be incorrect');
      console.log('- Ensure private key is in PKCS8 format');
    }
  }
}

// Check if credentials are still default
if (NEW_API_KEY.includes('YOUR_') || NEW_PRIVATE_KEY.includes('YOUR_')) {
  console.log('⚠️ Please update the credentials at the top of this file first!');
  console.log('\nReplace:');
  console.log('- NEW_API_KEY with your actual API key name');
  console.log('- NEW_PRIVATE_KEY with your actual private key');
  console.log('\nThen run this script again.');
} else {
  testNewCredentials().catch(console.error);
}