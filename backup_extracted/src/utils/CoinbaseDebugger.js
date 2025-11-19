/**
 * Coinbase API Debugger
 * Comprehensive debugging tool for Coinbase Advanced Trade API issues
 */

import { CoinbaseJWTSigner } from './CoinbaseJWTSigner.js';
import { apiConfig } from './ApiConfig.js';

export class CoinbaseDebugger {
  constructor() {
    this.apiKeyName = 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc';
    this.privateKey = `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`;
    
    // Use centralized API configuration
    this.apiConfig = apiConfig;
    this.apiConfig.logEnvironmentInfo();
  }

  /**
   * Test different endpoint variations to identify the correct one
   */
  async testEndpoints() {
    const endpoints = [
      '/api/v3/brokerage/accounts',
      '/api/v3/brokerage/time',
      '/api/v3/brokerage/products',
      '/api/v3/brokerage/portfolios'
    ];

    const results = [];

    for (const endpoint of endpoints) {
      try {
        const fullUrl = this.apiConfig.getCoinbaseAdvancedUrl(endpoint);
        console.log(`Testing: ${fullUrl}`);
        
        const jwt = await CoinbaseJWTSigner.generateJWT(
          this.apiKeyName,
          this.privateKey,
          'GET',
          endpoint
        );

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
          url: fullUrl,
          status: response.status,
          statusText: response.statusText,
          success: response.ok,
          response: responseText.substring(0, 200) + (responseText.length > 200 ? '...' : ''),
          headers: Object.fromEntries(response.headers.entries()),
          environment: this.apiConfig.getEnvironmentInfo()
        });

        if (response.ok) {
          console.log(`✅ SUCCESS: ${fullUrl}`);
        } else {
          console.log(`❌ FAILED: ${fullUrl} - ${response.status}`);
        }

      } catch (error) {
        const fullUrl = this.apiConfig.getCoinbaseAdvancedUrl(endpoint);
        results.push({
          url: fullUrl,
          error: error.message,
          success: false,
          environment: this.apiConfig.getEnvironmentInfo()
        });
        console.log(`💥 ERROR: ${fullUrl} - ${error.message}`);
      }
    }

    return results;
  }

  /**
   * Test JWT generation with different parameters
   */
  async testJWTVariations() {
    const testCases = [
      {
        name: 'Standard accounts endpoint',
        method: 'GET',
        path: '/api/v3/brokerage/accounts'
      },
      {
        name: 'Simple accounts endpoint',
        method: 'GET',
        path: '/accounts'
      },
      {
        name: 'Products endpoint',
        method: 'GET',
        path: '/api/v3/brokerage/products'
      },
      {
        name: 'Time endpoint',
        method: 'GET',
        path: '/api/v3/brokerage/time'
      }
    ];

    const results = [];

    for (const testCase of testCases) {
      try {
        console.log(`Testing JWT for: ${testCase.name}`);
        
        const jwt = await CoinbaseJWTSigner.generateJWT(
          this.apiKeyName,
          this.privateKey,
          testCase.method,
          testCase.path
        );

        // Decode JWT to inspect payload
        const parts = jwt.split('.');
        const header = JSON.parse(atob(parts[0]));
        const payload = JSON.parse(atob(parts[1]));

        results.push({
          testCase: testCase.name,
          jwt: jwt,
          header: header,
          payload: payload,
          success: true
        });

        console.log(`✅ JWT generated for: ${testCase.name}`);
        console.log(`   Header:`, header);
        console.log(`   Payload:`, payload);

      } catch (error) {
        results.push({
          testCase: testCase.name,
          error: error.message,
          success: false
        });
        console.log(`❌ JWT failed for: ${testCase.name} - ${error.message}`);
      }
    }

    return results;
  }

  /**
   * Test the specific failing scenario
   */
  async testSpecificScenario() {
    console.log('🔍 Testing specific failing scenario...');
    const envInfo = this.apiConfig.getEnvironmentInfo();
    console.log('Environment:', envInfo);
    
    try {
      // Test 1: Generate JWT for accounts endpoint
      const endpoint = '/api/v3/brokerage/accounts';
      const jwt = await CoinbaseJWTSigner.generateJWT(
        this.apiKeyName,
        this.privateKey,
        'GET',
        endpoint
      );

      console.log('✅ JWT generated successfully');
      console.log('JWT:', jwt);

      // Test 2: Make the API call using centralized config
      const fullUrl = this.apiConfig.getCoinbaseAdvancedUrl(endpoint);
      console.log('Making request to:', fullUrl);
      
      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json',
          'User-Agent': 'crypto-dashboard/1.0.0'
        }
      });

      console.log('📡 API Response Status:', response.status);
      console.log('📡 API Response Headers:', Object.fromEntries(response.headers.entries()));

      const responseText = await response.text();
      console.log('📡 API Response Body:', responseText);

      if (response.ok) {
        const data = JSON.parse(responseText);
        return {
          success: true,
          status: response.status,
          data: data,
          message: 'API call successful!',
          environment: envInfo,
          url: fullUrl
        };
      } else {
        return {
          success: false,
          status: response.status,
          statusText: response.statusText,
          error: responseText,
          message: `API call failed with ${response.status}`,
          environment: envInfo,
          url: fullUrl
        };
      }

    } catch (error) {
      console.error('💥 Test failed:', error);
      return {
        success: false,
        error: error.message,
        message: 'Test execution failed',
        environment: envInfo,
        troubleshooting: this.getTroubleshootingSteps(error)
      };
    }
  }

  /**
   * Comprehensive debug report
   */
  async generateDebugReport() {
    console.log('🚀 Starting comprehensive Coinbase API debug...');
    
    const report = {
      timestamp: new Date().toISOString(),
      credentials: {
        apiKeyName: this.apiKeyName,
        privateKeyFormat: this.privateKey.includes('BEGIN PRIVATE KEY') ? 'PKCS8' : 'Unknown'
      },
      tests: {}
    };

    // Test 1: JWT variations
    console.log('\n1️⃣ Testing JWT variations...');
    report.tests.jwtVariations = await this.testJWTVariations();

    // Test 2: Endpoint variations
    console.log('\n2️⃣ Testing endpoint variations...');
    report.tests.endpointVariations = await this.testEndpoints();

    // Test 3: Specific scenario
    console.log('\n3️⃣ Testing specific scenario...');
    report.tests.specificScenario = await this.testSpecificScenario();

    console.log('\n📊 Debug report complete!');
    return report;
  }

  /**
   * Quick test for immediate feedback
   */
  async quickTest() {
    console.log('⚡ Running quick Coinbase API test...');
    const envInfo = this.apiConfig.getEnvironmentInfo();
    console.log('Environment:', envInfo);
    
    try {
      const endpoint = '/api/v3/brokerage/accounts';
      const jwt = await CoinbaseJWTSigner.generateJWT(
        this.apiKeyName,
        this.privateKey,
        'GET',
        endpoint
      );

      const fullUrl = this.apiConfig.getCoinbaseAdvancedUrl(endpoint);
      console.log('Testing URL:', fullUrl);

      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json',
          'User-Agent': 'crypto-dashboard/1.0.0'
        }
      });

      const result = {
        status: response.status,
        ok: response.ok,
        statusText: response.statusText,
        environment: envInfo,
        url: fullUrl
      };

      if (response.ok) {
        const data = await response.json();
        result.accounts = data.accounts?.length || 0;
        result.message = '✅ API connection successful!';
        result.data = data;
      } else {
        const errorText = await response.text();
        result.error = errorText;
        result.message = `❌ API connection failed: ${response.status}`;
      }

      return result;
    } catch (error) {
      return {
        success: false,
        error: error.message,
        message: `💥 Test failed: ${error.message}`,
        environment: envInfo,
        troubleshooting: this.getTroubleshootingSteps(error)
      };
    }
  }

  /**
   * Get troubleshooting steps based on error
   */
  getTroubleshootingSteps(error) {
    const steps = [];
    const envInfo = this.apiConfig.getEnvironmentInfo();

    if (error.message.includes('fetch') || error.message.includes('NetworkError')) {
      steps.push('Network connectivity issue detected');
      if (envInfo.isDevelopment) {
        steps.push('1. Make sure you\'re running the development server (npm run dev)');
        steps.push('2. Check that the Vite proxy is configured correctly in vite.config.js');
        steps.push('3. Verify the proxy is forwarding requests to https://api.coinbase.com');
        steps.push(`4. Current proxy endpoint: ${envInfo.coinbaseAdvancedBase}`);
      } else {
        steps.push('1. Check your internet connection');
        steps.push('2. Verify Coinbase API is accessible from your network');
        steps.push('3. Check for any firewall or proxy restrictions');
      }
    }

    if (error.message.includes('JWT') || error.message.includes('jose')) {
      steps.push('JWT generation issue detected');
      steps.push('1. Verify your private key format is correct (PKCS8)');
      steps.push('2. Check that the jose library is installed (npm install jose)');
      steps.push('3. Ensure your API key name matches the Coinbase format');
    }

    if (error.message.includes('401') || error.message.includes('403')) {
      steps.push('Authentication issue detected');
      steps.push('1. Verify your API credentials are correct');
      steps.push('2. Check that your API key has the required permissions');
      steps.push('3. Ensure your Coinbase account is in good standing');
      steps.push('4. Verify the API key is for Advanced Trade (not Pro)');
    }

    if (steps.length === 0) {
      steps.push('General troubleshooting steps:');
      steps.push('1. Check browser console for detailed error messages');
      steps.push('2. Verify all dependencies are installed (npm install)');
      steps.push('3. Try restarting the development server');
      steps.push('4. Check that your API credentials are for the correct Coinbase API');
      steps.push(`5. Environment: ${envInfo.isDevelopment ? 'Development (proxy)' : 'Production (direct)'}`);
    }

    return steps;
  }
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.CoinbaseDebugger = CoinbaseDebugger;
}