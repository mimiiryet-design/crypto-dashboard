#!/usr/bin/env node

/**
 * Diagnostic Tool: Identify Why BUY/SELL Buttons Are Unclickable
 * 
 * Run this to:
 * 1. Connect to the running Puppeteer bot browser
 * 2. Monitor what happens when buttons become unclickable
 * 3. Identify blocking elements (modals, overlays, errors, etc.)
 * 4. Suggest fixes
 */

import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOG_FILE = path.join(__dirname, 'button-blocking-diagnosis.log');

function log(message) {
  const timestamp = new Date().toISOString();
  const line = `[${timestamp}] ${message}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, line + '\n');
}

function clearLog() {
  try {
    fs.writeFileSync(LOG_FILE, '=== Button Blocking Diagnosis ===\n');
  } catch (e) {
    console.error('Could not create log file:', e.message);
  }
}

async function checkButtonState(page) {
  return await page.evaluate(() => {
    const analysis = {
      timestamp: new Date().toISOString(),
      buttons: {},
      overlays: [],
      modals: [],
      errors: [],
      alerts: [],
      pageState: {
        readyState: document.readyState,
        URL: window.location.href,
        title: document.title
      }
    };

    // Find BUY/SELL buttons by common identifiers
    const buttonSelectors = [
      'button:contains("BUY")',
      'button:contains("SELL")',
      'button[class*="buy"]',
      'button[class*="sell"]',
      'button[class*="up"]',
      'button[class*="down"]',
      '[data-action="buy"]',
      '[data-action="sell"]'
    ];

    // More reliable: check all buttons and look for BUY/SELL text
    const allButtons = document.querySelectorAll('button');
    allButtons.forEach((btn, idx) => {
      const text = btn.innerText?.toUpperCase() || '';
      if (text.includes('BUY') || text.includes('SELL') || text.includes('UP') || text.includes('DOWN')) {
        const style = window.getComputedStyle(btn);
        analysis.buttons[text] = {
          disabled: btn.disabled,
          hidden: style.display === 'none' || style.visibility === 'hidden',
          opacity: style.opacity,
          pointerEvents: style.pointerEvents,
          zIndex: style.zIndex,
          position: `${btn.offsetLeft}, ${btn.offsetTop}`,
          size: `${btn.offsetWidth}x${btn.offsetHeight}`,
          className: btn.className.substring(0, 100),
          id: btn.id,
          ariaDisabled: btn.getAttribute('aria-disabled'),
          tabIndex: btn.tabIndex
        };
      }
    });

    // Check for blocking overlays
    const overlaySelectors = [
      '[class*="overlay"]',
      '[class*="backdrop"]',
      '[class*="modal-backdrop"]',
      '[class*="mask"]',
      'div[style*="position: fixed"][style*="z-index"]'
    ];

    overlaySelectors.forEach((selector) => {
      try {
        document.querySelectorAll(selector).forEach((el) => {
          const style = window.getComputedStyle(el);
          if (style.display !== 'none' && style.opacity !== '0') {
            analysis.overlays.push({
              selector: selector,
              className: el.className.substring(0, 100),
              zIndex: style.zIndex,
              position: style.position,
              pointerEvents: style.pointerEvents,
              opacity: style.opacity
            });
          }
        });
      } catch (e) {
        // Ignore selector errors
      }
    });

    // Check for modals
    const modalSelectors = [
      '[role="dialog"]',
      '[class*="modal"]',
      '.modal',
      '#modal',
      '[class*="dialog"]'
    ];

    modalSelectors.forEach((selector) => {
      try {
        document.querySelectorAll(selector).forEach((el) => {
          const style = window.getComputedStyle(el);
          if (style.display !== 'none') {
            analysis.modals.push({
              selector: selector,
              className: el.className.substring(0, 100),
              innerHTML: el.innerHTML.substring(0, 200),
              zIndex: style.zIndex
            });
          }
        });
      } catch (e) {
        // Ignore selector errors
      }
    });

    // Check for error messages
    const errorSelectors = [
      '[class*="error"]',
      '[role="alert"]',
      '[class*="alert"]',
      '.alert',
      '.error',
      '.warning'
    ];

    errorSelectors.forEach((selector) => {
      try {
        document.querySelectorAll(selector).forEach((el) => {
          const text = el.innerText?.substring(0, 200) || '';
          if (text.length > 0) {
            analysis.errors.push({
              selector: selector,
              text: text,
              className: el.className.substring(0, 100)
            });
          }
        });
      } catch (e) {
        // Ignore selector errors
      }
    });

    return analysis;
  });
}

async function monitorButtonState(wsEndpoint) {
  log('🔍 Connecting to Puppeteer browser...');
  
  try {
    const browser = await puppeteer.connect({ browserWSEndpoint: wsEndpoint });
    log('✅ Connected to browser');

    const pages = await browser.pages();
    if (pages.length === 0) {
      log('❌ No pages found in browser');
      await browser.disconnect();
      return;
    }

    const page = pages[0];
    log(`✅ Using page: ${page.url()}`);

    log('\n📊 Initial button state:');
    let initialState = await checkButtonState(page);
    log(JSON.stringify(initialState, null, 2));

    log('\n⏳ Monitoring for 30 seconds... (Watch for when buttons become unclickable)');
    log('When you see the buttons become unclickable, this tool will capture the state.\n');

    let previousState = JSON.stringify(initialState);
    let changeCount = 0;

    const checkInterval = setInterval(async () => {
      try {
        const currentState = await checkButtonState(page);
        const currentStateStr = JSON.stringify(currentState);

        if (currentStateStr !== previousState) {
          changeCount++;
          log(`\n🔄 STATE CHANGE #${changeCount}:`);
          log(JSON.stringify(currentState, null, 2));

          // Check if buttons are now unclickable
          const hasBlockingElements = 
            currentState.overlays.length > 0 ||
            currentState.modals.length > 0 ||
            currentState.errors.length > 0;

          if (hasBlockingElements) {
            log('\n⚠️  BLOCKING ELEMENTS DETECTED!');
            if (currentState.overlays.length > 0) {
              log('   • Overlays blocking clicks');
            }
            if (currentState.modals.length > 0) {
              log('   • Modals on page');
            }
            if (currentState.errors.length > 0) {
              log('   • Error messages showing');
            }
          }

          previousState = currentStateStr;
        }
      } catch (error) {
        log(`⚠️  Check failed: ${error.message}`);
      }
    }, 2000);

    // Run for 30 seconds
    await new Promise(resolve => setTimeout(resolve, 30000));
    clearInterval(checkInterval);

    log('\n✅ Monitoring complete');
    log(`\n📋 Summary:`);
    log(`   Total state changes observed: ${changeCount}`);
    log(`   Log file: ${LOG_FILE}`);

    await browser.disconnect();

  } catch (error) {
    log(`❌ Error: ${error.message}`);
    process.exit(1);
  }
}

async function main() {
  clearLog();
  log('=== Button Blocking Diagnosis Tool ===\n');

  // Try to find the Puppeteer browser's WebSocket endpoint
  const debugFile = path.join(__dirname, 'puppeteer-debug-url.txt');
  
  if (!fs.existsSync(debugFile)) {
    log('❌ Could not find Puppeteer browser connection info');
    log('   The debug file should be created by the bot: puppeteer-debug-url.txt');
    log('\n📋 To fix:');
    log('   1. Ensure PuppeteerBotController logs the browser WebSocket URL');
    log('   2. Or manually connect by getting the URL from the bot logs');
    log('\n💡 You can also run this after seeing the error:');
    log('   node DIAGNOSE_BUTTON_BLOCKING.js ws://localhost:PORT');
    process.exit(1);
  }

  const wsEndpoint = fs.readFileSync(debugFile, 'utf-8').trim();
  log(`Found WebSocket endpoint: ${wsEndpoint}\n`);

  await monitorButtonState(wsEndpoint);
}

// Allow passing WebSocket URL as argument
if (process.argv[2] && process.argv[2].startsWith('ws://')) {
  clearLog();
  log('=== Button Blocking Diagnosis Tool ===\n');
  log(`Using WebSocket endpoint: ${process.argv[2]}\n`);
  monitorButtonState(process.argv[2]).catch(err => {
    log(`Fatal error: ${err.message}`);
    process.exit(1);
  });
} else {
  main().catch(err => {
    log(`Fatal error: ${err.message}`);
    process.exit(1);
  });
}