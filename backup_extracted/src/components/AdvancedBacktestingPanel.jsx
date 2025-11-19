import React, { useState, useEffect } from 'react';
import { BacktestingEngine, SMAStrategy, RSIStrategy, MACDStrategy } from './BacktestingEngine';
import { StrategyOptimizer } from './StrategyOptimizer';
import {
  BollingerBandsStrategy,
  StochasticStrategy,
  WilliamsRStrategy,
  MomentumStrategy,
  MeanReversionStrategy,
  BreakoutStrategy
} from './CustomStrategies';

/* -------------------------------
   Advanced Backtesting Panel with Custom Strategies
---------------------------------*/

function AdvancedBacktestingPanel({ marketData, symbol = 'BTCUSDT' }) {
  const [backtestingEngine] = useState(() => {
    const engine = new BacktestingEngine();
    
    // Register all strategies
    engine.registerStrategy('SMA Crossover', new SMAStrategy());
    engine.registerStrategy('RSI Mean Reversion', new RSIStrategy());
    engine.registerStrategy('MACD Crossover', new MACDStrategy());
    engine.registerStrategy('Bollinger Bands', new BollingerBandsStrategy());
    engine.registerStrategy('Stochastic Oscillator', new StochasticStrategy());
    engine.registerStrategy('Williams %R', new WilliamsRStrategy());
    engine.registerStrategy('Momentum', new MomentumStrategy());
    engine.registerStrategy('Mean Reversion', new MeanReversionStrategy());
    engine.registerStrategy('Breakout', new BreakoutStrategy());
    
    return engine;
  });

  const [optimizer] = useState(() => new StrategyOptimizer(backtestingEngine));
  
  const [activeTab, setActiveTab] = useState('strategies');
  const [selectedStrategies, setSelectedStrategies] = useState(['SMA Crossover', 'RSI Mean Reversion']);
  const [batchResults, setBatchResults] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);

  // All available strategies
  const availableStrategies = [
    'SMA Crossover',
    'RSI Mean Reversion', 
    'MACD Crossover',
    'Bollinger Bands',
    'Stochastic Oscillator',
    'Williams %R',
    'Momentum',
    'Mean Reversion',
    'Breakout'
  ];

  // Default parameters for each strategy
  const defaultParameters = {
    'SMA Crossover': { shortPeriod: 20, longPeriod: 50, positionSize: 1.0, initialCapital: 10000 },
    'RSI Mean Reversion': { period: 14, oversoldLevel: 30, overboughtLevel: 70, positionSize: 0.5, initialCapital: 10000 },
    'MACD Crossover': { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9, positionSize: 0.8, initialCapital: 10000 },
    'Bollinger Bands': { period: 20, stdDev: 2, positionSize: 0.5, initialCapital: 10000 },
    'Stochastic Oscillator': { kPeriod: 14, dPeriod: 3, oversoldLevel: 20, overboughtLevel: 80, positionSize: 0.6, initialCapital: 10000 },
    'Williams %R': { period: 14, oversoldLevel: -80, overboughtLevel: -20, positionSize: 0.4, initialCapital: 10000 },
    'Momentum': { lookbackPeriod: 10, momentumThreshold: 2, positionSize: 0.7, initialCapital: 10000 },
    'Mean Reversion': { period: 20, deviationThreshold: 2, positionSize: 0.5, initialCapital: 10000 },
    'Breakout': { period: 20, volumeMultiplier: 1.5, positionSize: 0.8, initialCapital: 10000 }
  };

  // Load historical data
  useEffect(() => {
    const loadData = async () => {
      try {
        await backtestingEngine.loadHistoricalData(symbol, '1h', 365);
      } catch (error) {
        console.error('Error loading historical data:', error);
      }
    };
    loadData();
  }, [symbol, backtestingEngine]);

  // Run batch backtesting
  const runBatchBacktest = async () => {
    setIsRunning(true);
    setProgress(0);
    const results = [];

    try {
      for (let i = 0; i < selectedStrategies.length; i++) {
        const strategyName = selectedStrategies[i];
        const params = defaultParameters[strategyName];
        
        const result = await backtestingEngine.runBacktest(strategyName, params);
        results.push({
          strategy: strategyName,
          ...result
        });
        
        setProgress(((i + 1) / selectedStrategies.length) * 100);
        
        // Allow UI to update
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      setBatchResults(results);
    } catch (error) {
      console.error('Batch backtest error:', error);
      alert('Error running batch backtest: ' + error.message);
    } finally {
      setIsRunning(false);
      setProgress(0);
    }
  };

  // Run optimization tournament
  const runOptimizationTournament = async () => {
    setIsRunning(true);
    setProgress(0);
    const results = [];

    const optimizationRanges = {
      'SMA Crossover': {
        shortPeriod: { type: 'range', min: 10, max: 30, step: 5 },
        longPeriod: { type: 'range', min: 40, max: 80, step: 10 }
      },
      'RSI Mean Reversion': {
        period: { type: 'range', min: 10, max: 20, step: 2 },
        oversoldLevel: { type: 'range', min: 25, max: 35, step: 5 },
        overboughtLevel: { type: 'range', min: 65, max: 75, step: 5 }
      },
      'Bollinger Bands': {
        period: { type: 'range', min: 15, max: 25, step: 5 },
        stdDev: { type: 'list', values: [1.5, 2.0, 2.5] }
      }
    };

    try {
      for (let i = 0; i < selectedStrategies.length; i++) {
        const strategyName = selectedStrategies[i];
        
        if (optimizationRanges[strategyName]) {
          const optimizationResult = await optimizer.optimizeStrategy(
            strategyName,
            optimizationRanges[strategyName],
            'sharpeRatio'
          );
          
          results.push({
            strategy: strategyName,
            type: 'optimization',
            ...optimizationResult
          });
        } else {
          // Run regular backtest for strategies without optimization ranges
          const result = await backtestingEngine.runBacktest(
            strategyName, 
            defaultParameters[strategyName]
          );
          results.push({
            strategy: strategyName,
            type: 'backtest',
            ...result
          });
        }
        
        setProgress(((i + 1) / selectedStrategies.length) * 100);
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      setBatchResults(results);
    } catch (error) {
      console.error('Optimization tournament error:', error);
      alert('Error running optimization tournament: ' + error.message);
    } finally {
      setIsRunning(false);
      setProgress(0);
    }
  };

  // Toggle strategy selection
  const toggleStrategy = (strategy) => {
    setSelectedStrategies(prev => 
      prev.includes(strategy)
        ? prev.filter(s => s !== strategy)
        : [...prev, strategy]
    );
  };

  // Format functions
  const formatNumber = (num, decimals = 2) => {
    if (typeof num !== 'number' || isNaN(num)) return 'N/A';
    return num.toFixed(decimals);
  };

  const formatPercent = (num, decimals = 2) => {
    if (typeof num !== 'number' || isNaN(num)) return 'N/A';
    return `${num.toFixed(decimals)}%`;
  };

  const getMetricColor = (value, type) => {
    if (typeof value !== 'number' || isNaN(value)) return '#888';
    
    switch (type) {
      case 'return':
        return value > 0 ? '#00ff00' : '#ff0000';
      case 'sharpe':
        return value > 1 ? '#00ff00' : value > 0.5 ? '#ffa500' : '#ff0000';
      case 'drawdown':
        return value < 10 ? '#00ff00' : value < 20 ? '#ffa500' : '#ff0000';
      default:
        return '#fff';
    }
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

  const buttonStyle = {
    padding: '8px 16px',
    background: 'linear-gradient(135deg, #00ff00, #00cc00)',
    border: 'none',
    borderRadius: '6px',
    color: 'black',
    fontWeight: 'bold',
    cursor: 'pointer',
    fontSize: '12px',
    transition: 'all 0.3s ease',
    marginRight: '8px'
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
        minWidth: '500px',
        maxWidth: '800px',
        border: '1px solid rgba(255,255,255,0.15)',
        backdropFilter: 'blur(15px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
        <div style={{ fontSize: '20px' }}>🚀</div>
        <strong style={{ fontSize: '16px' }}>Advanced Strategy Testing</strong>
        {isRunning && (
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
          style={tabStyle(activeTab === 'strategies')}
          onClick={() => setActiveTab('strategies')}
        >
          📋 Strategies
        </div>
        <div
          style={tabStyle(activeTab === 'batch')}
          onClick={() => setActiveTab('batch')}
        >
          ⚡ Batch Test
        </div>
        <div
          style={tabStyle(activeTab === 'results')}
          onClick={() => setActiveTab('results')}
        >
          📊 Results
        </div>
      </div>

      {/* Strategy Selection Tab */}
      {activeTab === 'strategies' && (
        <div>
          <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Select Strategies to Test</h4>
          
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
            gap: '8px',
            marginBottom: '16px'
          }}>
            {availableStrategies.map(strategy => (
              <div
                key={strategy}
                onClick={() => toggleStrategy(strategy)}
                style={{
                  padding: '12px',
                  background: selectedStrategies.includes(strategy) 
                    ? 'rgba(0,255,0,0.2)' 
                    : 'rgba(255,255,255,0.05)',
                  border: `1px solid ${selectedStrategies.includes(strategy) ? '#00ff00' : 'rgba(255,255,255,0.2)'}`,
                  borderRadius: '6px',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  fontSize: '12px'
                }}
              >
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between',
                  marginBottom: '4px'
                }}>
                  <strong>{strategy}</strong>
                  <div style={{ 
                    width: '16px', 
                    height: '16px',
                    borderRadius: '50%',
                    background: selectedStrategies.includes(strategy) ? '#00ff00' : 'rgba(255,255,255,0.3)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '10px',
                    color: selectedStrategies.includes(strategy) ? 'black' : 'white'
                  }}>
                    {selectedStrategies.includes(strategy) ? '✓' : ''}
                  </div>
                </div>
                
                <div style={{ fontSize: '10px', color: '#aaa' }}>
                  {Object.entries(defaultParameters[strategy] || {})
                    .filter(([key]) => key !== 'initialCapital')
                    .map(([key, value]) => `${key}: ${value}`)
                    .join(', ')}
                </div>
              </div>
            ))}
          </div>

          <div style={{ 
            padding: '8px', 
            background: 'rgba(255,255,255,0.05)', 
            borderRadius: '4px',
            fontSize: '11px',
            color: '#aaa'
          }}>
            Selected: {selectedStrategies.length} strategies
          </div>
        </div>
      )}

      {/* Batch Testing Tab */}
      {activeTab === 'batch' && (
        <div>
          <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Batch Testing Options</h4>
          
          <div style={{ marginBottom: '16px' }}>
            <div style={{ marginBottom: '12px' }}>
              <strong>Selected Strategies ({selectedStrategies.length}):</strong>
              <div style={{ 
                marginTop: '4px', 
                fontSize: '11px', 
                color: '#aaa',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '4px'
              }}>
                {selectedStrategies.map(strategy => (
                  <span 
                    key={strategy}
                    style={{
                      padding: '2px 6px',
                      background: 'rgba(0,255,0,0.2)',
                      borderRadius: '3px',
                      fontSize: '10px'
                    }}
                  >
                    {strategy}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
            <button
              onClick={runBatchBacktest}
              disabled={isRunning || selectedStrategies.length === 0}
              style={{
                ...buttonStyle,
                opacity: (isRunning || selectedStrategies.length === 0) ? 0.5 : 1
              }}
            >
              {isRunning ? 'Running...' : 'Run Batch Backtest'}
            </button>
            
            <button
              onClick={runOptimizationTournament}
              disabled={isRunning || selectedStrategies.length === 0}
              style={{
                ...buttonStyle,
                background: 'linear-gradient(135deg, #ff6600, #ff4400)',
                opacity: (isRunning || selectedStrategies.length === 0) ? 0.5 : 1
              }}
            >
              {isRunning ? 'Optimizing...' : 'Optimization Tournament'}
            </button>
          </div>

          {isRunning && (
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '11px', color: '#aaa', marginBottom: '4px' }}>
                Progress: {formatPercent(progress, 1)}
              </div>
              <div style={{
                width: '100%',
                height: '6px',
                background: 'rgba(255,255,255,0.2)',
                borderRadius: '3px',
                overflow: 'hidden'
              }}>
                <div style={{
                  width: `${progress}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #00ff00, #00cc00)',
                  transition: 'width 0.3s ease'
                }} />
              </div>
            </div>
          )}

          <div style={{
            padding: '12px',
            background: 'rgba(255,255,255,0.05)',
            borderRadius: '6px',
            fontSize: '11px'
          }}>
            <h5 style={{ margin: '0 0 8px 0', color: '#aaa' }}>Testing Information</h5>
            <div><strong>Symbol:</strong> {symbol}</div>
            <div><strong>Data Period:</strong> 365 days (hourly)</div>
            <div><strong>Initial Capital:</strong> $10,000 per strategy</div>
            <div><strong>Commission:</strong> 0.1% per trade</div>
            <div><strong>Slippage:</strong> 0.05% per trade</div>
          </div>
        </div>
      )}

      {/* Results Tab */}
      {activeTab === 'results' && (
        <div>
          <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Batch Test Results</h4>
          
          {batchResults.length > 0 ? (
            <div>
              {/* Results Table */}
              <div style={{ 
                overflowX: 'auto',
                marginBottom: '16px',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '6px'
              }}>
                <table style={{ 
                  width: '100%', 
                  borderCollapse: 'collapse',
                  fontSize: '11px'
                }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.1)' }}>
                      <th style={{ padding: '8px', textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        Strategy
                      </th>
                      <th style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        Type
                      </th>
                      <th style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        Return
                      </th>
                      <th style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        Sharpe
                      </th>
                      <th style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        Drawdown
                      </th>
                      <th style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        Trades
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchResults
                      .sort((a, b) => (b.metrics?.totalReturn || 0) - (a.metrics?.totalReturn || 0))
                      .map((result, index) => (
                      <tr key={result.strategy} style={{ 
                        background: index % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent'
                      }}>
                        <td style={{ 
                          padding: '8px', 
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                          fontWeight: 'bold'
                        }}>
                          {result.strategy}
                        </td>
                        <td style={{ 
                          padding: '8px', 
                          textAlign: 'center',
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                          color: result.type === 'optimization' ? '#ffa500' : '#888'
                        }}>
                          {result.type === 'optimization' ? '🎯 OPT' : '📊 BT'}
                        </td>
                        <td style={{ 
                          padding: '8px', 
                          textAlign: 'center',
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                          color: getMetricColor(result.metrics?.totalReturn, 'return')
                        }}>
                          {formatPercent(result.metrics?.totalReturn)}
                        </td>
                        <td style={{ 
                          padding: '8px', 
                          textAlign: 'center',
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                          color: getMetricColor(result.metrics?.sharpeRatio, 'sharpe')
                        }}>
                          {formatNumber(result.metrics?.sharpeRatio)}
                        </td>
                        <td style={{ 
                          padding: '8px', 
                          textAlign: 'center',
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                          color: getMetricColor(result.metrics?.maxDrawdown, 'drawdown')
                        }}>
                          {formatPercent(result.metrics?.maxDrawdown)}
                        </td>
                        <td style={{ 
                          padding: '8px', 
                          textAlign: 'center',
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                          color: '#888'
                        }}>
                          {result.metrics?.totalTrades || 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Best Strategy Highlight */}
              {batchResults.length > 0 && (
                <div style={{
                  padding: '12px',
                  background: 'linear-gradient(135deg, rgba(0,255,0,0.1), rgba(0,200,0,0.1))',
                  border: '1px solid rgba(0,255,0,0.3)',
                  borderRadius: '6px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <div style={{ fontSize: '16px' }}>🏆</div>
                    <strong style={{ color: '#00ff00' }}>Best Performing Strategy</strong>
                  </div>
                  
                  {(() => {
                    const best = batchResults.reduce((best, current) => 
                      (current.metrics?.totalReturn || 0) > (best.metrics?.totalReturn || 0) ? current : best
                    );
                    
                    return (
                      <div style={{ fontSize: '12px' }}>
                        <div><strong>{best.strategy}</strong> ({best.type === 'optimization' ? 'Optimized' : 'Standard'})</div>
                        <div style={{ color: '#aaa', marginTop: '4px' }}>
                          Return: {formatPercent(best.metrics?.totalReturn)} | 
                          Sharpe: {formatNumber(best.metrics?.sharpeRatio)} | 
                          Drawdown: {formatPercent(best.metrics?.maxDrawdown)}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          ) : (
            <div style={{ 
              textAlign: 'center', 
              padding: '40px',
              color: '#888'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
              <div>No results yet. Run a batch test to see results here.</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AdvancedBacktestingPanel;