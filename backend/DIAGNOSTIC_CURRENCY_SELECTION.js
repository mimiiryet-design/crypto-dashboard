/**
 * DIAGNOSTIC TOOL: Check if currency selection is being attempted
 * Run this to verify bot can find and interact with the currency selector
 * 
 * Usage: node backend/DIAGNOSTIC_CURRENCY_SELECTION.js
 */

import puppeteer from 'puppeteer';

async function runDiagnostic() {
  console.log('🔍 STARTING CURRENCY SELECTION DIAGNOSTIC...\n');
  
  let browser = null;
  let page = null;
  
  try {
    // Launch browser
    console.log('1️⃣  Launching browser...');
    browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--disable-blink-features=AutomationControlled'
      ]
    });
    
    page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    
    console.log('✅ Browser launched\n');
    
    // Navigate to IQCent
    console.log('2️⃣  Navigating to IQCent...');
    try {
      await page.goto('https://iqcent.com', {
        waitUntil: 'networkidle2',
        timeout: 30000
      });
    } catch (e) {
      console.warn('⚠️  networkidle2 timeout, trying networkidle0...');
      await page.goto('https://iqcent.com', {
        waitUntil: 'networkidle0',
        timeout: 30000
      });
    }
    
    console.log('✅ Navigated to IQCent\n');
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Test 1: Look for currency selector buttons
    console.log('3️⃣  TEST 1: Looking for currency selector buttons...');
    const currencyElements = await page.evaluate(() => {
      const elements = document.querySelectorAll('button, div[role="button"], div[class*="select"]');
      const matches = [];
      
      for (let el of elements) {
        const text = el.textContent.toUpperCase();
        if ((text.includes('USD') || text.includes('EUR') || text.includes('GBP')) && 
            !text.includes('WITHDRAW') && !text.includes('ADD')) {
          matches.push({
            tag: el.tagName,
            className: el.className,
            text: text.substring(0, 50),
            visible: el.offsetHeight > 0
          });
        }
      }
      
      return matches;
    });
    
    console.log(`   Found: ${currencyElements.length} elements`);
    currencyElements.forEach((el, i) => {
      console.log(`   [${i}] ${el.tag}.${el.className} = "${el.text}" (visible: ${el.visible})`);
    });
    console.log('');
    
    // Test 2: Look for dropdown patterns
    console.log('4️⃣  TEST 2: Looking for dropdown buttons/selectors...');
    const dropdownElements = await page.evaluate(() => {
      const dropdowns = [];
      
      // Pattern 1: Buttons with class containing "dropdown", "select", "chevron"
      const pattern1 = document.querySelectorAll('button[class*="dropdown"], button[class*="select"], button[class*="chevron"], button[class*="arrow"]');
      pattern1.forEach(el => {
        if (el.offsetHeight > 0) {
          dropdowns.push({
            pattern: 'Button with dropdown/select/chevron class',
            tag: el.tagName,
            className: el.className,
            ariaExpanded: el.getAttribute('aria-expanded'),
            visible: true
          });
        }
      });
      
      // Pattern 2: Divs with role="combobox"
      const pattern2 = document.querySelectorAll('div[role="combobox"]');
      pattern2.forEach(el => {
        if (el.offsetHeight > 0) {
          dropdowns.push({
            pattern: 'Div with role=combobox',
            className: el.className,
            visible: true
          });
        }
      });
      
      return dropdowns;
    });
    
    console.log(`   Found: ${dropdownElements.length} dropdown-like elements`);
    dropdownElements.forEach((el, i) => {
      console.log(`   [${i}] ${el.pattern} - ${el.className}`);
    });
    console.log('');
    
    // Test 3: Try clicking first currency selector
    console.log('5️⃣  TEST 3: Attempting to click first currency selector...');
    try {
      const currencyButtons = await page.$$('button, div[role="button"]');
      let clicked = false;
      
      for (let btn of currencyButtons) {
        const text = await page.evaluate(el => el.textContent.toUpperCase(), btn);
        if (text.includes('USD') || text.includes('EUR') || text.includes('GBP')) {
          console.log(`   Clicking: "${text.substring(0, 40)}"`);
          await btn.click();
          clicked = true;
          
          await new Promise(resolve => setTimeout(resolve, 500));
          
          // Check if dropdown opened
          const dropdownOptions = await page.$$('[role="option"], li, div[class*="item"]');
          console.log(`   ✅ Clicked! Found ${dropdownOptions.length} options in dropdown`);
          
          if (dropdownOptions.length > 0) {
            console.log('   First 5 options:');
            for (let i = 0; i < Math.min(5, dropdownOptions.length); i++) {
              const optText = await page.evaluate(el => el.textContent, dropdownOptions[i]);
              console.log(`     [${i}] ${optText.substring(0, 30)}`);
            }
          }
          
          break;
        }
      }
      
      if (!clicked) {
        console.log('   ❌ Could not find clickable currency selector');
      }
    } catch (e) {
      console.log(`   ❌ Error: ${e.message}`);
    }
    
    console.log('\n6️⃣  Page HTML structure:');
    const bodyText = await page.evaluate(() => {
      const text = document.body.innerText;
      return {
        length: text.length,
        hasCurrency: text.includes('EUR') || text.includes('USD'),
        hasGBP: text.includes('GBP'),
        hasAUD: text.includes('AUD'),
        hasOTC: text.includes('OTC'),
        hasPool: text.includes('POOL')
      };
    });
    
    console.log(`   Body text length: ${bodyText.length} chars`);
    console.log(`   Contains EUR/USD: ${bodyText.hasCurrency}`);
    console.log(`   Contains GBP: ${bodyText.hasGBP}`);
    console.log(`   Contains AUD: ${bodyText.hasAUD}`);
    console.log(`   Contains OTC: ${bodyText.hasOTC}`);
    console.log(`   Contains POOL: ${bodyText.hasPool}`);
    
    console.log('\n✅ DIAGNOSTIC COMPLETE\n');
    console.log('📝 ANALYSIS:');
    console.log('   - If currencyElements found: Selectors CAN find currency buttons ✓');
    console.log('   - If dropdown opened: IQCent UI is responding ✓');
    console.log('   - If Body has currency text: Page loaded correctly ✓');
    
    // Keep browser open for inspection
    console.log('\n⏳ Browser window will stay open for 30 seconds...');
    await new Promise(resolve => setTimeout(resolve, 30000));
    
  } catch (error) {
    console.error('❌ ERROR:', error.message);
  } finally {
    if (browser) {
      await browser.close();
      console.log('\n🔒 Browser closed');
    }
  }
}

runDiagnostic();