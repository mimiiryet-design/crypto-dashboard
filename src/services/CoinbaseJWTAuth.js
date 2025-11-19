/**
 * Coinbase Advanced Trade API JWT Authentication
 * Handles JWT token generation for Coinbase CDP API
 */

import CryptoJS from 'crypto-js';
import { BrowserJWT } from '../utils/browserJWT.js';
import { CoinbaseJWTSigner } from '../utils/CoinbaseJWTSigner.js';

export class CoinbaseJWTAuth {
  constructor() {
    this.tokenCache = new Map();
    this.tokenExpiry = 120; // 2 minutes as per Coinbase requirements
  }

  /**
   * Generate JWT token for Coinbase Advanced Trade API
   */
  async generateJWT(apiKeyName, privateKey, requestMethod, requestPath) {
    try {
      // Create cache key
      const cacheKey = `${apiKeyName}-${requestMethod}-${requestPath}`;
      
      // Check if we have a valid cached token
      const cached = this.tokenCache.get(cacheKey);
      if (cached && cached.expires > Date.now()) {
        return cached.token;
      }

      let token;

      // Try to use proper ES256 JWT signer first
      try {
        token = await CoinbaseJWTSigner.generateJWT(apiKeyName, privateKey, requestMethod, requestPath);
        console.log('JWT generated using proper ES256 signer');
      } catch (es256Error) {
        console.warn('ES256 JWT signer failed, trying jsonwebtoken:', es256Error.message);
        
        // Try to use jsonwebtoken library as fallback
        try {
          const jwtModule = await import('jsonwebtoken');
          const jwt = jwtModule.default || jwtModule;

          // JWT Header
          const header = {
            alg: 'ES256',
            kid: apiKeyName,
            typ: 'JWT'
          };

          // JWT Payload
          const now = Math.floor(Date.now() / 1000);
          const payload = {
            iss: 'cdp',
            nbf: now,
            exp: now + this.tokenExpiry,
            sub: apiKeyName,
            uri: requestMethod + ' ' + requestPath
          };

          // Convert PEM private key to the format needed by jsonwebtoken
          const formattedPrivateKey = this.formatPrivateKey(privateKey);

          // Generate JWT
          token = jwt.sign(payload, formattedPrivateKey, {
            algorithm: 'ES256',
            header: header
          });

          console.log('JWT generated using jsonwebtoken library');
        } catch (jwtError) {
          console.warn('jsonwebtoken failed, using browser fallback:', jwtError.message);
          
          // Fallback to browser-compatible implementation
          token = BrowserJWT.generateJWT(apiKeyName, privateKey, requestMethod, requestPath);
          console.log('JWT generated using browser fallback');
        }
      }

      // Cache the token
      this.tokenCache.set(cacheKey, {
        token,
        expires: Date.now() + (this.tokenExpiry - 10) * 1000 // Expire 10 seconds early for safety
      });

      return token;
    } catch (error) {
      console.error('JWT generation failed:', error);
      throw new Error(`JWT generation failed: ${error.message}`);
    }
  }

  /**
   * Format private key for JWT library
   */
  formatPrivateKey(privateKey) {
    // Ensure the private key has proper formatting
    let formattedKey = privateKey.trim();
    
    // Add newlines if they're missing (sometimes they get stripped)
    if (!formattedKey.includes('\n')) {
      formattedKey = formattedKey
        .replace('-----BEGIN EC PRIVATE KEY-----', '-----BEGIN EC PRIVATE KEY-----\n')
        .replace('-----END EC PRIVATE KEY-----', '\n-----END EC PRIVATE KEY-----');
      
      // Add newlines every 64 characters in the key content
      const lines = formattedKey.split('\n');
      if (lines.length === 3) { // Header, content, footer
        const content = lines[1];
        const wrappedContent = content.match(/.{1,64}/g)?.join('\n') || content;
        formattedKey = `${lines[0]}\n${wrappedContent}\n${lines[2]}`;
      }
    }

    return formattedKey;
  }

  /**
   * Alternative JWT generation using crypto-js (fallback method)
   */
  generateJWTWithCryptoJS(apiKeyName, privateKey, requestMethod, requestPath) {
    try {
      // Create cache key
      const cacheKey = `${apiKeyName}-${requestMethod}-${requestPath}-cryptojs`;
      
      // Check if we have a valid cached token
      const cached = this.tokenCache.get(cacheKey);
      if (cached && cached.expires > Date.now()) {
        return cached.token;
      }

      // JWT Header
      const header = {
        alg: 'ES256',
        kid: apiKeyName,
        typ: 'JWT'
      };

      // JWT Payload
      const now = Math.floor(Date.now() / 1000);
      const payload = {
        iss: 'cdp',
        nbf: now,
        exp: now + this.tokenExpiry,
        sub: apiKeyName,
        uri: requestMethod + ' ' + requestPath
      };

      // Encode header and payload
      const encodedHeader = this.base64UrlEncode(JSON.stringify(header));
      const encodedPayload = this.base64UrlEncode(JSON.stringify(payload));
      const signingInput = `${encodedHeader}.${encodedPayload}`;

      // For now, we'll use a simplified approach
      // In a production environment, you'd need proper ES256 signing
      const signature = CryptoJS.HmacSHA256(signingInput, privateKey);
      const encodedSignature = this.base64UrlEncode(CryptoJS.enc.Base64.stringify(signature));

      const token = `${signingInput}.${encodedSignature}`;

      // Cache the token
      this.tokenCache.set(cacheKey, {
        token,
        expires: Date.now() + (this.tokenExpiry - 10) * 1000
      });

      return token;
    } catch (error) {
      console.error('CryptoJS JWT generation failed:', error);
      throw new Error(`CryptoJS JWT generation failed: ${error.message}`);
    }
  }

  /**
   * Base64 URL encode
   */
  base64UrlEncode(str) {
    return btoa(str)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  /**
   * Clear token cache
   */
  clearCache() {
    this.tokenCache.clear();
  }

  /**
   * Test JWT generation with both methods
   */
  async testJWTGeneration(apiKeyName, privateKey) {
    const testMethod = 'GET';
    const testPath = '/api/v3/brokerage/accounts';
    
    const results = {
      jsonwebtoken: null,
      browserJWT: null,
      errors: []
    };

    // Test with main generateJWT method (tries jsonwebtoken first, then fallback)
    try {
      results.jsonwebtoken = await this.generateJWT(apiKeyName, privateKey, testMethod, testPath);
    } catch (error) {
      results.errors.push(`generateJWT: ${error.message}`);
    }

    // Test with browser JWT fallback directly
    try {
      results.browserJWT = BrowserJWT.generateJWT(apiKeyName, privateKey, testMethod, testPath);
    } catch (error) {
      results.errors.push(`browserJWT: ${error.message}`);
    }

    return results;
  }
}

// Export singleton instance
export const coinbaseJWTAuth = new CoinbaseJWTAuth();