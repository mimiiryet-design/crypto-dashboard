/**
 * Coinbase API Test Component
 * Test your Coinbase Advanced Trade API credentials
 */

import React, { useState } from 'react';
import { CoinbaseJWTSigner } from '../utils/CoinbaseJWTSigner.js';
import { CoinbaseAdvancedTradeService } from '../services/CoinbaseAdvancedTradeService.js';
import { CoinbaseDebugger } from '../utils/CoinbaseDebugger.js';

export function CoinbaseApiTest() {
  const [credentials, setCredentials] = useState({
    apiKeyName: '',
    privateKey: ''
  });
  const [testResults, setTestResults] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Pre-fill with your credentials for testing
  const loadYourCredentials = () => {
    setCredentials({
      apiKeyName: 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc',
      privateKey: `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`
    });
  };

  const testJWTGeneration = async () => {
    setIsLoading(true);
    setTestResults(null);

    try {
      console.log('Testing JWT generation...');
      
      // Test 1: Validate private key format
      const validation = CoinbaseJWTSigner.validatePrivateKey(credentials.privateKey);
      console.log('Private key validation:', validation);

      // Test 2: Generate JWT and test API call
      const jwtResult = await CoinbaseJWTSigner.testCredentials(
        credentials.apiKeyName,
        credentials.privateKey
      );
      console.log('JWT test result:', jwtResult);

      // Test 3: Test with service class
      const service = new CoinbaseAdvancedTradeService();
      const serviceResult = await service.initialize(
        credentials.apiKeyName,
        credentials.privateKey
      );
      console.log('Service test result:', serviceResult);

      setTestResults({
        validation,
        jwtTest: jwtResult,
        serviceTest: serviceResult,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Test failed:', error);
      setTestResults({
        error: error.message,
        timestamp: new Date().toISOString()
      });
    } finally {
      setIsLoading(false);
    }
  };

  const testDirectApiCall = async () => {
    setIsLoading(true);
    
    try {
      console.log('Testing direct API call...');
      
      // Generate JWT
      const jwt = await CoinbaseJWTSigner.generateJWT(
        credentials.apiKeyName,
        credentials.privateKey,
        'GET',
        '/api/v3/brokerage/accounts'
      );

      console.log('Generated JWT:', jwt);

      // Make API call using proper endpoint
      const { apiConfig } = await import('../utils/ApiConfig.js');
      const fullUrl = apiConfig.getCoinbaseAdvancedUrl('/api/v3/brokerage/accounts');
      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('Response status:', response.status);
      console.log('Response headers:', Object.fromEntries(response.headers.entries()));

      const responseText = await response.text();
      console.log('Response text:', responseText);

      let result;
      if (response.ok) {
        try {
          const data = JSON.parse(responseText);
          result = {
            success: true,
            status: response.status,
            data: data,
            accounts: data.accounts?.length || 0
          };
        } catch (parseError) {
          result = {
            success: true,
            status: response.status,
            rawResponse: responseText,
            parseError: parseError.message
          };
        }
      } else {
        result = {
          success: false,
          status: response.status,
          statusText: response.statusText,
          error: responseText
        };
      }

      setTestResults({
        directApiCall: result,
        jwt: jwt,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Direct API call failed:', error);
      setTestResults({
        error: error.message,
        timestamp: new Date().toISOString()
      });
    } finally {
      setIsLoading(false);
    }
  };

  const runComprehensiveDebug = async () => {
    setIsLoading(true);
    
    try {
      console.log('Running comprehensive debug...');
      
      const coinbaseDebugger = new CoinbaseDebugger();
      const report = await coinbaseDebugger.generateDebugReport();
      
      setTestResults({
        comprehensiveDebug: report,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Comprehensive debug failed:', error);
      setTestResults({
        error: error.message,
        timestamp: new Date().toISOString()
      });
    } finally {
      setIsLoading(false);
    }
  };

  const runQuickTest = async () => {
    setIsLoading(true);
    
    try {
      const coinbaseDebugger = new CoinbaseDebugger();
      const result = await coinbaseDebugger.quickTest();
      
      setTestResults({
        quickTest: result,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Quick test failed:', error);
      setTestResults({
        error: error.message,
        timestamp: new Date().toISOString()
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow-lg max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">Coinbase API Test</h2>
      
      {/* Credentials Input */}
      <div className="mb-6">
        <div className="mb-4">
          <button
            onClick={loadYourCredentials}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Load Your Credentials
          </button>
        </div>
        
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            API Key Name:
          </label>
          <input
            type="text"
            value={credentials.apiKeyName}
            onChange={(e) => setCredentials(prev => ({ ...prev, apiKeyName: e.target.value }))}
            className="w-full p-2 border border-gray-300 rounded text-sm"
            placeholder="organizations/.../apiKeys/..."
          />
        </div>
        
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Private Key:
          </label>
          <textarea
            value={credentials.privateKey}
            onChange={(e) => setCredentials(prev => ({ ...prev, privateKey: e.target.value }))}
            className="w-full p-2 border border-gray-300 rounded text-sm font-mono"
            rows="8"
            placeholder="-----BEGIN PRIVATE KEY-----..."
          />
        </div>
      </div>

      {/* Test Buttons */}
      <div className="mb-6 space-x-4 space-y-2">
        <button
          onClick={testJWTGeneration}
          disabled={isLoading || !credentials.apiKeyName || !credentials.privateKey}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-400"
        >
          {isLoading ? 'Testing...' : 'Test JWT & Service'}
        </button>
        
        <button
          onClick={testDirectApiCall}
          disabled={isLoading || !credentials.apiKeyName || !credentials.privateKey}
          className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 disabled:bg-gray-400"
        >
          {isLoading ? 'Testing...' : 'Test Direct API Call'}
        </button>

        <button
          onClick={runQuickTest}
          disabled={isLoading}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-400"
        >
          {isLoading ? 'Testing...' : 'Quick Test (Your Creds)'}
        </button>
        
        <button
          onClick={runComprehensiveDebug}
          disabled={isLoading}
          className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 disabled:bg-gray-400"
        >
          {isLoading ? 'Testing...' : 'Full Debug Report'}
        </button>
      </div>

      {/* Results */}
      {testResults && (
        <div className="bg-gray-50 p-4 rounded-lg">
          <h3 className="text-lg font-semibold mb-3">Test Results:</h3>
          <pre className="text-sm bg-white p-3 rounded border overflow-auto max-h-96">
            {JSON.stringify(testResults, null, 2)}
          </pre>
        </div>
      )}

      {/* Instructions */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg">
        <h3 className="text-lg font-semibold mb-2 text-blue-800">Instructions:</h3>
        <ol className="list-decimal list-inside text-sm text-blue-700 space-y-1">
          <li>Click "Load Your Credentials" to pre-fill with your API key</li>
          <li>Click "Test JWT & Service" to test the full authentication flow</li>
          <li>Click "Test Direct API Call" to test a direct API call</li>
          <li>Check the browser console for detailed logs</li>
          <li>Review the results to identify any authentication issues</li>
        </ol>
      </div>
    </div>
  );
}

export default CoinbaseApiTest;