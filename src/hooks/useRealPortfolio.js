/**
 * Real Portfolio Hook
 * Manages real-time portfolio data from connected exchanges
 */

import { useState, useEffect, useCallback } from 'react';
import { coinbaseAdvancedTradeService } from '../services/CoinbaseAdvancedTradeService';

export const useRealPortfolio = () => {
  const [portfolioData, setPortfolioData] = useState(null);
  const [balances, setBalances] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState(null);

  // Check connection status
  const checkConnectionStatus = useCallback(() => {
    const status = coinbaseAdvancedTradeService.getConnectionStatus();
    setIsConnected(status.isConnected);
    setConnectionStatus(status);
    setLastUpdate(status.lastUpdate);
    return status;
  }, []);

  // Load portfolio data
  const loadPortfolioData = useCallback(async (forceRefresh = false) => {
    if (!isConnected) return;

    setIsLoading(true);
    setError(null);

    try {
      const [balanceData, portfolioValue] = await Promise.all([
        coinbaseAdvancedTradeService.getAccountBalances(forceRefresh),
        coinbaseAdvancedTradeService.getPortfolioValue()
      ]);

      setBalances(balanceData);
      setPortfolioData(portfolioValue);
      setLastUpdate(Date.now());
      
      return { balances: balanceData, portfolio: portfolioValue };
    } catch (error) {
      console.error('Failed to load portfolio data:', error);
      setError(error.message);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [isConnected]);

  // Connect to exchange
  const connect = useCallback(async (apiKey, privateKey, passphrase = null) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await coinbaseAdvancedTradeService.initialize(apiKey, privateKey, passphrase);
      
      if (result.success) {
        setIsConnected(true);
        await loadPortfolioData(true);
        return { success: true, apiType: result.apiType };
      } else {
        setError(result.error);
        return { success: false, error: result.error };
      }
    } catch (error) {
      setError(error.message);
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  }, [loadPortfolioData]);

  // Disconnect from exchange
  const disconnect = useCallback(() => {
    coinbaseAdvancedTradeService.disconnect();
    setIsConnected(false);
    setPortfolioData(null);
    setBalances([]);
    setError(null);
    setLastUpdate(null);
    setConnectionStatus(null);
  }, []);

  // Refresh portfolio data
  const refresh = useCallback(async () => {
    return await loadPortfolioData(true);
  }, [loadPortfolioData]);

  // Get portfolio summary
  const getPortfolioSummary = useCallback(() => {
    if (!portfolioData) return null;

    const totalValue = portfolioData.totalValue;
    const totalAssets = portfolioData.breakdown.length;
    const activeAssets = portfolioData.breakdown.filter(item => item.valueUSD >= 1).length;
    
    const largestHolding = portfolioData.breakdown.reduce((max, item) => 
      item.valueUSD > max.valueUSD ? item : max, 
      portfolioData.breakdown[0] || { valueUSD: 0, percentage: 0 }
    );

    const diversificationScore = totalAssets > 0 ? (100 - largestHolding.percentage) : 0;

    return {
      totalValue,
      totalAssets,
      activeAssets,
      largestHolding,
      diversificationScore,
      lastUpdate
    };
  }, [portfolioData, lastUpdate]);

  // Get balance for specific currency
  const getBalanceForCurrency = useCallback((currency) => {
    return balances.find(balance => balance.currency === currency) || null;
  }, [balances]);

  // Get top holdings
  const getTopHoldings = useCallback((limit = 5) => {
    if (!portfolioData?.breakdown) return [];
    
    return portfolioData.breakdown
      .sort((a, b) => b.valueUSD - a.valueUSD)
      .slice(0, limit);
  }, [portfolioData]);

  // Calculate portfolio allocation
  const getPortfolioAllocation = useCallback(() => {
    if (!portfolioData?.breakdown) return [];

    const categories = {
      'Stablecoins': ['USD', 'USDC', 'USDT', 'DAI', 'BUSD'],
      'Major Crypto': ['BTC', 'ETH'],
      'Altcoins': [] // Everything else
    };

    const allocation = {
      'Stablecoins': { value: 0, percentage: 0, assets: [] },
      'Major Crypto': { value: 0, percentage: 0, assets: [] },
      'Altcoins': { value: 0, percentage: 0, assets: [] }
    };

    portfolioData.breakdown.forEach(item => {
      let category = 'Altcoins';
      
      if (categories['Stablecoins'].includes(item.currency)) {
        category = 'Stablecoins';
      } else if (categories['Major Crypto'].includes(item.currency)) {
        category = 'Major Crypto';
      }

      allocation[category].value += item.valueUSD;
      allocation[category].percentage += item.percentage;
      allocation[category].assets.push(item);
    });

    return allocation;
  }, [portfolioData]);

  // Initialize and set up event listeners
  useEffect(() => {
    // Check initial connection status
    checkConnectionStatus();

    // Listen for balance updates
    const handleBalanceUpdate = (event) => {
      const { balances: newBalances, timestamp } = event.detail;
      setBalances(newBalances);
      setLastUpdate(timestamp);
      
      // Refresh portfolio value when balances update
      if (isConnected) {
        coinbaseAdvancedTradeService.getPortfolioValue()
          .then(setPortfolioData)
          .catch(console.error);
      }
    };

    window.addEventListener('coinbaseBalanceUpdate', handleBalanceUpdate);

    // Load initial data if connected
    if (isConnected) {
      loadPortfolioData();
    }

    return () => {
      window.removeEventListener('coinbaseBalanceUpdate', handleBalanceUpdate);
    };
  }, [checkConnectionStatus, isConnected, loadPortfolioData]);

  return {
    // State
    portfolioData,
    balances,
    isConnected,
    isLoading,
    error,
    lastUpdate,
    connectionStatus,
    
    // Actions
    connect,
    disconnect,
    refresh,
    loadPortfolioData,
    checkConnectionStatus,
    
    // Computed values
    portfolioSummary: getPortfolioSummary(),
    getBalanceForCurrency,
    getTopHoldings,
    getPortfolioAllocation
  };
};