/**
 * All Currencies Display Component
 * Shows all available Forex currencies from all 4 exchanges
 * Organized by exchange and currency type
 */

import React, { useMemo } from 'react';
import {
  getAllExchangeMappings,
  getAllForexPairs,
  getForexPairFrequency
} from '../utils/SymbolConverter';

const CurrencyCardStyle = {
  background: 'rgba(15, 23, 42, 0.85)',
  borderRadius: '12px',
  padding: '16px',
  border: '1px solid rgba(148, 163, 184, 0.25)',
  color: '#e2e8f0',
  marginBottom: '12px'
};

const ExchangeHeaderStyle = {
  fontSize: '13px',
  fontWeight: 700,
  color: '#38bdf8',
  marginBottom: '8px',
  paddingBottom: '6px',
  borderBottom: '1px solid rgba(56, 189, 248, 0.2)',
  textTransform: 'uppercase',
  letterSpacing: '0.05em'
};

const CurrencyTagStyle = (count) => ({
  display: 'inline-block',
  background: count > 1 ? 'rgba(34, 197, 94, 0.15)' : 'rgba(56, 189, 248, 0.15)',
  color: count > 1 ? '#22c55e' : '#38bdf8',
  padding: '4px 8px',
  borderRadius: '6px',
  fontSize: '11px',
  fontWeight: 600,
  marginRight: '6px',
  marginBottom: '6px',
  border: count > 1 ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(56, 189, 248, 0.3)'
});

const CountBadgeStyle = {
  display: 'inline-block',
  background: 'rgba(249, 115, 22, 0.2)',
  color: '#fb923c',
  padding: '2px 6px',
  borderRadius: '4px',
  fontSize: '10px',
  fontWeight: 700,
  marginLeft: '4px'
};

export function AllCurrenciesDisplay() {
  const exchangeMappings = useMemo(() => getAllExchangeMappings(), []);
  const allForexPairs = useMemo(() => getAllForexPairs(), []);
  const pairFrequency = useMemo(() => getForexPairFrequency(), []);

  return (
    <div style={{ padding: '0' }}>
      {/* Summary Section */}
      <div style={CurrencyCardStyle}>
        <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
          <span style={{ color: '#38bdf8', fontWeight: 700 }}>
            {allForexPairs.length}
          </span>
          {' '}unique Forex pairs available across all 4 exchanges
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {allForexPairs.map(pair => {
            const count = pairFrequency[pair] || 1;
            return (
              <div key={pair} style={CurrencyTagStyle(count)}>
                {pair}
                {count > 1 && <span style={CountBadgeStyle}>×{count}</span>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Per-Exchange Breakdown */}
      {Object.entries(exchangeMappings).map(([exchange, mapping]) => (
        <div key={exchange} style={CurrencyCardStyle}>
          <div style={ExchangeHeaderStyle}>
            {exchange.toUpperCase()}
            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 400, marginLeft: '8px' }}>
              ({Object.keys(mapping).length} symbols)
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {Object.entries(mapping).map(([symbol, forex]) => (
              <div
                key={`${exchange}-${symbol}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '11px',
                  background: 'rgba(71, 85, 105, 0.15)',
                  color: '#cbd5e1',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1px solid rgba(71, 85, 105, 0.2)'
                }}
              >
                <span style={{ color: '#94a3b8' }}>{symbol}</span>
                <span style={{ color: '#38bdf8', fontWeight: 600 }}>→</span>
                <span style={{ color: '#22c55e', fontWeight: 700 }}>{forex}</span>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Legend */}
      <div style={{
        ...CurrencyCardStyle,
        background: 'rgba(15, 23, 42, 0.5)',
        fontSize: '11px',
        color: '#94a3b8'
      }}>
        <div style={{ marginBottom: '6px', color: '#64748b' }}>📋 Legend:</div>
        <div style={{ marginBottom: '4px' }}>
          <span style={{ color: '#fb923c', fontWeight: 600 }}>×N</span>
          {' '} = Available on N exchanges
        </div>
        <div>
          <span style={{ color: '#22c55e', fontWeight: 600 }}>Forex →</span>
          {' '} = IQCent trading pair for signals
        </div>
      </div>
    </div>
  );
}

export default AllCurrenciesDisplay;