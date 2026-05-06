/**
 * ⚡ INFINITE MONITOR MULTI-SYMBOL DASHBOARD ⚡
 * 
 * Monitors 5-10 symbols simultaneously in grid view
 * Shows real-time signals and confidence scores
 * Allows quick filtering and sorting
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { UniversalMarketAnalysisEngine } from '../services/UniversalMarketAnalysisEngine';
import { CardStyle, PanelContainerStyle, PanelHeaderStyle, ControlsGridStyle, SelectStyle, SmallButtonStyle, getDirectionColor, SymbolCardBaseStyle, DataFreshnessStyle } from '../styles/monitorStyles';
import { calculateVolumeData, isDataStale, getDataFreshnessText, createDebounce, shouldRefreshAnalysis } from '../utils/marketAnalysisUtils';
import { MonitorErrorBoundary } from './MonitorErrorBoundary';
import { getSelectedProfile } from '../services/MultiTimeframeSettingsProvider';
import axios from 'axios';

function InfiniteMonitorMultiSymbolDashboardContent() {
  const [engine] = useState(() => new UniversalMarketAnalysisEngine());
  
  const [symbolsData, setSymbolsData] = useState({});
  const [selectedSymbols, setSelectedSymbols] = useState(['BTC-USDT', 'ETH-USDT', 'XRP-USDT']);
  const [loadingSymbols, setLoadingSymbols] = useState(new Set());
  const [sortBy, setSortBy] = useState('confidence');
  const [filterDirection, setFilterDirection] = useState(null);
  const [minConfidence, setMinConfidence] = useState(0.6);

  const availableSymbols = ['BTC-USDT', 'ETH-USDT', 'XRP-USDT', 'SOL-USDT', 'DOGE-USDT', 'ADA-USDT', 'LINK-USDT', 'LTC-USDT'];
  const analysisCache = useRef({});
  const debouncedAnalyzeRef = useRef(null);

  const analyzeSymbol = useCallback(async (symbol) => {
    try {
      const cached = analysisCache.current[symbol];
      if (cached && !shouldRefreshAnalysis(cached)) {
        return cached;
      }

      setLoadingSymbols(prev => new Set([...prev, symbol]));

      const response = await axios.post('/api/market-data/ohlc', {
        symbol: symbol,
        interval: 1,
        exchange: 'coinbase'
      }, {
        timeout: 15000
      });

      if (!response.data.success) {
        console.error(`Error fetching ${symbol}:`, response.data.error);
        setLoadingSymbols(prev => {
          const next = new Set(prev);
          next.delete(symbol);
          return next;
        });
        return null;
      }

      const data = response.data.data;
      if (!data || !Array.isArray(data) || data.length < 50) {
        setLoadingSymbols(prev => {
          const next = new Set(prev);
          next.delete(symbol);
          return next;
        });
        return null;
      }

      const volumeData = calculateVolumeData(data);
      const analysis = await engine.analyzeMarket(symbol, data, volumeData, {}, getSelectedProfile());

      const result = {
        symbol,
        timestamp: Date.now(),
        currentPrice: data[data.length - 1].close,
        ...analysis
      };

      analysisCache.current[symbol] = result;

      setLoadingSymbols(prev => {
        const next = new Set(prev);
        next.delete(symbol);
        return next;
      });

      return result;
    } catch (err) {
      console.error(`Failed to analyze ${symbol}:`, err);
      setLoadingSymbols(prev => {
        const next = new Set(prev);
        next.delete(symbol);
        return next;
      });
      return null;
    }
  }, [engine]);

  const analyzeAllSymbols = useCallback(async () => {
    try {
      const results = {};

      for (const symbol of selectedSymbols) {
        const data = await analyzeSymbol(symbol);
        if (data) {
          results[symbol] = data;
        }
      }

      setSymbolsData(results);
    } catch (err) {
      console.error('Error analyzing symbols:', err);
    }
  }, [selectedSymbols, analyzeSymbol]);

  useEffect(() => {
    analyzeAllSymbols();
    const interval = setInterval(analyzeAllSymbols, 30000);
    return () => clearInterval(interval);
  }, [analyzeAllSymbols]);

  const handleConfidenceChange = useCallback((value) => {
    setMinConfidence(value);
  }, []);

  useEffect(() => {
    if (!debouncedAnalyzeRef.current) {
      debouncedAnalyzeRef.current = createDebounce(() => {
        analyzeAllSymbols();
      }, 500);
    }
  }, [analyzeAllSymbols]);

  /**
   * Toggle symbol selection
   */
  const toggleSymbol = (symbol) => {
    setSelectedSymbols(prev => 
      prev.includes(symbol)
        ? prev.filter(s => s !== symbol)
        : [...prev, symbol].slice(0, 10) // Max 10 symbols
    );
  };

  const processedData = useMemo(() => {
    let results = Object.values(symbolsData);

    results = results.filter(d => d.confidence >= minConfidence);

    if (filterDirection) {
      results = results.filter(d => d.recommendation.direction === filterDirection);
    }

    results.sort((a, b) => {
      if (sortBy === 'confidence') {
        return b.confidence - a.confidence;
      } else if (sortBy === 'strength') {
        return b.recommendation.strength - a.recommendation.strength;
      } else if (sortBy === 'symbol') {
        return a.symbol.localeCompare(b.symbol);
      }
      return 0;
    });

    return results;
  }, [symbolsData, minConfidence, filterDirection, sortBy]);

  const directionCounts = useMemo(() => {
    const all = Object.values(symbolsData).filter(d => d.confidence >= minConfidence);
    return {
      BUY: all.filter(d => d.recommendation.direction === 'BUY').length,
      SELL: all.filter(d => d.recommendation.direction === 'SELL').length,
      HOLD: all.filter(d => d.recommendation.direction === 'HOLD').length
    };
  }, [symbolsData, minConfidence]);

  return (
    <div style={PanelContainerStyle}>
      <div style={PanelHeaderStyle}>
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>⚡ Multi-Symbol Monitor</h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
            Monitoring {selectedSymbols.length} symbols | {Object.keys(symbolsData).length} analyzed
          </p>
        </div>
        <button
          onClick={analyzeAllSymbols}
          disabled={loadingSymbols.size > 0}
          style={{
            padding: '8px 16px',
            background: loadingSymbols.size > 0 ? 'rgba(56, 189, 248, 0.1)' : 'rgba(56, 189, 248, 0.2)',
            color: '#38bdf8',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            borderRadius: '8px',
            cursor: loadingSymbols.size > 0 ? 'not-allowed' : 'pointer',
            fontWeight: 600,
            fontSize: '12px',
            transition: 'all 150ms ease'
          }}
        >
          {loadingSymbols.size > 0 ? `⟳ Analyzing (${loadingSymbols.size})...` : '🔄 Refresh'}
        </button>
      </div>

      <div style={ControlsGridStyle}>
        {/* Confidence Threshold */}
        <div>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '6px', fontWeight: 600 }}>
            Min Confidence: {(minConfidence * 100).toFixed(0)}%
          </div>
          <input
            type="range"
            min="0.3"
            max="0.95"
            step="0.05"
            value={minConfidence}
            onChange={(e) => handleConfidenceChange(parseFloat(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>

        <div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={SelectStyle}
          >
            <option value="confidence">Sort by Confidence</option>
            <option value="strength">Sort by Strength</option>
            <option value="symbol">Sort by Symbol</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={() => setFilterDirection(filterDirection === 'BUY' ? null : 'BUY')}
            style={SmallButtonStyle(filterDirection === 'BUY', 'success')}
          >
            📈 {directionCounts.BUY}
          </button>
          <button
            onClick={() => setFilterDirection(filterDirection === 'SELL' ? null : 'SELL')}
            style={SmallButtonStyle(filterDirection === 'SELL', 'danger')}
          >
            📉 {directionCounts.SELL}
          </button>
        </div>
      </div>

      {/* Symbol Selection */}
      <div style={{
        marginBottom: '20px',
        paddingBottom: '16px',
        borderBottom: '1px solid rgba(71, 85, 105, 0.15)'
      }}>
        <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '8px', fontWeight: 600 }}>
          SELECT SYMBOLS ({selectedSymbols.length}/10)
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {availableSymbols.map(symbol => (
            <button
              key={symbol}
              onClick={() => toggleSymbol(symbol)}
              style={SmallButtonStyle(selectedSymbols.includes(symbol), 'primary')}
            >
              {symbol}
            </button>
          ))}
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
        gap: '12px'
      }}>
        {processedData.length > 0 ? (
          processedData.map(data => (
            <SymbolCard key={data.symbol} data={data} isLoading={loadingSymbols.has(data.symbol)} />
          ))
        ) : (
          <div style={{
            gridColumn: '1 / -1',
            textAlign: 'center',
            padding: '40px 20px',
            color: '#94a3b8'
          }}>
            {loadingSymbols.size > 0 ? (
              <>
                <div style={{ fontSize: '14px', marginBottom: '12px' }}>⟳ Analyzing symbols...</div>
                <div style={{ fontSize: '12px' }}>This usually takes 5-10 seconds</div>
              </>
            ) : (
              <>
                <div style={{ fontSize: '14px', marginBottom: '12px' }}>No signals matching your filters</div>
                <div style={{ fontSize: '12px' }}>Try adjusting confidence threshold or filter</div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function InfiniteMonitorMultiSymbolDashboard() {
  return (
    <MonitorErrorBoundary>
      <InfiniteMonitorMultiSymbolDashboardContent />
    </MonitorErrorBoundary>
  );
}

const SymbolCard = React.memo(({ data, isLoading }) => {
  const colors = getDirectionColor(data.recommendation.direction);
  const stale = isDataStale(data.timestamp);
  const freshness = getDataFreshnessText(data.timestamp);

  return (
    <div
      style={SymbolCardBaseStyle(colors.hex, colors.rgb)}
      className="symbol-card-hover"
    >
      {isLoading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.3)',
          borderRadius: '10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '20px'
        }}>
          ⟳
        </div>
      )}

      <div style={{ marginBottom: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '14px', fontWeight: 800, color: '#e2e8f0' }}>
            {data.symbol}
          </div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: colors.hex }}>
            {data.recommendation.direction === 'BUY' ? '📈' : '📉'} {data.recommendation.direction}
          </div>
        </div>
        <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
          ${data.currentPrice?.toFixed(2) || 'N/A'}
        </div>
        <div style={DataFreshnessStyle(stale)}>
          {stale ? '⚠️' : '✓'} {freshness}
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '8px',
        marginBottom: '12px'
      }}>
        <div style={{
          background: 'rgba(56, 189, 248, 0.1)',
          borderRadius: '6px',
          padding: '8px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '10px', color: '#94a3b8' }}>Confidence</div>
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#38bdf8', marginTop: '2px' }}>
            {(data.confidence * 100).toFixed(0)}%
          </div>
        </div>

        <div style={{
          background: `rgba(${colors.rgb}, 0.1)`,
          borderRadius: '6px',
          padding: '8px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '10px', color: '#94a3b8' }}>Strength</div>
          <div style={{ fontSize: '14px', fontWeight: 700, color: colors.hex, marginTop: '2px' }}>
            {(data.recommendation.strength * 100).toFixed(0)}%
          </div>
        </div>
      </div>

      <div style={{
        background: 'rgba(30, 41, 59, 0.4)',
        borderRadius: '6px',
        padding: '8px',
        fontSize: '11px',
        color: '#94a3b8'
      }}>
        <span>Risk: </span>
        <span style={{ color: '#e2e8f0', fontWeight: 600 }}>
          {data.metrics?.riskMetrics?.overallRiskLevel || 'N/A'}
        </span>
      </div>
    </div>
  );
}, (prevProps, nextProps) => 
  prevProps.data.symbol === nextProps.data.symbol && 
  prevProps.data.confidence === nextProps.data.confidence &&
  prevProps.isLoading === nextProps.isLoading &&
  prevProps.data.timestamp === nextProps.data.timestamp
);

SymbolCard.displayName = 'SymbolCard';