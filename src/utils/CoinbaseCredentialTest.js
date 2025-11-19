/**
 * Coinbase Credential Test Utility
 * Simple test to verify API credentials are working with proper JWT authentication
 */

import { CoinbaseJWTSigner } from './CoinbaseJWTSigner.js';
import { apiConfig } from './ApiConfig.js';

export class CoinbaseCredentialTest {
  constructor() {
    // Use centralized API configuration
    this.apiConfig = apiConfig;
  }

  /**
   * Test credentials with proper JWT authentication
   */
  async testCredentials(apiKeyName, privateKey) {
    console.log('Testing Coinbase Advanced Trade API credentials...');
    
    try {
      const result = await this.testWithJWT(apiKeyName, privateKey);
      return result;
    } catch (error) {
      return {
        success: false,
        error: error.message,
        details: 'JWT authentication failed'
      };
    }
  }

  /**
   * Test with JWT authentication (proper method for Advanced Trade)
   */
  async testWithJWT(apiKeyName, privateKey) {
    try {
      const method = 'GET';
      const requestPath = '/accounts';

      console.log('Generating JWT token...');
      
      // Use the proper JWT signer
      const jwt = await CoinbaseJWTSigner.generateJWT(
        apiKeyName, 
        privateKey, 
        method, 
        `/api/v3/brokerage${requestPath}`
      );

      console.log('JWT generated successfully, making API call...');

      const headers = {
        'Authorization': `Bearer ${jwt}`,
        'Content-Type': 'application/json'
      };

      // Use centralized API configuration
      const endpoint = this.apiConfig.getCoinbaseAdvancedUrl(`/api/v3/brokerage${requestPath}`);

      try {
        console.log(`Making request to: ${endpoint}`);
          
        const response = await fetch(endpoint, {
          method: method,
          headers: headers
        });

        const responseText = await response.text();
        console.log(`Response status: ${response.status}`);
        console.log(`Response: ${responseText.substring(0, 200)}...`);

        if (response.ok) {
          const data = JSON.parse(responseText);
          return {
            success: true,
            method: 'jwt_auth',
            endpoint: endpoint,
            accounts: data.accounts?.length || 0,
            data: data
          };
        } else {
          return {
            success: false,
            method: 'jwt_auth',
            endpoint: endpoint,
            status: response.status,
            error: responseText
          };
        }
      } catch (fetchError) {
        return {
          success: false,
          method: 'jwt_auth',
          endpoint: endpoint,
          error: fetchError.message
        };
      }

    } catch (error) {
      console.error('JWT test failed:', error);
      return {
        success: false,
        method: 'jwt_auth',
        error: error.message,
        stack: error.stack
      };
    }
  }
}