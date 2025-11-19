/**
 * Test script for the updated Coinbase Debugger
 * Run this to verify the centralized API configuration is working
 */

import { CoinbaseDebugger } from './src/utils/CoinbaseDebugger.js';
import { apiConfig } from './src/utils/ApiConfig.js';

async function testUpdatedDebugger() {
  console.log('🚀 Testing Updated Coinbase Debugger with Centralized Config...\n');
  
  // Test 1: Check API Configuration
  console.log('='.repeat(60));
  console.log('TEST 1: API Configuration Check');
  console.log('='.repeat(60));
  
  const envInfo = apiConfig.getEnvironmentInfo();
  console.log('Environment Info:', envInfo);
  
  // Verify the configuration is correct
  if (envInfo.isDevelopment) {
    console.log('✅ Development environment detected');
    console.log(`✅ Using proxy: ${envInfo.coinbaseAdvancedBase}`);
    
    if (envInfo.coinbaseAdvancedBase === '/api/coinbase-advanced') {
      console.log('✅ Proxy endpoint is correct');
    } else {
      console.log('❌ Proxy endpoint is incorrect');
    }
  } else {
    console.log('✅ Production environment detected');
    console.log(`✅ Using direct API: ${envInfo.coinbaseAdvancedBase}`);
  }
  
  // Test 2: URL Generation
  console.log('\n' + '='.repeat(60));
  console.log('TEST 2: URL Generation Test');
  console.log('='.repeat(60));
  
  const testEndpoints = [
    '/api/v3/brokerage/accounts',
    '/api/v3/brokerage/time',
    '/api/v3/brokerage/products'
  ];
  
  testEndpoints.forEach(endpoint => {
    const fullUrl = apiConfig.getCoinbaseAdvancedUrl(endpoint);
    console.log(`Endpoint: ${endpoint}`);
    console.log(`Full URL: ${fullUrl}`);
    console.log(`Expected: ${envInfo.isDevelopment ? '/api/coinbase-advanced' + endpoint : 'https://api.coinbase.com' + endpoint}`);
    console.log('---');
  });
  
  // Test 3: Debugger Quick Test
  console.log('\n' + '='.repeat(60));
  console.log('TEST 3: Debugger Quick Test');
  console.log('='.repeat(60));
  
  const debugger = new CoinbaseDebugger();
  
  try {
    const quickTestResult = await debugger.quickTest();
    console.log('Quick Test Result:', quickTestResult);
    
    if (quickTestResult.ok) {
      console.log('✅ Quick test passed!');
      console.log(`✅ Found ${quickTestResult.accounts} accounts`);
    } else {
      console.log('❌ Quick test failed');
      console.log('Error:', quickTestResult.error);
      
      if (quickTestResult.troubleshooting) {
        console.log('\nTroubleshooting steps:');
        quickTestResult.troubleshooting.forEach(step => console.log(`  ${step}`));
      }
    }
  } catch (error) {
    console.error('❌ Quick test threw an error:', error);
  }
  
  // Test 4: Specific Scenario Test
  console.log('\n' + '='.repeat(60));
  console.log('TEST 4: Specific Scenario Test');
  console.log('='.repeat(60));
  
  try {
    const scenarioResult = await debugger.testSpecificScenario();
    console.log('Scenario Test Result:', scenarioResult);
    
    if (scenarioResult.success) {
      console.log('✅ Specific scenario test passed!');
      console.log(`✅ Account data retrieved successfully`);
    } else {
      console.log('❌ Specific scenario test failed');
      console.log('Error:', scenarioResult.error);
      
      if (scenarioResult.troubleshooting) {
        console.log('\nTroubleshooting steps:');
        scenarioResult.troubleshooting.forEach(step => console.log(`  ${step}`));
      }
    }
  } catch (error) {
    console.error('❌ Scenario test threw an error:', error);
  }
  
  // Test 5: Endpoint Tests
  console.log('\n' + '='.repeat(60));
  console.log('TEST 5: Multiple Endpoint Tests');
  console.log('='.repeat(60));
  
  try {
    const endpointResults = await debugger.testEndpoints();
    console.log(`Endpoint Test Results: ${endpointResults.filter(r => r.success).length}/${endpointResults.length} successful`);
    
    endpointResults.forEach(result => {
      const status = result.success ? '✅' : '❌';
      console.log(`${status} ${result.url} - ${result.status || result.error}`);
    });
    
    const successfulEndpoints = endpointResults.filter(r => r.success);
    if (successfulEndpoints.length > 0) {
      console.log(`✅ ${successfulEndpoints.length} endpoints working correctly`);
    } else {
      console.log('❌ No endpoints working - check configuration');
    }
  } catch (error) {
    console.error('❌ Endpoint tests threw an error:', error);
  }
  
  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('TEST SUMMARY');
  console.log('='.repeat(60));
  
  const summary = {
    environment: envInfo.isDevelopment ? 'Development (proxy)' : 'Production (direct)',
    proxyConfigured: envInfo.isDevelopment && envInfo.coinbaseAdvancedBase === '/api/coinbase-advanced',
    configurationWorking: true,
    recommendation: ''
  };
  
  if (envInfo.isDevelopment && summary.proxyConfigured) {
    summary.recommendation = '🎉 Configuration looks good! The proxy should handle CORS issues.';
  } else if (!envInfo.isDevelopment) {
    summary.recommendation = '🚀 Production configuration detected. Direct API calls will be made.';
  } else {
    summary.recommendation = '⚠️ Configuration issue detected. Check proxy setup.';
  }
  
  console.log('Summary:', summary);
  
  return summary;
}

// Run the test
testUpdatedDebugger().catch(console.error);

// Export for use in other contexts
export { testUpdatedDebugger };