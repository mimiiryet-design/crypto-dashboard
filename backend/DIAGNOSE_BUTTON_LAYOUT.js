/**
 * Puppeteer Diagnostic: Analyze IQCent Button Layout
 * 
 * This script runs inside the Puppeteer browser to identify:
 * 1. Where the BUY/SELL buttons actually are
 * 2. What their labels/text says
 * 3. What indices they occupy in the DOM
 * 
 * Output format makes it easy to understand the layout
 */

export async function diagnoseButtonLayout(page) {
  try {
    console.log('\n' + '='.repeat(70));
    console.log('🔬 IQCENT BUTTON LAYOUT DIAGNOSTIC');
    console.log('='.repeat(70));

    // ============================================================
    // DIAGNOSIS 1: Look for all clickable elements
    // ============================================================
    console.log('\n📋 STEP 1: Finding all clickable elements...\n');
    
    const allButtons = await page.$$('button, [role="button"], input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"]');
    console.log(`Found ${allButtons.length} total clickable elements\n`);

    // ============================================================
    // DIAGNOSIS 2: Categorize by type
    // ============================================================
    console.log('📋 STEP 2: Categorizing elements by type...\n');

    const categories = {
      buttons: [],
      radios: [],
      checkboxes: [],
      roleButtons: [],
      roleRadios: []
    };

    for (let i = 0; i < allButtons.length; i++) {
      try {
        const el = allButtons[i];
        const tagName = await page.evaluate(e => e.tagName, el);
        const type = await page.evaluate(e => e.type || e.getAttribute('type'), el);
        const role = await page.evaluate(e => e.getAttribute('role'), el);
        
        if (tagName === 'BUTTON') categories.buttons.push(i);
        else if (tagName === 'INPUT' && type === 'radio') categories.radios.push(i);
        else if (tagName === 'INPUT' && type === 'checkbox') categories.checkboxes.push(i);
        else if (role === 'button') categories.roleButtons.push(i);
        else if (role === 'radio') categories.roleRadios.push(i);
      } catch (e) {
        // Skip
      }
    }

    console.log(`  • <button> elements: ${categories.buttons.length} (indices: ${categories.buttons.join(', ')})`);
    console.log(`  • <input type="radio">: ${categories.radios.length} (indices: ${categories.radios.join(', ')})`);
    console.log(`  • <input type="checkbox">: ${categories.checkboxes.length} (indices: ${categories.checkboxes.join(', ')})`);
    console.log(`  • [role="button"]: ${categories.roleButtons.length} (indices: ${categories.roleButtons.join(', ')})`);
    console.log(`  • [role="radio"]: ${categories.roleRadios.length} (indices: ${categories.roleRadios.join(', ')})`);

    // ============================================================
    // DIAGNOSIS 3: Analyze each element
    // ============================================================
    console.log('\n📋 STEP 3: Detailed analysis of each element...\n');

    for (let i = 0; i < Math.min(10, allButtons.length); i++) {
      try {
        const info = await page.evaluate((el, index) => {
          const getText = (e) => {
            // Try multiple ways to get text
            let text = e.textContent?.trim() || '';
            const label = e.parentElement?.querySelector('label');
            if (label) text = label.textContent?.trim() || text;
            const ariaLabel = e.getAttribute('aria-label') || '';
            return `${text}${ariaLabel}`.trim();
          };

          const getClasses = (e) => e.className || 'no classes';
          const getId = (e) => e.id || 'no id';
          const getName = (e) => e.name || 'no name';
          const getDataAttrs = (e) => {
            const attrs = [];
            for (let attr of e.attributes) {
              if (attr.name.startsWith('data-')) {
                attrs.push(`${attr.name}="${attr.value}"`);
              }
            }
            return attrs.join(', ') || 'no data attrs';
          };

          return {
            index: index,
            tagName: el.tagName,
            type: el.type || el.getAttribute('type'),
            role: el.getAttribute('role'),
            text: getText(el),
            id: getId(el),
            name: getName(el),
            classes: getClasses(el),
            dataAttrs: getDataAttrs(el),
            visible: el.offsetHeight > 0 && el.offsetWidth > 0,
            computedStyle: {
              display: window.getComputedStyle(el).display,
              visibility: window.getComputedStyle(el).visibility,
              opacity: window.getComputedStyle(el).opacity
            }
          };
        }, allButtons[i], i);

        console.log(`\n[Element ${i}] ${info.tagName}${info.type ? `[type="${info.type}"]` : ''}${info.role ? `[role="${info.role}"]` : ''}`);
        console.log(`  Text: "${info.text}"`);
        console.log(`  ID: ${info.id}`);
        console.log(`  Name: ${info.name}`);
        console.log(`  Classes: ${info.classes}`);
        console.log(`  Data Attrs: ${info.dataAttrs}`);
        console.log(`  Visible: ${info.visible}`);
        console.log(`  Display: ${info.computedStyle.display}, Visibility: ${info.computedStyle.visibility}, Opacity: ${info.computedStyle.opacity}`);

        // Highlight if likely to be BUY or SELL
        const textUpper = info.text.toUpperCase();
        if (textUpper.includes('BUY') || textUpper.includes('UP') || textUpper.includes('CALL') || textUpper.includes('GREEN')) {
          console.log(`  ✅ LIKELY BUY/UP BUTTON`);
        } else if (textUpper.includes('SELL') || textUpper.includes('DOWN') || textUpper.includes('PUT') || textUpper.includes('RED')) {
          console.log(`  ✅ LIKELY SELL/DOWN BUTTON`);
        }

      } catch (e) {
        console.log(`[Element ${i}] ❌ Error analyzing: ${e.message}`);
      }
    }

    // ============================================================
    // DIAGNOSIS 4: Look for radio button pairs
    // ============================================================
    console.log('\n📋 STEP 4: Analyzing radio button pairs...\n');

    const radios = await page.$$('input[type="radio"]');
    console.log(`Found ${radios.length} radio buttons\n`);

    if (radios.length >= 2) {
      console.log('First 2 radio buttons analysis:');
      for (let i = 0; i < Math.min(2, radios.length); i++) {
        try {
          const radioInfo = await page.evaluate((radio, index) => {
            const parent = radio.parentElement;
            const label = parent?.querySelector('label');
            const labelText = label?.textContent || parent?.textContent || radio.getAttribute('aria-label') || 'no label';
            const checked = radio.checked;
            const name = radio.name;
            const value = radio.value;

            return {
              index: index,
              labelText: labelText.trim(),
              checked: checked,
              name: name,
              value: value,
              parentTag: parent?.tagName,
              parentClasses: parent?.className || 'no classes'
            };
          }, radios[i], i);

          console.log(`\n  [Radio ${i}]`);
          console.log(`    Label: "${radioInfo.labelText}"`);
          console.log(`    Checked: ${radioInfo.checked}`);
          console.log(`    Name: ${radioInfo.name}`);
          console.log(`    Value: ${radioInfo.value}`);
          console.log(`    Parent: <${radioInfo.parentTag} class="${radioInfo.parentClasses}">`);

          // Highlight if likely to be BUY or SELL
          const labelUpper = radioInfo.labelText.toUpperCase();
          if (labelUpper.includes('BUY') || labelUpper.includes('UP') || labelUpper.includes('CALL')) {
            console.log(`    ✅ LIKELY BUY/UP`);
          } else if (labelUpper.includes('SELL') || labelUpper.includes('DOWN') || labelUpper.includes('PUT')) {
            console.log(`    ✅ LIKELY SELL/DOWN`);
          }
        } catch (e) {
          console.log(`  [Radio ${i}] ❌ Error: ${e.message}`);
        }
      }
    }

    // ============================================================
    // DIAGNOSIS 5: Try to find buttons by visible position
    // ============================================================
    console.log('\n📋 STEP 5: Buttons by screen position...\n');

    const buttonPositions = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button, [role="button"], input[type="radio"]'));
      return buttons.map((btn, i) => ({
        index: i,
        text: btn.textContent?.trim().slice(0, 50) || btn.getAttribute('aria-label') || 'no text',
        x: btn.getBoundingClientRect().left,
        y: btn.getBoundingClientRect().top,
        width: btn.getBoundingClientRect().width,
        height: btn.getBoundingClientRect().height,
        visible: btn.offsetHeight > 0 && btn.offsetWidth > 0
      })).filter(b => b.visible);
    });

    buttonPositions.sort((a, b) => {
      if (a.y !== b.y) return a.y - b.y; // Sort by Y (top to bottom)
      return a.x - b.x; // Then by X (left to right)
    });

    console.log('Visible elements from TOP to BOTTOM, LEFT to RIGHT:\n');
    buttonPositions.forEach((btn, i) => {
      console.log(`  ${i}. [${Math.round(btn.x)}, ${Math.round(btn.y)}] "${btn.text}"`);
    });

    // ============================================================
    // SUMMARY
    // ============================================================
    console.log('\n' + '='.repeat(70));
    console.log('🎯 RECOMMENDATION:');
    console.log('='.repeat(70));
    
    const hasRadios = categories.radios.length >= 2;
    const hasButtons = categories.buttons.length >= 2;

    if (hasRadios) {
      console.log('\n✅ Radio buttons detected - METHOD 3 will be used');
      console.log('   Check the radio buttons analysis above');
      console.log('   If Index 0 is SELL/DOWN and Index 1 is BUY/UP');
      console.log('   Then the code is clicking the WRONG INDEX!');
    } else if (hasButtons) {
      console.log('\n✅ Regular buttons detected - METHOD 1 or 2 will be used');
      console.log('   Check button text matching above');
    }

    console.log('\n' + '='.repeat(70) + '\n');

  } catch (error) {
    console.error('❌ Diagnostic error:', error.message);
    console.error(error.stack);
  }
}

// Export for use in PuppeteerBotController
export default diagnoseButtonLayout;