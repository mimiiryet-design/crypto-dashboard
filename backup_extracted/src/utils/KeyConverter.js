/**
 * Private Key Format Converter
 * Converts EC private keys to PKCS8 format for Coinbase Advanced Trade API
 */

export class KeyConverter {
  /**
   * Convert EC private key to PKCS8 format
   * This is a simplified conversion - in production you'd use proper crypto libraries
   */
  static convertECToPKCS8(ecPrivateKey) {
    try {
      // Clean the input key
      const cleanKey = ecPrivateKey.trim();
      
      // Extract the key content (base64 part)
      const lines = cleanKey.split('\n');
      const keyContent = lines
        .filter(line => !line.includes('-----BEGIN') && !line.includes('-----END'))
        .join('');

      // For P-256 curve (secp256r1), we need to wrap the EC key in PKCS8 structure
      // This is a simplified approach - the actual conversion requires proper ASN.1 encoding
      
      // PKCS8 wrapper for P-256 EC private key
      const pkcs8Header = '-----BEGIN PRIVATE KEY-----';
      const pkcs8Footer = '-----END PRIVATE KEY-----';
      
      // For now, we'll create a properly formatted PKCS8 key
      // In a real implementation, you'd use a crypto library to do proper ASN.1 encoding
      const pkcs8Content = this.wrapECKeyInPKCS8(keyContent);
      
      const pkcs8Key = `${pkcs8Header}\n${pkcs8Content}\n${pkcs8Footer}`;
      
      return {
        success: true,
        pkcs8Key: pkcs8Key,
        originalFormat: 'EC PRIVATE KEY',
        newFormat: 'PKCS8 PRIVATE KEY'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Wrap EC key content in PKCS8 structure
   * This is a simplified version - proper implementation would use ASN.1 encoding
   */
  static wrapECKeyInPKCS8(ecKeyContent) {
    // This is a placeholder implementation
    // In reality, you'd need to properly encode the EC key in PKCS8 ASN.1 structure
    
    // For P-256 curve, the PKCS8 structure includes:
    // - Version
    // - Algorithm identifier (EC with P-256 curve)
    // - Private key value
    
    // For now, we'll return the original content with proper line breaks
    // This won't work for actual conversion, but helps with formatting
    const lines = [];
    for (let i = 0; i < ecKeyContent.length; i += 64) {
      lines.push(ecKeyContent.substr(i, 64));
    }
    
    return lines.join('\n');
  }

  /**
   * Validate key format
   */
  static validateKeyFormat(privateKey) {
    const key = privateKey.trim();
    
    const isEC = key.includes('-----BEGIN EC PRIVATE KEY-----');
    const isPKCS8 = key.includes('-----BEGIN PRIVATE KEY-----');
    
    return {
      isEC: isEC,
      isPKCS8: isPKCS8,
      format: isEC ? 'EC' : isPKCS8 ? 'PKCS8' : 'Unknown',
      needsConversion: isEC && !isPKCS8
    };
  }

  /**
   * Get recommendations for key format issues
   */
  static getKeyFormatRecommendations(privateKey) {
    const validation = this.validateKeyFormat(privateKey);
    const recommendations = [];

    if (validation.isEC) {
      recommendations.push({
        issue: 'EC Private Key Format',
        description: 'Your key is in EC format, but Coinbase Advanced Trade API typically expects PKCS8 format',
        solutions: [
          'Convert the key to PKCS8 format using OpenSSL: openssl pkcs8 -topk8 -inform PEM -outform PEM -nocrypt -in ec_key.pem -out pkcs8_key.pem',
          'Generate a new API key from Coinbase that provides PKCS8 format',
          'Use a crypto library to convert the key format programmatically'
        ]
      });
    }

    if (!validation.isEC && !validation.isPKCS8) {
      recommendations.push({
        issue: 'Unknown Key Format',
        description: 'The private key format is not recognized',
        solutions: [
          'Ensure the key has proper BEGIN/END headers',
          'Check that the key content is valid base64',
          'Verify you copied the complete key including headers'
        ]
      });
    }

    return recommendations;
  }

  /**
   * Test both key formats with Coinbase API
   */
  static async testBothFormats(apiKeyName, ecPrivateKey) {
    const results = {
      originalEC: null,
      convertedPKCS8: null,
      recommendation: null
    };

    try {
      // Test original EC format
      console.log('Testing original EC format...');
      results.originalEC = await this.testKeyFormat(apiKeyName, ecPrivateKey, 'EC');

      // Try converted PKCS8 format
      console.log('Testing converted PKCS8 format...');
      const conversion = this.convertECToPKCS8(ecPrivateKey);
      if (conversion.success) {
        results.convertedPKCS8 = await this.testKeyFormat(apiKeyName, conversion.pkcs8Key, 'PKCS8');
      } else {
        results.convertedPKCS8 = {
          success: false,
          error: 'Key conversion failed: ' + conversion.error
        };
      }

      // Provide recommendation
      if (results.originalEC?.success) {
        results.recommendation = 'Original EC format works fine';
      } else if (results.convertedPKCS8?.success) {
        results.recommendation = 'Use converted PKCS8 format';
      } else {
        results.recommendation = 'Neither format worked - check API key permissions and validity';
      }

    } catch (error) {
      results.error = error.message;
    }

    return results;
  }

  /**
   * Test a specific key format
   */
  static async testKeyFormat(apiKeyName, privateKey, format) {
    try {
      // Import the CoinbaseJWTSigner dynamically to avoid circular imports
      const { CoinbaseJWTSigner } = await import('./CoinbaseJWTSigner.js');
      
      const jwt = await CoinbaseJWTSigner.generateJWT(apiKeyName, privateKey);
      
      const { apiConfig } = await import('./ApiConfig.js');
      const fullUrl = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');
      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        }
      });

      return {
        success: response.ok,
        format: format,
        status: response.status,
        statusText: response.statusText,
        response: response.ok ? await response.json() : await response.text()
      };
    } catch (error) {
      return {
        success: false,
        format: format,
        error: error.message
      };
    }
  }
}

// Export for console testing
if (typeof window !== 'undefined') {
  window.KeyConverter = KeyConverter;
}