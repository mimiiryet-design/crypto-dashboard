/**
 * Debug Private Key Format
 * Analyzes the private key to identify formatting issues
 */

import { readFileSync } from 'fs';

const debugPrivateKey = () => {
  console.log('🔍 Debugging Private Key Format');
  console.log('='.repeat(40));
  
  try {
    // Load the credentials
    const credentialsPath = 'c:\\Users\\fomen\\Downloads\\cdp_api_key.json';
    const credentialsData = readFileSync(credentialsPath, 'utf8');
    const credentials = JSON.parse(credentialsData);
    
    console.log(`API Key ID: ${credentials.id}`);
    console.log('\nPrivate Key Analysis:');
    console.log('='.repeat(20));
    
    const privateKey = credentials.privateKey;
    console.log('Raw private key from JSON:');
    console.log(privateKey);
    
    console.log('\nPrivate key with escaped characters visible:');
    console.log(JSON.stringify(privateKey));
    
    // Parse the key content
    const lines = privateKey.split('\n');
    console.log(`\nNumber of lines: ${lines.length}`);
    
    lines.forEach((line, index) => {
      console.log(`Line ${index + 1}: "${line}" (${line.length} chars)`);
    });
    
    // Extract just the key content (without headers)
    const keyContent = lines
      .filter(line => !line.includes('-----BEGIN') && !line.includes('-----END'))
      .join('');
    
    console.log(`\nKey content (base64): "${keyContent}"`);
    console.log(`Key content length: ${keyContent.length} characters`);
    
    // Check if it's valid base64
    const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
    const isValidBase64 = base64Regex.test(keyContent);
    console.log(`Is valid base64: ${isValidBase64}`);
    
    // Try to decode base64 to see the actual key size
    if (isValidBase64) {
      try {
        const decoded = Buffer.from(keyContent, 'base64');
        console.log(`Decoded key size: ${decoded.length} bytes`);
        
        // A typical ECDSA P-256 private key should be around 121 bytes in DER format
        if (decoded.length < 100) {
          console.log('⚠️  WARNING: Key seems too short for a valid ECDSA private key');
          console.log('   Expected: ~121 bytes for ECDSA P-256');
          console.log('   This might be a truncated or invalid key');
        } else {
          console.log('✅ Key size looks reasonable');
        }
      } catch (error) {
        console.log(`❌ Failed to decode base64: ${error.message}`);
      }
    }
    
    console.log('\n🔍 Diagnostic Summary:');
    console.log('='.repeat(20));
    
    if (keyContent.length < 100) {
      console.log('❌ ISSUE: Private key appears to be too short');
      console.log('   This is likely the cause of the "header too long" error');
      console.log('   The key content should be much longer for a valid ECDSA key');
      console.log('\n📋 Possible Solutions:');
      console.log('   1. Check if the key was truncated when copying');
      console.log('   2. Re-download the CDP API key from Coinbase Developer Portal');
      console.log('   3. Verify you copied the complete private key');
      console.log('   4. Make sure no characters were lost during copy/paste');
    } else {
      console.log('✅ Key length appears reasonable');
    }
    
    console.log('\n📞 Next Steps:');
    console.log('1. Go to https://portal.cdp.coinbase.com/');
    console.log('2. Navigate to your API key');
    console.log('3. Re-download or copy the complete private key');
    console.log('4. Ensure the entire key is copied without truncation');
    
  } catch (error) {
    console.error('❌ Failed to debug private key:', error.message);
  }
};

debugPrivateKey();