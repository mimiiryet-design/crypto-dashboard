/**
 * Verify that coordinate clicking actually works on IQCent
 * Run this AFTER starting the bot to test if clicks register
 * 
 * Usage: node backend/verify-clicks.js
 */

import { PuppeteerBotController } from './PuppeteerBotController.js';
import fs from 'fs';
import path from 'path';

const __dirname = path.dirname(new URL(import.meta.url).pathname);
const coordinatesPath = path.join(__dirname, 'config', 'button-coordinates.json');

async function main() {
  console.log('🧪 Starting click verification test...\n');

  // Load coordinates
  if (!fs.existsSync(coordinatesPath)) {
    console.error('❌ Coordinates file not found:', coordinatesPath);
    process.exit(1);
  }

  const coords = JSON.parse(fs.readFileSync(coordinatesPath, 'utf8'));

  if (!coords.buy.set || !coords.sell.set) {
    console.error('❌ Coordinates not properly set!');
    console.error('   Please configure them in ButtonCoordinateConfig panel');
    process.exit(1);
  }

  console.log('✅ Coordinates loaded:');
  console.log(`   BUY: (${coords.buy.x}, ${coords.buy.y})`);
  console.log(`   SELL: (${coords.sell.x}, ${coords.sell.y})\n`);

  const bot = new PuppeteerBotController();

  try {
    console.log('📌 Initializing Puppeteer bot...');
    await bot.initialize('https://iqcent.com');
    
    console.log('✅ Bot initialized\n');
    
    // Get page metrics
    const viewport = await bot.page.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio
    }));

    console.log('📊 Browser Metrics:');
    console.log(`   Viewport: ${viewport.width}x${viewport.height}`);
    console.log(`   Device Pixel Ratio: ${viewport.devicePixelRatio}`);
    console.log(`   Effective Size: ${viewport.width * viewport.devicePixelRatio}x${viewport.height * viewport.devicePixelRatio}\n`);

    // Check if coordinates are within viewport
    const buyXValid = coords.buy.x > 0 && coords.buy.x < viewport.width * viewport.devicePixelRatio;
    const buyYValid = coords.buy.y > 0 && coords.buy.y < viewport.height * viewport.devicePixelRatio;
    const sellXValid = coords.sell.x > 0 && coords.sell.x < viewport.width * viewport.devicePixelRatio;
    const sellYValid = coords.sell.y > 0 && coords.sell.y < viewport.height * viewport.devicePixelRatio;

    console.log('🎯 Coordinate Validity:');
    console.log(`   BUY X (${coords.buy.x}): ${buyXValid ? '✅' : '❌'} ${buyXValid ? 'Valid' : 'OUT OF BOUNDS'}`);
    console.log(`   BUY Y (${coords.buy.y}): ${buyYValid ? '✅' : '❌'} ${buyYValid ? 'Valid' : 'OUT OF BOUNDS'}`);
    console.log(`   SELL X (${coords.sell.x}): ${sellXValid ? '✅' : '❌'} ${sellXValid ? 'Valid' : 'OUT OF BOUNDS'}`);
    console.log(`   SELL Y (${coords.sell.y}): ${sellYValid ? '✅' : '❌'} ${sellYValid ? 'Valid' : 'OUT OF BOUNDS'}\n`);

    if (!buyXValid || !buyYValid || !sellXValid || !sellYValid) {
      console.warn('⚠️  WARNING: Some coordinates are out of bounds!');
      console.warn('   Please recalibrate using browser DevTools getBoundingClientRect()\n');
    }

    // Take screenshot before clicking
    console.log('📸 Taking screenshot before clicks...');
    await bot.page.screenshot({ path: 'backend/screenshot-before-clicks.png' });
    console.log('✅ Saved: backend/screenshot-before-clicks.png\n');

    // Test BUY button click
    console.log('🔵 Testing BUY button click...');
    console.log(`   Moving to (${coords.buy.x}, ${coords.buy.y})`);
    
    const buyClicked = await bot.clickAtCoordinates(coords.buy.x, coords.buy.y, 'BUY TEST');
    console.log(`   Result: ${buyClicked ? '✅ Click executed' : '❌ Click failed'}\n`);

    // Wait a moment
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Take screenshot after BUY click
    console.log('📸 Taking screenshot after BUY click...');
    await bot.page.screenshot({ path: 'backend/screenshot-after-buy-click.png' });
    console.log('✅ Saved: backend/screenshot-after-buy-click.png\n');

    // Test SELL button click
    console.log('🔴 Testing SELL button click...');
    console.log(`   Moving to (${coords.sell.x}, ${coords.sell.y})`);
    
    const sellClicked = await bot.clickAtCoordinates(coords.sell.x, coords.sell.y, 'SELL TEST');
    console.log(`   Result: ${sellClicked ? '✅ Click executed' : '❌ Click failed'}\n`);

    // Wait a moment
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Take screenshot after SELL click
    console.log('📸 Taking screenshot after SELL click...');
    await bot.page.screenshot({ path: 'backend/screenshot-after-sell-click.png' });
    console.log('✅ Saved: backend/screenshot-after-sell-click.png\n');

    // Summary
    console.log('📋 Test Summary:');
    console.log(`   BUY click: ${buyClicked ? '✅ SUCCESS' : '❌ FAILED'}`);
    console.log(`   SELL click: ${sellClicked ? '✅ SUCCESS' : '❌ FAILED'}\n`);

    if (buyClicked && sellClicked) {
      console.log('🎉 Both clicks executed successfully!');
      console.log('Check the screenshots to verify buttons were clicked.\n');
    } else {
      console.log('❌ Some clicks failed. Check error messages above.');
      console.log('Likely causes:');
      console.log('  1. Coordinates are outside viewport');
      console.log('  2. Browser window is not maximized');
      console.log('  3. Page navigation took too long\n');
    }

    console.log('📁 Screenshots saved in backend/ directory');
    console.log('   - screenshot-before-clicks.png');
    console.log('   - screenshot-after-buy-click.png');
    console.log('   - screenshot-after-sell-click.png\n');

    await bot.close();
    process.exit(0);

  } catch (error) {
    console.error('❌ Error during verification:', error.message);
    console.error(error.stack);
    try {
      await bot.close();
    } catch (e) {
      // ignore
    }
    process.exit(1);
  }
}

main();