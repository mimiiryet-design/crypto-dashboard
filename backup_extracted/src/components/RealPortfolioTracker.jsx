/**
 * Real Portfolio Tracker Component
 * Displays real-time portfolio data from connected exchanges
 */

import React, { useState, useEffect } from 'react';
import { coinbaseAdvancedTradeService } from '../services/CoinbaseAdvancedTradeService';
import CoinbaseConnectionManager from './CoinbaseConnectionManager';
import { 
  Wallet, 
  PieChart, 
  TrendingUp, 
  Eye, 
  EyeOff, 
  RefreshCw,
  DollarSign,
  Activity,
  BarChart3
} from 'lucide-react';

const RealPortfolioTracker = () => {
  const [portfolioData, setPortfolioData] = useState(null);
  const [balances, setBalances] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showValues, setShowValues] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [sortBy, setSortBy] = useState('value');
  const [sortOrder, setSortOrder] = useState('desc');

  // Check connection status on mount
  useEffect(() => {
    const status = coinbaseAdvancedTradeService.getConnectionStatus();
    setIsConnected(status.isConnected);
    
    if (status.isConnected) {
      loadPortfolioData();
    }
  }, []);

  // Auto-refresh every 60 seconds when connected
  useEffect(() => {
    if (!isConnected) return;

    const interval = setInterval(() => {
      loadPortfolioData();
    }, 60000);

    return () => clearInterval(interval);
  }, [isConnected]);

  const loadPortfolioData = async () => {
    if (!isConnected) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const [balanceData, portfolioValue] = await Promise.all([
        coinbaseAdvancedTradeService.getAccountBalances(true),
        coinbaseAdvancedTradeService.getPortfolioValue()
      ]);

      setBalances(balanceData);
      setPortfolioData(portfolioValue);
    } catch (error) {
      console.error('Failed to load portfolio data:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleConnectionChange = (connected) => {
    setIsConnected(connected);
    if (connected) {
      loadPortfolioData();
    } else {
      setPortfolioData(null);
      setBalances([]);
    }
  };

  const handleBalanceUpdate = (newBalances) => {
    setBalances(newBalances);
    // Refresh portfolio value when balances update
    if (isConnected) {
      coinbaseAdvancedTradeService.getPortfolioValue()
        .then(setPortfolioData)
        .catch(console.error);
    }
  };

  const formatCurrency = (value, currency = 'USD') => {
    if (!showValues) return '••••••';
    
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  };

  const formatCrypto = (value, decimals = 6) => {
    if (!showValues) return '••••••';
    return parseFloat(value).toFixed(decimals);
  };

  const formatPercentage = (value) => {
    return `${value.toFixed(1)}%`;
  };

  const getSortedBalances = () => {
    if (!portfolioData?.breakdown) return [];
    
    const sorted = [...portfolioData.breakdown].sort((a, b) => {
      let aValue, bValue;
      
      switch (sortBy) {
        case 'currency':
          aValue = a.currency;
          bValue = b.currency;
          break;
        case 'balance':
          aValue = parseFloat(a.balance);
          bValue = parseFloat(b.balance);
          break;
        case 'value':
        default:
          aValue = a.valueUSD;
          bValue = b.valueUSD;
          break;
      }
      
      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });
    
    return sorted;
  };

  const getPortfolioStats = () => {
    if (!portfolioData) return null;

    const totalValue = portfolioData.totalValue;
    const totalAssets = portfolioData.breakdown.length;
    const activeAssets = portfolioData.breakdown.filter(item => item.valueUSD >= 1).length;
    
    return {
      totalValue,
      totalAssets,
      activeAssets
    };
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

  const tabStyle = (isActive) => ({
    padding: '8px 12px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 'bold',
    background: isActive ? 'linear-gradient(135deg, #00ff00, #00cc00)' : 'rgba(255,255,255,0.1)',
    color: isActive ? 'black' : 'white',
    border: '1px solid rgba(255,255,255,0.2)',
    transition: 'all 0.3s ease'
  });

  const stats = getPortfolioStats();
  const sortedBalances = getSortedBalances();

  return (
    <div
      className="trading-panel"
      style={{
        padding: '16px',
        background: 'linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,30,0.9))',
        color: 'white',
        borderRadius: '12px',
        fontSize: '13px',
        minWidth: '400px',
        maxWidth: '500px',
        border: '1px solid rgba(255,255,255,0.15)',
        backdropFilter: 'blur(15px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
        <div style={{ fontSize: '20px' }}>💰</div>
        <strong style={{ fontSize: '16px' }}>Real Portfolio Tracker</strong>
        {isConnected && (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '4px',
            marginLeft: 'auto',
            color: '#00ff00',
            fontSize: '11px'
          }}>
            <div style={{ 
              width: '8px', 
              height: '8px', 
              borderRadius: '50%',
              background: '#00ff00'
            }} />
            Connected
          </div>
        )}
        {loading && (
          <div style={{ 
            width: '16px', 
            height: '16px', 
            border: '2px solid rgba(255,255,255,0.3)',
            borderTop: '2px solid #00ff00',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
        )}
      </div>

      {/* Connection Manager */}
      <div style={{ marginBottom: '16px' }}>
        <CoinbaseConnectionManager 
          onConnectionChange={handleConnectionChange}
          onBalanceUpdate={handleBalanceUpdate}
        />
      </div>

      {/* Tabs */}
      {isConnected && (
        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
          <div
            style={tabStyle(activeTab === 'overview')}
            onClick={() => setActiveTab('overview')}
          >
            📊 Overview
          </div>
          <div
            style={tabStyle(activeTab === 'balances')}
            onClick={() => setActiveTab('balances')}
          >
            💳 Balances
          </div>
          <div
            style={tabStyle(activeTab === 'allocation')}
            onClick={() => setActiveTab('allocation')}
          >
            🥧 Allocation
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '6px',
          padding: '12px',
          marginBottom: '16px',
          color: '#fca5a5'
        }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Not Connected State */}
      {!isConnected && (
        <div style={{
          textAlign: 'center',
          padding: '20px',
          color: '#9ca3af'
        }}>
          <Wallet style={{ width: '48px', height: '48px', margin: '0 auto 12px', opacity: 0.5 }} />
          <p style={{ margin: '0 0 8px 0' }}>Connect to Coinbase to view your real portfolio</p>
          <p style={{ margin: 0, fontSize: '11px' }}>Use the connection manager above to get started</p>
        </div>
      )}

      {/* Overview Tab */}
      {isConnected && activeTab === 'overview' && stats && (
        <div>
          <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Portfolio Summary</h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
            <div style={{
              background: 'rgba(0,255,0,0.1)',
              border: '1px solid rgba(0,255,0,0.3)',
              borderRadius: '6px',
              padding: '12px',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '11px', color: '#aaa', marginBottom: '4px' }}>Total Value</div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#00ff00' }}>
                {formatCurrency(stats.totalValue)}
              </div>
            </div>
            
            <div style={{
              background: 'rgba(59, 130, 246, 0.1)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              borderRadius: '6px',
              padding: '12px',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '11px', color: '#aaa', marginBottom: '4px' }}>Assets</div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#3b82f6' }}>
                {stats.activeAssets} / {stats.totalAssets}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '12px' }}>
            <button
              onClick={() => setShowValues(!showValues)}
              style={{
                ...buttonStyle,
                background: showValues ? 'linear-gradient(135deg, #ef4444, #dc2626)' : 'linear-gradient(135deg, #00ff00, #00cc00)',
                fontSize: '11px',
                padding: '6px 12px'
              }}
            >
              {showValues ? '👁️ Hide Values' : '🙈 Show Values'}
            </button>
            
            <button
              onClick={loadPortfolioData}
              disabled={loading}
              style={{
                ...buttonStyle,
                background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                fontSize: '11px',
                padding: '6px 12px',
                opacity: loading ? 0.5 : 1
              }}
            >
              🔄 Refresh
            </button>
          </div>
        </div>
      )}

      {/* Balances Tab */}
      {isConnected && activeTab === 'balances' && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <h4 style={{ margin: 0, color: '#00ff00' }}>Account Balances</h4>
            
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{ ...inputStyle, width: 'auto', fontSize: '11px' }}
            >
              <option value="value">Sort by Value</option>
              <option value="currency">Sort by Currency</option>
              <option value="balance">Sort by Balance</option>
            </select>
            
            <button
              onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
              style={{
                ...buttonStyle,
                fontSize: '11px',
                padding: '4px 8px'
              }}
            >
              {sortOrder === 'desc' ? '↓' : '↑'}
            </button>
          </div>

          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {sortedBalances.map((item, index) => (
              <div
                key={`${item.currency}-${index}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px',
                  marginBottom: '4px',
                  background: 'rgba(255,255,255,0.05)',
                  borderRadius: '4px',
                  border: '1px solid rgba(255,255,255,0.1)'
                }}
              >
                <div>
                  <div style={{ fontWeight: 'bold', fontSize: '12px' }}>{item.currency}</div>
                  <div style={{ fontSize: '10px', color: '#aaa' }}>
                    {formatCrypto(item.balance, 6)} {item.currency}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 'bold', fontSize: '12px' }}>
                    {formatCurrency(item.valueUSD)}
                  </div>
                  <div style={{ fontSize: '10px', color: '#aaa' }}>
                    {formatPercentage(item.percentage)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Allocation Tab */}
      {isConnected && activeTab === 'allocation' && portfolioData && (
        <div>
          <h4 style={{ margin: '0 0 12px 0', color: '#00ff00' }}>Asset Allocation</h4>
          
          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {portfolioData.breakdown
              .filter(item => item.valueUSD >= 1)
              .sort((a, b) => b.percentage - a.percentage)
              .map((item, index) => (
                <div
                  key={`${item.currency}-${index}`}
                  style={{
                    marginBottom: '8px',
                    padding: '8px',
                    background: 'rgba(255,255,255,0.05)',
                    borderRadius: '4px',
                    border: '1px solid rgba(255,255,255,0.1)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 'bold', fontSize: '12px' }}>{item.currency}</span>
                    <span style={{ fontSize: '12px' }}>{formatPercentage(item.percentage)}</span>
                  </div>
                  <div style={{
                    width: '100%',
                    height: '6px',
                    background: 'rgba(255,255,255,0.1)',
                    borderRadius: '3px',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      width: `${item.percentage}%`,
                      height: '100%',
                      background: `hsl(${(index * 137.5) % 360}, 70%, 50%)`,
                      borderRadius: '3px'
                    }} />
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Auto-refresh indicator */}
      {isConnected && (
        <div style={{
          fontSize: '10px',
          color: '#666',
          textAlign: 'center',
          marginTop: '12px',
          padding: '8px',
          borderTop: '1px solid rgba(255,255,255,0.1)'
        }}>
          Auto-refresh: Every 60 seconds
        </div>
      )}
    </div>
  );
};

export default RealPortfolioTracker;