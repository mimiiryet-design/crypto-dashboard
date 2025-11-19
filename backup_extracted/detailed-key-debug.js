/**
 * Detailed Key Debug
 * Analyzes the private key in detail to understand the format issue
 */

import { readFileSync } from 'fs';
import { importPKCS8 } from 'jose';
import { createPrivateKey } from 'crypto';

const detailedDebug = async () => {
  console.log('🔍 Detailed Private Key Debug');
  console.log('='.repeat(40));
  
  try {
    // Load the fixed credentials
    const credentialsPath = 'c:\\Users\\fomen\\Downloads\\cdp_api_key_fixed.json';
    const credentialsData = readFileSync(credentialsPath, 'utf8');
    const credentials = JSON.parse(credentialsData);
    
    const privateKeyPEM = credentials.privateKey;
    
    console.log('Private Key Analysis:');
    console.log('='.repeat(20));
    console.log('Raw key:');
    console.log(privateKeyPEM);
    
    // Try to parse with Node.js crypto module first
    console.log('\n🧪 Testing with Node.js crypto module:');
    try {
      const nodeKey = createPrivateKey(privateKeyPEM);
      console.log('✅ Node.js crypto module can parse the key');
      console.log(`   Key type: ${nodeKey.asymmetricKeyType}`);
      console.log(`   Key size: ${nodeKey.asymmetricKeySize} bytes`);
      console.log(`   Format: ${nodeKey.format}`);
    } catch (nodeError) {
      console.log(`❌ Node.js crypto module failed: ${nodeError.message}`);
    }
    
    // Try different algorithms with jose
    console.log('\n🧪 Testing with jose library:');
    
    const algorithms = ['EdDSA', 'ES256', 'ES384', 'ES512', 'RS256'];
    
    for (const alg of algorithms) {
      try {
        const key = await importPKCS8(privateKeyPEM, alg);
        console.log(`✅ ${alg}: Successfully imported`);
        console.log(`   Key type: ${key.type}`);
        if (key.algorithm) {
          console.log(`   Algorithm: ${JSON.stringify(key.algorithm)}`);
        }
      } catch (error) {
        console.log(`❌ ${alg}: ${error.message}`);
      }
    }
    
    // Try to decode the base64 content manually
    console.log('\n🧪 Manual base64 analysis:');
    const lines = privateKeyPEM.split('\n');
    const keyContent = lines
      .filter(line => !line.includes('-----BEGIN') && !line.includes('-----END') && line.trim())
      .join('');
    
    console.log(`Base64 content: ${keyContent}`);
    console.log(`Base64 length: ${keyContent.length}`);
    
    try {
      const decoded = Buffer.from(keyContent, 'base64');
      console.log(`Decoded length: ${decoded.length} bytes`);
      console.log(`First 16 bytes (hex): ${decoded.subarray(0, 16).toString('hex')}`);
      
      // Check if it looks like a valid PKCS#8 structure
      if (decoded[0] === 0x30) {
        console.log('✅ Starts with SEQUENCE tag (0x30) - looks like valid DER/PKCS#8');
      } else {
        console.log(`❌ Does not start with SEQUENCE tag, starts with: 0x${decoded[0].toString(16)}`);
      }
    } catch (error) {
      console.log(`❌ Base64 decode failed: ${error.message}`);
    }
    
    // Check if the key might need different formatting
    console.log('\n🔧 Trying alternative formats:');
    
    // Try without line breaks
    const singleLineKey = privateKeyPEM.replace(/\n/g, '');
    console.log('Single line format:');
    console.log(singleLineKey);
    
    // Try with different line break patterns
    const reformattedKey = privateKeyPEM
      .replace(/\r\n/g, '\n')  // Normalize line endings
      .replace(/\r/g, '\n');   // Handle old Mac line endings
    
    if (reformattedKey !== privateKeyPEM) {
      console.log('\n🔄 Trying with normalized line endings:');
      try {
        const key = await importPKCS8(reformattedKey, 'EdDSA');
        console.log('✅ EdDSA with normalized line endings: SUCCESS');
      } catch (error) {
        console.log(`❌ EdDSA with normalized line endings: ${error.message}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Debug failed:', error.message);
  }
};

detailedDebug();