import React, { useState, useEffect } from 'react';

/* -------------------------------
   Strategy Comparison Component
---------------------------------*/

function StrategyComparison({ backtestingEngine, strategies = [] }) {
  const [comparisonResults, setComparisonResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedMetric, setSelectedMetric] = useState('totalReturn');
  const [sortOrder, setSortOrder] = useState('desc');

  // Default strategies to compare
  const defaultStrategies = [
    {
      name: 'SMA Crossover',
      params: { shortPeriod: 20, longPeriod: 50, positionSize: 1.0, initialCapital: 10000 }
    },
    {
      name: 'RSI Mean Reversion',
      params: { period: 14, oversoldLevel: 30, overboughtLevel: 70, positionSize: 0.5, initialCapital: 10000 }
    },
    {
      name: 'MACD Crossover',
      params: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9, positionSize: 0.8, initialCapital: 10000 }
    }
  ];

  const strategiesToCompare = strategies.length > 0 ? strategies : defaultStrategies;

  // Run comparison
  const runComparison = async () => {
    setIsLoading(true);
    const results = [];

    try {
      for (const strategy of strategiesToCompare) {
        const result = await backtestingEngine.runBacktest(strategy.name, strategy.params);
        results.push({
          ...strategy,
          metrics: result.metrics,
          portfolio: result.portfolio,
          trades: result.portfolio.trades.length
        });
      }

      setComparisonResults(results);
    } catch (error) {
      console.error('Error running strategy comparison:', error);
      alert('Error running comparison: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Sort results
  const sortedResults = [...comparisonResults].sort((a, b) => {
    const aValue = a.metrics[selectedMetric] || 0;
    const bValue = b.metrics[selectedMetric] || 0;
    return sortOrder === 'desc' ? bValue - aValue : aValue - bValue;
  });

  // Calculate rankings
  const calculateRankings = () => {
    const metrics = ['totalReturn', 'sharpeRatio', 'profitFactor', 'winRate', 'maxDrawdown'];
    const rankings = {};

    metrics.forEach(metric => {
      const sorted = [...comparisonResults].sort((a, b) => {
        const aValue = a.metrics[metric] || 0;
        const bValue = b.metrics[metric] || 0;
        // For maxDrawdown, lower is better
        return metric === 'maxDrawdown' ? aValue - bValue : bValue - aValue;
      });

      sorted.forEach((strategy, index) => {
        if (!rankings[strategy.name]) rankings[strategy.name] = {};
        rankings[strategy.name][metric] = index + 1;
      });
    });

    // Calculate average ranking
    Object.keys(rankings).forEach(strategyName => {
      const ranks = Object.values(rankings[strategyName]);
      rankings[strategyName].average = ranks.reduce((sum, rank) => sum + rank, 0) / ranks.length;
    });

    return rankings;
  };

  const rankings = comparisonResults.length > 0 ? calculateRankings() : {};

  // Format functions
  const formatNumber = (num, decimals = 2) => {
    if (typeof num !== 'number' || isNaN(num)) return 'N/A';
    return num.toFixed(decimals);
  };

  const formatPercent = (num, decimals = 2) => {
    if (typeof num !== 'number' || isNaN(num)) return 'N/A';
    return `${num.toFixed(decimals)}%`;
  };

  const formatCurrency = (num, decimals = 0) => {
    if (typeof num !== 'number' || isNaN(num)) return 'N/A';
    return `$${num.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
  };

  // Get color for metric value
  const getMetricColor = (metric, value) => {
    if (typeof value !== 'number' || isNaN(value)) return '#888';
    
    switch (metric) {
      case 'totalReturn':
        return value > 0 ? '#00ff00' : '#ff0000';
      case 'sharpeRatio':
        return value > 1 ? '#00ff00' : value > 0.5 ? '#ffa500' : '#ff0000';
      case 'profitFactor':
        return value > 1.5 ? '#00ff00' : value > 1 ? '#ffa500' : '#ff0000';
      case 'winRate':
        return value > 60 ? '#00ff00' : value > 50 ? '#ffa500' : '#ff0000';
      case 'maxDrawdown':
        return value < 10 ? '#00ff00' : value < 20 ? '#ffa500' : '#ff0000';
      default:
        return '#fff';
    }
  };

  // Get ranking color
  const getRankingColor = (rank) => {
    if (rank === 1) return '#ffd700'; // Gold
    if (rank === 2) return '#c0c0c0'; // Silver
    if (rank === 3) return '#cd7f32'; // Bronze
    return '#888';
  };

  const inputStyle = {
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
        minWidth: '600px',
        border: '1px solid rgba(255,255,255,0.15)',
        backdropFilter: 'blur(15px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ fontSize: '20px' }}>🏆</div>
          <strong style={{ fontSize: '16px' }}>Strategy Comparison</strong>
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
        
        <button
          onClick={runComparison}
          disabled={isLoading}
          style={{
            ...buttonStyle,
            opacity: isLoading ? 0.5 : 1
          }}
        >
          {isLoading ? 'Comparing...' : 'Run Comparison'}
        </button>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', alignItems: 'center' }}>
        <div>
          <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
            Sort by Metric
          </label>
          <select
            value={selectedMetric}
            onChange={(e) => setSelectedMetric(e.target.value)}
            style={inputStyle}
          >
            <option value="totalReturn">Total Return</option>
            <option value="sharpeRatio">Sharpe Ratio</option>
            <option value="profitFactor">Profit Factor</option>
            <option value="winRate">Win Rate</option>
            <option value="maxDrawdown">Max Drawdown</option>
          </select>
        </div>
        
        <div>
          <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
            Order
          </label>
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            style={inputStyle}
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </div>

      {/* Strategies List */}
      <div style={{ marginBottom: '16px' }}>
        <h4 style={{ margin: '0 0 8px 0', color: '#00ff00', fontSize: '14px' }}>Strategies to Compare</h4>
        <div style={{ 
          padding: '8px', 
          background: 'rgba(255,255,255,0.05)', 
          borderRadius: '4px',
          fontSize: '11px'
        }}>
          {strategiesToCompare.map((strategy, index) => (
            <div key={index} style={{ marginBottom: '4px' }}>
              <strong>{strategy.name}</strong>
              <div style={{ color: '#aaa', marginLeft: '8px' }}>
                {Object.entries(strategy.params).map(([key, value]) => (
                  <span key={key} style={{ marginRight: '8px' }}>
                    {key}: {value}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Results */}
      {comparisonResults.length > 0 && (
        <div>
          <h4 style={{ margin: '0 0 12px 0', color: '#00ff00', fontSize: '14px' }}>Comparison Results</h4>
          
          {/* Summary Table */}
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
                    Total Return
                  </th>
                  <th style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    Sharpe Ratio
                  </th>
                  <th style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    Max Drawdown
                  </th>
                  <th style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    Win Rate
                  </th>
                  <th style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    Profit Factor
                  </th>
                  <th style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    Trades
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedResults.map((strategy, index) => (
                  <tr key={strategy.name} style={{ 
                    background: index % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent'
                  }}>
                    <td style={{ 
                      padding: '8px', 
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      fontWeight: 'bold'
                    }}>
                      {strategy.name}
                      {rankings[strategy.name] && (
                        <div style={{ 
                          fontSize: '10px', 
                          color: getRankingColor(Math.round(rankings[strategy.name].average)),
                          marginTop: '2px'
                        }}>
                          Avg Rank: #{Math.round(rankings[strategy.name].average)}
                        </div>
                      )}
                    </td>
                    <td style={{ 
                      padding: '8px', 
                      textAlign: 'center',
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      color: getMetricColor('totalReturn', strategy.metrics.totalReturn)
                    }}>
                      {formatPercent(strategy.metrics.totalReturn)}
                      {rankings[strategy.name] && (
                        <div style={{ 
                          fontSize: '9px', 
                          color: getRankingColor(rankings[strategy.name].totalReturn)
                        }}>
                          #{rankings[strategy.name].totalReturn}
                        </div>
                      )}
                    </td>
                    <td style={{ 
                      padding: '8px', 
                      textAlign: 'center',
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      color: getMetricColor('sharpeRatio', strategy.metrics.sharpeRatio)
                    }}>
                      {formatNumber(strategy.metrics.sharpeRatio)}
                      {rankings[strategy.name] && (
                        <div style={{ 
                          fontSize: '9px', 
                          color: getRankingColor(rankings[strategy.name].sharpeRatio)
                        }}>
                          #{rankings[strategy.name].sharpeRatio}
                        </div>
                      )}
                    </td>
                    <td style={{ 
                      padding: '8px', 
                      textAlign: 'center',
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      color: getMetricColor('maxDrawdown', strategy.metrics.maxDrawdown)
                    }}>
                      {formatPercent(strategy.metrics.maxDrawdown)}
                      {rankings[strategy.name] && (
                        <div style={{ 
                          fontSize: '9px', 
                          color: getRankingColor(rankings[strategy.name].maxDrawdown)
                        }}>
                          #{rankings[strategy.name].maxDrawdown}
                        </div>
                      )}
                    </td>
                    <td style={{ 
                      padding: '8px', 
                      textAlign: 'center',
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      color: getMetricColor('winRate', strategy.metrics.winRate)
                    }}>
                      {formatPercent(strategy.metrics.winRate)}
                      {rankings[strategy.name] && (
                        <div style={{ 
                          fontSize: '9px', 
                          color: getRankingColor(rankings[strategy.name].winRate)
                        }}>
                          #{rankings[strategy.name].winRate}
                        </div>
                      )}
                    </td>
                    <td style={{ 
                      padding: '8px', 
                      textAlign: 'center',
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      color: getMetricColor('profitFactor', strategy.metrics.profitFactor)
                    }}>
                      {formatNumber(strategy.metrics.profitFactor)}
                      {rankings[strategy.name] && (
                        <div style={{ 
                          fontSize: '9px', 
                          color: getRankingColor(rankings[strategy.name].profitFactor)
                        }}>
                          #{rankings[strategy.name].profitFactor}
                        </div>
                      )}
                    </td>
                    <td style={{ 
                      padding: '8px', 
                      textAlign: 'center',
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      color: '#888'
                    }}>
                      {strategy.trades}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Best Strategy Highlight */}
          {sortedResults.length > 0 && (
            <div style={{
              padding: '12px',
              background: 'linear-gradient(135deg, rgba(0,255,0,0.1), rgba(0,200,0,0.1))',
              border: '1px solid rgba(0,255,0,0.3)',
              borderRadius: '6px',
              marginBottom: '16px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <div style={{ fontSize: '16px' }}>🏆</div>
                <strong style={{ color: '#00ff00' }}>Best Strategy by {selectedMetric.replace(/([A-Z])/g, ' $1')}</strong>
              </div>
              
              <div style={{ fontSize: '12px' }}>
                <div><strong>{sortedResults[0].name}</strong></div>
                <div style={{ color: '#aaa', marginTop: '4px' }}>
                  {selectedMetric === 'totalReturn' && `Return: ${formatPercent(sortedResults[0].metrics.totalReturn)}`}
                  {selectedMetric === 'sharpeRatio' && `Sharpe: ${formatNumber(sortedResults[0].metrics.sharpeRatio)}`}
                  {selectedMetric === 'profitFactor' && `Profit Factor: ${formatNumber(sortedResults[0].metrics.profitFactor)}`}
                  {selectedMetric === 'winRate' && `Win Rate: ${formatPercent(sortedResults[0].metrics.winRate)}`}
                  {selectedMetric === 'maxDrawdown' && `Max Drawdown: ${formatPercent(sortedResults[0].metrics.maxDrawdown)}`}
                </div>
              </div>
            </div>
          )}

          {/* Performance Summary */}
          <div style={{
            padding: '12px',
            background: 'rgba(255,255,255,0.05)',
            borderRadius: '6px',
            fontSize: '11px'
          }}>
            <h5 style={{ margin: '0 0 8px 0', color: '#aaa' }}>Performance Summary</h5>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
              <div>
                <strong>Best Return:</strong> {formatPercent(Math.max(...comparisonResults.map(s => s.metrics.totalReturn)))}
              </div>
              <div>
                <strong>Best Sharpe:</strong> {formatNumber(Math.max(...comparisonResults.map(s => s.metrics.sharpeRatio)))}
              </div>
              <div>
                <strong>Lowest Drawdown:</strong> {formatPercent(Math.min(...comparisonResults.map(s => s.metrics.maxDrawdown)))}
              </div>
              <div>
                <strong>Highest Win Rate:</strong> {formatPercent(Math.max(...comparisonResults.map(s => s.metrics.winRate)))}
              </div>
            </div>
          </div>
        </div>
      )}

      {comparisonResults.length === 0 && !isLoading && (
        <div style={{ 
          textAlign: 'center', 
          padding: '40px',
          color: '#888'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
          <div>Click "Run Comparison" to compare strategy performance</div>
        </div>
      )}
    </div>
  );
}

export default StrategyComparison;