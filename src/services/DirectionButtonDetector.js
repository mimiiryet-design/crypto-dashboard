/**
 * Direction Button Detector for IQCent
 * 
 * PROBLEM: Bot tries to click BUY/CALL button but:
 * - Cannot find "CALL" button (looks for "BUY"/"UP" instead)
 * - Falls back to position or color selection
 * - Sometimes clicks TIME button by mistake
 * - Result: SELL/DOWN works, but BUY/CALL fails
 * 
 * SOLUTION: During warmup (first 60 seconds), detect:
 * 1. Where CALL button actually is
 * 2. Where PUT button actually is
 * 3. Store selectors for future trades
 * 4. Skip TIME buttons to avoid confusion
 * 
 * This enables the bot to learn the platform in 60 seconds!
 */

export class DirectionButtonDetector {
  constructor() {
    this.detectionResults = {
      callButtonFound: null,
      callButtonText: null,
      callButtonSelector: null,
      callButtonClasses: null,
      callButtonPosition: null,
      
      putButtonFound: null,
      putButtonText: null,
      putButtonSelector: null,
      putButtonClasses: null,
      putButtonPosition: null,
      
      detectionTime: null,
      allButtons: [],
      nonTradeButtons: [],
      timestamp: null,
    };
  }

  /**
   * Detect both CALL and PUT buttons during warmup
   * Non-destructive - just finds and logs buttons, doesn't click them
   * 
   * Returns: { success: boolean, callButton, putButton, results }
   */
  async detectDirectionButtons() {
    console.log('\n🎯 [DirectionDetector] Starting CALL/PUT button detection...');
    const startTime = Date.now();
    
    try {
      // Collect all buttons
      const allButtons = Array.from(document.querySelectorAll('button, [role="button"]'));
      console.log(`[DirectionDetector] Found ${allButtons.length} buttons on page`);
      
      // Categorize buttons
      for (const btn of allButtons) {
        const text = btn.textContent?.trim() || '(empty)';
        const classes = btn.className || '';
        const style = window.getComputedStyle(btn);
        const color = style.backgroundColor || style.color;
        
        const buttonInfo = { text, classes, color };
        
        // Identify button type
        if (this.isCallButton(btn)) {
          this.detectionResults.callButtonFound = btn;
          this.detectionResults.callButtonText = text;
          this.detectionResults.callButtonSelector = this.getSelector(btn);
          this.detectionResults.callButtonClasses = classes;
          this.detectionResults.callButtonPosition = this.getPosition(btn);
          console.log(`✅ [DirectionDetector] Found CALL button: "${text}" (selector: ${this.detectionResults.callButtonSelector})`);
        } 
        else if (this.isPutButton(btn)) {
          this.detectionResults.putButtonFound = btn;
          this.detectionResults.putButtonText = text;
          this.detectionResults.putButtonSelector = this.getSelector(btn);
          this.detectionResults.putButtonClasses = classes;
          this.detectionResults.putButtonPosition = this.getPosition(btn);
          console.log(`✅ [DirectionDetector] Found PUT button: "${text}" (selector: ${this.detectionResults.putButtonSelector})`);
        } 
        else if (!this.isNonTradeButton(btn)) {
          this.detectionResults.allButtons.push(buttonInfo);
        } else {
          this.detectionResults.nonTradeButtons.push({ text, reason: 'time/duration' });
        }
      }
      
      // Verify both buttons found
      if (!this.detectionResults.callButtonFound) {
        console.warn('[DirectionDetector] ⚠️  CALL button not found');
      }
      if (!this.detectionResults.putButtonFound) {
        console.warn('[DirectionDetector] ⚠️  PUT button not found');
      }
      
      // Store timestamp
      this.detectionResults.timestamp = Date.now();
      this.detectionResults.detectionTime = Date.now() - startTime;
      
      console.log(`[DirectionDetector] Detection complete in ${this.detectionResults.detectionTime}ms`);
      
      // Return success if at least one button found (should have both, but at least one is progress)
      const success = !!this.detectionResults.callButtonFound && !!this.detectionResults.putButtonFound;
      
      return {
        success,
        callButton: this.detectionResults.callButtonFound,
        putButton: this.detectionResults.putButtonFound,
        results: this.detectionResults
      };
      
    } catch (error) {
      console.error('[DirectionDetector] Error detecting buttons:', error);
      this.detectionResults.timestamp = Date.now();
      return { success: false, error: error.message, results: this.detectionResults };
    }
  }

  /**
   * Check if button is a CALL button
   */
  isCallButton(btn) {
    const text = (btn.textContent?.toUpperCase() || '').trim();
    const ariaLabel = (btn.getAttribute('aria-label')?.toUpperCase() || '').trim();
    
    // Exact match CALL first
    if (text === 'CALL' || ariaLabel === 'CALL') return true;
    
    // Also check for BUY/UP in case of mixed terminology
    if (text === 'BUY' || text === 'UP') {
      // Make sure it's not the PUT/SELL button
      if (!text.includes('DOWN') && !text.includes('SELL') && !text.includes('PUT')) {
        return true;
      }
    }
    
    // Green-colored, short text button (typical for buy)
    const style = window.getComputedStyle(btn);
    const bgColor = style.backgroundColor || '';
    const textLen = text.length;
    
    if (bgColor.includes('rgb') && (bgColor.includes('0, 128, 0') || bgColor.includes('green'))) {
      if (textLen > 0 && textLen < 30 && !this.isNonTradeButton(btn)) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * Check if button is a PUT button
   */
  isPutButton(btn) {
    const text = (btn.textContent?.toUpperCase() || '').trim();
    const ariaLabel = (btn.getAttribute('aria-label')?.toUpperCase() || '').trim();
    
    // Exact match PUT first
    if (text === 'PUT' || ariaLabel === 'PUT') return true;
    
    // Also check for SELL/DOWN
    if (text === 'SELL' || text === 'DOWN') {
      // Make sure it's not the CALL/BUY button
      if (!text.includes('UP') && !text.includes('BUY') && !text.includes('CALL')) {
        return true;
      }
    }
    
    // Red-colored, short text button (typical for sell)
    const style = window.getComputedStyle(btn);
    const bgColor = style.backgroundColor || '';
    const textLen = text.length;
    
    if (bgColor.includes('rgb') && (bgColor.includes('255, 0, 0') || bgColor.includes('red'))) {
      if (textLen > 0 && textLen < 30 && !this.isNonTradeButton(btn)) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * Check if button is NOT a trade button (TIME, DURATION, etc.)
   */
  isNonTradeButton(btn) {
    const text = (btn.textContent?.toUpperCase() || '').trim();
    return text.match(/TIME|DURATION|EXPIRY|MINUTES|SECONDS|HOURS|MIN|SEC|CLOSE|CANCEL|SUBMIT/) !== null;
  }

  /**
   * Generate CSS selector for element
   */
  getSelector(element) {
    // Try ID first
    if (element.id) return `#${element.id}`;
    
    // Try class
    if (element.className) {
      const classes = element.className.split(' ').filter(c => c && !c.startsWith('ng-'));
      if (classes.length > 0) return `.${classes.join('.')}`;
    }
    
    // Try text content
    const text = element.textContent?.trim().substring(0, 20);
    if (text) return `button:contains("${text}")`;
    
    // Fallback to tag
    return element.tagName.toLowerCase();
  }

  /**
   * Get position of element on page
   */
  getPosition(element) {
    const rect = element.getBoundingClientRect();
    return {
      top: Math.round(rect.top),
      left: Math.round(rect.left),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      visible: rect.top > 0 && rect.left > 0
    };
  }

  /**
   * Export detection results for learning storage
   */
  getDetectionData() {
    return {
      buttonDetection: {
        callButton: {
          text: this.detectionResults.callButtonText,
          selector: this.detectionResults.callButtonSelector,
          classes: this.detectionResults.callButtonClasses,
          position: this.detectionResults.callButtonPosition,
          found: !!this.detectionResults.callButtonFound,
        },
        putButton: {
          text: this.detectionResults.putButtonText,
          selector: this.detectionResults.putButtonSelector,
          classes: this.detectionResults.putButtonClasses,
          position: this.detectionResults.putButtonPosition,
          found: !!this.detectionResults.putButtonFound,
        },
        detectedAt: this.detectionResults.timestamp,
        detectionTimeMs: this.detectionResults.detectionTime,
        totalButtonsScanned: this.detectionResults.allButtons.length + this.detectionResults.nonTradeButtons.length,
      }
    };
  }
}

export default DirectionButtonDetector;