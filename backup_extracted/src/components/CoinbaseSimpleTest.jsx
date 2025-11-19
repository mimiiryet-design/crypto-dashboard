/**
 * Simple Coinbase Test - Minimal test to isolate issues
 */

import React, { useState } from 'react';
import { Play, CheckCircle, XCircle, RefreshCw } from 'lucide-react';

const CoinbaseSimpleTest = () => {
  const [result, setResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);

  const credentials = {
    apiKey: 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc',
    privateKey: `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`
  };

  const runSimpleTest = async () => {
    setIsRunning(true);
    setResult(null);

    try {
      console.log('🔍 Starting simple Coinbase test...');

      // Step 1: Test jose library import
      console.log('📦 Testing jose library import...');
      const { SignJWT, importPKCS8 } = await import('jose');
      console.log('✅ jose library imported successfully');

      // Step 2: Test private key import
      console.log('🔑 Testing private key import...');
      const privateKey = await importPKCS8(credentials.privateKey, 'ES256');
      console.log('✅ Private key imported successfully');

      // Step 3: Test JWT generation
      console.log('🎫 Testing JWT generation...');
      const now = Math.floor(Date.now() / 1000);
      const payload = {
        iss: 'cdp',
        nbf: now,
        exp: now + 120,
        sub: credentials.apiKey,
        uri: 'GET /api/v3/brokerage/accounts'
      };

      const jwt = await new SignJWT(payload)
        .setProtectedHeader({ 
          alg: 'ES256', 
          kid: credentials.apiKey,
          typ: 'JWT'
        })
        .sign(privateKey);

      console.log('✅ JWT generated successfully');
      console.log('JWT length:', jwt.length);
      console.log('JWT parts:', jwt.split('.').length);

      // Step 4: Test API call with CORS handling
      console.log('🌐 Testing API call...');
      
      // Use centralized API configuration
      const { apiConfig } = await import('../utils/ApiConfig.js');
      const endpoints = [
        apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts'),
        apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/time'),
        apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/products')
      ];

      let apiResult = null;
      let apiError = null;

      for (const endpoint of endpoints) {
        try {
          console.log(`Trying endpoint: ${endpoint}`);
          
          const response = await fetch(endpoint, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${jwt}`,
              'Content-Type': 'application/json'
            }
          });

          const responseText = await response.text();
          console.log(`Response status: ${response.status}`);
          console.log(`Response: ${responseText.substring(0, 200)}...`);

          if (response.ok) {
            apiResult = {
              endpoint,
              status: response.status,
              response: responseText
            };
            break;
          } else {
            apiError = {
              endpoint,
              status: response.status,
              statusText: response.statusText,
              response: responseText
            };
          }
        } catch (fetchError) {
          console.log(`Fetch error for ${endpoint}:`, fetchError.message);
          apiError = {
            endpoint,
            error: fetchError.message,
            type: 'fetch_error'
          };
        }
      }

      if (apiResult) {
        setResult({
          success: true,
          message: 'All tests passed! API call successful.',
          details: {
            jwtGenerated: true,
            jwtLength: jwt.length,
            jwtParts: jwt.split('.').length,
            jwtPreview: jwt.substring(0, 50) + '...',
            apiResult
          }
        });
      } else {
        setResult({
          success: false,
          message: 'JWT generation succeeded but API calls failed',
          details: {
            jwtGenerated: true,
            jwtLength: jwt.length,
            jwtParts: jwt.split('.').length,
            jwtPreview: jwt.substring(0, 50) + '...',
            apiError
          }
        });
      }

    } catch (error) {
      console.error('❌ Simple test failed:', error);
      setResult({
        success: false,
        message: 'Test failed',
        error: error.message,
        details: {
          errorType: error.constructor.name,
          stack: error.stack
        }
      });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-800">
          Simple Coinbase Test
        </h2>
        <button
          onClick={runSimpleTest}
          disabled={isRunning}
          className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 disabled:opacity-50 flex items-center"
        >
          {isRunning ? (
            <>
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              Testing...
            </>
          ) : (
            <>
              <Play className="w-4 h-4 mr-2" />
              Run Simple Test
            </>
          )}
        </button>
      </div>

      <div className="mb-4 text-sm text-gray-600">
        <p>This test will:</p>
        <ul className="list-disc list-inside mt-2 space-y-1">
          <li>Import the jose library</li>
          <li>Import your PKCS#8 private key</li>
          <li>Generate a JWT token</li>
          <li>Try multiple API endpoints</li>
        </ul>
      </div>

      {result && (
        <div className={`border rounded-lg p-4 ${
          result.success 
            ? 'border-green-200 bg-green-50' 
            : 'border-red-200 bg-red-50'
        }`}>
          <div className="flex items-center mb-3">
            {result.success ? (
              <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
            ) : (
              <XCircle className="w-5 h-5 text-red-600 mr-2" />
            )}
            <h3 className={`font-medium ${
              result.success ? 'text-green-800' : 'text-red-800'
            }`}>
              {result.message}
            </h3>
          </div>

          {result.error && (
            <div className="mb-3">
              <p className="text-red-700 font-medium">Error:</p>
              <p className="text-red-600 text-sm font-mono">{result.error}</p>
            </div>
          )}

          {result.details && (
            <div className="space-y-2">
              <p className="font-medium text-gray-700">Details:</p>
              <div className="bg-gray-100 rounded p-3 text-sm font-mono max-h-60 overflow-auto">
                <pre>{JSON.stringify(result.details, null, 2)}</pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CoinbaseSimpleTest;