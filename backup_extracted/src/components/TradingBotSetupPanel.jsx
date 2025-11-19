/**
 * Trading Bot Setup Panel
 * Interactive setup verification and configuration for trading bot
 */

import React, { useState, useEffect } from 'react';
import { TradingBotSetupChecker } from '../utils/TradingBotSetupChecker';
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  RefreshCw, 
  Settings, 
  Play,
  Shield,
  TrendingUp,
  DollarSign,
  Activity,
  Info,
  ExternalLink
} from 'lucide-react';

const TradingBotSetupPanel = ({ isOpen, onClose, onSetupComplete }) => {
  const [setupChecker] = useState(new TradingBotSetupChecker());
  const [checkResults, setCheckResults] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  const [selectedTab, setSelectedTab] = useState('overview');

  useEffect(() => {
    if (isOpen && !checkResults) {
      runSetupCheck();
    }
  }, [isOpen]);

  const runSetupCheck = async () => {
    setIsChecking(true);
    try {
      const results = await setupChecker.runFullSetupCheck();
      setCheckResults(results);
    } catch (error) {
      console.error('Setup check failed:', error);
    } finally {
      setIsChecking(false);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'passed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'failed':
      case 'error':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'checking':
        return <RefreshCw className="w-5 h-5 text-blue-500 animate-spin" />;
      default:
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'passed':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'failed':
      case 'error':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'checking':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      default:
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    }
  };

  const renderOverviewTab = () => {
    if (!checkResults) return null;

    const { summary, recommendations } = checkResults;

    return (
      <div className="space-y-6">
        {/* Overall Status */}
        <div className={`p-6 rounded-lg border-2 ${
          summary.overallStatus === 'ready' ? 'bg-green-50 border-green-200' :
          summary.overallStatus === 'ready_with_warnings' ? 'bg-yellow-50 border-yellow-200' :
          'bg-red-50 border-red-200'
        }`}>
          <div className="flex items-center space-x-3 mb-4">
            {summary.overallStatus === 'ready' ? (
              <CheckCircle className="w-8 h-8 text-green-500" />
            ) : summary.overallStatus === 'ready_with_warnings' ? (
              <AlertTriangle className="w-8 h-8 text-yellow-500" />
            ) : (
              <XCircle className="w-8 h-8 text-red-500" />
            )}
            <div>
              <h3 className="text-xl font-bold">
                {summary.overallStatus === 'ready' ? '🎉 Ready to Trade!' :
                 summary.overallStatus === 'ready_with_warnings' ? '⚠️ Ready with Warnings' :
                 '❌ Not Ready for Trading'}
              </h3>
              <p className="text-sm opacity-75">
                {summary.passedChecks}/{summary.totalChecks} checks passed
                {summary.criticalIssues > 0 && ` • ${summary.criticalIssues} critical issues`}
                {summary.warnings > 0 && ` • ${summary.warnings} warnings`}
              </p>
            </div>
          </div>

          {summary.overallStatus === 'ready' && (
            <div className="bg-white p-4 rounded-lg border">
              <p className="text-green-700 font-medium mb-2">✅ All systems operational!</p>
              <p className="text-sm text-gray-600 mb-3">
                Your trading bot is properly configured and ready for live trading with small amounts.
              </p>
              <button
                onClick={() => onSetupComplete && onSetupComplete(true)}
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
              >
                <Play className="w-4 h-4" />
                <span>Start Trading Bot</span>
              </button>
            </div>
          )}
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-lg border">
            <div className="flex items-center space-x-2 mb-2">
              <Shield className="w-5 h-5 text-blue-500" />
              <span className="text-sm font-medium">Safety</span>
            </div>
            <p className="text-2xl font-bold text-blue-600">
              {checkResults.results.safetyLimits.status === 'passed' ? '✓' : '✗'}
            </p>
          </div>

          <div className="bg-white p-4 rounded-lg border">
            <div className="flex items-center space-x-2 mb-2">
              <DollarSign className="w-5 h-5 text-green-500" />
              <span className="text-sm font-medium">Balance</span>
            </div>
            <p className="text-2xl font-bold text-green-600">
              ${Object.values(checkResults.results.exchangeConnections.connections || {})
                .reduce((sum, conn) => sum + (conn.tradingBalance || 0), 0).toFixed(0)}
            </p>
          </div>

          <div className="bg-white p-4 rounded-lg border">
            <div className="flex items-center space-x-2 mb-2">
              <Activity className="w-5 h-5 text-purple-500" />
              <span className="text-sm font-medium">Exchanges</span>
            </div>
            <p className="text-2xl font-bold text-purple-600">
              {Object.keys(checkResults.results.exchangeConnections.connections || {}).length}
            </p>
          </div>

          <div className="bg-white p-4 rounded-lg border">
            <div className="flex items-center space-x-2 mb-2">
              <TrendingUp className="w-5 h-5 text-orange-500" />
              <span className="text-sm font-medium">AI Systems</span>
            </div>
            <p className="text-2xl font-bold text-orange-600">
              {Object.values(checkResults.results.aiSystems.aiModules || {})
                .filter(module => module.status === 'loaded').length}
            </p>
          </div>
        </div>

        {/* Recommendations */}
        {recommendations.length > 0 && (
          <div className="bg-white p-6 rounded-lg border">
            <h4 className="text-lg font-semibold mb-4 flex items-center space-x-2">
              <Info className="w-5 h-5 text-blue-500" />
              <span>Recommendations</span>
            </h4>
            <div className="space-y-3">
              {recommendations.map((rec, index) => (
                <div key={index} className={`p-3 rounded-lg border ${
                  rec.priority === 'high' ? 'bg-red-50 border-red-200' :
                  rec.priority === 'medium' ? 'bg-yellow-50 border-yellow-200' :
                  'bg-blue-50 border-blue-200'
                }`}>
                  <div className="flex items-start space-x-3">
                    <div className={`w-2 h-2 rounded-full mt-2 ${
                      rec.priority === 'high' ? 'bg-red-500' :
                      rec.priority === 'medium' ? 'bg-yellow-500' :
                      'bg-blue-500'
                    }`} />
                    <div className="flex-1">
                      <p className="font-medium text-sm">{rec.message}</p>
                      <p className="text-xs opacity-75 mt-1">{rec.action}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderDetailedTab = () => {
    if (!checkResults) return null;

    const { results } = checkResults;

    return (
      <div className="space-y-6">
        {Object.entries(results).map(([checkName, result]) => (
          <div key={checkName} className="bg-white p-6 rounded-lg border">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                {getStatusIcon(result.status)}
                <h4 className="text-lg font-semibold capitalize">
                  {checkName.replace(/([A-Z])/g, ' $1').trim()}
                </h4>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(result.status)}`}>
                {result.status.toUpperCase()}
              </span>
            </div>

            {result.error && (
              <div className="bg-red-50 border border-red-200 p-3 rounded-lg mb-4">
                <p className="text-red-700 text-sm">{result.error}</p>
              </div>
            )}

            {result.issues && result.issues.length > 0 && (
              <div className="space-y-2 mb-4">
                {result.issues.map((issue, index) => (
                  <div key={index} className={`p-2 rounded text-sm ${
                    issue.type === 'critical' ? 'bg-red-50 text-red-700' : 'bg-yellow-50 text-yellow-700'
                  }`}>
                    {issue.message}
                  </div>
                ))}
              </div>
            )}

            {/* Display specific details based on check type */}
            {checkName === 'exchangeConnections' && result.connections && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.entries(result.connections).map(([exchange, data]) => (
                  <div key={exchange} className="bg-gray-50 p-3 rounded-lg">
                    <h5 className="font-medium capitalize mb-2">{exchange}</h5>
                    <div className="text-sm space-y-1">
                      <p>Status: <span className="font-medium">{data.status}</span></p>
                      <p>Trading Balance: <span className="font-medium">${data.tradingBalance || 0}</span></p>
                      <p>Total Balances: <span className="font-medium">{data.balances || 0}</span></p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {checkName === 'safetyLimits' && result.limits && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm font-medium">Max Trade</p>
                  <p className="text-lg">${result.limits.maxTradeAmount}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm font-medium">Daily Limit</p>
                  <p className="text-lg">${result.limits.maxDailyAmount}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm font-medium">Cooldown</p>
                  <p className="text-lg">{result.limits.cooldownPeriod}m</p>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Trading Bot Setup</h2>
              <p className="opacity-90">Verify your configuration before live trading</p>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={runSetupCheck}
                disabled={isChecking}
                className="bg-white bg-opacity-20 hover:bg-opacity-30 px-4 py-2 rounded-lg transition-colors flex items-center space-x-2"
              >
                <RefreshCw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                onClick={onClose}
                className="bg-white bg-opacity-20 hover:bg-opacity-30 p-2 rounded-lg transition-colors"
              >
                ✕
              </button>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b">
          <div className="flex">
            <button
              onClick={() => setSelectedTab('overview')}
              className={`px-6 py-3 font-medium ${
                selectedTab === 'overview'
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setSelectedTab('detailed')}
              className={`px-6 py-3 font-medium ${
                selectedTab === 'detailed'
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              Detailed Results
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[60vh] overflow-y-auto">
          {isChecking ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <RefreshCw className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
                <p className="text-lg font-medium">Running Setup Verification...</p>
                <p className="text-sm text-gray-600">This may take a few moments</p>
              </div>
            </div>
          ) : (
            <>
              {selectedTab === 'overview' && renderOverviewTab()}
              {selectedTab === 'detailed' && renderDetailedTab()}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default TradingBotSetupPanel;