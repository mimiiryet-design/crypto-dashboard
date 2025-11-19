import React, { useState, useEffect } from 'react';
import { tradingService } from '../services/TradingService';
import { portfolioManager } from '../services/PortfolioManager';

const StrategyExecutor = ({ onClose }) => {
  const [strategies, setStrategies] = useState([
    {
      id: 'macd_crossover',
      name: 'MACD Crossover',
      description: 'Buy when MACD crosses above signal line, sell when it crosses below',
      parameters: {
        symbol: 'BTCUSDT',
        exchange: 'binance',
        timeframe: '1h',
        fastPeriod: 12,
        slowPeriod: 26,
        signalPeriod: 9,
        positionSize: 0.1,
        stopLossPercent: 2,
        takeProfitPercent: 4
      },
      active: false,
      lastRun: null,
      lastSignal: null
    },
    {
      id: 'rsi_oversold',
      name: 'RSI Oversold Bounce',
      description: 'Buy when RSI is oversold and starting to rise, sell on RSI overbought',
      parameters: {
        symbol: 'ETHUSDT',
        exchange: 'binance',
        timeframe: '4h',
        rsiPeriod: 14,
        oversoldLevel: 30,
        overboughtLevel: 70,
        positionSize: 0.1,
        stopLossPercent: 3,
        takeProfitPercent: 6
      },
      active: false,
      lastRun: null,
      lastSignal: null
    },
    {
      id: 'bollinger_breakout',
      name: 'Bollinger Band Breakout',
      description: 'Buy on upper band breakout, sell on lower band breakout',
      parameters: {
        symbol: 'ADAUSDT',
        exchange: 'binance',
        timeframe: '1d',
        period: 20,
        stdDev: 2,
        positionSize: 0.1,
        stopLossPercent: 5,
        takeProfitPercent: 10
      },
      active: false,
      lastRun: null,
      lastSignal: null
    }
  ]);
  
  const [selectedStrategy, setSelectedStrategy] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedStrategy, setEditedStrategy] = useState(null);
  const [executionLogs, setExecutionLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [exchanges, setExchanges] = useState([]);
  const [availableSymbols, setAvailableSymbols] = useState([
    'BTCUSDT', 'ETHUSDT', 'ADAUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT'
  ]);
  const [isCreating, setIsCreating] = useState(false);
  
  // Initialize
  useEffect(() => {
    const init = async () => {
      try {
        // Load saved strategies from localStorage
        const savedStrategies = localStorage.getItem('trading_strategies');
        if (savedStrategies) {
          setStrategies(JSON.parse(savedStrategies));
        }
        
        // Get active exchanges
        const activeExchanges = tradingService.getActiveExchanges();
        setExchanges(activeExchanges.map(ex => ex.id));
        
        // Load execution logs
        const savedLogs = localStorage.getItem('strategy_execution_logs');
        if (savedLogs) {
          setExecutionLogs(JSON.parse(savedLogs));
        }
      } catch (error) {
        console.error('Failed to initialize strategy executor:', error);
        setError('Failed to initialize strategy executor');
      }
    };
    
    init();
    
    // Set up interval to run active strategies
    const intervalId = setInterval(() => {
      runActiveStrategies();
    }, 60000); // Check every minute
    
    return () => clearInterval(intervalId);
  }, []);
  
  // Save strategies when they change
  useEffect(() => {
    localStorage.setItem('trading_strategies', JSON.stringify(strategies));
  }, [strategies]);
  
  // Save logs when they change
  useEffect(() => {
    localStorage.setItem('strategy_execution_logs', JSON.stringify(executionLogs));
  }, [executionLogs]);
  
  const runActiveStrategies = async () => {
    for (const strategy of strategies) {
      if (strategy.active) {
        try {
          await executeStrategy(strategy);
        } catch (error) {
          console.error(`Error executing strategy ${strategy.name}:`, error);
          addExecutionLog(strategy.id, 'error', `Execution failed: ${error.message}`);
        }
      }
    }
  };
  
  const executeStrategy = async (strategy) => {
    try {
      // Get current market data
      const { symbol, exchange, timeframe } = strategy.parameters;
      
      // This would be replaced with actual market data service call
      const marketData = {
        symbol,
        price: Math.random() * 1000 + 10000, // Simulated price
        timestamp: Date.now()
      };
      
      // Generate trading signal based on strategy type
      let signal = null;
      
      switch (strategy.id) {
        case 'macd_crossover':
          signal = generateMacdSignal(strategy, marketData);
          break;
        case 'rsi_oversold':
          signal = generateRsiSignal(strategy, marketData);
          break;
        case 'bollinger_breakout':
          signal = generateBollingerSignal(strategy, marketData);
          break;
        default:
          throw new Error(`Unknown strategy type: ${strategy.id}`);
      }
      
      // Update strategy last run
      updateStrategy(strategy.id, {
        lastRun: Date.now(),
        lastSignal: signal
      });
      
      // Log the execution
      addExecutionLog(strategy.id, 'info', `Generated signal: ${signal}`);
      
      // Execute trade if signal is buy or sell
      if (signal === 'buy' || signal === 'sell') {
        const result = await tradingService.executeStrategy({
          exchange: strategy.parameters.exchange,
          symbol: strategy.parameters.symbol,
          entryType: signal === 'buy' ? 'LONG' : 'SHORT',
          entryPrice: null, // Market order
          stopLoss: calculateStopLoss(signal, marketData.price, strategy.parameters.stopLossPercent),
          takeProfit: calculateTakeProfit(signal, marketData.price, strategy.parameters.takeProfitPercent),
          quantity: calculatePositionSize(strategy.parameters.positionSize, marketData.price)
        });
        
        if (result.success) {
          addExecutionLog(strategy.id, 'success', `Executed ${signal} order successfully`);
        } else {
          addExecutionLog(strategy.id, 'error', `Failed to execute ${signal} order: ${result.error}`);
        }
      }
      
      return signal;
    } catch (error) {
      console.error(`Error executing strategy ${strategy.id}:`, error);
      addExecutionLog(strategy.id, 'error', `Execution error: ${error.message}`);
      throw error;
    }
  };
  
  // These are placeholder signal generators - in a real app, these would use actual technical indicators
  const generateMacdSignal = (strategy, marketData) => {
    // Simulate MACD calculation and signal generation
    const random = Math.random();
    if (random < 0.1) return 'buy';
    if (random > 0.9) return 'sell';
    return 'hold';
  };
  
  const generateRsiSignal = (strategy, marketData) => {
    // Simulate RSI calculation and signal generation
    const random = Math.random();
    if (random < 0.1) return 'buy';
    if (random > 0.9) return 'sell';
    return 'hold';
  };
  
  const generateBollingerSignal = (strategy, marketData) => {
    // Simulate Bollinger Bands calculation and signal generation
    const random = Math.random();
    if (random < 0.1) return 'buy';
    if (random > 0.9) return 'sell';
    return 'hold';
  };
  
  const calculateStopLoss = (signal, price, percent) => {
    if (signal === 'buy') {
      return price * (1 - percent / 100);
    } else {
      return price * (1 + percent / 100);
    }
  };
  
  const calculateTakeProfit = (signal, price, percent) => {
    if (signal === 'buy') {
      return price * (1 + percent / 100);
    } else {
      return price * (1 - percent / 100);
    }
  };
  
  const calculatePositionSize = (sizePercent, price) => {
    // This would be replaced with actual calculation based on account balance
    return 0.01; // Placeholder
  };
  
  const addExecutionLog = (strategyId, level, message) => {
    const log = {
      id: Date.now(),
      strategyId,
      level,
      message,
      timestamp: new Date().toISOString()
    };
    
    setExecutionLogs(prevLogs => [log, ...prevLogs].slice(0, 100));
  };
  
  const updateStrategy = (id, updates) => {
    setStrategies(prevStrategies => 
      prevStrategies.map(strategy => 
        strategy.id === id ? { ...strategy, ...updates } : strategy
      )
    );
  };
  
  const handleToggleActive = (id) => {
    setStrategies(prevStrategies => 
      prevStrategies.map(strategy => 
        strategy.id === id ? { ...strategy, active: !strategy.active } : strategy
      )
    );
  };
  
  const handleEditStrategy = (strategy) => {
    setSelectedStrategy(strategy);
    setEditedStrategy({ ...strategy });
    setIsEditing(true);
  };
  
  const handleCreateStrategy = () => {
    const newStrategy = {
      id: `strategy_${Date.now()}`,
      name: 'New Strategy',
      description: 'Strategy description',
      parameters: {
        symbol: 'BTCUSDT',
        exchange: exchanges[0] || 'binance',
        timeframe: '1h',
        positionSize: 0.1,
        stopLossPercent: 2,
        takeProfitPercent: 4
      },
      active: false,
      lastRun: null,
      lastSignal: null
    };
    
    setSelectedStrategy(newStrategy);
    setEditedStrategy(newStrategy);
    setIsEditing(true);
    setIsCreating(true);
  };
  
  const handleDeleteStrategy = (id) => {
    if (window.confirm('Are you sure you want to delete this strategy?')) {
      setStrategies(prevStrategies => 
        prevStrategies.filter(strategy => strategy.id !== id)
      );
    }
  };
  
  const handleSaveStrategy = () => {
    if (isCreating) {
      setStrategies(prevStrategies => [...prevStrategies, editedStrategy]);
    } else {
      setStrategies(prevStrategies => 
        prevStrategies.map(strategy => 
          strategy.id === editedStrategy.id ? editedStrategy : strategy
        )
      );
    }
    
    setIsEditing(false);
    setIsCreating(false);
    setSelectedStrategy(null);
    setEditedStrategy(null);
    setSuccess('Strategy saved successfully');
    
    setTimeout(() => {
      setSuccess(null);
    }, 3000);
  };
  
  const handleCancelEdit = () => {
    setIsEditing(false);
    setIsCreating(false);
    setSelectedStrategy(null);
    setEditedStrategy(null);
  };
  
  const handleParameterChange = (key, value) => {
    setEditedStrategy(prev => ({
      ...prev,
      parameters: {
        ...prev.parameters,
        [key]: value
      }
    }));
  };
  
  const handleRunStrategy = async (strategy) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const signal = await executeStrategy(strategy);
      setSuccess(`Strategy executed successfully. Signal: ${signal}`);
      
      setTimeout(() => {
        setSuccess(null);
      }, 3000);
    } catch (error) {
      setError(`Failed to execute strategy: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };
  
  const renderStrategyList = () => {
    return (
      <div className="strategy-list">
        <div className="list-header">
          <h3>Trading Strategies</h3>
          <button className="create-btn" onClick={handleCreateStrategy}>
            Create New Strategy
          </button>
        </div>
        
        {strategies.length === 0 ? (
          <p>No strategies defined. Create one to get started.</p>
        ) : (
          <div className="strategy-cards">
            {strategies.map(strategy => (
              <div key={strategy.id} className="strategy-card">
                <div className="card-header">
                  <h4>{strategy.name}</h4>
                  <div className="strategy-actions">
                    <button 
                      className={`toggle-btn ${strategy.active ? 'active' : 'inactive'}`}
                      onClick={() => handleToggleActive(strategy.id)}
                    >
                      {strategy.active ? 'Active' : 'Inactive'}
                    </button>
                    <button 
                      className="edit-btn"
                      onClick={() => handleEditStrategy(strategy)}
                    >
                      Edit
                    </button>
                    <button 
                      className="delete-btn"
                      onClick={() => handleDeleteStrategy(strategy.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                
                <p className="strategy-description">{strategy.description}</p>
                
                <div className="strategy-details">
                  <div className="detail-item">
                    <span className="detail-label">Symbol:</span>
                    <span className="detail-value">{strategy.parameters.symbol}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Exchange:</span>
                    <span className="detail-value">{strategy.parameters.exchange}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Timeframe:</span>
                    <span className="detail-value">{strategy.parameters.timeframe}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Position Size:</span>
                    <span className="detail-value">{strategy.parameters.positionSize * 100}%</span>
                  </div>
                </div>
                
                <div className="strategy-status">
                  <div className="status-item">
                    <span className="status-label">Last Run:</span>
                    <span className="status-value">
                      {strategy.lastRun ? new Date(strategy.lastRun).toLocaleString() : 'Never'}
                    </span>
                  </div>
                  <div className="status-item">
                    <span className="status-label">Last Signal:</span>
                    <span className={`status-value signal-${strategy.lastSignal || 'none'}`}>
                      {strategy.lastSignal ? strategy.lastSignal.toUpperCase() : 'None'}
                    </span>
                  </div>
                </div>
                
                <div className="card-footer">
                  <button 
                    className="run-btn"
                    onClick={() => handleRunStrategy(strategy)}
                    disabled={isLoading}
                  >
                    {isLoading ? 'Running...' : 'Run Now'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };
  
  const renderStrategyEditor = () => {
    if (!editedStrategy) return null;
    
    return (
      <div className="strategy-editor">
        <h3>{isCreating ? 'Create New Strategy' : 'Edit Strategy'}</h3>
        
        <div className="form-group">
          <label>Strategy Name</label>
          <input 
            type="text" 
            value={editedStrategy.name} 
            onChange={(e) => setEditedStrategy({...editedStrategy, name: e.target.value})}
          />
        </div>
        
        <div className="form-group">
          <label>Description</label>
          <textarea 
            value={editedStrategy.description} 
            onChange={(e) => setEditedStrategy({...editedStrategy, description: e.target.value})}
            rows={3}
          />
        </div>
        
        <div className="form-group">
          <label>Strategy Type</label>
          <select 
            value={editedStrategy.id.includes('_') ? editedStrategy.id.split('_')[0] : 'custom'} 
            onChange={(e) => {
              const baseId = e.target.value;
              setEditedStrategy({
                ...editedStrategy,
                id: isCreating ? `${baseId}_${Date.now()}` : editedStrategy.id
              });
            }}
          >
            <option value="macd">MACD Crossover</option>
            <option value="rsi">RSI Strategy</option>
            <option value="bollinger">Bollinger Bands</option>
            <option value="custom">Custom Strategy</option>
          </select>
        </div>
        
        <h4>Trading Parameters</h4>
        
        <div className="form-row">
          <div className="form-group">
            <label>Symbol</label>
            <select 
              value={editedStrategy.parameters.symbol} 
              onChange={(e) => handleParameterChange('symbol', e.target.value)}
            >
              {availableSymbols.map(symbol => (
                <option key={symbol} value={symbol}>{symbol}</option>
              ))}
            </select>
          </div>
          
          <div className="form-group">
            <label>Exchange</label>
            <select 
              value={editedStrategy.parameters.exchange} 
              onChange={(e) => handleParameterChange('exchange', e.target.value)}
            >
              {exchanges.map(exchange => (
                <option key={exchange} value={exchange}>{exchange}</option>
              ))}
            </select>
          </div>
          
          <div className="form-group">
            <label>Timeframe</label>
            <select 
              value={editedStrategy.parameters.timeframe} 
              onChange={(e) => handleParameterChange('timeframe', e.target.value)}
            >
              <option value="1m">1 minute</option>
              <option value="5m">5 minutes</option>
              <option value="15m">15 minutes</option>
              <option value="30m">30 minutes</option>
              <option value="1h">1 hour</option>
              <option value="4h">4 hours</option>
              <option value="1d">1 day</option>
            </select>
          </div>
        </div>
        
        <div className="form-row">
          <div className="form-group">
            <label>Position Size (%)</label>
            <input 
              type="number" 
              min="0.1" 
              max="100" 
              step="0.1" 
              value={editedStrategy.parameters.positionSize * 100} 
              onChange={(e) => handleParameterChange('positionSize', parseFloat(e.target.value) / 100)}
            />
          </div>
          
          <div className="form-group">
            <label>Stop Loss (%)</label>
            <input 
              type="number" 
              min="0.1" 
              max="20" 
              step="0.1" 
              value={editedStrategy.parameters.stopLossPercent} 
              onChange={(e) => handleParameterChange('stopLossPercent', parseFloat(e.target.value))}
            />
          </div>
          
          <div className="form-group">
            <label>Take Profit (%)</label>
            <input 
              type="number" 
              min="0.1" 
              max="50" 
              step="0.1" 
              value={editedStrategy.parameters.takeProfitPercent} 
              onChange={(e) => handleParameterChange('takeProfitPercent', parseFloat(e.target.value))}
            />
          </div>
        </div>
        
        {/* Render strategy-specific parameters */}
        {editedStrategy.id.includes('macd') && (
          <div className="strategy-specific-params">
            <h4>MACD Parameters</h4>
            <div className="form-row">
              <div className="form-group">
                <label>Fast Period</label>
                <input 
                  type="number" 
                  min="2" 
                  max="50" 
                  value={editedStrategy.parameters.fastPeriod || 12} 
                  onChange={(e) => handleParameterChange('fastPeriod', parseInt(e.target.value))}
                />
              </div>
              
              <div className="form-group">
                <label>Slow Period</label>
                <input 
                  type="number" 
                  min="5" 
                  max="100" 
                  value={editedStrategy.parameters.slowPeriod || 26} 
                  onChange={(e) => handleParameterChange('slowPeriod', parseInt(e.target.value))}
                />
              </div>
              
              <div className="form-group">
                <label>Signal Period</label>
                <input 
                  type="number" 
                  min="2" 
                  max="50" 
                  value={editedStrategy.parameters.signalPeriod || 9} 
                  onChange={(e) => handleParameterChange('signalPeriod', parseInt(e.target.value))}
                />
              </div>
            </div>
          </div>
        )}
        
        {editedStrategy.id.includes('rsi') && (
          <div className="strategy-specific-params">
            <h4>RSI Parameters</h4>
            <div className="form-row">
              <div className="form-group">
                <label>RSI Period</label>
                <input 
                  type="number" 
                  min="2" 
                  max="50" 
                  value={editedStrategy.parameters.rsiPeriod || 14} 
                  onChange={(e) => handleParameterChange('rsiPeriod', parseInt(e.target.value))}
                />
              </div>
              
              <div className="form-group">
                <label>Oversold Level</label>
                <input 
                  type="number" 
                  min="10" 
                  max="40" 
                  value={editedStrategy.parameters.oversoldLevel || 30} 
                  onChange={(e) => handleParameterChange('oversoldLevel', parseInt(e.target.value))}
                />
              </div>
              
              <div className="form-group">
                <label>Overbought Level</label>
                <input 
                  type="number" 
                  min="60" 
                  max="90" 
                  value={editedStrategy.parameters.overboughtLevel || 70} 
                  onChange={(e) => handleParameterChange('overboughtLevel', parseInt(e.target.value))}
                />
              </div>
            </div>
          </div>
        )}
        
        {editedStrategy.id.includes('bollinger') && (
          <div className="strategy-specific-params">
            <h4>Bollinger Bands Parameters</h4>
            <div className="form-row">
              <div className="form-group">
                <label>Period</label>
                <input 
                  type="number" 
                  min="5" 
                  max="50" 
                  value={editedStrategy.parameters.period || 20} 
                  onChange={(e) => handleParameterChange('period', parseInt(e.target.value))}
                />
              </div>
              
              <div className="form-group">
                <label>Standard Deviation</label>
                <input 
                  type="number" 
                  min="1" 
                  max="4" 
                  step="0.1" 
                  value={editedStrategy.parameters.stdDev || 2} 
                  onChange={(e) => handleParameterChange('stdDev', parseFloat(e.target.value))}
                />
              </div>
            </div>
          </div>
        )}
        
        <div className="editor-actions">
          <button className="cancel-btn" onClick={handleCancelEdit}>
            Cancel
          </button>
          <button className="save-btn" onClick={handleSaveStrategy}>
            Save Strategy
          </button>
        </div>
      </div>
    );
  };
  
  const renderExecutionLogs = () => {
    return (
      <div className="execution-logs">
        <h3>Execution Logs</h3>
        
        {executionLogs.length === 0 ? (
          <p>No execution logs yet.</p>
        ) : (
          <div className="logs-container">
            {executionLogs.map(log => (
              <div key={log.id} className={`log-entry log-${log.level}`}>
                <div className="log-timestamp">
                  {new Date(log.timestamp).toLocaleString()}
                </div>
                <div className="log-strategy">
                  {strategies.find(s => s.id === log.strategyId)?.name || log.strategyId}
                </div>
                <div className="log-message">{log.message}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };
  
  return (
    <div className="strategy-executor">
      <div className="executor-header">
        <h2>Automated Trading Strategies</h2>
        {onClose && (
          <button className="close-btn" onClick={onClose}>×</button>
        )}
      </div>
      
      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}
      
      <div className="executor-content">
        {isEditing ? (
          renderStrategyEditor()
        ) : (
          <>
            {renderStrategyList()}
            {renderExecutionLogs()}
          </>
        )}
      </div>
      
      <style jsx>{`
        .strategy-executor {
          background-color: #1e2130;
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
          color: #e0e0e0;
          width: 100%;
          max-width: 1200px;
          margin: 0 auto;
        }
        
        .executor-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 15px 20px;
          border-bottom: 1px solid #2a2e3e;
        }
        
        .executor-header h2 {
          margin: 0;
          font-size: 18px;
        }
        
        .close-btn {
          background: none;
          border: none;
          color: #e0e0e0;
          font-size: 24px;
          cursor: pointer;
        }
        
        .executor-content {
          padding: 20px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }
        
        .strategy-editor {
          grid-column: 1 / -1;
        }
        
        .list-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 15px;
        }
        
        .list-header h3 {
          margin: 0;
        }
        
        .create-btn {
          padding: 8px 16px;
          background-color: #4caf50;
          color: white;
          border: none;
          border-radius: 4px;
          cursor: pointer;
        }
        
        .strategy-cards {
          display: grid;
          gap: 15px;
        }
        
        .strategy-card {
          background-color: #2a2e3e;
          border-radius: 6px;
          padding: 15px;
        }
        
        .card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 10px;
        }
        
        .card-header h4 {
          margin: 0;
          font-size: 16px;
        }
        
        .strategy-actions {
          display: flex;
          gap: 5px;
        }
        
        .toggle-btn, .edit-btn, .delete-btn, .run-btn {
          padding: 5px 10px;
          border: none;
          border-radius: 4px;
          font-size: 12px;
          cursor: pointer;
        }
        
        .toggle-btn.active {
          background-color: #4caf50;
          color: white;
        }
        
        .toggle-btn.inactive {
          background-color: #757575;
          color: white;
        }
        
        .edit-btn {
          background-color: #2196f3;
          color: white;
        }
        
        .delete-btn {
          background-color: #f44336;
          color: white;
        }
        
        .run-btn {
          background-color: #ff9800;
          color: white;
          width: 100%;
          padding: 8px;
          margin-top: 10px;
        }
        
        .strategy-description {
          margin: 10px 0;
          font-size: 14px;
          color: #b0b0b0;
        }
        
        .strategy-details, .strategy-status {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          margin: 10px 0;
        }
        
        .detail-item, .status-item {
          display: flex;
          justify-content: space-between;
          font-size: 13px;
        }
        
        .detail-label, .status-label {
          color: #b0b0b0;
        }
        
        .signal-buy {
          color: #4caf50;
        }
        
        .signal-sell {
          color: #f44336;
        }
        
        .signal-hold {
          color: #ff9800;
        }
        
        .signal-none {
          color: #757575;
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
        
        .form-group input, .form-group select, .form-group textarea {
          width: 100%;
          padding: 10px;
          background-color: #2a2e3e;
          border: 1px solid #3a3f55;
          border-radius: 4px;
          color: #e0e0e0;
        }
        
        .form-row {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          margin-bottom: 15px;
        }
        
        .strategy-specific-params {
          margin-top: 20px;
          padding-top: 10px;
          border-top: 1px solid #3a3f55;
        }
        
        .editor-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 20px;
        }
        
        .cancel-btn, .save-btn {
          padding: 10px 20px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
        }
        
        .cancel-btn {
          background-color: #757575;
          color: white;
        }
        
        .save-btn {
          background-color: #4caf50;
          color: white;
        }
        
        .execution-logs {
          max-height: 600px;
          overflow-y: auto;
        }
        
        .logs-container {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        
        .log-entry {
          padding: 10px;
          border-radius: 4px;
          font-size: 13px;
          display: grid;
          grid-template-columns: auto 1fr;
          grid-template-rows: auto auto;
          gap: 5px;
        }
        
        .log-info {
          background-color: rgba(33, 150, 243, 0.1);
          border-left: 3px solid #2196f3;
        }
        
        .log-success {
          background-color: rgba(76, 175, 80, 0.1);
          border-left: 3px solid #4caf50;
        }
        
        .log-error {
          background-color: rgba(244, 67, 54, 0.1);
          border-left: 3px solid #f44336;
        }
        
        .log-timestamp {
          grid-column: 1;
          grid-row: 1;
          color: #b0b0b0;
          font-size: 12px;
        }
        
        .log-strategy {
          grid-column: 2;
          grid-row: 1;
          font-weight: bold;
        }
        
        .log-message {
          grid-column: 1 / -1;
          grid-row: 2;
        }
        
        .error-message {
          margin: 15px 20px 0;
          padding: 10px;
          background-color: rgba(244, 67, 54, 0.1);
          border: 1px solid #f44336;
          border-radius: 4px;
          color: #f44336;
        }
        
        .success-message {
          margin: 15px 20px 0;
          padding: 10px;
          background-color: rgba(76, 175, 80, 0.1);
          border: 1px solid #4caf50;
          border-radius: 4px;
          color: #4caf50;
        }
        
        @media (max-width: 768px) {
          .executor-content {
            grid-template-columns: 1fr;
          }
          
          .form-row {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};

export default StrategyExecutor;