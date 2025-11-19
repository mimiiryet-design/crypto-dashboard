/**
 * Coinbase Pro Exchange Client
 * Handles communication with Coinbase Pro API for real trading
 */

import ccxt from 'ccxt';
import { ErrorHandler } from '../ErrorHandler';

export class CoinbaseClient {
  constructor(apiKey, secret, passphrase, sandbox = false) {
    this.apiKey = apiKey;
    this.secret = secret;
    this.passphrase = passphrase;
    this.sandbox = sandbox;
    this.errorHandler = new ErrorHandler();
    
    // Initialize CCXT Coinbase Pro client
    this.exchange = new ccxt.coinbasepro({
      apiKey: this.apiKey,
      secret: this.secret,
      password: this.passphrase, // Coinbase Pro uses passphrase
      sandbox: this.sandbox,
      enableRateLimit: true,
      rateLimit: 1000, // 1 second between requests
    });
  }

  /**
   * Test connection to Coinbase Pro API
   */
  async testConnection() {
    try {
      // Test with a simple API call
      await this.exchange.loadMarkets();
      const balance = await this.exchange.fetchBalance();
      
      return {
        success: true,
        features: ['spot', 'margin'],
        timestamp: Date.now(),
        accountInfo: {
          canTrade: true,
          currencies: Object.keys(balance.total || {})
        }
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.testConnection', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get account information
   */
  async getAccountInfo() {
    try {
      const balance = await this.exchange.fetchBalance();
      
      // Convert CCXT balance format to our format
      const balances = Object.keys(balance.total || {}).map(asset => ({
        asset: asset,
        free: balance.free[asset] || 0,
        locked: balance.used[asset] || 0,
        total: balance.total[asset] || 0
      })).filter(b => b.total > 0);

      return {
        balances,
        canTrade: true,
        canWithdraw: true,
        canDeposit: true,
        timestamp: Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.getAccountInfo', error);
      throw error;
    }
  }

  /**
   * Place a market order
   */
  async placeMarketOrder(params) {
    try {
      const { symbol, side, quantity, quoteQuantity, clientOrderId } = params;
      
      // Convert our format to CCXT format
      const orderParams = {
        symbol: this.normalizeSymbol(symbol),
        type: 'market',
        side: side.toLowerCase(),
        amount: quantity,
        params: {}
      };

      // Handle quote quantity for market orders
      if (quoteQuantity && !quantity) {
        orderParams.params.quoteOrderQty = quoteQuantity;
      }

      if (clientOrderId) {
        orderParams.params.clientOrderId = clientOrderId;
      }

      const result = await this.exchange.createOrder(
        orderParams.symbol,
        orderParams.type,
        orderParams.side,
        orderParams.amount,
        undefined, // price (not needed for market orders)
        orderParams.params
      );

      // Convert CCXT response to our format
      return {
        orderId: result.id,
        clientOrderId: result.clientOrderId || clientOrderId,
        symbol: symbol,
        side: side.toUpperCase(),
        type: 'MARKET',
        status: this.normalizeOrderStatus(result.status),
        executedQuantity: result.filled || 0,
        executedPrice: result.average || 0,
        executedQuoteQuantity: (result.filled || 0) * (result.average || 0),
        fee: result.fee ? {
          asset: result.fee.currency,
          amount: result.fee.cost
        } : null,
        timestamp: result.timestamp || Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.placeMarketOrder', error);
      throw error;
    }
  }

  /**
   * Place a limit order
   */
  async placeLimitOrder(params) {
    try {
      const { symbol, side, quantity, price, timeInForce, postOnly, clientOrderId } = params;
      
      const orderParams = {
        params: {}
      };

      if (timeInForce) {
        orderParams.params.timeInForce = timeInForce;
      }

      if (postOnly) {
        orderParams.params.postOnly = true;
      }

      if (clientOrderId) {
        orderParams.params.clientOrderId = clientOrderId;
      }

      const result = await this.exchange.createOrder(
        this.normalizeSymbol(symbol),
        'limit',
        side.toLowerCase(),
        quantity,
        price,
        orderParams.params
      );

      return {
        orderId: result.id,
        clientOrderId: result.clientOrderId || clientOrderId,
        symbol: symbol,
        side: side.toUpperCase(),
        type: 'LIMIT',
        price: price,
        origQty: quantity,
        executedQty: result.filled || 0,
        status: this.normalizeOrderStatus(result.status),
        timeInForce: timeInForce || 'GTC',
        timestamp: result.timestamp || Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.placeLimitOrder', error);
      throw error;
    }
  }

  /**
   * Place a stop loss order
   */
  async placeStopLossOrder(params) {
    try {
      const { symbol, side, quantity, stopPrice, price, reduceOnly, clientOrderId } = params;
      
      // Coinbase Pro doesn't have native stop-loss orders
      // We'll implement this as a stop-limit order
      const orderType = price ? 'stop_limit' : 'stop';
      
      const orderParams = {
        params: {
          stopPrice: stopPrice
        }
      };

      if (reduceOnly) {
        orderParams.params.reduceOnly = true;
      }

      if (clientOrderId) {
        orderParams.params.clientOrderId = clientOrderId;
      }

      const result = await this.exchange.createOrder(
        this.normalizeSymbol(symbol),
        orderType,
        side.toLowerCase(),
        quantity,
        price || stopPrice,
        orderParams.params
      );

      return {
        orderId: result.id,
        clientOrderId: result.clientOrderId || clientOrderId,
        symbol: symbol,
        side: side.toUpperCase(),
        type: price ? 'STOP_LIMIT' : 'STOP_MARKET',
        stopPrice: stopPrice,
        price: price || null,
        origQty: quantity,
        executedQty: result.filled || 0,
        status: this.normalizeOrderStatus(result.status),
        reduceOnly: reduceOnly || false,
        timestamp: result.timestamp || Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.placeStopLossOrder', error);
      throw error;
    }
  }

  /**
   * Place a take profit order
   */
  async placeTakeProfitOrder(params) {
    try {
      const { symbol, side, quantity, triggerPrice, price, reduceOnly, clientOrderId } = params;
      
      // Similar to stop-loss, implement as limit order with trigger
      const orderParams = {
        params: {
          stopPrice: triggerPrice
        }
      };

      if (reduceOnly) {
        orderParams.params.reduceOnly = true;
      }

      if (clientOrderId) {
        orderParams.params.clientOrderId = clientOrderId;
      }

      const result = await this.exchange.createOrder(
        this.normalizeSymbol(symbol),
        'limit',
        side.toLowerCase(),
        quantity,
        price || triggerPrice,
        orderParams.params
      );

      return {
        orderId: result.id,
        clientOrderId: result.clientOrderId || clientOrderId,
        symbol: symbol,
        side: side.toUpperCase(),
        type: price ? 'TAKE_PROFIT_LIMIT' : 'TAKE_PROFIT_MARKET',
        stopPrice: triggerPrice,
        price: price || null,
        origQty: quantity,
        executedQty: result.filled || 0,
        status: this.normalizeOrderStatus(result.status),
        reduceOnly: reduceOnly || false,
        timestamp: result.timestamp || Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.placeTakeProfitOrder', error);
      throw error;
    }
  }

  /**
   * Cancel an order
   */
  async cancelOrder(params) {
    try {
      const { symbol, orderId } = params;
      
      const result = await this.exchange.cancelOrder(orderId, this.normalizeSymbol(symbol));
      
      return {
        orderId: result.id,
        symbol: symbol,
        status: 'CANCELED',
        timestamp: Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.cancelOrder', error);
      throw error;
    }
  }

  /**
   * Get order status
   */
  async getOrderStatus(params) {
    try {
      const { symbol, orderId } = params;
      
      const result = await this.exchange.fetchOrder(orderId, this.normalizeSymbol(symbol));
      
      return {
        orderId: result.id,
        symbol: symbol,
        status: this.normalizeOrderStatus(result.status),
        executedQty: result.filled || 0,
        remainingQty: result.remaining || 0,
        price: result.price || 0,
        average: result.average || 0,
        timestamp: result.timestamp || Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.getOrderStatus', error);
      throw error;
    }
  }

  /**
   * Get market data
   */
  async getMarketData(symbol) {
    try {
      const ticker = await this.exchange.fetchTicker(this.normalizeSymbol(symbol));
      
      return {
        symbol: symbol,
        price: ticker.last || 0,
        volume: ticker.baseVolume || 0,
        change: ticker.change || 0,
        percentage: ticker.percentage || 0,
        high: ticker.high || 0,
        low: ticker.low || 0,
        bid: ticker.bid || 0,
        ask: ticker.ask || 0,
        timestamp: ticker.timestamp || Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.getMarketData', error);
      throw error;
    }
  }

  /**
   * Get recent trades
   */
  async getRecentTrades(symbol, limit = 100) {
    try {
      const trades = await this.exchange.fetchTrades(this.normalizeSymbol(symbol), undefined, limit);
      
      return trades.map(trade => ({
        id: trade.id,
        price: trade.price,
        quantity: trade.amount,
        side: trade.side,
        timestamp: trade.timestamp
      }));
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.getRecentTrades', error);
      throw error;
    }
  }

  /**
   * Get order book
   */
  async getOrderBook(symbol, limit = 100) {
    try {
      const orderbook = await this.exchange.fetchOrderBook(this.normalizeSymbol(symbol), limit);
      
      return {
        symbol: symbol,
        bids: orderbook.bids.map(([price, quantity]) => ({ price, quantity })),
        asks: orderbook.asks.map(([price, quantity]) => ({ price, quantity })),
        timestamp: orderbook.timestamp || Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.getOrderBook', error);
      throw error;
    }
  }

  /**
   * Normalize symbol format for Coinbase Pro
   */
  normalizeSymbol(symbol) {
    // Convert BTCUSDT to BTC/USDT format
    if (symbol.includes('/')) {
      return symbol;
    }
    
    // Common conversions
    const symbolMap = {
      'BTCUSDT': 'BTC/USDT',
      'ETHUSDT': 'ETH/USDT',
      'BTCUSD': 'BTC/USD',
      'ETHUSD': 'ETH/USD',
      'ADAUSDT': 'ADA/USDT',
      'DOTUSDT': 'DOT/USDT',
      'LINKUSDT': 'LINK/USDT',
      'LTCUSDT': 'LTC/USDT',
      'XRPUSDT': 'XRP/USDT'
    };
    
    return symbolMap[symbol] || symbol;
  }

  /**
   * Normalize order status from CCXT to our format
   */
  normalizeOrderStatus(status) {
    const statusMap = {
      'open': 'NEW',
      'closed': 'FILLED',
      'canceled': 'CANCELED',
      'cancelled': 'CANCELED',
      'expired': 'EXPIRED',
      'rejected': 'REJECTED'
    };
    
    return statusMap[status] || status.toUpperCase();
  }

  /**
   * Get supported trading pairs
   */
  async getSupportedPairs() {
    try {
      await this.exchange.loadMarkets();
      return Object.keys(this.exchange.markets);
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.getSupportedPairs', error);
      throw error;
    }
  }

  /**
   * Get trading fees
   */
  async getTradingFees() {
    try {
      const fees = await this.exchange.fetchTradingFees();
      return {
        maker: fees.maker || 0.005, // 0.5% default
        taker: fees.taker || 0.005,
        timestamp: Date.now()
      };
    } catch (error) {
      this.errorHandler.handleError('CoinbaseClient.getTradingFees', error);
      return {
        maker: 0.005,
        taker: 0.005,
        timestamp: Date.now()
      };
    }
  }
}