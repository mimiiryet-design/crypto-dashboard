/**
 * Exchange Client Factory
 * Centralized factory for creating and managing exchange clients
 * Provides:
 * - Standardized client creation
 * - Credential validation
 * - Client pooling/caching
 * - Error handling
 * - Configuration management
 */

import { BinanceClient } from './BinanceClient';
import { CoinbaseClient } from './CoinbaseClient';
import { KrakenClient } from './KrakenClient';
import { KucoinClient } from './KucoinClient';
import { getExchangeConfig, validateCredentials, mergeConfig } from './ExchangeConfig';
import { ErrorHandler } from '../ErrorHandler';

export class ExchangeClientFactory {
  constructor() {
    this.clients = new Map(); // Cache for created clients
    this.errorHandler = new ErrorHandler();
    this.clientRegistry = {
      binance: BinanceClient,
      coinbase: CoinbaseClient,
      kraken: KrakenClient,
      kucoin: KucoinClient
    };
  }

  /**
   * Create or get cached exchange client
   * @param {string} exchangeId - Exchange identifier
   * @param {object} credentials - API credentials { apiKey, secret, passphrase? }
   * @param {object} options - Optional configuration overrides
   * @returns {Promise<BaseExchangeClient>}
   */
  async createClient(exchangeId, credentials = {}, options = {}) {
    try {
      // Validate inputs
      if (!exchangeId) {
        throw new Error('Exchange ID is required');
      }

      // Get base configuration
      const config = mergeConfig(exchangeId.toLowerCase(), options);

      // Validate credentials
      const validation = validateCredentials(exchangeId, credentials);
      if (!validation.valid) {
        throw new Error(`Invalid credentials for ${config.name}: ${validation.errors.join(', ')}`);
      }

      // Check cache
      const cacheKey = `${exchangeId}:${credentials.apiKey || 'demo'}`;
      if (this.clients.has(cacheKey)) {
        console.log(`[ExchangeFactory] Returning cached client for ${config.name}`);
        return this.clients.get(cacheKey);
      }

      // Create new client
      const ClientClass = this.clientRegistry[exchangeId.toLowerCase()];
      if (!ClientClass) {
        throw new Error(`No client implementation for exchange: ${exchangeId}`);
      }

      const clientConfig = {
        ...config,
        ...credentials
      };

      const client = new ClientClass(clientConfig);

      // Validate connection
      const testResult = await client.testConnection();
      if (!testResult.success) {
        throw new Error(`Failed to connect to ${config.name}: ${testResult.error}`);
      }

      // Cache and return
      this.clients.set(cacheKey, client);
      console.log(`[ExchangeFactory] Created new client for ${config.name}`);

      return client;
    } catch (error) {
      this.errorHandler.handleError('ExchangeClientFactory.createClient', error);
      throw error;
    }
  }

  /**
   * Create multiple clients
   */
  async createMultipleClients(exchanges) {
    const clients = {};
    const errors = {};

    for (const [exchangeId, credentials] of Object.entries(exchanges)) {
      try {
        clients[exchangeId] = await this.createClient(exchangeId, credentials);
      } catch (error) {
        errors[exchangeId] = error.message;
      }
    }

    return {
      clients,
      errors,
      successful: Object.keys(clients).length,
      failed: Object.keys(errors).length
    };
  }

  /**
   * Get cached client
   */
  getClient(exchangeId, apiKey) {
    const cacheKey = `${exchangeId}:${apiKey || 'demo'}`;
    return this.clients.get(cacheKey);
  }

  /**
   * Check if client is cached
   */
  hasClient(exchangeId, apiKey) {
    const cacheKey = `${exchangeId}:${apiKey || 'demo'}`;
    return this.clients.has(cacheKey);
  }

  /**
   * Get all active clients
   */
  getAllClients() {
    return Array.from(this.clients.values());
  }

  /**
   * Get status of all clients
   */
  getStatus() {
    return {
      totalClients: this.clients.size,
      clients: Array.from(this.clients.values()).map(client => client.getStatus?.() || {
        exchange: client.exchangeId,
        state: 'unknown'
      })
    };
  }

  /**
   * Remove cached client
   */
  removeClient(exchangeId, apiKey) {
    const cacheKey = `${exchangeId}:${apiKey || 'demo'}`;
    const client = this.clients.get(cacheKey);
    
    if (client && typeof client.destroy === 'function') {
      client.destroy();
    }
    
    this.clients.delete(cacheKey);
  }

  /**
   * Clear all cached clients
   */
  clearCache() {
    for (const client of this.clients.values()) {
      if (typeof client.destroy === 'function') {
        client.destroy();
      }
    }
    this.clients.clear();
  }

  /**
   * Test all active clients
   */
  async testAllConnections() {
    const results = {};

    for (const [cacheKey, client] of this.clients.entries()) {
      const [exchangeId] = cacheKey.split(':');
      try {
        results[exchangeId] = await client.testConnection();
      } catch (error) {
        results[exchangeId] = {
          success: false,
          error: error.message,
          exchange: exchangeId
        };
      }
    }

    return results;
  }
}

// Export singleton instance
export const exchangeClientFactory = new ExchangeClientFactory();

/**
 * Convenience function to create a client quickly
 */
export async function createExchangeClient(exchangeId, credentials, options) {
  return exchangeClientFactory.createClient(exchangeId, credentials, options);
}

/**
 * Convenience function to get factory singleton
 */
export function getExchangeClientFactory() {
  return exchangeClientFactory;
}