/**
 * Custom Browser Controller (Puppeteer Replacement)
 * Handles automated browser control for IQCent trading
 * Features:
 * - Full system access (not sandboxed)
 * - Visible GUI browser window
 * - Direct OS-level click/keyboard automation
 * - WebSocket communication with browser
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';

const execPromise = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Import trading modules
let SignalPerformanceTracker = null;
let DynamicPositionSizing = null;
let IQCentBalanceScraper = null;
let BalanceHistoryManager = null;
let BotTrainingEngine = null;
let TradeExecutionValidator = null;
let IQCentBotLearner = null;

try {
  const { default: SPT } = await import('../src/services/SignalPerformanceTracker.js');
  SignalPerformanceTracker = SPT;
} catch (e) {
  console.log('ℹ️  SignalPerformanceTracker not available');
}

try {
  const { default: DPS } = await import('../src/services/DynamicPositionSizing.js');
  DynamicPositionSizing = DPS;
} catch (e) {
  console.log('ℹ️  DynamicPositionSizing not available');
}

try {
  const { IQCentBalanceScraper: BScrap } = await import('../src/services/IQCentBalanceScraper.js');
  IQCentBalanceScraper = BScrap;
} catch (e) {
  console.log('ℹ️  IQCentBalanceScraper not available');
}

try {
  const { BalanceHistoryManager: BHM } = await import('../src/services/BalanceHistoryManager.js');
  BalanceHistoryManager = BHM;
} catch (e) {
  console.log('ℹ️  BalanceHistoryManager not available');
}

try {
  const { BotTrainingEngine: BTE } = await import('../src/services/BotTrainingEngine.js');
  BotTrainingEngine = BTE;
} catch (e) {
  console.log('ℹ️  BotTrainingEngine not available');
}

try {
  const { TradeExecutionValidator: TEV } = await import('../src/services/TradeExecutionValidator.js');
  TradeExecutionValidator = TEV;
} catch (e) {
  console.log('ℹ️  TradeExecutionValidator not available');
}

try {
  const { IQCentBotLearner: IBL } = await import('../src/services/IQCentBotLearner.js');
  IQCentBotLearner = IBL;
} catch (e) {
  console.log('ℹ️  IQCentBotLearner not available');
}

export class CustomBrowserController {
  constructor(options = {}) {
    this.browserProcess = null;
    this.isInitialized = false;
    this.currentAccountType = 'demo';
    this.iqcentUrl = 'https://iqcent.com';
    this.navigationTimeout = 30000;
    this.tradeTimeout = 15000;
    this.performanceMode = options.performanceMode || 'balanced';
    this.timings = this.getTimingConfig();
    this.connectionLost = false;
    this.healthCheckInterval = null;
    this.healthCheckFrequency = 3000;
    this.ws = null;
    this.wsPort = 9222; // Chrome debugging protocol port
    this.chromePath = options.chromePath || this.detectChromePath();
  }

  /**
   * Get timing configuration for different performance modes
   */
  getTimingConfig() {
    const configs = {
      fast: {
        click: 50,
        input: 30,
        navigation: 2000,
        tradeAction: 500
      },
      balanced: {
        click: 150,
        input: 100,
        navigation: 3000,
        tradeAction: 1000
      },
      stable: {
        click: 300,
        input: 200,
        navigation: 5000,
        tradeAction: 2000
      }
    };
    return configs[this.performanceMode] || configs.balanced;
  }

  /**
   * Detect Chrome/Edge/Chromium path on Windows
   */
  detectChromePath() {
    const possiblePaths = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Chromium\\Application\\chromium.exe'
    ];

    for (const chromePath of possiblePaths) {
      if (fs.existsSync(chromePath)) {
        console.log(`✅ Found Chrome at: ${chromePath}`);
        return chromePath;
      }
    }

    throw new Error('❌ Chrome/Edge not found. Please install Chrome or Edge');
  }

  /**
   * Initialize browser with full system access
   */
  async initialize() {
    try {
      console.log('\n🚀 CustomBrowserController Initialization Starting...');
      console.log('📍 Chrome Path:', this.chromePath);

      // Launch Chrome with full system access, visible GUI, and remote debugging
      const chromeArgs = [
        `--remote-debugging-port=${this.wsPort}`,
        '--no-sandbox', // Full system access - NOT sandboxed
        '--disable-setuid-sandbox',
        '--disable-web-resources',
        '--disable-component-extensions-with-background-pages',
        '--disable-default-apps',
        '--disable-preconnect',
        '--user-data-dir=C:\\temp\\chrome-iqcent',
        'https://iqcent.com' // Load IQCent directly
      ];

      console.log('🔧 Chrome Arguments:');
      chromeArgs.forEach(arg => console.log(`   - ${arg}`));

      const command = `"${this.chromePath}" ${chromeArgs.join(' ')}`;
      console.log('⚙️  Launching Chrome...');

      this.browserProcess = exec(command, (error, stdout, stderr) => {
        if (error && !error.killed) {
          console.error('⚠️  Browser process error:', error.message);
          this.isInitialized = false;
        }
      });

      console.log(`✅ Browser process started (PID: ${this.browserProcess.pid})`);

      // Wait for Chrome debugging port to be ready
      await this.waitForBrowserReady();

      this.isInitialized = true;
      console.log('✅ CustomBrowserController initialized successfully!');
      console.log('   Browser window should now be visible with IQCent loaded\n');

      // Start health check
      this.startHealthCheck();

      return true;
    } catch (error) {
      console.error('❌ Failed to initialize browser:', error.message);
      throw error;
    }
  }

  /**
   * Wait for browser to be ready by checking debugging port
   */
  async waitForBrowserReady(maxAttempts = 10) {
    console.log('⏳ Waiting for browser to be ready...');

    for (let i = 0; i < maxAttempts; i++) {
      try {
        const response = await axios.get(`http://localhost:${this.wsPort}/json`, {
          timeout: 2000
        });

        if (Array.isArray(response.data)) {
          console.log(`✅ Browser debugging port ready (attempt ${i + 1}/${maxAttempts})`);
          return true;
        }
      } catch (e) {
        if (i < maxAttempts - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
    }

    console.warn('⚠️  Browser debugging port not responding, continuing anyway...');
    return false;
  }

  /**
   * Get browser debug info
   */
  async getBrowserInfo() {
    try {
      const response = await axios.get(`http://localhost:${this.wsPort}/json`);
      return response.data;
    } catch (error) {
      console.error('Failed to get browser info:', error.message);
      return null;
    }
  }

  /**
   * Execute JavaScript in the browser page
   */
  async executeScript(script, args = []) {
    try {
      const browserInfo = await this.getBrowserInfo();
      if (!browserInfo || browserInfo.length === 0) {
        throw new Error('No browser tabs available');
      }

      const pageInfo = browserInfo.find(p => p.type === 'page');
      if (!pageInfo) {
        throw new Error('No page found in browser');
      }

      const wsUrl = pageInfo.webSocketDebuggerUrl;

      // Execute script through Chrome DevTools Protocol
      return await this.executeViaDevTools(wsUrl, script, args);
    } catch (error) {
      console.error('Script execution error:', error.message);
      throw error;
    }
  }

  /**
   * Execute script via Chrome DevTools Protocol
   */
  async executeViaDevTools(wsUrl, script, args) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      let messageId = 1;

      ws.on('open', () => {
        const message = {
          id: messageId++,
          method: 'Runtime.evaluate',
          params: {
            expression: script,
            returnByValue: true
          }
        };

        ws.send(JSON.stringify(message));
      });

      ws.on('message', (data) => {
        try {
          const response = JSON.parse(data);
          if (response.result && response.result.result) {
            ws.close();
            resolve(response.result.result.value);
          } else if (response.error) {
            ws.close();
            reject(new Error(response.error.message));
          }
        } catch (e) {
          // Ignore parse errors from protocol messages
        }
      });

      ws.on('error', (error) => {
        ws.close();
        reject(error);
      });

      setTimeout(() => {
        ws.close();
        reject(new Error('DevTools communication timeout'));
      }, 10000);
    });
  }

  /**
   * Click element by selector
   */
  async click(selector) {
    try {
      const script = `
        document.querySelector('${selector}').click();
      `;
      await this.executeScript(script);
      await this.delay(this.timings.click);
      return true;
    } catch (error) {
      console.error(`Failed to click ${selector}:`, error.message);
      return false;
    }
  }

  /**
   * Type text into element
   */
  async type(selector, text) {
    try {
      const script = `
        const el = document.querySelector('${selector}');
        el.focus();
        el.value = '${text}';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      `;
      await this.executeScript(script);
      await this.delay(this.timings.input);
      return true;
    } catch (error) {
      console.error(`Failed to type in ${selector}:`, error.message);
      return false;
    }
  }

  /**
   * Get text content of element
   */
  async getText(selector) {
    try {
      const script = `document.querySelector('${selector}').textContent`;
      const result = await this.executeScript(script);
      return result;
    } catch (error) {
      console.error(`Failed to get text from ${selector}:`, error.message);
      return null;
    }
  }

  /**
   * Get account balance from IQCent
   */
  async getAccountBalance() {
    try {
      console.log('📊 Fetching account balance from IQCent...');

      // Different balance selectors for demo vs real account
      const balanceSelectors = {
        demo: [
          '.balance__value',
          '[data-testid="balance"]',
          '.account-balance',
          '.balance-display'
        ],
        real: [
          '.real-balance',
          '.account-balance--real',
          '[data-account="real"]'
        ]
      };

      const selectors = balanceSelectors[this.currentAccountType] || balanceSelectors.demo;

      for (const selector of selectors) {
        try {
          const balanceText = await this.getText(selector);
          if (balanceText) {
            const balance = parseFloat(balanceText.replace(/[^0-9.-]/g, ''));
            if (!isNaN(balance)) {
              console.log(`💰 Balance (${this.currentAccountType}): $${balance}`);
              return balance;
            }
          }
        } catch (e) {
          // Continue to next selector
        }
      }

      console.warn('⚠️  Could not find balance element on page');
      return null;
    } catch (error) {
      console.error('Error getting balance:', error.message);
      throw error;
    }
  }

  /**
   * Execute trade on IQCent
   */
  async executeTrade(direction, symbol, tradeSize, expirySeconds) {
    try {
      console.log(`\n🤖 Executing ${direction.toUpperCase()} trade:`);
      console.log(`   Symbol: ${symbol}`);
      console.log(`   Trade Size: ${tradeSize}%`);
      console.log(`   Expiry: ${expirySeconds}s`);
      console.log(`   Account: ${this.currentAccountType}`);

      const startTime = Date.now();

      // Step 1: Select symbol
      console.log('📍 Step 1: Selecting symbol...');
      await this.selectSymbol(symbol);
      await this.delay(this.timings.navigation);

      // Step 2: Set expiry time
      console.log('📍 Step 2: Setting expiry time...');
      await this.setExpiryTime(expirySeconds);
      await this.delay(this.timings.tradeAction);

      // Step 3: Set trade amount
      console.log('📍 Step 3: Setting trade amount...');
      await this.setTradeAmount(tradeSize);
      await this.delay(this.timings.tradeAction);

      // Step 4: Execute buy/sell
      console.log(`📍 Step 4: Executing ${direction}...`);
      const executed = await this.executeBuySell(direction);

      if (!executed) {
        throw new Error(`Failed to execute ${direction} button click`);
      }

      const executionTime = Date.now() - startTime;
      console.log(`✅ Trade executed in ${executionTime}ms`);

      return {
        success: true,
        symbol,
        direction,
        tradeSize,
        expirySeconds,
        executionTime,
        timestamp: new Date().toISOString(),
        accountType: this.currentAccountType
      };
    } catch (error) {
      console.error('❌ Trade execution failed:', error.message);
      throw error;
    }
  }

  /**
   * Select trading symbol
   */
  async selectSymbol(symbol) {
    try {
      // Common IQCent symbol selectors
      const symbolSelectors = [
        `.instrument[data-symbol="${symbol}"]`,
        `[data-symbol="${symbol}"]`,
        `.pair[data-pair="${symbol}"]`,
        `button:contains("${symbol}")`
      ];

      for (const selector of symbolSelectors) {
        const clicked = await this.click(selector);
        if (clicked) {
          console.log(`✅ Selected symbol: ${symbol}`);
          return true;
        }
      }

      console.warn(`⚠️  Symbol selector not found for ${symbol}`);
      return false;
    } catch (error) {
      console.error('Error selecting symbol:', error.message);
      return false;
    }
  }

  /**
   * Set expiry time for trade
   */
  async setExpiryTime(seconds) {
    try {
      // Common expiry selectors
      const expirySelectors = [
        'input[data-testid="expiry-time"]',
        '.expiry-input',
        'input[placeholder*="expir"]',
        '.duration-select'
      ];

      const minutes = Math.round(seconds / 60);

      for (const selector of expirySelectors) {
        try {
          await this.type(selector, minutes.toString());
          console.log(`✅ Set expiry time: ${minutes} minutes`);
          return true;
        } catch (e) {
          // Continue to next selector
        }
      }

      console.warn('⚠️  Expiry time selector not found');
      return false;
    } catch (error) {
      console.error('Error setting expiry time:', error.message);
      return false;
    }
  }

  /**
   * Set trade amount
   */
  async setTradeAmount(percentageOfBalance) {
    try {
      // Get current balance
      const balance = await this.getAccountBalance();
      if (!balance) {
        console.warn('⚠️  Could not determine balance for trade amount');
        return false;
      }

      const tradeAmount = (balance * percentageOfBalance) / 100;

      // Common trade amount selectors
      const amountSelectors = [
        'input[data-testid="investment"]',
        '.investment-input',
        'input[placeholder*="amount"]',
        '.bet-input'
      ];

      for (const selector of amountSelectors) {
        try {
          await this.type(selector, tradeAmount.toFixed(2));
          console.log(`✅ Set trade amount: $${tradeAmount.toFixed(2)} (${percentageOfBalance}% of $${balance})`);
          return true;
        } catch (e) {
          // Continue to next selector
        }
      }

      console.warn('⚠️  Trade amount selector not found');
      return false;
    } catch (error) {
      console.error('Error setting trade amount:', error.message);
      return false;
    }
  }

  /**
   * Execute buy or sell
   */
  async executeBuySell(direction) {
    try {
      const buySelectors = [
        'button.call-button',
        'button[data-testid="call"]',
        '.buy-btn',
        'button:contains("CALL")',
        'button:contains("BUY")'
      ];

      const sellSelectors = [
        'button.put-button',
        'button[data-testid="put"]',
        '.sell-btn',
        'button:contains("PUT")',
        'button:contains("SELL")'
      ];

      const selectors = direction.toLowerCase() === 'buy' ? buySelectors : sellSelectors;

      for (const selector of selectors) {
        const clicked = await this.click(selector);
        if (clicked) {
          console.log(`✅ Executed ${direction} order`);
          return true;
        }
      }

      console.warn(`⚠️  ${direction} button not found`);
      return false;
    } catch (error) {
      console.error('Error executing buy/sell:', error.message);
      return false;
    }
  }

  /**
   * Delay utility
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Health check
   */
  async performHealthCheck() {
    try {
      const browserInfo = await this.getBrowserInfo();
      return browserInfo !== null && browserInfo.length > 0;
    } catch (error) {
      return false;
    }
  }

  /**
   * Start health check interval
   */
  startHealthCheck() {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    this.healthCheckInterval = setInterval(async () => {
      const healthy = await this.performHealthCheck();
      if (!healthy && !this.connectionLost) {
        this.connectionLost = true;
        console.warn('⚠️  Browser connection lost');
      } else if (healthy && this.connectionLost) {
        this.connectionLost = false;
        console.log('✅ Browser connection restored');
      }
    }, this.healthCheckFrequency);
  }

  /**
   * Attempt recovery
   */
  async attemptRecovery() {
    try {
      console.log('🔧 Attempting browser recovery...');
      const healthy = await this.performHealthCheck();
      if (healthy) {
        console.log('✅ Browser recovered successfully');
        return true;
      }

      // If not healthy, try to restart
      console.log('🔄 Restarting browser...');
      await this.close();
      await this.delay(2000);
      await this.initialize();
      return this.isInitialized;
    } catch (error) {
      console.error('❌ Recovery failed:', error.message);
      return false;
    }
  }

  /**
   * Close browser
   */
  async close() {
    try {
      console.log('🛑 Closing browser...');

      if (this.healthCheckInterval) {
        clearInterval(this.healthCheckInterval);
        this.healthCheckInterval = null;
      }

      if (this.browserProcess) {
        // Kill the process
        process.kill(-this.browserProcess.pid);
        this.browserProcess = null;
        await this.delay(1000);
      }

      this.isInitialized = false;
      console.log('✅ Browser closed');
      return true;
    } catch (error) {
      console.error('Error closing browser:', error.message);
      return false;
    }
  }
}

export default CustomBrowserController;