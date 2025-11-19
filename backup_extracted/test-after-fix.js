/**
 * Quick Test After Permission Fix
 * Run this after adding permissions to your API key
 */

import { CoinbaseJWTSigner } from './src/utils/CoinbaseJWTSigner.js';
import fs from 'fs';
import path from 'path';

async function quickTest(apiKeyFilePath) {
  try {
    console.log('🧪 Quick Test After Permission Fix\n');
    
    // Load API key
    const fullPath = path.resolve(apiKeyFilePath);
    const content = fs.readFileSync(fullPath, 'utf8');
    const keyData = JSON.parse(content);
    
    console.log(`🔑 Testing API Key: ${keyData.id}`);
    
    // Generate JWT
    const jwt = await CoinbaseJWTSigner.generateJWT(keyData.id, keyData.privateKey);
    console.log('✅ JWT generated successfully');
    
    // Test the critical endpoint
    console.log('\n📡 Testing /api/v3/brokerage/accounts...');
    const response = await fetch('https://api.coinbase.com/api/v3/brokerage/accounts', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${jwt}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('🎉 SUCCESS! API key permissions are working!');
      console.log(`💰 Found ${data.accounts?.length || 0} accounts`);
      
      if (data.accounts && data.accounts.length > 0) {
        console.log('\n📊 Account Summary:');
        data.accounts.slice(0, 3).forEach((account, index) => {
          console.log(`   ${index + 1}. ${account.currency} - ${account.name}`);
          console.log(`      Available: ${account.available_balance?.value || '0'}`);
        });
        if (data.accounts.length > 3) {
          console.log(`   ... and ${data.accounts.length - 3} more accounts`);
        }
      }
      
      console.log('\n✅ Your crypto dashboard should now work correctly!');
      console.log('🚀 You can start the development server with: npm run dev');
      
    } else {
      const errorText = await response.text();
      console.log(`❌ Still getting ${response.status}: ${errorText}`);
      
      if (response.status === 401) {
        console.log('\n🔄 Permissions might still be propagating...');
        console.log('   - Wait 5-10 more minutes');
        console.log('   - Try running this test again');
        console.log('   - Check that you added the correct scopes in Developer Portal');
      }
    }
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
  }
}

// Run if called directly
if (process.argv.length > 2) {
  const apiKeyFile = process.argv[2];
  quickTest(apiKeyFile);
} else {
  console.log('Usage: node test-after-fix.js <path-to-api-key-file>');
  console.log('Example: node test-after-fix.js "c:\\Users\\fomen\\Downloads\\cdp_api_key.json"');
}

export { quickTest };