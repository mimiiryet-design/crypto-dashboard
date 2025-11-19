/**
 * Setup Coinbase CDP Credentials in Crypto Dashboard
 * Integrates your corrected CDP API key into the application
 */

import { readFileSync } from 'fs';
import { CoinbaseJWTSigner } from './src/utils/CoinbaseJWTSigner.js';

const setupCredentials = async () => {
  console.log('🔧 Setting up Coinbase CDP Credentials');
  console.log('='.repeat(45));
  
  try {
    // Load the corrected credentials
    const credentialsPath = 'c:\\Users\\fomen\\Downloads\\cdp_api_key.json';
    const credentialsData = readFileSync(credentialsPath, 'utf8');
    const credentials = JSON.parse(credentialsData);
    
    console.log(`✅ Loaded credentials for API Key: ${credentials.id}`);
    
    // Test the credentials first
    console.log('\n🧪 Testing Credentials:');
    console.log('='.repeat(20));
    
    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(
        credentials.id,
        credentials.privateKey,
        'GET',
        '/api/v3/brokerage/accounts'
      );
      console.log('✅ JWT generation successful');
      
      // Test API call
      const response = await fetch('https://api.coinbase.com/api/v3/brokerage/accounts', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json',
          'User-Agent': 'crypto-dashboard/1.0.0'
        }
      });
      
      console.log(`API Response: ${response.status} ${response.statusText}`);
      
      if (response.status === 401) {
        console.log('\n⚠️  401 Unauthorized - This indicates:');
        console.log('   1. The private key format is now correct (JWT generation works)');
        console.log('   2. But the API key may have permission or status issues');
        console.log('\n📋 Next Steps for 401 Error:');
        console.log('   1. Go to https://portal.cdp.coinbase.com/');
        console.log('   2. Check your API key status (should be "Active")');
        console.log('   3. Verify permissions include "view" and "trade"');
        console.log('   4. Ensure your Coinbase account has Advanced Trade enabled');
        console.log('   5. Check if there are any IP restrictions');
        console.log('   6. Verify your account is fully verified');
      } else if (response.ok) {
        const data = await response.json();
        console.log('🎉 API authentication successful!');
        console.log(`Found ${data.accounts?.length || 0} accounts`);
      } else {
        const errorText = await response.text();
        console.log(`❌ API Error: ${errorText}`);
      }
      
    } catch (error) {
      console.log(`❌ Credential test failed: ${error.message}`);
      return;
    }
    
    // Now integrate into the application
    console.log('\n🔧 Integrating into Application:');
    console.log('='.repeat(30));
    
    // Import the API key manager
    const { apiKeyManager } = await import('./src/services/ApiKeyManager.js');
    
    // Set the Coinbase credentials
    apiKeyManager.setApiKey('coinbase', credentials.id, credentials.privateKey);
    
    console.log('✅ Credentials added to API Key Manager');
    
    // Test the integration
    const coinbaseKey = apiKeyManager.getApiKey('coinbase');
    if (coinbaseKey) {
      console.log('✅ Credentials successfully stored in application');
      console.log(`   API Key: ${coinbaseKey.apiKey}`);
      console.log(`   Timestamp: ${new Date(coinbaseKey.timestamp).toISOString()}`);
    }
    
    // Validate through the API key manager
    console.log('\n🧪 Testing through API Key Manager:');
    const isValid = await apiKeyManager.validateApiKey('coinbase');
    console.log(`Validation result: ${isValid ? '✅ Valid' : '❌ Invalid'}`);
    
    // Show provider stats
    const stats = apiKeyManager.getProviderStats();
    console.log('\n📊 Provider Statistics:');
    console.log('='.repeat(20));
    Object.entries(stats).forEach(([provider, stat]) => {
      if (stat.hasKey) {
        console.log(`${provider}: ${stat.validated ? '✅' : '❌'} ${stat.health} (${stat.name})`);
      }
    });
    
    console.log('\n🎯 Integration Complete!');
    console.log('='.repeat(20));
    console.log('Your CDP API credentials are now integrated into the crypto dashboard.');
    console.log('The application will automatically use these credentials for Coinbase API calls.');
    
    if (response?.status === 401) {
      console.log('\n⚠️  Important: Fix the 401 Unauthorized error by:');
      console.log('   1. Checking API key permissions in CDP console');
      console.log('   2. Ensuring your account has proper access');
      console.log('   3. Verifying the API key is active and not expired');
    }
    
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
  }
};

setupCredentials();