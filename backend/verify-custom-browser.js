#!/usr/bin/env node

/**
 * Custom Browser Controller Verification Script
 * Checks if all requirements are met for Custom Browser to work
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const checks = {
  passed: [],
  failed: []
};

console.log('\n🔍 Custom Browser Controller Verification');
console.log('='.repeat(60));

// Check 1: Node.js version
console.log('\n✅ Check 1: Node.js Version');
const nodeVersion = process.version;
const majorVersion = parseInt(nodeVersion.split('.')[0].slice(1));
if (majorVersion >= 16) {
  console.log(`   ✅ Node.js ${nodeVersion} (v16+ required)`);
  checks.passed.push('Node.js version');
} else {
  console.log(`   ❌ Node.js ${nodeVersion} (v16+ required!)`);
  checks.failed.push('Node.js version');
}

// Check 2: Operating System
console.log('\n✅ Check 2: Operating System');
const platform = process.platform;
if (platform === 'win32') {
  console.log(`   ✅ Windows platform detected`);
  checks.passed.push('Operating System');
} else {
  console.log(`   ⚠️  Platform is ${platform} (Windows recommended)`);
}

// Check 3: Chrome Installation
console.log('\n✅ Check 3: Chrome/Edge Installation');
const chromePaths = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
];

let chromeFound = false;
for (const chromePath of chromePaths) {
  if (fs.existsSync(chromePath)) {
    console.log(`   ✅ Found: ${chromePath}`);
    chromeFound = true;
    checks.passed.push('Chrome/Edge installed');
    break;
  }
}

if (!chromeFound) {
  console.log('   ❌ Chrome or Edge not found!');
  console.log('   ℹ️  Install Chrome: https://www.google.com/chrome/');
  console.log('   ℹ️  Or install Edge: https://www.microsoft.com/edge/');
  checks.failed.push('Chrome/Edge installation');
}

// Check 4: WebSocket module
console.log('\n✅ Check 4: WebSocket Module (ws)');
try {
  const packagePath = path.join(__dirname, '..', 'node_modules', 'ws', 'package.json');
  if (fs.existsSync(packagePath)) {
    const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    console.log(`   ✅ ws module v${pkg.version} installed`);
    checks.passed.push('WebSocket module');
  } else {
    console.log('   ℹ️  ws module not installed');
    console.log('   💡 Run: npm install ws');
    checks.failed.push('WebSocket module');
  }
} catch (e) {
  console.log('   ⚠️  Could not verify ws module');
}

// Check 5: CustomBrowserController file
console.log('\n✅ Check 5: CustomBrowserController.js');
const customBrowserPath = path.join(__dirname, 'CustomBrowserController.js');
if (fs.existsSync(customBrowserPath)) {
  const stats = fs.statSync(customBrowserPath);
  console.log(`   ✅ File exists (${(stats.size / 1024).toFixed(1)} KB)`);
  checks.passed.push('CustomBrowserController file');
} else {
  console.log(`   ❌ File not found: ${customBrowserPath}`);
  checks.failed.push('CustomBrowserController file');
}

// Check 6: Environment file
console.log('\n✅ Check 6: Environment Configuration');
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  const hasCustomBrowser = envContent.includes('USE_CUSTOM_BROWSER');
  if (hasCustomBrowser) {
    console.log('   ✅ .env file configured with USE_CUSTOM_BROWSER');
    checks.passed.push('Environment file');
  } else {
    console.log('   ⚠️  .env file exists but USE_CUSTOM_BROWSER not set');
    console.log('   💡 Add: USE_CUSTOM_BROWSER=true');
  }
} else {
  console.log('   ℹ️  .env file not found');
  console.log('   💡 Create .env file and add: USE_CUSTOM_BROWSER=true');
}

// Check 7: Port availability
console.log('\n✅ Check 7: Port Availability');
try {
  const { createServer } = await import('net');
  const testServer = createServer();
  testServer.listen(9222, () => {
    console.log('   ✅ Port 9222 is available');
    checks.passed.push('Port availability');
    testServer.close();
  });
  testServer.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log('   ⚠️  Port 9222 is in use (close other Chrome instances)');
      checks.failed.push('Port availability');
    }
    testServer.close();
  });
} catch (e) {
  console.log('   ⚠️  Could not check port 9222');
}

// Check 8: Server.js integration
console.log('\n✅ Check 8: Server Integration');
const serverPath = path.join(__dirname, 'server.js');
if (fs.existsSync(serverPath)) {
  const serverContent = fs.readFileSync(serverPath, 'utf8');
  if (serverContent.includes('CustomBrowserController')) {
    console.log('   ✅ server.js includes CustomBrowserController');
    checks.passed.push('Server integration');
  } else {
    console.log('   ⚠️  server.js does not reference CustomBrowserController');
    console.log('   💡 Update server.js to import CustomBrowserController');
  }
} else {
  console.log('   ❌ server.js not found');
  checks.failed.push('Server integration');
}

// Summary
console.log('\n' + '='.repeat(60));
console.log('📊 Verification Summary');
console.log('='.repeat(60));
console.log(`\n✅ Passed: ${checks.passed.length} checks`);
checks.passed.forEach(check => console.log(`   ✅ ${check}`));

if (checks.failed.length > 0) {
  console.log(`\n❌ Failed: ${checks.failed.length} checks`);
  checks.failed.forEach(check => console.log(`   ❌ ${check}`));
  console.log('\n💡 Please fix the failed checks above and run this script again.');
} else {
  console.log('\n✨ All checks passed! Custom Browser is ready to use! ✨');
}

console.log('\n🚀 Next Steps:');
console.log('   1. Ensure USE_CUSTOM_BROWSER=true in .env');
console.log('   2. Start backend: node backend/server.js');
console.log('   3. Start frontend: npm run dev');
console.log('   4. Click START BOT in dashboard');
console.log('\n' + '='.repeat(60) + '\n');