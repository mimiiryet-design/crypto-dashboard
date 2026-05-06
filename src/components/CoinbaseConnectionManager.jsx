/**
 * Coinbase Connection Manager Component
 * Handles API connection and credential management
 */

import React, { useState, useEffect } from 'react';
import { coinbaseAdvancedTradeService } from '../services/CoinbaseAdvancedTradeService';
import CoinbaseSetupGuide from './CoinbaseSetupGuide';
import CoinbaseCredentialHelper from './CoinbaseCredentialHelper';
import { 
  Wallet, 
  Key, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  RefreshCw,
  Eye,
  EyeOff,
  Settings,
  DollarSign,
  TrendingUp,
  Activity,
  Clock,
  BookOpen
} from 'lucide-react';

const CoinbaseConnectionManager = ({ onConnectionChange, onBalanceUpdate }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [credentials, setCredentials] = useState({
    apiKey: '',
    privateKey: '',
    passphrase: ''
  });
  const [apiType, setApiType] = useState('auto'); // 'auto', 'pro', 'advanced'
  const [balances, setBalances] = useState([]);
  const [portfolioValue, setPortfolioValue] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [error, setError] = useState(null);
  const [showSetup, setShowSetup] = useState(false);
  const [showSetupGuide, setShowSetupGuide] = useState(false);

  useEffect(() => {
    // Check initial connection status
    const status = coinbaseAdvancedTradeService.getConnectionStatus();
    setIsConnected(status.isConnected);
    setLastUpdate(status.lastUpdate);

    if (status.isConnected) {
      loadBalances();
    }

    // Listen for balance updates
    const handleBalanceUpdate = (event) => {
      const { balances: newBalances, timestamp } = event.detail;
      setBalances(newBalances);
      setLastUpdate(timestamp);
      
      if (onBalanceUpdate) {
        onBalanceUpdate(newBalances);
      }
    };

    window.addEventListener('coinbaseBalanceUpdate', handleBalanceUpdate);

    return () => {
      window.removeEventListener('coinbaseBalanceUpdate', handleBalanceUpdate);
    };
  }, [onBalanceUpdate]);

  const loadBalances = async () => {
    if (!isConnected) return;

    setIsLoading(true);
    setError(null);

    try {
      const [balanceData, portfolioData] = await Promise.all([
        coinbaseAdvancedTradeService.getAccountBalances(true),
        coinbaseAdvancedTradeService.getPortfolioValue()
      ]);

      setBalances(balanceData);
      setPortfolioValue(portfolioData);
      setLastUpdate(Date.now());

      if (onBalanceUpdate) {
        onBalanceUpdate(balanceData);
      }
    } catch (error) {
      console.error('Failed to load balances:', error);
      setError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = async () => {
    if (!credentials.apiKey.trim() || !credentials.privateKey.trim()) {
      setError('Please enter both API Key and Private Key/Secret');
      return;
    }

    // For Coinbase Pro, passphrase is required
    if (apiType === 'pro' && !credentials.passphrase.trim()) {
      setError('Passphrase is required for Coinbase Pro API');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await coinbaseAdvancedTradeService.initialize(
        credentials.apiKey.trim(),
        credentials.privateKey.trim(),
        credentials.passphrase.trim() || null
      );

      if (result.success) {
        setIsConnected(true);
        setShowSetup(false);
        await loadBalances();
        
        if (onConnectionChange) {
          onConnectionChange(true);
        }
        
        // Show success message with detected API type
        setError(null);
        console.log(`Successfully connected using ${result.apiType} API`);
      } else {
        setError(result.error || 'Connection failed');
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = () => {
    coinbaseAdvancedTradeService.disconnect();
    setIsConnected(false);
    setBalances([]);
    setPortfolioValue(null);
    setCredentials({ apiKey: '', privateKey: '', passphrase: '' });
    setError(null);
    setLastUpdate(null);
    
    if (onConnectionChange) {
      onConnectionChange(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USDT',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  };

  const formatCrypto = (value, decimals = 6) => {
    return parseFloat(value).toFixed(decimals);
  };

  const formatTimeAgo = (timestamp) => {
    if (!timestamp) return 'Never';
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  // Panel styling to match other components
  const inputStyle = {
    width: '100%',
    padding: '6px',
    borderRadius: '4px',
    border: '1px solid rgba(255,255,255,0.3)',
    background: 'rgba(0,0,0,0.5)',
    color: 'white',
    fontSize: '12px'
  };

  const buttonStyle = {
    padding: '8px 16px',
    background: 'linear-gradient(135deg, #00ff00, #00cc00)',
    border: 'none',
    borderRadius: '6px',
    color: 'black',
    fontWeight: 'bold',
    cursor: 'pointer',
    fontSize: '12px',
    transition: 'all 0.3s ease'
  };

  return (
    <div style={{
      background: 'rgba(255,255,255,0.05)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '8px',
      padding: '12px'
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ fontSize: '16px' }}>🔗</div>
          <strong style={{ fontSize: '14px' }}>Coinbase Connection</strong>
          {isConnected && (
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '4px',
              color: '#00ff00',
              fontSize: '11px'
            }}>
              <div style={{ 
                width: '6px', 
                height: '6px', 
                borderRadius: '50%',
                background: '#00ff00'
              }} />
              Connected
            </div>
          )}
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            onClick={() => setShowSetupGuide(true)}
            style={{
              background: 'none',
              border: 'none',
              color: '#a855f7',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '4px'
            }}
            title="Setup Guide"
          >
            📖
          </button>
          {isConnected && (
            <button
              onClick={loadBalances}
              style={{
                background: 'none',
                border: 'none',
                color: '#3b82f6',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '4px'
              }}
              title="Refresh Balances"
            >
              🔄
            </button>
          )}
          <button
            onClick={() => setShowSetup(!showSetup)}
            style={{
              background: 'none',
              border: 'none',
              color: '#9ca3af',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '4px'
            }}
            title="Settings"
          >
            ⚙️
          </button>
        </div>
      </div>

      {/* Connection Status */}
      {isConnected && portfolioValue && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: '8px',
          marginBottom: '12px'
        }}>
          <div style={{
            background: 'rgba(0,255,0,0.1)',
            border: '1px solid rgba(0,255,0,0.3)',
            borderRadius: '4px',
            padding: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '10px', color: '#aaa' }}>Portfolio</div>
            <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#00ff00' }}>
              {formatCurrency(portfolioValue.totalValue)}
            </div>
          </div>
          
          <div style={{
            background: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            borderRadius: '4px',
            padding: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '10px', color: '#aaa' }}>Assets</div>
            <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#3b82f6' }}>
              {balances.length}
            </div>
          </div>
          
          <div style={{
            background: 'rgba(168, 85, 247, 0.1)',
            border: '1px solid rgba(168, 85, 247, 0.3)',
            borderRadius: '4px',
            padding: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '10px', color: '#aaa' }}>Updated</div>
            <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#a855f7' }}>
              {formatTimeAgo(lastUpdate)}
            </div>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '4px',
          padding: '8px',
          marginBottom: '12px',
          color: '#fca5a5',
          fontSize: '11px'
        }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Setup Form */}
      {(!isConnected || showSetup) && (
        <div style={{ marginBottom: '12px' }}>
          <CoinbaseCredentialHelper />
          
          <div style={{ marginBottom: '8px' }}>
            <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
              API Type
            </label>
            <select
              value={apiType}
              onChange={(e) => setApiType(e.target.value)}
              style={inputStyle}
            >
              <option value="auto">Auto-detect</option>
              <option value="pro">Coinbase Pro API</option>
              <option value="advanced">Coinbase Advanced Trade API</option>
            </select>
          </div>

          <div style={{ marginBottom: '8px' }}>
            <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
              {apiType === 'pro' ? 'API Key' : 'API Key Name'}
            </label>
            <input
              type="text"
              placeholder={apiType === 'pro' ? 'Your API Key' : 'organizations/your-org-id/apiKeys/your-key-id'}
              value={credentials.apiKey}
              onChange={(e) => setCredentials(prev => ({ ...prev, apiKey: e.target.value }))}
              style={inputStyle}
            />
          </div>
          
          <div style={{ marginBottom: '8px' }}>
            <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
              {apiType === 'pro' ? 'Secret' : 'Private Key'}
            </label>
            <textarea
              placeholder={apiType === 'pro' ? 'Your API Secret' : '-----BEGIN PRIVATE KEY-----\nYour private key here\n-----END PRIVATE KEY-----'}
              value={credentials.privateKey}
              onChange={(e) => setCredentials(prev => ({ ...prev, privateKey: e.target.value }))}
              style={{ ...inputStyle, minHeight: '60px', fontFamily: 'monospace', fontSize: '10px' }}
              rows={3}
            />
          </div>

          {(apiType === 'pro' || apiType === 'auto') && (
            <div style={{ marginBottom: '12px' }}>
              <label style={{ fontSize: '11px', color: '#aaa', display: 'block', marginBottom: '4px' }}>
                Passphrase {apiType === 'auto' && '(if using Coinbase Pro)'}
              </label>
              <input
                type="password"
                placeholder="Your API Passphrase"
                value={credentials.passphrase}
                onChange={(e) => setCredentials(prev => ({ ...prev, passphrase: e.target.value }))}
                style={inputStyle}
              />
            </div>
          )}
          
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleConnect}
              disabled={isLoading}
              style={{
                ...buttonStyle,
                opacity: isLoading ? 0.5 : 1,
                flex: 1
              }}
            >
              {isLoading ? '🔄 Connecting...' : '🔗 Connect'}
            </button>
            
            {isConnected && (
              <button
                onClick={handleDisconnect}
                style={{
                  ...buttonStyle,
                  background: 'linear-gradient(135deg, #ef4444, #dc2626)'
                }}
              >
                🔌 Disconnect
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quick Actions */}
      {isConnected && !showSetup && (
        <div style={{ display: 'flex', gap: '8px', fontSize: '11px' }}>
          <button
            onClick={() => setShowSetup(true)}
            style={{
              ...buttonStyle,
              background: 'linear-gradient(135deg, #6b7280, #4b5563)',
              fontSize: '10px',
              padding: '4px 8px'
            }}
          >
            ⚙️ Settings
          </button>
          
          <button
            onClick={loadBalances}
            disabled={isLoading}
            style={{
              ...buttonStyle,
              background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
              fontSize: '10px',
              padding: '4px 8px',
              opacity: isLoading ? 0.5 : 1
            }}
          >
            {isLoading ? '🔄' : '🔄 Refresh'}
          </button>
        </div>
      )}

      {/* Setup Guide Modal */}
      {showSetupGuide && (
        <CoinbaseSetupGuide onClose={() => setShowSetupGuide(false)} />
      )}
    </div>
  );
};

export default CoinbaseConnectionManager;