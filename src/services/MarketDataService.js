/**
 * Market Data Service - Handles real-time and historical data
 * Dramatically improved data management for personal trading
 */

import axios from 'axios';
import { 
  errorHandler, 
  NetworkError, 
  APIError, 
  WebSocketError, 
  DataProcessingError,
  ErrorTypes,
  ErrorSeverity 
} from './ErrorHandler.js';
import { transformBinanceData, transformKlineData } from '../utils/DataUtils.js';
import { apiConfig } from '../utils/ApiConfig.js';

export class MarketDataService {
  constructor() {
    this.wsConnections = new Map();
    this.dataCache = new Map();
    this.subscribers = new Map();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
  }

  // Subscribe to real-time price updates
  subscribe(symbol, callback) {
    if (!this.subscribers.has(symbol)) {
      this.subscribers.set(symbol, new Set());
    }
    this.subscribers.get(symbol).add(callback);
    
    // Start WebSocket connection if not exists
    if (!this.wsConnections.has(symbol)) {
      this.connectWebSocket(symbol);
    }
    
    // Return unsubscribe function
    return () => {
      const symbolSubscribers = this.subscribers.get(symbol);
      if (symbolSubscribers) {
        symbolSubscribers.delete(callback);
        if (symbolSubscribers.size === 0) {
          this.disconnectWebSocket(symbol);
        }
      }
    };
  }

  // Connect to Binance WebSocket
  connectWebSocket(symbol) {
    // Prevent multiple simultaneous connection attempts for same symbol
    if (this.wsConnections.has(symbol)) {
      console.log(`⚠️ WebSocket already connecting for ${symbol}, skipping duplicate attempt`);
      return;
    }

    const streamName = `${symbol.toLowerCase()}@ticker`;
    const wsUrl = `ws://localhost:3001/ws/tunnel?stream=${encodeURIComponent(streamName)}`;
    
    try {
      const ws = new WebSocket(wsUrl);
      let isConnected = false;
      
      ws.onopen = () => {
        isConnected = true;
        console.log(`✅ Connected to ${symbol} WebSocket`);
        this.reconnectAttempts = 0;
      };
      
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const marketData = transformBinanceData(data);
          
          // Cache the data
          this.dataCache.set(symbol, marketData);
          
          // Notify all subscribers
          const subscribers = this.subscribers.get(symbol);
          if (subscribers) {
            subscribers.forEach(callback => {
              try {
                callback(marketData);
              } catch (callbackError) {
                errorHandler.handleError(
                  new DataProcessingError(
                    `Error in WebSocket callback for ${symbol}`,
                    { symbol, callbackError: callbackError.message }
                  ),
                  { showToast: false }
                );
              }
            });
          }
        } catch (error) {
          errorHandler.handleError(
            new DataProcessingError(
              `Error parsing WebSocket data for ${symbol}`,
              { symbol, rawData: event.data, error: error.message }
            ),
            { showToast: false }
          );
        }
      };
      
      ws.onclose = (event) => {
        console.log(`❌ ${symbol} WebSocket closed (code: ${event.code})`);
        this.wsConnections.delete(symbol);
        
        if (!event.wasClean && isConnected) {
          errorHandler.handleError(
            new WebSocketError(
              `WebSocket connection closed unexpectedly for ${symbol}`,
              { symbol, code: event.code, reason: event.reason }
            ),
            { showToast: false }
          );
        }
        
        // Only attempt reconnect if there are still subscribers
        if (this.subscribers.has(symbol) && this.subscribers.get(symbol).size > 0) {
          this.handleReconnect(symbol);
        }
      };
      
      ws.onerror = (error) => {
        console.error(`⚠️ WebSocket error for ${symbol}:`, error.message);
        // Mark as failed to prevent reconnection spam
        this.wsConnections.delete(symbol);
      };
      
      this.wsConnections.set(symbol, ws);
    } catch (error) {
      console.error(`Failed to create WebSocket connection for ${symbol}:`, error.message);
      this.wsConnections.delete(symbol);
    }
  }

  // Handle reconnection logic with exponential backoff
  handleReconnect(symbol) {
    // Only attempt reconnect a limited number of times
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.warn(`❌ Max reconnection attempts (${this.maxReconnectAttempts}) reached for ${symbol}. Giving up.`);
      return;
    }

    this.reconnectAttempts++;
    const delayMs = Math.min(this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1), 30000); // Max 30s
    console.log(`🔄 Reconnecting to ${symbol} in ${(delayMs / 1000).toFixed(1)}s (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
    
    setTimeout(() => {
      if (this.subscribers.has(symbol) && this.subscribers.get(symbol).size > 0) {
        // Check if not already connecting
        if (!this.wsConnections.has(symbol)) {
          this.connectWebSocket(symbol);
        }
      }
    }, delayMs);
  }

  // Disconnect WebSocket
  disconnectWebSocket(symbol) {
    const ws = this.wsConnections.get(symbol);
    if (ws) {
      ws.close();
      this.wsConnections.delete(symbol);
    }
  }

  // Transform Binance data to our format (now using unified utility)
  // This method is kept for backward compatibility but delegates to the utility
  transformBinanceData(data) {
    return transformBinanceData(data);
  }

  // Get historical data for backtesting
  async getHistoricalData(symbol, interval = '1h', limit = 500) {
    return await errorHandler.withRetry(async () => {
      try {
        const url = apiConfig.getBinanceUrl('/api/v3/klines');
        const response = await axios.get(url, {
          params: {
            symbol: symbol,
            interval: interval,
            limit: limit
          },
          timeout: 10000
        });

        if (!response.data || !Array.isArray(response.data)) {
          throw new DataProcessingError(
            `Invalid historical data format for ${symbol}`,
            { symbol, interval, limit, responseData: response.data }
          );
        }

        return transformKlineData(response.data);
      } catch (error) {
        if (error.response) {
          throw new APIError(
            `Binance API error for historical data: ${error.response.data?.msg || error.message}`,
            error.response.status,
            { symbol, interval, limit, url: error.config?.url }
          );
        } else if (error.request) {
          throw new NetworkError(
            `Network error fetching historical data for ${symbol}`,
            { symbol, interval, limit, timeout: error.code === 'ECONNABORTED' }
          );
        }
        throw error;
      }
    }, {
      maxRetries: 3,
      retryCondition: (error) => {
        return error instanceof NetworkError || 
               (error instanceof APIError && [429, 500, 502, 503, 504].includes(error.statusCode));
      }
    });
  }

  // Get current market data (REST API fallback)
  async getCurrentData(symbol) {
    return await errorHandler.withRetry(async () => {
      try {
        const url = apiConfig.getBinanceUrl('/api/v3/ticker/24hr');
        const response = await axios.get(url, {
          params: { symbol },
          timeout: 8000
        });

        if (!response.data) {
          throw new DataProcessingError(
            `No data received for ${symbol}`,
            { symbol, response: response.status }
          );
        }

        return transformBinanceData({
          s: response.data.symbol,
          c: response.data.lastPrice,
          P: response.data.priceChangePercent,
          p: response.data.priceChange,
          v: response.data.volume,
          h: response.data.highPrice,
          l: response.data.lowPrice
        });
      } catch (error) {
        if (error.response) {
          throw new APIError(
            `Binance API error for current data: ${error.response.data?.msg || error.message}`,
            error.response.status,
            { symbol, url: error.config?.url }
          );
        } else if (error.request) {
          throw new NetworkError(
            `Network error fetching current data for ${symbol}`,
            { symbol, timeout: error.code === 'ECONNABORTED' }
          );
        }
        throw error;
      }
    }, {
      maxRetries: 2,
      retryCondition: (error) => {
        return error instanceof NetworkError || 
               (error instanceof APIError && [429, 500, 502, 503, 504].includes(error.statusCode));
      }
    });
  }

  // Get cached data
  getCachedData(symbol) {
    return this.dataCache.get(symbol);
  }

  // Cleanup all connections
  cleanup() {
    this.wsConnections.forEach((ws, symbol) => {
      ws.close();
    });
    this.wsConnections.clear();
    this.subscribers.clear();
    this.dataCache.clear();
  }
}

// Singleton instance
export const marketDataService = new MarketDataService();