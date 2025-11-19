import React, { useState, useEffect } from 'react';
import { memoize, memoizeWithExpiration, memoizeLRU, memoizeAsync } from '../utils/memoize';
import { useMemoized, useMemoizedValue, useMemoizedFetch } from '../hooks/useMemoized';

// Example 1: Basic memoization for expensive calculations
// This function calculates moving average - could be expensive with large datasets
const calculateMovingAverage = (prices, period) => {
  console.log(`Calculating ${period}-period moving average for ${prices.length} prices`);
  
  if (prices.length < period) return [];
  
  const result = [];
  for (let i = period - 1; i < prices.length; i++) {
    const sum = prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
    result.push(sum / period);
  }
  
  return result;
};

// Memoized version
const memoizedMovingAverage = memoize(calculateMovingAverage);

// Example 2: Time-based memoization for API calls
const fetchCryptoPrice = async (symbol) => {
  console.log(`Fetching price for ${symbol}...`);
  // Simulate API call
  const response = await fetch(`https://api.example.com/crypto/${symbol}`);
  return response.json();
};

// Memoized version with 5-minute expiration
const memoizedFetchPrice = memoizeWithExpiration(fetchCryptoPrice, 5 * 60 * 1000);

// Example 3: LRU cache for storing recent user interactions
const getUserTradingHistory = (userId, page) => {
  console.log(`Fetching trading history for user ${userId}, page ${page}`);
  // Simulate database query
  return { userId, page, trades: [] };
};

// Memoized version with max 20 recent queries
const memoizedUserHistory = memoizeLRU(getUserTradingHistory, 20);

// Example component showing how to use the memoization utilities
function MemoizationExamples() {
  const [prices, setPrices] = useState([100, 105, 110, 108, 112, 115, 113, 116, 120]);
  const [period, setPeriod] = useState(3);
  const [symbol, setSymbol] = useState('BTC');
  
  // Example 1: Using the memoized function directly
  const movingAverage = memoizedMovingAverage(prices, period);
  
  // Example 2: Using the React hook for memoization
  const calculateRSI = useMemoized((prices, period) => {
    console.log(`Calculating RSI with period ${period}`);
    // Simplified RSI calculation
    return prices.map((_, i) => 
      i < period ? 50 : Math.random() * 100
    );
  }, {}, []);
  
  const rsiValues = calculateRSI(prices, 14);
  
  // Example 3: Memoizing a computed value
  const priceStats = useMemoizedValue(() => {
    console.log('Computing price statistics...');
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
    return { min, max, avg };
  }, [prices]);
  
  // Example 4: Memoized async fetch
  const fetchData = useMemoizedFetch(async (symbol) => {
    console.log(`Fetching data for ${symbol}...`);
    // Simulate API call
    return { price: Math.random() * 50000, symbol };
  }, [symbol], { maxAge: 30000 }); // 30 seconds cache
  
  const [priceData, setPriceData] = useState(null);
  
  useEffect(() => {
    const getData = async () => {
      const data = await fetchData(symbol);
      setPriceData(data);
    };
    getData();
  }, [fetchData, symbol]);
  
  // Add a new price point
  const addPrice = () => {
    const lastPrice = prices[prices.length - 1];
    const newPrice = lastPrice * (0.95 + Math.random() * 0.1);
    setPrices([...prices, Math.round(newPrice)]);
  };
  
  return (
    <div className="memoization-examples">
      <h2>Memoization Examples</h2>
      
      <section>
        <h3>Example 1: Memoized Moving Average</h3>
        <div>
          <button onClick={addPrice}>Add Random Price</button>
          <select value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
            {[2, 3, 5, 10].map(p => (
              <option key={p} value={p}>{p}-period MA</option>
            ))}
          </select>
        </div>
        <div>
          <p>Prices: {prices.join(', ')}</p>
          <p>Moving Average ({period}-period): {movingAverage.join(', ')}</p>
        </div>
      </section>
      
      <section>
        <h3>Example 2: Memoized RSI Calculation</h3>
        <p>RSI Values: {rsiValues.slice(-5).join(', ')}...</p>
      </section>
      
      <section>
        <h3>Example 3: Memoized Price Statistics</h3>
        <p>Min: {priceStats.min}, Max: {priceStats.max}, Avg: {priceStats.avg.toFixed(2)}</p>
      </section>
      
      <section>
        <h3>Example 4: Memoized API Fetch</h3>
        <div>
          <select value={symbol} onChange={(e) => setSymbol(e.target.value)}>
            {['BTC', 'ETH', 'XRP', 'DOGE'].map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        {priceData && (
          <p>
            {priceData.symbol} Price: ${priceData.price.toFixed(2)}
            <br />
            <small>(Cached for 30 seconds)</small>
          </p>
        )}
      </section>
      
      <div className="info-box">
        <h3>Memoization Benefits</h3>
        <ul>
          <li>Prevents expensive recalculations</li>
          <li>Reduces API calls</li>
          <li>Improves UI responsiveness</li>
          <li>Optimizes React rendering</li>
        </ul>
        <p>
          <strong>Note:</strong> Check the console to see when calculations are actually performed
          versus when cached results are used.
        </p>
      </div>
    </div>
  );
}

export default MemoizationExamples;