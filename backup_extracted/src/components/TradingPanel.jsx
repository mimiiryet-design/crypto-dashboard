import React, { useState, useEffect } from 'react';
import { tradingService } from '../services/TradingService';
import { portfolioManager } from '../services/PortfolioManager';

const TradingPanel = ({ symbol = 'BTCUSDT', currentPrice, onClose }) => {
  const [activeTab, setActiveTab] = useState('market');
  const [orderType, setOrderType] = useState('market');
  const [side, setSide] = useState('buy');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [stopPrice, setStopPrice] = useState('');
  const [takeProfitPrice, setTakeProfitPrice] = useState('');
  const [timeInForce, setTimeInForce] = useState('GTC');
  const [reduceOnly, setReduceOnly] = useState(false);
  const [postOnly, setPostOnly] = useState(false);
  const [exchanges, setExchanges] = useState([]);
  const [selectedExchange, setSelectedExchange] = useState('');
  const [pendingOrders, setPendingOrders] = useState([]);
  const [orderHistory, setOrderHistory] = useState([]);
  const [balances, setBalances] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [positions, setPositions] = useState([]);
  
  // Initialize trading service
  useEffect(() => {
    const init = async () => {
      try {
        await tradingService.initialize();
        const activeExchanges = tradingService.getActiveExchanges();
        setExchanges(activeExchanges);
        
        if (activeExchanges.length > 0) {
          setSelectedExchange(activeExchanges[0].id);
          loadBalances(activeExchanges[0].id);
        }
        
        setPendingOrders(tradingService.getPendingOrders());
        setOrderHistory(tradingService.getOrderHistory());
        setPositions(portfolioManager.getPositions());
      } catch (error) {
        console.error('Failed to initialize trading service:', error);
        setError('Failed to initialize trading service. Please check your API keys.');
      }
    };
    
    init();
    
    // Subscribe to trading events
    const unsubscribe = tradingService.subscribe(event => {
      if (event.type === 'order') {
        setPendingOrders(tradingService.getPendingOrders());
        setOrderHistory(tradingService.getOrderHistory());
        setPositions(portfolioManager.getPositions());
        
        if (event.status === 'placed') {
          setSuccess(`Order placed successfully: ${event.order.id}`);
        } else if (event.status === 'failed') {
          setError(`Order failed: ${event.error}`);
        }
      } else if (event.type === 'exchange') {
        if (event.status === 'connected') {
          setExchanges(tradingService.getActiveExchanges());
          if (event.exchange === selectedExchange) {
            loadBalances(selectedExchange);
          }
        }
      }
    });
    
    // Subscribe to portfolio updates
    const unsubscribePortfolio = portfolioManager.subscribe(() => {
      setPositions(portfolioManager.getPositions());
    });
    
    return () => {
      unsubscribe();
      unsubscribePortfolio();
    };
  }, []);
  
  // Update price when currentPrice changes
  useEffect(() => {
    if (currentPrice && orderType !== 'market') {
      setPrice(currentPrice.toString());
    }
  }, [currentPrice, orderType]);
  
  const loadBalances = async (exchange) => {
    try {
      const balances = await tradingService.getAccountBalances(exchange);
      setBalances(balances);
    } catch (error) {
      console.error('Failed to load balances:', error);
      setError('Failed to load account balances');
    }
  };
  
  const handleExchangeChange = (e) => {
    const exchange = e.target.value;
    setSelectedExchange(exchange);
    loadBalances(exchange);
  };
  
  const handlePlaceOrder = async () => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    
    try {
      let result;
      
      switch (orderType) {
        case 'market':
          result = await tradingService.placeMarketOrder({
            exchange: selectedExchange,
            symbol,
            side: side.toUpperCase(),
            quantity: parseFloat(quantity),
            reduceOnly
          });
          break;
          
        case 'limit':
          result = await tradingService.placeLimitOrder({
            exchange: selectedExchange,
            symbol,
            side: side.toUpperCase(),
            quantity: parseFloat(quantity),
            price: parseFloat(price),
            timeInForce,
            postOnly
          });
          break;
          
        case 'stop_loss':
          result = await tradingService.placeStopLossOrder({
            exchange: selectedExchange,
            symbol,
            side: side.toUpperCase(),
            quantity: parseFloat(quantity),
            stopPrice: parseFloat(stopPrice),
            price: price ? parseFloat(price) : null,
            reduceOnly
          });
          break;
          
        case 'take_profit':
          result = await tradingService.placeTakeProfitOrder({
            exchange: selectedExchange,
            symbol,
            side: side.toUpperCase(),
            quantity: parseFloat(quantity),
            triggerPrice: parseFloat(takeProfitPrice),
            price: price ? parseFloat(price) : null,
            reduceOnly
          });
          break;
          
        default:
          throw new Error(`Unsupported order type: ${orderType}`);
      }
      
      setSuccess(`Order placed successfully: ${result.id}`);
      
      // Reset form
      setQuantity('');
      if (orderType === 'market') {
        setPrice('');
      }
      setStopPrice('');
      setTakeProfitPrice('');
      
    } catch (error) {
      console.error('Failed to place order:', error);
      setError(`Failed to place order: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleCancelOrder = async (orderId) => {
    try {
      const order = pendingOrders.find(o => o.id === orderId);
      if (!order) return;
      
      await tradingService.cancelOrder({
        exchange: order.exchange,
        symbol: order.symbol,
        orderId
      });
      
      setSuccess(`Order canceled: ${orderId}`);
    } catch (error) {
      console.error('Failed to cancel order:', error);
      setError(`Failed to cancel order: ${error.message}`);
    }
  };
  
  const handleClosePosition = async (symbol) => {
    try {
      const position = positions.find(p => p.symbol === symbol);
      if (!position) return;
      
      await tradingService.placeMarketOrder({
        exchange: selectedExchange,
        symbol,
        side: 'SELL',
        quantity: position.quantity,
        reduceOnly: true
      });
      
      setSuccess(`Position closed: ${symbol}`);
    } catch (error) {
      console.error('Failed to close position:', error);
      setError(`Failed to close position: ${error.message}`);
    }
  };
  
  const handleExecuteStrategy = async () => {
    try {
      const result = await tradingService.executeStrategy({
        exchange: selectedExchange,
        symbol,
        entryType: side === 'buy' ? 'LONG' : 'SHORT',
        entryPrice: orderType === 'limit' ? parseFloat(price) : null,
        stopLoss: stopPrice ? parseFloat(stopPrice) : null,
        takeProfit: takeProfitPrice ? parseFloat(takeProfitPrice) : null,
        quantity: parseFloat(quantity)
      });
      
      if (result.success) {
        setSuccess('Strategy executed successfully');
      } else {
        setError(`Strategy execution failed: ${result.error}`);
      }
    } catch (error) {
      console.error('Failed to execute strategy:', error);
      setError(`Failed to execute strategy: ${error.message}`);
    }
  };
  
  const renderOrderForm = () => {
    return (
      <div className="order-form">
        <div className="form-group">
          <label>Exchange</label>
          <select 
            value={selectedExchange} 
            onChange={handleExchangeChange}
            disabled={isLoading}
          >
            {exchanges.map(exchange => (
              <option key={exchange.id} value={exchange.id}>
                {exchange.id.charAt(0).toUpperCase() + exchange.id.slice(1)}
              </option>
            ))}
          </select>
        </div>
        
        <div className="form-group">
          <label>Order Type</label>
          <div className="button-group">
            <button 
              className={orderType === 'market' ? 'active' : ''} 
              onClick={() => setOrderType('market')}
              disabled={isLoading}
            >
              Market
            </button>
            <button 
              className={orderType === 'limit' ? 'active' : ''} 
              onClick={() => setOrderType('limit')}
              disabled={isLoading}
            >
              Limit
            </button>
            <button 
              className={orderType === 'stop_loss' ? 'active' : ''} 
              onClick={() => setOrderType('stop_loss')}
              disabled={isLoading}
            >
              Stop
            </button>
            <button 
              className={orderType === 'take_profit' ? 'active' : ''} 
              onClick={() => setOrderType('take_profit')}
              disabled={isLoading}
            >
              Take Profit
            </button>
          </div>
        </div>
        
        <div className="form-group">
          <label>Side</label>
          <div className="button-group">
            <button 
              className={side === 'buy' ? 'active buy' : 'buy'} 
              onClick={() => setSide('buy')}
              disabled={isLoading}
            >
              Buy
            </button>
            <button 
              className={side === 'sell' ? 'active sell' : 'sell'} 
              onClick={() => setSide('sell')}
              disabled={isLoading}
            >
              Sell
            </button>
          </div>
        </div>
        
        <div className="form-group">
          <label>Quantity</label>
          <input 
            type="number" 
            value={quantity} 
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Enter quantity"
            disabled={isLoading}
          />
        </div>
        
        {orderType !== 'market' && (
          <div className="form-group">
            <label>Price</label>
            <input 
              type="number" 
              value={price} 
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Enter price"
              disabled={isLoading}
            />
          </div>
        )}
        
        {orderType === 'stop_loss' && (
          <div className="form-group">
            <label>Stop Price</label>
            <input 
              type="number" 
              value={stopPrice} 
              onChange={(e) => setStopPrice(e.target.value)}
              placeholder="Enter stop price"
              disabled={isLoading}
            />
          </div>
        )}
        
        {orderType === 'take_profit' && (
          <div className="form-group">
            <label>Take Profit Price</label>
            <input 
              type="number" 
              value={takeProfitPrice} 
              onChange={(e) => setTakeProfitPrice(e.target.value)}
              placeholder="Enter take profit price"
              disabled={isLoading}
            />
          </div>
        )}
        
        {orderType === 'limit' && (
          <div className="form-group">
            <label>Time In Force</label>
            <select 
              value={timeInForce} 
              onChange={(e) => setTimeInForce(e.target.value)}
              disabled={isLoading}
            >
              <option value="GTC">Good Till Canceled</option>
              <option value="IOC">Immediate or Cancel</option>
              <option value="FOK">Fill or Kill</option>
            </select>
          </div>
        )}
        
        <div className="form-group checkbox">
          <input 
            type="checkbox" 
            id="reduceOnly" 
            checked={reduceOnly} 
            onChange={(e) => setReduceOnly(e.target.checked)}
            disabled={isLoading}
          />
          <label htmlFor="reduceOnly">Reduce Only</label>
        </div>
        
        {orderType === 'limit' && (
          <div className="form-group checkbox">
            <input 
              type="checkbox" 
              id="postOnly" 
              checked={postOnly} 
              onChange={(e) => setPostOnly(e.target.checked)}
              disabled={isLoading}
            />
            <label htmlFor="postOnly">Post Only</label>
          </div>
        )}
        
        <div className="form-actions">
          <button 
            className="place-order-btn" 
            onClick={handlePlaceOrder}
            disabled={isLoading}
          >
            {isLoading ? 'Placing Order...' : `Place ${side.toUpperCase()} Order`}
          </button>
          
          {(stopPrice || takeProfitPrice) && (
            <button 
              className="strategy-btn" 
              onClick={handleExecuteStrategy}
              disabled={isLoading}
            >
              Execute Full Strategy
            </button>
          )}
        </div>
        
        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}
      </div>
    );
  };
  
  const renderBalances = () => {
    return (
      <div className="balances-section">
        <h3>Account Balances</h3>
        {balances.length === 0 ? (
          <p>No balances available</p>
        ) : (
          <table className="balances-table">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Available</th>
                <th>Locked</th>
              </tr>
            </thead>
            <tbody>
              {balances.map(balance => (
                <tr key={balance.asset}>
                  <td>{balance.asset}</td>
                  <td>{parseFloat(balance.free).toFixed(8)}</td>
                  <td>{parseFloat(balance.locked || 0).toFixed(8)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  };
  
  const renderPositions = () => {
    return (
      <div className="positions-section">
        <h3>Open Positions</h3>
        {positions.length === 0 ? (
          <p>No open positions</p>
        ) : (
          <table className="positions-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Quantity</th>
                <th>Entry Price</th>
                <th>Current Price</th>
                <th>PnL</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {positions.map(position => (
                <tr key={position.symbol}>
                  <td>{position.symbol}</td>
                  <td>{position.quantity.toFixed(6)}</td>
                  <td>{position.averagePrice.toFixed(2)}</td>
                  <td>{position.currentPrice.toFixed(2)}</td>
                  <td className={position.pnl >= 0 ? 'profit' : 'loss'}>
                    {position.pnl.toFixed(2)} ({position.pnlPercent.toFixed(2)}%)
                  </td>
                  <td>
                    <button 
                      className="close-btn" 
                      onClick={() => handleClosePosition(position.symbol)}
                    >
                      Close
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  };
  
  const renderPendingOrders = () => {
    return (
      <div className="pending-orders-section">
        <h3>Pending Orders</h3>
        {pendingOrders.length === 0 ? (
          <p>No pending orders</p>
        ) : (
          <table className="orders-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Type</th>
                <th>Side</th>
                <th>Quantity</th>
                <th>Price</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pendingOrders.map(order => (
                <tr key={order.id}>
                  <td>{order.symbol}</td>
                  <td>{order.type}</td>
                  <td className={order.side === 'BUY' ? 'buy' : 'sell'}>
                    {order.side}
                  </td>
                  <td>{order.quantity}</td>
                  <td>{order.price || order.stopPrice || order.triggerPrice || 'Market'}</td>
                  <td>{order.status}</td>
                  <td>
                    <button 
                      className="cancel-btn" 
                      onClick={() => handleCancelOrder(order.id)}
                    >
                      Cancel
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  };
  
  const renderOrderHistory = () => {
    return (
      <div className="order-history-section">
        <h3>Order History</h3>
        {orderHistory.length === 0 ? (
          <p>No order history</p>
        ) : (
          <table className="orders-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Type</th>
                <th>Side</th>
                <th>Quantity</th>
                <th>Price</th>
                <th>Status</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {orderHistory.map(order => (
                <tr key={order.id}>
                  <td>{order.symbol}</td>
                  <td>{order.type}</td>
                  <td className={order.side === 'BUY' ? 'buy' : 'sell'}>
                    {order.side}
                  </td>
                  <td>{order.executedQuantity || order.quantity}</td>
                  <td>{order.executedPrice || order.price || order.stopPrice || order.triggerPrice || 'Market'}</td>
                  <td className={
                    order.status === 'FILLED' ? 'filled' : 
                    order.status === 'CANCELED' ? 'canceled' : 
                    order.status === 'FAILED' ? 'failed' : ''
                  }>
                    {order.status}
                  </td>
                  <td>{new Date(order.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  };
  
  return (
    <div className="trading-panel">
      <div className="trading-panel-header">
        <h2>Trading Panel - {symbol}</h2>
        <div className="current-price">
          Current Price: <span>{currentPrice ? `$${currentPrice.toFixed(2)}` : 'Loading...'}</span>
        </div>
        {onClose && (
          <button className="close-btn" onClick={onClose}>×</button>
        )}
      </div>
      
      <div className="trading-panel-tabs">
        <button 
          className={activeTab === 'market' ? 'active' : ''} 
          onClick={() => setActiveTab('market')}
        >
          Market
        </button>
        <button 
          className={activeTab === 'positions' ? 'active' : ''} 
          onClick={() => setActiveTab('positions')}
        >
          Positions
        </button>
        <button 
          className={activeTab === 'orders' ? 'active' : ''} 
          onClick={() => setActiveTab('orders')}
        >
          Orders
        </button>
        <button 
          className={activeTab === 'history' ? 'active' : ''} 
          onClick={() => setActiveTab('history')}
        >
          History
        </button>
      </div>
      
      <div className="trading-panel-content">
        {activeTab === 'market' && (
          <div className="market-tab">
            {renderOrderForm()}
            {renderBalances()}
          </div>
        )}
        
        {activeTab === 'positions' && (
          <div className="positions-tab">
            {renderPositions()}
          </div>
        )}
        
        {activeTab === 'orders' && (
          <div className="orders-tab">
            {renderPendingOrders()}
          </div>
        )}
        
        {activeTab === 'history' && (
          <div className="history-tab">
            {renderOrderHistory()}
          </div>
        )}
      </div>
      
      <style jsx>{`
        .trading-panel {
          background-color: #1e2130;
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
          color: #e0e0e0;
          width: 100%;
          max-width: 1000px;
          margin: 0 auto;
        }
        
        .trading-panel-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 15px 20px;
          border-bottom: 1px solid #2a2e3e;
        }
        
        .trading-panel-header h2 {
          margin: 0;
          font-size: 18px;
        }
        
        .current-price {
          font-size: 16px;
        }
        
        .current-price span {
          font-weight: bold;
          color: #4caf50;
        }
        
        .close-btn {
          background: none;
          border: none;
          color: #e0e0e0;
          font-size: 24px;
          cursor: pointer;
        }
        
        .trading-panel-tabs {
          display: flex;
          border-bottom: 1px solid #2a2e3e;
        }
        
        .trading-panel-tabs button {
          background: none;
          border: none;
          color: #e0e0e0;
          padding: 12px 20px;
          font-size: 14px;
          cursor: pointer;
          transition: all 0.2s;
        }
        
        .trading-panel-tabs button.active {
          color: #4caf50;
          border-bottom: 2px solid #4caf50;
        }
        
        .trading-panel-content {
          padding: 20px;
        }
        
        .market-tab {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }
        
        .form-group {
          margin-bottom: 15px;
        }
        
        .form-group label {
          display: block;
          margin-bottom: 5px;
          font-size: 14px;
          color: #b0b0b0;
        }
        
        .form-group input, .form-group select {
          width: 100%;
          padding: 10px;
          background-color: #2a2e3e;
          border: 1px solid #3a3f55;
          border-radius: 4px;
          color: #e0e0e0;
        }
        
        .button-group {
          display: flex;
          gap: 5px;
        }
        
        .button-group button {
          flex: 1;
          padding: 10px;
          background-color: #2a2e3e;
          border: 1px solid #3a3f55;
          border-radius: 4px;
          color: #e0e0e0;
          cursor: pointer;
          transition: all 0.2s;
        }
        
        .button-group button.active {
          background-color: #3a3f55;
          border-color: #4a5066;
        }
        
        .button-group button.active.buy {
          background-color: rgba(76, 175, 80, 0.2);
          border-color: #4caf50;
          color: #4caf50;
        }
        
        .button-group button.active.sell {
          background-color: rgba(244, 67, 54, 0.2);
          border-color: #f44336;
          color: #f44336;
        }
        
        .form-group.checkbox {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        
        .form-group.checkbox input {
          width: auto;
        }
        
        .form-actions {
          display: flex;
          gap: 10px;
          margin-top: 20px;
        }
        
        .place-order-btn, .strategy-btn {
          padding: 12px 20px;
          border: none;
          border-radius: 4px;
          font-weight: bold;
          cursor: pointer;
          transition: all 0.2s;
        }
        
        .place-order-btn {
          background-color: #4caf50;
          color: white;
          flex: 2;
        }
        
        .strategy-btn {
          background-color: #2196f3;
          color: white;
          flex: 1;
        }
        
        .place-order-btn:hover {
          background-color: #43a047;
        }
        
        .strategy-btn:hover {
          background-color: #1e88e5;
        }
        
        .place-order-btn:disabled, .strategy-btn:disabled {
          background-color: #555;
          cursor: not-allowed;
        }
        
        .error-message {
          margin-top: 15px;
          padding: 10px;
          background-color: rgba(244, 67, 54, 0.1);
          border: 1px solid #f44336;
          border-radius: 4px;
          color: #f44336;
        }
        
        .success-message {
          margin-top: 15px;
          padding: 10px;
          background-color: rgba(76, 175, 80, 0.1);
          border: 1px solid #4caf50;
          border-radius: 4px;
          color: #4caf50;
        }
        
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 10px;
        }
        
        table th, table td {
          padding: 10px;
          text-align: left;
          border-bottom: 1px solid #2a2e3e;
        }
        
        table th {
          font-weight: bold;
          color: #b0b0b0;
        }
        
        .buy {
          color: #4caf50;
        }
        
        .sell {
          color: #f44336;
        }
        
        .profit {
          color: #4caf50;
        }
        
        .loss {
          color: #f44336;
        }
        
        .filled {
          color: #4caf50;
        }
        
        .canceled {
          color: #ff9800;
        }
        
        .failed {
          color: #f44336;
        }
        
        .cancel-btn, .close-btn {
          padding: 5px 10px;
          background-color: #f44336;
          border: none;
          border-radius: 4px;
          color: white;
          cursor: pointer;
          font-size: 12px;
        }
        
        .cancel-btn:hover, .close-btn:hover {
          background-color: #e53935;
        }
        
        @media (max-width: 768px) {
          .market-tab {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};

export default TradingPanel;