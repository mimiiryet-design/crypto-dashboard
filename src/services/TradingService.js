/**
 * Trading Service
 * Handles actual trading operations with cryptocurrency exchanges
 */

import { ApiKeyManager } from './ApiKeyManager';
import { portfolioManager } from './PortfolioManager';
import { ErrorHandler } from './ErrorHandler';
import { SafeTradingWrapper } from './SafeTradingWrapper';
import { 
  BinanceClient, 
  CoinbaseClient, 
  KrakenClient,
  KucoinClient
} from './exchange';

export class TradingService {
  constructor() {
    this.apiKeyManager = new ApiKeyManager();
    this.activeExchanges = new Map();
    this.orderHistory = [];
    this.pendingOrders = new Map();
    this.listeners = new Set();
    this.isInitialized = false;
    this.supportedExchanges = ['binance', 'coinbase', 'kraken', 'kucoin'];
    this.errorHandler = new ErrorHandler();
    this.safeTradingWrapper = null; // Will be initialized after service is ready
  }

  /**
   * Initialize the trading service
   */
  async initialize() {
    try {
      // Load API keys
      await this.loadExchangeConnections();
      
      // Start order status monitoring
      this.startOrderMonitoring();
      
      // Initialize safe trading wrapper
      this.safeTradingWrapper = new SafeTradingWrapper(this);
      
      this.isInitialized = true;
      this.notifyListeners({ type: 'init', status: 'success' });
      return true;
    } catch (error) {
      this.errorHandler.handleError('TradingService.initialize', error);
      this.notifyListeners({ type: 'init', status: 'error', error: error.message });
      return false;
    }
  }

  /**
   * Load exchange connections based on available API keys
   */
  async loadExchangeConnections() {
    try {
      const providers = this.apiKeyManager.getAvailableProviders();
      
      for (const provider of providers) {
        if (this.supportedExchanges.includes(provider.id)) {
          const keyData = this.apiKeyManager.getApiKey(provider.id);
          
          if (keyData && keyData.apiKey && keyData.secret) {
            await this.connectToExchange(provider.id, keyData);
          }
        }
      }
      
      // Try to connect to IQCent (no API keys required)
      if (this.supportedExchanges.includes('iqcent')) {
        try {
          await this.connectToExchange('iqcent', {});
        } catch (error) {
          console.warn('IQCent connection attempt:', error.message);
          // IQCent is optional, so don't throw
        }
      }
      
      return Array.from(this.activeExchanges.keys());
    } catch (error) {
      this.errorHandler.handleError('TradingService.loadExchangeConnections', error);
      throw error;
    }
  }

  /**
   * Get the default exchange for trading - PRIORITIZES IQCent for bot
   */
  getDefaultExchange() {
    if (this.activeExchanges.size === 0) {
      return null;
    }
    
    // IMPORTANT: Bot only works with IQCent portal
    // Check if IQCent is connected first
    const iqcentData = this.activeExchanges.get('iqcent');
    if (iqcentData && iqcentData.status === 'connected') {
      return 'iqcent';
    }
    
    // If IQCent not available, return first connected exchange
    for (const [exchangeId, exchangeData] of this.activeExchanges) {
      if (exchangeData.status === 'connected') {
        return exchangeId;
      }
    }
    return null;
  }

  /**
   * Get list of all connected exchanges
   */
  getConnectedExchanges() {
    const connected = [];
    for (const [exchangeId, exchangeData] of this.activeExchanges) {
      if (exchangeData && exchangeData.status === 'connected') {
        connected.push(exchangeId);
      }
    }
    return connected;
  }

  /**
   * Get IQCent exchange specifically (for auto trading bot)
   */
  getIQCentExchange() {
    const iqcentData = this.activeExchanges.get('iqcent');
    if (iqcentData && iqcentData.status === 'connected') {
      return 'iqcent';
    }
    return null;
  }

  /**
   * Get all connected exchanges
   */
  getConnectedExchanges() {
    return Array.from(this.activeExchanges.entries())
      .filter(([_, data]) => data.status === 'connected')
      .map(([id, _]) => id);
  }

  /**
   * Connect to a specific exchange
   */
  async connectToExchange(exchangeId, keyData) {
    try {
      // Create exchange-specific client
      const exchangeClient = await this.createExchangeClient(exchangeId, keyData);
      
      // Test connection
      const connectionTest = await exchangeClient.testConnection();
      
      if (connectionTest.success) {
        this.activeExchanges.set(exchangeId, {
          client: exchangeClient,
          status: 'connected',
          features: connectionTest.features || [],
          lastConnected: Date.now()
        });
        
        this.notifyListeners({ 
          type: 'exchange', 
          status: 'connected', 
          exchange: exchangeId 
        });
        
        return true;
      } else {
        throw new Error(connectionTest.error || 'Connection test failed');
      }
    } catch (error) {
      this.errorHandler.handleError(`TradingService.connectToExchange.${exchangeId}`, error);
      
      this.notifyListeners({ 
        type: 'exchange', 
        status: 'error', 
        exchange: exchangeId,
        error: error.message
      });
      
      return false;
    }
  }

  /**
   * Create exchange-specific client
   */
  async createExchangeClient(exchangeId, keyData) {
    // Factory pattern for creating exchange-specific clients
    switch (exchangeId.toLowerCase()) {
      case 'binance':
        return new BinanceClient(keyData.apiKey, keyData.secret);
      case 'coinbase':
        return new CoinbaseClient(keyData.apiKey, keyData.secret);
      case 'kraken':
        return new KrakenClient(keyData.apiKey, keyData.secret);
      case 'kucoin':
        return new KucoinClient(keyData.apiKey, keyData.secret);
      case 'iqcent':
        return new IQCentClient(); // IQCent doesn't require API credentials
      default:
        throw new Error(`Unsupported exchange: ${exchangeId}`);
    }
  }

  /**
   * Place a market order
   */
  async placeMarketOrder(params) {
    const { 
      exchange, 
      symbol, 
      side, 
      quantity, 
      quoteQuantity,
      reduceOnly = false,
      clientOrderId = this.generateOrderId(),
      signalSource = null,
      confidence = null // For IQCent bot trades
    } = params;
    
    try {
      this.validateOrderParams(params, 'market');
      
      // CRITICAL: Bot trades only on IQCent portal
      if (signalSource && signalSource.includes('auto_trading_bot')) {
        if (exchange !== 'iqcent') {
          throw new Error(`❌ Auto Trading Bot can ONLY execute on IQCent portal. Attempted exchange: ${exchange}`);
        }
      }
      
      const exchangeData = this.activeExchanges.get(exchange);
      if (!exchangeData || exchangeData.status !== 'connected') {
        throw new Error(`Exchange ${exchange} not connected`);
      }
      
      // Create order object
      const order = {
        id: clientOrderId,
        exchange,
        symbol,
        type: 'MARKET',
        side,
        quantity: quantity || null,
        quoteQuantity: quoteQuantity || null,
        reduceOnly,
        status: 'PENDING',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      
      // Track pending order
      this.pendingOrders.set(clientOrderId, order);
      
      // Place order on exchange
      const result = await exchangeData.client.placeMarketOrder({
        symbol,
        side,
        quantity,
        quoteQuantity,
        reduceOnly,
        clientOrderId,
        confidence // Pass confidence to IQCent client for bot trades
      });
      
      // Update order with exchange data
      const updatedOrder = {
        ...order,
        exchangeOrderId: result.orderId,
        status: result.status,
        executedQuantity: result.executedQuantity,
        executedPrice: result.executedPrice,
        executedQuoteQuantity: result.executedQuoteQuantity,
        fee: result.fee,
        updatedAt: Date.now()
      };
      
      // Update order tracking
      this.pendingOrders.set(clientOrderId, updatedOrder);
      this.orderHistory.push(updatedOrder);
      
      // If order is filled, update portfolio
      if (updatedOrder.status === 'FILLED') {
        this.updatePortfolio(updatedOrder);
        this.pendingOrders.delete(clientOrderId);
      }
      
      this.notifyListeners({ 
        type: 'order', 
        status: 'placed', 
        order: updatedOrder 
      });
      
      return updatedOrder;
    } catch (error) {
      this.errorHandler.handleError('TradingService.placeMarketOrder', error);
      
      // Update order status to failed
      if (this.pendingOrders.has(clientOrderId)) {
        const failedOrder = {
          ...this.pendingOrders.get(clientOrderId),
          status: 'FAILED',
          error: error.message,
          updatedAt: Date.now()
        };
        
        this.pendingOrders.delete(clientOrderId);
        this.orderHistory.push(failedOrder);
        
        this.notifyListeners({ 
          type: 'order', 
          status: 'failed', 
          order: failedOrder,
          error: error.message
        });
      }
      
      throw error;
    }
  }

  /**
   * Place a limit order
   */
  async placeLimitOrder(params) {
    const { 
      exchange, 
      symbol, 
      side, 
      quantity, 
      price,
      timeInForce = 'GTC', // GTC, IOC, FOK
      postOnly = false,
      clientOrderId = this.generateOrderId()
    } = params;
    
    try {
      this.validateOrderParams(params, 'limit');
      
      const exchangeData = this.activeExchanges.get(exchange);
      if (!exchangeData || exchangeData.status !== 'connected') {
        throw new Error(`Exchange ${exchange} not connected`);
      }
      
      // Create order object
      const order = {
        id: clientOrderId,
        exchange,
        symbol,
        type: 'LIMIT',
        side,
        quantity,
        price,
        timeInForce,
        postOnly,
        status: 'PENDING',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      
      // Track pending order
      this.pendingOrders.set(clientOrderId, order);
      
      // Place order on exchange
      const result = await exchangeData.client.placeLimitOrder({
        symbol,
        side,
        quantity,
        price,
        timeInForce,
        postOnly,
        clientOrderId
      });
      
      // Update order with exchange data
      const updatedOrder = {
        ...order,
        exchangeOrderId: result.orderId,
        status: result.status,
        executedQuantity: result.executedQuantity,
        executedPrice: result.executedPrice,
        executedQuoteQuantity: result.executedQuoteQuantity,
        fee: result.fee,
        updatedAt: Date.now()
      };
      
      // Update order tracking
      this.pendingOrders.set(clientOrderId, updatedOrder);
      this.orderHistory.push(updatedOrder);
      
      // If order is filled immediately, update portfolio
      if (updatedOrder.status === 'FILLED') {
        this.updatePortfolio(updatedOrder);
        this.pendingOrders.delete(clientOrderId);
      }
      
      this.notifyListeners({ 
        type: 'order', 
        status: 'placed', 
        order: updatedOrder 
      });
      
      return updatedOrder;
    } catch (error) {
      this.errorHandler.handleError('TradingService.placeLimitOrder', error);
      
      // Update order status to failed
      if (this.pendingOrders.has(clientOrderId)) {
        const failedOrder = {
          ...this.pendingOrders.get(clientOrderId),
          status: 'FAILED',
          error: error.message,
          updatedAt: Date.now()
        };
        
        this.pendingOrders.delete(clientOrderId);
        this.orderHistory.push(failedOrder);
        
        this.notifyListeners({ 
          type: 'order', 
          status: 'failed', 
          order: failedOrder,
          error: error.message
        });
      }
      
      throw error;
    }
  }

  /**
   * Place a stop-loss order
   */
  async placeStopLossOrder(params) {
    const { 
      exchange, 
      symbol, 
      side, 
      quantity, 
      stopPrice,
      price = null, // For stop-limit orders
      reduceOnly = true,
      clientOrderId = this.generateOrderId()
    } = params;
    
    try {
      this.validateOrderParams(params, 'stop_loss');
      
      const exchangeData = this.activeExchanges.get(exchange);
      if (!exchangeData || exchangeData.status !== 'connected') {
        throw new Error(`Exchange ${exchange} not connected`);
      }
      
      // Determine if this is a stop-market or stop-limit order
      const orderType = price ? 'STOP_LIMIT' : 'STOP_MARKET';
      
      // Create order object
      const order = {
        id: clientOrderId,
        exchange,
        symbol,
        type: orderType,
        side,
        quantity,
        stopPrice,
        price,
        reduceOnly,
        status: 'PENDING',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      
      // Track pending order
      this.pendingOrders.set(clientOrderId, order);
      
      // Place order on exchange
      const result = await exchangeData.client.placeStopLossOrder({
        symbol,
        side,
        quantity,
        stopPrice,
        price,
        reduceOnly,
        clientOrderId
      });
      
      // Update order with exchange data
      const updatedOrder = {
        ...order,
        exchangeOrderId: result.orderId,
        status: result.status,
        updatedAt: Date.now()
      };
      
      // Update order tracking
      this.pendingOrders.set(clientOrderId, updatedOrder);
      this.orderHistory.push(updatedOrder);
      
      this.notifyListeners({ 
        type: 'order', 
        status: 'placed', 
        order: updatedOrder 
      });
      
      return updatedOrder;
    } catch (error) {
      this.errorHandler.handleError('TradingService.placeStopLossOrder', error);
      
      // Update order status to failed
      if (this.pendingOrders.has(clientOrderId)) {
        const failedOrder = {
          ...this.pendingOrders.get(clientOrderId),
          status: 'FAILED',
          error: error.message,
          updatedAt: Date.now()
        };
        
        this.pendingOrders.delete(clientOrderId);
        this.orderHistory.push(failedOrder);
        
        this.notifyListeners({ 
          type: 'order', 
          status: 'failed', 
          order: failedOrder,
          error: error.message
        });
      }
      
      throw error;
    }
  }

  /**
   * Place a take-profit order
   */
  async placeTakeProfitOrder(params) {
    const { 
      exchange, 
      symbol, 
      side, 
      quantity, 
      triggerPrice,
      price = null, // For take-profit-limit orders
      reduceOnly = true,
      clientOrderId = this.generateOrderId()
    } = params;
    
    try {
      this.validateOrderParams(params, 'take_profit');
      
      const exchangeData = this.activeExchanges.get(exchange);
      if (!exchangeData || exchangeData.status !== 'connected') {
        throw new Error(`Exchange ${exchange} not connected`);
      }
      
      // Determine if this is a take-profit-market or take-profit-limit order
      const orderType = price ? 'TAKE_PROFIT_LIMIT' : 'TAKE_PROFIT_MARKET';
      
      // Create order object
      const order = {
        id: clientOrderId,
        exchange,
        symbol,
        type: orderType,
        side,
        quantity,
        triggerPrice,
        price,
        reduceOnly,
        status: 'PENDING',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      
      // Track pending order
      this.pendingOrders.set(clientOrderId, order);
      
      // Place order on exchange
      const result = await exchangeData.client.placeTakeProfitOrder({
        symbol,
        side,
        quantity,
        triggerPrice,
        price,
        reduceOnly,
        clientOrderId
      });
      
      // Update order with exchange data
      const updatedOrder = {
        ...order,
        exchangeOrderId: result.orderId,
        status: result.status,
        updatedAt: Date.now()
      };
      
      // Update order tracking
      this.pendingOrders.set(clientOrderId, updatedOrder);
      this.orderHistory.push(updatedOrder);
      
      this.notifyListeners({ 
        type: 'order', 
        status: 'placed', 
        order: updatedOrder 
      });
      
      return updatedOrder;
    } catch (error) {
      this.errorHandler.handleError('TradingService.placeTakeProfitOrder', error);
      
      // Update order status to failed
      if (this.pendingOrders.has(clientOrderId)) {
        const failedOrder = {
          ...this.pendingOrders.get(clientOrderId),
          status: 'FAILED',
          error: error.message,
          updatedAt: Date.now()
        };
        
        this.pendingOrders.delete(clientOrderId);
        this.orderHistory.push(failedOrder);
        
        this.notifyListeners({ 
          type: 'order', 
          status: 'failed', 
          order: failedOrder,
          error: error.message
        });
      }
      
      throw error;
    }
  }

  /**
   * Cancel an order
   */
  async cancelOrder(params) {
    const { exchange, symbol, orderId } = params;
    
    try {
      const exchangeData = this.activeExchanges.get(exchange);
      if (!exchangeData || exchangeData.status !== 'connected') {
        throw new Error(`Exchange ${exchange} not connected`);
      }
      
      // Get the order from pending orders
      const order = this.pendingOrders.get(orderId);
      if (!order) {
        throw new Error(`Order ${orderId} not found in pending orders`);
      }
      
      // Cancel order on exchange
      const result = await exchangeData.client.cancelOrder({
        symbol,
        orderId: order.exchangeOrderId || orderId
      });
      
      // Update order status
      const updatedOrder = {
        ...order,
        status: 'CANCELED',
        updatedAt: Date.now()
      };
      
      // Update order tracking
      this.pendingOrders.delete(orderId);
      this.orderHistory.push(updatedOrder);
      
      this.notifyListeners({ 
        type: 'order', 
        status: 'canceled', 
        order: updatedOrder 
      });
      
      return updatedOrder;
    } catch (error) {
      this.errorHandler.handleError('TradingService.cancelOrder', error);
      throw error;
    }
  }

  /**
   * Start monitoring pending orders
   */
  startOrderMonitoring() {
    // Check order status every 10 seconds
    this.orderMonitoringInterval = setInterval(() => {
      this.checkPendingOrders();
    }, 10000);
  }

  /**
   * Check status of pending orders
   */
  async checkPendingOrders() {
    for (const [orderId, order] of this.pendingOrders.entries()) {
      try {
        // Skip orders that are already in a final state
        if (['FILLED', 'CANCELED', 'REJECTED', 'EXPIRED', 'FAILED'].includes(order.status)) {
          continue;
        }
        
        const exchangeData = this.activeExchanges.get(order.exchange);
        if (!exchangeData || exchangeData.status !== 'connected') {
          continue;
        }
        
        // Get order status from exchange
        const result = await exchangeData.client.getOrderStatus({
          symbol: order.symbol,
          orderId: order.exchangeOrderId || orderId
        });
        
        // If status changed, update order
        if (result.status !== order.status) {
          const updatedOrder = {
            ...order,
            status: result.status,
            executedQuantity: result.executedQty || order.executedQuantity,
            updatedAt: Date.now()
          };
          
          // Update order tracking
          this.pendingOrders.set(orderId, updatedOrder);
          
          // If order is in a final state, move to history
          if (['FILLED', 'CANCELED', 'REJECTED', 'EXPIRED'].includes(result.status)) {
            this.pendingOrders.delete(orderId);
            this.orderHistory.push(updatedOrder);
            
            // If order is filled, update portfolio
            if (result.status === 'FILLED') {
              this.updatePortfolio(updatedOrder);
            }
          }
          
          this.notifyListeners({ 
            type: 'order', 
            status: 'updated', 
            order: updatedOrder 
          });
        }
      } catch (error) {
        console.error(`Error checking order ${orderId}:`, error);
      }
    }
  }

  /**
   * Subscribe to trading events
   */
  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * Notify all listeners of an event
   */
  notifyListeners(event) {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error('Error in trading service listener:', error);
      }
    }
  }

  /**
   * Update portfolio with executed order
   */
  updatePortfolio(order) {
    if (order.status !== 'FILLED') return;
    
    try {
      portfolioManager.updateFromOrder(order);
    } catch (error) {
      this.errorHandler.handleError('TradingService.updatePortfolio', error);
    }
  }
  
  /**
   * Generate a unique order ID
   */
  generateOrderId() {
    return `order_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  }
  
  /**
   * Get active exchanges
   */
  getActiveExchanges() {
    const exchanges = [];
    
    this.activeExchanges.forEach((data, id) => {
      exchanges.push({
        id,
        status: data.status,
        features: data.features || [],
        lastConnected: data.lastConnected
      });
    });
    
    return exchanges;
  }
  
  /**
   * Get pending orders
   */
  getPendingOrders() {
    return Array.from(this.pendingOrders.values());
  }
  
  /**
   * Get order history
   */
  getOrderHistory() {
    return this.orderHistory;
  }
  
  /**
   * Get account balances for a specific exchange
   */
  async getAccountBalances(exchangeId) {
    try {
      const exchangeData = this.activeExchanges.get(exchangeId);
      if (!exchangeData || exchangeData.status !== 'connected') {
        throw new Error(`Exchange ${exchangeId} not connected`);
      }
      
      const accountInfo = await exchangeData.client.getAccountInfo();
      return accountInfo.balances;
    } catch (error) {
      this.errorHandler.handleError('TradingService.getAccountBalances', error);
      throw error;
    }
  }
  
  /**
   * Get market data for a specific symbol
   */
  async getMarketData(symbol) {
    try {
      // Try to get market data from any connected exchange
      for (const [exchangeId, exchangeData] of this.activeExchanges.entries()) {
        if (exchangeData.status === 'connected') {
          try {
            return await exchangeData.client.getMarketData(symbol);
          } catch (error) {
            console.warn(`Failed to get market data from ${exchangeId}:`, error);
            // Continue to try other exchanges
          }
        }
      }
      
      throw new Error('No connected exchanges available to fetch market data');
    } catch (error) {
      this.errorHandler.handleError('TradingService.getMarketData', error);
      throw error;
    }
  }
  
  /**
   * Close a position
   */
  async closePosition(symbol) {
    try {
      const position = portfolioManager.getPositionBySymbol(symbol);
      if (!position) {
        throw new Error(`No position found for ${symbol}`);
      }
      
      // Find an exchange that has this symbol
      let exchangeId = null;
      for (const [id, exchangeData] of this.activeExchanges.entries()) {
        if (exchangeData.status === 'connected') {
          exchangeId = id;
          break;
        }
      }
      
      if (!exchangeId) {
        throw new Error('No connected exchange available to close position');
      }
      
      // Place a market order to close the position
      const side = position.side === 'LONG' ? 'SELL' : 'BUY';
      
      return await this.placeMarketOrder({
        exchange: exchangeId,
        symbol,
        side,
        quantity: position.quantity,
        reduceOnly: true
      });
    } catch (error) {
      this.errorHandler.handleError('TradingService.closePosition', error);
      throw error;
    }
  }
  
  /**
   * Execute a trading strategy
   */
  async executeStrategy(params) {
    try {
      const { 
        exchange, 
        symbol, 
        entryType, 
        entryPrice, 
        stopLoss, 
        takeProfit, 
        quantity 
      } = params;
      
      const side = entryType === 'LONG' ? 'BUY' : 'SELL';
      const clientOrderId = this.generateOrderId();
      
      // Place entry order
      let entryOrder;
      if (entryPrice) {
        // Limit order entry
        entryOrder = await this.placeLimitOrder({
          exchange,
          symbol,
          side,
          quantity,
          price: entryPrice,
          clientOrderId
        });
      } else {
        // Market order entry
        entryOrder = await this.placeMarketOrder({
          exchange,
          symbol,
          side,
          quantity,
          clientOrderId
        });
      }
      
      // If entry order is filled, place stop loss and take profit orders
      if (entryOrder.status === 'FILLED') {
        const promises = [];
        
        // Place stop loss order if specified
        if (stopLoss) {
          const stopSide = side === 'BUY' ? 'SELL' : 'BUY';
          promises.push(this.placeStopLossOrder({
            exchange,
            symbol,
            side: stopSide,
            quantity,
            stopPrice: stopLoss,
            reduceOnly: true
          }));
        }
        
        // Place take profit order if specified
        if (takeProfit) {
          const tpSide = side === 'BUY' ? 'SELL' : 'BUY';
          promises.push(this.placeTakeProfitOrder({
            exchange,
            symbol,
            side: tpSide,
            quantity,
            triggerPrice: takeProfit,
            reduceOnly: true
          }));
        }
        
        // Wait for all orders to be placed
        await Promise.all(promises);
      }
      
      return {
        success: true,
        entryOrder,
        message: 'Strategy executed successfully'
      };
    } catch (error) {
      this.errorHandler.handleError('TradingService.executeStrategy', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Validate order parameters
   */
  validateOrderParams(params, orderType) {
    const { exchange, symbol, side } = params;
    
    if (!exchange) throw new Error('Exchange is required');
    if (!symbol) throw new Error('Symbol is required');
    if (!side) throw new Error('Side is required');
    
    if (!['BUY', 'SELL', 'buy', 'sell'].includes(side)) {
      throw new Error('Side must be BUY or SELL');
    }
    
    switch (orderType) {
      case 'market':
        if (!params.quantity && !params.quoteQuantity) {
          throw new Error('Either quantity or quoteQuantity is required for market orders');
        }
        break;
        
      case 'limit':
        if (!params.quantity) throw new Error('Quantity is required for limit orders');
        if (!params.price) throw new Error('Price is required for limit orders');
        break;
        
      case 'stop_loss':
        if (!params.quantity) throw new Error('Quantity is required for stop-loss orders');
        if (!params.stopPrice) throw new Error('Stop price is required for stop-loss orders');
        break;
        
      case 'take_profit':
        if (!params.quantity) throw new Error('Quantity is required for take-profit orders');
        if (!params.triggerPrice) throw new Error('Trigger price is required for take-profit orders');
        break;
        
      default:
        throw new Error(`Unsupported order type: ${orderType}`);
    }
  }
}

// Singleton instance
export const tradingService = new TradingService();