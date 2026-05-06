/**
 * Unified Market Data Hook
 * Replaces multiple useEffect hooks in App.jsx with a single consolidated data fetching strategy
 * Now supports API key management and multi-provider fallback
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import dataService from '../services/DataService';
import { unifiedMarketDataService } from '../services/UnifiedMarketDataService';
import { apiKeyManager } from '../services/ApiKeyManager';

export const useUnifiedMarketData = (symbol, options = {}) => {
  const {
    enableWebSocket = true,
    refreshInterval = 30000,
    autoRefresh = true,
    includeOrderBook = true,
    includeHistorical = false
  } = options;

  // Consolidated state for all data types
  const [data, setData] = useState({
    // CoinGecko market data
    marketData: null,
    
    // Binance REST data
    binanceDataREST: null,
    
    // Binance WebSocket data
    binanceDataWS: null,
    
    // Order book data
    orderBookData: null,
    
    // Historical data for backtesting
    historicalData: null,
    
    // Derived data
    newsSentiment: 'Neutral',
    aiPrediction: 'Hold'
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [lastUpdate, setLastUpdate] = useState(null);

  // Refs for cleanup
  const unsubscribeRef = useRef(null);
  const wsCleanupRef = useRef(null);
  const refreshIntervalRef = useRef(null);
  const sentimentIntervalRef = useRef(null);

  // Fetch all data types in a single consolidated request
  const fetchAllData = useCallback(async () => {
    if (!symbol) return;

    try {
      setLoading(true);
      setError(null);
      setConnectionStatus('connecting');

      // Determine what data types to fetch
      const dataTypes = ['market', 'binance'];
      if (includeOrderBook) dataTypes.push('orderbook');
      if (includeHistorical) dataTypes.push('historical');

      // Single consolidated API call
      const result = await dataService.getData(symbol, dataTypes);

      // Update state with all fetched data
      setData(prevData => ({
        ...prevData,
        marketData: result.market,
        binanceDataREST: result.binance,
        orderBookData: result.orderbook,
        historicalData: result.historical
      }));

      setConnectionStatus('connected');
      setLastUpdate(new Date());
    } catch (err) {
      setError(err.message);
      setConnectionStatus('error');
      console.error('Unified data fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [symbol, includeOrderBook, includeHistorical]);

  // Handle real-time data updates
  const handleDataUpdate = useCallback((update) => {
    setData(prevData => {
      const newData = { ...prevData };
      
      switch (update.type) {
        case 'market':
          newData.marketData = update.data;
          break;
        case 'binance':
          newData.binanceDataREST = update.data;
          break;
        case 'orderbook':
          newData.orderBookData = update.data;
          break;
        case 'websocket':
          newData.binanceDataWS = update.data;
          break;
        case 'historical':
          newData.historicalData = update.data;
          break;
      }
      
      return newData;
    });
    
    setLastUpdate(new Date());
    setConnectionStatus('connected');
  }, []);

  // Setup WebSocket for real-time updates
  const setupWebSocket = useCallback(() => {
    if (!enableWebSocket || !symbol) return;

    try {
      const cleanup = dataService.setupWebSocket(symbol, (wsData) => {
        setData(prevData => ({
          ...prevData,
          binanceDataWS: wsData
        }));
        setLastUpdate(new Date());
      });
      
      wsCleanupRef.current = cleanup;
    } catch (err) {
      console.error('WebSocket setup error:', err);
      setConnectionStatus('error');
    }
  }, [symbol, enableWebSocket]);

  // Generate sentiment analysis (replaces the sentiment useEffect in App.jsx)
  const generateSentiment = useCallback(() => {
    if (!data.marketData && !data.binanceDataREST) return;

    try {
      const priceChange = data.marketData?.market_data?.price_change_percentage_24h || 
                         parseFloat(data.binanceDataREST?.priceChangePercent) || 0;
      const volume = data.binanceDataREST?.volume || data.marketData?.market_data?.total_volume?.usd || 0;

      let sentimentScore = 0;

      // Price-based sentiment
      if (priceChange > 5) sentimentScore += 2;
      else if (priceChange > 2) sentimentScore += 1;
      else if (priceChange < -5) sentimentScore -= 2;
      else if (priceChange < -2) sentimentScore -= 1;

      // Volume-based sentiment
      if (volume > 100000) sentimentScore += 1;

      // Add some randomness to simulate news sentiment
      const randomFactor = (Math.random() - 0.5) * 2;
      sentimentScore += randomFactor;

      let sentiment = 'Neutral';
      if (sentimentScore > 2) sentiment = 'Strongly Positive';
      else if (sentimentScore > 0.5) sentiment = 'Positive';
      else if (sentimentScore < -2) sentiment = 'Strongly Negative';
      else if (sentimentScore < -0.5) sentiment = 'Negative';

      setData(prevData => ({
        ...prevData,
        newsSentiment: sentiment
      }));
    } catch (err) {
      console.error('Sentiment generation error:', err);
    }
  }, [data.marketData, data.binanceDataREST]);

  // Generate AI prediction (replaces the AI prediction useEffect in App.jsx)
  const generateAIPrediction = useCallback(() => {
    if (!data.marketData?.sparkline_in_7d?.price) return;

    try {
      const prices = data.marketData.sparkline_in_7d.price;
      if (prices.length === 0) return;

      const recentPrices = prices.slice(-24); // Last 24 hours
      const weekPrices = prices.slice(-72); // Last 3 days
      const allPrices = prices;

      let signals = [];

      // Short-term trend
      const shortTermChange = (recentPrices[recentPrices.length - 1] - recentPrices[0]) / recentPrices[0];
      if (shortTermChange > 0.02) signals.push('Buy');
      else if (shortTermChange < -0.02) signals.push('Sell');
      else signals.push('Hold');

      // Medium-term trend
      const mediumTermChange = (weekPrices[weekPrices.length - 1] - weekPrices[0]) / weekPrices[0];
      if (mediumTermChange > 0.05) signals.push('Buy');
      else if (mediumTermChange < -0.05) signals.push('Sell');
      else signals.push('Hold');

      // Long-term trend
      const longTermChange = (allPrices[allPrices.length - 1] - allPrices[0]) / allPrices[0];
      if (longTermChange > 0.1) signals.push('Buy');
      else if (longTermChange < -0.1) signals.push('Sell');
      else signals.push('Hold');

      // Determine overall prediction
      const buySignals = signals.filter(s => s === 'Buy').length;
      const sellSignals = signals.filter(s => s === 'Sell').length;

      let prediction = 'Hold';
      if (buySignals >= 2) prediction = 'Buy';
      else if (sellSignals >= 2) prediction = 'Sell';

      // Consider momentum
      const momentum = (allPrices[allPrices.length - 1] - allPrices[allPrices.length - 12]) / allPrices[allPrices.length - 12];
      if (Math.abs(momentum) > 0.03) {
        prediction = momentum > 0 ? 'Buy' : 'Sell';
      }

      setData(prevData => ({
        ...prevData,
        aiPrediction: prediction
      }));
    } catch (err) {
      console.error('AI prediction error:', err);
    }
  }, [data.marketData]);

  // Initialize data fetching and subscriptions
  useEffect(() => {
    if (!symbol) return;

    // Subscribe to data updates from the unified service
    unsubscribeRef.current = dataService.subscribe(
      symbol, 
      handleDataUpdate, 
      ['market', 'binance', 'orderbook', 'websocket']
    );

    // Fetch initial data
    fetchAllData();

    // Setup WebSocket if enabled
    if (enableWebSocket) {
      setupWebSocket();
    }

    // Setup auto-refresh
    if (autoRefresh && refreshInterval > 0) {
      refreshIntervalRef.current = setInterval(fetchAllData, refreshInterval);
    }

    // Setup sentiment analysis interval
    sentimentIntervalRef.current = setInterval(() => {
      generateSentiment();
      generateAIPrediction();
    }, 120000); // Every 120 seconds

    // Cleanup function
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
      if (wsCleanupRef.current) {
        wsCleanupRef.current();
      }
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
      if (sentimentIntervalRef.current) {
        clearInterval(sentimentIntervalRef.current);
      }
    };
  }, [symbol, fetchAllData, handleDataUpdate, enableWebSocket, setupWebSocket, autoRefresh, refreshInterval, generateSentiment, generateAIPrediction]);

  // Run sentiment and AI prediction when data changes
  useEffect(() => {
    generateSentiment();
  }, [generateSentiment]);

  useEffect(() => {
    generateAIPrediction();
  }, [generateAIPrediction]);

  // Manual refresh function
  const refresh = useCallback(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Force reconnect WebSocket
  const reconnectWebSocket = useCallback(() => {
    if (wsCleanupRef.current) {
      wsCleanupRef.current();
    }
    setupWebSocket();
  }, [setupWebSocket]);

  // Get current price from any available source
  const getCurrentPrice = useCallback(() => {
    if (data.binanceDataWS?.c) {
      return parseFloat(data.binanceDataWS.c);
    }
    if (data.binanceDataREST?.lastPrice) {
      return parseFloat(data.binanceDataREST.lastPrice);
    }
    if (data.marketData?.market_data?.current_price?.usd) {
      return data.marketData.market_data.current_price.usd;
    }
    return null;
  }, [data]);

  // Get 24h change from any available source
  const get24hChange = useCallback(() => {
    if (data.binanceDataWS?.P) {
      return parseFloat(data.binanceDataWS.P);
    }
    if (data.binanceDataREST?.priceChangePercent) {
      return parseFloat(data.binanceDataREST.priceChangePercent);
    }
    if (data.marketData?.market_data?.price_change_percentage_24h) {
      return data.marketData.market_data.price_change_percentage_24h;
    }
    return null;
  }, [data]);

  // Get volume from any available source
  const getVolume = useCallback(() => {
    if (data.binanceDataWS?.v) {
      return parseFloat(data.binanceDataWS.v);
    }
    if (data.binanceDataREST?.volume) {
      return parseFloat(data.binanceDataREST.volume);
    }
    if (data.marketData?.market_data?.total_volume?.usd) {
      return data.marketData.market_data.total_volume.usd;
    }
    return null;
  }, [data]);

  return {
    // Raw data (maintains compatibility with existing components)
    marketData: data.marketData,
    binanceDataREST: data.binanceDataREST,
    binanceDataWS: data.binanceDataWS,
    orderBookData: data.orderBookData,
    historicalData: data.historicalData,
    newsSentiment: data.newsSentiment,
    aiPrediction: data.aiPrediction,
    
    // Consolidated data access
    data,
    
    // Status
    loading,
    error,
    connectionStatus,
    lastUpdate,
    
    // Helper functions
    getCurrentPrice,
    get24hChange,
    getVolume,
    
    // Control functions
    refresh,
    reconnectWebSocket
  };
};

// Hook for multiple symbols with batch fetching
export const useUnifiedMultiSymbolData = (symbols, options = {}) => {
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({});

  const fetchMultipleData = useCallback(async () => {
    if (!symbols || symbols.length === 0) return;

    try {
      setLoading(true);
      const results = await dataService.batchFetch(symbols, options.dataTypes || ['market', 'binance']);
      
      const newData = {};
      const newErrors = {};
      
      Object.entries(results).forEach(([symbol, result]) => {
        if (result.error) {
          newErrors[symbol] = result.error;
        } else {
          newData[symbol] = result;
        }
      });
      
      setData(newData);
      setErrors(newErrors);
    } catch (err) {
      console.error('Error fetching multiple market data:', err);
    } finally {
      setLoading(false);
    }
  }, [symbols, options.dataTypes]);

  useEffect(() => {
    fetchMultipleData();
  }, [fetchMultipleData]);

  return {
    data,
    loading,
    errors,
    refresh: fetchMultipleData
  };
};

export default useUnifiedMarketData;