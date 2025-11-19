/**
 * Coinbase Connection Tester Component
 * A React component to test and debug Coinbase API connection
 */

import React, { useState } from 'react';
import { CoinbaseAPITester } from '../utils/CoinbaseAPITester.js';
import { CoinbaseDebugger } from '../utils/CoinbaseDebugger.js';

export function CoinbaseConnectionTester() {
  const [testResults, setTestResults] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTest, setActiveTest] = useState('');

  const runQuickTest = async () => {
    setIsLoading(true);
    setActiveTest('Quick Test');
    try {
      const tester = new CoinbaseAPITester();
      const result = await tester.quickHealthCheck();
      setTestResults({ type: 'quick', result });
    } catch (error) {
      setTestResults({ type: 'quick', result: { success: false, error: error.message } });
    }
    setIsLoading(false);
    setActiveTest('');
  };

  const runFullTest = async () => {
    setIsLoading(true);
    setActiveTest('Full Connection Test');
    try {
      const tester = new CoinbaseAPITester();
      const result = await tester.testConnection();
      setTestResults({ type: 'full', result });
    } catch (error) {
      setTestResults({ type: 'full', result: { success: false, error: error.message } });
    }
    setIsLoading(false);
    setActiveTest('');
  };

  const runEndpointTests = async () => {
    setIsLoading(true);
    setActiveTest('Endpoint Tests');
    try {
      const tester = new CoinbaseAPITester();
      const result = await tester.testMultipleEndpoints();
      setTestResults({ type: 'endpoints', result });
    } catch (error) {
      setTestResults({ type: 'endpoints', result: { success: false, error: error.message } });
    }
    setIsLoading(false);
    setActiveTest('');
  };

  const runDiagnosticReport = async () => {
    setIsLoading(true);
    setActiveTest('Diagnostic Report');
    try {
      const tester = new CoinbaseAPITester();
      const result = await tester.generateDiagnosticReport();
      setTestResults({ type: 'diagnostic', result });
    } catch (error) {
      setTestResults({ type: 'diagnostic', result: { success: false, error: error.message } });
    }
    setIsLoading(false);
    setActiveTest('');
  };

  const renderResults = () => {
    if (!testResults) return null;

    const { type, result } = testResults;

    return (
      <div className="mt-6 p-4 bg-gray-50 rounded-lg">
        <h3 className="text-lg font-semibold mb-3">Test Results</h3>
        
        {type === 'quick' && (
          <div>
            <div className={`p-3 rounded ${result.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
              <div className="font-medium">
                {result.success ? '✅ Quick Test Passed' : '❌ Quick Test Failed'}
              </div>
              <div className="text-sm mt-1">{result.message}</div>
            </div>
            
            {result.success && (
              <div className="mt-3 text-sm">
                <div>Proxy Working: {result.proxyWorking ? '✅' : '❌'}</div>
                <div>JWT Working: {result.jwtWorking ? '✅' : '❌'}</div>
                <div>Auth Working: {result.authWorking ? '✅' : '❌'}</div>
              </div>
            )}
            
            {result.troubleshooting && (
              <div className="mt-3">
                <div className="font-medium text-sm">Troubleshooting Steps:</div>
                <ul className="text-sm mt-1 list-disc list-inside">
                  {result.troubleshooting.map((step, index) => (
                    <li key={index}>{step}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {type === 'full' && (
          <div>
            <div className={`p-3 rounded ${result.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
              <div className="font-medium">
                {result.success ? '✅ Connection Test Passed' : '❌ Connection Test Failed'}
              </div>
              <div className="text-sm mt-1">{result.message}</div>
            </div>
            
            {result.success && result.accountCount !== undefined && (
              <div className="mt-3 text-sm">
                <div>Accounts Found: {result.accountCount}</div>
                <div>Status: {result.status}</div>
              </div>
            )}
            
            {result.error && (
              <div className="mt-3 p-2 bg-red-50 rounded text-sm">
                <div className="font-medium">Error Details:</div>
                <div>{result.error}</div>
              </div>
            )}
          </div>
        )}

        {type === 'endpoints' && (
          <div>
            <div className="font-medium mb-2">
              Endpoint Test Results: {result.filter(r => r.success).length}/{result.length} successful
            </div>
            <div className="space-y-2">
              {result.map((test, index) => (
                <div key={index} className={`p-2 rounded text-sm ${test.success ? 'bg-green-50' : 'bg-red-50'}`}>
                  <div className="font-medium">
                    {test.success ? '✅' : '❌'} {test.endpoint}
                  </div>
                  <div>Status: {test.status || test.error}</div>
                  {test.environment && <div>Environment: {test.environment}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {type === 'diagnostic' && (
          <div>
            <div className="font-medium mb-2">Comprehensive Diagnostic Report</div>
            <div className="text-sm space-y-2">
              <div>Environment: {result.environment?.isDevelopment ? 'Development' : 'Production'}</div>
              <div>Base URL: {result.environment?.baseUrl}</div>
              
              {result.tests?.healthCheck && (
                <div className={`p-2 rounded ${result.tests.healthCheck.success ? 'bg-green-50' : 'bg-red-50'}`}>
                  Health Check: {result.tests.healthCheck.success ? '✅ Pass' : '❌ Fail'}
                </div>
              )}
              
              {result.tests?.connection && (
                <div className={`p-2 rounded ${result.tests.connection.success ? 'bg-green-50' : 'bg-red-50'}`}>
                  Connection: {result.tests.connection.success ? '✅ Pass' : '❌ Fail'}
                  {result.tests.connection.accountCount !== undefined && (
                    <span> ({result.tests.connection.accountCount} accounts)</span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-4">
          <button
            onClick={() => setTestResults(null)}
            className="px-3 py-1 bg-gray-200 text-gray-700 rounded text-sm hover:bg-gray-300"
          >
            Clear Results
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow-lg">
      <h2 className="text-xl font-bold mb-4">Coinbase API Connection Tester</h2>
      
      <div className="grid grid-cols-2 gap-4 mb-6">
        <button
          onClick={runQuickTest}
          disabled={isLoading}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
        >
          {isLoading && activeTest === 'Quick Test' ? 'Running...' : 'Quick Test'}
        </button>
        
        <button
          onClick={runFullTest}
          disabled={isLoading}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
        >
          {isLoading && activeTest === 'Full Connection Test' ? 'Running...' : 'Full Test'}
        </button>
        
        <button
          onClick={runEndpointTests}
          disabled={isLoading}
          className="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600 disabled:opacity-50"
        >
          {isLoading && activeTest === 'Endpoint Tests' ? 'Running...' : 'Test Endpoints'}
        </button>
        
        <button
          onClick={runDiagnosticReport}
          disabled={isLoading}
          className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 disabled:opacity-50"
        >
          {isLoading && activeTest === 'Diagnostic Report' ? 'Running...' : 'Full Diagnostic'}
        </button>
      </div>

      {isLoading && (
        <div className="text-center py-4">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <div className="mt-2 text-sm text-gray-600">Running {activeTest}...</div>
        </div>
      )}

      {renderResults()}

      <div className="mt-6 p-4 bg-blue-50 rounded-lg">
        <h3 className="font-medium text-blue-800 mb-2">Instructions:</h3>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>• <strong>Quick Test:</strong> Fast health check of proxy and authentication</li>
          <li>• <strong>Full Test:</strong> Complete connection test with account data</li>
          <li>• <strong>Test Endpoints:</strong> Test multiple API endpoints</li>
          <li>• <strong>Full Diagnostic:</strong> Comprehensive report with all tests</li>
        </ul>
        
        <div className="mt-3 text-sm text-blue-600">
          <strong>Note:</strong> Make sure your development server is running (npm run dev) for the proxy to work correctly.
        </div>
      </div>
    </div>
  );
}