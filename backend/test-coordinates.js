/**
 * Test script to verify button coordinates are properly configured
 * Run: node backend/test-coordinates.js
 */

import fs from 'fs';
import path from 'path';

const coordinatesFilePath = path.join(process.cwd(), 'backend', 'config', 'button-coordinates.json');

console.log('🔍 Checking button coordinates configuration...\n');

try {
  if (!fs.existsSync(coordinatesFilePath)) {
    console.error('❌ File not found:', coordinatesFilePath);
    process.exit(1);
  }

  const data = fs.readFileSync(coordinatesFilePath, 'utf8');
  const coords = JSON.parse(data);

  console.log('✅ JSON file is valid and readable\n');

  console.log('📍 BUY/UP Button Coordinates:');
  console.log(`   X: ${coords.buy.x} (should be > 0)`);
  console.log(`   Y: ${coords.buy.y} (should be > 0)`);
  console.log(`   Set: ${coords.buy.set} (should be true)`);
  
  const buyValid = coords.buy.set && coords.buy.x > 0 && coords.buy.y > 0;
  console.log(`   Status: ${buyValid ? '✅ VALID' : '❌ INVALID'}\n`);

  console.log('📍 SELL/DOWN Button Coordinates:');
  console.log(`   X: ${coords.sell.x} (should be > 0)`);
  console.log(`   Y: ${coords.sell.y} (should be > 0)`);
  console.log(`   Set: ${coords.sell.set} (should be true)`);
  
  const sellValid = coords.sell.set && coords.sell.x > 0 && coords.sell.y > 0;
  console.log(`   Status: ${sellValid ? '✅ VALID' : '❌ INVALID'}\n`);

  // Check currency coordinates if they exist
  let currenciesValid = true;
  if (coords.currencies && Object.keys(coords.currencies).length > 0) {
    console.log('🌍 Currency Coordinates:');
    for (const [currency, coordData] of Object.entries(coords.currencies)) {
      const isValid = coordData.set && coordData.x > 0 && coordData.y > 0;
      const status = isValid ? '✅' : '❌';
      console.log(`   ${status} ${currency}: X=${coordData.x}, Y=${coordData.y}, Set=${coordData.set}`);
      if (!isValid) currenciesValid = false;
    }
    console.log();
  } else {
    console.log('ℹ️  No currency coordinates configured (optional)\n');
  }

  if (buyValid && sellValid) {
    console.log('🎉 All coordinates are properly configured!');
    if (coords.currencies && Object.keys(coords.currencies).length > 0) {
      if (currenciesValid) {
        console.log('✅ Currency coordinates are also valid!');
      } else {
        console.log('⚠️  Some currency coordinates are invalid');
      }
    }
    console.log('\n⚠️  IMPORTANT:');
    console.log('   1. Make sure the Puppeteer browser window is MAXIMIZED');
    console.log('   2. IQCent interface must be fully loaded');
    console.log('   3. BUY/SELL buttons must be visible in the Puppeteer browser');
    console.log('   4. Currency buttons must be visible at the top of the interface');
    console.log('   5. If clicks still don\'t work, recalibrate coordinates');
    process.exit(0);
  } else {
    console.log('❌ Coordinates are NOT properly configured');
    console.log('Please configure them using the ButtonCoordinateConfig panel');
    process.exit(1);
  }

} catch (error) {
  console.error('❌ Error reading/parsing coordinates:', error.message);
  process.exit(1);
}