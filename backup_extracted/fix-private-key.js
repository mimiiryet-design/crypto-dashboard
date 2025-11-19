/**
 * Fix Private Key Format
 * Properly formats the private key with correct line breaks
 */

import { readFileSync, writeFileSync } from 'fs';

const fixPrivateKey = () => {
  console.log('🔧 Fixing Private Key Format');
  console.log('='.repeat(30));
  
  try {
    // Load the credentials
    const credentialsPath = 'c:\\Users\\fomen\\Downloads\\cdp_api_key.json';
    const credentialsData = readFileSync(credentialsPath, 'utf8');
    const credentials = JSON.parse(credentialsData);
    
    console.log('Original private key:');
    console.log(credentials.privateKey);
    console.log('\nOriginal key (escaped):');
    console.log(JSON.stringify(credentials.privateKey));
    
    // The key should have actual line breaks, not \\n escape sequences
    // Let's convert the \\n to actual line breaks
    let fixedKey = credentials.privateKey;
    
    // If the key has \\n escape sequences, convert them to actual line breaks
    if (fixedKey.includes('\\n')) {
      fixedKey = fixedKey.replace(/\\n/g, '\n');
      console.log('\n✅ Converted \\\\n escape sequences to actual line breaks');
    }
    
    console.log('\nFixed private key:');
    console.log(fixedKey);
    
    // Update the credentials
    const updatedCredentials = {
      ...credentials,
      privateKey: fixedKey
    };
    
    // Save the fixed version
    const fixedPath = 'c:\\Users\\fomen\\Downloads\\cdp_api_key_fixed.json';
    writeFileSync(fixedPath, JSON.stringify(updatedCredentials, null, 2));
    
    console.log(`\n✅ Fixed credentials saved to: ${fixedPath}`);
    
    // Also test the key format
    console.log('\n🧪 Testing fixed key format:');
    const lines = fixedKey.split('\n');
    console.log(`Number of lines: ${lines.length}`);
    
    lines.forEach((line, index) => {
      if (line.trim()) {
        console.log(`Line ${index + 1}: "${line}" (${line.length} chars)`);
      }
    });
    
    // Extract key content
    const keyContent = lines
      .filter(line => !line.includes('-----BEGIN') && !line.includes('-----END') && line.trim())
      .join('');
    
    console.log(`\nKey content length: ${keyContent.length} characters`);
    
    if (keyContent.length > 0) {
      try {
        const decoded = Buffer.from(keyContent, 'base64');
        console.log(`Decoded key size: ${decoded.length} bytes`);
        
        // Ed25519 private keys are typically 32 bytes, but in PKCS#8 format they're longer
        if (decoded.length >= 32) {
          console.log('✅ Key size looks reasonable for Ed25519');
        } else {
          console.log('⚠️  Key might still be too short');
        }
      } catch (error) {
        console.log(`❌ Failed to decode base64: ${error.message}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Failed to fix private key:', error.message);
  }
};

fixPrivateKey();