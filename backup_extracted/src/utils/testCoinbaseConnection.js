/**
 * Simple Coinbase Connection Test
 * Run this to verify your Coinbase API setup is working
 */

import { CoinbaseAPITester } from './CoinbaseAPITester.js';
import { CoinbaseDebugger } from './CoinbaseDebugger.js';

/**
 * Run comprehensive Coinbase API tests
 */
export async function testCoinbaseConnection() {
  console.log('🚀 Starting Coinbase API Connection Tests...\n');
  
  // Test 1: Quick health check
  console.log('='.repeat(50));
  console.log('TEST 1: Quick Health Check');
  console.log('='.repeat(50));
  
  const tester = new CoinbaseAPITester();
  const healthCheck = await tester.quickHealthCheck();
  
  console.log('Health Check Result:', healthCheck);
  
  if (healthCheck.success) {
    console.log('✅ Quick health check passed!');
  } else {
    console.log('❌ Quick health check failed');
    if (healthCheck.troubleshooting) {
      console.log('Troubleshooting steps:');
      healthCheck.troubleshooting.forEach(step => console.log(`  ${step}`));
    }
  }
  
  // Test 2: Connection test
  console.log('\n' + '='.repeat(50));
  console.log('TEST 2: Full Connection Test');
  console.log('='.repeat(50));
  
  const connectionTest = await tester.testConnection();
  console.log('Connection Test Result:', connectionTest);
  
  if (connectionTest.success) {
    console.log('✅ Connection test passed!');
    console.log(`Found ${connectionTest.accountCount} accounts`);
  } else {
    console.log('❌ Connection test failed');
  }
  
  // Test 3: Multiple endpoints
  console.log('\n' + '='.repeat(50));
  console.log('TEST 3: Multiple Endpoints Test');
  console.log('='.repeat(50));
  
  const endpointTests = await tester.testMultipleEndpoints();
  const successfulEndpoints = endpointTests.filter(test => test.success);
  
  console.log(`Endpoint Test Results: ${successfulEndpoints.length}/${endpointTests.length} successful`);
  endpointTests.forEach(test => {
    const status = test.success ? '✅' : '❌';
    console.log(`${status} ${test.endpoint} - ${test.status || test.error}`);
  });
  
  // Test 4: Legacy debugger test
  console.log('\n' + '='.repeat(50));
  console.log('TEST 4: Legacy Debugger Quick Test');
  console.log('='.repeat(50));
  
  const debugger = new CoinbaseDebugger();
  const quickTest = await debugger.quickTest();
  
  console.log('Debugger Quick Test Result:', quickTest);
  
  // Summary
  console.log('\n' + '='.repeat(50));
  console.log('TEST SUMMARY');
  console.log('='.repeat(50));
  
  const summary = {
    healthCheck: healthCheck.success ? '✅ PASS' : '❌ FAIL',
    connectionTest: connectionTest.success ? '✅ PASS' : '❌ FAIL',
    endpointTests: `✅ ${successfulEndpoints.length}/${endpointTests.length} endpoints working`,
    debuggerTest: quickTest.ok ? '✅ PASS' : '❌ FAIL',
    environment: tester.isDevelopment ? 'Development (using proxy)' : 'Production (direct API)',
    recommendation: ''
  };
  
  if (healthCheck.success && connectionTest.success && successfulEndpoints.length > 0) {
    summary.recommendation = '🎉 All tests passed! Your Coinbase API integration is working correctly.';
  } else if (successfulEndpoints.length > 0) {
    summary.recommendation = '⚠️ Some tests passed. Your API credentials are working but there may be configuration issues.';
  } else {
    summary.recommendation = '🚨 Tests failed. Check your API credentials and network configuration.';
  }
  
  console.log('Summary:', summary);
  
  return summary;
}

/**
 * Run a simple test that can be called from the browser console
 */
export async function quickCoinbaseTest() {
  console.log('⚡ Running quick Coinbase test...');
  
  try {
    const tester = new CoinbaseAPITester();
    const result = await tester.quickHealthCheck();
    
    if (result.success) {
      console.log('✅ Coinbase API is working!');
      console.log('Environment:', result.proxyWorking ? 'Development (proxy working)' : 'Production or proxy issue');
      console.log('JWT Generation:', result.jwtWorking ? 'Working' : 'Failed');
      console.log('Authentication:', result.authWorking ? 'Working' : 'Failed');
    } else {
      console.log('❌ Coinbase API test failed');
      console.log('Error:', result.message);
      if (result.troubleshooting) {
        console.log('Try these steps:');
        result.troubleshooting.forEach(step => console.log(`  ${step}`));
      }
    }
    
    return result;
  } catch (error) {
    console.error('Test failed:', error);
    return { success: false, error: error.message };
  }
}

// Make functions available in browser console
if (typeof window !== 'undefined') {
  window.testCoinbaseConnection = testCoinbaseConnection;
  window.quickCoinbaseTest = quickCoinbaseTest;
  
  // Auto-run a quick test when loaded
  console.log('Coinbase test functions loaded. Run quickCoinbaseTest() or testCoinbaseConnection() in console.');
}