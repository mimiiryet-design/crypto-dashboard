/**
 * ⚡ BINANCE WEBSOCKET SERVICE ⚡
 * 
 * Authenticated WebSocket streams for real-time market data
 * Connects to Binance User Data Streams (UDS) for authenticated updates
 * Supports multiple symbol subscriptions with automatic reconnection
 */

import crypto from 'crypto';

export class BinanceWebSocketService {
  constructor(apiKey, apiSecret, options = {}) {
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.baseUrl = 'wss://stream.binance.us:9443/ws';
    this.userDataBaseUrl = 'wss://stream.binance.us:9443/ws';
    
    this.config = {
      reconnectDelay: options.reconnectDelay || 3000,
      maxReconnectAttempts: options.maxReconnectAttempts || 10,
      heartbeatInterval: options.heartbeatInterval || 30000,
      ...options
    };

    this.subscriptions = new Map(); // { symbol -> { ws, handlers } }
    this.listenKey = null;
    this.userDataWs = null;
    this.reconnectAttempts = new Map();
    this.heartbeatIntervals = new Map();

    console.log('✅ [BinanceWebSocketService] Initialized');
  }

  /**
   * Generate WebSocket signature for authenticated requests
   */
  generateSignature(data) {
    return crypto
      .createHmac('sha256', this.apiSecret)
      .update(data)
      .digest('hex');
  }

  /**
   * Create listen key for User Data Stream (valid for 60 minutes)
   */
  async createListenKey() {
    try {
      const timestamp = Date.now();
      const signature = this.generateSignature(`timestamp=${timestamp}`);
      
      const response = await fetch('/api/binance/userDataStream', {
        method: 'POST',
        headers: {
          'X-MBX-APIKEY': this.apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ timestamp, signature })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      this.listenKey = data.listenKey;
      console.log(`🔑 [BinanceWebSocket] Listen key created: ${this.listenKey.substring(0, 10)}...`);
      
      // Extend listen key every 30 minutes (valid for 60 min, refresh at 30)
      this.startListenKeyRefresh();
      return this.listenKey;
    } catch (err) {
      console.error('❌ [BinanceWebSocket] Failed to create listen key:', err);
      return null;
    }
  }

  /**
   * Refresh listen key to keep it alive
   */
  startListenKeyRefresh() {
    if (this.listenKeyRefreshInterval) {
      clearInterval(this.listenKeyRefreshInterval);
    }

    this.listenKeyRefreshInterval = setInterval(async () => {
      try {
        const timestamp = Date.now();
        const signature = this.generateSignature(`listenKey=${this.listenKey}&timestamp=${timestamp}`);
        
        const response = await fetch('/api/binance/api/v3/userDataStream', {
          method: 'PUT',
          headers: {
            'X-MBX-APIKEY': this.apiKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ listenKey: this.listenKey, timestamp, signature })
        });

        if (response.ok) {
          console.log('🔄 [BinanceWebSocket] Listen key refreshed via backend proxy');
        } else {
          console.warn(`⚠️ [BinanceWebSocket] Failed to refresh listen key: ${response.status}`);
        }
      } catch (err) {
        console.error('❌ [BinanceWebSocket] Listen key refresh failed:', err);
      }
    }, 30 * 60 * 1000); // Refresh every 30 minutes
  }

  /**
   * Subscribe to real-time kline (candle) updates for a symbol
   */
  subscribeToCandleStream(symbol, interval = '1m', handlers = {}) {
    const streamName = `${symbol.toLowerCase()}@kline_${interval}`;
    const wsUrl = `${this.baseUrl}/${streamName}`;

    return this._connectWebSocket(wsUrl, symbol, {
      onMessage: handlers.onMessage,
      onError: handlers.onError,
      onClose: handlers.onClose
    });
  }

  /**
   * Subscribe to multiple symbols for kline updates
   */
  subscribeToMultipleCandles(symbols, interval = '1m', handlers = {}) {
    const streams = symbols.map(symbol => `${symbol.toLowerCase()}@kline_${interval}`).join('/');
    const wsUrl = `${this.baseUrl}/stream?streams=${streams}`;

    return this._connectWebSocket(wsUrl, `MULTI_${symbols.join('_')}`, {
      onMessage: handlers.onMessage,
      onError: handlers.onError,
      onClose: handlers.onClose
    });
  }

  /**
   * Subscribe to 24h ticker updates (includes volume, price changes)
   */
  subscribeTo24hTicker(symbol, handlers = {}) {
    const streamName = `${symbol.toLowerCase()}@ticker`;
    const wsUrl = `${this.baseUrl}/${streamName}`;

    return this._connectWebSocket(wsUrl, symbol, {
      onMessage: handlers.onMessage,
      onError: handlers.onError,
      onClose: handlers.onClose
    });
  }

  /**
   * Subscribe to User Data Stream (account updates, order fills)
   * Requires authenticated listen key
   */
  async subscribeToUserDataStream(handlers = {}) {
    const listenKey = await this.createListenKey();
    if (!listenKey) {
      console.error('❌ [BinanceWebSocket] Failed to get listen key');
      return false;
    }

    const wsUrl = `${this.userDataBaseUrl}/${listenKey}`;
    return this._connectWebSocket(wsUrl, 'USER_DATA', {
      onMessage: handlers.onMessage,
      onError: handlers.onError,
      onClose: handlers.onClose,
      isUserData: true
    });
  }

  /**
   * Internal WebSocket connection handler
   */
  _connectWebSocket(wsUrl, identifier, handlers) {
    return new Promise((resolve, reject) => {
      try {
        const ws = new WebSocket(wsUrl);
        let isConnected = false;

        ws.onopen = () => {
          isConnected = true;
          this.reconnectAttempts.set(identifier, 0);
          console.log(`✅ [BinanceWebSocket] Connected: ${identifier}`);
          resolve({ ws, identifier, isConnected: true });
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            
            // Handle stream messages
            if (data.stream) {
              // Multi-stream format
              if (handlers.onMessage) {
                handlers.onMessage(data.data, data.stream);
              }
            } else if (data.k) {
              // Kline message
              if (handlers.onMessage) {
                handlers.onMessage(data);
              }
            } else if (data.e === 'outboundAccountPosition' || data.e === 'executionReport') {
              // User data stream message
              if (handlers.onMessage) {
                handlers.onMessage(data);
              }
            } else {
              // Generic ticker or other messages
              if (handlers.onMessage) {
                handlers.onMessage(data);
              }
            }
          } catch (err) {
            console.error(`❌ [BinanceWebSocket] Message parse error (${identifier}):`, err);
          }
        };

        ws.onerror = (error) => {
          console.error(`❌ [BinanceWebSocket] Error (${identifier}):`, error);
          if (handlers.onError) {
            handlers.onError(error);
          }
          if (!isConnected) {
            reject(error);
          }
        };

        ws.onclose = () => {
          console.warn(`⚠️ [BinanceWebSocket] Closed: ${identifier}`);
          this._handleReconnection(wsUrl, identifier, handlers);
          if (handlers.onClose) {
            handlers.onClose();
          }
        };

        // Store subscription
        this.subscriptions.set(identifier, { ws, handlers });
      } catch (err) {
        console.error(`❌ [BinanceWebSocket] Connection failed (${identifier}):`, err);
        reject(err);
      }
    });
  }

  /**
   * Handle WebSocket reconnection with exponential backoff
   */
  _handleReconnection(wsUrl, identifier, handlers) {
    const attempts = this.reconnectAttempts.get(identifier) || 0;

    if (attempts >= this.config.maxReconnectAttempts) {
      console.error(`❌ [BinanceWebSocket] Max reconnection attempts reached (${identifier})`);
      this.subscriptions.delete(identifier);
      return;
    }

    const delay = Math.min(this.config.reconnectDelay * Math.pow(2, attempts), 30000);
    console.log(`🔄 [BinanceWebSocket] Reconnecting (${identifier}) in ${delay}ms (attempt ${attempts + 1}/${this.config.maxReconnectAttempts})`);

    setTimeout(() => {
      this._connectWebSocket(wsUrl, identifier, handlers).catch(err => {
        console.error(`❌ [BinanceWebSocket] Reconnection failed (${identifier}):`, err);
      });
    }, delay);

    this.reconnectAttempts.set(identifier, attempts + 1);
  }

  /**
   * Unsubscribe from a stream
   */
  unsubscribe(identifier) {
    const subscription = this.subscriptions.get(identifier);
    if (subscription && subscription.ws) {
      subscription.ws.close();
      this.subscriptions.delete(identifier);
      console.log(`🗑️ [BinanceWebSocket] Unsubscribed: ${identifier}`);
    }
  }

  /**
   * Unsubscribe from all streams
   */
  unsubscribeAll() {
    this.subscriptions.forEach((subscription, identifier) => {
      if (subscription.ws) {
        subscription.ws.close();
      }
    });
    this.subscriptions.clear();
    
    if (this.listenKeyRefreshInterval) {
      clearInterval(this.listenKeyRefreshInterval);
    }

    console.log('🛑 [BinanceWebSocket] All subscriptions closed');
  }

  /**
   * Get subscription status
   */
  getStatus() {
    return {
      listenKey: this.listenKey ? this.listenKey.substring(0, 10) + '...' : null,
      activeSubscriptions: this.subscriptions.size,
      subscriptions: Array.from(this.subscriptions.keys()),
      reconnectAttempts: Object.fromEntries(this.reconnectAttempts)
    };
  }
}

let binanceWsService = null;

export function getBinanceWebSocketService(apiKey, apiSecret, options) {
  if (!binanceWsService) {
    binanceWsService = new BinanceWebSocketService(apiKey, apiSecret, options);
  }
  return binanceWsService;
}
