/**
 * Base Exchange Client
 * Provides common functionality for all exchange clients
 */

import { ErrorHandler } from '../ErrorHandler';

export class BaseExchangeClient {
  constructor(config = {}) {
    this.apiKey = config.apiKey || null;
    this.secret = config.secret || null;
    this.exchangeId = config.exchangeId || 'unknown';
    this.baseUrl = config.baseUrl || null;
    this.timeout = config.timeout || 30000; // 30 seconds default
    this.maxRetries = config.maxRetries || 3;
    this.retryDelay = config.retryDelay || 1000; // ms between retries
    this.rateLimitDelay = config.rateLimitDelay || 100; // ms between requests
    this.errorHandler = new ErrorHandler();
    this.requestQueue = [];
    this.isProcessing = false;
    this.lastRequestTime = 0;
    this.requestCount = 0;
    this.connectionState = 'disconnected';
    this.healthCheckInterval = config.healthCheckInterval || 60000; // 1 minute
    this.startHealthCheck();
  }

  /**
   * Validate API credentials
   */
  validateCredentials() {
    if (!this.apiKey || !this.secret) {
      throw new Error(`${this.exchangeId}: Missing API credentials (apiKey or secret)`);
    }
  }

  /**
   * Make HTTP request with retry logic and rate limiting
   */
  async makeRequest(method, endpoint, options = {}) {
    // Rate limiting
    await this.enforceRateLimit();

    let lastError;
    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      try {
        const response = await this._executeRequest(method, endpoint, options);
        this.requestCount++;
        this.connectionState = 'connected';
        return response;
      } catch (error) {
        lastError = error;
        
        // Don't retry on auth errors or validation errors
        if (error.status === 401 || error.status === 403 || error.status === 400) {
          throw error;
        }

        // Retry on transient errors
        if (attempt < this.maxRetries - 1) {
          const delayMs = this.retryDelay * Math.pow(2, attempt); // Exponential backoff
          console.warn(
            `[${this.exchangeId}] Request failed (attempt ${attempt + 1}/${this.maxRetries}), ` +
            `retrying in ${delayMs}ms: ${error.message}`
          );
          await new Promise(resolve => setTimeout(resolve, delayMs));
        }
      }
    }

    this.connectionState = 'disconnected';
    this.errorHandler.handleError(`${this.exchangeId}.makeRequest`, lastError);
    throw lastError;
  }

  /**
   * Placeholder for actual request execution (override in subclasses)
   */
  async _executeRequest(method, endpoint, options) {
    throw new Error('_executeRequest must be implemented by subclass');
  }

  /**
   * Enforce rate limiting between requests
   */
  async enforceRateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimitDelay) {
      await new Promise(resolve => 
        setTimeout(resolve, this.rateLimitDelay - timeSinceLastRequest)
      );
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * Test connection to exchange
   */
  async testConnection() {
    try {
      const response = await this.makeRequest('GET', '/api/v3/ping', {
        timeout: this.timeout
      });
      
      this.connectionState = 'connected';
      return {
        success: true,
        exchange: this.exchangeId,
        timestamp: Date.now(),
        latency: Date.now() - response.requestTime
      };
    } catch (error) {
      this.connectionState = 'error';
      this.errorHandler.handleError(`${this.exchangeId}.testConnection`, error);
      return {
        success: false,
        exchange: this.exchangeId,
        error: error.message,
        timestamp: Date.now()
      };
    }
  }

  /**
   * Get connection status
   */
  getStatus() {
    return {
      exchange: this.exchangeId,
      state: this.connectionState,
      requests: this.requestCount,
      lastRequest: this.lastRequestTime,
      credentials: {
        hasApiKey: !!this.apiKey,
        hasSecret: !!this.secret
      }
    };
  }

  /**
   * Start periodic health check
   */
  startHealthCheck() {
    if (this.healthCheckInterval <= 0) return;

    this.healthCheckTimer = setInterval(async () => {
      try {
        await this.testConnection();
      } catch (error) {
        console.error(`[${this.exchangeId}] Health check failed:`, error.message);
        this.connectionState = 'error';
      }
    }, this.healthCheckInterval);
  }

  /**
   * Stop health check
   */
  stopHealthCheck() {
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }
  }

  /**
   * Validate order parameters
   */
  validateOrderParams(params) {
    const required = ['symbol', 'side', 'quantity'];
    
    for (const field of required) {
      if (!params[field]) {
        throw new Error(`Missing required parameter: ${field}`);
      }
    }

    if (!['buy', 'sell'].includes(params.side?.toLowerCase?.() || '')) {
      throw new Error('Invalid side: must be "buy" or "sell"');
    }

    if (params.quantity <= 0) {
      throw new Error('Quantity must be greater than 0');
    }
  }

  /**
   * Parse standard error response
   */
  parseError(error) {
    return {
      code: error.code || 'UNKNOWN_ERROR',
      message: error.message || 'Unknown error',
      status: error.status || 500,
      exchange: this.exchangeId,
      timestamp: Date.now()
    };
  }

  /**
   * Cleanup resources
   */
  destroy() {
    this.stopHealthCheck();
    this.requestQueue = [];
  }
}