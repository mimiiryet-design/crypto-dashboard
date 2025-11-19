import React, { useState, useEffect, useCallback } from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement, Title } from 'chart.js';
import { Pie, Line } from 'react-chartjs-2';
import { portfolioManager } from '../services/PortfolioManager';
import { useRealPortfolio } from '../hooks/useRealPortfolio';

// Register Chart.js components
ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement, Title);

const PortfolioManagementPanel = ({ marketData, selectedSymbol, onRiskLevelChange }) => {
  // Real portfolio hook
  const { 
    portfolioData: realPortfolioData, 
    balances: realBalances, 
    isConnected: isRealPortfolioConnected,
    isLoading: isRealPortfolioLoading,
    error: realPortfolioError,
    loadPortfolioData,
    getPortfolioSummary: getRealPortfolioSummary
  } = useRealPortfolio();

  // Loading and error states
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false);
  
  // Portfolio state (combining real and local data)
  const [portfolioSummary, setPortfolioSummary] = useState(null);
  const [positions, setPositions] = useState([]);
  const [recentTrades, setRecentTrades] = useState([]);
  const [balanceHistory, setBalanceHistory] = useState([]);
  
  // Balance management state
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [allocateAmount, setAllocateAmount] = useState('');
  const [modalError, setModalError] = useState(null);

  // Risk management state
  const [riskLevel, setRiskLevel] = useState('medium');
  const [riskSettings, setRiskSettings] = useState({
    low: {
      maxPositionSize: 0.05, // 5% max per position
      maxPortfolioRisk: 0.01, // 1% max portfolio risk
      stopLossPercentage: 2,
      takeProfitRatio: 2,
      maxDailyTrades: 3,
      description: 'Conservative approach with minimal risk'
    },
    medium: {
      maxPositionSize: 0.10, // 10% max per position
      maxPortfolioRisk: 0.02, // 2% max portfolio risk
      stopLossPercentage: 3,
      takeProfitRatio: 2.5,
      maxDailyTrades: 5,
      description: 'Balanced risk-reward approach'
    },
    high: {
      maxPositionSize: 0.20, // 20% max per position
      maxPortfolioRisk: 0.05, // 5% max portfolio risk
      stopLossPercentage: 5,
      takeProfitRatio: 3,
      maxDailyTrades: 10,
      description: 'Aggressive approach for higher returns'
    }
  });

  // Bot status state
  const [botStatus, setBotStatus] = useState({
    isActive: false,
    activeTrades: 0,
    todaysTrades: 0,
    lastTradeTime: null,
    performance: {
      winRate: 0,
      totalTrades: 0,
      profitLoss: 0
    }
  });

  // UI state
  const [activeTab, setActiveTab] = useState('overview');
  const [showRiskSettings, setShowRiskSettings] = useState(false);
  const [showDebugInfo, setShowDebugInfo] = useState(false);

  // Debug logging utility
  const debugLog = useCallback((message, data = null) => {
    const timestamp = new Date().toISOString();
    console.log(`[PortfolioPanel ${timestamp}] ${message}`, data || '');
  }, []);

  // Error handling utility
  const handleError = useCallback((error, context) => {
    const errorMessage = error?.message || 'Unknown error occurred';
    debugLog(`ERROR in ${context}: ${errorMessage}`, error);
    setError(`${context}: ${errorMessage}`);
  }, [debugLog]);

  // Combine real and local portfolio data
  const combinePortfolioData = useCallback(() => {
    try {
      debugLog('Combining real and local portfolio data...');
      
      // Get local portfolio data
      const localSummary = portfolioManager.getPortfolioSummary();
      debugLog('Local portfolio summary:', localSummary);
      
      // Get real portfolio data
      const realSummary = getRealPortfolioSummary();
      debugLog('Real portfolio summary:', realSummary);
      
      // Combine the data - prioritize real portfolio values but include local bot allocation
      const combinedSummary = {
        // Real portfolio values (from Coinbase)
        totalValue: realPortfolioData?.totalValue || 0,
        realPortfolioValue: realPortfolioData?.totalValue || 0,
        realBalances: realBalances || [],
        
        // Local portfolio management values
        cashBalance: localSummary.cashBalance,
        botAllocation: localSummary.botAllocation,
        totalDeposited: localSummary.totalDeposited,
        
        // Combined total
        totalPortfolioValue: (realPortfolioData?.totalValue || 0) + localSummary.cashBalance + localSummary.botAllocation,
        
        // Local trading data
        totalInvested: localSummary.totalInvested,
        totalPnL: localSummary.totalPnL,
        totalPnLPercent: localSummary.totalPnLPercent,
        positionCount: localSummary.positionCount,
        
        // Recalculated percentages
        cashPercentage: 0,
        botPercentage: 0,
        cryptoPercentage: 0,
        realCryptoPercentage: 0,
        
        lastUpdate: Date.now(),
        isConnectedToRealPortfolio: isRealPortfolioConnected
      };
      
      // Calculate percentages
      const total = combinedSummary.totalPortfolioValue;
      if (total > 0) {
        combinedSummary.cashPercentage = (combinedSummary.cashBalance / total) * 100;
        combinedSummary.botPercentage = (combinedSummary.botAllocation / total) * 100;
        combinedSummary.cryptoPercentage = (localSummary.totalValue / total) * 100;
        combinedSummary.realCryptoPercentage = ((realPortfolioData?.totalValue || 0) / total) * 100;
      }
      
      debugLog('Combined portfolio summary:', combinedSummary);
      return combinedSummary;
      
    } catch (error) {
      handleError(error, 'Combining portfolio data');
      return portfolioManager.getPortfolioSummary(); // Fallback to local data
    }
  }, [realPortfolioData, realBalances, isRealPortfolioConnected, getRealPortfolioSummary, debugLog, handleError]);

  // Safe data loading with error handling
  const loadLocalPortfolioData = useCallback(async () => {
    try {
      debugLog('Starting portfolio data initialization...');
      setIsLoading(true);
      setError(null);

      // Load portfolio data from PortfolioManager
      debugLog('Loading local portfolio data from storage...');
      portfolioManager.loadFromStorage();
      
      // Load real portfolio data if connected
      if (isRealPortfolioConnected) {
        debugLog('Loading real portfolio data...');
        try {
          await loadPortfolioData();
        } catch (realError) {
          debugLog('Failed to load real portfolio data:', realError);
        }
      }
      
      // Get local data
      debugLog('Fetching current positions...');
      const currentPositions = portfolioManager.getPositions();
      debugLog(`Loaded ${currentPositions.length} positions`, currentPositions);
      
      debugLog('Fetching recent trades...');
      const trades = portfolioManager.getRecentTrades(10);
      debugLog(`Loaded ${trades.length} recent trades`, trades);
      
      debugLog('Fetching balance history...');
      const history = portfolioManager.getBalanceHistory(20);
      debugLog(`Loaded ${history.length} balance history entries`, history);
      
      // Combine and update state
      const combinedSummary = combinePortfolioData();
      setPortfolioSummary(combinedSummary);
      setPositions(currentPositions);
      setRecentTrades(trades);
      setBalanceHistory(history);

      debugLog('Setting up portfolio update subscription...');
      // Subscribe to portfolio updates
      const unsubscribe = portfolioManager.subscribe((updatedSummary) => {
        try {
          debugLog('Portfolio update received', updatedSummary);
          setPortfolioSummary(updatedSummary);
          setPositions(portfolioManager.getPositions());
          setRecentTrades(portfolioManager.getRecentTrades(10));
          setBalanceHistory(portfolioManager.getBalanceHistory(20));
        } catch (error) {
          handleError(error, 'Portfolio subscription update');
        }
      });

      // Load bot status with error handling
      debugLog('Loading bot status from localStorage...');
      const savedBotStatus = localStorage.getItem('botStatus');
      if (savedBotStatus) {
        try {
          const parsed = JSON.parse(savedBotStatus);
          debugLog('Bot status loaded', parsed);
          setBotStatus(prev => ({ ...prev, ...parsed }));
        } catch (error) {
          handleError(error, 'Loading bot status');
        }
      }

      // Load risk level with error handling
      debugLog('Loading risk level from localStorage...');
      const savedRiskLevel = localStorage.getItem('riskLevel');
      if (savedRiskLevel) {
        debugLog(`Risk level loaded: ${savedRiskLevel}`);
        setRiskLevel(savedRiskLevel);
      }

      // Clear any existing demo data from localStorage (one-time cleanup)
      debugLog('Performing demo data cleanup...');
      const hasCleanedDemoData = localStorage.getItem('demoDataCleared');
      if (!hasCleanedDemoData) {
        debugLog('Cleaning up demo data...');
        localStorage.removeItem('crypto-portfolio'); // Correct key used by PortfolioManager
        localStorage.removeItem('portfolioData'); // Legacy key cleanup
        localStorage.setItem('demoDataCleared', 'true');
        debugLog('Demo data cleanup completed');
      }
      
      setIsInitialized(true);
      setIsLoading(false);
      debugLog('Portfolio initialization completed successfully');

      return unsubscribe;
    } catch (error) {
      handleError(error, 'Portfolio initialization');
      setIsLoading(false);
    }
  }, [debugLog, handleError]);

  // Initialize portfolio data
  useEffect(() => {
    loadLocalPortfolioData();
  }, [loadLocalPortfolioData]);

  // Update combined data when real portfolio data changes
  useEffect(() => {
    if (isInitialized && (realPortfolioData || realBalances)) {
      debugLog('Real portfolio data updated, recombining...');
      const combinedSummary = combinePortfolioData();
      setPortfolioSummary(combinedSummary);
    }
  }, [realPortfolioData, realBalances, isInitialized, combinePortfolioData, debugLog]);

  // Update positions with current market data
  useEffect(() => {
    if (marketData && selectedSymbol && isInitialized) {
      try {
        debugLog(`Updating position for ${selectedSymbol} with price ${marketData.price}`);
        portfolioManager.updatePosition(selectedSymbol, marketData.price);
      } catch (error) {
        handleError(error, `Updating position for ${selectedSymbol}`);
      }
    }
  }, [marketData, selectedSymbol, isInitialized, debugLog, handleError]);

  // Balance management functions with error handling
  const handleDeposit = useCallback(() => {
    try {
      setModalError(null);
      const amount = parseFloat(depositAmount);
      debugLog(`Attempting to deposit: $${amount}`);
      
      if (isNaN(amount) || amount <= 0) {
        throw new Error('Please enter a valid deposit amount greater than 0');
      }
      
      portfolioManager.depositFunds(amount, 'Manual deposit');
      portfolioManager.saveToStorage();
      setDepositAmount('');
      setShowDepositModal(false);
      debugLog(`Successfully deposited: $${amount}`);
    } catch (error) {
      setModalError(error.message);
      handleError(error, 'Deposit funds');
    }
  }, [depositAmount, debugLog, handleError]);

  const handleWithdraw = useCallback(() => {
    try {
      setModalError(null);
      const amount = parseFloat(withdrawAmount);
      debugLog(`Attempting to withdraw: $${amount}`);
      
      if (isNaN(amount) || amount <= 0) {
        throw new Error('Please enter a valid withdrawal amount greater than 0');
      }
      
      if (!portfolioSummary) {
        throw new Error('Portfolio summary not available');
      }
      
      if (amount > portfolioSummary.cashBalance) {
        throw new Error(`Insufficient funds. Available: $${portfolioSummary.cashBalance.toFixed(2)}`);
      }
      
      portfolioManager.withdrawFunds(amount, 'Manual withdrawal');
      portfolioManager.saveToStorage();
      setWithdrawAmount('');
      setShowWithdrawModal(false);
      debugLog(`Successfully withdrew: $${amount}`);
    } catch (error) {
      setModalError(error.message);
      handleError(error, 'Withdraw funds');
    }
  }, [withdrawAmount, portfolioSummary, debugLog, handleError]);

  const handleAllocateToBot = useCallback(() => {
    try {
      setModalError(null);
      const amount = parseFloat(allocateAmount);
      debugLog(`Attempting to allocate to bot: $${amount}`);
      
      if (isNaN(amount) || amount <= 0) {
        throw new Error('Please enter a valid allocation amount greater than 0');
      }
      
      if (!portfolioSummary) {
        throw new Error('Portfolio summary not available');
      }
      
      if (amount > portfolioSummary.cashBalance) {
        throw new Error(`Insufficient funds. Available: $${portfolioSummary.cashBalance.toFixed(2)}`);
      }
      
      portfolioManager.allocateToBot(amount);
      portfolioManager.saveToStorage();
      setAllocateAmount('');
      setShowAllocateModal(false);
      debugLog(`Successfully allocated to bot: $${amount}`);
    } catch (error) {
      setModalError(error.message);
      handleError(error, 'Allocate to bot');
    }
  }, [allocateAmount, portfolioSummary, debugLog, handleError]);

  const handleDeallocateFromBot = useCallback((amount) => {
    try {
      debugLog(`Attempting to deallocate from bot: $${amount}`);
      
      if (isNaN(amount) || amount <= 0) {
        throw new Error('Invalid deallocation amount');
      }
      
      if (!portfolioSummary) {
        throw new Error('Portfolio summary not available');
      }
      
      if (amount > portfolioSummary.botAllocation) {
        throw new Error(`Insufficient bot allocation. Available: $${portfolioSummary.botAllocation.toFixed(2)}`);
      }
      
      portfolioManager.deallocateFromBot(amount);
      portfolioManager.saveToStorage();
      debugLog(`Successfully deallocated from bot: $${amount}`);
    } catch (error) {
      handleError(error, 'Deallocate from bot');
    }
  }, [portfolioSummary, debugLog, handleError]);

  // Modal management functions
  const closeDepositModal = useCallback(() => {
    setShowDepositModal(false);
    setDepositAmount('');
    setModalError(null);
  }, []);

  const closeWithdrawModal = useCallback(() => {
    setShowWithdrawModal(false);
    setWithdrawAmount('');
    setModalError(null);
  }, []);

  const closeAllocateModal = useCallback(() => {
    setShowAllocateModal(false);
    setAllocateAmount('');
    setModalError(null);
  }, []);

  // Handle risk level change with error handling
  const handleRiskLevelChange = useCallback((newRiskLevel) => {
    try {
      debugLog(`Changing risk level from ${riskLevel} to ${newRiskLevel}`);
      setRiskLevel(newRiskLevel);
      if (onRiskLevelChange) {
        onRiskLevelChange(newRiskLevel);
      }
      localStorage.setItem('riskLevel', newRiskLevel);
      debugLog(`Risk level successfully changed to ${newRiskLevel}`);
    } catch (error) {
      handleError(error, 'Risk level change');
    }
  }, [riskLevel, onRiskLevelChange, debugLog, handleError]);

  // Prepare portfolio allocation chart data with error handling
  const prepareAllocationData = useCallback(() => {
    try {
      debugLog('Preparing allocation chart data...');
      
      if (!portfolioSummary || portfolioSummary.totalPortfolioValue === 0) {
        debugLog('No portfolio data available for allocation chart');
        return { labels: [], datasets: [] };
      }
      
      // Include real portfolio data in the chart
      const labels = ['Available Cash', 'Bot Allocation', 'Local Crypto', 'Real Crypto (Coinbase)'];
      const chartData = [
        portfolioSummary.cashBalance,
        portfolioSummary.botAllocation,
        portfolioSummary.totalValue || 0, // Local crypto positions
        portfolioSummary.realPortfolioValue || 0 // Real Coinbase portfolio
      ];
      
      // Filter out zero values and their labels
      const filteredData = [];
      const filteredLabels = [];
      const filteredColors = [];
      const filteredBorderColors = [];
      
      const colors = [
        'rgba(34, 197, 94, 0.8)',   // Green for available cash
        'rgba(59, 130, 246, 0.8)',  // Blue for bot allocation
        'rgba(168, 85, 247, 0.8)',  // Purple for local crypto holdings
        'rgba(245, 158, 11, 0.8)'   // Orange for real crypto holdings
      ];
      
      const borderColors = [
        'rgba(34, 197, 94, 1)',
        'rgba(59, 130, 246, 1)',
        'rgba(168, 85, 247, 1)',
        'rgba(245, 158, 11, 1)'
      ];
      
      chartData.forEach((value, index) => {
        if (value > 0) {
          filteredData.push(value);
          filteredLabels.push(labels[index]);
          filteredColors.push(colors[index]);
          filteredBorderColors.push(borderColors[index]);
        }
      });

      const data = {
        labels: filteredLabels,
        datasets: [{
          data: filteredData,
          backgroundColor: filteredColors,
          borderColor: filteredBorderColors,
          borderWidth: 2
        }]
      };
      
      debugLog('Allocation chart data prepared', data);
      return data;
    } catch (error) {
      handleError(error, 'Preparing allocation chart data');
      return { labels: [], datasets: [] };
    }
  }, [portfolioSummary, debugLog, handleError]);

  // Prepare P&L chart data with error handling
  const preparePnLData = useCallback(() => {
    try {
      debugLog('Preparing P&L chart data...');
      
      if (!portfolioSummary || !balanceHistory || balanceHistory.length === 0) {
        debugLog('No portfolio or balance history data available for P&L chart');
        return { labels: [], datasets: [] };
      }

      // Use real balance history for P&L chart
      const labels = [];
      const data = [];
      
      // Get the last 7 days of balance history or all available data
      const recentHistory = balanceHistory.slice(-7);
      debugLog(`Using ${recentHistory.length} balance history entries for P&L chart`);
      
      if (recentHistory.length === 0) {
        // If no history, show current P&L as single point
        const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        debugLog('No balance history, showing current P&L only');
        return {
          labels: [today],
          datasets: [{
            label: 'Current P&L ($)',
            data: [portfolioSummary.totalPnL],
            borderColor: portfolioSummary.totalPnL >= 0 ? 'rgba(34, 197, 94, 1)' : 'rgba(239, 68, 68, 1)',
            backgroundColor: portfolioSummary.totalPnL >= 0 ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
            tension: 0.4,
            fill: true
          }]
        };
      }

      // Build chart from real balance history
      recentHistory.forEach(entry => {
        try {
          const date = entry.date instanceof Date ? entry.date : new Date(entry.date);
          labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
          // Calculate P&L at that point in time (this would need to be enhanced with historical crypto prices)
          data.push(portfolioSummary.totalPnL); // For now, show current P&L
        } catch (entryError) {
          debugLog('Error processing balance history entry', entryError);
        }
      });

      const chartData = {
        labels,
        datasets: [{
          label: 'P&L History ($)',
          data,
          borderColor: portfolioSummary.totalPnL >= 0 ? 'rgba(34, 197, 94, 1)' : 'rgba(239, 68, 68, 1)',
          backgroundColor: portfolioSummary.totalPnL >= 0 ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
          tension: 0.4,
          fill: true
        }]
      };
      
      debugLog('P&L chart data prepared', chartData);
      return chartData;
    } catch (error) {
      handleError(error, 'Preparing P&L chart data');
      return { labels: [], datasets: [] };
    }
  }, [portfolioSummary, balanceHistory, debugLog, handleError]);

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  // Format percentage
  const formatPercentage = (value) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  // Safe chart wrapper component
  const SafeChart = ({ ChartComponent, data, options, fallbackMessage = "Chart data unavailable" }) => {
    try {
      if (!data || !data.datasets || data.datasets.length === 0) {
        return (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '200px',
            color: 'rgba(255,255,255,0.5)',
            fontSize: '12px'
          }}>
            📊 {fallbackMessage}
          </div>
        );
      }
      return <ChartComponent data={data} options={options} />;
    } catch (error) {
      debugLog('Chart rendering error', error);
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '200px',
          color: '#ff6b6b',
          fontSize: '12px',
          textAlign: 'center'
        }}>
          <div style={{ marginBottom: '8px' }}>⚠️ Chart Error</div>
          <div style={{ fontSize: '10px', opacity: 0.7 }}>
            {error.message || 'Failed to render chart'}
          </div>
        </div>
      );
    }
  };

  const allocationData = prepareAllocationData();
  const pnlData = preparePnLData();
  const currentRiskSettings = riskSettings[riskLevel];

  // Tab styling to match other panels
  const tabStyle = (isActive) => ({
    padding: '8px 16px',
    background: isActive ? 'linear-gradient(135deg, #00ff00, #00cc00)' : 'rgba(255,255,255,0.1)',
    color: isActive ? 'black' : 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 'bold',
    transition: 'all 0.3s ease'
  });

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
        border: '1px solid rgba(255,255,255,0.15)',
        backdropFilter: 'blur(15px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
        <div style={{ fontSize: '20px' }}>💼</div>
        <strong style={{ fontSize: '16px' }}>Portfolio Management</strong>
        
        {/* Real Portfolio Connection Status */}
        <div style={{ 
          marginLeft: 'auto', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '4px',
          fontSize: '11px',
          padding: '4px 8px',
          borderRadius: '12px',
          background: isRealPortfolioConnected 
            ? 'rgba(34, 197, 94, 0.2)' 
            : 'rgba(239, 68, 68, 0.2)',
          border: `1px solid ${isRealPortfolioConnected 
            ? 'rgba(34, 197, 94, 0.5)' 
            : 'rgba(239, 68, 68, 0.5)'}`
        }}>
          <div style={{ 
            width: '6px', 
            height: '6px', 
            borderRadius: '50%', 
            background: isRealPortfolioConnected ? '#22c55e' : '#ef4444' 
          }} />
          {isRealPortfolioConnected ? 'Coinbase Connected' : 'Coinbase Disconnected'}
        </div>
        
        {/* Debug Toggle Button */}
        <button
          onClick={() => setShowDebugInfo(!showDebugInfo)}
          style={{
            marginLeft: 'auto',
            padding: '4px 8px',
            borderRadius: '4px',
            border: 'none',
            background: showDebugInfo ? 'rgba(0, 100, 200, 0.3)' : 'rgba(255,255,255,0.1)',
            color: showDebugInfo ? '#66ccff' : 'rgba(255,255,255,0.7)',
            fontSize: '10px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
          title="Toggle debug information"
        >
          🔍 DEBUG
        </button>
        
        {isLoading && (
          <div style={{ 
            fontSize: '12px',
            color: 'rgba(255,255,255,0.7)',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}>
            <div style={{ 
              width: '12px', 
              height: '12px', 
              border: '2px solid rgba(255,255,255,0.3)',
              borderTop: '2px solid #00ff00',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }} />
            Loading...
          </div>
        )}
      </div>

      {/* Error Display */}
      {error && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '8px',
          padding: '12px',
          marginBottom: '16px',
          color: '#ff6b6b'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '16px' }}>⚠️</span>
            <strong>Error</strong>
          </div>
          <div style={{ fontSize: '12px', marginBottom: '8px' }}>{error}</div>
          <button
            onClick={() => {
              setError(null);
              loadPortfolioData();
            }}
            style={{
              padding: '6px 12px',
              borderRadius: '4px',
              border: 'none',
              background: 'rgba(239, 68, 68, 0.2)',
              color: '#ff6b6b',
              fontSize: '11px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            🔄 Retry
          </button>
        </div>
      )}

      {/* Debug Info Panel */}
      {showDebugInfo && (
        <div style={{
          background: 'rgba(0, 100, 200, 0.1)',
          border: '1px solid rgba(0, 100, 200, 0.3)',
          borderRadius: '8px',
          padding: '12px',
          marginBottom: '16px',
          fontSize: '11px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '14px' }}>🔍</span>
            <strong>Debug Information</strong>
            <button
              onClick={() => setShowDebugInfo(false)}
              style={{
                marginLeft: 'auto',
                padding: '2px 6px',
                borderRadius: '4px',
                border: 'none',
                background: 'rgba(255,255,255,0.1)',
                color: 'white',
                fontSize: '10px',
                cursor: 'pointer'
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
            <div>
              <div style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '4px' }}>Status:</div>
              <div>Loading: {isLoading ? 'Yes' : 'No'}</div>
              <div>Initialized: {isInitialized ? 'Yes' : 'No'}</div>
              <div>Error: {error ? 'Yes' : 'No'}</div>
            </div>
            <div>
              <div style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '4px' }}>Data:</div>
              <div>Portfolio Summary: {portfolioSummary ? 'Available' : 'None'}</div>
              <div>Positions: {positions.length}</div>
              <div>Recent Trades: {recentTrades.length}</div>
              <div>Balance History: {balanceHistory.length}</div>
            </div>
            <div>
              <div style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '4px' }}>Market Data:</div>
              <div>Selected Symbol: {selectedSymbol || 'None'}</div>
              <div>Market Data: {marketData ? 'Available' : 'None'}</div>
              <div>Current Price: {marketData?.price ? `$${marketData.price.toFixed(2)}` : 'N/A'}</div>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        <div
          style={tabStyle(activeTab === 'overview')}
          onClick={() => setActiveTab('overview')}
        >
          📊 Overview
        </div>
        <div
          style={tabStyle(activeTab === 'risk')}
          onClick={() => setActiveTab('risk')}
        >
          ⚠️ Risk
        </div>
        <div
          style={tabStyle(activeTab === 'bot')}
          onClick={() => setActiveTab('bot')}
        >
          🤖 Bot Status
        </div>
      </div>

      {/* Loading State */}
      {isLoading && !isInitialized && (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px',
          color: 'rgba(255,255,255,0.7)'
        }}>
          <div style={{ 
            width: '40px', 
            height: '40px', 
            border: '4px solid rgba(255,255,255,0.3)',
            borderTop: '4px solid #00ff00',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            marginBottom: '16px'
          }} />
          <div style={{ fontSize: '14px', marginBottom: '8px' }}>Loading Portfolio Data...</div>
          <div style={{ fontSize: '12px', textAlign: 'center', maxWidth: '300px' }}>
            Initializing portfolio manager, loading positions, trades, and balance history...
          </div>
        </div>
      )}

      {/* Overview Tab */}
      {activeTab === 'overview' && !isLoading && (
        <div>
          {/* Portfolio Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '16px' }}>
            <div style={{ 
              background: 'rgba(255,255,255,0.05)', 
              borderRadius: '8px', 
              padding: '12px',
              border: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '11px', marginBottom: '4px' }}>Total Portfolio</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'white', marginBottom: '4px' }}>
                {portfolioSummary ? formatCurrency(portfolioSummary.totalPortfolioValue) : '$0.00'}
              </div>
              <div style={{ 
                fontSize: '10px', 
                color: portfolioSummary && portfolioSummary.totalPnL >= 0 ? '#00ff00' : '#ff4444' 
              }}>
                {portfolioSummary && portfolioSummary.totalPnL >= 0 ? '+' : ''}
                {portfolioSummary ? formatCurrency(portfolioSummary.totalPnL) : '$0.00'} Total P&L
              </div>
            </div>

            <div style={{ 
              background: 'rgba(255,255,255,0.05)', 
              borderRadius: '8px', 
              padding: '12px',
              border: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '11px', marginBottom: '4px' }}>Available Cash</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#00ff00', marginBottom: '4px' }}>
                {portfolioSummary ? formatCurrency(portfolioSummary.cashBalance) : '$0.00'}
              </div>
              <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.7)' }}>
                {portfolioSummary ? portfolioSummary.cashPercentage.toFixed(1) : '0.0'}% of total
              </div>
            </div>

            <div style={{ 
              background: 'rgba(255,255,255,0.05)', 
              borderRadius: '8px', 
              padding: '12px',
              border: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '11px', marginBottom: '4px' }}>Bot Allocation</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#00aaff', marginBottom: '4px' }}>
                {portfolioSummary ? formatCurrency(portfolioSummary.botAllocation) : '$0.00'}
              </div>
              <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.7)' }}>
                {portfolioSummary ? portfolioSummary.botPercentage.toFixed(1) : '0.0'}% allocated
              </div>
            </div>

            <div style={{ 
              background: 'rgba(255,255,255,0.05)', 
              borderRadius: '8px', 
              padding: '12px',
              border: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '11px', marginBottom: '4px' }}>Local Crypto</div>
              <div style={{ 
                fontSize: '18px', 
                fontWeight: 'bold', 
                color: '#aa55ff',
                marginBottom: '4px'
              }}>
                {portfolioSummary ? formatCurrency(portfolioSummary.totalValue) : '$0.00'}
              </div>
              <div style={{ 
                fontSize: '10px', 
                color: 'rgba(255,255,255,0.7)'
              }}>
                {portfolioSummary ? portfolioSummary.cryptoPercentage.toFixed(1) : '0.0'}% of total
              </div>
            </div>

            <div style={{ 
              background: 'rgba(255,255,255,0.05)', 
              borderRadius: '8px', 
              padding: '12px',
              border: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '11px', marginBottom: '4px' }}>
                Coinbase Portfolio
                {!isRealPortfolioConnected && <span style={{ color: '#ef4444', marginLeft: '4px' }}>⚠️</span>}
              </div>
              <div style={{ 
                fontSize: '18px', 
                fontWeight: 'bold', 
                color: isRealPortfolioConnected ? '#f59e0b' : '#6b7280',
                marginBottom: '4px'
              }}>
                {portfolioSummary ? formatCurrency(portfolioSummary.realPortfolioValue) : '$0.00'}
              </div>
              <div style={{ 
                fontSize: '10px', 
                color: 'rgba(255,255,255,0.7)'
              }}>
                {isRealPortfolioConnected 
                  ? `${portfolioSummary ? portfolioSummary.realCryptoPercentage.toFixed(1) : '0.0'}% of total`
                  : 'Not connected'
                }
              </div>
            </div>
          </div>

          {/* Portfolio System Explanation */}
          {!isRealPortfolioConnected && (
            <div style={{ 
              background: 'rgba(245, 158, 11, 0.1)', 
              borderRadius: '8px', 
              padding: '12px',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              marginBottom: '12px'
            }}>
              <div style={{ fontSize: '12px', color: '#f59e0b', marginBottom: '6px', fontWeight: 'bold' }}>
                ℹ️ Portfolio System Information
              </div>
              <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.8)', lineHeight: '1.4' }}>
                This dashboard uses a <strong>local portfolio management system</strong> for bot allocation and manual trading tracking. 
                To see your real Coinbase portfolio values, connect your Coinbase Advanced Trade API in the connection panel.
                <br/><br/>
                • <strong>Local Portfolio:</strong> Manual deposits, bot allocation, and simulated trades
                <br/>
                • <strong>Coinbase Portfolio:</strong> Your actual cryptocurrency holdings (requires API connection)
              </div>
            </div>
          )}

          {/* Balance Management Controls */}
          <div style={{ 
            background: 'rgba(255,255,255,0.05)', 
            borderRadius: '8px', 
            padding: '12px',
            border: '1px solid rgba(255,255,255,0.1)',
            marginBottom: '12px'
          }}>
            <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '12px', color: 'white' }}>
              💰 Balance Management
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button
                onClick={() => setShowDepositModal(true)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  background: 'linear-gradient(135deg, #00ff00, #00cc00)',
                  color: 'black'
                }}
              >
                💵 Deposit Funds
              </button>

              <button
                onClick={() => setShowWithdrawModal(true)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  background: 'linear-gradient(135deg, #ff4444, #cc0000)',
                  color: 'white'
                }}
              >
                💸 Withdraw
              </button>

              <button
                onClick={() => setShowAllocateModal(true)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  background: 'linear-gradient(135deg, #00aaff, #0088cc)',
                  color: 'white'
                }}
              >
                🤖 Allocate to Bot
              </button>

              {portfolioSummary && portfolioSummary.botAllocation > 0 && (
                <button
                  onClick={() => handleDeallocateFromBot(portfolioSummary.botAllocation)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '6px',
                    border: 'none',
                    fontSize: '12px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    background: 'rgba(255,255,255,0.1)',
                    color: 'white'
                  }}
                >
                  ↩️ Return Bot Funds
                </button>
              )}


            </div>
          </div>

          {/* Charts */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '12px' }}>
            {/* Portfolio Allocation Chart */}
            <div style={{ 
              background: 'rgba(255,255,255,0.05)', 
              borderRadius: '8px', 
              padding: '12px',
              border: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '12px', color: 'white' }}>
                📊 Portfolio Allocation
              </div>
              <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <SafeChart 
                  ChartComponent={Pie}
                  data={allocationData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        position: 'bottom',
                        labels: {
                          color: 'white',
                          padding: 15,
                          font: {
                            size: 11
                          }
                        }
                      }
                    }
                  }}
                  fallbackMessage="No portfolio allocation data"
                />
              </div>
            </div>

            {/* P&L Chart */}
            <div style={{ 
              background: 'rgba(255,255,255,0.05)', 
              borderRadius: '8px', 
              padding: '12px',
              border: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '12px', color: 'white' }}>
                📈 7-Day P&L Trend
              </div>
              <div style={{ height: '200px' }}>
                <SafeChart 
                  ChartComponent={Line}
                  data={pnlData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        display: false
                      }
                    },
                    scales: {
                      x: {
                        ticks: { 
                          color: 'white',
                          font: { size: 10 }
                        },
                        grid: { color: 'rgba(255,255,255,0.1)' }
                      },
                      y: {
                        ticks: { 
                          color: 'white',
                          font: { size: 10 },
                          callback: function(value) {
                            return '$' + value.toFixed(0);
                          }
                        },
                        grid: { color: 'rgba(255,255,255,0.1)' }
                      }
                    }
                  }}
                  fallbackMessage="No P&L trend data available"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Risk Management Tab */}
      {activeTab === 'risk' && !isLoading && (
        <div>
          {/* Risk Level Selector */}
          <div style={{ 
            background: 'rgba(255,255,255,0.05)', 
            borderRadius: '8px', 
            padding: '12px',
            border: '1px solid rgba(255,255,255,0.1)',
            marginBottom: '16px'
          }}>
            <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '12px', color: 'white' }}>
              ⚠️ Risk Level Selection
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
              {Object.entries(riskSettings).map(([level, settings]) => (
                <div
                  key={level}
                  onClick={() => handleRiskLevelChange(level)}
                  style={{
                    padding: '12px',
                    borderRadius: '6px',
                    border: riskLevel === level ? '2px solid #00ff00' : '1px solid rgba(255,255,255,0.2)',
                    background: riskLevel === level ? 'rgba(0,255,0,0.1)' : 'rgba(255,255,255,0.05)',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ fontWeight: 'bold', textTransform: 'capitalize', fontSize: '12px' }}>{level}</span>
                    {riskLevel === level && (
                      <div style={{ width: '8px', height: '8px', background: '#00ff00', borderRadius: '50%' }}></div>
                    )}
                  </div>
                  <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.7)', marginBottom: '8px' }}>{settings.description}</p>
                  <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.8)' }}>
                    <div>Max Position: {(settings.maxPositionSize * 100).toFixed(0)}%</div>
                    <div>Portfolio Risk: {(settings.maxPortfolioRisk * 100).toFixed(0)}%</div>
                    <div>Stop Loss: {settings.stopLossPercentage}%</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Current Risk Settings */}
          <div style={{ 
            background: 'rgba(255,255,255,0.05)', 
            borderRadius: '8px', 
            padding: '12px',
            border: '1px solid rgba(255,255,255,0.1)'
          }}>
            <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '12px', color: 'white' }}>
              📊 Current Risk Parameters
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
              <div style={{ 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '6px', 
                padding: '10px',
                border: '1px solid rgba(255,255,255,0.1)'
              }}>
                <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '10px', marginBottom: '4px' }}>Max Position Size</div>
                <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'white', marginBottom: '2px' }}>
                  {(currentRiskSettings.maxPositionSize * 100).toFixed(0)}%
                </div>
                <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.7)' }}>
                  ${portfolioSummary ? (portfolioSummary.totalPortfolioValue * currentRiskSettings.maxPositionSize).toFixed(0) : '0'} max per trade
                </div>
              </div>

              <div style={{ 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '6px', 
                padding: '10px',
                border: '1px solid rgba(255,255,255,0.1)'
              }}>
                <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '10px', marginBottom: '4px' }}>Portfolio Risk</div>
                <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'white', marginBottom: '2px' }}>
                  {(currentRiskSettings.maxPortfolioRisk * 100).toFixed(0)}%
                </div>
                <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.7)' }}>
                  ${portfolioSummary ? (portfolioSummary.totalPortfolioValue * currentRiskSettings.maxPortfolioRisk).toFixed(0) : '0'} max daily risk
                </div>
              </div>

              <div style={{ 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '6px', 
                padding: '10px',
                border: '1px solid rgba(255,255,255,0.1)'
              }}>
                <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '10px', marginBottom: '4px' }}>Stop Loss</div>
                <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'white', marginBottom: '2px' }}>
                  {currentRiskSettings.stopLossPercentage}%
                </div>
                <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.7)' }}>
                  Risk-Reward: 1:{currentRiskSettings.takeProfitRatio}
                </div>
              </div>

              <div style={{ 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '6px', 
                padding: '10px',
                border: '1px solid rgba(255,255,255,0.1)'
              }}>
                <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '10px', marginBottom: '4px' }}>Daily Trade Limit</div>
                <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'white', marginBottom: '2px' }}>
                  {currentRiskSettings.maxDailyTrades}
                </div>
                <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.7)' }}>
                  {botStatus.todaysTrades}/{currentRiskSettings.maxDailyTrades} used today
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bot Status Tab */}
      {activeTab === 'bot' && !isLoading && (
        <div>
          {/* Bot Status Overview */}
          <div style={{ 
            background: 'rgba(255,255,255,0.05)', 
            borderRadius: '8px', 
            padding: '12px',
            border: '1px solid rgba(255,255,255,0.1)',
            marginBottom: '16px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div style={{ fontSize: '14px', fontWeight: 'bold', color: 'white' }}>🤖 Trading Bot Status</div>
              <div style={{
                padding: '4px 8px',
                borderRadius: '12px',
                fontSize: '10px',
                fontWeight: 'bold',
                background: botStatus.isActive ? 'rgba(0,255,0,0.2)' : 'rgba(255,68,68,0.2)',
                color: botStatus.isActive ? '#00ff00' : '#ff4444',
                border: `1px solid ${botStatus.isActive ? 'rgba(0,255,0,0.3)' : 'rgba(255,68,68,0.3)'}`
              }}>
                {botStatus.isActive ? 'ACTIVE' : 'INACTIVE'}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
              <div style={{ 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '6px', 
                padding: '10px',
                border: '1px solid rgba(255,255,255,0.1)'
              }}>
                <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '10px', marginBottom: '4px' }}>Active Trades</div>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#00aaff' }}>
                  {botStatus.activeTrades}
                </div>
              </div>

              <div style={{ 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '6px', 
                padding: '10px',
                border: '1px solid rgba(255,255,255,0.1)'
              }}>
                <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '10px', marginBottom: '4px' }}>Today's Trades</div>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'white', marginBottom: '2px' }}>
                  {botStatus.todaysTrades}
                </div>
                <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.7)' }}>
                  of {currentRiskSettings.maxDailyTrades} limit
                </div>
              </div>

              <div style={{ 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '6px', 
                padding: '10px',
                border: '1px solid rgba(255,255,255,0.1)'
              }}>
                <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '10px', marginBottom: '4px' }}>Win Rate</div>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#00ff00', marginBottom: '2px' }}>
                  {(botStatus.performance.winRate * 100).toFixed(1)}%
                </div>
                <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.7)' }}>
                  {botStatus.performance.totalTrades} total trades
                </div>
              </div>

              <div style={{ 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '6px', 
                padding: '10px',
                border: '1px solid rgba(255,255,255,0.1)'
              }}>
                <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '10px', marginBottom: '4px' }}>Bot P&L</div>
                <div style={{ 
                  fontSize: '18px', 
                  fontWeight: 'bold', 
                  color: botStatus.performance.profitLoss >= 0 ? '#00ff00' : '#ff4444'
                }}>
                  {botStatus.performance.profitLoss >= 0 ? '+' : ''}
                  {formatCurrency(botStatus.performance.profitLoss)}
                </div>
              </div>
            </div>
          </div>

          {/* Bot Controls */}
          <div style={{ 
            background: 'rgba(255,255,255,0.05)', 
            borderRadius: '8px', 
            padding: '12px',
            border: '1px solid rgba(255,255,255,0.1)',
            marginBottom: '16px'
          }}>
            <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '12px', color: 'white' }}>
              🎮 Bot Controls
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button
                onClick={() => setBotStatus(prev => ({ ...prev, isActive: !prev.isActive }))}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  background: botStatus.isActive 
                    ? 'linear-gradient(135deg, #ff4444, #cc0000)' 
                    : 'linear-gradient(135deg, #00ff00, #00cc00)',
                  color: 'black'
                }}
              >
                {botStatus.isActive ? '⏹️ Stop Bot' : '▶️ Start Bot'}
              </button>

              <button style={{
                padding: '8px 16px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '12px',
                fontWeight: 'bold',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                background: 'linear-gradient(135deg, #00aaff, #0088cc)',
                color: 'white'
              }}>
                📊 Trade History
              </button>

              <button style={{
                padding: '8px 16px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '12px',
                fontWeight: 'bold',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                background: 'rgba(255,255,255,0.1)',
                color: 'white'
              }}>
                📤 Export Data
              </button>
            </div>
          </div>

          {/* Recent Activity */}
          <div style={{ 
            background: 'rgba(255,255,255,0.05)', 
            borderRadius: '8px', 
            padding: '12px',
            border: '1px solid rgba(255,255,255,0.1)'
          }}>
            <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '12px', color: 'white' }}>
              📈 Recent Activity
            </div>
            <div>
              {botStatus.performance.totalTrades === 0 ? (
                <div style={{ 
                  color: 'rgba(255,255,255,0.7)', 
                  textAlign: 'center', 
                  padding: '20px',
                  fontSize: '12px'
                }}>
                  No trading activity yet. Start the bot to begin trading.
                </div>
              ) : (
                <div style={{ 
                  color: 'rgba(255,255,255,0.7)', 
                  textAlign: 'center', 
                  padding: '20px',
                  fontSize: '12px'
                }}>
                  Trade history will appear here once bot starts trading.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Deposit Modal */}
      {showDepositModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,30,0.9))',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid rgba(255,255,255,0.1)',
            minWidth: '300px'
          }}>
            <h3 style={{ color: 'white', marginBottom: '16px', fontSize: '18px' }}>💵 Deposit Funds</h3>
            
            {modalError && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '6px',
                padding: '8px 12px',
                marginBottom: '12px',
                color: '#ff6b6b',
                fontSize: '12px'
              }}>
                ⚠️ {modalError}
              </div>
            )}
            
            <input
              type="number"
              value={depositAmount}
              onChange={(e) => {
                setDepositAmount(e.target.value);
                setModalError(null); // Clear error when user types
              }}
              placeholder="Enter amount"
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '6px',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.1)',
                color: 'white',
                fontSize: '16px',
                marginBottom: '16px'
              }}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleDeposit}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #00ff00, #00cc00)',
                  color: 'black',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                Deposit
              </button>
              <button
                onClick={closeDepositModal}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'rgba(255,255,255,0.1)',
                  color: 'white',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Withdraw Modal */}
      {showWithdrawModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,30,0.9))',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid rgba(255,255,255,0.1)',
            minWidth: '300px'
          }}>
            <h3 style={{ color: 'white', marginBottom: '16px', fontSize: '18px' }}>💸 Withdraw Funds</h3>
            <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '12px', marginBottom: '8px' }}>
              Available: {portfolioSummary ? formatCurrency(portfolioSummary.cashBalance) : '$0.00'}
            </div>
            
            {modalError && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '6px',
                padding: '8px 12px',
                marginBottom: '12px',
                color: '#ff6b6b',
                fontSize: '12px'
              }}>
                ⚠️ {modalError}
              </div>
            )}
            
            <input
              type="number"
              value={withdrawAmount}
              onChange={(e) => {
                setWithdrawAmount(e.target.value);
                setModalError(null);
              }}
              placeholder="Enter amount"
              max={portfolioSummary ? portfolioSummary.cashBalance : 0}
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '6px',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.1)',
                color: 'white',
                fontSize: '16px',
                marginBottom: '16px'
              }}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleWithdraw}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #ff4444, #cc0000)',
                  color: 'white',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                Withdraw
              </button>
              <button
                onClick={closeWithdrawModal}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'rgba(255,255,255,0.1)',
                  color: 'white',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Allocate to Bot Modal */}
      {showAllocateModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,30,0.9))',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid rgba(255,255,255,0.1)',
            minWidth: '300px'
          }}>
            <h3 style={{ color: 'white', marginBottom: '16px', fontSize: '18px' }}>🤖 Allocate to Bot</h3>
            <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '12px', marginBottom: '8px' }}>
              Available Cash: {portfolioSummary ? formatCurrency(portfolioSummary.cashBalance) : '$0.00'}
            </div>
            
            {modalError && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '6px',
                padding: '8px 12px',
                marginBottom: '12px',
                color: '#ff6b6b',
                fontSize: '12px'
              }}>
                ⚠️ {modalError}
              </div>
            )}
            
            <input
              type="number"
              value={allocateAmount}
              onChange={(e) => {
                setAllocateAmount(e.target.value);
                setModalError(null);
              }}
              placeholder="Enter amount to allocate"
              max={portfolioSummary ? portfolioSummary.cashBalance : 0}
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '6px',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.1)',
                color: 'white',
                fontSize: '16px',
                marginBottom: '16px'
              }}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleAllocateToBot}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #00aaff, #0088cc)',
                  color: 'white',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                Allocate
              </button>
              <button
                onClick={closeAllocateModal}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'rgba(255,255,255,0.1)',
                  color: 'white',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PortfolioManagementPanel;