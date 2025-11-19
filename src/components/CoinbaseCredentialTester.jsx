/**
 * Coinbase Credential Tester Component
 * Simple UI to test API credentials
 */

import React, { useState } from 'react';
import { CoinbaseCredentialTest } from '../utils/CoinbaseCredentialTest';
import { CheckCircle, XCircle, RefreshCw, AlertTriangle } from 'lucide-react';

const CoinbaseCredentialTester = () => {
  const [credentials, setCredentials] = useState({
    apiKey: '',
    privateKey: ''
  });
  const [testResult, setTestResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleTest = async () => {
    if (!credentials.apiKey.trim() || !credentials.privateKey.trim()) {
      alert('Please enter both API Key and Private Key');
      return;
    }

    setIsLoading(true);
    setTestResult(null);

    try {
      const tester = new CoinbaseCredentialTest();
      const result = await tester.testCredentials(credentials.apiKey.trim(), credentials.privateKey.trim());
      setTestResult(result);
    } catch (error) {
      setTestResult({
        success: false,
        error: error.message,
        method: 'unknown'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadFromFile = () => {
    // Pre-fill with your credentials for testing
    setCredentials({
      apiKey: 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc',
      privateKey: '-----BEGIN PRIVATE KEY-----\nMIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS\nmsMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp\noE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga\n-----END PRIVATE KEY-----'
    });
  };

  const getStatusIcon = () => {
    if (isLoading) return <RefreshCw className="w-5 h-5 text-blue-500 animate-spin" />;
    if (!testResult) return null;
    if (testResult.success) return <CheckCircle className="w-5 h-5 text-green-500" />;
    return <XCircle className="w-5 h-5 text-red-500" />;
  };

  const getStatusColor = () => {
    if (isLoading) return 'border-blue-200 bg-blue-50';
    if (!testResult) return 'border-gray-200 bg-gray-50';
    if (testResult.success) return 'border-green-200 bg-green-50';
    return 'border-red-200 bg-red-50';
  };

  return (
    <div className="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold mb-6 text-center">Coinbase Credential Tester</h2>
      
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            API Key Name
          </label>
          <textarea
            value={credentials.apiKey}
            onChange={(e) => setCredentials(prev => ({ ...prev, apiKey: e.target.value }))}
            placeholder="organizations/your-org-id/apiKeys/your-key-id"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={2}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Private Key
          </label>
          <textarea
            value={credentials.privateKey}
            onChange={(e) => setCredentials(prev => ({ ...prev, privateKey: e.target.value }))}
            placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
            rows={6}
          />
        </div>

        <div className="flex space-x-3">
          <button
            onClick={handleTest}
            disabled={isLoading}
            className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center"
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Testing...
              </>
            ) : (
              'Test Credentials'
            )}
          </button>
          
          <button
            onClick={loadFromFile}
            className="bg-gray-600 text-white py-2 px-4 rounded-md hover:bg-gray-700"
          >
            Load My Credentials
          </button>
        </div>

        {testResult && (
          <div className={`p-4 rounded-md border-2 ${getStatusColor()}`}>
            <div className="flex items-center mb-3">
              {getStatusIcon()}
              <h3 className="ml-2 text-lg font-semibold">
                Test Result: {testResult.success ? 'SUCCESS' : 'FAILED'}
              </h3>
            </div>

            <div className="space-y-2 text-sm">
              <div><strong>Method:</strong> {testResult.method}</div>
              
              {testResult.success ? (
                <>
                  <div><strong>Accounts Found:</strong> {testResult.accounts}</div>
                  <div className="text-green-700">
                    ✅ Your credentials are working correctly!
                  </div>
                </>
              ) : (
                <>
                  {testResult.status && (
                    <div><strong>HTTP Status:</strong> {testResult.status}</div>
                  )}
                  <div><strong>Error:</strong> {testResult.error}</div>
                  <div className="text-red-700">
                    ❌ Authentication failed. Check your credentials.
                  </div>
                </>
              )}
            </div>

            {testResult.success && testResult.data && (
              <details className="mt-3">
                <summary className="cursor-pointer text-blue-600 hover:text-blue-800">
                  View Raw Response
                </summary>
                <pre className="mt-2 p-2 bg-gray-100 rounded text-xs overflow-auto">
                  {JSON.stringify(testResult.data, null, 2)}
                </pre>
              </details>
            )}
          </div>
        )}

        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
          <div className="flex items-start">
            <AlertTriangle className="w-5 h-5 text-yellow-600 mt-0.5 mr-2" />
            <div className="text-sm text-yellow-800">
              <strong>Troubleshooting Tips:</strong>
              <ul className="mt-2 list-disc list-inside space-y-1">
                <li>Make sure your API key has the correct permissions</li>
                <li>Verify the private key format includes proper line breaks</li>
                <li>Check that your Coinbase Advanced Trade API is enabled</li>
                <li>Ensure you're using the correct API key (not Coinbase Pro)</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CoinbaseCredentialTester;