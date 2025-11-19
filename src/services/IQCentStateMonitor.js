/**
 * IQCentStateMonitor.js
 * 
 * Detects when IQCent becomes unresponsive or stuck:
 * 1. Checks if UI elements are accessible
 * 2. Tries to read current prices/data
 * 3. Monitors for frozen dropdowns or stuck modals
 * 4. Detects network disconnection
 * 5. Checks if trade buttons are clickable
 */

export class IQCentStateMonitor {
  constructor(puppeteerPage, options = {}) {
    this.page = puppeteerPage;
    this.options = {
      healthCheckTimeout: options.healthCheckTimeout || 3000,
      priceUpdateThreshold: options.priceUpdateThreshold || 5000, // Alert if price doesn't update for 5s
      debug: options.debug || false,
    };

    this.lastHealthCheck = null;
    this.lastPriceUpdate = Date.now();
    this.lastKnownPrice = null;
    this.healthCheckHistory = [];
  }

  /**
   * Comprehensive health check
   * Returns overall status and specific issues
   * 🔧 FIXED: Added timeout protection to all checks to prevent hanging
   * 🔧 FIXED: Added timeout protection to all checks to prevent hanging
   */
  async checkHealth() {
    const startTime = Date.now();
    const issues = [];
    let status = 'HEALTHY';
    const maxCheckTimeout = 25000; // Max 25 seconds for entire check
    const maxCheckTimeout = 25000; // Max 25 seconds for entire check

    try {
      // 1. Check if page is still connected
      if (!this.page || this.page.isClosed?.()) {
        return {
          status: 'CRITICAL',
          issues: ['Page is closed or disconnected'],
          duration: Date.now() - startTime,
          timestamp: new Date().toISOString(),
        };
      }

      // Helper function to execute with timeout
      const withTimeout = async (promise, timeoutMs, name) => {
        try {
          return await Promise.race([
            promise,
            new Promise((_, reject) => 
              setTimeout(() => reject(new Error(`${name} timed out after ${timeoutMs}ms`)), timeoutMs)
            )
          ]);
        } catch (error) {
          this.log(`⚠️ ${name} failed: ${error.message}`);
          return null;
        }
      };

      // Helper function to execute with timeout
      const withTimeout = async (promise, timeoutMs, name) => {
        try {
          return await Promise.race([
            promise,
            new Promise((_, reject) => 
              setTimeout(() => reject(new Error(`${name} timed out after ${timeoutMs}ms`)), timeoutMs), 3000, 'Price update check')
            )
          ]);
        } catch (error) {
          this.log(`⚠️ ${name} failed: ${error.message}`);
          return null;
        }
      };

      // 2. Check if IQCent UI elements are visible and accessible
      const uiHealthy = await withTimeout(this.checkUIHealth(), 3000, 'UI health check'), 3000, 'Frozen UI check');
      if (!uiHealthy?.healthy) {
        issues.push(`UI not accessible: ${uiHealthy?.reason || 'Check timed out'}`);
        status = 'DEGRADED';
      }

      // 3. Check if prices are updating (not frozen)
      const pricesUpdating = await withTimeout(this.checkPriceUpdates(), 3000, 'Price update check'), 3000, 'Trade button check');
      if (!pricesUpdating?.updating) {
        issues.push(`Prices frozen: ${pricesUpdating?.reason || 'Check timed out'}`), 4000, 'Backend? connectivity check');
        status = 'DEGRADED';
      }

      // 4. Check for stuck/frozen dropdowns or modals
      const uiStuck = await withTimeout(this.checkForFrozenUI(), 3000, 'Frozen UI check');
      if (uiStuck?.frozen) {
        issues.push(`UI is frozen: ${uiStuck.frozenElement}`);
        status = status === 'HEALTHY' ? 'DEGRADED' : 'CRITICAL';
      }

      // 5. Check if trade buttons are responsive
      const buttonsResponsive = await withTimeout(this.checkTradeButtons(), 3000, 'Trade button check');
      if (!buttonsResponsive?.responsive) {
        issues.push(`Trade buttons not responsive: ${buttonsResponsive?.reason || 'Check timed out'}`);
        status = 'DEGRADED';
      }

      // 6. Check backend connectivity
      const backendConnected = await withTimeout(this.checkBackendConnectivity(), 4000, 'Backend connectivity check');
      if (!backendConnected?.connected) {
        issues.push(`Backend not responding: ${backendConnected?.reason || 'Check timed out'}`);
        status = 'CRITICAL';
      }

      this.lastHealthCheck = {
        status,
        issues,
        uiHealthy,
        pricesUpdating,
        uiStuck,
        buttonsResponsive,
        backendConnected,
        duration: Date.now() - startTime,
        timestamp: new Date().toISOString(),
      };

      this.healthCheckHistory.push(this.lastHealthCheck);
      if (this.healthCheckHistory.length > 50) {
        this.healthCheckHistory.shift();
      }

      return this.lastHealthCheck;
    } catch (error) {
      this.log(`⚠️ Health check error: ${error.message}`);
      return {
        status: 'ERROR',
        issues: [`Health check failed: ${error.message}`],
        error: error.message,
        duration: Date.now() - startTime,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Check if main UI elements are visible and accessible
   */
  async checkUIHealth() {
    try {
      const selectors = [
        // Main trading interface
        '[class*="trade-panel"]',
        '[class*="trading-interface"]',
        '.main-content',
        '#app',
        // Account section
        '[class*="account"]',
        '[class*="balance"]',
      ];

      for (const selector of selectors) {
        try {
          const element = await this.page.$(selector);
          if (element) {
            const visible = await element.evaluate(el => {
              const style = window.getComputedStyle(el);
              return style.display !== 'none' && style.visibility !== 'hidden';
            });

            if (visible) {
              this.log(`✅ UI element visible: ${selector}`);
              return { healthy: true, element: selector };
            }
          }
        } catch (e) {
          continue;
        }
      }

      return {
        healthy: false,
        reason: 'Main UI elements not found or hidden',
      };
    } catch (error) {
      return {
        healthy: false,
        reason: `UI check error: ${error.message}`,
      };
    }
  }

  /**
   * Check if prices are updating (detect frozen price data)
   */
  async checkPriceUpdates() {
    try {
      // Try to read current price
      const currentPrice = await this.getCurrentPrice();

      if (!currentPrice) {
        return {
          updating: false,
          reason: 'Could not read price from UI',
        };
      }

      // Check if price changed since last check
      if (this.lastKnownPrice !== null && this.lastKnownPrice === currentPrice) {
        const timeSinceUpdate = Date.now() - this.lastPriceUpdate;
        
        if (timeSinceUpdate > this.options.priceUpdateThreshold) {
          this.log(`⚠️ Price frozen for ${timeSinceUpdate}ms`);
          return {
            updating: false,
            reason: `Price hasn't changed for ${timeSinceUpdate}ms`,
            timeSinceUpdate,
            lastPrice: this.lastKnownPrice,
          };
        }
      } else {
        this.lastPriceUpdate = Date.now();
        this.lastKnownPrice = currentPrice;
      }

      return {
        updating: true,
        currentPrice,
        lastUpdate: Date.now() - this.lastPriceUpdate,
      };
    } catch (error) {
      return {
        updating: false,
        reason: `Price check error: ${error.message}`,
      };
    }
  }

  /**
   * Get current price from UI
   */
  async getCurrentPrice() {
    try {
      const selectors = [
        '[class*="current-price"]',
        '[class*="last-price"]',
        '[data-field="price"]',
        '.price',
      ];

      for (const selector of selectors) {
        try {
          const element = await this.page.$(selector);
          if (element) {
            const text = await element.evaluate(el => el.textContent);
            const price = parseFloat(text.replace(/[^0-9.]/g, ''));
            if (!isNaN(price)) return price;
          }
        } catch (e) {
          continue;
        }
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Detect if UI is frozen (stuck dropdowns, open modals, etc.)
   */
  async checkForFrozenUI() {
    try {
      // Check for open modals or dropdowns that might be blocking
      const frozenElements = await this.page.evaluate(() => {
        const issues = [];

        // Check for stuck modals
        const modals = document.querySelectorAll('[role="dialog"], .modal, [class*="modal"], [class*="popup"]');
        for (const modal of modals) {
          const style = window.getComputedStyle(modal);
          if (style.display !== 'none' && style.visibility !== 'hidden') {
            // Modal is open - check if it has a close button
            const closeBtn = modal.querySelector('[role="button"][aria-label*="close"], .close, .modal-close');
            if (!closeBtn) {
              issues.push(`Open modal without close button: ${modal.className}`);
            }
          }
        }

        // Check for stuck dropdowns
        const dropdowns = document.querySelectorAll('[role="listbox"], [class*="dropdown"], [class*="select"]');
        for (const dropdown of dropdowns) {
          const style = window.getComputedStyle(dropdown);
          if (style.display !== 'none' && style.visibility !== 'hidden') {
            // Check if it's been open too long (more than 10 seconds would be odd)
            const dataAttr = dropdown.getAttribute('data-open-time');
            if (dataAttr) {
              const openTime = parseInt(dataAttr);
              if (Date.now() - openTime > 10000) {
                issues.push(`Dropdown open for ${Date.now() - openTime}ms: ${dropdown.className}`);
              }
            }
          }
        }

        // Check for loading spinners that might be stuck
        const spinners = document.querySelectorAll('[class*="spinner"], [class*="loading"], [role="progressbar"]');
        for (const spinner of spinners) {
          const style = window.getComputedStyle(spinner);
          if (style.display !== 'none' && style.visibility !== 'hidden') {
            const dataAttr = spinner.getAttribute('data-load-time');
            if (dataAttr) {
              const loadTime = parseInt(dataAttr);
              if (Date.now() - loadTime > 15000) {
                issues.push(`Loading spinner stuck for ${Date.now() - loadTime}ms`);
              }
            }
          }
        }

        return issues;
      });

      if (frozenElements.length > 0) {
        return {
          frozen: true,
          frozenElement: frozenElements[0],
          allIssues: frozenElements,
        };
      }

      return { frozen: false };
    } catch (error) {
      return {
        frozen: false,
        checkError: error.message,
      };
    }
  }

  /**
   * Check if trade buttons are clickable and responsive
   */
  async checkTradeButtons() {
    try {
      const selectors = [
        '[class*="buy-button"]',
        '[class*="sell-button"]',
        'button[data-action="trade"]',
        'button:contains("BUY")',
        'button:contains("SELL")',
        '.trade-btn',
      ];

      for (const selector of selectors) {
        try {
          const element = await this.page.$(selector);
          if (element) {
            // With timeout to prevent hanging
      const timeoutMs = 3000;
      const checkPromise = element.evaluate(el => {
              const style = window.getComputedStyle(el);
              const isDisabled = el.disabled || el.getAttribute('disabled') !== null;
              const isHidden = style.display === 'none' || style.visibility === 'hidden';
              const isVisible = el.offsetParent !== null;
              return !isDisabled && !isHidden && isVisible;
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 2000);
          
            });

            if (isEnabled) {
              return { responsive: true, button: selector };
            }
          clearTimeout(timeoutId);
          }
        } catch (e) {
          continue;
        }
      }

      // Wrap with timeout
      const isConnected = await Promise.race([
        checkPromise,
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Backend connectivity check timeout')), timeoutMs)
        )
      ]);

      return {
        responsive: false,
        reason: 'No responsive trade buttons found',
      };
    } catch (error) {
      return {
        responsive: false,
        reason: `Button check error: ${error.message}`,
      };
    }
  }

  /**
   * Check if backend is responding (try simple API call)
   * 🔧 FIXED: Added timeout protection to prevent hanging
   */
  async checkBackendConnectivity() {
    try {
      // Try to make a simple request to IQCent backend via the browser
      // With timeout to prevent hanging
      const timeoutMs = 3000;
      const checkPromise = this.page.evaluate(async () => {
        try {
          // This varies based on IQCent's API - adjust based on your implementation
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 2000);
          
          const response = await fetch('/api/ping', { 
            method: 'GET',
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          return response.ok;
        } catch (e) {
          return false;
        }
      });

      // Wrap with timeout
      const isConnected = await Promise.race([
        checkPromise,
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Backend connectivity check timeout')), timeoutMs)
        )
      ]);

      if (isConnected) {
        return { connected: true };
      }

      return {
        connected: false,
        reason: 'Backend ping failed',
      };
    } catch (error) {
      return {
        connected: false,
        reason: `Connectivity check error: ${error.message}`,
      };
    }
  }

  /**
   * Detailed diagnostics - run all checks and return full report
   */
  async getDiagnostics() {
    const health = await this.checkHealth();
    
    return {
      health,
      history: this.healthCheckHistory,
      summary: this.getSummary(),
      recommendations: this.getRecommendations(health),
    };
  }

  /**
   * Get summary of health checks
   */
  getSummary() {
    if (this.healthCheckHistory.length === 0) {
      return { status: 'NO_DATA' };
    }

    const recent = this.healthCheckHistory.slice(-10);
    const healthy = recent.filter(h => h.status === 'HEALTHY').length;
    const degraded = recent.filter(h => h.status === 'DEGRADED').length;
    const critical = recent.filter(h => h.status === 'CRITICAL').length;

    return {
      totalChecks: this.healthCheckHistory.length,
      recentHealthy: healthy,
      recentDegraded: degraded,
      recentCritical: critical,
      trend: this.getTrend(),
    };
  }

  /**
   * Get trend: Improving, Stable, or Degrading
   */
  getTrend() {
    if (this.healthCheckHistory.length < 5) return 'INSUFFICIENT_DATA';

    const recent = this.healthCheckHistory.slice(-5);
    const older = this.healthCheckHistory.slice(-10, -5);

    const recentScore = recent.filter(h => h.status === 'HEALTHY').length;
    const olderScore = older.filter(h => h.status === 'HEALTHY').length;

    if (recentScore > olderScore) return 'IMPROVING';
    if (recentScore < olderScore) return 'DEGRADING';
    return 'STABLE';
  }

  /**
   * Get recommendations based on health status
   */
  getRecommendations(health) {
    const recommendations = [];

    if (health.status === 'CRITICAL') {
      recommendations.push('🔴 CRITICAL: Trigger emergency page refresh');
    }

    if (health.issues.length > 0) {
      if (health.issues.some(i => i.includes('UI'))) {
        recommendations.push('💡 Try: Refresh page or wait for UI to load');
      }
      if (health.issues.some(i => i.includes('Price'))) {
        recommendations.push('💡 Try: Check network connection or refresh price feed');
      }
      if (health.issues.some(i => i.includes('frozen'))) {
        recommendations.push('💡 Try: Click close button or refresh page');
      }
      if (health.issues.some(i => i.includes('Backend'))) {
        recommendations.push('💡 Try: Check backend service or network connectivity');
      }
    }

    return recommendations;
  }

  /**
   * Helper: logging
   */
  log(message, data = null) {
    if (this.options.debug) {
      if (data) {
        console.log(`[IQCentStateMonitor] ${message}`, data);
      } else {
        console.log(`[IQCentStateMonitor] ${message}`);
      }
    }
  }

  /**
   * Get last health check result
   */
  getLastHealthCheck() {
    return this.lastHealthCheck;
  }

  /**
   * Is IQCent healthy? (quick check)
   */
  isHealthy() {
    return this.lastHealthCheck?.status === 'HEALTHY';
  }

  /**
   * Is IQCent critical? (needs immediate action)
   */
  isCritical() {
    return this.lastHealthCheck?.status === 'CRITICAL';
  }
}

export default IQCentStateMonitor;