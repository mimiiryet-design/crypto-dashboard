/**
 * Puppeteer Screen Scanner
 * Wrapper that makes the Puppeteer backend API compatible with existing ScreenScanner interface
 * This allows AutoTradingBot to use the backend without any changes
 */

import sharedPuppeteerBot from './SharedPuppeteerBot.js';

export class PuppeteerScreenScanner {
  constructor() {
    this.client = sharedPuppeteerBot.getInstance();
    this.isReady = false;
    this.cachedCurrencies = [];
    this.cachedBalance = null;
  }

  /**
   * Initialize the scanner (calls backend init)
   */
  async initialize() {
    try {
      console.log('🔧 Initializing Puppeteer Screen Scanner...');
      
      // Check backend connection
      const connected = await this.client.checkConnection();
      if (!connected) {
        console.error('❌ Cannot connect to backend!');
        console.error('Please start backend with: npm run bot:start');
        throw new Error('Backend not available');
      }

      // Initialize bot
      await this.client.initialize();
      this.isReady = true;

      // Cache currencies
      this.cachedCurrencies = await this.client.getAvailableCurrencies();
      
      console.log('✅ Puppeteer Screen Scanner ready!');
      return true;
    } catch (error) {
      console.error('Scanner init error:', error);
      throw error;
    }
  }

  /**
   * Execute trade (same interface as original ScreenScanner)
   * 🚨 CRITICAL: Only allows OTC currencies (1-minute), blocks pool currencies (5s/15s)
   */
  async executeTrade(direction, symbol, tradeSize = 3, expirySeconds = 300) {
    if (!this.isReady) {
      throw new Error('Scanner not initialized. Call initialize() first');
    }

    try {
      // 🚨 VALIDATE CURRENCY TYPE - Enforce OTC only
      const validation = this._validateCurrencyType(symbol);
      
      if (!validation.allowed) {
        console.log(`[PuppeteerScreenScanner] ⏭️  Skipping POOL currency: ${symbol} (no OTC equivalent)`);
        return {
          success: false,
          skipped: true,
          reason: 'pool_currency_blocked',
          message: `Pool currency '${symbol}' blocked - only OTC currencies are allowed`
        };
      }
      
      // Use remapped symbol if pool was remapped to OTC
      const finalSymbol = validation.remappedTo || symbol;
      if (validation.isRemapped) {
        console.log(`[PuppeteerScreenScanner] 🔄 Remapped POOL → OTC: ${symbol} → ${finalSymbol}`);
      }

      const result = await this.client.executeTrade(
        direction,
        finalSymbol,
        tradeSize,
        expirySeconds
      );

      return {
        success: true,
        result
      };
    } catch (error) {
      console.error('Trade execution error:', error);
      throw error;
    }
  }

  /**
   * Validate currency type - only allow OTC
   * 🚨 CRITICAL: All known forex pairs should be treated as OTC (safe 1-minute trades)
   * Pool currencies (5-15 second trades) are explicitly blocked
   */
  _validateCurrencyType(symbol) {
    if (!symbol) {
      return { allowed: false, reason: 'no_symbol' };
    }

    const lowerSymbol = symbol.toLowerCase();
    
    // Check if it's explicitly marked as POOL (or turbo/binary)
    const isExplicitlyPool = lowerSymbol.includes('(pool)') || 
                             lowerSymbol.includes('pool') ||
                             lowerSymbol.includes('turbo') ||
                             lowerSymbol.includes('binary') ||
                             lowerSymbol.includes('fixed time');
    
    // If explicitly marked as Pool - BLOCK it
    if (isExplicitlyPool) {
      console.log(`[PuppeteerScreenScanner] ❌ Blocking explicitly POOL currency: ${symbol}`);
      return {
        allowed: false,
        currencyType: 'pool',
        reason: 'pool_currency_blocked',
        explanation: 'Pool/Binary currencies have 5-15 second time limits and cannot be held'
      };
    }
    
    // OTC currencies have "(OTC)" marker (from backend) or are standard forex pairs
    const isOTC = lowerSymbol.includes('(otc)');
    
    if (isOTC) {
      // Already marked as OTC - allow it
      return {
        allowed: true,
        isRemapped: false,
        currencyType: 'otc',
        explanation: 'OTC currency confirmed - safe 1-minute trades allowed'
      };
    }
    
    // If no marker, check if it looks like a standard forex pair (e.g., "EUR/USD")
    const isStandardForexPair = /^[A-Z]{3}\/[A-Z]{3}$/.test(symbol.trim());
    
    if (isStandardForexPair) {
      // Standard forex pairs are safe OTC by default
      console.log(`[PuppeteerScreenScanner] ✅ Treating standard forex pair as OTC: ${symbol}`);
      return {
        allowed: true,
        isRemapped: false,
        currencyType: 'otc',
        explanation: 'Standard forex pair - safe for OTC trading',
        hasOTCMarker: false,
        autoDetected: true
      };
    }
    
    // If it came through a signal, try to find OTC equivalent with marker
    const otcEquivalent = this._findOTCEquivalent(symbol);
    if (otcEquivalent && otcEquivalent !== symbol) {
      console.log(`[PuppeteerScreenScanner] 🔄 Remapping to OTC: ${symbol} → ${otcEquivalent}`);
      return {
        allowed: true,
        isRemapped: true,
        remappedTo: otcEquivalent,
        currencyType: 'otc'
      };
    }
    
    // Unknown format - block it to be safe
    return {
      allowed: false,
      currencyType: 'unknown',
      reason: 'unknown_currency_format',
      explanation: `Could not identify currency type for: ${symbol}`
    };
  }

  /**
   * Find OTC equivalent of a currency in cached list
   * E.g., "AUD/CAD" → "AUD/CAD (OTC)"
   */
  _findOTCEquivalent(symbol) {
    if (!symbol || !this.cachedCurrencies || this.cachedCurrencies.length === 0) {
      return null;
    }
    
    // Extract base name (remove any existing markers)
    const baseName = symbol.replace(/\s*\((OTC|POOL)\)/i, '').trim();
    const otcName = `${baseName} (OTC)`;
    
    // Check if OTC variant exists in available currencies
    const foundOTC = this.cachedCurrencies.find(curr => 
      curr.toLowerCase() === otcName.toLowerCase()
    );
    
    if (foundOTC) {
      return foundOTC;
    }
    
    // If symbol already has (OTC), it's already OTC
    if (symbol.toLowerCase().includes('(otc)')) {
      return symbol;
    }
    
    return null;
  }

  /**
   * Get account balance (same interface as original ScreenScanner)
   */
  async getAccountBalance() {
    if (!this.isReady) {
      return 1000;
    }

    try {
      const balance = await this.client.getAccountBalance();
      this.cachedBalance = balance;
      return balance;
    } catch (error) {
      console.warn('Balance read error:', error);
      return this.cachedBalance || 1000;
    }
  }

  /**
   * Get available currencies (same interface as original ScreenScanner)
   */
  async getAvailableCurrencies() {
    if (!this.isReady) {
      return [];
    }

    try {
      const currencies = await this.client.getAvailableCurrencies();
      this.cachedCurrencies = currencies;
      return currencies;
    } catch (error) {
      console.warn('Currencies read error:', error);
      return this.cachedCurrencies;
    }
  }

  /**
   * Close and cleanup
   */
  async close() {
    try {
      await this.client.close();
      this.isReady = false;
      console.log('✅ Puppeteer Screen Scanner closed');
    } catch (error) {
      console.warn('Close error:', error);
    }
  }
}