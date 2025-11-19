/**
 * Coinbase Credential Helper Component
 * Helps users identify their API credential type and format
 */

import React, { useState } from 'react';
import { HelpCircle, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';

const CoinbaseCredentialHelper = () => {
  const [showHelper, setShowHelper] = useState(false);
  const [testCredentials, setTestCredentials] = useState({
    apiKey: '',
    secret: '',
    passphrase: ''
  });

  const analyzeCredentials = () => {
    const analysis = {
      apiKeyType: 'unknown',
      secretType: 'unknown',
      likelyApiType: 'unknown',
      confidence: 0,
      recommendations: []
    };

    // Analyze API Key
    if (testCredentials.apiKey.includes('organizations/') && testCredentials.apiKey.includes('apiKeys/')) {
      analysis.apiKeyType = 'advanced_trade';
      analysis.confidence += 40;
    } else if (testCredentials.apiKey.length === 32 && /^[a-f0-9]+$/.test(testCredentials.apiKey)) {
      analysis.apiKeyType = 'pro';
      analysis.confidence += 30;
    } else if (testCredentials.apiKey.length > 10 && testCredentials.apiKey.length < 100) {
      analysis.apiKeyType = 'possible_pro';
      analysis.confidence += 20;
    }

    // Analyze Secret/Private Key
    if (testCredentials.secret.includes('-----BEGIN PRIVATE KEY-----')) {
      analysis.secretType = 'private_key';
      analysis.confidence += 40;
    } else if (testCredentials.secret.length === 88 && /^[A-Za-z0-9+/]+=*$/.test(testCredentials.secret)) {
      analysis.secretType = 'base64_secret';
      analysis.confidence += 30;
    } else if (testCredentials.secret.length > 20 && testCredentials.secret.length < 200) {
      analysis.secretType = 'possible_secret';
      analysis.confidence += 20;
    }

    // Determine likely API type
    if (analysis.apiKeyType === 'advanced_trade' && analysis.secretType === 'private_key') {
      analysis.likelyApiType = 'advanced_trade';
      analysis.confidence += 20;
      analysis.recommendations.push('Use Coinbase Advanced Trade API settings');
      analysis.recommendations.push('No passphrase needed');
    } else if (analysis.apiKeyType === 'pro' && analysis.secretType === 'base64_secret' && testCredentials.passphrase) {
      analysis.likelyApiType = 'pro';
      analysis.confidence += 20;
      analysis.recommendations.push('Use Coinbase Pro API settings');
      analysis.recommendations.push('Passphrase is required');
    } else if (testCredentials.passphrase) {
      analysis.likelyApiType = 'pro';
      analysis.confidence += 10;
      analysis.recommendations.push('Passphrase suggests Coinbase Pro API');
    }

    return analysis;
  };

  const analysis = analyzeCredentials();

  const getConfidenceColor = (confidence) => {
    if (confidence >= 70) return '#00ff00';
    if (confidence >= 40) return '#ffaa00';
    return '#ff4444';
  };

  const getConfidenceText = (confidence) => {
    if (confidence >= 70) return 'High Confidence';
    if (confidence >= 40) return 'Medium Confidence';
    return 'Low Confidence';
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
          <strong style={{ fontSize: '14px' }}>Credential Helper</strong>
        </div>
        <button
          onClick={() => setShowHelper(!showHelper)}
          style={{
            background: 'none',
            border: 'none',
            color: '#3b82f6',
            cursor: 'pointer',
            fontSize: '12px'
          }}
        >
          {showHelper ? 'Hide' : 'Show'} Helper
        </button>
      </div>

      {showHelper && (
        <div>
          <div style={{ marginBottom: '12px', fontSize: '12px', color: '#aaa' }}>
            Paste your credentials below to identify the API type:
          </div>

          <div style={{ marginBottom: '8px' }}>
            <input
              type="text"
              placeholder="Your API Key"
              value={testCredentials.apiKey}
              onChange={(e) => setTestCredentials(prev => ({ ...prev, apiKey: e.target.value }))}
              style={{
                width: '100%',
                padding: '6px',
                borderRadius: '4px',
                border: '1px solid rgba(255,255,255,0.3)',
                background: 'rgba(0,0,0,0.5)',
                color: 'white',
                fontSize: '11px'
              }}
            />
          </div>

          <div style={{ marginBottom: '8px' }}>
            <textarea
              placeholder="Your Secret/Private Key"
              value={testCredentials.secret}
              onChange={(e) => setTestCredentials(prev => ({ ...prev, secret: e.target.value }))}
              style={{
                width: '100%',
                padding: '6px',
                borderRadius: '4px',
                border: '1px solid rgba(255,255,255,0.3)',
                background: 'rgba(0,0,0,0.5)',
                color: 'white',
                fontSize: '11px',
                minHeight: '40px',
                fontFamily: 'monospace'
              }}
              rows={2}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <input
              type="text"
              placeholder="Passphrase (if you have one)"
              value={testCredentials.passphrase}
              onChange={(e) => setTestCredentials(prev => ({ ...prev, passphrase: e.target.value }))}
              style={{
                width: '100%',
                padding: '6px',
                borderRadius: '4px',
                border: '1px solid rgba(255,255,255,0.3)',
                background: 'rgba(0,0,0,0.5)',
                color: 'white',
                fontSize: '11px'
              }}
            />
          </div>

          {(testCredentials.apiKey || testCredentials.secret) && (
            <div style={{
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '6px',
              padding: '10px',
              fontSize: '11px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                <div style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: getConfidenceColor(analysis.confidence)
                }} />
                <strong>Analysis: {getConfidenceText(analysis.confidence)}</strong>
              </div>

              <div style={{ marginBottom: '6px' }}>
                <strong>Likely API Type:</strong> {analysis.likelyApiType === 'unknown' ? 'Unable to determine' : analysis.likelyApiType}
              </div>

              <div style={{ marginBottom: '6px' }}>
                <strong>API Key Type:</strong> {analysis.apiKeyType.replace('_', ' ')}
              </div>

              <div style={{ marginBottom: '8px' }}>
                <strong>Secret Type:</strong> {analysis.secretType.replace('_', ' ')}
              </div>

              {analysis.recommendations.length > 0 && (
                <div>
                  <strong>Recommendations:</strong>
                  <ul style={{ margin: '4px 0 0 16px', padding: 0 }}>
                    {analysis.recommendations.map((rec, index) => (
                      <li key={index} style={{ marginBottom: '2px' }}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div style={{
            background: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            borderRadius: '6px',
            padding: '8px',
            marginTop: '8px',
            fontSize: '10px',
            color: '#93c5fd'
          }}>
            <strong>Quick Guide:</strong><br />
            • <strong>Coinbase Pro:</strong> Short API key (32 chars), Base64 secret (88 chars), Passphrase required<br />
            • <strong>Advanced Trade:</strong> Long API key name (organizations/...), PEM private key, No passphrase
          </div>
        </div>
      )}
    </div>
  );
};

export default CoinbaseCredentialHelper;