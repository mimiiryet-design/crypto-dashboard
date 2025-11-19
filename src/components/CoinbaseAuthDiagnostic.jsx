/**
 * Coinbase Authentication Diagnostic Component
 * Comprehensive testing and troubleshooting for Coinbase Advanced Trade API
 */

import React, { useState, useEffect } from 'react';
import { CoinbaseDiagnostic } from '../utils/CoinbaseDiagnostic';
import { KeyConverter } from '../utils/KeyConverter';
import { CoinbaseJWTSigner } from '../utils/CoinbaseJWTSigner';
import { CheckCircle, XCircle, RefreshCw, AlertTriangle, Info, Settings, Key, Zap } from 'lucide-react';

const CoinbaseAuthDiagnostic = () => {
  const [credentials, setCredentials] = useState({
    apiKey: 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc',
    privateKey: `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`
  });
  
  const [diagnosticResult, setDiagnosticResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [activeTab, setActiveTab] = useState('test');
  const [quickTestResult, setQuickTestResult] = useState(null);
  const [isQuickTesting, setIsQuickTesting] = useState(false);

  // Auto-load credentials on component mount
  useEffect(() => {
    // Credentials are already pre-loaded from your file
  }, []);

  const runDiagnostic = async () => {
    setIsRunning(true);
    setDiagnosticResult(null);

    try {
      const diagnostic = new CoinbaseDiagnostic();
      // Override the test credentials with current form values
      diagnostic.testCredentials = {
        apiKeyName: credentials.apiKey.trim(),
        privateKey: credentials.privateKey.trim()
      };
      
      const result = await diagnostic.runDiagnostic();
      setDiagnosticResult(result);
    } catch (error) {
      setDiagnosticResult({
        error: error.message,
        tests: []
      });
    } finally {
      setIsRunning(false);
    }
  };

  const runQuickTest = async () => {
    setIsQuickTesting(true);
    setQuickTestResult(null);

    try {
      const jwt = await CoinbaseJWTSigner.generateJWT(
        credentials.apiKey.trim(),
        credentials.privateKey.trim()
      );

      // Use proxy in development, direct URL in production
      const baseUrl = import.meta.env.DEV 
        ? '/api/coinbase-advanced/api/v3/brokerage'
        : 'https://api.coinbase.com/api/v3/brokerage';
      
      const response = await fetch(`${baseUrl}/accounts`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        }
      });

      const responseText = await response.text();
      
      if (response.ok) {
        const data = JSON.parse(responseText);
        setQuickTestResult({
          success: true,
          status: response.status,
          accounts: data.accounts?.length || 0,
          data: data
        });
      } else {
        setQuickTestResult({
          success: false,
          status: response.status,
          statusText: response.statusText,
          error: responseText
        });
      }
    } catch (error) {
      setQuickTestResult({
        success: false,
        error: error.message
      });
    } finally {
      setIsQuickTesting(false);
    }
  };

  const getStatusIcon = (success) => {
    if (success === null) return <Info className="w-5 h-5 text-gray-500" />;
    return success ? <CheckCircle className="w-5 h-5 text-green-500" /> : <XCircle className="w-5 h-5 text-red-500" />;
  };

  const getStatusColor = (success) => {
    if (success === null) return 'border-gray-200 bg-gray-50';
    return success ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50';
  };

  const renderQuickTest = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{
        padding: '12px',
        background: 'rgba(0, 100, 255, 0.1)',
        border: '1px solid rgba(0, 100, 255, 0.3)',
        borderRadius: '6px'
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
          <Zap style={{ width: '16px', height: '16px', color: '#00aaff', marginTop: '2px' }} />
          <div>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: 'bold', color: '#00aaff' }}>
              Quick Authentication Test
            </h3>
            <p style={{ margin: 0, fontSize: '11px', color: '#aaa' }}>
              This will test your credentials with a simple API call to the accounts endpoint.
            </p>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        <div>
          <label style={{ 
            display: 'block', 
            fontSize: '12px', 
            fontWeight: '500', 
            color: '#ccc', 
            marginBottom: '6px' 
          }}>
            API Key Name
          </label>
          <textarea
            value={credentials.apiKey}
            onChange={(e) => setCredentials(prev => ({ ...prev, apiKey: e.target.value }))}
            style={{
              ...inputStyle,
              height: '60px',
              resize: 'vertical'
            }}
            rows={3}
          />
        </div>

        <div>
          <label style={{ 
            display: 'block', 
            fontSize: '12px', 
            fontWeight: '500', 
            color: '#ccc', 
            marginBottom: '6px' 
          }}>
            Private Key
          </label>
          <textarea
            value={credentials.privateKey}
            onChange={(e) => setCredentials(prev => ({ ...prev, privateKey: e.target.value }))}
            style={{
              ...inputStyle,
              height: '120px',
              resize: 'vertical'
            }}
            rows={6}
          />
        </div>
      </div>

      <button
        onClick={runQuickTest}
        disabled={isQuickTesting}
        style={{
          ...buttonStyle,
          width: '100%',
          opacity: isQuickTesting ? 0.5 : 1
        }}
      >
        {isQuickTesting ? (
          <>
            <RefreshCw style={{ 
              width: '16px', 
              height: '16px',
              animation: 'spin 1s linear infinite'
            }} />
            Testing Authentication...
          </>
        ) : (
          <>
            <Zap style={{ width: '16px', height: '16px' }} />
            Quick Test
          </>
        )}
      </button>

      {quickTestResult && (
        <div style={{
          padding: '12px',
          background: quickTestResult.success ? 'rgba(0, 255, 0, 0.1)' : 'rgba(255, 0, 0, 0.1)',
          border: `1px solid ${quickTestResult.success ? 'rgba(0, 255, 0, 0.3)' : 'rgba(255, 0, 0, 0.3)'}`,
          borderRadius: '6px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px', gap: '8px' }}>
            {getStatusIcon(quickTestResult.success)}
            <h3 style={{ 
              margin: 0, 
              fontSize: '14px', 
              fontWeight: 'bold',
              color: quickTestResult.success ? '#00ff00' : '#ff4444'
            }}>
              {quickTestResult.success ? 'SUCCESS! 🎉' : 'FAILED ❌'}
            </h3>
          </div>

          {quickTestResult.success ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
              <div><strong>Status:</strong> {quickTestResult.status} OK</div>
              <div><strong>Accounts Found:</strong> {quickTestResult.accounts}</div>
              <div style={{ color: '#00ff00', fontWeight: '500' }}>
                ✅ Your Coinbase Advanced Trade API credentials are working correctly!
              </div>
              <div style={{ color: '#00cc00' }}>
                You can now use these credentials in your trading application.
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
              {quickTestResult.status && (
                <div><strong>HTTP Status:</strong> {quickTestResult.status} {quickTestResult.statusText}</div>
              )}
              <div><strong>Error:</strong> {quickTestResult.error}</div>
              <div style={{ color: '#ff4444', fontWeight: '500' }}>
                ❌ Authentication failed. Common causes:
              </div>
              <ul style={{ 
                margin: '8px 0 0 16px', 
                padding: 0, 
                color: '#ff6666',
                listStyle: 'disc'
              }}>
                <li>API key doesn't have required permissions</li>
                <li>Private key format is incorrect</li>
                <li>API key is disabled or expired</li>
                <li>Advanced Trade API is not enabled on your account</li>
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderDiagnostic = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{
        padding: '12px',
        background: 'rgba(255, 165, 0, 0.1)',
        border: '1px solid rgba(255, 165, 0, 0.3)',
        borderRadius: '6px'
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
          <Settings style={{ width: '16px', height: '16px', color: '#ffaa00', marginTop: '2px' }} />
          <div>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: 'bold', color: '#ffaa00' }}>
              Comprehensive Diagnostic
            </h3>
            <p style={{ margin: 0, fontSize: '11px', color: '#aaa' }}>
              This will run multiple tests to identify authentication issues and provide detailed troubleshooting information.
            </p>
          </div>
        </div>
      </div>

      <button
        onClick={runDiagnostic}
        disabled={isRunning}
        style={{
          ...buttonStyle,
          width: '100%',
          background: isRunning ? 'rgba(255, 165, 0, 0.5)' : 'linear-gradient(135deg, #ffaa00, #ff8800)',
          opacity: isRunning ? 0.5 : 1
        }}
      >
        {isRunning ? (
          <>
            <RefreshCw style={{ 
              width: '16px', 
              height: '16px',
              animation: 'spin 1s linear infinite'
            }} />
            Running Diagnostic...
          </>
        ) : (
          <>
            <Settings style={{ width: '16px', height: '16px' }} />
            Run Full Diagnostic
          </>
        )}
      </button>

      {diagnosticResult && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{
            padding: '12px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            borderRadius: '6px'
          }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: 'bold', color: '#ccc' }}>
              Diagnostic Summary
            </h3>
            <div style={{ fontSize: '11px', color: '#aaa' }}>
              Completed at: {new Date(diagnosticResult.timestamp).toLocaleString()}
            </div>
            <div style={{ fontSize: '11px', color: '#aaa' }}>
              Tests run: {diagnosticResult.tests?.length || 0}
            </div>
          </div>

          {diagnosticResult.tests?.map((test, index) => (
            <div key={index} style={{
              padding: '12px',
              background: test.success ? 'rgba(0, 255, 0, 0.1)' : 'rgba(255, 0, 0, 0.1)',
              border: `1px solid ${test.success ? 'rgba(0, 255, 0, 0.3)' : 'rgba(255, 0, 0, 0.3)'}`,
              borderRadius: '6px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
                {getStatusIcon(test.success)}
                <h4 style={{ 
                  margin: 0, 
                  fontSize: '13px', 
                  fontWeight: 'bold',
                  color: test.success ? '#00ff00' : '#ff4444'
                }}>
                  {test.name}
                </h4>
              </div>
              
              <div style={{ fontSize: '12px', marginBottom: '8px', color: '#ccc' }}>
                {test.message}
              </div>
              
              {test.error && (
                <div style={{ fontSize: '11px', color: '#ff6666', marginBottom: '8px' }}>
                  <strong>Error:</strong> {test.error}
                </div>
              )}
              
              {test.details && (
                <details style={{ fontSize: '11px' }}>
                  <summary style={{ 
                    cursor: 'pointer', 
                    color: '#00aaff',
                    marginBottom: '8px'
                  }}>
                    View Details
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
                    {JSON.stringify(test.details, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderTroubleshooting = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{
        padding: '12px',
        background: 'rgba(255, 100, 100, 0.1)',
        border: '1px solid rgba(255, 100, 100, 0.3)',
        borderRadius: '6px'
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
          <AlertTriangle style={{ width: '16px', height: '16px', color: '#ff6666', marginTop: '2px' }} />
          <div>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: 'bold', color: '#ff6666' }}>
              Common Issues & Solutions
            </h3>
            <p style={{ margin: 0, fontSize: '11px', color: '#aaa' }}>
              Based on your error, here are the most likely causes and solutions.
            </p>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{
          padding: '12px',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          borderRadius: '6px'
        }}>
          <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 'bold', color: '#ccc' }}>
            🔑 API Key Issues
          </h4>
          <ul style={{ 
            margin: '0 0 0 16px', 
            padding: 0, 
            fontSize: '11px', 
            color: '#aaa',
            listStyle: 'disc'
          }}>
            <li style={{ marginBottom: '4px' }}>Verify your API key is for Coinbase Advanced Trade (not Coinbase Pro)</li>
            <li style={{ marginBottom: '4px' }}>Check that the API key has "view" and "trade" permissions</li>
            <li style={{ marginBottom: '4px' }}>Ensure the API key is not disabled or expired</li>
            <li style={{ marginBottom: '4px' }}>Confirm you're using the full API key name (organizations/...)</li>
          </ul>
        </div>

        <div style={{
          padding: '12px',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          borderRadius: '6px'
        }}>
          <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 'bold', color: '#ccc' }}>
            🔐 Private Key Issues
          </h4>
          <ul style={{ 
            margin: '0 0 0 16px', 
            padding: 0, 
            fontSize: '11px', 
            color: '#aaa',
            listStyle: 'disc'
          }}>
            <li style={{ marginBottom: '4px' }}>Your key is in EC format - Coinbase may prefer PKCS8 format</li>
            <li style={{ marginBottom: '4px' }}>Ensure the private key includes proper BEGIN/END headers</li>
            <li style={{ marginBottom: '4px' }}>Check that line breaks are preserved in the key</li>
            <li style={{ marginBottom: '4px' }}>Verify the key content is valid base64</li>
          </ul>
        </div>

        <div style={{
          padding: '12px',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          borderRadius: '6px'
        }}>
          <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 'bold', color: '#ccc' }}>
            🏦 Account Issues
          </h4>
          <ul style={{ 
            margin: '0 0 0 16px', 
            padding: 0, 
            fontSize: '11px', 
            color: '#aaa',
            listStyle: 'disc'
          }}>
            <li style={{ marginBottom: '4px' }}>Ensure Coinbase Advanced Trade is enabled on your account</li>
            <li style={{ marginBottom: '4px' }}>Check that your account has completed identity verification</li>
            <li style={{ marginBottom: '4px' }}>Verify you're not in a restricted region</li>
            <li style={{ marginBottom: '4px' }}>Confirm your account has the required trading permissions</li>
          </ul>
        </div>

        <div style={{
          padding: '12px',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          borderRadius: '6px'
        }}>
          <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 'bold', color: '#ccc' }}>
            🔧 Technical Issues
          </h4>
          <ul style={{ 
            margin: '0 0 0 16px', 
            padding: 0, 
            fontSize: '11px', 
            color: '#aaa',
            listStyle: 'disc'
          }}>
            <li style={{ marginBottom: '4px' }}>JWT signature verification might be failing</li>
            <li style={{ marginBottom: '4px' }}>Clock synchronization issues (JWT timestamps)</li>
            <li>Network connectivity or CORS issues</li>
            <li>Browser security policies blocking requests</li>
          </ul>
        </div>

        <div style={{
          padding: '12px',
          background: 'rgba(0, 100, 255, 0.1)',
          border: '1px solid rgba(0, 100, 255, 0.3)',
          borderRadius: '6px'
        }}>
          <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 'bold', color: '#00aaff' }}>
            💡 Next Steps
          </h4>
          <ol style={{ 
            margin: '0 0 0 16px', 
            padding: 0, 
            fontSize: '11px', 
            color: '#aaa',
            listStyle: 'decimal'
          }}>
            <li style={{ marginBottom: '4px' }}>Run the Quick Test first to see if basic authentication works</li>
            <li style={{ marginBottom: '4px' }}>If that fails, run the Full Diagnostic for detailed analysis</li>
            <li style={{ marginBottom: '4px' }}>Check the Coinbase Developer Portal for API key status</li>
            <li style={{ marginBottom: '4px' }}>Try generating a new API key if the current one doesn't work</li>
            <li style={{ marginBottom: '4px' }}>Contact Coinbase support if all troubleshooting steps fail</li>
          </ol>
        </div>
      </div>
    </div>
  );

  // Style definitions
  const tabStyle = (isActive) => ({
    padding: '8px 16px',
    background: isActive ? 'rgba(0,255,0,0.2)' : 'rgba(255,255,255,0.1)',
    border: `1px solid ${isActive ? '#00ff00' : 'rgba(255,255,255,0.3)'}`,
    color: isActive ? '#00ff00' : 'white',
    cursor: 'pointer',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '500',
    transition: 'all 0.3s ease',
    display: 'flex',
    alignItems: 'center',
    gap: '4px'
  });

  const inputStyle = {
    width: '100%',
    padding: '8px',
    borderRadius: '4px',
    border: '1px solid rgba(255,255,255,0.3)',
    background: 'rgba(0,0,0,0.5)',
    color: 'white',
    fontSize: '12px',
    fontFamily: 'monospace'
  };

  const buttonStyle = {
    padding: '10px 20px',
    background: 'linear-gradient(135deg, #00ff00, #00cc00)',
    border: 'none',
    borderRadius: '6px',
    color: 'black',
    fontWeight: 'bold',
    cursor: 'pointer',
    fontSize: '12px',
    transition: 'all 0.3s ease',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    justifyContent: 'center'
  };

  return (
    <>
      <style>
        {`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}
      </style>
      <div
        className="trading-panel"
        style={{
          padding: '16px',
          background: 'linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,30,0.9))',
          color: 'white',
          borderRadius: '12px',
          fontSize: '13px',
          border: '1px solid rgba(255,255,255,0.15)',
          backdropFilter: 'blur(15px)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
          maxWidth: '800px',
          margin: '0 auto'
        }}
      >
      <div style={{ marginBottom: '16px', textAlign: 'center' }}>
        <h2 style={{ 
          margin: '0 0 8px 0', 
          fontSize: '18px', 
          fontWeight: 'bold',
          color: '#00ff00'
        }}>
          🔧 Coinbase Authentication Diagnostic
        </h2>
        <p style={{ 
          margin: 0, 
          fontSize: '12px', 
          color: '#aaa'
        }}>
          Comprehensive testing and troubleshooting for Coinbase Advanced Trade API
        </p>
      </div>

      {/* Tab Navigation */}
      <div style={{ 
        display: 'flex', 
        gap: '8px', 
        marginBottom: '16px',
        justifyContent: 'center'
      }}>
        <button
          onClick={() => setActiveTab('test')}
          style={tabStyle(activeTab === 'test')}
        >
          <Zap className="w-4 h-4" />
          Quick Test
        </button>
        <button
          onClick={() => setActiveTab('diagnostic')}
          style={tabStyle(activeTab === 'diagnostic')}
        >
          <Settings className="w-4 h-4" />
          Full Diagnostic
        </button>
        <button
          onClick={() => setActiveTab('troubleshooting')}
          style={tabStyle(activeTab === 'troubleshooting')}
        >
          <AlertTriangle className="w-4 h-4" />
          Troubleshooting
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'test' && renderQuickTest()}
      {activeTab === 'diagnostic' && renderDiagnostic()}
      {activeTab === 'troubleshooting' && renderTroubleshooting()}
      </div>
    </>
  );
};

export default CoinbaseAuthDiagnostic;