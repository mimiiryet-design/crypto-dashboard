import React, { useState, useEffect, useMemo } from 'react';
import { BacktestingEngine, SMAStrategy, RSIStrategy, MACDStrategy } from './BacktestingEngine';
import { StrategyOptimizer } from './StrategyOptimizer';
import { validateTradingParams, validateOptimizationParams, sanitizeInput } from '../utils/validation';
import { portfolioManager } from '../services/PortfolioManager';

/* -------------------------------
   Backtesting Panel Component
---------------------------------*/

function BacktestingPanel({ marketData, symbol = 'BTCUSDT' }) {
  const [backtestingEngine] = useState(() => {
    const engine = new BacktestingEngine();
    // Register strategies
    engine.registerStrategy('SMA Crossover', new SMAStrategy());
    engine.registerStrategy('RSI Mean Reversion', new RSIStrategy());
    engine.registerStrategy('MACD Crossover', new MACDStrategy());
    return engine;
  });

  const [optimizer] = useState(() => new StrategyOptimizer(backtestingEngine));
  
  const [activeTab, setActiveTab] = useState('backtest');
  const [selectedStrategy, setSelectedStrategy] = useState('SMA Crossover');
  const [isLoading, setIsLoading] = useState(false);
  const [backtestResults, setBacktestResults] = useState(null);
  const [optimizationResults, setOptimizationResults] = useState(null);
  const [historicalDataLoaded, setHistoricalDataLoaded] = useState(false);
  
  // Get real portfolio data for initial capital
  const getInitialCapital = () => {
    const portfolioSummary = portfolioManager.getPortfolioSummary();
    return portfolioSummary.totalPortfolioValue || 1000; // Minimum $1000 if no portfolio
  };

  // Strategy parameters - using real portfolio data
  const [strategyParams, setStrategyParams] = useState(() => {
    const initialCapital = getInitialCapital();
    return {
      'SMA Crossover': {
        shortPeriod: 20,
        longPeriod: 50,
        positionSize: 1.0,
        initialCapital
      },
      'RSI Mean Reversion': {
        period: 14,
        oversoldLevel: 30,
        overboughtLevel: 70,
        positionSize: 0.5,
        initialCapital
      },
      'MACD Crossover': {
        fastPeriod: 12,
        slowPeriod: 26,
        signalPeriod: 9,
        positionSize: 0.8,
        initialCapital
      }
    };
  });

  // Optimization parameters
  const [optimizationParams, setOptimizationParams] = useState({
    'SMA Crossover': {
      shortPeriod: { type: 'range', min: 5, max: 30, step: 5 },
      longPeriod: { type: 'range', min: 30, max: 100, step: 10 },
      positionSize: { type: 'list', values: [0.5, 0.75, 1.0] }
    },
    'RSI Mean Reversion': {
      period: { type: 'range', min: 10, max: 20, step: 2 },
      oversoldLevel: { type: 'range', min: 20, max: 35, step: 5 },
      overboughtLevel: { type: 'range', min: 65, max: 80, step: 5 },
      positionSize: { type: 'list', values: [0.25, 0.5, 0.75] }
    },
    'MACD Crossover': {
      fastPeriod: { type: 'range', min: 8, max: 16, step: 2 },
      slowPeriod: { type: 'range', min: 20, max: 30, step: 2 },
      positionSize: { type: 'list', values: [0.5, 0.75, 1.0] }
    }
  });

  const [optimizationTarget, setOptimizationTarget] = useState('sharpeRatio');
  const [optimizationMethod, setOptimizationMethod] = useState('grid');

  // Load historical data on component mount
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        await backtestingEngine.loadHistoricalData(symbol, '1h', 365);
        setHistoricalDataLoaded(true);
      } catch (error) {
        console.error('Error loading historical data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [symbol, backtestingEngine]);

  // Run backtest with validation
  const runBacktest = async () => {
    if (!historicalDataLoaded) {
      alert('Historical data not loaded yet. Please wait.');
      return;
    }

    // Validate all parameters before running
    const { isValid, errors, sanitized } = validateTradingParams(strategyParams[selectedStrategy]);
    
    if (!isValid) {
      // Update all errors
      setParamErrors(errors);
      alert('Please fix the parameter errors before running the backtest.');
      return;
    }
    
    setIsLoading(true);
    try {
      // Use sanitized parameters
      const result = await backtestingEngine.runBacktest(
        selectedStrategy,
        sanitized
      );
      setBacktestResults(result);
      
      // Update strategy params with sanitized values
      setStrategyParams(prev => ({
        ...prev,
        [selectedStrategy]: sanitized
      }));
      
      // Clear any remaining errors
      setParamErrors({});
    } catch (error) {
      console.error('Backtest error:', error);
      alert('Error running backtest: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // State for optimization validation errors
  const [optimizationErrors, setOptimizationErrors] = useState({});

  // Run optimization with validation
  const runOptimization = async () => {
    if (!historicalDataLoaded) {
      alert('Historical data not loaded yet. Please wait.');
      return;
    }

    // Validate optimization parameters
    const optimizationConfig = {
      optimizationTarget,
      optimizationMethod,
      parameterRanges: optimizationParams[selectedStrategy]
    };
    
    const { isValid, errors } = validateOptimizationParams(optimizationConfig);
    
    if (!isValid) {
      setOptimizationErrors(errors);
      alert('Please fix the optimization configuration errors before running.');
      return;
    }

    setIsLoading(true);
    try {
      let result;
      
      if (optimizationMethod === 'grid') {
        result = await optimizer.optimizeStrategy(
          selectedStrategy,
          optimizationParams[selectedStrategy],
          optimizationTarget
        );
      } else if (optimizationMethod === 'genetic') {
        result = await optimizer.geneticAlgorithmOptimization(
          selectedStrategy,
          optimizationParams[selectedStrategy],
          {
            populationSize: 30,
            generations: 50,
            optimizationTarget
          }
        );
      }
      
      setOptimizationResults(result);
      
      // Validate and update strategy parameters with optimized values
      if (result.bestParameters) {
        const { isValid, sanitized } = validateTradingParams(result.bestParameters);
        
        if (isValid) {
          setStrategyParams(prev => ({
            ...prev,
            [selectedStrategy]: {
              ...prev[selectedStrategy],
              ...sanitized
            }
          }));
        } else {
          console.warn('Optimization produced invalid parameters, using raw values');
          setStrategyParams(prev => ({
            ...prev,
            [selectedStrategy]: {
              ...prev[selectedStrategy],
              ...result.bestParameters
            }
          }));
        }
      }
      
      // Clear any errors
      setOptimizationErrors({});
    } catch (error) {
      console.error('Optimization error:', error);
      alert('Error running optimization: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // State for validation errors
  const [paramErrors, setParamErrors] = useState({});

  // Update strategy parameter with validation
  const updateStrategyParam = (param, value) => {
    // Sanitize input
    const sanitizedValue = sanitizeInput(value);
    
    // Create a temporary object with just the parameter being updated
    const paramToValidate = {
      [param]: sanitizedValue
    };
    
    // Validate the parameter
    const { isValid, errors, sanitized } = validateTradingParams(paramToValidate);
    
    // Update errors state
    if (!isValid) {
      setParamErrors(prev => ({
        ...prev,
        [param]: errors[param]
      }));
    } else {
      setParamErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[param];
        return newErrors;
      });
    }
    
    // Update the parameter value (use sanitized value if valid, otherwise use as-is for UX)
    setStrategyParams(prev => ({
      ...prev,
      [selectedStrategy]: {
        ...prev[selectedStrategy],
        [param]: isValid ? sanitized[param] : parseFloat(sanitizedValue) || sanitizedValue
      }
    }));
  };

  // Format number for display
  const formatNumber = (num, decimals = 2) => {
    if (typeof num !== 'number' || isNaN(num)) return 'N/A';
    return num.toFixed(decimals);
  };

  // Format percentage
  const formatPercent = (num, decimals = 2) => {
    if (typeof num !== 'number' || isNaN(num)) return 'N/A';
    return `${num.toFixed(decimals)}%`;
  };

  // Format currency
  const formatCurrency = (num, decimals = 2) => {
    if (typeof num !== 'number' || isNaN(num)) return 'N/A';
    return `$${num.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
  };

  const tabStyle = (isActive) => ({
    padding: '8px 16px',
    background: isActive ? 'rgba(0,255,0,0.2)' : 'rgba(255,255,255,0.1)',
    border: `1px solid ${isActive ? '#00ff00' : 'rgba(255,255,255,0.3)'}`,
    color: isActive ? '#00ff00' : 'white',
    cursor: 'pointer',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 'bold',
    transition: 'all 0.3s ease'
  });

  const inputStyle = {
    width: '100%',
    padding: '6px',
    borderRadius: '4px',
    border: '1px solid rgba(255,255,255,0.3)',
    background: 'rgba(0,0,0,0.5)',
    color: 'white',
    fontSize: '12px'
  };

  const buttonStyle = {
    padding: '8px 16px',
    background: 'linear-gradient(135deg, #00ff00, #00cc00)',
    border: 'none',
    borderRadius: '6px',
    color: 'black',
    fontWeight: 'bold',
    cursor: 'pointer',
    fontSize: '12px',
    transition: 'all 0.3s ease'
  };

  return (
    <div
      className="trading-panel"
      style={{
        padding: '16px',
        background: 'linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,30,0.9))',
        color: 'white',
        borderRadius: '12px',
        fontSize: '13px',
        minWidth: '400px',
        maxWidth: '500px',
        border: '1px solid rgba(255,255,255,0.15)',
        backdropFilter: 'blur(15px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
        <div style={{ fontSize: '20px' }}>📊</div>
        <strong style={{ fontSize: '16px' }}>Strategy Backtesting & Optimization</strong>
        {isLoading && (
          <div style={{ 
            width: '16px', 
            height: '16px', 
            border: '2px solid rgba(255,255,255,0.3)',
            borderTop: '2px solid #00ff00',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        <div
          style={tabStyle(activeTab === 'backtest')}
          onClick={() => setActiveTab('backtest')}
        >
          📈 Backtest
        </div>
        <div
          style={tabStyle(activeTab === 'optimize')}
          onClick={() => setActiveTab('optimize')}
        >
          🎯 Optimize
        </div>
        <div
          style={tabStyle(activeTab === 'results')}
          onClick={() => setActiveTab('results')}
        >
          📋 Results
        </div>
      </div>

      {/* Strategy Selection */}
      <div style={{ marginBottom: '16px' }}>
        <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
          Trading Strategy
        </label>
        <select
          value={selectedStrategy}
          onChange={(e) => setSelectedStrategy(e.target.value)}
          style={inputStyle}
        >
          <option value="SMA Crossover">SMA Crossover</option>
          <option value="RSI Mean Reversion">RSI Mean Reversion</option>
          <option value="MACD Crossover">MACD Crossover</option>
        </select>
      </div>

      {/* Backtest Tab */}
      {activeTab === 'backtest' && (
        <div>
          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Strategy Parameters</h4>
            
            {Object.entries(strategyParams[selectedStrategy]).map(([param, value]) => (
              <div key={param} style={{ marginBottom: '8px' }}>
                <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
                  {param.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                </label>
                <input
                  type="number"
                  value={value}
                  onChange={(e) => updateStrategyParam(param, e.target.value)}
                  style={{
                    ...inputStyle,
                    border: paramErrors[param] ? '1px solid #ff4d4f' : inputStyle.border
                  }}
                  step={param.includes('Size') ? '0.1' : '1'}
                  min={param.includes('Size') ? '0.1' : '1'}
                  max={param.includes('Size') ? '1' : undefined}
                />
                {paramErrors[param] && (
                  <div style={{ 
                    color: '#ff4d4f', 
                    fontSize: '11px', 
                    marginTop: '4px',
                    marginBottom: '8px'
                  }}>
                    {paramErrors[param]}
                  </div>
                )}
              </div>
            ))}
          </div>

          <button
            onClick={runBacktest}
            disabled={isLoading || !historicalDataLoaded}
            style={{
              ...buttonStyle,
              width: '100%',
              opacity: (isLoading || !historicalDataLoaded) ? 0.5 : 1
            }}
          >
            {isLoading ? 'Running Backtest...' : 'Run Backtest'}
          </button>

          {!historicalDataLoaded && (
            <div style={{ 
              marginTop: '8px', 
              padding: '8px', 
              background: 'rgba(255,165,0,0.2)', 
              borderRadius: '4px',
              fontSize: '11px',
              color: '#ffa500'
            }}>
              ⏳ Loading historical data for {symbol}...
            </div>
          )}
        </div>
      )}

      {/* Optimization Tab */}
      {activeTab === 'optimize' && (
        <div>
          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Optimization Settings</h4>
            
            <div style={{ marginBottom: '12px' }}>
              <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
                Optimization Target
              </label>
              <select
                value={optimizationTarget}
                onChange={(e) => setOptimizationTarget(e.target.value)}
                style={inputStyle}
              >
                <option value="sharpeRatio">Sharpe Ratio</option>
                <option value="totalReturn">Total Return</option>
                <option value="profitFactor">Profit Factor</option>
                <option value="winRate">Win Rate</option>
                <option value="composite">Composite Score</option>
              </select>
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
                Optimization Method
              </label>
              <select
                value={optimizationMethod}
                onChange={(e) => setOptimizationMethod(e.target.value)}
                style={inputStyle}
              >
                <option value="grid">Grid Search</option>
                <option value="genetic">Genetic Algorithm</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ margin: '0 0 8px 0', color: '#aaa', fontSize: '12px' }}>Parameter Ranges</h4>
            <div style={{ 
              padding: '8px', 
              background: 'rgba(255,255,255,0.05)', 
              borderRadius: '4px',
              fontSize: '11px'
            }}>
              {Object.entries(optimizationParams[selectedStrategy]).map(([param, range]) => (
                <div key={param} style={{ marginBottom: '4px' }}>
                  <strong>{param}:</strong> {
                    range.type === 'range' 
                      ? `${range.min} to ${range.max} (step: ${range.step})`
                      : `[${range.values.join(', ')}]`
                  }
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={runOptimization}
            disabled={isLoading || !historicalDataLoaded}
            style={{
              ...buttonStyle,
              width: '100%',
              opacity: (isLoading || !historicalDataLoaded) ? 0.5 : 1
            }}
          >
            {isLoading ? 'Optimizing...' : 'Run Optimization'}
          </button>

          {optimizer.getOptimizationProgress().isOptimizing && (
            <div style={{ marginTop: '8px' }}>
              <div style={{ fontSize: '11px', color: '#aaa', marginBottom: '4px' }}>
                Progress: {formatPercent(optimizer.getOptimizationProgress().progress, 1)}
              </div>
              <div style={{
                width: '100%',
                height: '4px',
                background: 'rgba(255,255,255,0.2)',
                borderRadius: '2px',
                overflow: 'hidden'
              }}>
                <div style={{
                  width: `${optimizer.getOptimizationProgress().progress}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #00ff00, #00cc00)',
                  transition: 'width 0.3s ease'
                }} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Results Tab */}
      {activeTab === 'results' && (
        <div>
          {backtestResults && (
            <div style={{ marginBottom: '16px' }}>
              <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Backtest Results</h4>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '12px' }}>
                <MetricCard
                  title="Total Return"
                  value={formatPercent(backtestResults.metrics.totalReturn)}
                  color={backtestResults.metrics.totalReturn > 0 ? '#00ff00' : '#ff0000'}
                />
                <MetricCard
                  title="Sharpe Ratio"
                  value={formatNumber(backtestResults.metrics.sharpeRatio)}
                  color={backtestResults.metrics.sharpeRatio > 1 ? '#00ff00' : '#ffa500'}
                />
                <MetricCard
                  title="Max Drawdown"
                  value={formatPercent(backtestResults.metrics.maxDrawdown)}
                  color={backtestResults.metrics.maxDrawdown < 20 ? '#00ff00' : '#ff0000'}
                />
                <MetricCard
                  title="Win Rate"
                  value={formatPercent(backtestResults.metrics.winRate)}
                  color={backtestResults.metrics.winRate > 50 ? '#00ff00' : '#ffa500'}
                />
                <MetricCard
                  title="Profit Factor"
                  value={formatNumber(backtestResults.metrics.profitFactor)}
                  color={backtestResults.metrics.profitFactor > 1.5 ? '#00ff00' : '#ffa500'}
                />
                <MetricCard
                  title="Total Trades"
                  value={backtestResults.metrics.totalTrades}
                  color="#888"
                />
              </div>

              <div style={{ 
                padding: '8px', 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '4px',
                fontSize: '11px'
              }}>
                <div><strong>Final Value:</strong> {formatCurrency(backtestResults.metrics.finalValue)}</div>
                <div><strong>Initial Capital:</strong> {formatCurrency(backtestResults.metrics.initialCapital)}</div>
                <div><strong>Period:</strong> {backtestResults.startDate.toLocaleDateString()} - {backtestResults.endDate.toLocaleDateString()}</div>
              </div>
            </div>
          )}

          {optimizationResults && (
            <div>
              <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Optimization Results</h4>
              
              <div style={{ marginBottom: '12px' }}>
                <div style={{ fontSize: '11px', color: '#aaa', marginBottom: '4px' }}>
                  Best Parameters Found:
                </div>
                <div style={{ 
                  padding: '8px', 
                  background: 'rgba(0,255,0,0.1)', 
                  borderRadius: '4px',
                  fontSize: '11px'
                }}>
                  {Object.entries(optimizationResults.bestParameters || {}).map(([param, value]) => (
                    <div key={param}>
                      <strong>{param}:</strong> {typeof value === 'number' ? formatNumber(value, 3) : value}
                    </div>
                  ))}
                </div>
              </div>

              {optimizationResults.bestMetrics && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <MetricCard
                    title="Optimized Return"
                    value={formatPercent(optimizationResults.bestMetrics.totalReturn)}
                    color={optimizationResults.bestMetrics.totalReturn > 0 ? '#00ff00' : '#ff0000'}
                  />
                  <MetricCard
                    title="Optimized Sharpe"
                    value={formatNumber(optimizationResults.bestMetrics.sharpeRatio)}
                    color={optimizationResults.bestMetrics.sharpeRatio > 1 ? '#00ff00' : '#ffa500'}
                  />
                </div>
              )}

              <div style={{ 
                marginTop: '8px',
                padding: '8px', 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '4px',
                fontSize: '11px'
              }}>
                <div><strong>Combinations Tested:</strong> {optimizationResults.totalCombinations || optimizationResults.generations}</div>
                <div><strong>Best Score:</strong> {formatNumber(optimizationResults.bestScore || optimizationResults.bestFitness)}</div>
                <div><strong>Target:</strong> {optimizationResults.optimizationTarget}</div>
              </div>
            </div>
          )}

          {!backtestResults && !optimizationResults && (
            <div style={{ 
              textAlign: 'center', 
              padding: '20px',
              color: '#888'
            }}>
              No results yet. Run a backtest or optimization to see results here.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------
   Metric Card Component
---------------------------------*/

function MetricCard({ title, value, color = '#fff' }) {
  return (
    <div style={{
      padding: '8px',
      background: 'rgba(255,255,255,0.05)',
      borderRadius: '6px',
      textAlign: 'center'
    }}>
      <div style={{ fontSize: '10px', color: '#aaa', marginBottom: '2px' }}>
        {title}
      </div>
      <div style={{ fontSize: '12px', fontWeight: 'bold', color }}>
        {value}
      </div>
    </div>
  );
}

export default BacktestingPanel;