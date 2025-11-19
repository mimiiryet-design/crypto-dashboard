/**
 * Coinbase Advanced Trade API Diagnostic Tool
 * Tests various authentication methods to identify the issue
 */

import { CoinbaseJWTSigner } from './CoinbaseJWTSigner.js';

export class CoinbaseDiagnostic {
  constructor() {
    // Use proxy in development, direct URL in production
    this.baseUrl = import.meta.env.DEV 
      ? '/api/coinbase-advanced/api/v3/brokerage'
      : 'https://api.coinbase.com/api/v3/brokerage';
    this.testCredentials = {
      apiKeyName: 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc',
      privateKey: `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`
    };
  }

  /**
   * Run comprehensive diagnostic
   */
  async runDiagnostic() {
    console.log('🔍 Starting Coinbase Advanced Trade API Diagnostic...');
    console.log('================================================');
    
    const results = {
      timestamp: new Date().toISOString(),
      tests: []
    };

    // Test 1: Validate private key format
    console.log('\n📋 Test 1: Private Key Format Validation');
    const keyValidation = this.validatePrivateKeyFormat();
    results.tests.push({
      name: 'Private Key Format',
      ...keyValidation
    });
    this.logResult(keyValidation);

    // Test 2: Test JWT generation with jose library
    console.log('\n🔐 Test 2: JWT Generation with jose library');
    const jwtTest = await this.testJWTGeneration();
    results.tests.push({
      name: 'JWT Generation',
      ...jwtTest
    });
    this.logResult(jwtTest);

    // Test 3: Test API call with proper JWT
    console.log('\n🌐 Test 3: API Call with JWT Authentication');
    const apiTest = await this.testAPICall();
    results.tests.push({
      name: 'API Authentication',
      ...apiTest
    });
    this.logResult(apiTest);

    // Test 4: Test different endpoints
    console.log('\n📊 Test 4: Test Different Endpoints');
    const endpointTests = await this.testDifferentEndpoints();
    results.tests.push({
      name: 'Endpoint Tests',
      ...endpointTests
    });
    this.logResult(endpointTests);

    console.log('\n📈 Diagnostic Summary');
    console.log('====================');
    const successCount = results.tests.filter(t => t.success).length;
    console.log(`✅ Passed: ${successCount}/${results.tests.length} tests`);
    
    if (successCount === results.tests.length) {
      console.log('🎉 All tests passed! Your credentials should be working.');
    } else {
      console.log('❌ Some tests failed. Check the details above for troubleshooting.');
    }

    return results;
  }

  /**
   * Validate private key format
   */
  validatePrivateKeyFormat() {
    try {
      const key = this.testCredentials.privateKey.trim();
      const issues = [];

      // Check basic structure
      if (!key.includes('-----BEGIN PRIVATE KEY-----')) {
        issues.push('Missing PRIVATE KEY header');
      }
      if (!key.includes('-----END PRIVATE KEY-----')) {
        issues.push('Missing PRIVATE KEY footer');
      }

      // Check content
      const lines = key.split('\n').filter(line => 
        !line.includes('-----BEGIN') && 
        !line.includes('-----END') && 
        line.trim().length > 0
      );

      if (lines.length === 0) {
        issues.push('No key content found');
      }

      // Check if it's base64
      const content = lines.join('');
      const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
      if (!base64Regex.test(content)) {
        issues.push('Key content is not valid base64');
      }

      return {
        success: issues.length === 0,
        message: issues.length === 0 ? 'Private key format is valid' : 'Private key format issues found',
        details: {
          format: 'PKCS#8 PRIVATE KEY',
          contentLines: lines.length,
          contentLength: content.length,
          issues: issues
        }
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to validate private key format',
        error: error.message
      };
    }
  }

  /**
   * Test JWT generation
   */
  async testJWTGeneration() {
    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(
        this.testCredentials.apiKeyName,
        this.testCredentials.privateKey
      );

      // Decode JWT to check structure
      const parts = jwt.split('.');
      if (parts.length !== 3) {
        throw new Error('Invalid JWT structure');
      }

      const header = JSON.parse(atob(parts[0].replace(/-/g, '+').replace(/_/g, '/')));
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));

      return {
        success: true,
        message: 'JWT generated successfully',
        details: {
          algorithm: header.alg,
          keyId: header.kid,
          issuer: payload.iss,
          subject: payload.sub,
          expiresIn: payload.exp - payload.nbf,
          jwtLength: jwt.length
        }
      };
    } catch (error) {
      return {
        success: false,
        message: 'JWT generation failed',
        error: error.message,
        details: {
          possibleCauses: [
            'Private key format incompatible with jose library',
            'Key might need to be converted to PKCS8 format',
            'Missing or incorrect key headers'
          ]
        }
      };
    }
  }

  /**
   * Test API call with JWT
   */
  async testAPICall() {
    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(
        this.testCredentials.apiKeyName,
        this.testCredentials.privateKey,
        'GET',
        '/api/v3/brokerage/accounts'
      );

      const response = await fetch(`${this.baseUrl}/accounts`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        }
      });

      const responseText = await response.text();
      
      if (response.ok) {
        const data = JSON.parse(responseText);
        return {
          success: true,
          message: 'API call successful',
          details: {
            status: response.status,
            accountsFound: data.accounts?.length || 0,
            hasAccounts: !!data.accounts,
            responseSize: responseText.length
          }
        };
      } else {
        return {
          success: false,
          message: `API call failed with status ${response.status}`,
          details: {
            status: response.status,
            statusText: response.statusText,
            response: responseText,
            possibleCauses: this.analyzeCoinbaseError(response.status, responseText)
          }
        };
      }
    } catch (error) {
      return {
        success: false,
        message: 'API call failed with exception',
        error: error.message,
        details: {
          possibleCauses: [
            'Network connectivity issue',
            'JWT generation failed',
            'CORS policy blocking request'
          ]
        }
      };
    }
  }

  /**
   * Test different endpoints to see which ones work
   */
  async testDifferentEndpoints() {
    const endpoints = [
      { path: '/accounts', name: 'Accounts' },
      { path: '/products', name: 'Products' },
      { path: '/time', name: 'Server Time' }
    ];

    const results = [];
    let successCount = 0;

    for (const endpoint of endpoints) {
      try {
        const jwt = await CoinbaseJWTSigner.generateJWT(
          this.testCredentials.apiKeyName,
          this.testCredentials.privateKey,
          'GET',
          `/api/v3/brokerage${endpoint.path}`
        );

        const response = await fetch(`${this.baseUrl}${endpoint.path}`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${jwt}`,
            'Content-Type': 'application/json'
          }
        });

        const success = response.ok;
        if (success) successCount++;

        results.push({
          endpoint: endpoint.name,
          path: endpoint.path,
          success: success,
          status: response.status,
          statusText: response.statusText
        });
      } catch (error) {
        results.push({
          endpoint: endpoint.name,
          path: endpoint.path,
          success: false,
          error: error.message
        });
      }
    }

    return {
      success: successCount > 0,
      message: `${successCount}/${endpoints.length} endpoints accessible`,
      details: {
        results: results,
        successfulEndpoints: results.filter(r => r.success).map(r => r.endpoint)
      }
    };
  }

  /**
   * Analyze Coinbase API error responses
   */
  analyzeCoinbaseError(status, responseText) {
    const causes = [];

    switch (status) {
      case 401:
        causes.push('Invalid API credentials');
        causes.push('JWT signature verification failed');
        causes.push('API key might be disabled or expired');
        break;
      case 403:
        causes.push('API key lacks required permissions');
        causes.push('Account might not have Advanced Trade enabled');
        break;
      case 404:
        causes.push('Endpoint not found - check API version');
        break;
      case 429:
        causes.push('Rate limit exceeded');
        break;
      case 500:
        causes.push('Coinbase server error');
        break;
      default:
        causes.push(`HTTP ${status} error`);
    }

    // Check response content for specific error messages
    if (responseText.includes('invalid_signature')) {
      causes.push('JWT signature is invalid - check private key format');
    }
    if (responseText.includes('invalid_token')) {
      causes.push('JWT token format is invalid');
    }
    if (responseText.includes('expired')) {
      causes.push('JWT token has expired');
    }

    return causes;
  }

  /**
   * Log test result
   */
  logResult(result) {
    if (result.success) {
      console.log(`✅ ${result.message}`);
    } else {
      console.log(`❌ ${result.message}`);
      if (result.error) {
        console.log(`   Error: ${result.error}`);
      }
    }
    
    if (result.details) {
      console.log('   Details:', result.details);
    }
  }

  /**
   * Quick test function for console use
   */
  static async quickTest() {
    const diagnostic = new CoinbaseDiagnostic();
    return await diagnostic.runDiagnostic();
  }
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.CoinbaseDiagnostic = CoinbaseDiagnostic;
}