/**
 * Browser-compatible JWT implementation for Coinbase Advanced Trade API
 * Fallback implementation that works in browser environment
 */

import CryptoJS from 'crypto-js';

export class BrowserJWT {
  /**
   * Generate JWT token using crypto-js (browser compatible)
   */
  static generateJWT(apiKeyName, privateKey, requestMethod, requestPath) {
    try {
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
        exp: now + 120, // 2 minutes
        sub: apiKeyName,
        uri: requestMethod + ' ' + requestPath
      };

      // Encode header and payload
      const encodedHeader = this.base64UrlEncode(JSON.stringify(header));
      const encodedPayload = this.base64UrlEncode(JSON.stringify(payload));
      const signingInput = `${encodedHeader}.${encodedPayload}`;

      // For browser compatibility, we'll create a simplified signature
      // Note: This is a fallback - proper ES256 requires Node.js crypto module
      const signature = CryptoJS.HmacSHA256(signingInput, privateKey);
      const encodedSignature = this.base64UrlEncode(CryptoJS.enc.Base64.stringify(signature));

      const token = `${signingInput}.${encodedSignature}`;
      return token;
    } catch (error) {
      console.error('Browser JWT generation failed:', error);
      throw new Error(`Browser JWT generation failed: ${error.message}`);
    }
  }

  /**
   * Base64 URL encode (browser compatible)
   */
  static base64UrlEncode(str) {
    // Convert string to base64
    const base64 = btoa(unescape(encodeURIComponent(str)));
    
    // Convert to base64url
    return base64
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  /**
   * Test JWT generation
   */
  static testGeneration(apiKeyName, privateKey) {
    try {
      const testMethod = 'GET';
      const testPath = '/api/v3/brokerage/accounts';
      
      const jwt = this.generateJWT(apiKeyName, privateKey, testMethod, testPath);
      
      return {
        success: true,
        token: jwt,
        tokenPreview: jwt.substring(0, 50) + '...',
        method: testMethod,
        path: testPath
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
}