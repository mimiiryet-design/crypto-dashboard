import React, { useState, useEffect } from 'react';
import { tradingService } from '../services/TradingService';
import { portfolioManager } from '../services/PortfolioManager';
import { AITradingSuggestions } from '../ai/AITradingSuggestions';
import { MarketRegimeDetection } from '../ai/MarketRegimeDetection';
import { NeuralPricePrediction } from '../ai/NeuralPricePrediction';
import { PatternRecognitionEngine } from '../ai/PatternRecognitionEngine';
import { RiskAssessmentAI } from '../ai/RiskAssessmentAI';
import { AdvancedSentimentAnalysis } from '../ai/AdvancedSentimentAnalysis';

const AITradingBotPanel = ({ symbol = 'BTC-USDT', marketData, isOpen = false, onClose }) => {
  // Trading state
  const [exchanges, setExchanges] = useState([]);
  const [selectedExchange, setSelectedExchange] = useState('');
  const [pendingOrders, setPendingOrders] = useState([]);
  const [orderHistory, setOrderHistory] = useState([]);
  const [balances, setBalances] = useState([]);
  const [positions, setPositions] = useState([]);
  
  // AI state
  const [aiSuggestions, setAiSuggestions] = useState(null);
  const [confidence, setConfidence] = useState(0);
  const [recommendation, setRecommendation] = useState('Hold');
  const [riskLevel, setRiskLevel] = useState('medium');
  const [isAutoTrading, setIsAutoTrading] = useState(false);
  const [tradeSize, setTradeSize] = useState(10); // Default trade size in %
  const [lastTradeTime, setLastTradeTime] = useState(null);
  const [tradingInterval, setTradingInterval] = useState(60); // minutes
  
  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [activeTab, setActiveTab] = useState('suggestions');
  
  // Initialize AI components
  const aiTradingSuggestions = new AITradingSuggestions();
  const marketRegimeDetection = new MarketRegimeDetection();
  const neuralPricePrediction = new NeuralPricePrediction();
  const patternRecognition = new PatternRecognitionEngine();
  const riskAssessment = new RiskAssessmentAI();
  const sentimentAnalysis = new AdvancedSentimentAnalysis();
  
  // Initialize trading service and AI components
  useEffect(() => {
    const init = async () => {
      try {
        // Initialize trading service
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
        
        // Generate initial AI suggestions
        await generateAISuggestions();
      } catch (error) {
        console.error('Failed to initialize AI Trading Bot:', error);
        setError('Failed to initialize AI Trading Bot. Please check your API keys and data services.');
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
    
    // Set up interval for auto-trading
    const autoTradeInterval = setInterval(() => {
      if (isAutoTrading) {
        checkAndExecuteAutomatedTrades();
      }
    }, 60000); // Check every minute
    
    // Set up interval for refreshing AI suggestions
    const aiRefreshInterval = setInterval(() => {
      generateAISuggestions();
    }, 15 * 60000); // Refresh every 15 minutes
    
    return () => {
      unsubscribe();
      unsubscribePortfolio();
      clearInterval(autoTradeInterval);
      clearInterval(aiRefreshInterval);
    };
  }, [symbol, marketData, isAutoTrading, riskLevel, tradeSize, tradingInterval]);
  
  const loadBalances = async (exchange) => {
    try {
      const balances = await tradingService.getAccountBalances(exchange);
      setBalances(balances);
    } catch (error) {
      console.error('Failed to load balances:', error);
      setError('Failed to load account balances');
    }
  };
  
  const generateAISuggestions = async () => {
    setIsLoading(true);
    
    try {
      // Use provided marketData if available, otherwise fetch it
      let marketDataForAnalysis = marketData;
      if (!marketDataForAnalysis) {
        marketDataForAnalysis = await tradingService.getMarketData(symbol);
      }
      
      // Generate AI analysis
      const neuralResults = await neuralPricePrediction.predictPrice(symbol, marketDataForAnalysis);
      const patternResults = await patternRecognition.detectPatterns(marketDataForAnalysis);
      const sentimentResults = await sentimentAnalysis.analyzeSentiment(symbol);
      const riskResults = await riskAssessment.assessRisk(symbol, marketDataForAnalysis);
      const regimeResults = await marketRegimeDetection.detectRegime(marketDataForAnalysis);
      
      // Combine all AI results
      const aiResults = {
        neuralPrediction: neuralResults,
        patternData: patternResults,
        sentimentData: sentimentResults,
        riskData: riskResults,
        regimeData: regimeResults
      };
      
      // Generate trading suggestions
      const suggestions = aiTradingSuggestions.generateSuggestions(marketDataForAnalysis, aiResults, riskLevel);
      
      setAiSuggestions(suggestions.suggestions);
      setConfidence(suggestions.overallConfidence);
      setRecommendation(suggestions.recommendation);
      
      setIsLoading(false);
    } catch (error) {
      console.error('Failed to generate AI suggestions:', error);
      setError('Failed to generate AI trading suggestions');
      setIsLoading(false);
    }
  };
  
  const handleExchangeChange = (e) => {
    const exchange = e.target.value;
    setSelectedExchange(exchange);
    loadBalances(exchange);
  };
  
  const handleRiskLevelChange = (e) => {
    setRiskLevel(e.target.value);
    // Regenerate suggestions with new risk level
    generateAISuggestions();
  };
  
  const handleTradeSizeChange = (e) => {
    setTradeSize(parseInt(e.target.value, 10));
  };
  
  const handleTradingIntervalChange = (e) => {
    setTradingInterval(parseInt(e.target.value, 10));
  };
  
  const toggleAutoTrading = () => {
    if (!isAutoTrading) {
      // Confirm before enabling auto-trading
      if (window.confirm('Are you sure you want to enable automated trading? This will execute trades based on AI recommendations.')) {
        setIsAutoTrading(true);
        setSuccess('Automated trading enabled');
      }
    } else {
      setIsAutoTrading(false);
      setSuccess('Automated trading disabled');
    }
  };
  
  const checkAndExecuteAutomatedTrades = async () => {
    // Check if we should trade based on time interval
    const now = new Date();
    if (lastTradeTime) {
      const timeSinceLastTrade = (now - new Date(lastTradeTime)) / (1000 * 60); // in minutes
      if (timeSinceLastTrade < tradingInterval) {
        return; // Not enough time has passed since last trade
      }
    }
    
    // Only trade if we have a strong recommendation
    if (confidence > 0.7 && (recommendation === 'Buy' || recommendation === 'Sell')) {
      try {
        // Calculate position size based on account balance and risk level
        const accountBalance = balances.find(b => b.asset === 'USDT')?.free || 0;
        const positionSize = (accountBalance * (tradeSize / 100)).toFixed(2);
        
        if (positionSize <= 0) {
          console.log('Insufficient balance for auto-trading');
          return;
        }
        
        // Execute the trade
        await tradingService.placeMarketOrder({
          exchange: selectedExchange,
          symbol,
          side: recommendation.toUpperCase(),
          quoteQuantity: parseFloat(positionSize),
          reduceOnly: false
        });
        
        setLastTradeTime(now);
        setSuccess(`Auto-trade executed: ${recommendation} ${positionSize} USDT of ${symbol}`);
      } catch (error) {
        console.error('Auto-trading failed:', error);
        setError(`Auto-trading failed: ${error.message}`);
      }
    }
  };
  
  const executeManualTrade = async (action) => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    
    try {
      // Calculate position size based on account balance and risk level
      const accountBalance = balances.find(b => b.asset === 'USDT')?.free || 0;
      const positionSize = (accountBalance * (tradeSize / 100)).toFixed(2);
      
      if (positionSize <= 0) {
        throw new Error('Insufficient balance for trading');
      }
      
      // Execute the trade
      const result = await tradingService.placeMarketOrder({
        exchange: selectedExchange,
        symbol,
        side: action.toUpperCase(),
        quoteQuantity: parseFloat(positionSize),
        reduceOnly: false
      });
      
      setSuccess(`Trade executed: ${action} ${positionSize} USDT of ${symbol}`);
      setLastTradeTime(new Date());
    } catch (error) {
      console.error('Failed to execute trade:', error);
      setError(`Failed to execute trade: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };
  
  const renderSuggestionsTab = () => {
    return (
      <div className="ai-suggestions">
        <div className="suggestion-header">
          <h3>AI Trading Recommendation</h3>
          <div className={`recommendation ${recommendation.toLowerCase()}`}>
            <span className="recommendation-text">{recommendation}</span>
            <span className="confidence">{(confidence * 100).toFixed(1)}% Confidence</span>
          </div>
        </div>
        
        <div className="suggestion-actions">
          <button 
            className="buy-button" 
            onClick={() => executeManualTrade('BUY')}
            disabled={isLoading}
          >
            Execute Buy
          </button>
          <button 
            className="sell-button" 
            onClick={() => executeManualTrade('SELL')}
            disabled={isLoading}
          >
            Execute Sell
          </button>
        </div>
        
        <div className="suggestion-details">
          <h4>AI Analysis Factors</h4>
          {aiSuggestions && aiSuggestions.length > 0 ? (
            <table className="suggestion-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Signal</th>
                  <th>Confidence</th>
                  <th>Reasoning</th>
                </tr>
              </thead>
              <tbody>
                {aiSuggestions.map((suggestion, index) => (
                  <tr key={index}>
                    <td>{suggestion.source}</td>
                    <td className={suggestion.action.toLowerCase().includes('buy') ? 'buy' : 
                                  suggestion.action.toLowerCase().includes('sell') ? 'sell' : 'neutral'}>
                      {suggestion.action}
                    </td>
                    <td>{(suggestion.confidence * 100).toFixed(1)}%</td>
                    <td>{suggestion.reasoning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>No AI suggestions available. Please refresh.</p>
          )}
          
          <button 
            className="refresh-button" 
            onClick={generateAISuggestions}
            disabled={isLoading}
          >
            {isLoading ? 'Refreshing...' : 'Refresh Analysis'}
          </button>
        </div>
      </div>
    );
  };
  
  const renderSettingsTab = () => {
    return (
      <div className="ai-settings">
        <h3>AI Trading Bot Settings</h3>
        
        <div className="form-group">
          <label>Exchange</label>
          <select 
            value={selectedExchange} 
            onChange={handleExchangeChange}
            disabled={isLoading || isAutoTrading}
          >
            {exchanges.map(exchange => (
              <option key={exchange.id} value={exchange.id}>
                {exchange.id.charAt(0).toUpperCase() + exchange.id.slice(1)}
              </option>
            ))}
          </select>
        </div>
        
        <div className="form-group">
          <label>Risk Level</label>
          <select 
            value={riskLevel} 
            onChange={handleRiskLevelChange}
            disabled={isLoading || isAutoTrading}
          >
            <option value="low">Low Risk</option>
            <option value="medium">Medium Risk</option>
            <option value="high">High Risk</option>
          </select>
        </div>
        
        <div className="form-group">
          <label>Trade Size (% of balance)</label>
          <input 
            type="range" 
            min="1" 
            max="100" 
            value={tradeSize} 
            onChange={handleTradeSizeChange}
            disabled={isLoading || isAutoTrading}
          />
          <span>{tradeSize}%</span>
        </div>
        
        <div className="form-group">
          <label>Auto-Trading Interval (minutes)</label>
          <select 
            value={tradingInterval} 
            onChange={handleTradingIntervalChange}
            disabled={isLoading || isAutoTrading}
          >
            <option value="15">15 minutes</option>
            <option value="30">30 minutes</option>
            <option value="60">1 hour</option>
            <option value="240">4 hours</option>
            <option value="1440">24 hours</option>
          </select>
        </div>
        
        <div className="auto-trading-toggle">
          <button 
            className={isAutoTrading ? 'active' : ''} 
            onClick={toggleAutoTrading}
            disabled={isLoading}
          >
            {isAutoTrading ? 'Disable Auto-Trading' : 'Enable Auto-Trading'}
          </button>
          
          {isAutoTrading && (
            <div className="auto-trading-status">
              <span className="status-indicator active"></span>
              <span>Auto-Trading Active</span>
              {lastTradeTime && (
                <span className="last-trade">
                  Last trade: {new Date(lastTradeTime).toLocaleString()}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };
  
  const renderHistoryTab = () => {
    return (
      <div className="trading-history">
        <h3>AI Trading History</h3>
        
        <div className="history-table-container">
          <table className="history-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Symbol</th>
                <th>Type</th>
                <th>Side</th>
                <th>Quantity</th>
                <th>Price</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orderHistory.length > 0 ? (
                orderHistory.map((order, index) => (
                  <tr key={index}>
                    <td>{new Date(order.createdAt).toLocaleString()}</td>
                    <td>{order.symbol}</td>
                    <td>{order.type}</td>
                    <td className={order.side.toLowerCase() === 'buy' ? 'buy' : 'sell'}>
                      {order.side}
                    </td>
                    <td>{order.executedQuantity || order.quantity}</td>
                    <td>{order.executedPrice || order.price || 'Market'}</td>
                    <td className={`status-${order.status.toLowerCase()}`}>
                      {order.status}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7">No trading history available</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };
  
  const renderPositionsTab = () => {
    return (
      <div className="positions">
        <h3>Current Positions</h3>
        
        <div className="positions-table-container">
          <table className="positions-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Size</th>
                <th>Entry Price</th>
                <th>Current Price</th>
                <th>PnL</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {positions.length > 0 ? (
                positions.map((position, index) => (
                  <tr key={index}>
                    <td>{position.symbol}</td>
                    <td>{position.quantity}</td>
                    <td>{position.entryPrice}</td>
                    <td>{position.currentPrice || currentPrice}</td>
                    <td className={position.pnl >= 0 ? 'profit' : 'loss'}>
                      {position.pnl >= 0 ? '+' : ''}{position.pnl.toFixed(2)}%
                    </td>
                    <td>
                      <button 
                        className="close-button" 
                        onClick={() => tradingService.closePosition(position.symbol)}
                        disabled={isLoading}
                      >
                        Close
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6">No open positions</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };
  
  if (!isOpen) return null;
  
  const currentPrice = marketData?.market_data?.current_price?.usd || 0;
  
  return (
    <div className="ai-trading-bot-panel" style={{
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: '90%',
      maxWidth: '1000px',
      maxHeight: '90vh',
      overflowY: 'auto',
      backgroundColor: '#1a1a2e',
      borderRadius: '10px',
      boxShadow: '0 0 20px rgba(0, 0, 0, 0.5)',
      zIndex: 1000,
      padding: '20px',
      color: 'white',
    }}>
      <div className="panel-header" style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '20px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        paddingBottom: '15px'
      }}>
        <h2 style={{ margin: 0, fontSize: '24px' }}>AI Trading Bot - {symbol}</h2>
        {currentPrice > 0 && <div className="current-price" style={{ fontSize: '18px', fontWeight: 'bold' }}>${currentPrice.toLocaleString()}</div>}
        <button className="close-button" onClick={onClose} style={{
          background: 'rgba(255, 0, 0, 0.2)',
          border: '1px solid rgba(255, 0, 0, 0.3)',
          color: 'white',
          borderRadius: '50%',
          width: '30px',
          height: '30px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          fontSize: '18px'
        }}>×</button>
      </div>
      
      {error && (
        <div className="error-message" style={{
          backgroundColor: 'rgba(255, 0, 0, 0.1)',
          border: '1px solid rgba(255, 0, 0, 0.3)',
          padding: '10px',
          borderRadius: '5px',
          marginBottom: '15px',
          display: 'flex',
          justifyContent: 'space-between'
        }}>
          <span>{error}</span>
          <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}>×</button>
        </div>
      )}
      
      {success && (
        <div className="success-message" style={{
          backgroundColor: 'rgba(0, 255, 0, 0.1)',
          border: '1px solid rgba(0, 255, 0, 0.3)',
          padding: '10px',
          borderRadius: '5px',
          marginBottom: '15px',
          display: 'flex',
          justifyContent: 'space-between'
        }}>
          <span>{success}</span>
          <button onClick={() => setSuccess(null)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}>×</button>
        </div>
      )}
      
      <div className="panel-tabs" style={{
        display: 'flex',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        marginBottom: '20px'
      }}>
        <button 
          className={activeTab === 'suggestions' ? 'active' : ''} 
          onClick={() => setActiveTab('suggestions')}
          style={{
            background: activeTab === 'suggestions' ? 'rgba(0, 100, 255, 0.2)' : 'transparent',
            border: 'none',
            borderBottom: activeTab === 'suggestions' ? '2px solid #0088ff' : '2px solid transparent',
            color: 'white',
            padding: '10px 15px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          AI Suggestions
        </button>
        <button 
          className={activeTab === 'settings' ? 'active' : ''} 
          onClick={() => setActiveTab('settings')}
          style={{
            background: activeTab === 'settings' ? 'rgba(0, 100, 255, 0.2)' : 'transparent',
            border: 'none',
            borderBottom: activeTab === 'settings' ? '2px solid #0088ff' : '2px solid transparent',
            color: 'white',
            padding: '10px 15px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          Settings
        </button>
        <button 
          className={activeTab === 'history' ? 'active' : ''} 
          onClick={() => setActiveTab('history')}
          style={{
            background: activeTab === 'history' ? 'rgba(0, 100, 255, 0.2)' : 'transparent',
            border: 'none',
            borderBottom: activeTab === 'history' ? '2px solid #0088ff' : '2px solid transparent',
            color: 'white',
            padding: '10px 15px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          Trading History
        </button>
        <button 
          className={activeTab === 'positions' ? 'active' : ''} 
          onClick={() => setActiveTab('positions')}
          style={{
            background: activeTab === 'positions' ? 'rgba(0, 100, 255, 0.2)' : 'transparent',
            border: 'none',
            borderBottom: activeTab === 'positions' ? '2px solid #0088ff' : '2px solid transparent',
            color: 'white',
            padding: '10px 15px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          Positions
        </button>
      </div>
      
      <div className="panel-content">
        {activeTab === 'suggestions' && renderSuggestionsTab()}
        {activeTab === 'settings' && renderSettingsTab()}
        {activeTab === 'history' && renderHistoryTab()}
        {activeTab === 'positions' && renderPositionsTab()}
      </div>
    </div>
  );
};

export default AITradingBotPanel;