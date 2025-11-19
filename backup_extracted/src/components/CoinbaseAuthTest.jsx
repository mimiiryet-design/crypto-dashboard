/**
 * Simple Coinbase Authentication Test Component
 * Tests the updated PKCS#8 private key authentication
 */

import React, { useState } from 'react';
import { Play, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { CoinbaseJWTSigner } from '../utils/CoinbaseJWTSigner';

const CoinbaseAuthTest = () => {
  const [testResult, setTestResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);

  // Your credentials with the correct PKCS#8 format
  const credentials = {
    apiKey: 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc',
    privateKey: `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`
  };

  const runAuthTest = async () => {
    setIsRunning(true);
    setTestResult(null);

    try {
      console.log('🔍 Testing Coinbase Authentication with PKCS#8 Private Key');
      
      // Step 1: Test JWT Generation
      console.log('📝 Step 1: Generating JWT...');
      const jwt = await CoinbaseJWTSigner.generateJWT(
        credentials.apiKey,
        credentials.privateKey,
        'GET',
        '/api/v3/brokerage/accounts'
      );

      if (!jwt) {
        throw new Error('JWT generation returned null');
      }

      console.log('✅ JWT generated successfully');
      console.log('JWT Preview:', jwt.substring(0, 50) + '...');

      // Step 2: Test API Call
      console.log('🌐 Step 2: Making API call...');
      const { apiConfig } = await import('../utils/ApiConfig.js');
      const fullUrl = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');
      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        }
      });

      const responseText = await response.text();
      console.log('📊 Response Status:', response.status);
      console.log('📊 Response:', responseText.substring(0, 200) + '...');

      if (response.ok) {
        const data = JSON.parse(responseText);
        setTestResult({
          success: true,
          message: 'Authentication successful!',
          details: {
            status: response.status,
            accountsFound: data.accounts?.length || 0,
            jwtPreview: jwt.substring(0, 50) + '...',
            responsePreview: responseText.substring(0, 200) + '...'
          }
        });
      } else {
        setTestResult({
          success: false,
          message: `API call failed with status ${response.status}`,
          details: {
            status: response.status,
            statusText: response.statusText,
            response: responseText,
            jwtPreview: jwt.substring(0, 50) + '...'
          }
        });
      }
    } catch (error) {
      console.error('❌ Test failed:', error);
      setTestResult({
        success: false,
        message: 'Test failed with error',
        error: error.message,
        details: {
          errorType: error.constructor.name,
          stack: error.stack?.substring(0, 300) + '...'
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
          Coinbase PKCS#8 Authentication Test
        </h2>
        <button
          onClick={runAuthTest}
          disabled={isRunning}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center"
        >
          {isRunning ? (
            <>
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              Testing...
            </>
          ) : (
            <>
              <Play className="w-4 h-4 mr-2" />
              Run Test
            </>
          )}
        </button>
      </div>

      <div className="mb-4">
        <h3 className="font-medium text-gray-700 mb-2">Test Details:</h3>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>• Using PKCS#8 Private Key format (-----BEGIN PRIVATE KEY-----)</li>
          <li>• Testing JWT generation with jose library</li>
          <li>• Making authenticated API call to /api/v3/brokerage/accounts</li>
          <li>• API Key: {credentials.apiKey.substring(0, 50)}...</li>
        </ul>
      </div>

      {testResult && (
        <div className={`border rounded-lg p-4 ${
          testResult.success 
            ? 'border-green-200 bg-green-50' 
            : 'border-red-200 bg-red-50'
        }`}>
          <div className="flex items-center mb-3">
            {testResult.success ? (
              <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
            ) : (
              <XCircle className="w-5 h-5 text-red-600 mr-2" />
            )}
            <h3 className={`font-medium ${
              testResult.success ? 'text-green-800' : 'text-red-800'
            }`}>
              {testResult.message}
            </h3>
          </div>

          {testResult.error && (
            <div className="mb-3">
              <p className="text-red-700 font-medium">Error:</p>
              <p className="text-red-600 text-sm font-mono">{testResult.error}</p>
            </div>
          )}

          {testResult.details && (
            <div className="space-y-2">
              <p className="font-medium text-gray-700">Details:</p>
              <div className="bg-gray-100 rounded p-3 text-sm font-mono">
                <pre>{JSON.stringify(testResult.details, null, 2)}</pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CoinbaseAuthTest;