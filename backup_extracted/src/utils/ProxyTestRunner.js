/**
 * Proxy Test Runner
 * Quick test to verify proxy configuration is working
 */

import { apiConfig } from './ApiConfig.js';

export class ProxyTestRunner {
  static async runQuickTest() {
    console.log('🔍 Running Proxy Configuration Test...');
    
    const envInfo = apiConfig.getEnvironmentInfo();
    console.log('Environment Info:', envInfo);
    
    const results = {
      environment: envInfo,
      tests: []
    };

    // Test 1: Coinbase Advanced Trade proxy
    try {
      console.log('Testing Coinbase Advanced Trade proxy...');
      const advancedUrl = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/products');
      console.log('Testing URL:', advancedUrl);
      
      const response = await fetch(advancedUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      results.tests.push({
        name: 'Coinbase Advanced Trade Proxy',
        url: advancedUrl,
        status: response.status,
        success: response.ok,
        usingProxy: envInfo.isDevelopment,
        message: response.ok ? 'Proxy working correctly' : `Failed with status ${response.status}`
      });

      if (response.ok) {
        console.log('✅ Advanced Trade proxy working');
      } else {
        console.log('❌ Advanced Trade proxy failed:', response.status);
      }
    } catch (error) {
      results.tests.push({
        name: 'Coinbase Advanced Trade Proxy',
        success: false,
        error: error.message,
        usingProxy: envInfo.isDevelopment,
        message: `Proxy test failed: ${error.message}`
      });
      console.log('💥 Advanced Trade proxy error:', error.message);
    }

    // Test 2: Coinbase Pro proxy
    try {
      console.log('Testing Coinbase Pro proxy...');
      const proUrl = apiConfig.getCoinbaseProUrl('/products');
      console.log('Testing URL:', proUrl);
      
      const response = await fetch(proUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      results.tests.push({
        name: 'Coinbase Pro Proxy',
        url: proUrl,
        status: response.status,
        success: response.ok,
        usingProxy: envInfo.isDevelopment,
        message: response.ok ? 'Proxy working correctly' : `Failed with status ${response.status}`
      });

      if (response.ok) {
        console.log('✅ Pro proxy working');
      } else {
        console.log('❌ Pro proxy failed:', response.status);
      }
    } catch (error) {
      results.tests.push({
        name: 'Coinbase Pro Proxy',
        success: false,
        error: error.message,
        usingProxy: envInfo.isDevelopment,
        message: `Proxy test failed: ${error.message}`
      });
      console.log('💥 Pro proxy error:', error.message);
    }

    // Test 3: Direct API call (should fail in development due to CORS)
    if (envInfo.isDevelopment) {
      try {
        console.log('Testing direct API call (should fail due to CORS)...');
        const response = await fetch('https://api.coinbase.com/api/v3/brokerage/products', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json'
          }
        });

        results.tests.push({
          name: 'Direct API Call (CORS Test)',
          url: 'https://api.coinbase.com/api/v3/brokerage/products',
          status: response.status,
          success: response.ok,
          usingProxy: false,
          message: response.ok ? 'Direct call working (unexpected)' : 'Direct call blocked (expected)'
        });

        console.log('⚠️ Direct API call succeeded (unexpected in development)');
      } catch (error) {
        results.tests.push({
          name: 'Direct API Call (CORS Test)',
          success: false,
          error: error.message,
          usingProxy: false,
          message: 'Direct call blocked by CORS (expected in development)'
        });
        console.log('✅ Direct API call blocked by CORS (expected)');
      }
    }

    console.log('🏁 Proxy test complete');
    return results;
  }

  static async testWithCredentials(apiKeyName, privateKey) {
    console.log('🔐 Testing proxy with credentials...');
    
    try {
      const { CoinbaseJWTSigner } = await import('./CoinbaseJWTSigner.js');
      
      // Generate JWT
      const jwt = await CoinbaseJWTSigner.generateJWT(
        apiKeyName,
        privateKey,
        'GET',
        '/api/v3/brokerage/accounts'
      );

      // Test with proxy
      const url = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        }
      });

      const result = {
        url,
        status: response.status,
        success: response.ok,
        usingProxy: apiConfig.getEnvironmentInfo().isDevelopment,
        timestamp: new Date().toISOString()
      };

      if (response.ok) {
        const data = await response.json();
        result.accounts = data.accounts?.length || 0;
        result.message = 'Authenticated API call successful through proxy';
        console.log('✅ Authenticated proxy test successful');
      } else {
        const errorText = await response.text();
        result.error = errorText;
        result.message = `Authenticated API call failed: ${response.status}`;
        console.log('❌ Authenticated proxy test failed:', response.status);
      }

      return result;
    } catch (error) {
      console.log('💥 Authenticated proxy test error:', error.message);
      return {
        success: false,
        error: error.message,
        message: `Authenticated test failed: ${error.message}`,
        usingProxy: apiConfig.getEnvironmentInfo().isDevelopment
      };
    }
  }
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.ProxyTestRunner = ProxyTestRunner;
}