/**
 * Bot Learning Dashboard
 * 
 * Displays the IQCent bot's learning progress, execution statistics,
 * and recommendations for improvement
 */

import React, { useState, useEffect } from 'react';
import { iqcentBotLearner } from '../services/IQCentBotLearner.js';

export function BotLearningDashboard() {
  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [history, setHistory] = useState([]);
  const [activeTab, setActiveTab] = useState('summary');
  const [refreshInterval, setRefreshInterval] = useState(null);

  useEffect(() => {
    updateData();
    
    // Auto-refresh every 5 seconds
    const interval = setInterval(updateData, 5000);
    setRefreshInterval(interval);
    
    return () => clearInterval(interval);
  }, []);

  const updateData = () => {
    setSummary(iqcentBotLearner.getSummary());
    setAnalytics(iqcentBotLearner.getAnalytics());
    setHistory(iqcentBotLearner.getExecutionHistory(10));
  };

  const handleExportData = () => {
    const data = iqcentBotLearner.exportLearningData();
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bot-learning-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleResetData = () => {
    if (window.confirm('Are you sure you want to reset all learning data? This cannot be undone.')) {
      iqcentBotLearner.resetLearningData();
      updateData();
    }
  };

  if (!summary) return <div className="p-4">Loading learning data...</div>;

  return (
    <div className="bg-gray-900 text-white p-6 rounded-lg">
      <h2 className="text-2xl font-bold mb-6">🤖 Bot Learning Dashboard</h2>
      
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <SummaryCard
          title="Total Executions"
          value={summary.totalExecutions}
          icon="📊"
        />
        <SummaryCard
          title="Success Rate"
          value={summary.successRate}
          icon="✅"
          color={getSuccessColor(parseFloat(summary.successRate))}
        />
        <SummaryCard
          title="Avg Execution"
          value={summary.averageExecutionTime}
          icon="⏱️"
        />
        <SummaryCard
          title="Top Pair"
          value={summary.topPerformingPair?.pair || 'N/A'}
          icon="🏆"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4 border-b border-gray-700">
        <TabButton
          active={activeTab === 'summary'}
          onClick={() => setActiveTab('summary')}
        >
          📈 Summary
        </TabButton>
        <TabButton
          active={activeTab === 'history'}
          onClick={() => setActiveTab('history')}
        >
          📋 History
        </TabButton>
        <TabButton
          active={activeTab === 'analytics'}
          onClick={() => setActiveTab('analytics')}
        >
          🔍 Analytics
        </TabButton>
      </div>

      {/* Tab Content */}
      <div className="mb-6">
        {activeTab === 'summary' && (
          <SummaryTab summary={summary} analytics={analytics} />
        )}
        {activeTab === 'history' && (
          <HistoryTab history={history} />
        )}
        {activeTab === 'analytics' && (
          <AnalyticsTab analytics={analytics} />
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2">
        <button
          onClick={updateData}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded transition"
        >
          🔄 Refresh
        </button>
        <button
          onClick={handleExportData}
          className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded transition"
        >
          📥 Export Data
        </button>
        <button
          onClick={handleResetData}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded transition"
        >
          🔄 Reset All
        </button>
      </div>
    </div>
  );
}

/**
 * Summary Card Component
 */
function SummaryCard({ title, value, icon, color = 'text-blue-400' }) {
  return (
    <div className="bg-gray-800 p-4 rounded border border-gray-700">
      <div className="text-2xl mb-2">{icon}</div>
      <div className="text-gray-400 text-sm">{title}</div>
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

/**
 * Tab Button Component
 */
function TabButton({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 border-b-2 transition ${
        active
          ? 'border-blue-500 text-blue-400'
          : 'border-transparent text-gray-400 hover:text-gray-200'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Summary Tab Content
 */
function SummaryTab({ summary, analytics }) {
  return (
    <div className="space-y-4">
      <div className="bg-gray-800 p-4 rounded">
        <h3 className="font-bold mb-3">📊 Key Metrics</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-400">Total Trades:</span>
            <span className="ml-2 font-bold">{analytics.overallMetrics.totalTrades}</span>
          </div>
          <div>
            <span className="text-gray-400">Successful:</span>
            <span className="ml-2 font-bold text-green-400">{analytics.overallMetrics.successfulTrades}</span>
          </div>
          <div>
            <span className="text-gray-400">Failed:</span>
            <span className="ml-2 font-bold text-red-400">{analytics.overallMetrics.failedTrades}</span>
          </div>
          <div>
            <span className="text-gray-400">Success Rate:</span>
            <span className="ml-2 font-bold">{analytics.overallMetrics.successRate}%</span>
          </div>
        </div>
      </div>

      {summary.commonFailures && summary.commonFailures.length > 0 && (
        <div className="bg-gray-800 p-4 rounded">
          <h3 className="font-bold mb-3 text-red-400">⚠️ Common Failures</h3>
          <div className="space-y-2">
            {summary.commonFailures.map((failure, idx) => (
              <div key={idx} className="flex justify-between text-sm">
                <span className="text-gray-400">{failure.reason}</span>
                <span className="font-bold">{failure.count}x</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {summary.topPerformingPair && (
        <div className="bg-gray-800 p-4 rounded">
          <h3 className="font-bold mb-3 text-green-400">🏆 Top Performing Pair</h3>
          <div className="space-y-2 text-sm">
            <div>
              <span className="text-gray-400">Pair:</span>
              <span className="ml-2 font-bold">{summary.topPerformingPair.pair}</span>
            </div>
            <div>
              <span className="text-gray-400">Success Rate:</span>
              <span className="ml-2 font-bold text-green-400">{summary.topPerformingPair.successRate}%</span>
            </div>
            <div>
              <span className="text-gray-400">Total Trades:</span>
              <span className="ml-2 font-bold">{summary.topPerformingPair.totalTrades}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * History Tab Content
 */
function HistoryTab({ history }) {
  return (
    <div className="bg-gray-800 p-4 rounded overflow-x-auto">
      <h3 className="font-bold mb-4">Recent Executions (Last 10)</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-700">
            <th className="text-left p-2">Time</th>
            <th className="text-left p-2">Symbol</th>
            <th className="text-left p-2">Direction</th>
            <th className="text-left p-2">Status</th>
            <th className="text-left p-2">Duration</th>
          </tr>
        </thead>
        <tbody>
          {history.map((exec, idx) => (
            <tr key={idx} className="border-b border-gray-700 hover:bg-gray-700">
              <td className="p-2 text-gray-400">
                {new Date(exec.timestamp).toLocaleTimeString()}
              </td>
              <td className="p-2">{exec.symbol}</td>
              <td className="p-2">
                <span className={exec.direction === 'buy' ? 'text-green-400' : 'text-red-400'}>
                  {exec.direction.toUpperCase()}
                </span>
              </td>
              <td className="p-2">
                <span className={exec.type === 'success' ? 'text-green-400' : 'text-red-400'}>
                  {exec.type === 'success' ? '✅ Success' : '❌ Failed'}
                </span>
              </td>
              <td className="p-2 text-gray-400">
                {exec.executionTime ? `${exec.executionTime}ms` : 'N/A'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Analytics Tab Content
 */
function AnalyticsTab({ analytics }) {
  return (
    <div className="space-y-4">
      {/* Symbol Stats */}
      <div className="bg-gray-800 p-4 rounded">
        <h3 className="font-bold mb-3">📈 Performance by Symbol</h3>
        <div className="space-y-2">
          {Object.entries(analytics.symbolStats).map(([symbol, stats]) => (
            <div key={symbol} className="flex justify-between items-center text-sm">
              <span>{symbol}</span>
              <div className="flex items-center gap-2">
                <div className="w-24 bg-gray-700 rounded h-2">
                  <div
                    className={`h-full rounded ${
                      parseFloat(stats.successRate) >= 80
                        ? 'bg-green-500'
                        : parseFloat(stats.successRate) >= 50
                        ? 'bg-yellow-500'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${stats.successRate}%` }}
                  />
                </div>
                <span className="font-bold min-w-12">{stats.successRate}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Symbol Mapping Effectiveness */}
      <div className="bg-gray-800 p-4 rounded">
        <h3 className="font-bold mb-3">🔄 Symbol Mapping Effectiveness</h3>
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {analytics.symbolMappingEffectiveness.map((mapping, idx) => (
            <div key={idx} className="text-sm p-2 bg-gray-700 rounded flex justify-between">
              <span>{mapping.pair}</span>
              <span className="font-bold">{mapping.successRate}% ({mapping.success}✓ {mapping.failed}✗)</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Get color based on success rate
 */
function getSuccessColor(rate) {
  if (rate >= 80) return 'text-green-400';
  if (rate >= 60) return 'text-yellow-400';
  if (rate >= 40) return 'text-orange-400';
  return 'text-red-400';
}