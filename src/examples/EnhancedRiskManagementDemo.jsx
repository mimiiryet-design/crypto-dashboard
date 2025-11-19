import React, { useState, useEffect } from 'react';
import { enhancedRiskManagement } from '../services/EnhancedRiskManagement';
import { enhancedTradingBot } from '../ai/EnhancedTradingBot';

const EnhancedRiskManagementDemo = () => {
  const [accountBalance, setAccountBalance] = useState(10000);
  const [symbol, setSymbol] = useState('BTC/USDT');
  const [entryPrice, setEntryPrice] = useState(50000);
  const [stopLossPrice, setStopLossPrice] = useState(47500);
  const [riskPercent, setRiskPercent] = useState(2);
  const [positionSize, setPositionSize] = useState(null);
  const [riskStatus, setRiskStatus] = useState(null);
  const [drawdownSimulation, setDrawdownSimulation] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState(enhancedRiskManagement.settings);
  
  // Calculate position size
  const calculatePositionSize = () => {
    const result = enhancedRiskManagement.calculatePositionSize({
      symbol,
      entryPrice: parseFloat(entryPrice),
      stopLossPrice: parseFloat(stopLossPrice),
      accountBalance: parseFloat(accountBalance),
      riskPercent: parseFloat(riskPercent) / 100
    });
    
    setPositionSize(result);
  };
  
  // Simulate drawdown
  const simulateDrawdown = (drawdownPercent) => {
    // Update peak account value if needed
    enhancedRiskManagement.updatePeakAccountValue(accountBalance);
    
    // Calculate current value after drawdown
    const currentValue = accountBalance * (1 - drawdownPercent / 100);
    
    // Update portfolio with simulated drawdown
    enhancedRiskManagement.onPortfolioUpdate({
      totalValue: currentValue,
      positions: []
    });
    
    // Update risk status
    setRiskStatus(enhancedRiskManagement.getRiskStatus());
  };
  
  // Update settings
  const updateSettings = () => {
    enhancedRiskManagement.updateSettings(settings);
    setRiskStatus(enhancedRiskManagement.getRiskStatus());
  };
  
  // Handle settings change
  const handleSettingChange = (key, value) => {
    setSettings({
      ...settings,
      [key]: value
    });
  };
  
  // Initialize
  useEffect(() => {
    calculatePositionSize();
    setRiskStatus(enhancedRiskManagement.getRiskStatus());
  }, []);
  
  // Update when drawdown changes
  useEffect(() => {
    simulateDrawdown(drawdownSimulation);
  }, [drawdownSimulation]);
  
  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6">
      <h2 className="text-xl font-semibold mb-4">Enhanced Risk Management Demo</h2>
      
      {/* Account and Position Settings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <h3 className="text-md font-medium mb-3">Account Settings</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Account Balance (USD)
              </label>
              <input
                type="number"
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                value={accountBalance}
                onChange={(e) => setAccountBalance(e.target.value)}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Drawdown Simulation (%)
              </label>
              <input
                type="range"
                min="0"
                max="30"
                step="0.5"
                className="block w-full"
                value={drawdownSimulation}
                onChange={(e) => setDrawdownSimulation(parseFloat(e.target.value))}
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>0%</span>
                <span>10%</span>
                <span>20%</span>
                <span>30%</span>
              </div>
              <div className="text-center font-medium mt-1">
                {drawdownSimulation}%
              </div>
            </div>
          </div>
        </div>
        
        <div>
          <h3 className="text-md font-medium mb-3">Position Settings</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Trading Pair
              </label>
              <select
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
              >
                <option value="BTC/USDT">BTC/USDT</option>
                <option value="ETH/USDT">ETH/USDT</option>
                <option value="SOL/USDT">SOL/USDT</option>
                <option value="BNB/USDT">BNB/USDT</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Entry Price
              </label>
              <input
                type="number"
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Stop Loss Price
              </label>
              <input
                type="number"
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                value={stopLossPrice}
                onChange={(e) => setStopLossPrice(e.target.value)}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Risk Per Trade (%)
              </label>
              <input
                type="number"
                min="0.1"
                max="10"
                step="0.1"
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                value={riskPercent}
                onChange={(e) => setRiskPercent(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>
      
      {/* Calculate Button */}
      <div className="mb-6">
        <button
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          onClick={calculatePositionSize}
        >
          Calculate Position Size
        </button>
      </div>
      
      {/* Position Size Results */}
      {positionSize && (
        <div className="mb-6 p-4 bg-gray-50 rounded-md">
          <h3 className="text-md font-medium mb-3">Position Sizing Results</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="mb-2">
                <span className="text-gray-600">Position Size:</span>
                <span className="ml-2 font-medium">{positionSize.positionSize.toFixed(6)} {symbol.split('/')[0]}</span>
              </div>
              <div className="mb-2">
                <span className="text-gray-600">Position Value:</span>
                <span className="ml-2 font-medium">${positionSize.positionValue.toFixed(2)}</span>
              </div>
              <div className="mb-2">
                <span className="text-gray-600">Risk Amount:</span>
                <span className="ml-2 font-medium">${(accountBalance * (riskPercent / 100)).toFixed(2)}</span>
              </div>
            </div>
            <div>
              <div className="mb-2">
                <span className="text-gray-600">Stop Loss:</span>
                <span className="ml-2 font-medium">${positionSize.stopLossPrice.toFixed(2)}</span>
              </div>
              <div className="mb-2">
                <span className="text-gray-600">Stop Loss Distance:</span>
                <span className="ml-2 font-medium">{(positionSize.stopLossPercent * 100).toFixed(2)}%</span>
              </div>
              <div className="mb-2">
                <span className="text-gray-600">Max Position Size:</span>
                <span className="ml-2 font-medium">{positionSize.maxPositionSize.toFixed(6)} {symbol.split('/')[0]}</span>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Risk Status */}
      {riskStatus && (
        <div className="mb-6 p-4 bg-gray-50 rounded-md">
          <h3 className="text-md font-medium mb-3">Risk Management Status</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="mb-2">
                <span className="text-gray-600">Recovery Mode:</span>
                <span className={`ml-2 font-medium ${riskStatus.isRecoveryModeActive ? 'text-red-600' : 'text-green-600'}`}>
                  {riskStatus.isRecoveryModeActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="mb-2">
                <span className="text-gray-600">Current Drawdown:</span>
                <span className="ml-2 font-medium">
                  {(riskStatus.currentDrawdown * 100).toFixed(2)}%
                </span>
              </div>
              <div className="mb-2">
                <span className="text-gray-600">Risk Level:</span>
                <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${getRiskLevelColor(riskStatus.riskLevel)}`}>
                  {riskStatus.riskLevel}
                </span>
              </div>
            </div>
            <div>
              <div className="mb-2">
                <span className="text-gray-600">Max Account Drawdown:</span>
                <span className="ml-2 font-medium">
                  {(riskStatus.maxDrawdownSettings.maxAccountDrawdown * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mb-2">
                <span className="text-gray-600">Recovery Threshold:</span>
                <span className="ml-2 font-medium">
                  {(riskStatus.recoveryModeSettings.threshold * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mb-2">
                <span className="text-gray-600">Risk Reduction:</span>
                <span className="ml-2 font-medium">
                  {(riskStatus.recoveryModeSettings.riskReduction * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          </div>
          
          {/* Drawdown Visualization */}
          <div className="mt-4">
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div 
                className={`h-2.5 rounded-full ${getDrawdownColor(riskStatus.currentDrawdown)}`}
                style={{ width: `${Math.min(riskStatus.currentDrawdown * 100, 100)}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>0%</span>
              <span>{(riskStatus.recoveryModeSettings.threshold * 100).toFixed(0)}%</span>
              <span>{(riskStatus.maxDrawdownSettings.maxAccountDrawdown * 100).toFixed(0)}%</span>
              <span>30%</span>
            </div>
          </div>
        </div>
      )}
      
      {/* Settings Toggle */}
      <div className="mb-4">
        <button
          className="text-indigo-600 hover:text-indigo-800 text-sm font-medium focus:outline-none"
          onClick={() => setShowSettings(!showSettings)}
        >
          {showSettings ? 'Hide Risk Management Settings' : 'Show Risk Management Settings'}
        </button>
      </div>
      
      {/* Risk Management Settings */}
      {showSettings && (
        <div className="mb-6 p-4 border border-gray-200 rounded-md">
          <h3 className="text-md font-medium mb-3">Risk Management Settings</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h4 className="text-sm font-medium mb-2">Position Sizing</h4>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-700 mb-1">
                    Default Risk Per Trade (%)
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    max="10"
                    step="0.1"
                    className="block w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
                    value={settings.defaultRiskPerTrade * 100}
                    onChange={(e) => handleSettingChange('defaultRiskPerTrade', parseFloat(e.target.value) / 100)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-700 mb-1">
                    Max Risk Per Trade (%)
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    max="20"
                    step="0.1"
                    className="block w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
                    value={settings.maxRiskPerTrade * 100}
                    onChange={(e) => handleSettingChange('maxRiskPerTrade', parseFloat(e.target.value) / 100)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-700 mb-1">
                    Max Position Size (% of account)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    className="block w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
                    value={settings.maxPositionSize * 100}
                    onChange={(e) => handleSettingChange('maxPositionSize', parseFloat(e.target.value) / 100)}
                  />
                </div>
              </div>
            </div>
            
            <div>
              <h4 className="text-sm font-medium mb-2">Stop Loss Settings</h4>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-700 mb-1">
                    Base Stop Loss (%)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    max="20"
                    step="0.5"
                    className="block w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
                    value={settings.baseStopLossPercent * 100}
                    onChange={(e) => handleSettingChange('baseStopLossPercent', parseFloat(e.target.value) / 100)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-700 mb-1">
                    Min Stop Loss (%)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    max="10"
                    step="0.5"
                    className="block w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
                    value={settings.minStopLossPercent * 100}
                    onChange={(e) => handleSettingChange('minStopLossPercent', parseFloat(e.target.value) / 100)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-700 mb-1">
                    Max Stop Loss (%)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    step="1"
                    className="block w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
                    value={settings.maxStopLossPercent * 100}
                    onChange={(e) => handleSettingChange('maxStopLossPercent', parseFloat(e.target.value) / 100)}
                  />
                </div>
              </div>
            </div>
            
            <div>
              <h4 className="text-sm font-medium mb-2">Drawdown Protection</h4>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-700 mb-1">
                    Max Account Drawdown (%)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="50"
                    step="1"
                    className="block w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
                    value={settings.maxAccountDrawdown * 100}
                    onChange={(e) => handleSettingChange('maxAccountDrawdown', parseFloat(e.target.value) / 100)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-700 mb-1">
                    Recovery Mode Threshold (%)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="30"
                    step="1"
                    className="block w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
                    value={settings.recoveryModeThreshold * 100}
                    onChange={(e) => handleSettingChange('recoveryModeThreshold', parseFloat(e.target.value) / 100)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-700 mb-1">
                    Recovery Mode Risk Reduction (%)
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="90"
                    step="5"
                    className="block w-full px-2 py-1 text-sm border border-gray-300 rounded-md"
                    value={settings.recoveryModeRiskReduction * 100}
                    onChange={(e) => handleSettingChange('recoveryModeRiskReduction', parseFloat(e.target.value) / 100)}
                  />
                </div>
              </div>
            </div>
          </div>
          
          <div className="mt-4">
            <button
              className="bg-indigo-600 hover:bg-indigo-700 text-white py-1 px-3 text-sm rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              onClick={updateSettings}
            >
              Update Settings
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// Helper function to get risk level color
const getRiskLevelColor = (level) => {
  switch (level) {
    case 'Very Low': return 'bg-green-100 text-green-800';
    case 'Low': return 'bg-green-50 text-green-600';
    case 'Medium': return 'bg-yellow-100 text-yellow-800';
    case 'High': return 'bg-orange-100 text-orange-800';
    case 'Extreme': return 'bg-red-100 text-red-800';
    default: return 'bg-gray-100 text-gray-800';
  }
};

// Helper function to get drawdown color
const getDrawdownColor = (drawdown) => {
  if (drawdown < 0.05) return 'bg-green-500';
  if (drawdown < 0.10) return 'bg-yellow-500';
  if (drawdown < 0.15) return 'bg-orange-500';
  return 'bg-red-500';
};

export default EnhancedRiskManagementDemo;