/**
 * Coinbase Integration Demo Component
 * Helps users test and understand the Coinbase integration
 */

import React, { useState } from 'react';
import { coinbaseAdvancedTradeService } from '../services/CoinbaseAdvancedTradeService';
import { useRealPortfolio } from '../hooks/useRealPortfolio';
import CoinbaseConnectionTest from './CoinbaseConnectionTest';
import CoinbaseCredentialValidator from './CoinbaseCredentialValidator';
import CoinbaseApiKeyGuide from './CoinbaseApiKeyGuide';
import CoinbaseQuickTest from './CoinbaseQuickTest';
import { 
  Play, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  RefreshCw,
  Wallet,
  DollarSign,
  Activity,
  Info
} from 'lucide-react';

const CoinbaseIntegrationDemo = () => {
  const [testResults, setTestResults] = useState([]);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [demoCredentials, setDemoCredentials] = useState({
    apiKey: '',
    privateKey: '',
    passphrase: ''
  });

  const {
    portfolioData,
    balances,
    isConnected,
    isLoading,
    error,
    connect,
    disconnect,
    refresh
  } = useRealPortfolio();

  const addTestResult = (test, status, message, data = null) => {
    setTestResults(prev => [...prev, {
      id: Date.now(),
      test,
      status,
      message,
      data,
      timestamp: new Date().toLocaleTimeString()
    }]);
  };

  const runIntegrationTests = async () => {
    setIsRunningTests(true);
    setTestResults([]);

    try {
      // Test 1: Service Initialization
      addTestResult('Service Initialization', 'running', 'Checking service availability...');
      
      if (coinbaseAdvancedTradeService) {
        addTestResult('Service Initialization', 'success', 'Coinbase service initialized successfully');
      } else {
        addTestResult('Service Initialization', 'error', 'Failed to initialize Coinbase service');
        return;
      }

      // Test 2: Connection Status
      addTestResult('Connection Status', 'running', 'Checking connection status...');
      
      const status = coinbaseAdvancedTradeService.getConnectionStatus();
      addTestResult('Connection Status', 'info', `Connected: ${status.isConnected}`, status);

      if (!status.isConnected) {
        addTestResult('Connection Test', 'warning', 'Not connected to Coinbase. Please connect first.');
        return;
      }

      // Test 3: Account Information
      addTestResult('Account Info', 'running', 'Loading account information...');
      
      try {
        const accountInfo = await coinbaseAdvancedTradeService.loadAccountInfo();
        addTestResult('Account Info', 'success', `Found ${accountInfo.totalAccounts} accounts`, accountInfo);
      } catch (error) {
        addTestResult('Account Info', 'error', `Failed to load account info: ${error.message}`);
      }

      // Test 4: Balance Retrieval
      addTestResult('Balance Retrieval', 'running', 'Fetching account balances...');
      
      try {
        const balances = await coinbaseAdvancedTradeService.getAccountBalances(true);
        addTestResult('Balance Retrieval', 'success', `Retrieved ${balances.length} balances`, balances);
      } catch (error) {
        addTestResult('Balance Retrieval', 'error', `Failed to fetch balances: ${error.message}`);
      }

      // Test 5: Portfolio Value
      addTestResult('Portfolio Value', 'running', 'Calculating portfolio value...');
      
      try {
        const portfolio = await coinbaseAdvancedTradeService.getPortfolioValue();
        addTestResult('Portfolio Value', 'success', `Total value: $${portfolio.totalValue.toFixed(2)}`, portfolio);
      } catch (error) {
        addTestResult('Portfolio Value', 'error', `Failed to calculate portfolio: ${error.message}`);
      }

      // Test 6: Trading Pairs
      addTestResult('Trading Pairs', 'running', 'Fetching available trading pairs...');
      
      try {
        const pairs = await coinbaseAdvancedTradeService.getTradingPairs();
        addTestResult('Trading Pairs', 'success', `Found ${pairs.length} trading pairs`, pairs.slice(0, 5));
      } catch (error) {
        addTestResult('Trading Pairs', 'error', `Failed to fetch trading pairs: ${error.message}`);
      }

    } catch (error) {
      addTestResult('Integration Test', 'error', `Test suite failed: ${error.message}`);
    } finally {
      setIsRunningTests(false);
    }
  };

  const handleDemoConnect = async () => {
    if (!demoCredentials.apiKey.trim() || !demoCredentials.privateKey.trim()) {
      addTestResult('Demo Connection', 'error', 'Please enter both API Key and Private Key/Secret');
      return;
    }

    addTestResult('Demo Connection', 'running', 'Attempting to connect...');
    
    const result = await connect(
      demoCredentials.apiKey.trim(), 
      demoCredentials.privateKey.trim(),
      demoCredentials.passphrase.trim() || null
    );
    
    if (result.success) {
      addTestResult('Demo Connection', 'success', `Successfully connected to Coinbase (API Type: ${result.apiType || 'unknown'})`);
    } else {
      addTestResult('Demo Connection', 'error', result.error || 'Connection failed');
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'running':
        return <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />;
      default:
        return <Info className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'success':
        return 'bg-green-50 border-green-200';
      case 'error':
        return 'bg-red-50 border-red-200';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200';
      case 'running':
        return 'bg-blue-50 border-blue-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  // Panel styling to match other components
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
        <div style={{ fontSize: '20px' }}>🧪</div>
        <strong style={{ fontSize: '16px' }}>Coinbase Integration Demo</strong>
        {isConnected && (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '4px',
            marginLeft: 'auto',
            color: '#00ff00',
            fontSize: '11px'
          }}>
            <div style={{ 
              width: '8px', 
              height: '8px', 
              borderRadius: '50%',
              background: '#00ff00'
            }} />
            Connected
          </div>
        )}
      </div>

      {/* Quick Test with Your Credentials */}
      <CoinbaseQuickTest />

      {/* API Key Guide */}
      <CoinbaseApiKeyGuide />

      {/* Connection Diagnostics */}
      <CoinbaseConnectionTest />

      {/* Credential Validator */}
      <CoinbaseCredentialValidator />

      {/* Demo Connection */}
      {!isConnected && (
        <div style={{
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '8px',
          padding: '12px',
          marginBottom: '16px'
        }}>
          <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Demo Connection</h4>
          
          <div style={{ marginBottom: '8px' }}>
            <input
              type="password"
              placeholder="API Key Name or API Key"
              value={demoCredentials.apiKey}
              onChange={(e) => setDemoCredentials(prev => ({ ...prev, apiKey: e.target.value }))}
              style={inputStyle}
            />
          </div>
          
          <div style={{ marginBottom: '8px' }}>
            <textarea
              placeholder="Private Key or Secret"
              value={demoCredentials.privateKey}
              onChange={(e) => setDemoCredentials(prev => ({ ...prev, privateKey: e.target.value }))}
              style={{ ...inputStyle, minHeight: '60px', fontFamily: 'monospace', fontSize: '10px' }}
              rows={3}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <input
              type="password"
              placeholder="Passphrase (for Coinbase Pro only)"
              value={demoCredentials.passphrase}
              onChange={(e) => setDemoCredentials(prev => ({ ...prev, passphrase: e.target.value }))}
              style={inputStyle}
            />
          </div>
          
          <button
            onClick={handleDemoConnect}
            disabled={isLoading}
            style={{
              ...buttonStyle,
              width: '100%',
              opacity: isLoading ? 0.5 : 1
            }}
          >
            {isLoading ? '🔄 Connecting...' : '💳 Connect for Demo'}
          </button>
        </div>
      )}

      {/* Current Status */}
      {isConnected && portfolioData && (
        <div style={{
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '8px',
          padding: '12px',
          marginBottom: '16px'
        }}>
          <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Current Status</h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            <div style={{
              background: 'rgba(0,255,0,0.1)',
              border: '1px solid rgba(0,255,0,0.3)',
              borderRadius: '4px',
              padding: '8px',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '10px', color: '#aaa' }}>Portfolio Value</div>
              <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#00ff00' }}>
                ${portfolioData.totalValue.toFixed(2)}
              </div>
            </div>
            
            <div style={{
              background: 'rgba(59, 130, 246, 0.1)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              borderRadius: '4px',
              padding: '8px',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '10px', color: '#aaa' }}>Assets</div>
              <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#3b82f6' }}>
                {balances.length}
              </div>
            </div>
            
            <div style={{
              background: 'rgba(34, 197, 94, 0.1)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              borderRadius: '4px',
              padding: '8px',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '10px', color: '#aaa' }}>Status</div>
              <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#22c55e' }}>
                Connected
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Test Controls */}
      <div style={{
        background: 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '8px',
        padding: '12px',
        marginBottom: '16px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <h4 style={{ margin: 0, color: '#00ff00' }}>Integration Tests</h4>
          
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={runIntegrationTests}
              disabled={isRunningTests}
              style={{
                ...buttonStyle,
                background: isRunningTests ? 'rgba(107, 114, 128, 0.8)' : 'linear-gradient(135deg, #3b82f6, #2563eb)',
                opacity: isRunningTests ? 0.5 : 1
              }}
            >
              {isRunningTests ? '🔄 Running...' : '▶️ Run Tests'}
            </button>
            
            {isConnected && (
              <button
                onClick={refresh}
                disabled={isLoading}
                style={{
                  ...buttonStyle,
                  background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                  opacity: isLoading ? 0.5 : 1
                }}
              >
                🔄 Refresh
              </button>
            )}
          </div>
        </div>

        {/* Test Results */}
        <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
          {testResults.map((result) => (
            <div
              key={result.id}
              style={{
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '4px',
                padding: '8px',
                marginBottom: '4px',
                background: result.status === 'success' ? 'rgba(34, 197, 94, 0.1)' :
                           result.status === 'error' ? 'rgba(239, 68, 68, 0.1)' :
                           result.status === 'warning' ? 'rgba(245, 158, 11, 0.1)' :
                           'rgba(59, 130, 246, 0.1)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '12px' }}>
                    {result.status === 'success' ? '✅' :
                     result.status === 'error' ? '❌' :
                     result.status === 'warning' ? '⚠️' :
                     result.status === 'running' ? '🔄' : 'ℹ️'}
                  </span>
                  <span style={{ fontWeight: 'bold', fontSize: '11px' }}>{result.test}</span>
                </div>
                <span style={{ fontSize: '9px', color: '#666' }}>{result.timestamp}</span>
              </div>
              
              <div style={{ fontSize: '10px', color: '#ccc', marginTop: '4px' }}>
                {result.message}
              </div>
              
              {result.data && (
                <details style={{ marginTop: '4px' }}>
                  <summary style={{ fontSize: '9px', color: '#999', cursor: 'pointer' }}>View Data</summary>
                  <pre style={{ 
                    fontSize: '8px', 
                    background: 'rgba(0,0,0,0.3)', 
                    padding: '4px', 
                    borderRadius: '2px', 
                    marginTop: '2px', 
                    overflowX: 'auto',
                    color: '#ccc'
                  }}>
                    {JSON.stringify(result.data, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          ))}
          
          {testResults.length === 0 && (
            <div style={{ textAlign: 'center', padding: '20px', color: '#666' }}>
              <div style={{ fontSize: '24px', marginBottom: '8px' }}>▶️</div>
              <p style={{ margin: '0 0 4px 0', fontSize: '11px' }}>No tests run yet</p>
              <p style={{ margin: 0, fontSize: '10px' }}>Click "Run Tests" to start integration testing</p>
            </div>
          )}
        </div>
      </div>

      {/* Instructions */}
      <div style={{
        background: 'rgba(59, 130, 246, 0.1)',
        border: '1px solid rgba(59, 130, 246, 0.3)',
        borderRadius: '8px',
        padding: '12px'
      }}>
        <h4 style={{ margin: '0 0 8px 0', color: '#3b82f6' }}>How to Use</h4>
        <ol style={{ margin: 0, paddingLeft: '16px', fontSize: '11px', color: '#93c5fd' }}>
          <li>Get your Coinbase Advanced Trade API credentials from cloud.coinbase.com</li>
          <li>Enter your API Key Name and Private Key above</li>
          <li>Click "Connect for Demo" to establish connection</li>
          <li>Run integration tests to verify everything works</li>
          <li>Your real portfolio balances will sync automatically</li>
        </ol>
      </div>
    </div>
  );
};

export default CoinbaseIntegrationDemo;