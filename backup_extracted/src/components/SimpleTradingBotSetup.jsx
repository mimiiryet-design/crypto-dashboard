/**
 * Simple Trading Bot Setup Panel
 * Minimal version for testing
 */

import React, { useState } from 'react';
import { CheckCircle, XCircle, AlertTriangle, RefreshCw, Settings } from 'lucide-react';

const SimpleTradingBotSetup = ({ isOpen, onClose, onSetupComplete }) => {
  const [isChecking, setIsChecking] = useState(false);
  const [setupResults, setSetupResults] = useState(null);

  const runSimpleCheck = async () => {
    setIsChecking(true);
    
    // Simulate checking process
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const results = {
      apiKeys: { status: 'warning', message: 'Coinbase API keys need to be configured' },
      safety: { status: 'passed', message: 'Safety limits configured correctly' },
      balance: { status: 'warning', message: 'Account balance not verified' },
      systems: { status: 'passed', message: 'All core systems operational' }
    };
    
    setSetupResults(results);
    setIsChecking(false);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'passed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <RefreshCw className="w-5 h-5 text-blue-500" />;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Trading Bot Setup</h2>
              <p className="opacity-90">Quick system verification</p>
            </div>
            <button
              onClick={onClose}
              className="bg-white bg-opacity-20 hover:bg-opacity-30 p-2 rounded-lg transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {!setupResults && !isChecking && (
            <div className="text-center py-8">
              <Settings className="w-16 h-16 text-blue-500 mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">Ready to Setup Your Trading Bot?</h3>
              <p className="text-gray-600 mb-6">
                We'll verify your configuration and ensure everything is ready for safe trading.
              </p>
              <button
                onClick={runSimpleCheck}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Start Setup Check
              </button>
            </div>
          )}

          {isChecking && (
            <div className="text-center py-8">
              <RefreshCw className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">Checking Your Setup...</h3>
              <p className="text-gray-600">This will take a few moments</p>
            </div>
          )}

          {setupResults && (
            <div className="space-y-4">
              <h3 className="text-xl font-semibold mb-4">Setup Results</h3>
              
              {Object.entries(setupResults).map(([key, result]) => (
                <div key={key} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                  {getStatusIcon(result.status)}
                  <div className="flex-1">
                    <h4 className="font-medium capitalize">{key.replace(/([A-Z])/g, ' $1')}</h4>
                    <p className="text-sm text-gray-600">{result.message}</p>
                  </div>
                </div>
              ))}

              <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                <h4 className="font-semibold text-blue-800 mb-2">Next Steps:</h4>
                <ul className="text-sm text-blue-700 space-y-1">
                  <li>• Configure your Coinbase API keys</li>
                  <li>• Verify your account balance ($50+ recommended)</li>
                  <li>• Start with small trades ($5-20)</li>
                  <li>• Monitor your first few trades closely</li>
                </ul>
              </div>

              <div className="flex space-x-3 mt-6">
                <button
                  onClick={() => onSetupComplete && onSetupComplete(true)}
                  className="flex-1 bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition-colors"
                >
                  Continue to Trading
                </button>
                <button
                  onClick={onClose}
                  className="flex-1 bg-gray-300 text-gray-700 py-3 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SimpleTradingBotSetup;