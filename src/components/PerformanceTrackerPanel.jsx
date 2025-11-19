import React, { useState, useEffect } from 'react';
import { performanceTracker } from '../services/PerformanceTracker';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ArcElement,
} from 'chart.js';
import { Line, Bar, Pie } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ArcElement
);

const PerformanceTrackerPanel = () => {
  const [metrics, setMetrics] = useState(null);
  const [equityCurve, setEquityCurve] = useState([]);
  const [drawdownCurve, setDrawdownCurve] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState('all');
  const [selectedView, setSelectedView] = useState('overview');
  const [selectedMetric, setSelectedMetric] = useState('netProfit');
  const [suggestions, setSuggestions] = useState([]);
  const [learningData, setLearningData] = useState(null);
  
  // Load data on component mount
  useEffect(() => {
    loadData();
  }, []);
  
  // Load data
  const loadData = () => {
    // Get performance metrics
    const performanceMetrics = performanceTracker.getPerformanceMetrics();
    setMetrics(performanceMetrics);
    
    // Get equity curve
    const equity = performanceTracker.getEquityCurve('daily');
    setEquityCurve(equity);
    
    // Get drawdown curve
    const drawdown = performanceTracker.getDrawdownCurve('daily');
    setDrawdownCurve(drawdown);
    
    // Get improvement suggestions
    const improvementSuggestions = performanceTracker.getImprovementSuggestions({ implemented: false });
    setSuggestions(improvementSuggestions);
    
    // Get learning data
    const learning = performanceTracker.getLearningData();
    setLearningData(learning);
  };
  
  // Handle period change
  const handlePeriodChange = (period) => {
    setSelectedPeriod(period);
    
    // TODO: Filter data by period
  };
  
  // Handle view change
  const handleViewChange = (view) => {
    setSelectedView(view);
  };
  
  // Handle metric change
  const handleMetricChange = (metric) => {
    setSelectedMetric(metric);
  };
  
  // Implement suggestion
  const implementSuggestion = (suggestionId) => {
    performanceTracker.implementSuggestion(suggestionId);
    
    // Reload suggestions
    const improvementSuggestions = performanceTracker.getImprovementSuggestions({ implemented: false });
    setSuggestions(improvementSuggestions);
  };
  
  // Format metric value for display
  const formatMetricValue = (metric, value) => {
    if (value === undefined || value === null) return 'N/A';
    
    if (metric === 'winRate' || metric === 'maxDrawdown') {
      return `${(value * 100).toFixed(2)}%`;
    } else if (metric === 'profitFactor' || metric === 'sharpeRatio' || metric === 'sortinoRatio' || metric === 'calmarRatio' || metric === 'riskRewardRatio') {
      return value.toFixed(2);
    } else if (metric === 'netProfit' || metric === 'totalProfit' || metric === 'totalLoss' || metric === 'averageProfit' || metric === 'averageLoss' || metric === 'largestProfit' || metric === 'largestLoss' || metric === 'expectancy') {
      return `$${value.toFixed(2)}`;
    } else if (metric === 'averageHoldingTime') {
      const hours = Math.floor(value / (1000 * 60 * 60));
      const minutes = Math.floor((value % (1000 * 60 * 60)) / (1000 * 60));
      return `${hours}h ${minutes}m`;
    } else {
      return value.toString();
    }
  };
  
  // Prepare equity curve chart data
  const prepareEquityCurveData = () => {
    if (!equityCurve || equityCurve.length === 0) {
      return null;
    }
    
    const labels = equityCurve.map(point => new Date(point.date).toLocaleDateString());
    const data = equityCurve.map(point => point.equity);
    
    return {
      labels,
      datasets: [
        {
          label: 'Equity Curve',
          data,
          borderColor: 'rgb(75, 192, 192)',
          backgroundColor: 'rgba(75, 192, 192, 0.5)',
          tension: 0.1,
          fill: true
        }
      ]
    };
  };
  
  // Prepare drawdown chart data
  const prepareDrawdownData = () => {
    if (!drawdownCurve || drawdownCurve.length === 0) {
      return null;
    }
    
    const labels = drawdownCurve.map(point => new Date(point.date).toLocaleDateString());
    const data = drawdownCurve.map(point => point.drawdown);
    
    return {
      labels,
      datasets: [
        {
          label: 'Drawdown (%)',
          data,
          borderColor: 'rgb(255, 99, 132)',
          backgroundColor: 'rgba(255, 99, 132, 0.5)',
          tension: 0.1,
          fill: true
        }
      ]
    };
  };
  
  // Prepare win/loss ratio chart data
  const prepareWinLossData = () => {
    if (!metrics || !metrics.overall) {
      return null;
    }
    
    const { winningTrades, losingTrades, breakEvenTrades } = metrics.overall;
    
    return {
      labels: ['Winning', 'Losing', 'Break Even'],
      datasets: [
        {
          data: [winningTrades, losingTrades, breakEvenTrades],
          backgroundColor: [
            'rgba(75, 192, 192, 0.6)',
            'rgba(255, 99, 132, 0.6)',
            'rgba(255, 206, 86, 0.6)'
          ],
          borderColor: [
            'rgba(75, 192, 192, 1)',
            'rgba(255, 99, 132, 1)',
            'rgba(255, 206, 86, 1)'
          ],
          borderWidth: 1
        }
      ]
    };
  };
  
  // Prepare strategy performance chart data
  const prepareStrategyPerformanceData = () => {
    if (!metrics || !metrics.byStrategy) {
      return null;
    }
    
    const strategies = Object.keys(metrics.byStrategy);
    const data = strategies.map(strategy => {
      const strategyData = metrics.byStrategy[strategy];
      return strategyData.metrics[selectedMetric] || 0;
    });
    
    return {
      labels: strategies,
      datasets: [
        {
          label: formatMetricName(selectedMetric),
          data,
          backgroundColor: 'rgba(75, 192, 192, 0.6)',
          borderColor: 'rgba(75, 192, 192, 1)',
          borderWidth: 1
        }
      ]
    };
  };
  
  // Prepare asset performance chart data
  const prepareAssetPerformanceData = () => {
    if (!metrics || !metrics.byAsset) {
      return null;
    }
    
    const assets = Object.keys(metrics.byAsset);
    const data = assets.map(asset => {
      const assetData = metrics.byAsset[asset];
      return assetData.metrics[selectedMetric] || 0;
    });
    
    return {
      labels: assets,
      datasets: [
        {
          label: formatMetricName(selectedMetric),
          data,
          backgroundColor: 'rgba(153, 102, 255, 0.6)',
          borderColor: 'rgba(153, 102, 255, 1)',
          borderWidth: 1
        }
      ]
    };
  };
  
  // Prepare market condition performance chart data
  const prepareMarketConditionData = () => {
    if (!learningData || !learningData.marketConditionPerformance) {
      return null;
    }
    
    const conditions = Object.keys(learningData.marketConditionPerformance);
    const winRates = conditions.map(condition => 
      learningData.marketConditionPerformance[condition].winRate * 100
    );
    const avgPnls = conditions.map(condition => 
      learningData.marketConditionPerformance[condition].averagePnl
    );
    
    return {
      labels: conditions,
      datasets: [
        {
          label: 'Win Rate (%)',
          data: winRates,
          backgroundColor: 'rgba(75, 192, 192, 0.6)',
          borderColor: 'rgba(75, 192, 192, 1)',
          borderWidth: 1,
          yAxisID: 'y'
        },
        {
          label: 'Average P&L',
          data: avgPnls,
          backgroundColor: 'rgba(153, 102, 255, 0.6)',
          borderColor: 'rgba(153, 102, 255, 1)',
          borderWidth: 1,
          yAxisID: 'y1'
        }
      ]
    };
  };
  
  // Prepare time of day performance chart data
  const prepareTimeOfDayData = () => {
    if (!learningData || !learningData.timeOfDayPerformance) {
      return null;
    }
    
    const hours = Object.keys(learningData.timeOfDayPerformance).sort((a, b) => parseInt(a) - parseInt(b));
    const winRates = hours.map(hour => 
      learningData.timeOfDayPerformance[hour].winRate * 100
    );
    const avgPnls = hours.map(hour => 
      learningData.timeOfDayPerformance[hour].averagePnl
    );
    
    // Format hour labels
    const labels = hours.map(hour => {
      const hourNum = parseInt(hour);
      return `${hourNum}:00`;
    });
    
    return {
      labels,
      datasets: [
        {
          label: 'Win Rate (%)',
          data: winRates,
          backgroundColor: 'rgba(75, 192, 192, 0.6)',
          borderColor: 'rgba(75, 192, 192, 1)',
          borderWidth: 1,
          yAxisID: 'y'
        },
        {
          label: 'Average P&L',
          data: avgPnls,
          backgroundColor: 'rgba(153, 102, 255, 0.6)',
          borderColor: 'rgba(153, 102, 255, 1)',
          borderWidth: 1,
          yAxisID: 'y1'
        }
      ]
    };
  };
  
  // Format metric name for display
  const formatMetricName = (metric) => {
    switch (metric) {
      case 'netProfit': return 'Net Profit';
      case 'winRate': return 'Win Rate';
      case 'profitFactor': return 'Profit Factor';
      case 'sharpeRatio': return 'Sharpe Ratio';
      case 'maxDrawdown': return 'Max Drawdown';
      case 'averageProfit': return 'Average Profit';
      case 'averageLoss': return 'Average Loss';
      case 'expectancy': return 'Expectancy';
      case 'totalTrades': return 'Total Trades';
      default: return metric;
    }
  };
  
  // If no metrics are loaded, show loading state
  if (!metrics) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex justify-center items-center h-64">
          <div className="text-gray-500">Loading performance data...</div>
        </div>
      </div>
    );
  }
  
  // Prepare chart data
  const equityCurveData = prepareEquityCurveData();
  const drawdownData = prepareDrawdownData();
  const winLossData = prepareWinLossData();
  const strategyPerformanceData = prepareStrategyPerformanceData();
  const assetPerformanceData = prepareAssetPerformanceData();
  const marketConditionData = prepareMarketConditionData();
  const timeOfDayData = prepareTimeOfDayData();
  
  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-xl font-semibold mb-4">Performance Tracker</h2>
      
      {/* View Selector */}
      <div className="mb-6">
        <div className="flex space-x-2 border-b border-gray-200">
          <button
            className={`px-4 py-2 ${selectedView === 'overview' ? 'border-b-2 border-indigo-500 text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
            onClick={() => handleViewChange('overview')}
          >
            Overview
          </button>
          <button
            className={`px-4 py-2 ${selectedView === 'equity' ? 'border-b-2 border-indigo-500 text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
            onClick={() => handleViewChange('equity')}
          >
            Equity & Drawdown
          </button>
          <button
            className={`px-4 py-2 ${selectedView === 'breakdown' ? 'border-b-2 border-indigo-500 text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
            onClick={() => handleViewChange('breakdown')}
          >
            Performance Breakdown
          </button>
          <button
            className={`px-4 py-2 ${selectedView === 'insights' ? 'border-b-2 border-indigo-500 text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
            onClick={() => handleViewChange('insights')}
          >
            Insights
          </button>
        </div>
      </div>
      
      {/* Overview View */}
      {selectedView === 'overview' && (
        <div>
          {/* Key Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-500">Net Profit</div>
              <div className="text-2xl font-semibold text-gray-800">
                {formatMetricValue('netProfit', metrics.overall.netProfit)}
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-500">Win Rate</div>
              <div className="text-2xl font-semibold text-gray-800">
                {formatMetricValue('winRate', metrics.overall.winRate)}
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-500">Profit Factor</div>
              <div className="text-2xl font-semibold text-gray-800">
                {formatMetricValue('profitFactor', metrics.overall.profitFactor)}
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-500">Max Drawdown</div>
              <div className="text-2xl font-semibold text-gray-800">
                {formatMetricValue('maxDrawdown', metrics.overall.maxDrawdown)}
              </div>
            </div>
          </div>
          
          {/* Charts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Equity Curve */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="text-md font-medium mb-2">Equity Curve</h3>
              <div className="h-64">
                {equityCurveData ? (
                  <Line 
                    data={equityCurveData} 
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: {
                          display: false
                        }
                      },
                      scales: {
                        x: {
                          ticks: {
                            maxTicksLimit: 8
                          }
                        }
                      }
                    }}
                  />
                ) : (
                  <div className="flex justify-center items-center h-full">
                    <div className="text-gray-500">No equity data available</div>
                  </div>
                )}
              </div>
            </div>
            
            {/* Win/Loss Ratio */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="text-md font-medium mb-2">Win/Loss Ratio</h3>
              <div className="h-64">
                {winLossData ? (
                  <Pie 
                    data={winLossData} 
                    options={{
                      responsive: true,
                      maintainAspectRatio: false
                    }}
                  />
                ) : (
                  <div className="flex justify-center items-center h-full">
                    <div className="text-gray-500">No trade data available</div>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Improvement Suggestions */}
          <div>
            <h3 className="text-md font-medium mb-2">Improvement Suggestions</h3>
            {suggestions.length > 0 ? (
              <div className="space-y-2">
                {suggestions.slice(0, 3).map(suggestion => (
                  <div key={suggestion.id} className="bg-white border border-gray-200 p-3 rounded-md">
                    <div className="flex justify-between">
                      <div className="font-medium text-gray-800">{suggestion.type}</div>
                      <div className="text-xs px-2 py-1 rounded-full bg-yellow-100 text-yellow-800">
                        {suggestion.priority}
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{suggestion.message}</p>
                    <button
                      className="mt-2 text-xs text-indigo-600 hover:text-indigo-800"
                      onClick={() => implementSuggestion(suggestion.id)}
                    >
                      Mark as implemented
                    </button>
                  </div>
                ))}
                {suggestions.length > 3 && (
                  <div className="text-center mt-2">
                    <button
                      className="text-sm text-indigo-600 hover:text-indigo-800"
                      onClick={() => handleViewChange('insights')}
                    >
                      View all {suggestions.length} suggestions
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-gray-500 text-sm">No improvement suggestions available</div>
            )}
          </div>
        </div>
      )}
      
      {/* Equity & Drawdown View */}
      {selectedView === 'equity' && (
        <div>
          {/* Period Selector */}
          <div className="mb-4">
            <div className="flex space-x-2">
              <button
                className={`px-3 py-1 text-sm rounded-md ${selectedPeriod === 'all' ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                onClick={() => handlePeriodChange('all')}
              >
                All Time
              </button>
              <button
                className={`px-3 py-1 text-sm rounded-md ${selectedPeriod === '3m' ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                onClick={() => handlePeriodChange('3m')}
              >
                3 Months
              </button>
              <button
                className={`px-3 py-1 text-sm rounded-md ${selectedPeriod === '1m' ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                onClick={() => handlePeriodChange('1m')}
              >
                1 Month
              </button>
              <button
                className={`px-3 py-1 text-sm rounded-md ${selectedPeriod === '1w' ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                onClick={() => handlePeriodChange('1w')}
              >
                1 Week
              </button>
            </div>
          </div>
          
          {/* Equity Curve */}
          <div className="mb-6">
            <h3 className="text-md font-medium mb-2">Equity Curve</h3>
            <div className="h-80 bg-gray-50 p-4 rounded-lg">
              {equityCurveData ? (
                <Line 
                  data={equityCurveData} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      tooltip: {
                        callbacks: {
                          label: function(context) {
                            return `Equity: $${context.parsed.y.toFixed(2)}`;
                          }
                        }
                      }
                    },
                    scales: {
                      x: {
                        ticks: {
                          maxTicksLimit: 10
                        }
                      },
                      y: {
                        ticks: {
                          callback: function(value) {
                            return '$' + value.toFixed(0);
                          }
                        }
                      }
                    }
                  }}
                />
              ) : (
                <div className="flex justify-center items-center h-full">
                  <div className="text-gray-500">No equity data available</div>
                </div>
              )}
            </div>
          </div>
          
          {/* Drawdown */}
          <div className="mb-6">
            <h3 className="text-md font-medium mb-2">Drawdown</h3>
            <div className="h-80 bg-gray-50 p-4 rounded-lg">
              {drawdownData ? (
                <Line 
                  data={drawdownData} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      tooltip: {
                        callbacks: {
                          label: function(context) {
                            return `Drawdown: ${context.parsed.y.toFixed(2)}%`;
                          }
                        }
                      }
                    },
                    scales: {
                      x: {
                        ticks: {
                          maxTicksLimit: 10
                        }
                      },
                      y: {
                        ticks: {
                          callback: function(value) {
                            return value.toFixed(1) + '%';
                          }
                        }
                      }
                    }
                  }}
                />
              ) : (
                <div className="flex justify-center items-center h-full">
                  <div className="text-gray-500">No drawdown data available</div>
                </div>
              )}
            </div>
          </div>
          
          {/* Key Metrics */}
          <div>
            <h3 className="text-md font-medium mb-2">Key Metrics</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="text-sm text-gray-500">Net Profit</div>
                <div className="text-xl font-semibold text-gray-800">
                  {formatMetricValue('netProfit', metrics.overall.netProfit)}
                </div>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="text-sm text-gray-500">Sharpe Ratio</div>
                <div className="text-xl font-semibold text-gray-800">
                  {formatMetricValue('sharpeRatio', metrics.overall.sharpeRatio)}
                </div>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="text-sm text-gray-500">Sortino Ratio</div>
                <div className="text-xl font-semibold text-gray-800">
                  {formatMetricValue('sortinoRatio', metrics.overall.sortinoRatio)}
                </div>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="text-sm text-gray-500">Calmar Ratio</div>
                <div className="text-xl font-semibold text-gray-800">
                  {formatMetricValue('calmarRatio', metrics.overall.calmarRatio)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Performance Breakdown View */}
      {selectedView === 'breakdown' && (
        <div>
          {/* Metric Selector */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Metric
            </label>
            <select
              className="block w-full md:w-64 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              value={selectedMetric}
              onChange={(e) => handleMetricChange(e.target.value)}
            >
              <option value="netProfit">Net Profit</option>
              <option value="winRate">Win Rate</option>
              <option value="profitFactor">Profit Factor</option>
              <option value="sharpeRatio">Sharpe Ratio</option>
              <option value="maxDrawdown">Max Drawdown</option>
              <option value="averageProfit">Average Profit</option>
              <option value="averageLoss">Average Loss</option>
              <option value="expectancy">Expectancy</option>
              <option value="totalTrades">Total Trades</option>
            </select>
          </div>
          
          {/* Strategy Performance */}
          <div className="mb-6">
            <h3 className="text-md font-medium mb-2">Strategy Performance</h3>
            <div className="h-80 bg-gray-50 p-4 rounded-lg">
              {strategyPerformanceData ? (
                <Bar 
                  data={strategyPerformanceData} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    indexAxis: 'y',
                    plugins: {
                      legend: {
                        display: false
                      }
                    },
                    scales: {
                      x: {
                        beginAtZero: selectedMetric !== 'maxDrawdown'
                      }
                    }
                  }}
                />
              ) : (
                <div className="flex justify-center items-center h-full">
                  <div className="text-gray-500">No strategy data available</div>
                </div>
              )}
            </div>
          </div>
          
          {/* Asset Performance */}
          <div>
            <h3 className="text-md font-medium mb-2">Asset Performance</h3>
            <div className="h-80 bg-gray-50 p-4 rounded-lg">
              {assetPerformanceData ? (
                <Bar 
                  data={assetPerformanceData} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    indexAxis: 'y',
                    plugins: {
                      legend: {
                        display: false
                      }
                    },
                    scales: {
                      x: {
                        beginAtZero: selectedMetric !== 'maxDrawdown'
                      }
                    }
                  }}
                />
              ) : (
                <div className="flex justify-center items-center h-full">
                  <div className="text-gray-500">No asset data available</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* Insights View */}
      {selectedView === 'insights' && (
        <div>
          {/* Market Condition Performance */}
          <div className="mb-6">
            <h3 className="text-md font-medium mb-2">Market Condition Performance</h3>
            <div className="h-80 bg-gray-50 p-4 rounded-lg">
              {marketConditionData ? (
                <Bar 
                  data={marketConditionData} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                      y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: {
                          display: true,
                          text: 'Win Rate (%)'
                        }
                      },
                      y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        grid: {
                          drawOnChartArea: false
                        },
                        title: {
                          display: true,
                          text: 'Average P&L'
                        }
                      }
                    }
                  }}
                />
              ) : (
                <div className="flex justify-center items-center h-full">
                  <div className="text-gray-500">No market condition data available</div>
                </div>
              )}
            </div>
          </div>
          
          {/* Time of Day Performance */}
          <div className="mb-6">
            <h3 className="text-md font-medium mb-2">Time of Day Performance</h3>
            <div className="h-80 bg-gray-50 p-4 rounded-lg">
              {timeOfDayData ? (
                <Bar 
                  data={timeOfDayData} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                      y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: {
                          display: true,
                          text: 'Win Rate (%)'
                        }
                      },
                      y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        grid: {
                          drawOnChartArea: false
                        },
                        title: {
                          display: true,
                          text: 'Average P&L'
                        }
                      }
                    }
                  }}
                />
              ) : (
                <div className="flex justify-center items-center h-full">
                  <div className="text-gray-500">No time of day data available</div>
                </div>
              )}
            </div>
          </div>
          
          {/* Improvement Suggestions */}
          <div>
            <h3 className="text-md font-medium mb-2">Improvement Suggestions</h3>
            {suggestions.length > 0 ? (
              <div className="space-y-2">
                {suggestions.map(suggestion => (
                  <div key={suggestion.id} className="bg-white border border-gray-200 p-3 rounded-md">
                    <div className="flex justify-between">
                      <div className="font-medium text-gray-800">{suggestion.type}</div>
                      <div className="text-xs px-2 py-1 rounded-full bg-yellow-100 text-yellow-800">
                        {suggestion.priority}
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{suggestion.message}</p>
                    <div className="flex justify-between items-center mt-2">
                      <div className="text-xs text-gray-500">
                        {new Date(suggestion.timestamp).toLocaleDateString()}
                      </div>
                      <button
                        className="text-xs text-indigo-600 hover:text-indigo-800"
                        onClick={() => implementSuggestion(suggestion.id)}
                      >
                        Mark as implemented
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-gray-500 text-sm">No improvement suggestions available</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PerformanceTrackerPanel;