/**
 * ⚡ OKX WEBSOCKET SERVICE ⚡
 * 
 * Authenticated WebSocket streams for real-time market data from OKX
 * Supports public channels (market data) and private channels (account updates)
 * Automatic reconnection with exponential backoff
 */

import crypto from 'crypto';

export class OKXWebSocketService {
  constructor(apiKey, apiSecret, passphrase, options = {}) {
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.passphrase = passphrase;
    this.wsUrl = 'wss://ws.okx.com:8443/ws/v5/public';
    this.privateWsUrl = 'wss://ws.okx.com:8443/ws/v5/private';
    
    this.config = {
      reconnectDelay: options.reconnectDelay || 3000,
      maxReconnectAttempts: options.maxReconnectAttempts || 10,
      heartbeatInterval: options.heartbeatInterval || 30000,
      ...options
    };

    this.subscriptions = new Map();
    this.privateWs = null;
    this.publicWs = null;
    this.reconnectAttempts = new Map();
    this.heartbeatIntervals = new Map();
    this.isPrivateConnected = false;

    console.log('✅ [OKXWebSocketService] Initialized');
  }

  /**
   * Generate signature for OKX authentication
   */
  generateSignature(message, timestamp) {
    return crypto
      .createHmac('sha256', this.apiSecret)
      .update(message)
      .digest('base64');
  }

  /**
   * Subscribe to public candle stream (klines/OHLCV data)
   * @param {string} symbol - OKX symbol format: BTC-USDT, ETH-USDT, etc.
   * @param {string} interval - Interval: 1m, 5m, 15m, 30m, 1h, 4h, 1d, etc.
   * @param {object} handlers - { onMessage, onError, onClose }
   */
  subscribeToCandleStream(symbol, interval = '1m', handlers = {}) {
    const channel = `candle${this._normalizeInterval(interval)}`;
    const subscriptionId = `${symbol}_${channel}`;

    const message = {
      op: 'subscribe',
      args: [
        {
          channel: channel,
          instId: symbol
        }
      ]
    };

    this._ensurePublicConnection().then(() => {
      if (this.publicWs && this.publicWs.readyState === WebSocket.OPEN) {
        this.publicWs.send(JSON.stringify(message));
        this.subscriptions.set(subscriptionId, { symbol, channel, handlers });
        console.log(`✅ [OKXWebSocket] Subscribed to ${subscriptionId}`);
      }
    }).catch(err => {
      console.error(`❌ [OKXWebSocket] Failed to subscribe to ${subscriptionId}:`, err);
      if (handlers.onError) handlers.onError(err);
    });
  }

  /**
   * Subscribe to ticker stream (24h price, volume, etc.)
   */
  subscribeToTickerStream(symbol, handlers = {}) {
    const channel = 'tickers';
    const subscriptionId = `${symbol}_${channel}`;

    const message = {
      op: 'subscribe',
      args: [
        {
          channel: channel,
          instId: symbol
        }
      ]
    };

    this._ensurePublicConnection().then(() => {
      if (this.publicWs && this.publicWs.readyState === WebSocket.OPEN) {
        this.publicWs.send(JSON.stringify(message));
        this.subscriptions.set(subscriptionId, { symbol, channel, handlers });
        console.log(`✅ [OKXWebSocket] Subscribed to ${subscriptionId}`);
      }
    }).catch(err => {
      console.error(`❌ [OKXWebSocket] Failed to subscribe to ${subscriptionId}:`, err);
      if (handlers.onError) handlers.onError(err);
    });
  }

  /**
   * Subscribe to multiple candle streams
   */
  subscribeToMultipleCandles(symbols, interval = '1m', handlers = {}) {
    const normalizedInterval = this._normalizeInterval(interval);
    const args = symbols.map(symbol => ({
      channel: `candle${normalizedInterval}`,
      instId: symbol
    }));

    const message = {
      op: 'subscribe',
      args: args
    };

    this._ensurePublicConnection().then(() => {
      if (this.publicWs && this.publicWs.readyState === WebSocket.OPEN) {
        this.publicWs.send(JSON.stringify(message));
        const subscriptionId = `MULTI_${symbols.join('_')}`;
        this.subscriptions.set(subscriptionId, { symbols, interval: normalizedInterval, handlers });
        console.log(`✅ [OKXWebSocket] Subscribed to ${subscriptionId}`);
      }
    }).catch(err => {
      console.error(`❌ [OKXWebSocket] Failed to subscribe to multi-candle:`, err);
      if (handlers.onError) handlers.onError(err);
    });
  }

  /**
   * Subscribe to multiple intervals for the same symbol (useful for scalp trading: 1m + 5m)
   * @param {string} symbol - OKX symbol format: BTC-USDT
   * @param {array} intervals - Array of intervals: ['1m', '5m']
   * @param {object} handlers - { onMessage, onError, onClose }
   */
  subscribeToMultipleIntervals(symbol, intervals = ['1m', '5m'], handlers = {}) {
    const args = intervals.map(interval => ({
      channel: `candle${this._normalizeInterval(interval)}`,
      instId: symbol
    }));

    const message = {
      op: 'subscribe',
      args: args
    };

    this._ensurePublicConnection().then(() => {
      if (this.publicWs && this.publicWs.readyState === WebSocket.OPEN) {
        this.publicWs.send(JSON.stringify(message));
        const subscriptionId = `${symbol}_${intervals.join('_')}`;
        this.subscriptions.set(subscriptionId, { symbol, intervals, handlers });
        console.log(`✅ [OKXWebSocket] Subscribed to ${subscriptionId} (intervals: ${intervals.join(', ')})`);
      }
    }).catch(err => {
      console.error(`❌ [OKXWebSocket] Failed to subscribe to multi-interval candles:`, err);
      if (handlers.onError) handlers.onError(err);
    });
  }

  /**
   * Ensure public WebSocket connection is established
   */
  async _ensurePublicConnection() {
    if (this.publicWs && this.publicWs.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      try {
        this.publicWs = new WebSocket(this.wsUrl);

        this.publicWs.onopen = () => {
          console.log('✅ [OKXWebSocket] Public connection established');
          this._startHeartbeat('public');
          resolve();
        };

        this.publicWs.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.op === 'subscribe') {
              console.log(`✅ [OKXWebSocket] Subscription confirmed: ${JSON.stringify(data.args)}`);
            } else if (data.data) {
              this.subscriptions.forEach((subscription, subscriptionId) => {
                if (subscription.handlers.onMessage) {
                  subscription.handlers.onMessage(data.data, data.arg);
                }
              });
            }
          } catch (err) {
            console.error('❌ [OKXWebSocket] Message parse error:', err);
          }
        };

        this.publicWs.onerror = (error) => {
          console.error('❌ [OKXWebSocket] Public connection error:', error);
          reject(error);
        };

        this.publicWs.onclose = () => {
          console.warn('⚠️ [OKXWebSocket] Public connection closed');
          this._stopHeartbeat('public');
          this._handleReconnection('public');
        };
      } catch (err) {
        console.error('❌ [OKXWebSocket] Failed to create public connection:', err);
        reject(err);
      }
    });
  }

  /**
   * Authenticate and connect to private channel
   */
  async subscribeToPrivateStream(handlers = {}) {
    await this._ensurePrivateConnection();

    if (this.privateWs && this.privateWs.readyState === WebSocket.OPEN) {
      const message = {
        op: 'subscribe',
        args: [
          {
            channel: 'account'
          },
          {
            channel: 'orders'
          }
        ]
      };
      this.privateWs.send(JSON.stringify(message));
      this.subscriptions.set('PRIVATE', { handlers });
      console.log('✅ [OKXWebSocket] Subscribed to private channels');
    }
  }

  /**
   * Ensure private WebSocket connection with authentication
   */
  async _ensurePrivateConnection() {
    if (this.privateWs && this.privateWs.readyState === WebSocket.OPEN && this.isPrivateConnected) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      try {
        this.privateWs = new WebSocket(this.privateWsUrl);

        this.privateWs.onopen = () => {
          console.log('✅ [OKXWebSocket] Private connection established, authenticating...');
          this._authenticatePrivateConnection().then(() => {
            this.isPrivateConnected = true;
            this._startHeartbeat('private');
            resolve();
          }).catch(reject);
        };

        this.privateWs.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.event === 'login') {
              if (data.code === '0') {
                console.log('✅ [OKXWebSocket] Private authentication successful');
                this.isPrivateConnected = true;
              } else {
                console.error('❌ [OKXWebSocket] Private authentication failed:', data.msg);
              }
            } else if (data.data) {
              const privateSubscription = this.subscriptions.get('PRIVATE');
              if (privateSubscription && privateSubscription.handlers.onMessage) {
                privateSubscription.handlers.onMessage(data.data, data.arg);
              }
            }
          } catch (err) {
            console.error('❌ [OKXWebSocket] Private message parse error:', err);
          }
        };

        this.privateWs.onerror = (error) => {
          console.error('❌ [OKXWebSocket] Private connection error:', error);
          reject(error);
        };

        this.privateWs.onclose = () => {
          console.warn('⚠️ [OKXWebSocket] Private connection closed');
          this.isPrivateConnected = false;
          this._stopHeartbeat('private');
          this._handleReconnection('private');
        };
      } catch (err) {
        console.error('❌ [OKXWebSocket] Failed to create private connection:', err);
        reject(err);
      }
    });
  }

  /**
   * Authenticate private WebSocket connection
   */
  async _authenticatePrivateConnection() {
    return new Promise((resolve, reject) => {
      try {
        const timestamp = Math.floor(Date.now() / 1000).toString();
        const message = timestamp + 'GET' + '/users/self/verify';
        const signature = this.generateSignature(message, timestamp);

        const loginMessage = {
          op: 'login',
          args: [
            {
              apiKey: this.apiKey,
              passphrase: this.passphrase,
              timestamp: timestamp,
              sign: signature
            }
          ]
        };

        if (this.privateWs && this.privateWs.readyState === WebSocket.OPEN) {
          this.privateWs.send(JSON.stringify(loginMessage));
          resolve();
        } else {
          reject(new Error('Private WebSocket not ready'));
        }
      } catch (err) {
        console.error('❌ [OKXWebSocket] Authentication error:', err);
        reject(err);
      }
    });
  }

  /**
   * Start heartbeat for connection
   */
  _startHeartbeat(connectionType) {
    if (this.heartbeatIntervals.has(connectionType)) {
      clearInterval(this.heartbeatIntervals.get(connectionType));
    }

    const interval = setInterval(() => {
      const ws = connectionType === 'public' ? this.publicWs : this.privateWs;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send('ping');
      }
    }, this.config.heartbeatInterval);

    this.heartbeatIntervals.set(connectionType, interval);
  }

  /**
   * Stop heartbeat for connection
   */
  _stopHeartbeat(connectionType) {
    const interval = this.heartbeatIntervals.get(connectionType);
    if (interval) {
      clearInterval(interval);
      this.heartbeatIntervals.delete(connectionType);
    }
  }

  /**
   * Handle reconnection with exponential backoff
   */
  _handleReconnection(connectionType) {
    const attempts = this.reconnectAttempts.get(connectionType) || 0;

    if (attempts >= this.config.maxReconnectAttempts) {
      console.error(`❌ [OKXWebSocket] Max reconnection attempts reached (${connectionType})`);
      return;
    }

    const delay = Math.min(this.config.reconnectDelay * Math.pow(2, attempts), 30000);
    console.log(`🔄 [OKXWebSocket] Reconnecting (${connectionType}) in ${delay}ms (attempt ${attempts + 1}/${this.config.maxReconnectAttempts})`);

    setTimeout(() => {
      if (connectionType === 'public') {
        this._ensurePublicConnection().catch(err => {
          console.error(`❌ [OKXWebSocket] Reconnection failed (${connectionType}):`, err);
        });
      } else if (connectionType === 'private') {
        this._ensurePrivateConnection().catch(err => {
          console.error(`❌ [OKXWebSocket] Reconnection failed (${connectionType}):`, err);
        });
      }
    }, delay);

    this.reconnectAttempts.set(connectionType, attempts + 1);
  }

  /**
   * Unsubscribe from a stream
   */
  unsubscribe(subscriptionId) {
    const subscription = this.subscriptions.get(subscriptionId);
    if (subscription) {
      const { symbol, symbols, channel, interval } = subscription;
      
      const args = symbols
        ? symbols.map(s => ({ channel: `candle${interval}`, instId: s }))
        : [{ channel, instId: symbol }];

      const message = {
        op: 'unsubscribe',
        args: args
      };

      const ws = channel === 'account' || channel === 'orders' ? this.privateWs : this.publicWs;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
      }

      this.subscriptions.delete(subscriptionId);
      console.log(`🗑️ [OKXWebSocket] Unsubscribed: ${subscriptionId}`);
    }
  }

  /**
   * Unsubscribe from all streams
   */
  unsubscribeAll() {
    this.subscriptions.forEach((_, subscriptionId) => {
      this.unsubscribe(subscriptionId);
    });

    this._stopHeartbeat('public');
    this._stopHeartbeat('private');

    if (this.publicWs) {
      this.publicWs.close();
      this.publicWs = null;
    }

    if (this.privateWs) {
      this.privateWs.close();
      this.privateWs = null;
    }

    this.isPrivateConnected = false;
    console.log('🛑 [OKXWebSocket] All subscriptions closed');
  }

  /**
   * Get subscription status
   */
  getStatus() {
    return {
      publicConnected: this.publicWs?.readyState === WebSocket.OPEN,
      privateConnected: this.isPrivateConnected,
      activeSubscriptions: this.subscriptions.size,
      subscriptions: Array.from(this.subscriptions.keys())
    };
  }

  /**
   * Normalize OKX interval format
   * OKX uses: 1m, 5m, 15m, 30m, 1h, 2h, 4h, 6h, 12h, 1d, 1w, 1M
   */
  _normalizeInterval(interval) {
    const mapping = {
      '1m': '1m',
      '2m': '1m',
      '3m': '1m',
      '5m': '5m',
      '15m': '15m',
      '30m': '30m',
      '1h': '1h',
      '2h': '2h',
      '4h': '4h',
      '6h': '6h',
      '8h': '4h',
      '12h': '12h',
      '1d': '1d',
      '1w': '1w',
      '1M': '1M'
    };
    return mapping[interval] || '1m';
  }
}

let okxWsService = null;

export function getOKXWebSocketService(apiKey, apiSecret, passphrase, options) {
  if (!okxWsService) {
    okxWsService = new OKXWebSocketService(apiKey, apiSecret, passphrase, options);
  }
  return okxWsService;
}
