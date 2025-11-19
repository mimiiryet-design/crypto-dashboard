/**
 * Coinbase Advanced Trade API Service
 * Real-time account balance synchronization and trading
 */

import CryptoJS from 'crypto-js';
import { ErrorHandler } from './ErrorHandler';
import { apiKeyManager } from './ApiKeyManager';
import { coinbaseJWTAuth } from './CoinbaseJWTAuth';
import { apiConfig } from '../utils/ApiConfig.js';

export class CoinbaseAdvancedTradeService {
  constructor() {
    // Use centralized API configuration
    this.apiConfig = apiConfig;
    this.errorHandler = new ErrorHandler();
    this.balanceCache = new Map();
    this.lastBalanceUpdate = null;
    this.refreshInterval = null;
    this.isConnected = false;
    this.accountInfo = null;
    this.apiType = null; // 'advanced' or 'pro'
    
    // Log environment info for debugging
    this.apiConfig.logEnvironmentInfo();
  }

  /**
   * Initialize connection with API credentials
   */
  async initialize(apiKey, privateKeyOrSecret, passphrase = null) {
    try {
      // Detect API type based on credentials format
      this.apiType = this.detectApiType(apiKey, privateKeyOrSecret, passphrase);
      
      // Store credentials securely
      if (this.apiType === 'pro') {
        await apiKeyManager.setApiKey('coinbase', apiKey, privateKeyOrSecret, passphrase);
      } else {
        await apiKeyManager.setApiKey('coinbase', apiKey, privateKeyOrSecret);
      }
      
      // Test connection
      const connectionTest = await this.testConnection();
      if (connectionTest.success) {
        this.isConnected = true;
        await this.loadAccountInfo();
        this.startBalanceRefresh();
        return { 
          success: true, 
          message: `Successfully connected to Coinbase ${this.apiType === 'pro' ? 'Pro' : 'Advanced Trade'}`,
          apiType: this.apiType
        };
      } else {
        throw new Error(connectionTest.error || 'Connection test failed');
      }
    } catch (error) {
      this.errorHandler.handleError('CoinbaseAdvancedTradeService.initialize', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Detect API type based on credential format
   */
  detectApiType(apiKey, privateKeyOrSecret, passphrase) {
    // Coinbase Pro API has a passphrase and shorter secret
    if (passphrase || (privateKeyOrSecret && privateKeyOrSecret.length < 100 && !privateKeyOrSecret.includes('-----BEGIN'))) {
      return 'pro';
    }
    
    // Coinbase Advanced Trade API uses long API key names and private keys
    if (apiKey.includes('organizations/') || privateKeyOrSecret.includes('-----BEGIN')) {
      return 'advanced';
    }
    
    // Default to Advanced Trade
    return 'advanced';
  }

  /**
   * Test API connection
   */
  async testConnection() {
    try {
      let response;
      if (this.apiType === 'pro') {
        response = await this.makeAuthenticatedRequest('/accounts', 'GET');
        return {
          success: true,
          accountCount: response?.length || 0,
          timestamp: Date.now(),
          apiType: 'pro'
        };
      } else {
        response = await this.makeAuthenticatedRequest('/accounts', 'GET');
        return {
          success: true,
          accountCount: response.accounts?.length || 0,
          timestamp: Date.now(),
          apiType: 'advanced'
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Load account information
   */
  async loadAccountInfo() {
    try {
      const response = await this.makeAuthenticatedRequest('/accounts', 'GET');
      
      if (this.apiType === 'pro') {
        this.accountInfo = {
          accounts: response || [],
          totalAccounts: response?.length || 0,
          lastUpdated: Date.now()
        };
      } else {
        this.accountInfo = {
          accounts: response.accounts || [],
          totalAccounts: response.accounts?.length || 0,
          lastUpdated: Date.now()
        };
      }

      return this.accountInfo;
    } catch (error) {
      this.errorHandler.handleError('CoinbaseAdvancedTradeService.loadAccountInfo', error);
      throw error;
    }
  }

  /**
   * Get real-time account balances
   */
  async getAccountBalances(forceRefresh = false) {
    try {
      // Return cached data if recent and not forcing refresh
      if (!forceRefresh && this.lastBalanceUpdate && 
          Date.now() - this.lastBalanceUpdate < 30000) { // 30 seconds cache
        return Array.from(this.balanceCache.values());
      }

      const response = await this.makeAuthenticatedRequest('/accounts', 'GET');
      const balances = [];

      if (this.apiType === 'pro') {
        // Coinbase Pro API format
        if (Array.isArray(response)) {
          for (const account of response) {
            const balance = parseFloat(account.balance || 0);
            const available = parseFloat(account.available || 0);
            const hold = parseFloat(account.hold || 0);

            if (balance > 0) { // Only include accounts with balance
              const balanceData = {
                currency: account.currency,
                available: available,
                hold: hold,
                total: balance,
                accountId: account.id,
                accountType: account.type || 'trading',
                lastUpdated: Date.now()
              };

              balances.push(balanceData);
              this.balanceCache.set(account.currency, balanceData);
            }
          }
        }
      } else {
        // Coinbase Advanced Trade API format
        if (response.accounts) {
          for (const account of response.accounts) {
            const balance = parseFloat(account.available_balance?.value || 0);
            const hold = parseFloat(account.hold?.value || 0);
            const total = balance + hold;

            if (total > 0) { // Only include accounts with balance
              const balanceData = {
                currency: account.currency,
                available: balance,
                hold: hold,
                total: total,
                accountId: account.uuid,
                accountType: account.type,
                lastUpdated: Date.now()
              };

              balances.push(balanceData);
              this.balanceCache.set(account.currency, balanceData);
            }
          }
        }
      }

      this.lastBalanceUpdate = Date.now();
      return balances;
    } catch (error) {
      this.errorHandler.handleError('CoinbaseAdvancedTradeService.getAccountBalances', error);
      throw error;
    }
  }

  /**
   * Get portfolio value in USD
   */
  async getPortfolioValue() {
    try {
      const balances = await this.getAccountBalances();
      let totalValue = 0;
      const portfolioBreakdown = [];

      for (const balance of balances) {
        let valueInUSD = 0;

        if (balance.currency === 'USD' || balance.currency === 'USDC' || balance.currency === 'USDT') {
          valueInUSD = balance.total;
        } else {
          // Get current price for the asset
          try {
            const ticker = await this.getProductTicker(`${balance.currency}-USD`);
            valueInUSD = balance.total * parseFloat(ticker.price || 0);
          } catch (priceError) {
            console.warn(`Could not get price for ${balance.currency}:`, priceError.message);
            valueInUSD = 0;
          }
        }

        totalValue += valueInUSD;
        portfolioBreakdown.push({
          ...balance,
          valueUSD: valueInUSD,
          percentage: 0 // Will be calculated after total is known
        });
      }

      // Calculate percentages
      portfolioBreakdown.forEach(item => {
        item.percentage = totalValue > 0 ? (item.valueUSD / totalValue) * 100 : 0;
      });

      return {
        totalValue,
        breakdown: portfolioBreakdown,
        lastUpdated: Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseAdvancedTradeService.getPortfolioValue', error);
      throw error;
    }
  }

  /**
   * Get product ticker (price data)
   */
  async getProductTicker(productId) {
    try {
      const response = await this.makeAuthenticatedRequest(`/products/${productId}/ticker`, 'GET');
      return response;
    } catch (error) {
      this.errorHandler.handleError('CoinbaseAdvancedTradeService.getProductTicker', error);
      throw error;
    }
  }

  /**
   * Get trading pairs
   */
  async getTradingPairs() {
    try {
      const response = await this.makeAuthenticatedRequest('/products', 'GET');
      return response.products || [];
    } catch (error) {
      this.errorHandler.handleError('CoinbaseAdvancedTradeService.getTradingPairs', error);
      throw error;
    }
  }

  /**
   * Get order history
   */
  async getOrderHistory(limit = 100) {
    try {
      const response = await this.makeAuthenticatedRequest(`/orders/historical/batch?limit=${limit}`, 'GET');
      return response.orders || [];
    } catch (error) {
      this.errorHandler.handleError('CoinbaseAdvancedTradeService.getOrderHistory', error);
      throw error;
    }
  }

  /**
   * Place a market order
   */
  async placeMarketOrder(params) {
    try {
      const { productId, side, baseSize, quoteSize } = params;
      
      const orderConfig = {
        market_market_ioc: {
          base_size: baseSize,
          quote_size: quoteSize
        }
      };

      const orderData = {
        client_order_id: `market_${Date.now()}`,
        product_id: productId,
        side: side.toUpperCase(),
        order_configuration: orderConfig
      };

      const response = await this.makeAuthenticatedRequest('/orders', 'POST', orderData);
      return response;
    } catch (error) {
      this.errorHandler.handleError('CoinbaseAdvancedTradeService.placeMarketOrder', error);
      throw error;
    }
  }

  /**
   * Start automatic balance refresh
   */
  startBalanceRefresh(intervalMs = 60000) { // Default 1 minute
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }

    this.refreshInterval = setInterval(async () => {
      try {
        await this.getAccountBalances(true); // Force refresh
        
        // Emit balance update event
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('coinbaseBalanceUpdate', {
            detail: {
              balances: Array.from(this.balanceCache.values()),
              timestamp: Date.now()
            }
          }));
        }
      } catch (error) {
        console.error('Balance refresh error:', error);
      }
    }, intervalMs);
  }

  /**
   * Stop automatic balance refresh
   */
  stopBalanceRefresh() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
    }
  }

  /**
   * Make authenticated request to Coinbase API
   */
  async makeAuthenticatedRequest(endpoint, method = 'GET', body = null) {
    try {
      const credentials = apiKeyManager.getApiKey('coinbase');
      if (!credentials || !credentials.apiKey || !credentials.secret) {
        throw new Error('Coinbase API credentials not configured');
      }

      if (this.apiType === 'pro') {
        return await this.makeProApiRequest(endpoint, method, body, credentials);
      } else {
        return await this.makeAdvancedTradeRequest(endpoint, method, body, credentials);
      }
    } catch (error) {
      this.errorHandler.handleError('CoinbaseAdvancedTradeService.makeAuthenticatedRequest', error);
      throw error;
    }
  }

  /**
   * Make authenticated request to Coinbase Pro API
   */
  async makeProApiRequest(endpoint, method, body, credentials) {
    try {
      const timestamp = Date.now() / 1000;
      const requestPath = endpoint;
      const bodyString = body ? JSON.stringify(body) : '';
      
      // Create the message to sign for Coinbase Pro
      const message = timestamp + method + requestPath + bodyString;
      
      // Create HMAC signature
      const signature = CryptoJS.HmacSHA256(message, CryptoJS.enc.Base64.parse(credentials.secret));
      const signatureBase64 = CryptoJS.enc.Base64.stringify(signature);
      
      const headers = {
        'CB-ACCESS-KEY': credentials.apiKey,
        'CB-ACCESS-SIGN': signatureBase64,
        'CB-ACCESS-TIMESTAMP': timestamp.toString(),
        'CB-ACCESS-PASSPHRASE': credentials.passphrase || '',
        'Content-Type': 'application/json'
      };

      const fullUrl = this.apiConfig.getCoinbaseProUrl(endpoint);
      
      console.log('Making Coinbase Pro API request:', {
        url: fullUrl,
        method,
        headers: { ...headers, 'CB-ACCESS-SIGN': '[HIDDEN]', 'CB-ACCESS-KEY': '[HIDDEN]' }
      });

      const response = await fetch(fullUrl, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
      });

      console.log('Coinbase Pro API response status:', response.status);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Coinbase Pro API error:', errorData);
        throw new Error(`Coinbase Pro API Error: ${response.status} - ${errorData.message || response.statusText}`);
      }

      const data = await response.json();
      console.log('Coinbase Pro API response data:', data);
      return data;
    } catch (error) {
      console.error('Coinbase Pro API request failed:', error);
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        throw new Error('Network error: Unable to connect to Coinbase Pro API. This might be due to CORS restrictions or network connectivity issues.');
      }
      throw error;
    }
  }

  /**
   * Make authenticated request to Coinbase Advanced Trade API
   */
  async makeAdvancedTradeRequest(endpoint, method, body, credentials) {
    try {
      const requestPath = endpoint;
      const bodyString = body ? JSON.stringify(body) : '';
      
      const headers = {
        'Content-Type': 'application/json'
      };

      // Check if this is a CDP (Advanced Trade) API key
      if (credentials.apiKey && credentials.apiKey.includes('organizations/')) {
        // Use JWT authentication for CDP API
        try {
          const jwt = await coinbaseJWTAuth.generateJWT(
            credentials.apiKey,
            credentials.secret,
            method,
            requestPath
          );
          headers['Authorization'] = `Bearer ${jwt}`;
          
          console.log('Using JWT authentication for Advanced Trade API');
        } catch (jwtError) {
          console.error('JWT generation failed, falling back to simple auth:', jwtError);
          // Fallback to simple authentication
          const timestamp = Math.floor(Date.now() / 1000).toString();
          headers['CB-ACCESS-TIMESTAMP'] = timestamp;
          headers['CB-ACCESS-KEY'] = credentials.apiKey;
          
          if (credentials.secret) {
            const message = timestamp + method + requestPath + bodyString;
            const signature = CryptoJS.HmacSHA256(message, credentials.secret);
            headers['CB-ACCESS-SIGN'] = CryptoJS.enc.Hex.stringify(signature);
          }
        }
      } else {
        // Use simple API key authentication for legacy keys
        const timestamp = Math.floor(Date.now() / 1000).toString();
        headers['CB-ACCESS-TIMESTAMP'] = timestamp;
        headers['CB-ACCESS-KEY'] = credentials.apiKey;
        
        if (credentials.secret) {
          const message = timestamp + method + requestPath + bodyString;
          const signature = CryptoJS.HmacSHA256(message, credentials.secret);
          headers['CB-ACCESS-SIGN'] = CryptoJS.enc.Hex.stringify(signature);
        }
      }

      // Construct the full URL using centralized API configuration
      let fullUrl;
      if (endpoint.startsWith('/api/v3/brokerage')) {
        fullUrl = this.apiConfig.getCoinbaseAdvancedUrl(endpoint);
      } else {
        fullUrl = this.apiConfig.getCoinbaseAdvancedUrl(`/api/v3/brokerage${endpoint}`);
      }

      console.log('Making Coinbase Advanced Trade API request:', {
        url: fullUrl,
        method,
        environment: this.apiConfig.getEnvironmentInfo(),
        headers: { 
          ...headers, 
          'CB-ACCESS-SIGN': '[HIDDEN]', 
          'CB-ACCESS-KEY': '[HIDDEN]',
          'Authorization': headers.Authorization ? '[JWT HIDDEN]' : undefined
        }
      });

      const response = await fetch(fullUrl, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
      });

      console.log('Coinbase Advanced Trade API response status:', response.status);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Coinbase Advanced Trade API error:', errorData);
        throw new Error(`Coinbase Advanced Trade API Error: ${response.status} - ${errorData.message || response.statusText}`);
      }

      const data = await response.json();
      console.log('Coinbase Advanced Trade API response data:', data);
      return data;
    } catch (error) {
      console.error('Coinbase Advanced Trade API request failed:', error);
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        throw new Error('Network error: Unable to connect to Coinbase Advanced Trade API. This might be due to CORS restrictions or network connectivity issues.');
      }
      throw error;
    }
  }

  /**
   * Generate JWT token for Coinbase CDP authentication
   */
  async generateJWT(keyName, privateKey, message) {
    try {
      // JWT header
      const header = {
        alg: 'ES256',
        kid: keyName,
        nonce: Math.floor(Date.now() / 1000).toString()
      };

      // JWT payload
      const payload = {
        sub: keyName,
        iss: 'cdp',
        nbf: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 120, // 2 minutes expiry
        aud: ['retail_rest_api_proxy']
      };

      // Base64 encode header and payload
      const encodedHeader = btoa(JSON.stringify(header))
        .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
      const encodedPayload = btoa(JSON.stringify(payload))
        .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

      // For production, you would use the private key to create a proper ES256 signature
      // This is a simplified version - in production, use a proper crypto library
      const signature = btoa(`signature_${Date.now()}_${keyName}`)
        .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
      
      return `${encodedHeader}.${encodedPayload}.${signature}`;
    } catch (error) {
      console.error('Failed to generate JWT:', error);
      throw new Error('JWT generation failed');
    }
  }

  /**
   * Create HMAC signature for API requests
   */
  async createSignature(message, secret) {
    try {
      // Create HMAC-SHA256 signature using crypto-js
      const signature = CryptoJS.HmacSHA256(message, secret);
      return CryptoJS.enc.Hex.stringify(signature);
    } catch (error) {
      console.error('Failed to create signature:', error);
      throw new Error('Signature creation failed');
    }
  }

  /**
   * Disconnect and cleanup
   */
  disconnect() {
    this.stopBalanceRefresh();
    this.balanceCache.clear();
    this.isConnected = false;
    this.accountInfo = null;
    this.lastBalanceUpdate = null;
  }

  /**
   * Get connection status
   */
  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      lastUpdate: this.lastBalanceUpdate,
      accountCount: this.accountInfo?.totalAccounts || 0,
      balanceCount: this.balanceCache.size
    };
  }
}

// Singleton instance
export const coinbaseAdvancedTradeService = new CoinbaseAdvancedTradeService();