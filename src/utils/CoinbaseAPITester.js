/**
 * Coinbase API Tester - Fixed Version
 * Comprehensive testing tool that works with the Vite proxy setup
 */

import { CoinbaseJWTSigner } from './CoinbaseJWTSigner.js';
import { apiConfig } from './ApiConfig.js';

export class CoinbaseAPITester {
  constructor() {
    this.apiKeyName = 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc';
    this.privateKey = `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`;
    
    // Use centralized API configuration
    this.apiConfig = apiConfig;
  }

  /**
   * Test the API connection with proper proxy handling
   */
  async testConnection() {
    console.log('🔍 Testing Coinbase API connection...');
    const envInfo = this.apiConfig.getEnvironmentInfo();
    console.log('Environment:', envInfo.isDevelopment ? 'Development (using proxy)' : 'Production (direct API)');
    console.log('Base URL:', envInfo.coinbaseAdvancedBase);
    
    try {
      // Test 1: Generate JWT
      console.log('\n1️⃣ Generating JWT token...');
      const jwt = await CoinbaseJWTSigner.generateJWT(
        this.apiKeyName,
        this.privateKey,
        'GET',
        '/api/v3/brokerage/accounts'
      );
      console.log('✅ JWT generated successfully');
      
      // Test 2: Make API request through proxy
      console.log('\n2️⃣ Making API request...');
      const endpoint = '/api/v3/brokerage/accounts';
      const fullUrl = `${this.baseUrl}${endpoint}`;
      
      console.log('Request URL:', fullUrl);
      console.log('Request Method: GET');
      console.log('Authorization: Bearer [JWT_TOKEN]');
      
      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json',
          'User-Agent': 'crypto-dashboard/1.0.0'
        }
      });

      console.log('Response Status:', response.status);
      console.log('Response Headers:', Object.fromEntries(response.headers.entries()));

      const responseText = await response.text();
      console.log('Response Body (first 500 chars):', responseText.substring(0, 500));

      if (response.ok) {
        const data = JSON.parse(responseText);
        console.log('✅ API connection successful!');
        console.log('Accounts found:', data.accounts?.length || 0);
        
        return {
          success: true,
          status: response.status,
          accountCount: data.accounts?.length || 0,
          data: data,
          message: 'Connection successful!'
        };
      } else {
        console.log('❌ API request failed');
        return {
          success: false,
          status: response.status,
          statusText: response.statusText,
          error: responseText,
          message: `API request failed with status ${response.status}`
        };
      }

    } catch (error) {
      console.error('💥 Connection test failed:', error);
      return {
        success: false,
        error: error.message,
        message: 'Connection test failed',
        troubleshooting: this.getTroubleshootingSteps(error)
      };
    }
  }

  /**
   * Test multiple endpoints to find working ones
   */
  async testMultipleEndpoints() {
    console.log('🔍 Testing multiple Coinbase API endpoints...');
    
    const endpoints = [
      '/api/v3/brokerage/accounts',
      '/api/v3/brokerage/time',
      '/api/v3/brokerage/products',
      '/api/v3/brokerage/portfolios'
    ];

    const results = [];

    for (const endpoint of endpoints) {
      try {
        console.log(`\nTesting: ${endpoint}`);
        
        const jwt = await CoinbaseJWTSigner.generateJWT(
          this.apiKeyName,
          this.privateKey,
          'GET',
          endpoint
        );

        const fullUrl = this.apiConfig.getCoinbaseAdvancedUrl(endpoint);
        const response = await fetch(fullUrl, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${jwt}`,
            'Content-Type': 'application/json',
            'User-Agent': 'crypto-dashboard/1.0.0'
          }
        });

        const responseText = await response.text();
        
        results.push({
          endpoint,
          status: response.status,
          success: response.ok,
          response: responseText.substring(0, 200) + (responseText.length > 200 ? '...' : ''),
          headers: Object.fromEntries(response.headers.entries())
        });

        if (response.ok) {
          console.log(`✅ SUCCESS: ${endpoint} - ${response.status}`);
        } else {
          console.log(`❌ FAILED: ${endpoint} - ${response.status}`);
        }

      } catch (error) {
        results.push({
          endpoint,
          error: error.message,
          success: false
        });
        console.log(`💥 ERROR: ${endpoint} - ${error.message}`);
      }
    }

    return results;
  }

  /**
   * Test with different authentication methods
   */
  async testAuthMethods() {
    console.log('🔍 Testing different authentication methods...');
    
    const results = {
      jwtAuth: null,
      legacyAuth: null,
      errors: []
    };

    // Test 1: JWT Authentication (current method)
    try {
      console.log('\n1️⃣ Testing JWT Authentication...');
      const jwt = await CoinbaseJWTSigner.generateJWT(
        this.apiKeyName,
        this.privateKey,
        'GET',
        '/api/v3/brokerage/accounts'
      );

      const fullUrl = this.apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');
      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        }
      });

      results.jwtAuth = {
        success: response.ok,
        status: response.status,
        response: await response.text()
      };

      console.log(response.ok ? '✅ JWT Auth successful' : '❌ JWT Auth failed');
    } catch (error) {
      results.errors.push(`JWT Auth: ${error.message}`);
      console.log('❌ JWT Auth error:', error.message);
    }

    // Test 2: Legacy API Key Authentication (if applicable)
    try {
      console.log('\n2️⃣ Testing Legacy Authentication...');
      const timestamp = Math.floor(Date.now() / 1000);
      
      const fullUrl = this.apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');
      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          'CB-ACCESS-KEY': this.apiKeyName,
          'CB-ACCESS-TIMESTAMP': timestamp.toString(),
          'Content-Type': 'application/json'
        }
      });

      results.legacyAuth = {
        success: response.ok,
        status: response.status,
        response: await response.text()
      };

      console.log(response.ok ? '✅ Legacy Auth successful' : '❌ Legacy Auth failed');
    } catch (error) {
      results.errors.push(`Legacy Auth: ${error.message}`);
      console.log('❌ Legacy Auth error:', error.message);
    }

    return results;
  }

  /**
   * Quick health check
   */
  async quickHealthCheck() {
    console.log('⚡ Running quick health check...');
    
    try {
      // Test proxy connectivity first
      const fullUrl = this.apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/time');
      const proxyTest = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      console.log('Proxy connectivity:', proxyTest.ok ? '✅ Working' : '❌ Failed');
      
      if (!proxyTest.ok) {
        return {
          success: false,
          issue: 'proxy_connectivity',
          message: 'Proxy server is not responding correctly',
          troubleshooting: [
            'Make sure the development server is running (npm run dev)',
            'Check that Vite proxy configuration is correct',
            'Verify network connectivity'
          ]
        };
      }

      // Test JWT generation
      const jwt = await CoinbaseJWTSigner.generateJWT(
        this.apiKeyName,
        this.privateKey
      );

      console.log('JWT generation:', jwt ? '✅ Working' : '❌ Failed');

      // Test authenticated request
      const authUrl = this.apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');
      const authTest = await fetch(authUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('Authenticated request:', authTest.ok ? '✅ Working' : '❌ Failed');

      return {
        success: authTest.ok,
        proxyWorking: proxyTest.ok,
        jwtWorking: !!jwt,
        authWorking: authTest.ok,
        status: authTest.status,
        message: authTest.ok ? 'All systems working!' : `Authentication failed: ${authTest.status}`
      };

    } catch (error) {
      return {
        success: false,
        error: error.message,
        message: 'Health check failed',
        troubleshooting: this.getTroubleshootingSteps(error)
      };
    }
  }

  /**
   * Get troubleshooting steps based on error
   */
  getTroubleshootingSteps(error) {
    const steps = [];

    if (error.message.includes('fetch')) {
      steps.push('Network connectivity issue detected');
      steps.push('1. Make sure you\'re running the development server (npm run dev)');
      steps.push('2. Check that the Vite proxy is configured correctly');
      steps.push('3. Verify your internet connection');
    }

    if (error.message.includes('JWT')) {
      steps.push('JWT generation issue detected');
      steps.push('1. Verify your private key format is correct');
      steps.push('2. Check that the jose library is installed');
      steps.push('3. Ensure your API key name is correct');
    }

    if (error.message.includes('401') || error.message.includes('403')) {
      steps.push('Authentication issue detected');
      steps.push('1. Verify your API credentials are correct');
      steps.push('2. Check that your API key has the required permissions');
      steps.push('3. Ensure your Coinbase account is in good standing');
    }

    if (steps.length === 0) {
      steps.push('General troubleshooting steps:');
      steps.push('1. Check browser console for detailed error messages');
      steps.push('2. Verify all dependencies are installed');
      steps.push('3. Try restarting the development server');
    }

    return steps;
  }

  /**
   * Generate comprehensive diagnostic report
   */
  async generateDiagnosticReport() {
    console.log('🚀 Generating comprehensive diagnostic report...');
    
    const report = {
      timestamp: new Date().toISOString(),
      environment: {
        isDevelopment: this.isDevelopment,
        baseUrl: this.baseUrl,
        userAgent: navigator.userAgent,
        hostname: window.location.hostname
      },
      credentials: {
        apiKeyName: this.apiKeyName,
        privateKeyFormat: this.privateKey.includes('BEGIN PRIVATE KEY') ? 'PKCS8' : 'Unknown',
        privateKeyLength: this.privateKey.length
      },
      tests: {}
    };

    // Run all tests
    console.log('\n📋 Running diagnostic tests...');
    
    try {
      report.tests.healthCheck = await this.quickHealthCheck();
      report.tests.connection = await this.testConnection();
      report.tests.endpoints = await this.testMultipleEndpoints();
      report.tests.authMethods = await this.testAuthMethods();
    } catch (error) {
      report.tests.error = {
        message: error.message,
        stack: error.stack
      };
    }

    console.log('\n📊 Diagnostic report complete!');
    console.log('Report summary:', {
      healthCheck: report.tests.healthCheck?.success ? '✅' : '❌',
      connection: report.tests.connection?.success ? '✅' : '❌',
      endpointsWorking: report.tests.endpoints?.filter(e => e.success).length || 0,
      authMethods: report.tests.authMethods ? 
        (report.tests.authMethods.jwtAuth?.success ? 'JWT ✅' : 'JWT ❌') : 'Not tested'
    });

    return report;
  }
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.CoinbaseAPITester = CoinbaseAPITester;
}