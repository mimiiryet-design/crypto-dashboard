/**
 * Specific Credential Test for Your Coinbase Advanced Trade API
 * Tests your exact credentials with multiple authentication methods
 */

import { CoinbaseJWTSigner } from './CoinbaseJWTSigner.js';
import { CoinbaseCredentialTest } from './CoinbaseCredentialTest.js';
import { apiConfig } from './ApiConfig.js';

export class YourCredentialTest {
  constructor() {
    // Your exact credentials from the JSON file
    this.apiKeyName = 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc';
    this.privateKeyRaw = '-----BEGIN PRIVATE KEY-----\nMIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS\nmsMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp\noE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga\n-----END PRIVATE KEY-----\n';
    this.apiConfig = apiConfig;
  }

  /**
   * Run comprehensive test of your credentials
   */
  async runTest() {
    console.log('🔍 Testing Your Coinbase Advanced Trade API Credentials');
    console.log('=====================================================');
    console.log('API Key Name:', this.apiKeyName);
    console.log('Private Key Format: PKCS8');
    console.log('');

    const results = {
      timestamp: new Date().toISOString(),
      apiKeyName: this.apiKeyName,
      tests: []
    };

    // Test 1: Key Format Validation
    console.log('📋 Test 1: Private Key Format Validation');
    const keyTest = this.validateKeyFormat();
    results.tests.push({ name: 'Key Format', ...keyTest });
    this.logResult(keyTest);

    // Test 2: JWT Generation with jose library
    console.log('\n🔐 Test 2: JWT Generation (jose library)');
    const jwtTest = await this.testJWTGeneration();
    results.tests.push({ name: 'JWT Generation', ...jwtTest });
    this.logResult(jwtTest);

    // Test 3: Direct API Call
    console.log('\n🌐 Test 3: Direct API Call');
    const apiTest = await this.testDirectAPICall();
    results.tests.push({ name: 'Direct API Call', ...apiTest });
    this.logResult(apiTest);

    // Test 4: Using Existing Test Utility
    console.log('\n🔧 Test 4: Using Existing Test Utility');
    const utilityTest = await this.testWithUtility();
    results.tests.push({ name: 'Utility Test', ...utilityTest });
    this.logResult(utilityTest);

    // Test 5: Different Key Formats
    console.log('\n🔄 Test 5: Different Key Formats');
    const formatTest = await this.testDifferentFormats();
    results.tests.push({ name: 'Format Test', ...formatTest });
    this.logResult(formatTest);

    // Summary
    console.log('\n📊 Test Summary');
    console.log('===============');
    const successCount = results.tests.filter(t => t.success).length;
    console.log(`✅ Passed: ${successCount}/${results.tests.length} tests`);

    if (successCount > 0) {
      console.log('🎉 At least one method worked! Check the successful tests above.');
    } else {
      console.log('❌ All tests failed. See troubleshooting recommendations below.');
      this.provideTroubleshootingTips();
    }

    return results;
  }

  /**
   * Validate private key format
   */
  validateKeyFormat() {
    try {
      const key = this.privateKeyRaw.trim();
      const issues = [];

      // Check for PKCS8 format
      if (!key.includes('-----BEGIN PRIVATE KEY-----')) {
        issues.push('Missing PKCS8 PRIVATE KEY header');
      }
      if (!key.includes('-----END PRIVATE KEY-----')) {
        issues.push('Missing PKCS8 PRIVATE KEY footer');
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
          format: 'PKCS8 PRIVATE KEY',
          contentLines: lines.length,
          contentLength: content.length,
          issues: issues,
          keyPreview: key.substring(0, 50) + '...'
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
   * Test JWT generation using the jose library
   */
  async testJWTGeneration() {
    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(
        this.apiKeyName,
        this.privateKeyRaw,
        'GET',
        '/api/v3/brokerage/accounts'
      );

      // Validate JWT structure
      const parts = jwt.split('.');
      if (parts.length !== 3) {
        throw new Error('Invalid JWT structure - should have 3 parts');
      }

      // Decode header and payload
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
          uri: payload.uri,
          expiresIn: payload.exp - payload.nbf,
          jwtLength: jwt.length,
          jwtPreview: jwt.substring(0, 50) + '...'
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
            'Key might need different formatting',
            'Missing jose library or crypto support'
          ]
        }
      };
    }
  }

  /**
   * Test direct API call with JWT
   */
  async testDirectAPICall() {
    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(
        this.apiKeyName,
        this.privateKeyRaw,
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

      const responseText = await response.text();
      
      if (response.ok) {
        const data = JSON.parse(responseText);
        return {
          success: true,
          message: 'API call successful!',
          details: {
            status: response.status,
            accountsFound: data.accounts?.length || 0,
            hasAccounts: !!data.accounts,
            responseSize: responseText.length,
            sampleAccount: data.accounts?.[0] ? {
              currency: data.accounts[0].currency,
              type: data.accounts[0].type,
              hasBalance: !!data.accounts[0].available_balance
            } : null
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
            'CORS policy blocking request',
            'Browser security restrictions'
          ]
        }
      };
    }
  }

  /**
   * Test using the existing credential test utility
   */
  async testWithUtility() {
    try {
      const result = await CoinbaseCredentialTest.quickTest(this.apiKeyName, this.privateKeyRaw);
      return {
        success: result.success,
        message: result.success ? 'Utility test passed' : 'Utility test failed',
        details: {
          method: result.method,
          accounts: result.accounts,
          error: result.error,
          status: result.status
        }
      };
    } catch (error) {
      return {
        success: false,
        message: 'Utility test failed with exception',
        error: error.message
      };
    }
  }

  /**
   * Test different key formats
   */
  async testDifferentFormats() {
    const formats = [
      {
        name: 'Original PKCS8',
        key: this.privateKeyRaw
      },
      {
        name: 'Single Line PKCS8',
        key: this.privateKeyRaw.replace(/\n/g, '')
      },
      {
        name: 'Properly Formatted PKCS8',
        key: this.formatKeyProperly(this.privateKeyRaw)
      }
    ];

    const results = [];
    let successCount = 0;

    for (const format of formats) {
      try {
        const jwt = await CoinbaseJWTSigner.generateJWT(
          this.apiKeyName,
          format.key,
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

        const success = response.ok;
        if (success) successCount++;

        results.push({
          format: format.name,
          success: success,
          status: response.status,
          statusText: response.statusText,
          keyLength: format.key.length
        });
      } catch (error) {
        results.push({
          format: format.name,
          success: false,
          error: error.message,
          keyLength: format.key.length
        });
      }
    }

    return {
      success: successCount > 0,
      message: `${successCount}/${formats.length} key formats worked`,
      details: {
        results: results,
        successfulFormats: results.filter(r => r.success).map(r => r.format)
      }
    };
  }

  /**
   * Format key properly with correct line breaks
   */
  formatKeyProperly(key) {
    const cleanKey = key.replace(/\n/g, '').trim();
    const header = '-----BEGIN PRIVATE KEY-----';
    const footer = '-----END PRIVATE KEY-----';
    
    // Extract content between headers
    const content = cleanKey
      .replace(header, '')
      .replace(footer, '')
      .trim();
    
    // Add line breaks every 64 characters
    const lines = [];
    for (let i = 0; i < content.length; i += 64) {
      lines.push(content.substr(i, 64));
    }
    
    return `${header}\n${lines.join('\n')}\n${footer}`;
  }

  /**
   * Analyze Coinbase API error responses
   */
  analyzeCoinbaseError(status, responseText) {
    const causes = [];

    switch (status) {
      case 401:
        causes.push('Invalid API credentials or JWT signature');
        causes.push('API key might be disabled or expired');
        causes.push('Private key format might be incorrect');
        break;
      case 403:
        causes.push('API key lacks required permissions');
        causes.push('Account might not have Advanced Trade enabled');
        causes.push('Check your Coinbase account settings');
        break;
      case 404:
        causes.push('Endpoint not found - check API version');
        break;
      case 429:
        causes.push('Rate limit exceeded - wait and try again');
        break;
      case 500:
        causes.push('Coinbase server error - try again later');
        break;
      default:
        causes.push(`HTTP ${status} error`);
    }

    // Check response content for specific error messages
    if (responseText.includes('invalid_signature')) {
      causes.push('JWT signature is invalid - private key issue');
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
   * Provide troubleshooting tips
   */
  provideTroubleshootingTips() {
    console.log('\n🔧 Troubleshooting Tips:');
    console.log('========================');
    console.log('1. Check API Key Permissions:');
    console.log('   - Log into Coinbase Developer Platform');
    console.log('   - Verify your API key has "view" permissions');
    console.log('   - Ensure Advanced Trade is enabled on your account');
    console.log('');
    console.log('2. Private Key Format:');
    console.log('   - Your key is in PKCS8 format (correct for Advanced Trade)');
    console.log('   - Make sure all line breaks are preserved');
    console.log('   - Try regenerating the API key if issues persist');
    console.log('');
    console.log('3. Network Issues:');
    console.log('   - Check if you can access api.coinbase.com in browser');
    console.log('   - Try running the test from a different network');
    console.log('   - CORS might be blocking requests in development');
    console.log('');
    console.log('4. Account Status:');
    console.log('   - Verify your Coinbase account is in good standing');
    console.log('   - Check if Advanced Trade is available in your region');
    console.log('   - Ensure you have completed all required verifications');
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
    const tester = new YourCredentialTest();
    return await tester.runTest();
  }
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.YourCredentialTest = YourCredentialTest;
}