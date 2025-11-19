/**
 * Centralized API Configuration
 * Handles environment detection and proper API endpoint routing
 */

export class ApiConfig {
  constructor() {
    // Detect environment - check for browser environment first
    this.isDevelopment = this.detectDevelopmentEnvironment();
    
    // Get backend proxy base URL - use absolute URL to port 3001
    this.backendProxyBase = this.isDevelopment 
      ? `${window.location.protocol}//${window.location.hostname}:3001/api`
      : 'https://api.example.com'; // Production falls back to external APIs
    
    // Base URLs for different environments - use backend proxy in development
    this.coinbaseAdvancedBase = this.isDevelopment ? `${this.backendProxyBase}/coinbase-advanced` : 'https://api.coinbase.com';
    this.coinbaseProBase = this.isDevelopment ? `${this.backendProxyBase}/coinbase-pro` : 'https://api.exchange.coinbase.com';
    this.binanceBase = this.isDevelopment ? `${this.backendProxyBase}/binance` : 'https://api.binance.com';
    this.coingeckoBase = this.isDevelopment ? `${this.backendProxyBase}/coingecko` : 'https://api.coingecko.com';
    this.krakenBase = this.isDevelopment ? `${this.backendProxyBase}/kraken` : 'https://api.kraken.com';
    this.okxBase = this.isDevelopment ? `${this.backendProxyBase}/okx` : 'https://www.okx.com';
  }

  /**
   * Detect if we're in development environment
   * @returns {boolean} - True if in development
   */
  detectDevelopmentEnvironment() {
    // Check if we're in a browser environment
    if (typeof window !== 'undefined') {
      // Browser environment - check hostname
      return window.location.hostname === 'localhost' || 
             window.location.hostname === '127.0.0.1' ||
             window.location.hostname === '0.0.0.0' ||
             window.location.port === '5173' ||
             window.location.port === '5174' ||
             window.location.port === '3000';
    }
    
    // Node.js environment - check environment variables or process
    if (typeof process !== 'undefined') {
      // Check NODE_ENV
      if (process.env.NODE_ENV === 'development') {
        return true;
      }
      
      // Check if we're running in a development context
      // (e.g., from npm run dev, or if vite is running)
      if (process.env.VITE_DEV_SERVER_URL || 
          process.env.npm_lifecycle_event === 'dev' ||
          process.argv.some(arg => arg.includes('vite') || arg.includes('dev'))) {
        return true;
      }
    }
    
    // Default to production for safety
    return false;
  }

  /**
   * Get the correct Coinbase Advanced Trade API URL
   * @param {string} endpoint - The API endpoint (e.g., '/api/v3/brokerage/accounts')
   * @returns {string} - The full URL to use
   */
  getCoinbaseAdvancedUrl(endpoint) {
    // Ensure endpoint starts with /
    if (!endpoint.startsWith('/')) {
      endpoint = '/' + endpoint;
    }

    if (this.isDevelopment) {
      // In development, use proxy - the proxy will handle the full path
      return `${this.coinbaseAdvancedBase}${endpoint}`;
    } else {
      // In production, make direct calls
      return `${this.coinbaseAdvancedBase}${endpoint}`;
    }
  }

  /**
   * Get the correct Coinbase Pro API URL
   * @param {string} endpoint - The API endpoint (e.g., '/accounts')
   * @returns {string} - The full URL to use
   */
  getCoinbaseProUrl(endpoint) {
    // Ensure endpoint starts with /
    if (!endpoint.startsWith('/')) {
      endpoint = '/' + endpoint;
    }

    return `${this.coinbaseProBase}${endpoint}`;
  }

  /**
   * Get the correct Binance API URL
   * @param {string} endpoint - The API endpoint (e.g., '/api/v3/ticker/24hr')
   * @returns {string} - The full URL to use
   */
  getBinanceUrl(endpoint) {
    // Ensure endpoint starts with /
    if (!endpoint.startsWith('/')) {
      endpoint = '/' + endpoint;
    }

    return `${this.binanceBase}${endpoint}`;
  }

  /**
   * Get the correct CoinGecko API URL
   * @param {string} endpoint - The API endpoint (e.g., '/api/v3/coins/bitcoin')
   * @returns {string} - The full URL to use
   */
  getCoinGeckoUrl(endpoint) {
    // Ensure endpoint starts with /
    if (!endpoint.startsWith('/')) {
      endpoint = '/' + endpoint;
    }

    return `${this.coingeckoBase}${endpoint}`;
  }

  /**
   * Get the correct Kraken API URL
   * @param {string} endpoint - The API endpoint
   * @returns {string} - The full URL to use
   */
  getKrakenUrl(endpoint) {
    // Ensure endpoint starts with /
    if (!endpoint.startsWith('/')) {
      endpoint = '/' + endpoint;
    }

    return `${this.krakenBase}${endpoint}`;
  }

  /**
   * Get the correct OKX API URL
   * @param {string} endpoint - The API endpoint
   * @returns {string} - The full URL to use
   */
  getOKXUrl(endpoint) {
    // Ensure endpoint starts with /
    if (!endpoint.startsWith('/')) {
      endpoint = '/' + endpoint;
    }

    return `${this.okxBase}${endpoint}`;
  }

  /**
   * Get environment info
   * @returns {object} - Environment information
   */
  getEnvironmentInfo() {
    return {
      isDevelopment: this.isDevelopment,
      hostname: typeof window !== 'undefined' ? window.location.hostname : 'unknown',
      coinbaseAdvancedBase: this.coinbaseAdvancedBase,
      coinbaseProBase: this.coinbaseProBase,
      binanceBase: this.binanceBase,
      coingeckoBase: this.coingeckoBase,
      krakenBase: this.krakenBase,
      okxBase: this.okxBase,
      usingProxy: this.isDevelopment
    };
  }

  /**
   * Log environment info for debugging
   */
  logEnvironmentInfo() {
    const info = this.getEnvironmentInfo();
    console.log('🌍 API Configuration:', info);
    
    if (info.isDevelopment) {
      console.log('📡 Using proxy endpoints to avoid CORS issues');
      console.log('   - Coinbase Advanced:', info.coinbaseAdvancedBase);
      console.log('   - Coinbase Pro:', info.coinbaseProBase);
      console.log('   - Binance:', info.binanceBase);
      console.log('   - CoinGecko:', info.coingeckoBase);
      console.log('   - Kraken:', info.krakenBase);
      console.log('   - OKX:', info.okxBase);
    } else {
      console.log('🚀 Using direct API endpoints (production)');
    }
  }
}

// Singleton instance
export const apiConfig = new ApiConfig();

// Export for console debugging
if (typeof window !== 'undefined') {
  window.apiConfig = apiConfig;
}