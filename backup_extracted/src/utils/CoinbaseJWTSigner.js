/**
 * Proper Coinbase Advanced Trade API JWT Signer
 * Uses jose library for proper ES256 and EdDSA signing
 * Supports both ECDSA (ES256) and Ed25519 (EdDSA) keys
 */

import { SignJWT, importPKCS8 } from 'jose';

export class CoinbaseJWTSigner {
  /**
   * Generate proper JWT token for Coinbase Advanced Trade API
   * Automatically detects key type (ECDSA or Ed25519) and uses appropriate algorithm
   */
  static async generateJWT(apiKeyName, privateKeyPEM, requestMethod = 'GET', requestPath = '/api/v3/brokerage/accounts') {
    try {
      // Clean and format the private key
      const cleanPrivateKey = this.formatPrivateKey(privateKeyPEM);
      
      // Detect key type and determine algorithm
      const keyInfo = await this.detectKeyType(cleanPrivateKey);
      console.log(`Generating JWT with ${keyInfo.algorithm} signing...`);
      
      // Import the private key with the correct algorithm
      const privateKey = await importPKCS8(cleanPrivateKey, keyInfo.algorithm);
      
      // Create JWT payload
      const now = Math.floor(Date.now() / 1000);
      const payload = {
        iss: 'cdp',
        nbf: now,
        exp: now + 120, // 2 minutes expiry
        sub: apiKeyName,
        uri: `${requestMethod} ${requestPath}`
      };

      // Create and sign JWT
      const jwt = await new SignJWT(payload)
        .setProtectedHeader({ 
          alg: keyInfo.algorithm, 
          kid: apiKeyName,
          typ: 'JWT'
        })
        .sign(privateKey);

      console.log(`JWT generated successfully with ${keyInfo.algorithm}`);
      return jwt;
    } catch (error) {
      console.error('JWT generation failed:', error);
      throw new Error(`JWT generation failed: ${error.message}`);
    }
  }

  /**
   * Detect the key type and return appropriate algorithm
   */
  static async detectKeyType(privateKeyPEM) {
    try {
      // Try Ed25519 first (EdDSA)
      try {
        await importPKCS8(privateKeyPEM, 'EdDSA');
        return { algorithm: 'EdDSA', keyType: 'Ed25519' };
      } catch (ed25519Error) {
        // If Ed25519 fails, try ECDSA
        try {
          await importPKCS8(privateKeyPEM, 'ES256');
          return { algorithm: 'ES256', keyType: 'ECDSA P-256' };
        } catch (ecdsaError) {
          throw new Error(`Key type detection failed. Ed25519 error: ${ed25519Error.message}, ECDSA error: ${ecdsaError.message}`);
        }
      }
    } catch (error) {
      throw new Error(`Failed to detect key type: ${error.message}`);
    }
  }

  /**
   * Format private key for proper parsing
   */
  static formatPrivateKey(privateKeyPEM) {
    let formattedKey = privateKeyPEM.trim();
    
    // Convert EC private key to PKCS8 format if needed
    if (formattedKey.includes('-----BEGIN EC PRIVATE KEY-----')) {
      // For now, assume it's already in the correct format
      // In production, you might need to convert EC to PKCS8
      console.warn('EC Private Key detected. Coinbase may require PKCS8 format.');
    }
    
    // Ensure proper line breaks
    if (!formattedKey.includes('\n')) {
      formattedKey = formattedKey
        .replace('-----BEGIN PRIVATE KEY-----', '-----BEGIN PRIVATE KEY-----\n')
        .replace('-----BEGIN EC PRIVATE KEY-----', '-----BEGIN EC PRIVATE KEY-----\n')
        .replace('-----END PRIVATE KEY-----', '\n-----END PRIVATE KEY-----')
        .replace('-----END EC PRIVATE KEY-----', '\n-----END EC PRIVATE KEY-----');
      
      // Add line breaks every 64 characters in the key content
      const lines = formattedKey.split('\n');
      if (lines.length >= 3) {
        const header = lines[0];
        const footer = lines[lines.length - 1];
        const content = lines.slice(1, -1).join('');
        const wrappedContent = content.match(/.{1,64}/g)?.join('\n') || content;
        formattedKey = `${header}\n${wrappedContent}\n${footer}`;
      }
    }

    return formattedKey;
  }

  /**
   * Test JWT generation and API call
   */
  static async testCredentials(apiKeyName, privateKeyPEM) {
    try {
      console.log('Testing Coinbase credentials...');
      
      // Generate JWT
      const jwt = await this.generateJWT(apiKeyName, privateKeyPEM);
      
      // Test API call using proper endpoint
      const { apiConfig } = await import('./ApiConfig.js');
      const fullUrl = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');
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
          method: 'ES256_JWT',
          accounts: data.accounts?.length || 0,
          data: data,
          message: 'Authentication successful!'
        };
      } else {
        return {
          success: false,
          method: 'ES256_JWT',
          status: response.status,
          error: responseText,
          message: `Authentication failed: ${response.status} ${response.statusText}`
        };
      }
    } catch (error) {
      return {
        success: false,
        method: 'ES256_JWT',
        error: error.message,
        message: `JWT generation or API call failed: ${error.message}`
      };
    }
  }

  /**
   * Validate private key format
   */
  static validatePrivateKey(privateKeyPEM) {
    const issues = [];
    
    if (!privateKeyPEM || !privateKeyPEM.trim()) {
      issues.push('Private key is empty');
      return { valid: false, issues };
    }

    const key = privateKeyPEM.trim();
    
    // Check for proper headers
    if (!key.includes('-----BEGIN') || !key.includes('-----END')) {
      issues.push('Private key is missing BEGIN/END headers');
    }
    
    // Check for supported formats
    const hasECHeader = key.includes('-----BEGIN EC PRIVATE KEY-----');
    const hasPKCS8Header = key.includes('-----BEGIN PRIVATE KEY-----');
    
    if (!hasECHeader && !hasPKCS8Header) {
      issues.push('Private key format not recognized. Expected EC PRIVATE KEY or PRIVATE KEY format');
    }
    
    // Check for proper structure
    if (hasECHeader && !key.includes('-----END EC PRIVATE KEY-----')) {
      issues.push('EC Private key is missing END header');
    }
    
    if (hasPKCS8Header && !key.includes('-----END PRIVATE KEY-----')) {
      issues.push('PKCS8 Private key is missing END header');
    }
    
    // Check for content
    const lines = key.split('\n').filter(line => 
      !line.includes('-----BEGIN') && 
      !line.includes('-----END') && 
      line.trim().length > 0
    );
    
    if (lines.length === 0) {
      issues.push('Private key has no content between headers');
    }
    
    return {
      valid: issues.length === 0,
      issues,
      format: hasECHeader ? 'EC' : hasPKCS8Header ? 'PKCS8' : 'Unknown'
    };
  }
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.CoinbaseJWTSigner = CoinbaseJWTSigner;
}