/**
 * IQCent Balance Scraper Service
 * Scrapes real-time account balance from IQCent trading portal
 * Uses Puppeteer to extract balance via DOM selectors
 */

export class IQCentBalanceScraper {
  constructor() {
    this.lastBalance = 0;
    this.lastScrapedAt = null;
    this.scrapedCount = 0;
    this.errorCount = 0;
    this.debug = false;
    
    // IQCent DOM selectors - balance display elements
    this.selectors = {
      balanceDisplay: [
        '[data-test-id="account-balance"]',
        '[class*="balance"]',
        '[class*="Balance"]',
        'span[class*="balance"]',
        '[data-balance]',
        '.account-balance',
        '.Balance',
      ],
      accountValue: [
        '[class*="account-value"]',
        '[class*="AccountValue"]',
        '[data-value]',
      ],
      currencySymbol: ['$', '£', '€', '¥'],
    };
    
    // Fallback page selectors
    this.debugSelectors = {
      topBar: '[class*="top"]',
      navbar: 'nav',
      header: 'header',
    };
  }

  /**
   * Set debug mode
   */
  setDebug(debug) {
    this.debug = debug;
  }

  /**
   * Extract balance from DOM element text
   */
  parseBalanceText(text) {
    if (!text) return null;
    
    // Remove common currency symbols and text
    let cleaned = text
      .replace(/[$£€¥]/g, '')
      .replace(/,/g, '')
      .replace(/\s+/g, '')
      .match(/[\d.]+/);
    
    if (!cleaned) return null;
    
    const balance = parseFloat(cleaned[0]);
    return isNaN(balance) ? null : balance;
  }

  /**
   * Scrape balance from IQCent page using Puppeteer
   * Should be called from backend PuppeteerBotController
   */
  async scrapeBalance(page) {
    try {
      if (!page) {
        throw new Error('Page not provided to scraper');
      }

      let balance = null;

      // Try primary selectors first
      for (const selector of this.selectors.balanceDisplay) {
        try {
          const element = await page.$(selector);
          if (element) {
            const text = await page.evaluate(el => el.textContent, element);
            balance = this.parseBalanceText(text);
            if (balance !== null) {
              if (this.debug) {
                console.log(`[BalanceScraper] Found balance via selector "${selector}": $${balance.toFixed(2)}`);
              }
              break;
            }
          }
        } catch (e) {
          // Selector failed, try next
        }
      }

      // Fallback: extract from all text on page and find largest number
      if (balance === null) {
        balance = await this.scrapeBalanceFromPageText(page);
      }

      if (balance === null) {
        throw new Error('Could not extract balance from IQCent page');
      }

      this.lastBalance = balance;
      this.lastScrapedAt = new Date();
      this.scrapedCount++;

      if (this.debug) {
        console.log(`[BalanceScraper] ✅ Balance scraped: $${balance.toFixed(2)}`);
      }

      return {
        balance: balance,
        timestamp: this.lastScrapedAt,
        scrapedCount: this.scrapedCount,
        success: true
      };

    } catch (error) {
      this.errorCount++;
      console.error(`[BalanceScraper] ❌ Error scraping balance:`, error.message);
      return {
        balance: this.lastBalance,
        timestamp: null,
        error: error.message,
        errorCount: this.errorCount,
        success: false
      };
    }
  }

  /**
   * Fallback: Scrape balance from all page text
   * Extracts all numbers and returns largest as likely balance
   */
  async scrapeBalanceFromPageText(page) {
    try {
      const text = await page.evaluate(() => {
        return document.body.innerText;
      });

      // Find all numbers in text
      const numbers = text.match(/\d+(\.\d{1,2})?/g) || [];
      
      if (numbers.length === 0) return null;

      // Convert to floats and filter reasonable account values
      const values = numbers
        .map(n => parseFloat(n))
        .filter(n => n > 10 && n < 1000000); // Reasonable account balance range

      if (values.length === 0) return null;

      // Return the median value (likely to be account balance)
      values.sort((a, b) => a - b);
      const median = values[Math.floor(values.length / 2)];

      if (this.debug) {
        console.log(`[BalanceScraper] Using fallback method, extracted balance: $${median.toFixed(2)}`);
      }

      return median;

    } catch (error) {
      console.error('[BalanceScraper] Fallback extraction failed:', error.message);
      return null;
    }
  }

  /**
   * Scrape balance repeatedly at intervals
   */
  async startAutoScraping(page, intervalSeconds = 30, callback = null) {
    if (!page) {
      throw new Error('Page required for auto-scraping');
    }

    const interval = intervalSeconds * 1000;
    let scrapeInterval = null;

    const performScrape = async () => {
      const result = await this.scrapeBalance(page);
      if (callback && typeof callback === 'function') {
        callback(result);
      }
    };

    // Initial scrape
    await performScrape();

    // Start interval
    scrapeInterval = setInterval(performScrape, interval);

    // Return function to stop scraping
    return () => {
      if (scrapeInterval) {
        clearInterval(scrapeInterval);
        if (this.debug) {
          console.log('[BalanceScraper] Auto-scraping stopped');
        }
      }
    };
  }

  /**
   * Wait for balance to change
   * 🔧 FIXED: Added adaptive backoff to prevent busy-waiting
   * 🔧 FIXED: Added adaptive backoff to prevent busy-waiting
   */
  async waitForBalanceChange(page, maxWaitMs = 60000) {
    try {
      const startBalance = this.lastBalance;
      const startTime = Date.now();
      let checkInterval = 1000; // Start with 1 second
      const maxCheckInterval = 5000; // Start with 1 second
      const maxCheckInterval = 5000; // Cap at 5 seconds
      let attempts = 0;
      const maxAttempts = Math.ceil(maxWaitMs / checkInterval); // Safety limit

      while (Date.now() - startTime < maxWaitMs && attempts < maxAttempts) {
        attempts++;Cap at 5 seconds
      let attempts = 0;
      const maxAttempts = Math.ceil(maxWaitMs / checkInterval); // Safety limit

      while (Date.now() - startTime < maxWaitMs && attempts < maxAttempts) {
        attempts++;
        const result = await this.scrapeBalance(page);
        
        if (result.success && result.balance !== startBalance) {
          const change = result.balance - startBalance;
          if (this.debug) {
            console.log(`[BalanceScraper] Balance changed after ${attempts} attempts: $${startBalance} → $${result.balance} (${change > 0 ? '+' : ''}${change.toFixed(2)})`);
          }// Exponential backoff: increase wait time by 20% each attempt
        checkInterval = Math.min(checkInterval * 1.2, maxCheckInterval);
        await new Promise(resolve => setTimeout(resolve, checkInterval));
      }

      if (attempts >= maxAttempts) {
        throw new Error(`Balance check timeout after ${attempts} attempts`);
      }
          return {
            oldBalance: startBalance,
            newBalance: result.balance,
            change: change,
            changePercent: (change / startBalance * 100).toFixed(2),
            timestamp: result.timestamp
          };
        }

        // Exponential backoff: increase wait time by 20% each attempt
        checkInterval = Math.min(checkInterval * 1.2, maxCheckInterval);
        await new Promise(resolve => setTimeout(resolve, checkInterval));
      }

      if (attempts >= maxAttempts) {
        throw new Error(`Balance check timeout after ${attempts} attempts`);
      }
      throw new Error(`Balance did not change within ${maxWaitMs}ms`);

    } catch (error) {
      console.error('[BalanceScraper] Error waiting for balance change:', error.message);
      return null;
    }
  }

  /**
   * Scrape multiple account types (demo/real)
   */
  async scrapeMultipleAccounts(page, accountSelectors) {
    const accounts = {};

    for (const [accountName, selector] of Object.entries(accountSelectors)) {
      try {
        const element = await page.$(selector);
        if (element) {
          const text = await page.evaluate(el => el.textContent, element);
          const balance = this.parseBalanceText(text);
          if (balance !== null) {
            accounts[accountName] = balance;
          }
        }
      } catch (e) {
        console.warn(`[BalanceScraper] Could not scrape ${accountName}:`, e.message);
      }
    }

    return accounts;
  }

  /**
   * Get scraper statistics
   */
  getStats() {
    return {
      lastBalance: this.lastBalance,
      lastScrapedAt: this.lastScrapedAt,
      totalScraped: this.scrapedCount,
      totalErrors: this.errorCount,
      successRate: this.scrapedCount > 0 
        ? ((this.scrapedCount / (this.scrapedCount + this.errorCount)) * 100).toFixed(1)
        : 0
    };
  }

  /**
   * Reset scraper
   */
  reset() {
    this.lastBalance = 0;
    this.lastScrapedAt = null;
    this.scrapedCount = 0;
    this.errorCount = 0;
    if (this.debug) {
      console.log('[BalanceScraper] Reset');
    }
  }
}

export default IQCentBalanceScraper;