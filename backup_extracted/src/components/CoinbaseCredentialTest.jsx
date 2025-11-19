/**
 * Coinbase Credential Test Component
 * Tests your specific CDP API credentials
 */

import React, { useState } from 'react';
import { AlertCircle, CheckCircle, XCircle, RefreshCw, Key, Shield } from 'lucide-react';
import { CoinbaseJWTSigner } from '../utils/CoinbaseJWTSigner';
import { coinbaseAdvancedTradeService } from '../services/CoinbaseAdvancedTradeService';

const CoinbaseCredentialTest = () => {
  const [testResults, setTestResults] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [credentials, setCredentials] = useState({
    apiKeyName: 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc',
    privateKey: `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`
  });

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

  const runCredentialTests = async () => {
    setIsRunning(true);
    setTestResults([]);

    // Test 1: Validate private key format
    addResult('Private Key Validation', 'running', 'Validating private key format...');
    
    try {
      const validation = CoinbaseJWTSigner.validatePrivateKey(credentials.privateKey);
      if (validation.valid) {
        addResult('Private Key Validation', 'success', `Private key format is valid (${validation.format})`, validation);
      } else {
        addResult('Private Key Validation', 'error', `Private key validation failed`, validation.issues);
      }
    } catch (error) {
      addResult('Private Key Validation', 'error', `Validation error: ${error.message}`);
    }

    // Test 2: JWT Generation
    addResult('JWT Generation', 'running', 'Generating JWT token...');
    
    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(
        credentials.apiKeyName,
        credentials.privateKey,
        'GET',
        '/api/v3/brokerage/accounts'
      );
      
      addResult('JWT Generation', 'success', 'JWT token generated successfully', {
        tokenPreview: jwt.substring(0, 50) + '...',
        tokenLength: jwt.length
      });
    } catch (error) {
      addResult('JWT Generation', 'error', `JWT generation failed: ${error.message}`);
    }

    // Test 3: Direct API Test (bypassing proxy)
    addResult('Direct API Test', 'running', 'Testing direct API connection...');
    
    try {
      const result = await CoinbaseJWTSigner.testCredentials(
        credentials.apiKeyName,
        credentials.privateKey
      );
      
      if (result.success) {
        addResult('Direct API Test', 'success', result.message, {
          accounts: result.accounts,
          method: result.method
        });
      } else {
        addResult('Direct API Test', 'error', result.message, {
          status: result.status,
          error: result.error
        });
      }
    } catch (error) {
      addResult('Direct API Test', 'error', `API test failed: ${error.message}`);
    }

    // Test 4: Service Integration Test
    addResult('Service Integration', 'running', 'Testing service integration...');
    
    try {
      const initResult = await coinbaseAdvancedTradeService.initialize(
        credentials.apiKeyName,
        credentials.privateKey
      );
      
      if (initResult.success) {
        addResult('Service Integration', 'success', initResult.message, {
          apiType: initResult.apiType,
          connected: coinbaseAdvancedTradeService.isConnected
        });
        
        // Test account balances
        try {
          const balances = await coinbaseAdvancedTradeService.getAccountBalances();
          addResult('Account Balances', 'success', `Retrieved ${balances.length} account balances`, balances.slice(0, 3));
        } catch (balanceError) {
          addResult('Account Balances', 'warning', `Balance retrieval failed: ${balanceError.message}`);
        }
      } else {
        addResult('Service Integration', 'error', `Service initialization failed: ${initResult.error}`);
      }
    } catch (error) {
      addResult('Service Integration', 'error', `Service test failed: ${error.message}`);
    }

    // Test 5: Proxy Test (development mode)
    if (window.location.hostname === 'localhost') {
      addResult('Proxy Test', 'running', 'Testing proxy configuration...');
      
      try {
        const jwt = await CoinbaseJWTSigner.generateJWT(
          credentials.apiKeyName,
          credentials.privateKey,
          'GET',
          '/api/v3/brokerage/accounts'
        );
        
        const response = await fetch('/api/coinbase-advanced/api/v3/brokerage/accounts', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${jwt}`,
            'Content-Type': 'application/json'
          }
        });

        if (response.ok) {
          const data = await response.json();
          addResult('Proxy Test', 'success', 'Proxy connection successful', {
            accounts: data.accounts?.length || 0,
            status: response.status
          });
        } else {
          const errorText = await response.text();
          addResult('Proxy Test', 'error', `Proxy failed: ${response.status}`, errorText);
        }
      } catch (error) {
        addResult('Proxy Test', 'error', `Proxy test failed: ${error.message}`);
      }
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
      padding: '16px',
      marginBottom: '16px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Shield size={20} color="#10b981" />
          <strong style={{ fontSize: '16px' }}>Coinbase CDP Credential Test</strong>
        </div>
        <button
          onClick={runCredentialTests}
          disabled={isRunning}
          style={{
            background: isRunning ? 'rgba(16, 185, 129, 0.3)' : 'linear-gradient(135deg, #10b981, #059669)',
            border: 'none',
            borderRadius: '6px',
            color: 'white',
            padding: '8px 16px',
            fontSize: '12px',
            cursor: isRunning ? 'not-allowed' : 'pointer',
            opacity: isRunning ? 0.6 : 1,
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          {isRunning ? <RefreshCw size={14} className="animate-spin" /> : <Key size={14} />}
          {isRunning ? 'Testing...' : 'Test Credentials'}
        </button>
      </div>

      {/* Credential Info */}
      <div style={{
        background: 'rgba(16, 185, 129, 0.1)',
        border: '1px solid rgba(16, 185, 129, 0.3)',
        borderRadius: '6px',
        padding: '12px',
        marginBottom: '16px',
        fontSize: '12px'
      }}>
        <div style={{ marginBottom: '8px' }}>
          <strong style={{ color: '#10b981' }}>API Key Name:</strong>
          <div style={{ fontFamily: 'monospace', color: '#ccc', wordBreak: 'break-all' }}>
            {credentials.apiKeyName}
          </div>
        </div>
        <div>
          <strong style={{ color: '#10b981' }}>Private Key:</strong>
          <div style={{ fontFamily: 'monospace', color: '#ccc' }}>
            -----BEGIN PRIVATE KEY----- ... -----END PRIVATE KEY-----
          </div>
        </div>
      </div>

      {testResults.length > 0 && (
        <div style={{
          background: 'rgba(0,0,0,0.3)',
          border: '1px solid rgba(255,255,255,0.2)',
          borderRadius: '6px',
          padding: '12px',
          maxHeight: '400px',
          overflowY: 'auto'
        }}>
          {testResults.map((result) => (
            <div
              key={result.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '8px',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
                fontSize: '12px'
              }}
            >
              <div style={{ marginTop: '2px' }}>
                {getStatusIcon(result.status)}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '4px'
                }}>
                  <strong style={{ color: getStatusColor(result.status) }}>
                    {result.test}
                  </strong>
                  <span style={{ color: '#666', fontSize: '10px' }}>
                    {result.timestamp}
                  </span>
                </div>
                <div style={{ color: '#ccc', marginBottom: '6px' }}>
                  {result.message}
                </div>
                {result.details && (
                  <div style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '4px',
                    padding: '6px',
                    fontSize: '10px',
                    fontFamily: 'monospace',
                    color: '#aaa',
                    maxHeight: '100px',
                    overflowY: 'auto'
                  }}>
                    {typeof result.details === 'string' 
                      ? result.details 
                      : JSON.stringify(result.details, null, 2)
                    }
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{
        background: 'rgba(16, 185, 129, 0.1)',
        border: '1px solid rgba(16, 185, 129, 0.3)',
        borderRadius: '6px',
        padding: '10px',
        marginTop: '12px',
        fontSize: '11px',
        color: '#6ee7b7'
      }}>
        <strong>What this tests:</strong><br />
        • Private key format validation<br />
        • JWT token generation with ES256<br />
        • Direct API authentication<br />
        • Service integration<br />
        • Proxy configuration (in development)
      </div>
    </div>
  );
};

export default CoinbaseCredentialTest;