/**
 * Comprehensive API Key Diagnostic Tool
 * Diagnoses 401 errors and API key configuration issues
 */

import { CoinbaseJWTSigner } from './src/utils/CoinbaseJWTSigner.js';
import { apiConfig } from './src/utils/ApiConfig.js';
import fs from 'fs';
import path from 'path';

class ApiDiagnostic {
  constructor() {
    this.results = {
      environment: {},
      keyValidation: {},
      jwtGeneration: {},
      apiTest: {},
      recommendations: []
    };
  }

  /**
   * Load API key from the provided file
   */
  loadApiKey(filePath) {
    try {
      const fullPath = path.resolve(filePath);
      console.log(`📁 Loading API key from: ${fullPath}`);
      
      if (!fs.existsSync(fullPath)) {
        throw new Error(`File not found: ${fullPath}`);
      }

      const content = fs.readFileSync(fullPath, 'utf8');
      const keyData = JSON.parse(content);
      
      console.log('✅ API key file loaded successfully');
      console.log(`🔑 Key ID: ${keyData.id}`);
      console.log(`🔐 Private key length: ${keyData.privateKey?.length || 0} characters`);
      
      return keyData;
    } catch (error) {
      console.error('❌ Failed to load API key:', error.message);
      throw error;
    }
  }

  /**
   * Validate the private key format
   */
  validatePrivateKey(privateKey) {
    console.log('\n🔍 Validating private key format...');
    
    const validation = CoinbaseJWTSigner.validatePrivateKey(privateKey);
    
    if (validation.valid) {
      console.log('✅ Private key format is valid');
      console.log(`📋 Format: ${validation.format}`);
    } else {
      console.log('❌ Private key format issues:');
      validation.issues.forEach(issue => console.log(`   - ${issue}`));
    }
    
    this.results.keyValidation = validation;
    return validation.valid;
  }

  /**
   * Test JWT generation
   */
  async testJWTGeneration(apiKeyName, privateKey) {
    console.log('\n🔐 Testing JWT generation...');
    
    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(apiKeyName, privateKey);
      console.log('✅ JWT generated successfully');
      console.log(`📝 JWT length: ${jwt.length} characters`);
      console.log(`🎫 JWT preview: ${jwt.substring(0, 50)}...`);
      
      // Decode JWT header to verify algorithm
      const [header] = jwt.split('.');
      const decodedHeader = JSON.parse(Buffer.from(header, 'base64url').toString());
      console.log(`🔧 Algorithm: ${decodedHeader.alg}`);
      console.log(`🆔 Key ID: ${decodedHeader.kid}`);
      
      this.results.jwtGeneration = {
        success: true,
        algorithm: decodedHeader.alg,
        keyId: decodedHeader.kid,
        jwtLength: jwt.length
      };
      
      return jwt;
    } catch (error) {
      console.error('❌ JWT generation failed:', error.message);
      this.results.jwtGeneration = {
        success: false,
        error: error.message
      };
      throw error;
    }
  }

  /**
   * Test API call with generated JWT
   */
  async testApiCall(jwt) {
    console.log('\n🌐 Testing API call...');
    
    try {
      // Test different endpoints
      const endpoints = [
        '/api/v3/brokerage/accounts',
        '/api/v3/brokerage/time',
        '/api/v3/brokerage/products'
      ];
      
      for (const endpoint of endpoints) {
        console.log(`\n📡 Testing endpoint: ${endpoint}`);
        
        const url = apiConfig.getCoinbaseAdvancedUrl(endpoint);
        console.log(`🔗 Full URL: ${url}`);
        
        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${jwt}`,
            'Content-Type': 'application/json',
            'User-Agent': 'crypto-dashboard/1.0.0'
          }
        });
        
        const responseText = await response.text();
        
        console.log(`📊 Status: ${response.status} ${response.statusText}`);
        console.log(`📏 Response length: ${responseText.length} characters`);
        
        if (response.ok) {
          console.log('✅ API call successful!');
          try {
            const data = JSON.parse(responseText);
            if (endpoint.includes('accounts') && data.accounts) {
              console.log(`💰 Found ${data.accounts.length} accounts`);
            }
            if (endpoint.includes('products') && data.products) {
              console.log(`📈 Found ${data.products.length} products`);
            }
          } catch (parseError) {
            console.log('📄 Response (text):', responseText.substring(0, 200));
          }
          
          this.results.apiTest[endpoint] = {
            success: true,
            status: response.status,
            responseLength: responseText.length
          };
          
          return { success: true, endpoint, status: response.status };
        } else {
          console.log(`❌ API call failed: ${response.status}`);
          console.log('📄 Error response:', responseText.substring(0, 500));
          
          this.results.apiTest[endpoint] = {
            success: false,
            status: response.status,
            error: responseText
          };
          
          // Analyze the error
          this.analyzeApiError(response.status, responseText);
        }
      }
      
      return { success: false, message: 'All endpoints failed' };
    } catch (error) {
      console.error('❌ API call failed:', error.message);
      this.results.apiTest.error = error.message;
      throw error;
    }
  }

  /**
   * Analyze API error and provide recommendations
   */
  analyzeApiError(status, responseText) {
    console.log('\n🔍 Analyzing error...');
    
    switch (status) {
      case 401:
        console.log('🚨 401 Unauthorized - Authentication failed');
        this.results.recommendations.push('Check API key permissions in Coinbase Developer Portal');
        this.results.recommendations.push('Verify API key is enabled for Advanced Trade API');
        this.results.recommendations.push('Ensure private key matches the API key');
        this.results.recommendations.push('Check if API key has required scopes: wallet:accounts:read, wallet:trades:read');
        break;
      case 403:
        console.log('🚨 403 Forbidden - Access denied');
        this.results.recommendations.push('API key may not have required permissions');
        this.results.recommendations.push('Check if your account has access to Advanced Trade API');
        break;
      case 429:
        console.log('🚨 429 Rate Limited');
        this.results.recommendations.push('Wait before making more requests');
        this.results.recommendations.push('Implement rate limiting in your application');
        break;
      case 500:
        console.log('🚨 500 Server Error - Coinbase API issue');
        this.results.recommendations.push('This is a Coinbase server issue, try again later');
        break;
      default:
        console.log(`🚨 ${status} - Unexpected error`);
    }
    
    // Check for specific error messages
    if (responseText.includes('invalid_signature')) {
      this.results.recommendations.push('JWT signature is invalid - check private key format');
    }
    if (responseText.includes('expired')) {
      this.results.recommendations.push('JWT token has expired - check system clock');
    }
    if (responseText.includes('invalid_key')) {
      this.results.recommendations.push('API key is invalid or not found');
    }
  }

  /**
   * Check environment and configuration
   */
  checkEnvironment() {
    console.log('\n🌍 Checking environment...');
    
    const envInfo = apiConfig.getEnvironmentInfo();
    console.log('📊 Environment info:', envInfo);
    
    this.results.environment = envInfo;
    
    // Check if we're in development mode
    if (envInfo.isDevelopment) {
      console.log('🔧 Development mode detected - using proxy');
      this.results.recommendations.push('Make sure Vite dev server is running for proxy to work');
    } else {
      console.log('🚀 Production mode - making direct API calls');
      this.results.recommendations.push('Ensure CORS is handled properly in production');
    }
  }

  /**
   * Generate final report
   */
  generateReport() {
    console.log('\n📋 DIAGNOSTIC REPORT');
    console.log('='.repeat(50));
    
    console.log('\n🌍 Environment:');
    console.log(`   Development: ${this.results.environment.isDevelopment}`);
    console.log(`   Using Proxy: ${this.results.environment.usingProxy}`);
    console.log(`   Coinbase Base: ${this.results.environment.coinbaseAdvancedBase}`);
    
    console.log('\n🔐 Key Validation:');
    console.log(`   Valid: ${this.results.keyValidation.valid}`);
    if (!this.results.keyValidation.valid) {
      this.results.keyValidation.issues?.forEach(issue => 
        console.log(`   ❌ ${issue}`)
      );
    }
    
    console.log('\n🎫 JWT Generation:');
    console.log(`   Success: ${this.results.jwtGeneration.success}`);
    if (this.results.jwtGeneration.success) {
      console.log(`   Algorithm: ${this.results.jwtGeneration.algorithm}`);
    } else {
      console.log(`   Error: ${this.results.jwtGeneration.error}`);
    }
    
    console.log('\n🌐 API Tests:');
    Object.entries(this.results.apiTest).forEach(([endpoint, result]) => {
      if (endpoint !== 'error') {
        console.log(`   ${endpoint}: ${result.success ? '✅' : '❌'} (${result.status})`);
      }
    });
    
    if (this.results.recommendations.length > 0) {
      console.log('\n💡 RECOMMENDATIONS:');
      this.results.recommendations.forEach((rec, index) => 
        console.log(`   ${index + 1}. ${rec}`)
      );
    }
    
    console.log('\n' + '='.repeat(50));
  }

  /**
   * Run complete diagnostic
   */
  async runDiagnostic(apiKeyFilePath) {
    try {
      console.log('🚀 Starting API Key Diagnostic...\n');
      
      // Check environment
      this.checkEnvironment();
      
      // Load API key
      const keyData = this.loadApiKey(apiKeyFilePath);
      
      // Validate private key
      const isValidKey = this.validatePrivateKey(keyData.privateKey);
      if (!isValidKey) {
        console.log('\n❌ Cannot proceed with invalid private key');
        this.generateReport();
        return;
      }
      
      // Test JWT generation
      const jwt = await this.testJWTGeneration(keyData.id, keyData.privateKey);
      
      // Test API calls
      await this.testApiCall(jwt);
      
      // Generate final report
      this.generateReport();
      
    } catch (error) {
      console.error('\n💥 Diagnostic failed:', error.message);
      this.generateReport();
    }
  }
}

// Run diagnostic if called directly
if (process.argv.length > 2) {
  const apiKeyFile = process.argv[2];
  const diagnostic = new ApiDiagnostic();
  diagnostic.runDiagnostic(apiKeyFile);
} else {
  console.log('Usage: node diagnose-api-issue.js <path-to-api-key-file>');
  console.log('Example: node diagnose-api-issue.js "c:\\Users\\fomen\\Downloads\\cdp_api_key.json"');
}

export { ApiDiagnostic };