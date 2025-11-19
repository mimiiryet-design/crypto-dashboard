/**
 * Simple proxy test utility
 * Tests if the Vite proxy is working correctly
 */

export class ProxyTest {
  static async testCoinbaseAdvancedProxy() {
    try {
      console.log('Testing Coinbase Advanced Trade proxy...');
      
      // Test the proxy endpoint
      const response = await fetch('/api/coinbase-advanced/api/v3/brokerage/products', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      console.log('Proxy response status:', response.status);
      console.log('Proxy response headers:', Object.fromEntries(response.headers.entries()));

      if (response.ok) {
        const data = await response.json();
        return {
          success: true,
          status: response.status,
          message: 'Proxy is working correctly',
          productsFound: data.products?.length || 0,
          sampleProducts: data.products?.slice(0, 3) || []
        };
      } else {
        const errorText = await response.text();
        return {
          success: false,
          status: response.status,
          message: 'Proxy request failed',
          error: errorText
        };
      }
    } catch (error) {
      return {
        success: false,
        message: 'Proxy test failed with exception',
        error: error.message
      };
    }
  }

  static async testCoinbaseProProxy() {
    try {
      console.log('Testing Coinbase Pro proxy...');
      
      // Test the proxy endpoint
      const response = await fetch('/api/coinbase-pro/products', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      console.log('Proxy response status:', response.status);

      if (response.ok) {
        const data = await response.json();
        return {
          success: true,
          status: response.status,
          message: 'Proxy is working correctly',
          productsFound: data.length || 0,
          sampleProducts: data.slice(0, 3) || []
        };
      } else {
        const errorText = await response.text();
        return {
          success: false,
          status: response.status,
          message: 'Proxy request failed',
          error: errorText
        };
      }
    } catch (error) {
      return {
        success: false,
        message: 'Proxy test failed with exception',
        error: error.message
      };
    }
  }

  static async runAllTests() {
    console.log('🧪 Running proxy tests...');
    
    const results = {
      timestamp: new Date().toISOString(),
      tests: []
    };

    // Test Coinbase Advanced Trade proxy
    const advancedTest = await this.testCoinbaseAdvancedProxy();
    results.tests.push({
      name: 'Coinbase Advanced Trade Proxy',
      ...advancedTest
    });

    // Test Coinbase Pro proxy
    const proTest = await this.testCoinbaseProProxy();
    results.tests.push({
      name: 'Coinbase Pro Proxy',
      ...proTest
    });

    console.log('Proxy test results:', results);
    return results;
  }
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.ProxyTest = ProxyTest;
}