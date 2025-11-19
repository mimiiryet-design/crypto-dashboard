/**
 * Quick Test Component for Your Specific Coinbase Credentials
 * Pre-filled with your CDP API credentials for easy testing
 */

import React, { useState } from 'react';
import { Play, CheckCircle, XCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { coinbaseJWTAuth } from '../services/CoinbaseJWTAuth';

const CoinbaseQuickTest = () => {
  const [testResults, setTestResults] = useState([]);
  const [isRunning, setIsRunning] = useState(false);

  // Your actual credentials from the CDP API key file
  const yourCredentials = {
    apiKey: "organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc",
    privateKey: `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`
  };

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

  const runQuickTest = async () => {
    setIsRunning(true);
    setTestResults([]);

    // Test 1: Credential Format Validation
    addResult('Credential Format', 'running', 'Validating credential format...');
    
    if (yourCredentials.apiKey.includes('organizations/') && yourCredentials.apiKey.includes('apiKeys/')) {
      addResult('API Key Format', 'success', 'Valid CDP API Key format detected');
    } else {
      addResult('API Key Format', 'error', 'Invalid API Key format');
    }

    if (yourCredentials.privateKey.includes('-----BEGIN PRIVATE KEY-----')) {
      addResult('Private Key Format', 'success', 'Valid PKCS#8 private key format detected');
    } else {
      addResult('Private Key Format', 'error', 'Invalid private key format');
    }

    // Test 2: JWT Generation
    addResult('JWT Generation', 'running', 'Testing JWT token generation...');
    
    try {
      const testMethod = 'GET';
      const testPath = '/api/v3/brokerage/accounts';
      
      const jwt = await coinbaseJWTAuth.generateJWT(
        yourCredentials.apiKey,
        yourCredentials.privateKey,
        testMethod,
        testPath
      );
      
      addResult('JWT Generation', 'success', 'JWT token generated successfully', {
        tokenPreview: jwt.substring(0, 50) + '...',
        method: testMethod,
        path: testPath
      });
    } catch (jwtError) {
      addResult('JWT Generation', 'error', `JWT generation failed: ${jwtError.message}`);
    }

    // Test 3: API Connection Test
    addResult('API Connection', 'running', 'Testing API connection...');
    
    try {
      const method = 'GET';
      const requestPath = '/api/v3/brokerage/accounts';
      
      // Generate JWT for the request
      const jwt = await coinbaseJWTAuth.generateJWT(
        yourCredentials.apiKey,
        yourCredentials.privateKey,
        method,
        requestPath
      );

      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${jwt}`
      };

      const { apiConfig } = await import('../utils/ApiConfig.js');
      const url = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');

      console.log('Making API request with JWT:', {
        url,
        method,
        headers: { ...headers, Authorization: '[JWT HIDDEN]' }
      });

      const response = await fetch(url, {
        method,
        headers
      });

      console.log('API Response status:', response.status);

      if (response.ok) {
        const data = await response.json();
        console.log('API Response data:', data);
        addResult('API Connection', 'success', `✅ Connected successfully! Found ${data.accounts?.length || 0} accounts`, {
          accountCount: data.accounts?.length || 0,
          accounts: data.accounts?.slice(0, 3).map(acc => ({
            name: acc.name,
            currency: acc.currency,
            available_balance: acc.available_balance
          }))
        });
      } else {
        const errorText = await response.text();
        console.error('API Error response:', errorText);
        
        let errorData;
        try {
          errorData = JSON.parse(errorText);
        } catch {
          errorData = { message: errorText };
        }
        
        addResult('API Connection', 'error', `❌ API Error: ${response.status} - ${response.statusText}`, {
          status: response.status,
          statusText: response.statusText,
          error: errorData
        });
      }
    } catch (error) {
      console.error('Connection test failed:', error);
      addResult('API Connection', 'error', `❌ Connection failed: ${error.message}`);
    }

    // Test 4: Alternative Endpoints
    addResult('Alternative Endpoints', 'running', 'Testing other endpoints...');
    
    try {
      const method = 'GET';
      const requestPath = '/api/v3/brokerage/products';
      
      const jwt = await coinbaseJWTAuth.generateJWT(
        yourCredentials.apiKey,
        yourCredentials.privateKey,
        method,
        requestPath
      );

      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${jwt}`
      };

      const { apiConfig } = await import('../utils/ApiConfig.js');
      const url = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/products');

      const response = await fetch(url, {
        method,
        headers
      });

      if (response.ok) {
        const data = await response.json();
        addResult('Products Endpoint', 'success', `Products endpoint working. Found ${data.products?.length || 0} products`);
      } else {
        const errorText = await response.text();
        addResult('Products Endpoint', 'warning', `Products endpoint failed: ${response.status} - ${response.statusText}`, errorText);
      }
    } catch (error) {
      addResult('Products Endpoint', 'warning', `Products endpoint test failed: ${error.message}`);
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
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'running':
        return <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />;
      default:
        return <AlertTriangle className="w-4 h-4 text-gray-500" />;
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
          <Play size={16} color="#10b981" />
          <strong style={{ fontSize: '14px' }}>Quick Test - Your CDP Credentials</strong>
        </div>
        <button
          onClick={runQuickTest}
          disabled={isRunning}
          style={{
            background: isRunning ? 'rgba(16, 185, 129, 0.3)' : 'linear-gradient(135deg, #10b981, #059669)',
            border: 'none',
            borderRadius: '4px',
            color: 'white',
            padding: '8px 16px',
            fontSize: '12px',
            cursor: isRunning ? 'not-allowed' : 'pointer',
            opacity: isRunning ? 0.6 : 1
          }}
        >
          {isRunning ? '🧪 Testing...' : '🚀 Test My Credentials'}
        </button>
      </div>

      <div style={{
        background: 'rgba(16, 185, 129, 0.1)',
        border: '1px solid rgba(16, 185, 129, 0.3)',
        borderRadius: '6px',
        padding: '8px',
        marginBottom: '12px',
        fontSize: '11px',
        color: '#6ee7b7'
      }}>
        <strong>Pre-configured with your CDP API credentials:</strong><br />
        • API Key: organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/...<br />
        • Private Key: EC Private Key (PEM format)<br />
        • API Type: Coinbase Advanced Trade (CDP)
      </div>

      {testResults.length > 0 && (
        <div style={{
          background: 'rgba(0,0,0,0.3)',
          border: '1px solid rgba(255,255,255,0.2)',
          borderRadius: '6px',
          padding: '8px',
          maxHeight: '400px',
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
                    maxHeight: '100px',
                    overflowY: 'auto'
                  }}>
                    {typeof result.details === 'string' ? result.details : JSON.stringify(result.details, null, 2)}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CoinbaseQuickTest;