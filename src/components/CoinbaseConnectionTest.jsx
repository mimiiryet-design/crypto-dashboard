/**
 * Simple Coinbase Connection Test Component
 * Tests basic connectivity without authentication
 */

import React, { useState } from 'react';
import { AlertCircle, CheckCircle, XCircle, RefreshCw } from 'lucide-react';

const CoinbaseConnectionTest = () => {
  const [testResults, setTestResults] = useState([]);
  const [isRunning, setIsRunning] = useState(false);

  const addResult = (test, status, message, details = null) => {
    setTestResults(prev => [...prev, {
      id: Date.now(),
      test,
      status,
      message,
      details,
      timestamp: new Date().toLocaleTimeString()
    }]);
  };

  const runConnectivityTests = async () => {
    setIsRunning(true);
    setTestResults([]);

    // Test 1: Basic network connectivity
    addResult('Network Test', 'running', 'Testing basic network connectivity...');
    
    try {
      const response = await fetch('https://httpbin.org/get', { 
        method: 'GET',
        mode: 'cors'
      });
      
      if (response.ok) {
        addResult('Network Test', 'success', 'Basic network connectivity working');
      } else {
        addResult('Network Test', 'error', `Network test failed: ${response.status}`);
      }
    } catch (error) {
      addResult('Network Test', 'error', `Network test failed: ${error.message}`);
    }

    // Test 2: Coinbase Pro API connectivity (public endpoint)
    addResult('Coinbase Pro Public API', 'running', 'Testing Coinbase Pro public endpoint...');
    
    try {
      const isDevelopment = window.location.hostname === 'localhost';
      const proUrl = isDevelopment ? '/api/coinbase-pro/products' : 'https://api.exchange.coinbase.com/products';
      
      const response = await fetch(proUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        addResult('Coinbase Pro Public API', 'success', `Connected successfully. Found ${data.length} trading pairs`, data.slice(0, 3));
      } else {
        addResult('Coinbase Pro Public API', 'error', `Failed: ${response.status} - ${response.statusText}`);
      }
    } catch (error) {
      addResult('Coinbase Pro Public API', 'error', `Connection failed: ${error.message}`);
    }

    // Test 3: Coinbase Advanced Trade API connectivity (public endpoint)
    addResult('Coinbase Advanced Trade Public API', 'running', 'Testing Coinbase Advanced Trade public endpoint...');
    
    try {
      const { apiConfig } = await import('../utils/ApiConfig.js');
      const advancedUrl = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/products');
      
      const response = await fetch(advancedUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        addResult('Coinbase Advanced Trade Public API', 'success', `Connected successfully. Found ${data.products?.length || 0} products`, data.products?.slice(0, 3));
      } else {
        addResult('Coinbase Advanced Trade Public API', 'error', `Failed: ${response.status} - ${response.statusText}`);
      }
    } catch (error) {
      addResult('Coinbase Advanced Trade Public API', 'error', `Connection failed: ${error.message}`);
    }

    // Test 4: CORS and browser security
    addResult('Browser Security Check', 'running', 'Checking browser security restrictions...');
    
    try {
      // Test if we can make a direct request to Coinbase (should fail due to CORS in development)
      const { apiConfig } = await import('../utils/ApiConfig.js');
      const envInfo = apiConfig.getEnvironmentInfo();
      
      if (envInfo.isDevelopment) {
        // In development, direct calls should fail due to CORS
        try {
          const response = await fetch('https://api.exchange.coinbase.com/products', {
            method: 'GET',
            mode: 'cors'
          });
          
          if (response.ok) {
            addResult('Browser Security Check', 'warning', 'Direct API access working (unexpected in development)');
          } else {
            addResult('Browser Security Check', 'info', 'CORS restrictions in place (expected in development)');
          }
        } catch (corsError) {
          addResult('Browser Security Check', 'info', 'CORS restrictions detected (expected) - proxy should handle this');
        }
      } else {
        // In production, direct calls should work
        addResult('Browser Security Check', 'info', 'Production mode - direct API calls expected to work');
      }
    } catch (error) {
      addResult('Browser Security Check', 'error', `Security check failed: ${error.message}`);
    }

    setIsRunning(false);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'warning':
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      case 'running':
        return <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />;
      default:
        return <AlertCircle className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'success': return '#10b981';
      case 'error': return '#ef4444';
      case 'warning': return '#f59e0b';
      case 'running': return '#3b82f6';
      default: return '#6b7280';
    }
  };

  return (
    <div style={{
      background: 'rgba(255,255,255,0.05)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '8px',
      padding: '12px',
      marginBottom: '12px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <AlertCircle size={16} color="#3b82f6" />
          <strong style={{ fontSize: '14px' }}>Connection Diagnostics</strong>
        </div>
        <button
          onClick={runConnectivityTests}
          disabled={isRunning}
          style={{
            background: isRunning ? 'rgba(59, 130, 246, 0.3)' : 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
            border: 'none',
            borderRadius: '4px',
            color: 'white',
            padding: '6px 12px',
            fontSize: '11px',
            cursor: isRunning ? 'not-allowed' : 'pointer',
            opacity: isRunning ? 0.6 : 1
          }}
        >
          {isRunning ? '🔄 Testing...' : '🧪 Run Tests'}
        </button>
      </div>

      {testResults.length > 0 && (
        <div style={{
          background: 'rgba(0,0,0,0.3)',
          border: '1px solid rgba(255,255,255,0.2)',
          borderRadius: '6px',
          padding: '8px',
          maxHeight: '300px',
          overflowY: 'auto'
        }}>
          {testResults.map((result) => (
            <div
              key={result.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '6px',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
                fontSize: '11px'
              }}
            >
              <div style={{ marginTop: '1px' }}>
                {getStatusIcon(result.status)}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '2px'
                }}>
                  <strong style={{ color: getStatusColor(result.status) }}>
                    {result.test}
                  </strong>
                  <span style={{ color: '#666', fontSize: '10px' }}>
                    {result.timestamp}
                  </span>
                </div>
                <div style={{ color: '#ccc', marginBottom: '4px' }}>
                  {result.message}
                </div>
                {result.details && (
                  <div style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '3px',
                    padding: '4px',
                    fontSize: '10px',
                    fontFamily: 'monospace',
                    color: '#aaa',
                    maxHeight: '60px',
                    overflowY: 'auto'
                  }}>
                    {JSON.stringify(result.details, null, 2)}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{
        background: 'rgba(59, 130, 246, 0.1)',
        border: '1px solid rgba(59, 130, 246, 0.3)',
        borderRadius: '6px',
        padding: '8px',
        marginTop: '8px',
        fontSize: '10px',
        color: '#93c5fd'
      }}>
        <strong>What this tests:</strong><br />
        • Basic network connectivity<br />
        • Coinbase API accessibility through proxy<br />
        • CORS restrictions and browser security<br />
        • Public endpoint availability
      </div>
    </div>
  );
};

export default CoinbaseConnectionTest;