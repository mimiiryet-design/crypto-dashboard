/**
 * Check API Key Permissions and Scopes
 * Helps identify what permissions your API key has
 */

import { CoinbaseJWTSigner } from './src/utils/CoinbaseJWTSigner.js';
import fs from 'fs';
import path from 'path';

class PermissionChecker {
  constructor() {
    this.apiKeyData = null;
  }

  /**
   * Load API key from file
   */
  loadApiKey(filePath) {
    const fullPath = path.resolve(filePath);
    const content = fs.readFileSync(fullPath, 'utf8');
    this.apiKeyData = JSON.parse(content);
    return this.apiKeyData;
  }

  /**
   * Test different endpoints to determine permissions
   */
  async testEndpoints() {
    const jwt = await CoinbaseJWTSigner.generateJWT(
      this.apiKeyData.id, 
      this.apiKeyData.privateKey
    );

    const endpoints = [
      {
        path: '/api/v3/brokerage/time',
        name: 'Server Time',
        requiresAuth: false,
        description: 'Public endpoint - no permissions needed'
      },
      {
        path: '/api/v3/brokerage/accounts',
        name: 'Accounts',
        requiresAuth: true,
        requiredScopes: ['wallet:accounts:read'],
        description: 'View account balances and details'
      },
      {
        path: '/api/v3/brokerage/orders/historical/batch',
        name: 'Historical Orders',
        requiresAuth: true,
        requiredScopes: ['wallet:trades:read'],
        description: 'View historical orders'
      },
      {
        path: '/api/v3/brokerage/products',
        name: 'Products',
        requiresAuth: false,
        description: 'Public trading pairs - no permissions needed'
      },
      {
        path: '/api/v3/brokerage/portfolios',
        name: 'Portfolios',
        requiresAuth: true,
        requiredScopes: ['wallet:accounts:read'],
        description: 'View portfolio information'
      },
      {
        path: '/api/v3/brokerage/transaction_summary',
        name: 'Transaction Summary',
        requiresAuth: true,
        requiredScopes: ['wallet:trades:read'],
        description: 'View transaction summaries'
      }
    ];

    console.log('🔍 Testing API endpoints to determine permissions...\n');

    const results = [];
    for (const endpoint of endpoints) {
      console.log(`📡 Testing: ${endpoint.name} (${endpoint.path})`);
      console.log(`   Description: ${endpoint.description}`);
      if (endpoint.requiredScopes) {
        console.log(`   Required scopes: ${endpoint.requiredScopes.join(', ')}`);
      }

      try {
        const response = await fetch(`https://api.coinbase.com${endpoint.path}`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${jwt}`,
            'Content-Type': 'application/json'
          }
        });

        const status = response.status;
        const statusText = response.statusText;
        
        let result = {
          endpoint: endpoint.name,
          path: endpoint.path,
          status,
          success: response.ok,
          requiresAuth: endpoint.requiresAuth,
          requiredScopes: endpoint.requiredScopes || []
        };

        if (response.ok) {
          console.log(`   ✅ ${status} ${statusText} - SUCCESS`);
          result.message = 'Access granted';
        } else {
          console.log(`   ❌ ${status} ${statusText} - FAILED`);
          const errorText = await response.text();
          result.message = errorText;
          
          if (status === 401) {
            if (endpoint.requiresAuth) {
              console.log(`   🔐 Missing required scopes: ${endpoint.requiredScopes?.join(', ') || 'unknown'}`);
            } else {
              console.log(`   🚨 Unexpected 401 on public endpoint`);
            }
          }
        }

        results.push(result);
        console.log('');
        
        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        console.log(`   💥 Error: ${error.message}\n`);
        results.push({
          endpoint: endpoint.name,
          path: endpoint.path,
          status: 'ERROR',
          success: false,
          message: error.message,
          requiresAuth: endpoint.requiresAuth,
          requiredScopes: endpoint.requiredScopes || []
        });
      }
    }

    return results;
  }

  /**
   * Analyze results and provide recommendations
   */
  analyzeResults(results) {
    console.log('📊 PERMISSION ANALYSIS');
    console.log('='.repeat(60));

    const publicEndpoints = results.filter(r => !r.requiresAuth);
    const authEndpoints = results.filter(r => r.requiresAuth);
    
    const publicSuccess = publicEndpoints.filter(r => r.success).length;
    const authSuccess = authEndpoints.filter(r => r.success).length;

    console.log(`\n📈 Public Endpoints: ${publicSuccess}/${publicEndpoints.length} working`);
    console.log(`🔐 Authenticated Endpoints: ${authSuccess}/${authEndpoints.length} working`);

    // Determine what scopes are working
    const workingScopes = new Set();
    const missingScopes = new Set();

    authEndpoints.forEach(endpoint => {
      if (endpoint.success) {
        endpoint.requiredScopes.forEach(scope => workingScopes.add(scope));
      } else if (endpoint.status === 401) {
        endpoint.requiredScopes.forEach(scope => missingScopes.add(scope));
      }
    });

    // Remove working scopes from missing scopes
    missingScopes.forEach(scope => {
      if (workingScopes.has(scope)) {
        missingScopes.delete(scope);
      }
    });

    console.log('\n🎯 SCOPE ANALYSIS:');
    if (workingScopes.size > 0) {
      console.log('✅ Working scopes:');
      workingScopes.forEach(scope => console.log(`   - ${scope}`));
    }

    if (missingScopes.size > 0) {
      console.log('❌ Missing/problematic scopes:');
      missingScopes.forEach(scope => console.log(`   - ${scope}`));
    }

    console.log('\n💡 RECOMMENDATIONS:');
    
    if (authSuccess === 0) {
      console.log('🚨 CRITICAL: No authenticated endpoints are working!');
      console.log('   1. Check if your API key is enabled for Advanced Trade API');
      console.log('   2. Verify your API key has not been revoked');
      console.log('   3. Ensure you\'re using the correct API key and private key pair');
      console.log('   4. Check if your Coinbase account has access to Advanced Trade');
    } else if (missingScopes.size > 0) {
      console.log('⚠️  Some permissions are missing:');
      console.log('   1. Go to Coinbase Developer Portal (https://portal.cdp.coinbase.com/)');
      console.log('   2. Find your API key and edit permissions');
      console.log('   3. Enable the following scopes:');
      missingScopes.forEach(scope => console.log(`      - ${scope}`));
      console.log('   4. Save changes and wait a few minutes for propagation');
    } else {
      console.log('✅ All tested permissions are working correctly!');
      console.log('   Your API key appears to be properly configured.');
    }

    // Additional recommendations based on specific failures
    const accountsFailed = results.find(r => r.path.includes('/accounts') && !r.success);
    if (accountsFailed) {
      console.log('\n🏦 ACCOUNTS ACCESS ISSUE:');
      console.log('   The /accounts endpoint is failing, which means:');
      console.log('   - You cannot view account balances');
      console.log('   - Portfolio tracking will not work');
      console.log('   - Trading features may be limited');
      console.log('   ');
      console.log('   To fix this:');
      console.log('   1. Enable "wallet:accounts:read" scope in your API key');
      console.log('   2. If using Coinbase Pro, ensure you have Advanced Trade access');
      console.log('   3. Check if your account is verified and in good standing');
    }

    console.log('\n' + '='.repeat(60));
  }

  /**
   * Run complete permission check
   */
  async runCheck(apiKeyFilePath) {
    try {
      console.log('🔐 Coinbase API Permission Checker\n');
      
      // Load API key
      console.log(`📁 Loading API key from: ${apiKeyFilePath}`);
      this.loadApiKey(apiKeyFilePath);
      console.log(`🔑 API Key ID: ${this.apiKeyData.id}\n`);
      
      // Test endpoints
      const results = await this.testEndpoints();
      
      // Analyze results
      this.analyzeResults(results);
      
    } catch (error) {
      console.error('💥 Permission check failed:', error.message);
    }
  }
}

// Run if called directly
if (process.argv.length > 2) {
  const apiKeyFile = process.argv[2];
  const checker = new PermissionChecker();
  checker.runCheck(apiKeyFile);
} else {
  console.log('Usage: node check-api-permissions.js <path-to-api-key-file>');
  console.log('Example: node check-api-permissions.js "c:\\Users\\fomen\\Downloads\\cdp_api_key.json"');
}

export { PermissionChecker };