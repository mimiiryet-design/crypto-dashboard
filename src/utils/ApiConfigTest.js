/**
 * Test utility to verify the centralized API configuration is working correctly
 */

import { apiConfig } from './ApiConfig.js';

export class ApiConfigTest {
  static async runTest() {
    console.log('🧪 Testing Centralized API Configuration');
    console.log('========================================');
    
    // Test 1: Environment Detection
    const envInfo = apiConfig.getEnvironmentInfo();
    console.log('\n1️⃣ Environment Detection:');
    console.log('  - Is Development:', envInfo.isDevelopment);
    console.log('  - Coinbase Advanced Base:', envInfo.coinbaseAdvancedBase);
    console.log('  - Coinbase Pro Base:', envInfo.coinbaseProBase);
    
    // Test 2: URL Generation
    console.log('\n2️⃣ URL Generation:');
    const testEndpoints = [
      '/api/v3/brokerage/accounts',
      '/api/v3/brokerage/products',
      '/api/v3/brokerage/time'
    ];
    
    testEndpoints.forEach(endpoint => {
      const advancedUrl = apiConfig.getCoinbaseAdvancedUrl(endpoint);
      const proUrl = apiConfig.getCoinbaseProUrl('/accounts');
      console.log(`  - Advanced: ${endpoint} → ${advancedUrl}`);
      if (endpoint === '/api/v3/brokerage/accounts') {
        console.log(`  - Pro: /accounts → ${proUrl}`);
      }
    });
    
    // Test 3: Simple Connectivity Test (public endpoint)
    console.log('\n3️⃣ Connectivity Test:');
    try {
      const testUrl = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/products');
      console.log(`  - Testing: ${testUrl}`);
      
      const response = await fetch(testUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'crypto-dashboard/1.0.0'
        }
      });
      
      console.log(`  - Status: ${response.status} ${response.statusText}`);
      console.log(`  - CORS Headers: ${response.headers.get('access-control-allow-origin') || 'Not present'}`);
      
      if (response.ok) {
        const data = await response.json();
        console.log(`  - ✅ Success! Found ${data.products?.length || 0} products`);
        return {
          success: true,
          environment: envInfo,
          connectivity: 'working',
          productsFound: data.products?.length || 0
        };
      } else {
        const errorText = await response.text();
        console.log(`  - ❌ Failed: ${errorText.substring(0, 100)}...`);
        return {
          success: false,
          environment: envInfo,
          connectivity: 'failed',
          error: errorText
        };
      }
    } catch (error) {
      console.log(`  - 💥 Error: ${error.message}`);
      return {
        success: false,
        environment: envInfo,
        connectivity: 'error',
        error: error.message
      };
    }
  }
  
  static logEnvironmentInfo() {
    apiConfig.logEnvironmentInfo();
  }
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.ApiConfigTest = ApiConfigTest;
}