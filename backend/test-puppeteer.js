/**
 * Quick test to see if Puppeteer can launch
 * Run this to diagnose browser launch issues
 */

import puppeteer from 'puppeteer';
import { execSync } from 'child_process';

async function testPuppeteer() {
  console.log('\n═══════════════════════════════════════');
  console.log('🧪 PUPPETEER DIAGNOSTICS');
  console.log('═══════════════════════════════════════\n');

  // Check system
  const isWindows = process.platform === 'win32';
  console.log(`OS: ${process.platform}`);
  console.log(`Node version: ${process.version}\n`);

  // Check if Chrome is installed
  console.log('🔍 Looking for Chrome/Chromium...');
  try {
    const result = isWindows 
      ? execSync('where chrome.exe 2>nul || where chromium.exe', { encoding: 'utf8' })
      : execSync('which google-chrome chromium chromium-browser', { encoding: 'utf8' });
    console.log(`✅ Chrome found at: ${result.trim()}\n`);
  } catch (e) {
    console.log('⚠️  Chrome not found in PATH\n');
  }

  // Try to launch Puppeteer
  console.log('🚀 Attempting to launch Puppeteer...');
  try {
    const browser = await puppeteer.launch({
      headless: 'new',
      args: isWindows ? [
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--no-default-browser-check'
      ] : []
    });

    console.log('✅ SUCCESS! Browser launched with PID:', browser.process().pid);
    console.log('🌐 Opening a test page...\n');

    const page = await browser.newPage();
    await page.goto('https://www.google.com');

    console.log('✅ Page loaded successfully!');
    console.log('⏳ Browser will stay open for 10 seconds...\n');

    await new Promise(resolve => setTimeout(resolve, 10000));

    await browser.close();
    console.log('✅ Browser closed');
    console.log('\n═══════════════════════════════════════');
    console.log('✅ PUPPETEER IS WORKING CORRECTLY!');
    console.log('═══════════════════════════════════════\n');

  } catch (error) {
    console.error('❌ ERROR:', error.message);
    console.error('\nStack trace:', error.stack);
    console.log('\n═══════════════════════════════════════');
    console.log('❌ PUPPETEER FAILED');
    console.log('═══════════════════════════════════════\n');
    process.exit(1);
  }
}

testPuppeteer();