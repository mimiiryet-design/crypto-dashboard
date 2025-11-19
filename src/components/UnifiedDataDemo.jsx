/**
 * Unified Data Demo Component
 * Simple demonstration that can be easily added to the existing app
 */

import React, { useState } from 'react';
import UnifiedDataExample from './UnifiedDataExample';
import DataFetchingComparison from './DataFetchingComparison';

const UnifiedDataDemo = () => {
  const [activeDemo, setActiveDemo] = useState('example');
  const [selectedSymbol, setSelectedSymbol] = useState('BTCUSDT');

  const symbols = [
    'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT',
    'ADAUSDT', 'DOTUSDT', 'LINKUSDT', 'LTCUSDT', 'UNIUSDT'
  ];

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0c0c0c, #1a1a2e, #16213e)',
      padding: '20px'
    }}>
      {/* Header */}
      <div style={{
        textAlign: 'center',
        marginBottom: '30px',
        color: 'white'
      }}>
        <h1 style={{ 
          fontSize: '2.5rem', 
          margin: '0 0 10px 0',
          background: 'linear-gradient(45deg, #00ff88, #0099ff)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          🚀 Unified Data Fetching Strategy
        </h1>
        <p style={{ fontSize: '1.2rem', color: '#ccc', margin: 0 }}>
          Consolidate API requests and eliminate redundancy
        </p>
      </div>

      {/* Controls */}
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        gap: '20px',
        marginBottom: '30px',
        flexWrap: 'wrap'
      }}>
        {/* Demo Type Selector */}
        <div style={{
          display: 'flex',
          background: 'rgba(255,255,255,0.1)',
          borderRadius: '8px',
          padding: '4px',
          border: '1px solid rgba(255,255,255,0.2)'
        }}>
          <button
            onClick={() => setActiveDemo('example')}
            style={{
              padding: '10px 20px',
              background: activeDemo === 'example' ? 'rgba(0,255,136,0.3)' : 'transparent',
              border: 'none',
              color: 'white',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: activeDemo === 'example' ? 'bold' : 'normal'
            }}
          >
            📊 Live Example
          </button>
          <button
            onClick={() => setActiveDemo('comparison')}
            style={{
              padding: '10px 20px',
              background: activeDemo === 'comparison' ? 'rgba(0,255,136,0.3)' : 'transparent',
              border: 'none',
              color: 'white',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: activeDemo === 'comparison' ? 'bold' : 'normal'
            }}
          >
            ⚖️ Performance Comparison
          </button>
        </div>

        {/* Symbol Selector */}
        <select
          value={selectedSymbol}
          onChange={(e) => setSelectedSymbol(e.target.value)}
          style={{
            padding: '10px 15px',
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.3)',
            color: 'white',
            borderRadius: '6px',
            fontSize: '14px',
            cursor: 'pointer'
          }}
        >
          {symbols.map(symbol => (
            <option key={symbol} value={symbol} style={{ background: '#1a1a2e' }}>
              {symbol}
            </option>
          ))}
        </select>
      </div>

      {/* Demo Content */}
      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
        {activeDemo === 'example' && (
          <UnifiedDataExample symbol={selectedSymbol} />
        )}
        
        {activeDemo === 'comparison' && (
          <DataFetchingComparison symbol={selectedSymbol} />
        )}
      </div>

      {/* Benefits Summary */}
      <div style={{
        marginTop: '40px',
        padding: '30px',
        background: 'rgba(0,0,0,0.5)',
        borderRadius: '12px',
        border: '1px solid rgba(255,255,255,0.1)',
        color: 'white',
        maxWidth: '1200px',
        margin: '40px auto 0'
      }}>
        <h2 style={{ 
          textAlign: 'center', 
          marginBottom: '30px',
          color: '#00ff88'
        }}>
          ✨ Key Benefits
        </h2>
        
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '20px'
        }}>
          <div style={{
            padding: '20px',
            background: 'rgba(0,255,136,0.1)',
            borderRadius: '8px',
            border: '1px solid rgba(0,255,136,0.3)'
          }}>
            <h3 style={{ color: '#00ff88', margin: '0 0 10px 0' }}>🚀 Performance</h3>
            <ul style={{ margin: 0, paddingLeft: '20px' }}>
              <li>Reduced API calls (5 → 1)</li>
              <li>Parallel data fetching</li>
              <li>Intelligent caching</li>
              <li>Faster loading times</li>
            </ul>
          </div>

          <div style={{
            padding: '20px',
            background: 'rgba(0,153,255,0.1)',
            borderRadius: '8px',
            border: '1px solid rgba(0,153,255,0.3)'
          }}>
            <h3 style={{ color: '#0099ff', margin: '0 0 10px 0' }}>🛡️ Reliability</h3>
            <ul style={{ margin: 0, paddingLeft: '20px' }}>
              <li>Centralized error handling</li>
              <li>Automatic retry logic</li>
              <li>Fallback mechanisms</li>
              <li>Connection monitoring</li>
            </ul>
          </div>

          <div style={{
            padding: '20px',
            background: 'rgba(255,165,0,0.1)',
            borderRadius: '8px',
            border: '1px solid rgba(255,165,0,0.3)'
          }}>
            <h3 style={{ color: '#ffa500', margin: '0 0 10px 0' }}>🔧 Maintainability</h3>
            <ul style={{ margin: 0, paddingLeft: '20px' }}>
              <li>Single source of truth</li>
              <li>Shared data across components</li>
              <li>Easier testing</li>
              <li>Cleaner code structure</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Implementation Guide */}
      <div style={{
        marginTop: '30px',
        padding: '20px',
        background: 'rgba(255,255,255,0.05)',
        borderRadius: '8px',
        color: '#ccc',
        textAlign: 'center',
        maxWidth: '800px',
        margin: '30px auto 0'
      }}>
        <h3 style={{ color: 'white', marginBottom: '15px' }}>🔧 Quick Implementation</h3>
        <p style={{ marginBottom: '15px' }}>
          To implement this in your existing app, replace the multiple useEffect hooks in App.jsx with:
        </p>
        <code style={{
          display: 'block',
          background: 'rgba(0,0,0,0.5)',
          padding: '15px',
          borderRadius: '6px',
          fontFamily: 'monospace',
          fontSize: '14px',
          color: '#00ff88',
          textAlign: 'left',
          overflow: 'auto'
        }}>
          {`const {
  marketData,
  binanceDataREST,
  binanceDataWS,
  orderBookData,
  newsSentiment,
  aiPrediction,
  loading,
  error
} = useUnifiedMarketData(selectedSymbol);`}
        </code>
        <p style={{ marginTop: '15px', fontSize: '14px' }}>
          See the migration guide in <code>src/docs/UnifiedDataMigrationGuide.md</code> for detailed steps.
        </p>
      </div>
    </div>
  );
};

export default UnifiedDataDemo;