/**
 * Coinbase Debug Test Component
 * Detailed debugging for authentication issues
 */

import React, { useState } from 'react';
import { Play, CheckCircle, XCircle, RefreshCw, AlertTriangle } from 'lucide-react';
import { CoinbaseJWTSigner } from '../utils/CoinbaseJWTSigner';
import { coinbaseJWTAuth } from '../services/CoinbaseJWTAuth';

const CoinbaseDebugTest = () => {
  const [testResults, setTestResults] = useState([]);
  const [isRunning, setIsRunning] = useState(false);

  // Your credentials
  const credentials = {
    apiKey: 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc',
    privateKey: `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`
  };

  const addResult = (test, status, message, details = null) => {
    setTestResults(prev => [...prev, {
      id: Date.now() + Math.random(),
      test,
      status,
      message,
      details,
      timestamp: new Date().toLocaleTimeString()
    }]);
  };

  const runDebugTest = async () => {
    setIsRunning(true);
    setTestResults([]);

    try {
      // Test 1: Basic Validation
      addResult('Basic Validation', 'running', 'Validating credentials format...');
      
      if (!credentials.apiKey || !credentials.privateKey) {
        addResult('Basic Validation', 'error', 'Missing credentials');
        return;
      }

      if (!credentials.apiKey.includes('organizations/')) {
        addResult('Basic Validation', 'error', 'Invalid API key format');
        return;
      }

      if (!credentials.privateKey.includes('-----BEGIN PRIVATE KEY-----')) {
        addResult('Basic Validation', 'error', 'Invalid private key format');
        return;
      }

      addResult('Basic Validation', 'success', 'Credentials format is valid');

      // Test 2: JWT Generation with CoinbaseJWTSigner
      addResult('JWT Generation (CoinbaseJWTSigner)', 'running', 'Testing JWT generation...');
      
      try {
        const jwt1 = await CoinbaseJWTSigner.generateJWT(
          credentials.apiKey,
          credentials.privateKey,
          'GET',
          '/api/v3/brokerage/accounts'
        );
        
        addResult('JWT Generation (CoinbaseJWTSigner)', 'success', 'JWT generated successfully', {
          tokenLength: jwt1.length,
          tokenPreview: jwt1.substring(0, 50) + '...',
          tokenParts: jwt1.split('.').length
        });

        // Test 3: Direct API Call with generated JWT
        addResult('Direct API Call', 'running', 'Making direct API call...');
        
        try {
          const { apiConfig } = await import('../utils/ApiConfig.js');
          const fullUrl = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');
          const response = await fetch(fullUrl, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${jwt1}`,
              'Content-Type': 'application/json'
            }
          });

          const responseText = await response.text();
          
          if (response.ok) {
            addResult('Direct API Call', 'success', `API call successful (${response.status})`, {
              status: response.status,
              statusText: response.statusText,
              responseLength: responseText.length,
              responsePreview: responseText.substring(0, 200) + '...'
            });
          } else {
            addResult('Direct API Call', 'error', `API call failed (${response.status})`, {
              status: response.status,
              statusText: response.statusText,
              response: responseText,
              headers: Object.fromEntries(response.headers.entries())
            });
          }
        } catch (apiError) {
          addResult('Direct API Call', 'error', 'API call threw error', {
            error: apiError.message,
            stack: apiError.stack
          });
        }

      } catch (jwtError) {
        addResult('JWT Generation (CoinbaseJWTSigner)', 'error', 'JWT generation failed', {
          error: jwtError.message,
          stack: jwtError.stack
        });
      }

      // Test 4: JWT Generation with CoinbaseJWTAuth service
      addResult('JWT Generation (CoinbaseJWTAuth)', 'running', 'Testing service JWT generation...');
      
      try {
        const jwt2 = await coinbaseJWTAuth.generateJWT(
          credentials.apiKey,
          credentials.privateKey,
          'GET',
          '/api/v3/brokerage/accounts'
        );
        
        addResult('JWT Generation (CoinbaseJWTAuth)', 'success', 'Service JWT generated successfully', {
          tokenLength: jwt2.length,
          tokenPreview: jwt2.substring(0, 50) + '...',
          tokenParts: jwt2.split('.').length
        });

        // Test 5: Service Integration Test
        addResult('Service Integration Test', 'running', 'Testing service integration...');
        
        try {
          const testResults = await coinbaseJWTAuth.testJWTGeneration(credentials.apiKey, credentials.privateKey);
          
          addResult('Service Integration Test', 'success', 'Service integration test completed', {
            results: testResults
          });
        } catch (serviceError) {
          addResult('Service Integration Test', 'error', 'Service integration failed', {
            error: serviceError.message,
            stack: serviceError.stack
          });
        }

      } catch (serviceJwtError) {
        addResult('JWT Generation (CoinbaseJWTAuth)', 'error', 'Service JWT generation failed', {
          error: serviceJwtError.message,
          stack: serviceJwtError.stack
        });
      }

      // Test 6: Library Availability Check
      addResult('Library Check', 'running', 'Checking available libraries...');
      
      const libraries = {
        jose: false,
        jsonwebtoken: false,
        cryptojs: false
      };

      try {
        await import('jose');
        libraries.jose = true;
      } catch (e) {
        console.log('jose not available:', e.message);
      }

      try {
        await import('jsonwebtoken');
        libraries.jsonwebtoken = true;
      } catch (e) {
        console.log('jsonwebtoken not available:', e.message);
      }

      try {
        await import('crypto-js');
        libraries.cryptojs = true;
      } catch (e) {
        console.log('crypto-js not available:', e.message);
      }

      addResult('Library Check', 'info', 'Library availability checked', libraries);

    } catch (error) {
      addResult('Debug Test', 'error', 'Debug test failed', {
        error: error.message,
        stack: error.stack
      });
    } finally {
      setIsRunning(false);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-600" />;
      case 'running':
        return <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />;
      case 'info':
        return <AlertTriangle className="w-4 h-4 text-yellow-600" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'success':
        return 'border-green-200 bg-green-50';
      case 'error':
        return 'border-red-200 bg-red-50';
      case 'running':
        return 'border-blue-200 bg-blue-50';
      case 'info':
        return 'border-yellow-200 bg-yellow-50';
      default:
        return 'border-gray-200 bg-gray-50';
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-800">
          Coinbase Authentication Debug Test
        </h2>
        <button
          onClick={runDebugTest}
          disabled={isRunning}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center"
        >
          {isRunning ? (
            <>
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              Running...
            </>
          ) : (
            <>
              <Play className="w-4 h-4 mr-2" />
              Run Debug Test
            </>
          )}
        </button>
      </div>

      <div className="space-y-4">
        {testResults.map((result) => (
          <div
            key={result.id}
            className={`border rounded-lg p-4 ${getStatusColor(result.status)}`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center">
                {getStatusIcon(result.status)}
                <h3 className="font-medium ml-2">{result.test}</h3>
              </div>
              <span className="text-xs text-gray-500">{result.timestamp}</span>
            </div>
            
            <p className="text-sm mb-2">{result.message}</p>
            
            {result.details && (
              <div className="bg-gray-100 rounded p-3 text-xs font-mono overflow-auto max-h-40">
                <pre>{JSON.stringify(result.details, null, 2)}</pre>
              </div>
            )}
          </div>
        ))}
      </div>

      {testResults.length === 0 && !isRunning && (
        <div className="text-center text-gray-500 py-8">
          Click "Run Debug Test" to start comprehensive authentication testing
        </div>
      )}
    </div>
  );
};

export default CoinbaseDebugTest;