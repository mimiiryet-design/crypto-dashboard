/**
 * Coinbase API Key Guide Component
 * Provides guidance on common API key issues
 */

import React, { useState } from 'react';
import { HelpCircle, AlertTriangle, CheckCircle, ExternalLink } from 'lucide-react';

const CoinbaseApiKeyGuide = () => {
  const [showGuide, setShowGuide] = useState(false);

  const commonIssues = [
    {
      issue: "Invalid API Key",
      causes: [
        "API key copied incorrectly (extra spaces, missing characters)",
        "Using wrong API type (Pro vs Advanced Trade)",
        "API key has been revoked or expired",
        "API key doesn't have required permissions"
      ],
      solutions: [
        "Double-check the API key by copying it again",
        "Verify you're using the correct API type",
        "Check if the API key is still active in your Coinbase settings",
        "Ensure the API key has 'wallet:accounts:read' permission"
      ]
    },
    {
      issue: "Invalid Signature",
      causes: [
        "Secret/Private key copied incorrectly",
        "Clock synchronization issues",
        "Wrong signature algorithm",
        "Incorrect message format for signing"
      ],
      solutions: [
        "Re-copy the secret/private key carefully",
        "Check your system clock is accurate",
        "Use the Credential Validator to test signature generation",
        "Ensure no extra whitespace in credentials"
      ]
    },
    {
      issue: "Unauthorized (401)",
      causes: [
        "API credentials are incorrect",
        "API key doesn't have required permissions",
        "Using sandbox credentials on production API",
        "Passphrase is incorrect (Coinbase Pro)"
      ],
      solutions: [
        "Verify all credentials are correct",
        "Check API permissions in Coinbase settings",
        "Ensure you're using production credentials",
        "Double-check passphrase for Coinbase Pro"
      ]
    },
    {
      issue: "Forbidden (403)",
      causes: [
        "API key doesn't have trading permissions",
        "Account restrictions",
        "Rate limiting",
        "Geographic restrictions"
      ],
      solutions: [
        "Enable trading permissions for your API key",
        "Check account status and restrictions",
        "Wait before retrying (rate limit)",
        "Verify account is accessible from your location"
      ]
    }
  ];

  const apiTypeComparison = {
    "Coinbase Pro": {
      apiKey: "32-character hexadecimal string",
      secret: "88-character Base64 string",
      passphrase: "Required - your chosen passphrase",
      example: {
        apiKey: "a1b2c3d4e5f6789012345678901234ab",
        secret: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/ABCDEFGHIJKLMNOPQR==",
        passphrase: "your-passphrase"
      }
    },
    "Advanced Trade": {
      apiKey: "organizations/your-org-id/apiKeys/your-key-id",
      secret: "PEM format private key",
      passphrase: "Not required",
      example: {
        apiKey: "organizations/12345678-1234-1234-1234-123456789012/apiKeys/abcd1234-5678-90ab-cdef-123456789012",
        secret: "-----BEGIN PRIVATE KEY-----\nMIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQg...\n-----END PRIVATE KEY-----",
        passphrase: "N/A"
      }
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
          <HelpCircle size={16} color="#3b82f6" />
          <strong style={{ fontSize: '14px' }}>API Key Troubleshooting Guide</strong>
        </div>
        <button
          onClick={() => setShowGuide(!showGuide)}
          style={{
            background: 'none',
            border: 'none',
            color: '#3b82f6',
            cursor: 'pointer',
            fontSize: '12px'
          }}
        >
          {showGuide ? 'Hide' : 'Show'} Guide
        </button>
      </div>

      {showGuide && (
        <div>
          {/* API Type Comparison */}
          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ margin: '0 0 8px 0', color: '#00ff00', fontSize: '13px' }}>API Type Comparison</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {Object.entries(apiTypeComparison).map(([type, info]) => (
                <div key={type} style={{
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '6px',
                  padding: '8px'
                }}>
                  <h5 style={{ margin: '0 0 6px 0', color: '#3b82f6', fontSize: '12px' }}>{type}</h5>
                  <div style={{ fontSize: '10px', color: '#ccc' }}>
                    <div style={{ marginBottom: '4px' }}>
                      <strong>API Key:</strong> {info.apiKey}
                    </div>
                    <div style={{ marginBottom: '4px' }}>
                      <strong>Secret:</strong> {info.secret}
                    </div>
                    <div style={{ marginBottom: '6px' }}>
                      <strong>Passphrase:</strong> {info.passphrase}
                    </div>
                    <div style={{ 
                      background: 'rgba(255,255,255,0.05)',
                      padding: '4px',
                      borderRadius: '3px',
                      fontFamily: 'monospace',
                      fontSize: '9px',
                      wordBreak: 'break-all'
                    }}>
                      <div>Key: {info.example.apiKey.substring(0, 30)}...</div>
                      <div>Secret: {info.example.secret.substring(0, 30)}...</div>
                      {info.example.passphrase !== "N/A" && (
                        <div>Pass: {info.example.passphrase}</div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Common Issues */}
          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ margin: '0 0 8px 0', color: '#f59e0b', fontSize: '13px' }}>Common Issues & Solutions</h4>
            {commonIssues.map((item, index) => (
              <div key={index} style={{
                background: 'rgba(0,0,0,0.3)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '6px',
                padding: '8px',
                marginBottom: '8px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <AlertTriangle size={14} color="#ef4444" />
                  <strong style={{ color: '#ef4444', fontSize: '12px' }}>{item.issue}</strong>
                </div>
                
                <div style={{ marginBottom: '6px' }}>
                  <div style={{ fontSize: '11px', color: '#aaa', marginBottom: '4px' }}>
                    <strong>Common Causes:</strong>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '10px', color: '#ccc' }}>
                    {item.causes.map((cause, i) => (
                      <li key={i} style={{ marginBottom: '2px' }}>{cause}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div style={{ fontSize: '11px', color: '#aaa', marginBottom: '4px' }}>
                    <strong>Solutions:</strong>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '10px', color: '#10b981' }}>
                    {item.solutions.map((solution, i) => (
                      <li key={i} style={{ marginBottom: '2px' }}>{solution}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Checklist */}
          <div style={{
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: '6px',
            padding: '8px',
            marginBottom: '12px'
          }}>
            <h4 style={{ margin: '0 0 6px 0', color: '#10b981', fontSize: '12px' }}>
              <CheckCircle size={14} style={{ display: 'inline', marginRight: '4px' }} />
              Quick Checklist
            </h4>
            <div style={{ fontSize: '10px', color: '#6ee7b7' }}>
              <div>✓ API key copied without extra spaces</div>
              <div>✓ Secret/private key copied completely</div>
              <div>✓ Correct API type selected</div>
              <div>✓ Passphrase included (if Coinbase Pro)</div>
              <div>✓ API permissions include wallet access</div>
              <div>✓ System clock is accurate</div>
            </div>
          </div>

          {/* External Links */}
          <div style={{
            background: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            borderRadius: '6px',
            padding: '8px',
            fontSize: '10px',
            color: '#93c5fd'
          }}>
            <strong>Helpful Links:</strong><br />
            <a 
              href="https://docs.cloud.coinbase.com/advanced-trade-api/docs/rest-api-auth" 
              target="_blank" 
              rel="noopener noreferrer"
              style={{ color: '#3b82f6', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '2px' }}
            >
              Advanced Trade API Docs <ExternalLink size={10} />
            </a><br />
            <a 
              href="https://docs.pro.coinbase.com/#authentication" 
              target="_blank" 
              rel="noopener noreferrer"
              style={{ color: '#3b82f6', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '2px' }}
            >
              Coinbase Pro API Docs <ExternalLink size={10} />
            </a>
          </div>
        </div>
      )}
    </div>
  );
};

export default CoinbaseApiKeyGuide;