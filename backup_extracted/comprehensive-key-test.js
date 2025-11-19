/**
 * Comprehensive CDP API Key Test
 * Tests multiple possible formats and provides detailed guidance
 */

import { readFileSync } from 'fs';
import { importPKCS8, importJWK } from 'jose';
import { createPrivateKey } from 'crypto';

const comprehensiveTest = async () => {
  console.log('🔍 Comprehensive CDP API Key Analysis');
  console.log('='.repeat(50));
  
  try {
    // Load the credentials
    const credentialsPath = 'c:\\Users\\fomen\\Downloads\\cdp_api_key_fixed.json';
    const credentialsData = readFileSync(credentialsPath, 'utf8');
    const credentials = JSON.parse(credentialsData);
    
    console.log(`API Key ID: ${credentials.id}`);
    console.log(`Private Key Length: ${credentials.privateKey.length} characters`);
    
    // Extract base64 content
    const lines = credentials.privateKey.split('\n');
    const keyContent = lines
      .filter(line => !line.includes('-----BEGIN') && !line.includes('-----END') && line.trim())
      .join('');
    
    console.log(`Base64 Content Length: ${keyContent.length} characters`);
    console.log(`Decoded Size: ${Buffer.from(keyContent, 'base64').length} bytes`);
    
    // Analysis of the key structure
    console.log('\n📊 Key Structure Analysis:');
    console.log('='.repeat(25));
    
    const decoded = Buffer.from(keyContent, 'base64');
    console.log(`First 8 bytes (hex): ${decoded.subarray(0, 8).toString('hex')}`);
    console.log(`Last 8 bytes (hex): ${decoded.subarray(-8).toString('hex')}`);
    
    // Check if this might be a raw Ed25519 key (32 bytes) or seed
    if (decoded.length === 32) {
      console.log('🔍 This appears to be a 32-byte raw Ed25519 private key or seed');
      console.log('   This format is not directly compatible with PKCS#8');
    } else if (decoded.length === 64) {
      console.log('🔍 This appears to be a 64-byte key (possibly raw key + public key)');
      console.log('   This might be a raw Ed25519 keypair format');
    } else {
      console.log(`🔍 Unusual key size: ${decoded.length} bytes`);
    }
    
    // Try to create a proper PKCS#8 Ed25519 key from raw material
    console.log('\n🔧 Attempting Raw Key Conversion:');
    console.log('='.repeat(30));
    
    if (decoded.length >= 32) {
      try {
        // Try to extract the first 32 bytes as the private key
        const rawPrivateKey = decoded.subarray(0, 32);
        console.log(`Raw private key (32 bytes): ${rawPrivateKey.toString('hex')}`);
        
        // Create PKCS#8 wrapper for Ed25519
        // This is the ASN.1 structure for Ed25519 private key in PKCS#8 format
        const ed25519OID = Buffer.from([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20]);
        const pkcs8Key = Buffer.concat([ed25519OID, rawPrivateKey]);
        
        const pkcs8Base64 = pkcs8Key.toString('base64');
        const pkcs8PEM = `-----BEGIN PRIVATE KEY-----\n${pkcs8Base64.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----`;
        
        console.log('\n🔄 Generated PKCS#8 Ed25519 key:');
        console.log(pkcs8PEM);
        
        // Test the generated key
        try {
          const testKey = await importPKCS8(pkcs8PEM, 'EdDSA');
          console.log('✅ Generated PKCS#8 key is valid for EdDSA!');
          
          // Save the corrected key
          const correctedCredentials = {
            ...credentials,
            privateKey: pkcs8PEM
          };
          
          const correctedPath = 'c:\\Users\\fomen\\Downloads\\cdp_api_key_corrected.json';
          writeFileSync(correctedPath, JSON.stringify(correctedCredentials, null, 2));
          console.log(`✅ Corrected key saved to: ${correctedPath}`);
          
          // Test JWT generation with corrected key
          console.log('\n🧪 Testing JWT Generation with Corrected Key:');
          const { CoinbaseJWTSigner } = await import('./src/utils/CoinbaseJWTSigner.js');
          
          try {
            const jwt = await CoinbaseJWTSigner.generateJWT(
              credentials.id,
              pkcs8PEM,
              'GET',
              '/api/v3/brokerage/accounts'
            );
            console.log('✅ JWT generation successful with corrected key!');
            
            // Test API call
            console.log('\n🌐 Testing API Call:');
            const response = await fetch('https://api.coinbase.com/api/v3/brokerage/accounts', {
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${jwt}`,
                'Content-Type': 'application/json',
                'User-Agent': 'crypto-dashboard/1.0.0'
              }
            });
            
            console.log(`Response Status: ${response.status} ${response.statusText}`);
            
            if (response.ok) {
              const data = await response.json();
              console.log('🎉 API authentication successful!');
              console.log(`Found ${data.accounts?.length || 0} accounts`);
              return { success: true, correctedPath };
            } else {
              const errorText = await response.text();
              console.log('❌ API call failed:');
              console.log(errorText);
              return { success: false, error: errorText };
            }
            
          } catch (jwtError) {
            console.log(`❌ JWT generation failed: ${jwtError.message}`);
          }
          
        } catch (keyError) {
          console.log(`❌ Generated PKCS#8 key is invalid: ${keyError.message}`);
        }
        
      } catch (conversionError) {
        console.log(`❌ Raw key conversion failed: ${conversionError.message}`);
      }
    }
    
    // Provide guidance
    console.log('\n📋 Troubleshooting Guide:');
    console.log('='.repeat(25));
    console.log('1. The private key from Coinbase appears to be in raw format');
    console.log('2. CDP API keys should be in PKCS#8 PEM format');
    console.log('3. Try the following steps:');
    console.log('   a. Log into https://portal.cdp.coinbase.com/');
    console.log('   b. Go to your API key settings');
    console.log('   c. Re-download the API key file');
    console.log('   d. Ensure you select "PKCS#8" format if given the option');
    console.log('   e. Make sure the entire private key is copied');
    
    console.log('\n🔧 Alternative Solutions:');
    console.log('1. Create a new API key with PKCS#8 format');
    console.log('2. Use the Coinbase CLI to generate proper keys');
    console.log('3. Contact Coinbase Developer Support if issues persist');
    
  } catch (error) {
    console.error('❌ Comprehensive test failed:', error.message);
  }
};

// Add writeFileSync import
import { writeFileSync } from 'fs';

comprehensiveTest();