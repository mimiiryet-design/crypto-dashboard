/**
 * TradeExecutionValidator.js
 * 
 * Verifies that trades actually executed on IQCent by checking:
 * 1. If the trade appears in pending trades list
 * 2. If the trade status changes from pending to active/closed
 * 3. If account balance/position changed as expected
 * 
 * Detects "phantom trades" - API says OK but trade never actually happened
 */

export class TradeExecutionValidator {
  constructor(puppeteerPage, options = {}) {
    this.page = puppeteerPage;
    this.options = {
      verificationTimeout: options.verificationTimeout || 5000, // Wait 5s for trade to appear
      checkInterval: options.checkInterval || 500, // Check every 500ms
      maxRetries: options.maxRetries || 3,
      debug: options.debug || false,
    };
    this.lastPendingTrades = [];
  }

  /**
   * Main verification: Check if trade executed by looking for it in pending trades
   */
  async verifyTradeExecution(expectedSymbol, expectedDirection, expectedAmount, timeoutMs = null) {
    const timeout = timeoutMs || this.options.verificationTimeout;
    const startTime = Date.now();
    const checkInterval = this.options.checkInterval;

    this.log(`🔍 Verifying trade: ${expectedDirection} ${expectedAmount} ${expectedSymbol}`);

    try {
      // Get initial pending trades BEFORE verification starts
      const initialTrades = await this.getPendingTrades();
      this.log(`📊 Initial pending trades: ${initialTrades.length}`, initialTrades);

      // Poll for the trade to appear
      while (Date.now() - startTime < timeout) {
        const currentTrades = await this.getPendingTrades();
        
        // Look for NEW trade that matches our expectations
        const newTrade = this.findMatchingTrade(
          currentTrades,
          initialTrades,
          expectedSymbol,
          expectedDirection,
          expectedAmount
        );

        if (newTrade) {
          this.log(`✅ TRADE EXECUTED: ${newTrade.id}`, {
            symbol: newTrade.symbol,
            direction: newTrade.direction,
            amount: newTrade.amount,
            status: newTrade.status,
            timestamp: newTrade.timestamp,
          });

          return {
            executed: true,
            tradeId: newTrade.id,
            trade: newTrade,
            reason: 'Trade appeared in pending list',
            verificationTime: Date.now() - startTime,
          };
        }

        // Wait before next check
        await this.sleep(checkInterval);
      }

      // Timeout reached - trade did not appear
      this.log(`❌ PHANTOM TRADE DETECTED: Trade did not appear in pending list after ${timeout}ms`);
      
      return {
        executed: false,
        tradeId: null,
        trade: null,
        reason: `Trade not found in pending list after ${timeout}ms`,
        verificationTime: Date.now() - startTime,
        possibleReasons: [
          'IQCent backend failed silently',
          'Trade was rejected but API returned 200',
          'UI failed to update with pending trade',
          'Connection to IQCent lost mid-request',
        ],
      };
    } catch (error) {
      this.log(`⚠️ Verification error: ${error.message}`);
      return {
        executed: false,
        tradeId: null,
        trade: null,
        reason: `Verification error: ${error.message}`,
        error: error.message,
        verificationTime: Date.now() - startTime,
      };
    }
  }

  /**
   * Extract pending trades from IQCent UI using Puppeteer
   * Looks for the pending trades table/list in the IQCent interface
   */
  async getPendingTrades() {
    try {
      // Try multiple selectors - IQCent's UI can vary
      const tradeSelectors = [
        // Common IQCent pending trades selectors
        'tr[data-trade-id]',
        '.pending-trade-row',
        '[class*="pending"][class*="trade"]',
        '.active-trade',
        'table tbody tr',
      ];

      let trades = [];

      for (const selector of tradeSelectors) {
        try {
          const elements = await this.page.$$(selector);
          
          if (elements.length > 0) {
            this.log(`📍 Found ${elements.length} elements with selector: ${selector}`);
            
            for (const el of elements) {
              const trade = await this.extractTradeFromElement(el);
              if (trade && this.isValidTrade(trade)) {
                trades.push(trade);
              }
            }

            if (trades.length > 0) break;
          }
        } catch (e) {
          // Try next selector
          continue;
        }
      }

      this.lastPendingTrades = trades;
      return trades;
    } catch (error) {
      this.log(`⚠️ Error extracting pending trades: ${error.message}`);
      return [];
    }
  }

  /**
   * Extract trade data from a DOM element
   */
  async extractTradeFromElement(element) {
    try {
      // Try to get text content and parse
      const text = await element.evaluate(el => el.innerText);
      const html = await element.evaluate(el => el.innerHTML);

      // Extract common trade info from text
      const trade = {
        element: element,
        rawText: text,
        rawHtml: html,
        timestamp: Date.now(),
      };

      // Try to extract structured data
      const tradeData = await element.evaluate(el => {
        const getAttr = (selector, attr = 'textContent') => {
          const found = el.querySelector(selector);
          return found ? (attr === 'text' ? found.textContent.trim() : found.getAttribute(attr)) : null;
        };

        return {
          id: el.getAttribute('data-trade-id') || el.id || null,
          symbol: getAttr('[data-field="symbol"]', 'text') || getAttr('.symbol', 'text'),
          direction: getAttr('[data-field="direction"]', 'text') || getAttr('.direction', 'text'),
          amount: getAttr('[data-field="amount"]', 'text') || getAttr('.amount', 'text'),
          status: getAttr('[data-field="status"]', 'text') || getAttr('.status', 'text'),
          entryPrice: getAttr('[data-field="entry"]', 'text') || getAttr('.entry-price', 'text'),
          currentPrice: getAttr('[data-field="current"]', 'text') || getAttr('.current-price', 'text'),
        };
      });

      return { ...trade, ...tradeData };
    } catch (error) {
      return null;
    }
  }

  /**
   * Check if extracted trade has minimum required fields
   */
  isValidTrade(trade) {
    return trade && (
      trade.symbol || 
      trade.direction || 
      trade.amount ||
      trade.rawText?.length > 0
    );
  }

  /**
   * Find if a trade matching our expectations exists
   * Compares new trades with initial trades to find the new one
   */
  findMatchingTrade(currentTrades, initialTrades, symbol, direction, amount) {
    // Find trades that exist in current but not in initial (new trades)
    for (const current of currentTrades) {
      const foundInInitial = initialTrades.some(initial => 
        this.tradesMatch(current, initial)
      );

      if (!foundInInitial) {
        // This is a new trade - check if it matches our expectations
        if (this.tradeMatches(current, symbol, direction, amount)) {
          return current;
        }
      }
    }

    return null;
  }

  /**
   * Check if two trades are the same (by ID or content)
   */
  tradesMatch(trade1, trade2) {
    if (trade1.id && trade2.id) return trade1.id === trade2.id;
    if (trade1.rawText && trade2.rawText) return trade1.rawText === trade2.rawText;
    return false;
  }

  /**
   * Check if trade matches expected symbol/direction/amount
   */
  tradeMatches(trade, expectedSymbol, expectedDirection, expectedAmount) {
    const text = (trade.rawText || '').toUpperCase();
    
    // Flexible matching - allow partial matches
    const symbolMatch = !expectedSymbol || text.includes(expectedSymbol.toUpperCase());
    const directionMatch = !expectedDirection || text.includes(expectedDirection.toUpperCase());
    
    // Amount matching (allow close values, within 10%)
    let amountMatch = true;
    if (expectedAmount && trade.amount) {
      const expectedVal = parseFloat(expectedAmount);
      const tradeVal = parseFloat(trade.amount);
      amountMatch = Math.abs(expectedVal - tradeVal) / expectedVal < 0.1;
    }

    return symbolMatch && directionMatch && amountMatch;
  }

  /**
   * Check if account balance/position changed (confirms trade executed)
   */
  async verifyAccountChange(beforeBalance, beforePositions) {
    try {
      const afterBalance = await this.getAccountBalance();
      const afterPositions = await this.getOpenPositions();

      const balanceChanged = beforeBalance !== afterBalance;
      const positionsChanged = !this.positionsAreEqual(beforePositions, afterPositions);

      return {
        balanceChanged,
        positionsChanged,
        beforeBalance,
        afterBalance,
        beforePositions,
        afterPositions,
        confirmed: balanceChanged || positionsChanged,
      };
    } catch (error) {
      this.log(`⚠️ Error verifying account change: ${error.message}`);
      return { confirmed: false, error: error.message };
    }
  }

  /**
   * Try to read account balance from UI
   */
  async getAccountBalance() {
    try {
      const selectors = [
        '[data-field="balance"]',
        '.account-balance',
        '[class*="balance"]',
      ];

      for (const selector of selectors) {
        const element = await this.page.$(selector);
        if (element) {
          const text = await element.evaluate(el => el.textContent);
          const match = text.match(/[\d,]+\.?\d*/);
          if (match) return parseFloat(match[0].replace(/,/g, ''));
        }
      }
      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Try to read open positions from UI
   */
  async getOpenPositions() {
    try {
      return await this.getPendingTrades();
    } catch (error) {
      return [];
    }
  }

  /**
   * Check if two position arrays are equal
   */
  positionsAreEqual(pos1, pos2) {
    if (pos1.length !== pos2.length) return false;
    return JSON.stringify(pos1) === JSON.stringify(pos2);
  }

  /**
   * Helper: sleep
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Helper: logging with context
   */
  log(message, data = null) {
    if (this.options.debug) {
      if (data) {
        console.log(`[TradeExecutionValidator] ${message}`, data);
      } else {
        console.log(`[TradeExecutionValidator] ${message}`);
      }
    }
  }

  /**
   * Get validation report
   */
  getReport() {
    return {
      lastPendingTrades: this.lastPendingTrades,
      totalPendingTrades: this.lastPendingTrades.length,
      lastUpdate: new Date().toISOString(),
    };
  }
}

export default TradeExecutionValidator;