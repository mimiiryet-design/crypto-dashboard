/**
 * Coinbase Credential Validator Component
 * Validates and tests API credentials step by step
 */

import React, { useState } from 'react';
import { CheckCircle, XCircle, AlertTriangle, RefreshCw, Key, Eye, EyeOff } from 'lucide-react';
import CryptoJS from 'crypto-js';
import { coinbaseJWTAuth } from '../services/CoinbaseJWTAuth';

const CoinbaseCredentialValidator = () => {
  const [credentials, setCredentials] = useState({
    apiKey: '',
    secret: '',
    passphrase: ''
  });
  const [showSecrets, setShowSecrets] = useState(false);
  const [validationResults, setValidationResults] = useState([]);
  const [isValidating, setIsValidating] = useState(false);

  const addResult = (test, status, message, details = null) => {
    setValidationResults(prev => [...prev, {
      id: Date.now(),
      test,
      status,
      message,
      details,
      timestamp: new Date().toLocaleTimeString()
    }]);
  };

  const validateCredentialFormat = () => {
    const results = [];

    // Validate API Key
    if (!credentials.apiKey.trim()) {
      results.push({ field: 'apiKey', status: 'error', message: 'API Key is required' });
    } else if (credentials.apiKey.includes('organizations/') && credentials.apiKey.includes('apiKeys/')) {
      results.push({ field: 'apiKey', status: 'success', message: 'Advanced Trade API Key format detected' });
    } else if (/^[a-f0-9]{32}$/i.test(credentials.apiKey.trim())) {
      results.push({ field: 'apiKey', status: 'success', message: 'Coinbase Pro API Key format detected' });
    } else if (credentials.apiKey.length > 10) {
      results.push({ field: 'apiKey', status: 'warning', message: 'API Key format not recognized but has valid length' });
    } else {
      results.push({ field: 'apiKey', status: 'error', message: 'API Key format appears invalid' });
    }

    // Validate Secret/Private Key
    if (!credentials.secret.trim()) {
      results.push({ field: 'secret', status: 'error', message: 'Secret/Private Key is required' });
    } else if (credentials.secret.includes('-----BEGIN PRIVATE KEY-----')) {
      results.push({ field: 'secret', status: 'success', message: 'PKCS#8 Private Key format detected (Advanced Trade)' });
    } else if (/^[A-Za-z0-9+/]+=*$/.test(credentials.secret.trim()) && credentials.secret.length === 88) {
      results.push({ field: 'secret', status: 'success', message: 'Base64 Secret format detected (Coinbase Pro)' });
    } else if (credentials.secret.length > 20) {
      results.push({ field: 'secret', status: 'warning', message: 'Secret format not recognized but has valid length' });
    } else {
      results.push({ field: 'secret', status: 'error', message: 'Secret format appears invalid' });
    }

    // Validate Passphrase (if provided)
    if (credentials.passphrase.trim()) {
      if (credentials.passphrase.length >= 8) {
        results.push({ field: 'passphrase', status: 'success', message: 'Passphrase provided (suggests Coinbase Pro)' });
      } else {
        results.push({ field: 'passphrase', status: 'warning', message: 'Passphrase seems short' });
      }
    } else {
      results.push({ field: 'passphrase', status: 'info', message: 'No passphrase (suggests Advanced Trade or optional)' });
    }

    return results;
  };

  const testSignatureGeneration = async () => {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const method = 'GET';
      const requestPath = '/accounts';
      const body = '';

      // Test Coinbase Pro signature
      if (credentials.passphrase) {
        const message = timestamp + method + requestPath + body;
        const signature = CryptoJS.HmacSHA256(message, CryptoJS.enc.Base64.parse(credentials.secret));
        const signatureBase64 = CryptoJS.enc.Base64.stringify(signature);
        
        addResult('Coinbase Pro Signature', 'success', 'Signature generated successfully', {
          timestamp,
          message: message.substring(0, 50) + '...',
          signature: signatureBase64.substring(0, 20) + '...'
        });
      }

      // Test JWT generation for Advanced Trade API
      if (credentials.apiKey.includes('organizations/') && credentials.secret.includes('-----BEGIN PRIVATE KEY-----')) {
        try {
          const jwtResults = await coinbaseJWTAuth.testJWTGeneration(credentials.apiKey, credentials.secret);
          
          if (jwtResults.jsonwebtoken) {
            addResult('JWT Generation (main method)', 'success', 'JWT generated successfully', {
              token: jwtResults.jsonwebtoken.substring(0, 50) + '...'
            });
          }
          
          if (jwtResults.browserJWT) {
            addResult('JWT Generation (browser fallback)', 'success', 'JWT generated successfully', {
              token: jwtResults.browserJWT.substring(0, 50) + '...'
            });
          }
          
          if (jwtResults.errors.length > 0) {
            jwtResults.errors.forEach(error => {
              addResult('JWT Generation Error', 'error', error);
            });
          }
        } catch (jwtError) {
          addResult('JWT Generation', 'error', `JWT generation failed: ${jwtError.message}`);
        }
      } else {
        // Test Advanced Trade signature (simplified)
        const advancedMessage = timestamp + method + requestPath + body;
        const advancedSignature = CryptoJS.HmacSHA256(advancedMessage, credentials.secret);
        const advancedSignatureHex = CryptoJS.enc.Hex.stringify(advancedSignature);
        
        addResult('Advanced Trade Signature', 'success', 'Signature generated successfully', {
          timestamp,
          message: advancedMessage.substring(0, 50) + '...',
          signature: advancedSignatureHex.substring(0, 20) + '...'
        });
      }

    } catch (error) {
      addResult('Signature Generation', 'error', `Failed to generate signature: ${error.message}`);
    }
  };

  const testApiConnection = async (apiType) => {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const method = 'GET';
      const requestPath = '/accounts';
      const body = '';

      if (apiType === 'pro') {
        // Test Coinbase Pro API
        const message = timestamp + method + requestPath + body;
        const signature = CryptoJS.HmacSHA256(message, CryptoJS.enc.Base64.parse(credentials.secret));
        const signatureBase64 = CryptoJS.enc.Base64.stringify(signature);
        
        const headers = {
          'CB-ACCESS-KEY': credentials.apiKey,
          'CB-ACCESS-SIGN': signatureBase64,
          'CB-ACCESS-TIMESTAMP': timestamp.toString(),
          'CB-ACCESS-PASSPHRASE': credentials.passphrase,
          'Content-Type': 'application/json'
        };

        const { apiConfig } = await import('../utils/ApiConfig.js');
        const url = apiConfig.getCoinbaseProUrl('/accounts');

        const response = await fetch(url, {
          method: 'GET',
          headers
        });

        if (response.ok) {
          const data = await response.json();
          addResult('Coinbase Pro API Test', 'success', `Connected successfully. Found ${data.length} accounts`, data.slice(0, 2));
        } else {
          const errorData = await response.text();
          addResult('Coinbase Pro API Test', 'error', `API Error: ${response.status} - ${response.statusText}`, errorData);
        }
      } else {
        // Test Advanced Trade API
        const headers = {
          'Content-Type': 'application/json'
        };

        // Check if this is a CDP API key (Advanced Trade)
        if (credentials.apiKey.includes('organizations/') && credentials.secret.includes('-----BEGIN PRIVATE KEY-----')) {
          // Use JWT authentication
          try {
            const jwt = await coinbaseJWTAuth.generateJWT(
              credentials.apiKey,
              credentials.secret,
              method,
              requestPath
            );
            headers['Authorization'] = `Bearer ${jwt}`;
            addResult('Advanced Trade JWT', 'success', 'JWT token generated for authentication');
          } catch (jwtError) {
            addResult('Advanced Trade JWT', 'error', `JWT generation failed: ${jwtError.message}`);
            // Fallback to simple auth
            headers['CB-ACCESS-TIMESTAMP'] = timestamp.toString();
            headers['CB-ACCESS-KEY'] = credentials.apiKey;
          }
        } else {
          // Simple API key auth for testing
          headers['CB-ACCESS-TIMESTAMP'] = timestamp.toString();
          headers['CB-ACCESS-KEY'] = credentials.apiKey;
          const message = timestamp + method + requestPath + body;
          const signature = CryptoJS.HmacSHA256(message, credentials.secret);
          headers['CB-ACCESS-SIGN'] = CryptoJS.enc.Hex.stringify(signature);
        }

        const { apiConfig } = await import('../utils/ApiConfig.js');
        const url = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');

        const response = await fetch(url, {
          method: 'GET',
          headers
        });

        if (response.ok) {
          const data = await response.json();
          addResult('Advanced Trade API Test', 'success', `Connected successfully. Found ${data.accounts?.length || 0} accounts`, data.accounts?.slice(0, 2));
        } else {
          const errorData = await response.text();
          addResult('Advanced Trade API Test', 'error', `API Error: ${response.status} - ${response.statusText}`, errorData);
        }
      }
    } catch (error) {
      addResult(`${apiType === 'pro' ? 'Coinbase Pro' : 'Advanced Trade'} API Test`, 'error', `Connection failed: ${error.message}`);
    }
  };

  const runFullValidation = async () => {
    setIsValidating(true);
    setValidationResults([]);

    // Step 1: Format validation
    addResult('Format Validation', 'running', 'Validating credential formats...');
    const formatResults = validateCredentialFormat();
    
    formatResults.forEach(result => {
      addResult(`Format: ${result.field}`, result.status, result.message);
    });

    // Step 2: Signature generation test
    addResult('Signature Test', 'running', 'Testing signature generation...');
    await testSignatureGeneration();

    // Step 3: Determine likely API type and test
    const hasPassphrase = credentials.passphrase.trim().length > 0;
    const isAdvancedTradeKey = credentials.apiKey.includes('organizations/');
    const isPemKey = credentials.secret.includes('-----BEGIN PRIVATE KEY-----');

    if (hasPassphrase && !isAdvancedTradeKey) {
      addResult('API Type Detection', 'info', 'Detected: Coinbase Pro API (has passphrase)');
      addResult('Coinbase Pro API Test', 'running', 'Testing Coinbase Pro API connection...');
      await testApiConnection('pro');
    }
    
    if (isAdvancedTradeKey || isPemKey) {
      addResult('API Type Detection', 'info', 'Detected: Advanced Trade API (key format)');
      addResult('Advanced Trade API Test', 'running', 'Testing Advanced Trade API connection...');
      await testApiConnection('advanced');
    }

    if (!hasPassphrase && !isAdvancedTradeKey && !isPemKey) {
      addResult('API Type Detection', 'warning', 'Unable to determine API type, testing both...');
      addResult('Coinbase Pro API Test', 'running', 'Testing Coinbase Pro API connection...');
      await testApiConnection('pro');
      addResult('Advanced Trade API Test', 'running', 'Testing Advanced Trade API connection...');
      await testApiConnection('advanced');
    }

    setIsValidating(false);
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
          <Key size={16} color="#f59e0b" />
          <strong style={{ fontSize: '14px' }}>Credential Validator</strong>
        </div>
        <button
          onClick={() => setShowSecrets(!showSecrets)}
          style={{
            background: 'none',
            border: 'none',
            color: '#6b7280',
            cursor: 'pointer',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          {showSecrets ? <EyeOff size={12} /> : <Eye size={12} />}
          {showSecrets ? 'Hide' : 'Show'} Secrets
        </button>
      </div>

      <div style={{ marginBottom: '12px' }}>
        <div style={{ marginBottom: '8px' }}>
          <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
            API Key
          </label>
          <input
            type={showSecrets ? "text" : "password"}
            placeholder="Your API Key or API Key Name"
            value={credentials.apiKey}
            onChange={(e) => setCredentials(prev => ({ ...prev, apiKey: e.target.value }))}
            style={{
              width: '100%',
              padding: '6px',
              borderRadius: '4px',
              border: '1px solid rgba(255,255,255,0.3)',
              background: 'rgba(0,0,0,0.5)',
              color: 'white',
              fontSize: '11px'
            }}
          />
        </div>

        <div style={{ marginBottom: '8px' }}>
          <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
            Secret/Private Key
          </label>
          <textarea
            placeholder="Your Secret or Private Key"
            value={credentials.secret}
            onChange={(e) => setCredentials(prev => ({ ...prev, secret: e.target.value }))}
            style={{
              width: '100%',
              padding: '6px',
              borderRadius: '4px',
              border: '1px solid rgba(255,255,255,0.3)',
              background: 'rgba(0,0,0,0.5)',
              color: 'white',
              fontSize: '11px',
              minHeight: '60px',
              fontFamily: 'monospace',
              filter: showSecrets ? 'none' : 'blur(3px)'
            }}
            rows={3}
          />
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
            Passphrase (optional)
          </label>
          <input
            type={showSecrets ? "text" : "password"}
            placeholder="Your Passphrase (if using Coinbase Pro)"
            value={credentials.passphrase}
            onChange={(e) => setCredentials(prev => ({ ...prev, passphrase: e.target.value }))}
            style={{
              width: '100%',
              padding: '6px',
              borderRadius: '4px',
              border: '1px solid rgba(255,255,255,0.3)',
              background: 'rgba(0,0,0,0.5)',
              color: 'white',
              fontSize: '11px'
            }}
          />
        </div>

        <button
          onClick={runFullValidation}
          disabled={isValidating || !credentials.apiKey.trim() || !credentials.secret.trim()}
          style={{
            background: isValidating ? 'rgba(245, 158, 11, 0.3)' : 'linear-gradient(135deg, #f59e0b, #d97706)',
            border: 'none',
            borderRadius: '4px',
            color: 'white',
            padding: '8px 16px',
            fontSize: '12px',
            cursor: isValidating ? 'not-allowed' : 'pointer',
            opacity: isValidating || !credentials.apiKey.trim() || !credentials.secret.trim() ? 0.6 : 1,
            width: '100%'
          }}
        >
          {isValidating ? '🔍 Validating...' : '🔍 Validate Credentials'}
        </button>
      </div>

      {validationResults.length > 0 && (
        <div style={{
          background: 'rgba(0,0,0,0.3)',
          border: '1px solid rgba(255,255,255,0.2)',
          borderRadius: '6px',
          padding: '8px',
          maxHeight: '400px',
          overflowY: 'auto'
        }}>
          {validationResults.map((result) => (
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
                    maxHeight: '80px',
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

export default CoinbaseCredentialValidator;