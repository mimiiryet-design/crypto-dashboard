/**
 * API Key Management System
 * Secure storage, validation, and management of crypto API keys
 * Supports multiple providers with fallback priority
 */

import CryptoJS from 'crypto-js';
import { CoinbaseJWTSigner } from '../utils/CoinbaseJWTSigner.js';

export class ApiKeyManager {
  constructor() {
    this.providers = {
      coingecko: {
        name: 'CoinGecko',
        priority: 1,
        baseUrl: 'https://api.coingecko.com/api/v3',
        rateLimit: 50, // requests per minute for free tier
        requiresKey: false, // Free tier doesn't require key
        testEndpoint: '/ping',
        features: ['market_data', 'historical', 'trending'],
        description: 'Free tier available, excellent for general market data'
      },
      coinapi: {
        name: 'CoinAPI',
        priority: 2,
        baseUrl: 'https://rest.coinapi.io/v1',
        rateLimit: 100, // requests per day for free tier
        requiresKey: true,
        testEndpoint: '/exchangerate/BTC/USDT',
        features: ['market_data', 'historical', 'real_time', 'trading'],
        description: 'Professional API with comprehensive data'
      },
      binance: {
        name: 'Binance',
        priority: 3,
        baseUrl: 'https://api.binance.com/api/v3',
        rateLimit: 1200, // requests per minute
        requiresKey: false, // Public endpoints don't require key
        testEndpoint: '/ping',
        features: ['market_data', 'historical', 'real_time'],
        description: 'High-performance trading data'
      },
      binance_us: {
        name: 'Binance US',
        priority: 4,
        baseUrl: 'https://api.binance.us/api/v3',
        rateLimit: 1200,
        requiresKey: false,
        testEndpoint: '/ping',
        features: ['market_data', 'historical', 'real_time'],
        description: 'US-compliant trading data'
      },
      coinbase: {
        name: 'Coinbase Advanced Trade',
        priority: 5,
        baseUrl: 'https://api.coinbase.com/api/v3/brokerage',
        rateLimit: 10000, // requests per hour
        requiresKey: true,
        testEndpoint: '/accounts',
        features: ['market_data', 'historical', 'real_time', 'trading', 'portfolio'],
        description: 'Coinbase Advanced Trade API with full trading capabilities'
      }
    };

    this.apiKeys = new Map();
    this.healthStatus = new Map();
    this.rateLimiters = new Map();
    this.encryptionKey = null;
    this.storageMethod = 'localStorage'; // 'localStorage' or 'encrypted'
    
    // Initialize health monitoring
    this.initializeHealthMonitoring();
    this.loadStoredKeys();
  }

  /**
   * Set storage method and encryption key
   */
  setStorageMethod(method, password = null) {
    this.storageMethod = method;
    if (method === 'encrypted' && password) {
      this.encryptionKey = CryptoJS.SHA256(password).toString();
      // Re-save keys with new encryption
      this.saveKeys();
    }
  }

  /**
   * Store API key for a provider
   */
  setApiKey(provider, apiKey, secret = null, passphrase = null) {
    if (!this.providers[provider]) {
      throw new Error(`Unknown provider: ${provider}`);
    }

    const keyData = {
      apiKey,
      secret,
      passphrase,
      provider,
      timestamp: Date.now(),
      validated: false
    };

    this.apiKeys.set(provider, keyData);
    this.saveKeys();
    
    // Validate the key immediately
    this.validateApiKey(provider);
    
    return true;
  }

  /**
   * Get API key for a provider
   */
  getApiKey(provider) {
    return this.apiKeys.get(provider);
  }

  /**
   * Remove API key for a provider
   */
  removeApiKey(provider) {
    this.apiKeys.delete(provider);
    this.healthStatus.delete(provider);
    this.saveKeys();
  }

  /**
   * Get all configured providers sorted by priority
   */
  getAvailableProviders() {
    const providers = Array.from(this.apiKeys.keys())
      .map(provider => ({
        ...this.providers[provider],
        id: provider,
        hasKey: true,
        health: this.healthStatus.get(provider) || { status: 'unknown' }
      }));

    // Add providers that don't require keys
    Object.entries(this.providers).forEach(([id, config]) => {
      if (!config.requiresKey && !providers.find(p => p.id === id)) {
        providers.push({
          ...config,
          id,
          hasKey: false,
          health: this.healthStatus.get(id) || { status: 'unknown' }
        });
      }
    });

    return providers.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Get the best available provider for a feature
   */
  getBestProvider(feature = 'market_data') {
    const availableProviders = this.getAvailableProviders()
      .filter(provider => {
        const hasFeature = provider.features.includes(feature);
        const isHealthy = provider.health.status === 'healthy';
        const hasValidKey = !provider.requiresKey || (provider.hasKey && this.apiKeys.get(provider.id)?.validated);
        
        return hasFeature && (isHealthy || provider.health.status === 'unknown') && hasValidKey;
      });

    return availableProviders[0] || null;
  }

  /**
   * Validate API key for a provider
   */
  async validateApiKey(provider) {
    const providerConfig = this.providers[provider];
    const keyData = this.apiKeys.get(provider);

    if (!providerConfig) {
      throw new Error(`Unknown provider: ${provider}`);
    }

    try {
      const headers = {};
      
      // Add authentication headers based on provider
      if (keyData && keyData.apiKey) {
        switch (provider) {
          case 'coinapi':
            headers['X-CoinAPI-Key'] = keyData.apiKey;
            break;
          case 'coingecko':
            // CoinGecko Pro API key goes in header
            if (keyData.apiKey !== 'free') {
              headers['x-cg-pro-api-key'] = keyData.apiKey;
            }
            break;
          case 'binance':
          case 'binance_us':
            // For public endpoints, no key needed
            // For private endpoints, would need signature
            break;
          case 'coinbase':
            // Coinbase CDP uses JWT authentication
            if (keyData.apiKey && keyData.secret) {
              try {
                const jwt = await CoinbaseJWTSigner.generateJWT(keyData.apiKey, keyData.secret);
                headers['Authorization'] = `Bearer ${jwt}`;
              } catch (error) {
                console.error('Failed to generate Coinbase JWT:', error);
                // Fallback to old method
                const jwt = this.generateCoinbaseJWT(keyData.apiKey, keyData.secret);
                headers['Authorization'] = `Bearer ${jwt}`;
              }
            }
            break;
        }
      }

      const startTime = Date.now();
      const response = await fetch(`${providerConfig.baseUrl}${providerConfig.testEndpoint}`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(5000)
      });

      const responseTime = Date.now() - startTime;
      const isValid = response.ok;
      
      if (keyData) {
        keyData.validated = isValid;
        keyData.lastValidated = Date.now();
      }

      this.updateHealthStatus(provider, {
        status: isValid ? 'healthy' : 'error',
        lastCheck: Date.now(),
        error: isValid ? null : `HTTP ${response.status}`,
        responseTime
      });

      return isValid;
    } catch (error) {
      if (keyData) {
        keyData.validated = false;
        keyData.lastValidated = Date.now();
      }

      this.updateHealthStatus(provider, {
        status: 'error',
        lastCheck: Date.now(),
        error: error.message,
        responseTime: null
      });

      console.warn(`API key validation failed for ${provider}:`, error.message);
      return false;
    }
  }

  /**
   * Update health status for a provider
   */
  updateHealthStatus(provider, status) {
    this.healthStatus.set(provider, status);
    
    // Emit health status change event
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('apiHealthChange', {
        detail: { provider, status }
      }));
    }
  }

  /**
   * Initialize health monitoring
   */
  initializeHealthMonitoring() {
    // DISABLED: Health checks cause CORS errors from browser-based API calls
    // These should be done server-side via backend proxy instead
    // TODO: Implement health checks on backend server instead
    
    // Check health every 5 minutes
    // setInterval(() => {
    //   this.checkAllProvidersHealth();
    // }, 5 * 60 * 1000);

    // Initial health check after 1 second
    // setTimeout(() => {
    //   this.checkAllProvidersHealth();
    // }, 1000);
  }

  /**
   * Check health of all providers
   */
  async checkAllProvidersHealth() {
    const providers = this.getAvailableProviders();
    
    for (const provider of providers) {
      try {
        await this.validateApiKey(provider.id);
      } catch (error) {
        console.warn(`Health check failed for ${provider.name}:`, error.message);
      }
    }
  }

  /**
   * Check rate limiting for a provider
   */
  checkRateLimit(provider) {
    const now = Date.now();
    const rateLimiter = this.rateLimiters.get(provider) || { 
      requests: [], 
      limit: this.providers[provider]?.rateLimit || 60 
    };
    
    // Clean old requests (older than 1 minute)
    rateLimiter.requests = rateLimiter.requests.filter(timestamp => now - timestamp < 60000);
    
    // Check if we're at the limit
    if (rateLimiter.requests.length >= rateLimiter.limit) {
      return false;
    }
    
    // Add current request
    rateLimiter.requests.push(now);
    this.rateLimiters.set(provider, rateLimiter);
    
    return true;
  }

  /**
   * Get rate limit status for a provider
   */
  getRateLimitStatus(provider) {
    const rateLimiter = this.rateLimiters.get(provider);
    const limit = this.providers[provider]?.rateLimit || 60;
    
    if (!rateLimiter) {
      return { used: 0, limit, remaining: limit };
    }
    
    const now = Date.now();
    const recentRequests = rateLimiter.requests.filter(timestamp => now - timestamp < 60000);
    
    return {
      used: recentRequests.length,
      limit: rateLimiter.limit,
      remaining: rateLimiter.limit - recentRequests.length
    };
  }

  /**
   * Save keys to storage
   */
  saveKeys() {
    try {
      const keysData = {};
      
      this.apiKeys.forEach((value, key) => {
        keysData[key] = value;
      });

      const dataToStore = JSON.stringify(keysData);
      
      if (this.storageMethod === 'encrypted' && this.encryptionKey) {
        const encrypted = CryptoJS.AES.encrypt(dataToStore, this.encryptionKey).toString();
        localStorage.setItem('crypto_dashboard_api_keys_encrypted', encrypted);
        localStorage.setItem('crypto_dashboard_storage_method', 'encrypted');
      } else {
        localStorage.setItem('crypto_dashboard_api_keys', dataToStore);
        localStorage.setItem('crypto_dashboard_storage_method', 'localStorage');
      }
    } catch (error) {
      console.error('Failed to save API keys:', error);
    }
  }

  /**
   * Load keys from storage
   */
  loadStoredKeys() {
    try {
      const storageMethod = localStorage.getItem('crypto_dashboard_storage_method') || 'localStorage';
      this.storageMethod = storageMethod;

      let keysData = {};

      if (storageMethod === 'encrypted') {
        const encrypted = localStorage.getItem('crypto_dashboard_api_keys_encrypted');
        if (encrypted && this.encryptionKey) {
          const decrypted = CryptoJS.AES.decrypt(encrypted, this.encryptionKey).toString(CryptoJS.enc.Utf8);
          if (decrypted) {
            keysData = JSON.parse(decrypted);
          }
        }
      } else {
        const stored = localStorage.getItem('crypto_dashboard_api_keys');
        if (stored) {
          keysData = JSON.parse(stored);
        }
      }

      Object.entries(keysData).forEach(([provider, data]) => {
        this.apiKeys.set(provider, data);
      });

    } catch (error) {
      console.error('Failed to load API keys:', error);
    }
  }

  /**
   * Export configuration (without sensitive data)
   */
  exportConfiguration() {
    const config = {
      providers: Object.keys(this.providers),
      configuredProviders: Array.from(this.apiKeys.keys()),
      healthStatus: Object.fromEntries(this.healthStatus),
      storageMethod: this.storageMethod,
      timestamp: Date.now()
    };

    return config;
  }

  /**
   * Get provider statistics
   */
  getProviderStats() {
    const stats = {};
    
    Object.keys(this.providers).forEach(provider => {
      const health = this.healthStatus.get(provider);
      const rateLimit = this.getRateLimitStatus(provider);
      const hasKey = this.apiKeys.has(provider);
      
      stats[provider] = {
        name: this.providers[provider].name,
        priority: this.providers[provider].priority,
        hasKey,
        validated: hasKey ? this.apiKeys.get(provider).validated : null,
        health: health?.status || 'unknown',
        lastCheck: health?.lastCheck || null,
        rateLimit,
        features: this.providers[provider].features,
        description: this.providers[provider].description
      };
    });

    return stats;
  }

  /**
   * Generate JWT token for Coinbase CDP authentication
   */
  generateCoinbaseJWT(keyName, privateKey) {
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
      const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
      const encodedPayload = btoa(JSON.stringify(payload)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

      // Create signature (simplified - in production you'd use proper crypto library)
      const message = `${encodedHeader}.${encodedPayload}`;
      
      // For now, return a placeholder JWT structure
      // In production, you'd use the private key to sign this
      const signature = btoa(`signature_${Date.now()}`).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
      
      return `${encodedHeader}.${encodedPayload}.${signature}`;
    } catch (error) {
      console.error('Failed to generate Coinbase JWT:', error);
      return null;
    }
  }

  /**
   * Clear all data
   */
  clearAllData() {
    this.apiKeys.clear();
    this.healthStatus.clear();
    this.rateLimiters.clear();
    localStorage.removeItem('crypto_dashboard_api_keys');
    localStorage.removeItem('crypto_dashboard_api_keys_encrypted');
    localStorage.removeItem('crypto_dashboard_storage_method');
  }
}

// Singleton instance
export const apiKeyManager = new ApiKeyManager();