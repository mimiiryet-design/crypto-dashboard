/**
 * SmartPageRefresh.js
 * 
 * Refreshes the IQCent page WITHOUT full restart:
 * - Keeps browser session and cookies
 * - Preserves auth tokens
 * - Reloads UI elements
 * - Waits for page to stabilize
 * - Closes stuck dropdowns/modals
 */

export class SmartPageRefresh {
  constructor(puppeteerPage, options = {}) {
    this.page = puppeteerPage;
    this.options = {
      refreshTimeout: options.refreshTimeout || 10000, // Wait max 10s for page to load
      stabilizationTime: options.stabilizationTime || 2000, // Wait 2s for things to settle
      closeStuckModals: options.closeStuckModals !== false, // Default true
      debug: options.debug || false,
    };
  }

  /**
   * Smart page refresh - light refresh without full navigation
   * This uses F5 which reloads the page but keeps session
   */
  async refreshPage() {
    this.log('🔄 Starting smart page refresh...');

    try {
      const startTime = Date.now();

      // Step 1: Close any stuck dropdowns/modals if configured
      if (this.options.closeStuckModals) {
        await this.closeStuckUIElements();
      }

      // Step 2: Send F5 refresh command (reload page)
      this.log('📝 Sending F5 refresh command');
      await this.page.keyboard.press('F5');

      // Step 3: Wait for page to start reloading
      await this.page.waitForNavigation({ 
        waitUntil: 'networkidle2',
        timeout: this.options.refreshTimeout,
      }).catch(error => {
        // Navigation timeout is OK - page might still load
        this.log(`⚠️ Navigation wait timeout (OK): ${error.message}`);
      });

      // Step 4: Wait for main content to reappear
      await this.waitForPageStabilization();

      // Step 5: Verify page loaded correctly
      const pageHealthy = await this.verifyPageLoaded();

      const duration = Date.now() - startTime;
      this.log(`✅ Page refresh completed in ${duration}ms`);

      return {
        success: true,
        duration,
        healthy: pageHealthy,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.log(`❌ Page refresh failed: ${error.message}`);
      return {
        success: false,
        error: error.message,
        duration: 0,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Alternative: Soft reload using page.reload() instead of F5
   * More controlled but might not fully clear stuck states
   */
  async softReload() {
    this.log('🔄 Starting soft page reload...');

    try {
      const startTime = Date.now();

      await this.page.reload({
        waitUntil: 'networkidle2',
        timeout: this.options.refreshTimeout,
      });

      await this.waitForPageStabilization();
      const pageHealthy = await this.verifyPageLoaded();

      const duration = Date.now() - startTime;
      this.log(`✅ Soft reload completed in ${duration}ms`);

      return {
        success: true,
        duration,
        healthy: pageHealthy,
      };
    } catch (error) {
      this.log(`❌ Soft reload failed: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Hard page refresh - clears cache too
   * Use when soft refresh doesn't work
   */
  async hardRefresh() {
    this.log('🔄 Starting hard page refresh (Ctrl+Shift+R)...');

    try {
      const startTime = Date.now();

      // Ctrl+Shift+R = hard refresh
      await this.page.keyboard.down('Control');
      await this.page.keyboard.down('Shift');
      await this.page.keyboard.press('R');
      await this.page.keyboard.up('Shift');
      await this.page.keyboard.up('Control');

      // Wait for navigation
      await this.page.waitForNavigation({
        waitUntil: 'networkidle2',
        timeout: this.options.refreshTimeout,
      }).catch(() => {
        // Timeout is OK
      });

      await this.waitForPageStabilization();
      const pageHealthy = await this.verifyPageLoaded();

      const duration = Date.now() - startTime;
      this.log(`✅ Hard refresh completed in ${duration}ms`);

      return {
        success: true,
        duration,
        healthy: pageHealthy,
      };
    } catch (error) {
      this.log(`❌ Hard refresh failed: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Close any stuck dropdowns, modals, or popups
   */
  async closeStuckUIElements() {
    try {
      this.log('🔍 Looking for stuck UI elements to close...');

      await this.page.evaluate(() => {
        // Close any open dropdowns
        const dropdowns = document.querySelectorAll('[role="listbox"], [class*="dropdown"], [class*="menu"]');
        for (const dropdown of dropdowns) {
          const style = window.getComputedStyle(dropdown);
          if (style.display !== 'none') {
            dropdown.style.display = 'none';
          }
        }

        // Close any open modals
        const modals = document.querySelectorAll('[role="dialog"], .modal, [class*="modal"]');
        for (const modal of modals) {
          // Try close button first
          const closeBtn = modal.querySelector('[aria-label*="close"], .close, .btn-close');
          if (closeBtn) {
            closeBtn.click();
          } else {
            // Hide modal if no close button found
            modal.style.display = 'none';
          }
        }

        // Remove overlay/backdrop
        const overlays = document.querySelectorAll('[class*="overlay"], [class*="backdrop"], [class*="modal-backdrop"]');
        for (const overlay of overlays) {
          overlay.style.display = 'none';
        }

        this.log('✅ Closed stuck UI elements');
      });
    } catch (error) {
      this.log(`⚠️ Error closing UI elements: ${error.message}`);
    }
  }

  /**
   * Wait for page to stabilize after refresh
   */
  async waitForPageStabilization() {
    this.log('⏳ Waiting for page to stabilize...');

    try {
      // Wait for main content to become visible
      const selectors = [
        '[class*="trade-panel"]',
        '[class*="trading-interface"]',
        '.main-content',
        '#app',
      ];

      let found = false;
      for (const selector of selectors) {
        try {
          await this.page.waitForSelector(selector, { 
            timeout: 5000,
            visible: true,
          });
          this.log(`✅ Found main content: ${selector}`);
          found = true;
          break;
        } catch (e) {
          continue;
        }
      }

      if (!found) {
        this.log('⚠️ Main content not found, continuing anyway');
      }

      // Wait additional time for elements to settle
      await this.sleep(this.options.stabilizationTime);

      // Check if any essential elements loaded
      const essentialLoaded = await this.page.evaluate(() => {
        return document.body.children.length > 0 && document.readyState === 'complete';
      });

      if (essentialLoaded) {
        this.log('✅ Page stabilized');
      }

      return essentialLoaded;
    } catch (error) {
      this.log(`⚠️ Stabilization check error: ${error.message}`);
      return false;
    }
  }

  /**
   * Verify page loaded correctly
   */
  async verifyPageLoaded() {
    try {
      const pageState = await this.page.evaluate(() => {
        return {
          title: document.title,
          readyState: document.readyState,
          bodyChildrenCount: document.body.children.length,
          hasMainContent: !!document.querySelector('main, [role="main"], .main-content'),
        };
      });

      this.log(`📊 Page state:`, pageState);

      return pageState.readyState === 'complete' && pageState.bodyChildrenCount > 0;
    } catch (error) {
      this.log(`⚠️ Error verifying page: ${error.message}`);
      return false;
    }
  }

  /**
   * Refresh and wait for specific content to be ready
   */
  async refreshUntilReady(readinessCheck, maxAttempts = 3) {
    this.log(`🔄 Refreshing until ready (max ${maxAttempts} attempts)...`);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      this.log(`📍 Attempt ${attempt}/${maxAttempts}`);

      const result = await this.refreshPage();
      if (!result.success) {
        this.log(`❌ Refresh failed on attempt ${attempt}`);
        continue;
      }

      // Check readiness
      try {
        const ready = await readinessCheck();
        if (ready) {
          this.log(`✅ Page is ready after ${attempt} attempt(s)`);
          return { success: true, attempts: attempt };
        }
      } catch (error) {
        this.log(`⚠️ Readiness check error: ${error.message}`);
      }
    }

    this.log(`❌ Page not ready after ${maxAttempts} attempts`);
    return { success: false, attempts: maxAttempts };
  }

  /**
   * Get page refresh recommendations based on issue
   */
  getRefreshRecommendation(issue) {
    const recommendations = {
      'frozen_dropdown': 'Use softReload() - usually enough for UI issues',
      'stuck_modal': 'Use softReload() - will close modal',
      'price_frozen': 'Use hardRefresh() - need to clear cache',
      'backend_unresponsive': 'Use hardRefresh() - full page reset recommended',
      'general': 'Use refreshPage() - F5 with session preservation',
    };

    return recommendations[issue] || recommendations['general'];
  }

  /**
   * Helper: sleep
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Helper: logging
   */
  log(message, data = null) {
    if (this.options.debug) {
      if (data) {
        console.log(`[SmartPageRefresh] ${message}`, data);
      } else {
        console.log(`[SmartPageRefresh] ${message}`);
      }
    }
  }
}

export default SmartPageRefresh;