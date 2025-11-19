import React, { useState, useEffect } from 'react';
import { strategyOptimizer } from '../services/StrategyOptimizer';
import MultiTimeframeStrategy from '../strategies/MultiTimeframeStrategy';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

const StrategyOptimizerPanel = ({ marketData }) => {
  const [optimizationStatus, setOptimizationStatus] = useState(null);
  const [optimizationResults, setOptimizationResults] = useState(null);
  const [selectedMetric, setSelectedMetric] = useState('sharpeRatio');
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizationSettings, setOptimizationSettings] = useState({
    timeframes: ['1h', '4h', '1d'],
    secondaryTimeframes: ['15m', '30m'],
    adaptivePositionSizing: true,
    maxIterations: 100,
    metric: 'sharpeRatio',
    period: {
      start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
      end: new Date()
    }
  });
  const [parametersToOptimize, setParametersToOptimize] = useState({
    rsiPeriod: [9, 14, 21],
    macdFastPeriod: [8, 12, 16],
    macdSlowPeriod: [21, 26, 34],
    shortMAPeriod: [5, 10, 20],
    longMAPeriod: [50, 100, 200]
  });
  
  // Update status
  useEffect(() => {
    if (isOptimizing) {
      const interval = setInterval(() => {
        const status = strategyOptimizer.getStatus();
        setOptimizationStatus(status);
        
        if (!status.isOptimizing) {
          setIsOptimizing(false);
          clearInterval(interval);
          
          // Get results
          const results = strategyOptimizer.getResults();
          setOptimizationResults(results);
        }
      }, 500);
      
      return () => clearInterval(interval);
    }
  }, [isOptimizing]);
  
  // Start optimization
  const startOptimization = async () => {
    if (!marketData) {
      alert('Market data is required for optimization');
      return;
    }
    
    setIsOptimizing(true);
    setOptimizationStatus(null);
    setOptimizationResults(null);
    
    try {
      await strategyOptimizer.startOptimization(
        MultiTimeframeStrategy,
        parametersToOptimize,
        marketData,
        optimizationSettings
      );
    } catch (error) {
      console.error('Optimization error:', error);
      setIsOptimizing(false);
    }
  };
  
  // Handle settings change
  const handleSettingChange = (key, value) => {
    setOptimizationSettings({
      ...optimizationSettings,
      [key]: value
    });
  };
  
  // Handle parameter change
  const handleParameterChange = (param, index, value) => {
    const newParams = { ...parametersToOptimize };
    newParams[param][index] = parseInt(value);
    setParametersToOptimize(newParams);
  };
  
  // Add parameter value
  const addParameterValue = (param) => {
    const newParams = { ...parametersToOptimize };
    const lastValue = newParams[param][newParams[param].length - 1];
    newParams[param].push(lastValue + 1);
    setParametersToOptimize(newParams);
  };
  
  // Remove parameter value
  const removeParameterValue = (param, index) => {
    const newParams = { ...parametersToOptimize };
    newParams[param].splice(index, 1);
    setParametersToOptimize(newParams);
  };
  
  // Prepare chart data for equity curve
  const prepareEquityCurveData = () => {
    if (!optimizationResults || !optimizationResults.bestParameters) {
      return null;
    }
    
    const bestResult = optimizationResults.allResults.find(r => 
      JSON.stringify(r.parameters) === JSON.stringify(optimizationResults.bestParameters.parameters) &&
      JSON.stringify(r.timeframes) === JSON.stringify(optimizationResults.bestParameters.timeframes)
    );
    
    if (!bestResult || !bestResult.equity) {
      return null;
    }
    
    const labels = bestResult.equity.map(e => new Date(e.timestamp).toLocaleDateString());
    const data = bestResult.equity.map(e => e.value);
    
    return {
      labels,
      datasets: [
        {
          label: 'Equity Curve',
          data,
          borderColor: 'rgb(75, 192, 192)',
          backgroundColor: 'rgba(75, 192, 192, 0.5)',
          tension: 0.1
        }
      ]
    };
  };
  
  // Prepare chart data for timeframe comparison
  const prepareTimeframeComparisonData = () => {
    if (!optimizationResults || !optimizationResults.timeframeAnalysis) {
      return null;
    }
    
    const timeframeKeys = Object.keys(optimizationResults.timeframeAnalysis);
    const labels = timeframeKeys.map(key => key);
    const data = timeframeKeys.map(key => 
      optimizationResults.timeframeAnalysis[key].averageMetrics[selectedMetric]
    );
    
    return {
      labels,
      datasets: [
        {
          label: `Average ${selectedMetric}`,
          data,
          borderColor: 'rgb(153, 102, 255)',
          backgroundColor: 'rgba(153, 102, 255, 0.5)',
          barPercentage: 0.5,
          categoryPercentage: 0.5
        }
      ]
    };
  };
  
  // Prepare chart data for position sizing comparison
  const preparePositionSizingData = () => {
    if (!optimizationResults || !optimizationResults.positionSizingAnalysis) {
      return null;
    }
    
    const keys = Object.keys(optimizationResults.positionSizingAnalysis);
    const labels = keys.map(key => `${(parseFloat(key) * 100).toFixed(1)}%`);
    const data = keys.map(key => 
      optimizationResults.positionSizingAnalysis[key].averageMetrics[selectedMetric]
    );
    
    return {
      labels,
      datasets: [
        {
          label: `Average ${selectedMetric}`,
          data,
          borderColor: 'rgb(255, 99, 132)',
          backgroundColor: 'rgba(255, 99, 132, 0.5)',
          barPercentage: 0.5,
          categoryPercentage: 0.5
        }
      ]
    };
  };
  
  const equityCurveData = prepareEquityCurveData();
  const timeframeComparisonData = prepareTimeframeComparisonData();
  const positionSizingData = preparePositionSizingData();
  
  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6">
      <h2 className="text-xl font-semibold mb-4">Strategy Optimizer</h2>
      
      {/* Optimization Settings */}
      <div className="mb-6">
        <h3 className="text-md font-medium mb-3">Optimization Settings</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Primary Timeframes
            </label>
            <select
              multiple
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              value={optimizationSettings.timeframes}
              onChange={(e) => handleSettingChange('timeframes', Array.from(e.target.selectedOptions, option => option.value))}
            >
              <option value="1m">1 Minute</option>
              <option value="5m">5 Minutes</option>
              <option value="15m">15 Minutes</option>
              <option value="30m">30 Minutes</option>
              <option value="1h">1 Hour</option>
              <option value="4h">4 Hours</option>
              <option value="12h">12 Hours</option>
              <option value="1d">1 Day</option>
              <option value="3d">3 Days</option>
              <option value="1w">1 Week</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">Hold Ctrl/Cmd to select multiple</p>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Secondary Timeframes
            </label>
            <select
              multiple
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              value={optimizationSettings.secondaryTimeframes}
              onChange={(e) => handleSettingChange('secondaryTimeframes', Array.from(e.target.selectedOptions, option => option.value))}
            >
              <option value="1m">1 Minute</option>
              <option value="5m">5 Minutes</option>
              <option value="15m">15 Minutes</option>
              <option value="30m">30 Minutes</option>
              <option value="1h">1 Hour</option>
              <option value="4h">4 Hours</option>
              <option value="12h">12 Hours</option>
              <option value="1d">1 Day</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">Hold Ctrl/Cmd to select multiple</p>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Optimization Metric
            </label>
            <select
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              value={optimizationSettings.metric}
              onChange={(e) => handleSettingChange('metric', e.target.value)}
            >
              <option value="sharpeRatio">Sharpe Ratio</option>
              <option value="sortino">Sortino Ratio</option>
              <option value="totalReturn">Total Return</option>
              <option value="maxDrawdown">Max Drawdown</option>
              <option value="winRate">Win Rate</option>
              <option value="profitFactor">Profit Factor</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Adaptive Position Sizing
            </label>
            <div className="mt-2">
              <label className="inline-flex items-center">
                <input
                  type="checkbox"
                  className="rounded border-gray-300 text-indigo-600 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
                  checked={optimizationSettings.adaptivePositionSizing}
                  onChange={(e) => handleSettingChange('adaptivePositionSizing', e.target.checked)}
                />
                <span className="ml-2">Enable adaptive position sizing</span>
              </label>
            </div>
          </div>
        </div>
      </div>
      
      {/* Parameters to Optimize */}
      <div className="mb-6">
        <h3 className="text-md font-medium mb-3">Parameters to Optimize</h3>
        
        {Object.keys(parametersToOptimize).map(param => (
          <div key={param} className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {param}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {parametersToOptimize[param].map((value, index) => (
                <div key={index} className="flex items-center">
                  <input
                    type="number"
                    className="w-16 px-2 py-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                    value={value}
                    onChange={(e) => handleParameterChange(param, index, e.target.value)}
                  />
                  <button
                    type="button"
                    className="ml-1 text-red-500 hover:text-red-700"
                    onClick={() => removeParameterValue(param, index)}
                    disabled={parametersToOptimize[param].length <= 1}
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="px-2 py-1 text-sm bg-indigo-100 text-indigo-700 rounded-md hover:bg-indigo-200"
                onClick={() => addParameterValue(param)}
              >
                + Add
              </button>
            </div>
          </div>
        ))}
      </div>
      
      {/* Start Optimization Button */}
      <div className="mb-6">
        <button
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
          onClick={startOptimization}
          disabled={isOptimizing}
        >
          {isOptimizing ? 'Optimizing...' : 'Start Optimization'}
        </button>
      </div>
      
      {/* Optimization Progress */}
      {optimizationStatus && (
        <div className="mb-6">
          <h3 className="text-md font-medium mb-3">Optimization Progress</h3>
          <div className="w-full bg-gray-200 rounded-full h-2.5">
            <div 
              className="bg-indigo-600 h-2.5 rounded-full"
              style={{ width: `${optimizationStatus.progress}%` }}
            ></div>
          </div>
          <div className="mt-2 text-sm text-gray-600">
            {optimizationStatus.isOptimizing ? (
              <div>
                <p>Progress: {optimizationStatus.progress.toFixed(1)}%</p>
                {optimizationStatus.currentTest && (
                  <p>Testing: {optimizationStatus.currentTest.testNumber} of {optimizationStatus.currentTest.totalTests}</p>
                )}
              </div>
            ) : (
              <p>Optimization complete</p>
            )}
          </div>
        </div>
      )}
      
      {/* Optimization Results */}
      {optimizationResults && optimizationResults.bestParameters && (
        <div className="mb-6">
          <h3 className="text-md font-medium mb-3">Optimization Results</h3>
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Metric to Display
            </label>
            <select
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              value={selectedMetric}
              onChange={(e) => setSelectedMetric(e.target.value)}
            >
              <option value="sharpeRatio">Sharpe Ratio</option>
              <option value="sortino">Sortino Ratio</option>
              <option value="totalReturn">Total Return</option>
              <option value="maxDrawdown">Max Drawdown</option>
              <option value="winRate">Win Rate</option>
              <option value="profitFactor">Profit Factor</option>
              <option value="averageTrade">Average Trade</option>
              <option value="tradeCount">Trade Count</option>
            </select>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className="p-4 bg-gray-50 rounded-md">
              <h4 className="text-sm font-medium mb-2">Best Parameters</h4>
              <div className="space-y-1">
                {Object.entries(optimizationResults.bestParameters.parameters).map(([key, value]) => (
                  <div key={key} className="flex justify-between">
                    <span className="text-sm text-gray-600">{key}:</span>
                    <span className="text-sm font-medium">{value}</span>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="p-4 bg-gray-50 rounded-md">
              <h4 className="text-sm font-medium mb-2">Best Timeframes</h4>
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Primary:</span>
                  <span className="text-sm font-medium">
                    {optimizationResults.bestParameters.timeframes.primary.join(', ')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Secondary:</span>
                  <span className="text-sm font-medium">
                    {optimizationResults.bestParameters.timeframes.secondary?.join(', ') || 'None'}
                  </span>
                </div>
              </div>
              
              <h4 className="text-sm font-medium mt-4 mb-2">Best Position Sizing</h4>
              {optimizationResults.bestParameters.positionSizing ? (
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Base Risk:</span>
                    <span className="text-sm font-medium">
                      {(optimizationResults.bestParameters.positionSizing.baseRiskPerTrade * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Volatility Multiplier:</span>
                    <span className="text-sm font-medium">
                      {optimizationResults.bestParameters.positionSizing.volatilityMultiplier.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Trend Strength Multiplier:</span>
                    <span className="text-sm font-medium">
                      {optimizationResults.bestParameters.positionSizing.trendStrengthMultiplier.toFixed(1)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-gray-600">Standard position sizing</div>
              )}
            </div>
          </div>
          
          <div className="p-4 bg-gray-50 rounded-md mb-4">
            <h4 className="text-sm font-medium mb-2">Performance Metrics</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(optimizationResults.bestParameters.metrics).map(([key, value]) => (
                <div key={key} className="text-center">
                  <div className="text-xs text-gray-500">{key}</div>
                  <div className="text-lg font-medium">
                    {typeof value === 'number' ? 
                      (key.includes('Rate') || key.includes('Return') || key.includes('Drawdown') ? 
                        (value * 100).toFixed(2) + '%' : 
                        value.toFixed(2)
                      ) : 
                      value
                    }
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          {/* Equity Curve Chart */}
          {equityCurveData && (
            <div className="mb-6">
              <h4 className="text-sm font-medium mb-2">Equity Curve</h4>
              <div className="h-64">
                <Line 
                  data={equityCurveData} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        position: 'top',
                      },
                      title: {
                        display: true,
                        text: 'Equity Curve for Best Parameters'
                      }
                    }
                  }}
                />
              </div>
            </div>
          )}
          
          {/* Timeframe Comparison Chart */}
          {timeframeComparisonData && (
            <div className="mb-6">
              <h4 className="text-sm font-medium mb-2">Timeframe Comparison</h4>
              <div className="h-64">
                <Line 
                  data={timeframeComparisonData} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        position: 'top',
                      },
                      title: {
                        display: true,
                        text: `Timeframe Comparison by ${selectedMetric}`
                      }
                    }
                  }}
                />
              </div>
            </div>
          )}
          
          {/* Position Sizing Comparison Chart */}
          {positionSizingData && (
            <div className="mb-6">
              <h4 className="text-sm font-medium mb-2">Position Sizing Comparison</h4>
              <div className="h-64">
                <Line 
                  data={positionSizingData} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        position: 'top',
                      },
                      title: {
                        display: true,
                        text: `Position Sizing Comparison by ${selectedMetric}`
                      }
                    }
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default StrategyOptimizerPanel;