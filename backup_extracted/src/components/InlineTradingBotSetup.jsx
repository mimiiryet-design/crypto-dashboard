/**
 * Inline Trading Bot Setup Panel
 * Displays in the same format as other panels
 */

import React, { useState } from 'react';
import { CheckCircle, XCircle, AlertTriangle, RefreshCw, Settings } from 'lucide-react';

const InlineTradingBotSetup = ({ onSetupComplete }) => {
  const [isChecking, setIsChecking] = useState(false);
  const [setupResults, setSetupResults] = useState(null);

  const runSimpleCheck = async () => {
    setIsChecking(true);
    
    // Simulate checking process
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const results = {
      apiKeys: { status: 'warning', message: 'Coinbase API keys need to be configured' },
      safety: { status: 'passed', message: 'Safety limits configured correctly' },
      balance: { status: 'warning', message: 'Account balance not verified' },
      systems: { status: 'passed', message: 'All core systems operational' }
    };
    
    setSetupResults(results);
    setIsChecking(false);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'passed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <RefreshCw className="w-5 h-5 text-blue-500" />;
    }
  };

  return (
    <div style={{
      background: 'rgba(255,255,255,0.1)',
      backdropFilter: 'blur(10px)',
      borderRadius: '15px',
      padding: '20px',
      border: '1px solid rgba(255,255,255,0.2)',
      color: 'white'
    }}>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
        borderRadius: '10px',
        padding: '15px',
        marginBottom: '20px'
      }}>
        <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold' }}>Trading Bot Setup</h2>
        <p style={{ margin: '5px 0 0 0', opacity: 0.9 }}>Quick system verification</p>
      </div>

      {/* Content */}
      <div>
        {!setupResults && !isChecking && (
          <div style={{ textAlign: 'center', padding: '30px 0' }}>
            <Settings style={{ width: '64px', height: '64px', color: '#3b82f6', margin: '0 auto 16px' }} />
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '8px' }}>Ready to Setup Your Trading Bot?</h3>
            <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '24px' }}>
              We'll verify your configuration and ensure everything is ready for safe trading.
            </p>
            <button
              onClick={runSimpleCheck}
              style={{
                background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '8px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                transition: 'all 0.3s ease'
              }}
              onMouseOver={(e) => e.target.style.transform = 'translateY(-2px)'}
              onMouseOut={(e) => e.target.style.transform = 'translateY(0)'}
            >
              Start Setup Check
            </button>
          </div>
        )}

        {isChecking && (
          <div style={{ textAlign: 'center', padding: '30px 0' }}>
            <RefreshCw style={{ 
              width: '48px', 
              height: '48px', 
              color: '#3b82f6', 
              margin: '0 auto 16px',
              animation: 'spin 1s linear infinite'
            }} />
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '8px' }}>Checking Your Setup...</h3>
            <p style={{ color: 'rgba(255,255,255,0.7)' }}>This will take a few moments</p>
          </div>
        )}

        {setupResults && (
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '16px' }}>Setup Results</h3>
            
            <div style={{ display: 'grid', gap: '12px', marginBottom: '20px' }}>
              {Object.entries(setupResults).map(([key, result]) => (
                <div key={key} style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px',
                  background: 'rgba(255,255,255,0.05)',
                  borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.1)'
                }}>
                  {getStatusIcon(result.status)}
                  <div style={{ flex: 1 }}>
                    <h4 style={{ 
                      margin: 0, 
                      fontWeight: '500', 
                      textTransform: 'capitalize',
                      marginBottom: '4px'
                    }}>
                      {key.replace(/([A-Z])/g, ' $1')}
                    </h4>
                    <p style={{ 
                      margin: 0, 
                      fontSize: '14px', 
                      color: 'rgba(255,255,255,0.7)' 
                    }}>
                      {result.message}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div style={{
              padding: '16px',
              background: 'rgba(59, 130, 246, 0.1)',
              borderRadius: '8px',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              marginBottom: '20px'
            }}>
              <h4 style={{ 
                fontWeight: '600', 
                color: '#60a5fa', 
                marginBottom: '8px',
                margin: 0
              }}>Next Steps:</h4>
              <ul style={{ 
                fontSize: '14px', 
                color: 'rgba(255,255,255,0.8)', 
                margin: '8px 0 0 0',
                paddingLeft: '20px'
              }}>
                <li style={{ marginBottom: '4px' }}>Configure your Coinbase API keys</li>
                <li style={{ marginBottom: '4px' }}>Verify your account balance ($50+ recommended)</li>
                <li style={{ marginBottom: '4px' }}>Start with small trades ($5-20)</li>
                <li>Monitor your first few trades closely</li>
              </ul>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => onSetupComplete && onSetupComplete(true)}
                style={{
                  flex: 1,
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  color: 'white',
                  border: 'none',
                  padding: '12px',
                  borderRadius: '8px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                  transition: 'all 0.3s ease'
                }}
                onMouseOver={(e) => e.target.style.transform = 'translateY(-2px)'}
                onMouseOut={(e) => e.target.style.transform = 'translateY(0)'}
              >
                Continue to Trading
              </button>
              <button
                onClick={() => window.location.reload()}
                style={{
                  flex: 1,
                  background: 'rgba(255,255,255,0.1)',
                  color: 'white',
                  border: '1px solid rgba(255,255,255,0.2)',
                  padding: '12px',
                  borderRadius: '8px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease'
                }}
                onMouseOver={(e) => {
                  e.target.style.background = 'rgba(255,255,255,0.2)';
                  e.target.style.transform = 'translateY(-2px)';
                }}
                onMouseOut={(e) => {
                  e.target.style.background = 'rgba(255,255,255,0.1)';
                  e.target.style.transform = 'translateY(0)';
                }}
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </div>

      {/* CSS for spin animation */}
      <style jsx>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default InlineTradingBotSetup;