import React, { useState, useEffect, useRef } from 'react';
import { botConfigurationManager } from '../services/BotConfigurationManager';
import { strategyEngine } from '../services/StrategyEngine';

/**
 * Bot Configuration Panel Component
 * Real-time configuration management UI for trading bot
 */
function BotConfigurationPanel({ flexibilityManager, autoTradingBot }) {
  const [activeTab, setActiveTab] = useState('presets');
  const [configurations, setConfigurations] = useState([]);
  const [activeConfig, setActiveConfig] = useState(null);
  const [selectedPreset, setSelectedPreset] = useState('moderate');
  const [editingConfig, setEditingConfig] = useState(null);
  const [strategies, setStrategies] = useState([]);
  const [performanceMetrics, setPerformanceMetrics] = useState(null);
  const [showExport, setShowExport] = useState(false);
  const [exportData, setExportData] = useState('');

  useEffect(() => {
    updateConfigurations();
    updateStrategies();
    updateMetrics();
    const interval = setInterval(updateMetrics, 15000);
    return () => clearInterval(interval);
  }, []);

  const updateConfigurations = () => {
    const configs = botConfigurationManager.listConfigurations();
    setConfigurations(configs);
    const active = botConfigurationManager.getActive();
    setActiveConfig(active);
  };

  const updateStrategies = () => {
    const strats = strategyEngine.getAvailableStrategies();
    setStrategies(strats);
  };

  const updateMetrics = () => {
    if (flexibilityManager) {
      const metrics = flexibilityManager.getPerformanceMetrics();
      setPerformanceMetrics(metrics);
    }
  };

  const loadPreset = (presetName) => {
    try {
      flexibilityManager.loadPreset(presetName);
      setSelectedPreset(presetName);
      updateConfigurations();
      showNotification(`✅ Loaded ${presetName} preset`);
    } catch (error) {
      showNotification(`❌ Error: ${error.message}`, 'error');
    }
  };

  const switchConfiguration = (configName) => {
    try {
      flexibilityManager.switchConfiguration(configName);
      updateConfigurations();
      showNotification(`🔄 Switched to: ${configName}`);
    } catch (error) {
      showNotification(`❌ Error: ${error.message}`, 'error');
    }
  };

  const updateParameter = (path, value) => {
    if (!activeConfig) return;
    try {
      flexibilityManager.updateConfigurationParameter(activeConfig.name, path, value);
      updateConfigurations();
      showNotification(`📝 Updated: ${path}`);
    } catch (error) {
      showNotification(`❌ Error: ${error.message}`, 'error');
    }
  };

  const toggleStrategy = (strategyName) => {
    try {
      const strategy = strategyEngine.strategies.get(strategyName);
      flexibilityManager.toggleStrategy(strategyName, !strategy.enabled);
      updateStrategies();
      showNotification(`${strategy.enabled ? '❌' : '✅'} ${strategyName}`);
    } catch (error) {
      showNotification(`❌ Error: ${error.message}`, 'error');
    }
  };

  const updateStrategyWeight = (strategyName, weight) => {
    try {
      flexibilityManager.updateStrategyWeight(strategyName, Math.min(1, Math.max(0, weight)));
      updateStrategies();
    } catch (error) {
      showNotification(`❌ Error: ${error.message}`, 'error');
    }
  };

  const exportConfiguration = () => {
    if (!activeConfig) return;
    const json = botConfigurationManager.exportConfiguration(activeConfig.name);
    setExportData(json);
    setShowExport(true);
  };

  const copyExport = () => {
    navigator.clipboard.writeText(exportData);
    showNotification('📋 Copied to clipboard');
  };

  const showNotification = (message, type = 'info') => {
    console.log(`[BotConfigPanel] ${message}`);
    // You can integrate this with your existing notification system
  };

  if (!flexibilityManager) {
    return <div className="p-4 bg-red-900 text-white rounded">Flexibility Manager not initialized</div>;
  }

  return (
    <div className="bg-gray-900 text-white rounded-lg p-4 space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center border-b border-cyan-500 pb-3">
        <h2 className="text-2xl font-bold text-cyan-400">🎯 Bot Flexibility Manager</h2>
        <div className="text-xs text-gray-400">
          {activeConfig && `Active: ${activeConfig.name}`}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-gray-700">
        <button
          onClick={() => setActiveTab('presets')}
          className={`px-4 py-2 ${activeTab === 'presets' ? 'border-b-2 border-cyan-400' : ''}`}
        >
          📦 Presets
        </button>
        <button
          onClick={() => setActiveTab('strategies')}
          className={`px-4 py-2 ${activeTab === 'strategies' ? 'border-b-2 border-cyan-400' : ''}`}
        >
          🎯 Strategies
        </button>
        <button
          onClick={() => setActiveTab('risk')}
          className={`px-4 py-2 ${activeTab === 'risk' ? 'border-b-2 border-cyan-400' : ''}`}
        >
          ⚠️ Risk Management
        </button>
        <button
          onClick={() => setActiveTab('trading')}
          className={`px-4 py-2 ${activeTab === 'trading' ? 'border-b-2 border-cyan-400' : ''}`}
        >
          💹 Trading Params
        </button>
        <button
          onClick={() => setActiveTab('metrics')}
          className={`px-4 py-2 ${activeTab === 'metrics' ? 'border-b-2 border-cyan-400' : ''}`}
        >
          📊 Performance
        </button>
      </div>

      {/* Content Sections */}
      <div className="space-y-4">
        {/* PRESETS TAB */}
        {activeTab === 'presets' && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-cyan-300">📦 Bot Presets</h3>
            <p className="text-sm text-gray-400">Quick load pre-configured trading profiles</p>

            <div className="grid grid-cols-3 gap-3">
              <div
                onClick={() => loadPreset('conservative')}
                className={`p-3 rounded border-2 cursor-pointer transition ${
                  selectedPreset === 'conservative' ? 'border-cyan-400 bg-cyan-900' : 'border-gray-600 hover:border-cyan-400'
                }`}
              >
                <div className="font-semibold">🛡️ Conservative</div>
                <div className="text-xs text-gray-400">Low risk, steady profit</div>
                <div className="text-xs mt-1">Risk: 1% | Max DD: 8%</div>
              </div>

              <div
                onClick={() => loadPreset('moderate')}
                className={`p-3 rounded border-2 cursor-pointer transition ${
                  selectedPreset === 'moderate' ? 'border-cyan-400 bg-cyan-900' : 'border-gray-600 hover:border-cyan-400'
                }`}
              >
                <div className="font-semibold">⚖️ Moderate</div>
                <div className="text-xs text-gray-400">Balanced risk/reward</div>
                <div className="text-xs mt-1">Risk: 2% | Max DD: 12%</div>
              </div>

              <div
                onClick={() => loadPreset('aggressive')}
                className={`p-3 rounded border-2 cursor-pointer transition ${
                  selectedPreset === 'aggressive' ? 'border-cyan-400 bg-cyan-900' : 'border-gray-600 hover:border-cyan-400'
                }`}
              >
                <div className="font-semibold">🚀 Aggressive</div>
                <div className="text-xs text-gray-400">High risk/high reward</div>
                <div className="text-xs mt-1">Risk: 3% | Max DD: 20%</div>
              </div>
            </div>

            {/* Saved Configurations */}
            <div className="mt-4">
              <h4 className="font-semibold text-sm mb-2">Saved Configurations</h4>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {configurations.map((config) => (
                  <div
                    key={config.name}
                    onClick={() => switchConfiguration(config.name)}
                    className={`p-2 rounded border cursor-pointer text-sm ${
                      activeConfig?.name === config.name
                        ? 'border-cyan-400 bg-cyan-900'
                        : 'border-gray-600 hover:border-gray-400'
                    }`}
                  >
                    <div className="font-semibold">{config.name}</div>
                    <div className="text-xs text-gray-400">
                      Risk: {(config.riskManagement.riskPerTrade * 100).toFixed(1)}% | 
                      Strategies: {config.trading.tradingStrategies.length}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STRATEGIES TAB */}
        {activeTab === 'strategies' && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-cyan-300">🎯 Trading Strategies</h3>
            <p className="text-sm text-gray-400">Enable/disable strategies and adjust weights</p>

            <div className="space-y-2">
              {strategies.map((strategy) => (
                <div key={strategy.id} className="bg-gray-800 p-3 rounded border border-gray-700">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <div className="font-semibold">{strategy.name}</div>
                      <div className="text-xs text-gray-400">{strategy.description}</div>
                    </div>
                    <button
                      onClick={() => toggleStrategy(strategy.id)}
                      className={`px-2 py-1 rounded text-xs font-semibold ${
                        strategy.enabled
                          ? 'bg-green-600 hover:bg-green-700'
                          : 'bg-gray-600 hover:bg-gray-700'
                      }`}
                    >
                      {strategy.enabled ? '✅ Active' : '❌ Inactive'}
                    </button>
                  </div>

                  {strategy.enabled && (
                    <div className="flex items-center gap-2 text-sm">
                      <label className="w-20">Weight:</label>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={strategyEngine.getStrategyWeight(strategy.id)}
                        onChange={(e) => updateStrategyWeight(strategy.id, parseFloat(e.target.value))}
                        className="flex-1"
                      />
                      <span className="w-12 text-right">
                        {(strategyEngine.getStrategyWeight(strategy.id) * 100).toFixed(0)}%
                      </span>
                    </div>
                  )}

                  {strategy.lastSignal && (
                    <div className="text-xs text-gray-400 mt-1">
                      Last Signal: {strategy.lastSignal.direction} ({(strategy.lastSignal.strength * 100).toFixed(0)}%)
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* RISK MANAGEMENT TAB */}
        {activeTab === 'risk' && activeConfig && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-cyan-300">⚠️ Risk Management</h3>

            <div className="grid grid-cols-2 gap-3">
              <ConfigParameter
                label="Risk Per Trade"
                value={(activeConfig.riskManagement.riskPerTrade * 100).toFixed(2)}
                unit="%"
                min="0.5"
                max="5"
                step="0.1"
                onChange={(val) =>
                  updateParameter('riskManagement.riskPerTrade', parseFloat(val) / 100)
                }
              />

              <ConfigParameter
                label="Max Position Size"
                value={(activeConfig.riskManagement.maxPositionSize * 100).toFixed(1)}
                unit="%"
                min="5"
                max="50"
                step="5"
                onChange={(val) =>
                  updateParameter('riskManagement.maxPositionSize', parseFloat(val) / 100)
                }
              />

              <ConfigParameter
                label="Max Account Drawdown"
                value={(activeConfig.riskManagement.maxAccountDrawdown * 100).toFixed(1)}
                unit="%"
                min="5"
                max="30"
                step="1"
                onChange={(val) =>
                  updateParameter('riskManagement.maxAccountDrawdown', parseFloat(val) / 100)
                }
              />

              <ConfigParameter
                label="Stop Loss"
                value={(activeConfig.riskManagement.stopLossPercent * 100).toFixed(1)}
                unit="%"
                min="1"
                max="15"
                step="0.5"
                onChange={(val) =>
                  updateParameter('riskManagement.stopLossPercent', parseFloat(val) / 100)
                }
              />

              <ConfigParameter
                label="Take Profit"
                value={(activeConfig.riskManagement.takeProfitPercent * 100).toFixed(1)}
                unit="%"
                min="2"
                max="30"
                step="1"
                onChange={(val) =>
                  updateParameter('riskManagement.takeProfitPercent', parseFloat(val) / 100)
                }
              />

              <ConfigParameter
                label="Max Daily Loss"
                value={(activeConfig.riskManagement.maxDailyLosses * 100).toFixed(1)}
                unit="%"
                min="2"
                max="20"
                step="1"
                onChange={(val) =>
                  updateParameter('riskManagement.maxDailyLosses', parseFloat(val) / 100)
                }
              />
            </div>
          </div>
        )}

        {/* TRADING PARAMS TAB */}
        {activeTab === 'trading' && activeConfig && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-cyan-300">💹 Trading Parameters</h3>

            <div className="grid grid-cols-2 gap-3">
              <ConfigParameter
                label="Confidence Threshold"
                value={(activeConfig.trading.confidenceThreshold * 100).toFixed(0)}
                unit="%"
                min="50"
                max="95"
                step="5"
                onChange={(val) =>
                  updateParameter('trading.confidenceThreshold', parseFloat(val) / 100)
                }
              />

              <ConfigParameter
                label="Max Concurrent Trades"
                value={activeConfig.trading.maxConcurrentTrades}
                unit=""
                min="1"
                max="10"
                step="1"
                onChange={(val) =>
                  updateParameter('trading.maxConcurrentTrades', parseInt(val))
                }
              />

              <div>
                <label className="block text-sm font-semibold mb-1">Execution Mode</label>
                <select
                  value={activeConfig.execution.executionMode || 'automatic'}
                  onChange={(e) =>
                    updateParameter('execution.executionMode', e.target.value)
                  }
                  className="w-full bg-gray-700 border border-gray-600 rounded px-2 py-1 text-sm"
                >
                  <option value="manual">Manual</option>
                  <option value="selective">Selective (High Confidence)</option>
                  <option value="automatic">Automatic</option>
                  <option value="aggressive">Aggressive</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">Learning Adaptation</label>
                <select
                  value={(activeConfig.learning?.adaptationSpeed || 0.5).toFixed(1)}
                  onChange={(e) =>
                    updateParameter('learning.adaptationSpeed', parseFloat(e.target.value))
                  }
                  className="w-full bg-gray-700 border border-gray-600 rounded px-2 py-1 text-sm"
                >
                  <option value="0.1">Very Slow</option>
                  <option value="0.3">Slow</option>
                  <option value="0.5">Moderate</option>
                  <option value="0.7">Fast</option>
                  <option value="0.9">Very Fast</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* PERFORMANCE TAB */}
        {activeTab === 'metrics' && performanceMetrics && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-cyan-300">📊 Performance Metrics</h3>

            <div className="grid grid-cols-2 gap-3">
              <MetricBox label="Total Trades" value={performanceMetrics.totalTrades} />
              <MetricBox
                label="Win Rate"
                value={`${(performanceMetrics.winRate * 100).toFixed(1)}%`}
                color={performanceMetrics.winRate > 0.55 ? 'text-green-400' : 'text-red-400'}
              />
              <MetricBox label="Wins" value={performanceMetrics.wins} color="text-green-400" />
              <MetricBox label="Losses" value={performanceMetrics.losses} color="text-red-400" />
              <MetricBox
                label="Total Profit"
                value={performanceMetrics.totalProfit.toFixed(2)}
                color={performanceMetrics.totalProfit > 0 ? 'text-green-400' : 'text-red-400'}
              />
              <MetricBox
                label="Daily Profit"
                value={performanceMetrics.dailyProfit.toFixed(2)}
                color={performanceMetrics.dailyProfit > 0 ? 'text-green-400' : 'text-red-400'}
              />
            </div>

            {/* Strategy Performance */}
            {Object.keys(performanceMetrics.strategies || {}).length > 0 && (
              <div className="mt-4">
                <h4 className="font-semibold text-sm mb-2">Strategy Breakdown</h4>
                <div className="space-y-1 text-sm">
                  {Object.entries(performanceMetrics.strategies).map(([strategyId, stats]) => (
                    <div key={strategyId} className="flex justify-between text-gray-300">
                      <span>{strategyId}</span>
                      <span>
                        {stats.trades} trades | {(stats.winRate * 100).toFixed(1)}% WR | 
                        {stats.totalProfit > 0 ? '+' : ''}{stats.totalProfit.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={exportConfiguration}
              className="mt-4 w-full bg-cyan-600 hover:bg-cyan-700 px-3 py-2 rounded font-semibold text-sm"
            >
              📥 Export Configuration
            </button>

            {showExport && (
              <div className="mt-3 p-3 bg-gray-800 rounded border border-gray-700">
                <textarea
                  value={exportData}
                  readOnly
                  className="w-full h-24 bg-gray-900 text-xs p-2 rounded border border-gray-600 font-mono mb-2"
                />
                <button
                  onClick={copyExport}
                  className="w-full bg-green-600 hover:bg-green-700 px-2 py-1 rounded text-sm font-semibold"
                >
                  📋 Copy to Clipboard
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Configuration Parameter Component
 */
function ConfigParameter({ label, value, unit, min, max, step, onChange }) {
  return (
    <div>
      <label className="block text-sm font-semibold mb-1">{label}</label>
      <div className="flex gap-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1"
        />
        <span className="w-16 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-right">
          {value}{unit}
        </span>
      </div>
    </div>
  );
}

/**
 * Metric Box Component
 */
function MetricBox({ label, value, color = 'text-cyan-400' }) {
  return (
    <div className="bg-gray-800 p-3 rounded border border-gray-700">
      <div className="text-xs text-gray-400">{label}</div>
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

export default BotConfigurationPanel;