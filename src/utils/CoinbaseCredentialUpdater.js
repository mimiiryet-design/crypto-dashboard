/**
 * Coinbase Credential Updater
 * Helper to update and test new API credentials
 */

import { CoinbaseJWTSigner } from './CoinbaseJWTSigner.js';
import { apiConfig } from './ApiConfig.js';

export class CoinbaseCredentialUpdater {
  /**
   * Test new credentials before updating
   */
  static async testCredentials(apiKeyName, privateKey) {
    console.log('🔍 Testing new Coinbase credentials...');
    
    const results = {
      apiKeyName,
      privateKeyFormat: privateKey.includes('BEGIN PRIVATE KEY') ? 'PKCS8' : 'Unknown',
      tests: {}
    };
    
    // Test 1: JWT Generation
    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(apiKeyName, privateKey, 'GET', '/api/v3/brokerage/time');
      results.tests.jwtGeneration = {
        success: true,
        message: 'JWT generation successful'
      };
    } catch (error) {
      results.tests.jwtGeneration = {
        success: false,
        error: error.message
      };
      return results; // Stop if JWT generation fails
    }
    
    // Test 2: Public Endpoint (Time)
    try {
      const timeResult = await this.testEndpoint(apiKeyName, privateKey, '/api/v3/brokerage/time', 'Server Time');
      results.tests.publicEndpoint = timeResult;
    } catch (error) {
      results.tests.publicEndpoint = {
        success: false,
        error: error.message
      };
    }
    
    // Test 3: Private Endpoint (Accounts)
    try {
      const accountsResult = await this.testEndpoint(apiKeyName, privateKey, '/api/v3/brokerage/accounts', 'Accounts');
      results.tests.privateEndpoint = accountsResult;
    } catch (error) {
      results.tests.privateEndpoint = {
        success: false,
        error: error.message
      };
    }
    
    // Test 4: Products Endpoint
    try {
      const productsResult = await this.testEndpoint(apiKeyName, privateKey, '/api/v3/brokerage/products', 'Products');
      results.tests.productsEndpoint = productsResult;
    } catch (error) {
      results.tests.productsEndpoint = {
        success: false,
        error: error.message
      };
    }
    
    // Overall assessment
    const successfulTests = Object.values(results.tests).filter(test => test.success).length;
    const totalTests = Object.keys(results.tests).length;
    
    results.summary = {
      successfulTests,
      totalTests,
      overallSuccess: successfulTests >= 3, // JWT + Time + at least one private endpoint
      recommendation: this.getRecommendation(results.tests)
    };
    
    return results;
  }
  
  /**
   * Test a specific endpoint
   */
  static async testEndpoint(apiKeyName, privateKey, endpoint, description) {
    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(apiKeyName, privateKey, 'GET', endpoint);
      
      const fullUrl = `https://api.coinbase.com${endpoint}`;
      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json',
          'User-Agent': 'crypto-dashboard/1.0.0'
        }
      });
      
      const responseText = await response.text();
      
      if (response.ok) {
        let data;
        try {
          data = JSON.parse(responseText);
        } catch (e) {
          data = responseText;
        }
        
        return {
          success: true,
          status: response.status,
          endpoint,
          description,
          dataReceived: true,
          accountCount: data.accounts?.length || null,
          productCount: data.products?.length || null
        };
      } else {
        return {
          success: false,
          status: response.status,
          endpoint,
          description,
          error: responseText,
          authIssue: response.status === 401 || response.status === 403
        };
      }
    } catch (error) {
      return {
        success: false,
        endpoint,
        description,
        error: error.message,
        networkIssue: error.message.includes('fetch') || error.message.includes('network')
      };
    }
  }
  
  /**
   * Get recommendation based on test results
   */
  static getRecommendation(tests) {
    if (!tests.jwtGeneration?.success) {
      return 'JWT generation failed. Check private key format and API key name.';
    }
    
    if (!tests.publicEndpoint?.success) {
      return 'Public endpoint failed. Check network connectivity and API key format.';
    }
    
    if (!tests.privateEndpoint?.success && tests.privateEndpoint?.authIssue) {
      return 'Private endpoints failing with auth errors. API key needs additional permissions.';
    }
    
    if (tests.privateEndpoint?.success && tests.productsEndpoint?.success) {
      return 'All tests passed! Credentials are working correctly.';
    }
    
    if (tests.privateEndpoint?.success) {
      return 'Basic functionality working. Some endpoints may need additional permissions.';
    }
    
    return 'Mixed results. Check individual test details for specific issues.';
  }
  
  /**
   * Generate credential update code
   */
  static generateUpdateCode(apiKeyName, privateKey) {
    return `
// Update CoinbaseDebugger.js with new credentials:

constructor() {
  this.apiKeyName = '${apiKeyName}';
  this.privateKey = \`${privateKey}\`;
  
  // Use centralized API configuration
  this.apiConfig = apiConfig;
  this.apiConfig.logEnvironmentInfo();
}
`;
  }
  
  /**
   * Quick validation of credential format
   */
  static validateCredentialFormat(apiKeyName, privateKey) {
    const issues = [];
    
    // Validate API key name
    if (!apiKeyName || !apiKeyName.includes('organizations/')) {
      issues.push('API key name should start with "organizations/"');
    }
    
    if (!apiKeyName.includes('apiKeys/')) {
      issues.push('API key name should contain "apiKeys/"');
    }
    
    // Validate private key
    if (!privateKey || !privateKey.includes('-----BEGIN')) {
      issues.push('Private key should start with "-----BEGIN"');
    }
    
    if (!privateKey.includes('-----END')) {
      issues.push('Private key should end with "-----END"');
    }
    
    if (!privateKey.includes('PRIVATE KEY')) {
      issues.push('Private key should contain "PRIVATE KEY"');
    }
    
    return {
      valid: issues.length === 0,
      issues
    };
  }
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.CoinbaseCredentialUpdater = CoinbaseCredentialUpdater;
}