/**
 * DIAGNOSE SIGNAL ISSUE
 * Comprehensive diagnostic to identify why signals aren't being processed
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║                      SIGNAL FLOW DIAGNOSIS                                  ║
║                                                                              ║
║  This diagnostic checks:                                                     ║
║  1. Configuration file exists and is valid                                   ║
║  2. Currency coordinates are properly configured                             ║
║  3. Symbol mapping is correct                                                ║
║  4. All dependencies are available                                           ║
╚══════════════════════════════════════════════════════════════════════════════╝
`);

console.log('\n📋 Step 1: Checking configuration file...\n');
const coordinatesPath = path.join(__dirname, 'config', 'button-coordinates.json');
console.log(`   Path: ${coordinatesPath}`);

if (fs.existsSync(coordinatesPath)) {
  console.log('   ✅ File EXISTS');
  try {
    const data = fs.readFileSync(coordinatesPath, 'utf8');
    const coords = JSON.parse(data);
    console.log('\n   ✅ Valid JSON');
    console.log('\n   📍 BUY Button: ', coords.buy);
    console.log('   📍 SELL Button:', coords.sell);
    console.log('\n   🔤 Configured Currencies:');
    Object.entries(coords.currencies || {}).forEach(([symbol, data]) => {
      const status = (data.set && data.x > 0 && data.y > 0) ? '✅' : '❌';
      console.log(`      ${status} ${symbol}: (${data.x}, ${data.y})`);
    });
  } catch (error) {
    console.error('   ❌ Invalid JSON:', error.message);
  }
} else {
  console.error('   ❌ File NOT FOUND');
}

console.log('\n\n📋 Step 2: Checking symbol mapping...\n');
const testSymbols = [
  'EUR/CAD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'NZD/USD',  // Forex
  'BTCUSDT', 'ETHUSDT', 'SOLUSDT'                          // Crypto
];

// Simulate the symbol map
const symbolMap = {
  'BTCUSDT': 'EUR/USD',
  'ETHUSDT': 'GBP/USD',
  'BNBUSDT': 'USD/JPY',
  'SOLUSDT': 'AUD/USD',
  'XRPUSDT': 'NZD/USD',
  'ADAUSDT': 'USD/CAD',
  'DOTUSDT': 'EUR/GBP',
  'LINKUSDT': 'GBP/JPY'
};

console.log('   Test symbol mapping:');
testSymbols.forEach(symbol => {
  const mapped = symbolMap[symbol] || symbol;
  const isForex = mapped.includes('/');
  const icon = isForex ? '✅' : '⚠️ ';
  console.log(`      ${icon} "${symbol}" → "${mapped}"`);
});

console.log('\n\n📋 Step 3: Checking critical files...\n');
const criticalFiles = [
  'PuppeteerBotController.js',
  'server.js',
  'config/button-coordinates.json'
];

criticalFiles.forEach(file => {
  const filePath = path.join(__dirname, file);
  const exists = fs.existsSync(filePath);
  const status = exists ? '✅' : '❌';
  console.log(`   ${status} ${file}`);
});

console.log('\n\n📋 Step 4: Analyzing selectCurrency method...\n');
try {
  const botControllerPath = path.join(__dirname, 'PuppeteerBotController.js');
  const content = fs.readFileSync(botControllerPath, 'utf8');
  
  // Check for the NEW coordinate-based method
  if (content.includes('async selectCurrency(symbol) {')) {
    console.log('   ✅ Found "async selectCurrency(symbol)" method');
    
    // Check if it uses coordinates
    if (content.includes('coordinates.currencies[symbol]')) {
      console.log('   ✅ Method uses coordinates lookup');
    } else {
      console.log('   ❌ Method does not use coordinates lookup');
    }
    
    // Check for clickAtCoordinates
    if (content.includes('this.clickAtCoordinates')) {
      console.log('   ✅ Method calls clickAtCoordinates');
    } else {
      console.log('   ❌ Method does not call clickAtCoordinates');
    }
  } else {
    console.log('   ❌ selectCurrency method not found');
  }
  
  // Check for OLD DOM-based method
  if (content.includes('selectCurrency_OLD_DOM_METHOD')) {
    console.log('   ✅ OLD DOM method renamed (will not interfere)');
  }
} catch (error) {
  console.error('   ❌ Error checking file:', error.message);
}

console.log('\n\n📋 Step 5: Common issues checklist...\n');
console.log('   ⚠️  When testing, check:');
console.log('      • Browser window IS MAXIMIZED (critical!)');
console.log('      • All currency buttons visible at top of IQCent');
console.log('      • BUY/SELL buttons visible at bottom');
console.log('      • No modal dialogs blocking buttons');
console.log('      • Browser zoom is at 100% (not zoomed in/out)');

console.log('\n\n📋 Step 6: Troubleshooting next steps...\n');
console.log('   If signals are not being processed:');
console.log('   1. Run: node backend/test-signal-flow.js');
console.log('   2. Check the bot console for "undefined" symbol errors');
console.log('   3. Verify signal is being sent with correct symbol parameter');
console.log('   4. Check server.js logs for /api/bot/execute-trade requests');

console.log('\n\n╔══════════════════════════════════════════════════════════════════════════════╗');
console.log('║                         DIAGNOSIS COMPLETE                                  ║');
console.log('╚══════════════════════════════════════════════════════════════════════════════╝\n');