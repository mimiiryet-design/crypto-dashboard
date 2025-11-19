/**
 * Proxy Diagnostic Component
 * Tests if the Vite proxy configuration is working correctly
 */

import React, { useState } from 'react';
import { CheckCircle, XCircle, RefreshCw, AlertTriangle, Info } from 'lucide-react';
import { ProxyTest } from '../utils/ProxyTest';

const ProxyDiagnostic = () => {
  const [testResults, setTestResults] = useState(null);
  const [isRunning, setIsRunning] = useState(false);

  const runProxyTests = async () => {
    setIsRunning(true);
    setTestResults(null);

    try {
      const results = await ProxyTest.runAllTests();
      setTestResults(results);
    } catch (error) {
      setTestResults({
        error: error.message,
        tests: []
      });
    } finally {
      setIsRunning(false);
    }
  };

  const getStatusIcon = (success) => {
    if (success === null) return <Info className="w-5 h-5 text-gray-500" />;
    return success ? <CheckCircle className="w-5 h-5 text-green-500" /> : <XCircle className="w-5 h-5 text-red-500" />;
  };

  const buttonStyle = {
    background: 'linear-gradient(135deg, #00aaff, #0088cc)',
    border: 'none',
    borderRadius: '6px',
    color: 'white',
    padding: '8px 16px',
    fontSize: '12px',
    fontWeight: '500',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    transition: 'all 0.2s ease'
  };

  return (
    <div style={{
      background: 'rgba(255,255,255,0.05)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '8px',
      padding: '16px',
      marginBottom: '16px'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '16px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertTriangle size={20} color="#00aaff" />
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#ccc' }}>
            Proxy Diagnostic
          </h3>
        </div>
        <button
          onClick={runProxyTests}
          disabled={isRunning}
          style={{
            ...buttonStyle,
            opacity: isRunning ? 0.5 : 1,
            cursor: isRunning ? 'not-allowed' : 'pointer'
          }}
        >
          {isRunning ? (
            <>
              <RefreshCw style={{ 
                width: '16px', 
                height: '16px',
                animation: 'spin 1s linear infinite'
              }} />
              Testing Proxies...
            </>
          ) : (
            <>
              <AlertTriangle style={{ width: '16px', height: '16px' }} />
              Test Proxy Configuration
            </>
          )}
        </button>
      </div>

      <div style={{
        background: 'rgba(0, 100, 255, 0.1)',
        border: '1px solid rgba(0, 100, 255, 0.3)',
        borderRadius: '6px',
        padding: '12px',
        marginBottom: '16px',
        fontSize: '12px',
        color: '#aaa'
      }}>
        <strong style={{ color: '#00aaff' }}>What this tests:</strong><br />
        • Vite proxy configuration for Coinbase APIs<br />
        • Network connectivity through proxy<br />
        • CORS handling by the development server<br />
        • Public endpoint accessibility
      </div>

      {testResults && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{
            padding: '12px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            borderRadius: '6px'
          }}>
            <h4 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: 'bold', color: '#ccc' }}>
              Test Results
            </h4>
            <div style={{ fontSize: '11px', color: '#aaa' }}>
              Completed at: {new Date(testResults.timestamp).toLocaleString()}
            </div>
            <div style={{ fontSize: '11px', color: '#aaa' }}>
              Tests run: {testResults.tests?.length || 0}
            </div>
          </div>

          {testResults.tests?.map((test, index) => (
            <div key={index} style={{
              padding: '12px',
              background: test.success ? 'rgba(0, 255, 0, 0.1)' : 'rgba(255, 0, 0, 0.1)',
              border: `1px solid ${test.success ? 'rgba(0, 255, 0, 0.3)' : 'rgba(255, 0, 0, 0.3)'}`,
              borderRadius: '6px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
                {getStatusIcon(test.success)}
                <h5 style={{ 
                  margin: 0, 
                  fontSize: '13px', 
                  fontWeight: 'bold',
                  color: test.success ? '#00ff00' : '#ff4444'
                }}>
                  {test.name}
                </h5>
              </div>
              
              <div style={{ fontSize: '12px', marginBottom: '8px', color: '#ccc' }}>
                {test.message}
              </div>
              
              {test.error && (
                <div style={{ fontSize: '11px', color: '#ff6666', marginBottom: '8px' }}>
                  <strong>Error:</strong> {test.error}
                </div>
              )}
              
              {test.success && test.productsFound !== undefined && (
                <div style={{ fontSize: '11px', color: '#00ff00', marginBottom: '8px' }}>
                  <strong>Products found:</strong> {test.productsFound}
                </div>
              )}

              {test.status && (
                <div style={{ fontSize: '11px', color: '#aaa', marginBottom: '8px' }}>
                  <strong>HTTP Status:</strong> {test.status}
                </div>
              )}
              
              {test.sampleProducts && test.sampleProducts.length > 0 && (
                <details style={{ fontSize: '11px' }}>
                  <summary style={{ 
                    cursor: 'pointer', 
                    color: '#00aaff',
                    marginBottom: '8px'
                  }}>
                    View Sample Data
                  </summary>
                  <pre style={{ 
                    marginTop: '8px', 
                    padding: '8px', 
                    background: 'rgba(0, 0, 0, 0.3)', 
                    borderRadius: '4px',
                    fontSize: '10px',
                    overflow: 'auto',
                    color: '#ddd'
                  }}>
                    {JSON.stringify(test.sampleProducts, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          ))}

          {testResults.error && (
            <div style={{
              padding: '12px',
              background: 'rgba(255, 0, 0, 0.1)',
              border: '1px solid rgba(255, 0, 0, 0.3)',
              borderRadius: '6px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
                <XCircle className="w-5 h-5 text-red-500" />
                <h5 style={{ margin: 0, fontSize: '13px', fontWeight: 'bold', color: '#ff4444' }}>
                  Test Failed
                </h5>
              </div>
              <div style={{ fontSize: '12px', color: '#ff6666' }}>
                {testResults.error}
              </div>
            </div>
          )}
        </div>
      )}

      <div style={{
        background: 'rgba(255, 165, 0, 0.1)',
        border: '1px solid rgba(255, 165, 0, 0.3)',
        borderRadius: '6px',
        padding: '12px',
        marginTop: '16px',
        fontSize: '11px',
        color: '#ffaa00'
      }}>
        <strong>Troubleshooting:</strong><br />
        • If proxy tests fail, make sure the development server is running with <code>npm run dev</code><br />
        • Check that you're accessing the app via localhost (not 127.0.0.1)<br />
        • Verify the Vite proxy configuration in vite.config.js<br />
        • Network errors usually indicate CORS issues that the proxy should resolve
      </div>
    </div>
  );
};

export default ProxyDiagnostic;