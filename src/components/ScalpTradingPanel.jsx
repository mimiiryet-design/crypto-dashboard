import React, { useState, useEffect, useRef, useCallback } from 'react';
import { UltraFastScalpSignals } from '../services/UltraFastScalpSignals';
import { OptimizedMarketDataService } from '../services/OptimizedMarketDataService';
import { tradingService } from '../services/TradingService';
import { EnhancedComprehensiveScalpSystem } from '../services/EnhancedComprehensiveScalpSystem';
import { TradeHistoryManager } from '../services/TradeHistoryManager';
import { ScalpExitStrategy } from '../services/ScalpExitStrategy';
import { SmartOrderExecutor } from '../services/SmartOrderExecutor';
import { WinStreakScaling } from '../services/WinStreakScaling';
import { PatternMemoryFilter } from '../services/PatternMemoryFilter';
import { convertSymbolToSimpleForex } from '../utils/SymbolConverter';
import { getSelectedTimeframes, getSelectedProfile } from '../services/MultiTimeframeSettingsProvider';
import { MultiTimeframeConfirmation } from '../services/MultiTimeframeConfirmation';
import { MarketRegimeFilter } from '../services/MarketRegimeFilter';
import axios from 'axios';

const ScalpTradingPanel = ({ symbol: parentSymbol = 'BTC-USDT' }) => {
  const [activeTab, setActiveTab] = useState('signals');
  const [signals, setSignals] = useState([]);
  const [activeTrades, setActiveTrades] = useState([]);
  const [signalHistory, setSignalHistory] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [symbols, setSymbols] = useState([parentSymbol]);
  const [currentPrices, setCurrentPrices] = useState({});
  const [marketRegime, setMarketRegime] = useState({});
  const [stats, setStats] = useState({
    tradesExecuted: 0,
    winRate: 0,
    totalProfit: 0,
    successfulSignals: 0,
    failedSignals: 0,
    mlAccuracy: 0,
    profitFactor: 1.0,
    avgHoldDuration: 0,
    avgExecutionQuality: 0,
    partialExitSuccess: 0
  });
  const [settings, setSettings] = useState({
    confidenceThreshold: 0.75,
    volumeSurgeMultiplier: 2.5,
    maxSignalsPerType: 15,
    autoExecute: true,
    enableML: true,
    refreshInterval: 2000,
    orderSize: 0.008,
    minProfitBps: 35,
    maxStopLossBps: 40,
    profitTargetRatio: 0.9
  });
  const [showSettings, setShowSettings] = useState(false);
  const [patternStats, setPatternStats] = useState({});
  const [signalTypePerformance, setSignalTypePerformance] = useState({});
  const [executedTrades, setExecutedTrades] = useState([]);
  const [availableSymbols, setAvailableSymbols] = useState([]);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [showSymbolSelector, setShowSymbolSelector] = useState(false);
  const [closedTrades, setClosedTrades] = useState([]);

  
  const scalpSignalsRef = useRef(new UltraFastScalpSignals());
  const marketDataRef = useRef(new OptimizedMarketDataService());
  const exitStrategyRef = useRef(new ScalpExitStrategy({ debug: true }));
  const smartOrderRef = useRef(new SmartOrderExecutor({ debug: true }));
  const winStreakRef = useRef(new WinStreakScaling({ baseSize: 0.008, debug: true }));
  const patternFilterRef = useRef(new PatternMemoryFilter({ debug: true }));
  const multiTimeframeRef = useRef(new MultiTimeframeConfirmation());
  const regimeFilterRef = useRef(new MarketRegimeFilter({ debug: true, enabled: true }));
  const scalpSystemRef = useRef(null);
  const tradeHistoryRef = useRef(null);
  const signalCounterRef = useRef(0);
  const syncedTradeIdsRef = useRef(new Set());
  const tradeSyncIntervalRef = useRef(null);
  const exitMonitorIntervalRef = useRef(null);
  const executedSignalsRef = useRef(new Set());
  const lastSignalTimeRef = useRef({});
  const signalTypeCountRef = useRef({});


  // Initialize services and fetch symbols
  useEffect(() => {
    const init = async () => {
      try {
        // Ensure SCALP profile is set with correct timeframes
        const currentProfile = getSelectedProfile();
        if (currentProfile === 'SCALP') {
          console.log(`✅ [ScalpTradingPanel] SCALP profile confirmed. Timeframes: ${getSelectedTimeframes().join(' → ')}`);
        }
        
        // Initialize Enhanced Scalp System with ML
        if (settings.enableML) {
          scalpSystemRef.current = new EnhancedComprehensiveScalpSystem({
            enableML: true,
            enableAdaptive: true,
            enableRiskManagement: true,
            enablePatternRecognition: true
          });
          
          // Initialize Trade History Manager
          tradeHistoryRef.current = new TradeHistoryManager({
            enableLocalStorage: true,
            enablePersistence: true
          });
        }
        
        // Initialize multi-timeframe confirmation
        multiTimeframeRef.current.startCleanupTimer();
        
        // Fetch available symbols and remove duplicates
        const symbols = await marketDataRef.current.getAvailableSymbols();
        const uniqueSymbols = [...new Set(symbols.map(s => s.toUpperCase()))];
        if (uniqueSymbols.length > 0) {
          setAvailableSymbols(uniqueSymbols);
        } else {
          // Fallback to popular symbols if fetch fails
          const popular = marketDataRef.current.getPopularSymbols();
          setAvailableSymbols([...new Set(popular.map(s => s.toUpperCase()))]);
        }
        
        console.log('✅ ScalpTradingPanel initialized with ML support and multi-timeframe confirmation');
      } catch (error) {
        console.error('Failed to initialize ScalpTradingPanel:', error);
        // Fallback to popular symbols
        setAvailableSymbols(marketDataRef.current.getPopularSymbols());
      }
    };
    init();
    
    // Cleanup on unmount
    return () => {
      if (marketDataRef.current) {
        marketDataRef.current.cleanup();
      }
      if (multiTimeframeRef.current) {
        multiTimeframeRef.current.stopCleanupTimer();
      }
      if (tradeSyncIntervalRef.current) {
        clearInterval(tradeSyncIntervalRef.current);
      }
      if (exitMonitorIntervalRef.current) {
        clearInterval(exitMonitorIntervalRef.current);
      }
    };
  }, [settings.enableML]);

  // Close symbol selector when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showSymbolSelector && e.target.closest && !e.target.closest('[data-symbol-selector]')) {
        setShowSymbolSelector(false);
      }
    };

    if (showSymbolSelector) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showSymbolSelector]);

  // Sync symbol with parent component (only when panel is stopped)
  useEffect(() => {
    if (!isRunning && parentSymbol && !symbols.includes(parentSymbol)) {
      console.log(`🔄 ScalpTradingPanel: Parent symbol changed to ${parentSymbol}`);
      setSymbols([parentSymbol]);
      setSignals([]);
      setActiveTrades([]);
    }
  }, [parentSymbol, isRunning]);

  // Main trading loop
  useEffect(() => {
    if (!isRunning || symbols.length === 0) {
      console.log('📊 [ScalpTradingPanel] Trading loop not running (isRunning=false or no symbols)');
      return;
    }

    console.log('▶️  [ScalpTradingPanel] Starting trading loop for', symbols);

    let lastLoggedTimeframes = null;
    const interval = setInterval(async () => {
      try {
        // Get configured timeframes from scalp profile
        const selectedTimeframes = getSelectedTimeframes();
        const profile = getSelectedProfile();
        
        // Log when timeframes change
        const timeframesStr = selectedTimeframes.join(',');
        if (timeframesStr !== lastLoggedTimeframes) {
          console.log(`📊 [ScalpTradingPanel] Timeframes changed: ${timeframesStr} (Profile: ${profile})`);
          lastLoggedTimeframes = timeframesStr;
        }
        
        // Debug logging for timeframes
        if (selectedTimeframes.length === 1 && selectedTimeframes[0] === '1m') {
          console.warn(`⚠️  [ScalpTradingPanel] WARNING: Only 1m timeframe detected! Expected 3 timeframes. Profile: ${profile}, Timeframes:`, selectedTimeframes);
        }
        
        for (const sym of symbols) {
          // Fetch data for all configured timeframes
          const timeframeDataMap = {};
          let priceData1m = null;
          
          for (const timeframe of selectedTimeframes) {
            try {
              const data = await marketDataRef.current.getHistoricalDataOptimized(sym, timeframe, 100);
              if (data && data.length > 0) {
                timeframeDataMap[timeframe] = data;
                // Store 1m data separately for signal generation
                if (timeframe === '1m') {
                  priceData1m = data;
                }
              }
            } catch (err) {
              console.warn(`⚠️  [ScalpTradingPanel] Failed to fetch ${timeframe} data for ${sym}:`, err.message);
            }
          }
          
          // Update multi-timeframe confirmation cache
          await multiTimeframeRef.current.updateCandles(sym);
          
          // Use 1m data for signal generation if available, otherwise use first available timeframe
          const priceData = priceData1m || Object.values(timeframeDataMap)[0];
          
          if (!priceData || priceData.length === 0) {
            console.warn(`⚠️  [ScalpTradingPanel] No price data for ${sym} in any timeframe`);
            continue;
          }

          const latestPrice = priceData[priceData.length - 1].close;
          setCurrentPrices(prev => ({ ...prev, [sym]: latestPrice }));
          
          // Log fetched timeframes for debugging
          console.log(`📊 [ScalpTradingPanel] Fetched ${selectedTimeframes.join(' → ')} for ${sym} (Profile: ${profile})`);

          const newSignals = scalpSignalsRef.current.generateAllSignals(priceData, sym);
          
          const latestPriceForSignals = priceData[priceData.length - 1].close;
          
          console.log(`📊 [ScalpTradingPanel] Generated ${newSignals.length} signals for ${sym} (threshold: ${settings.confidenceThreshold * 100}%)`);
          
          if (newSignals.length > 0) {
            const regimeData = regimeFilterRef.current.analyzeRegime(priceData);
            console.log(`🔍 [Regime] ${regimeData.regime} (ADX: ${regimeData.adx.toFixed(1)}, Vol: ${regimeData.volatility.toFixed(3)})`);
            
            let filteredSignals = newSignals
              .filter(s => s.confidence >= settings.confidenceThreshold)
              .filter(s => regimeFilterRef.current.filterSignal(s, regimeData.regime))
              .map(s => ({ ...s, symbol: sym, priceAtSignal: latestPriceForSignals }));
            
            filteredSignals = removeConflictingSignals(filteredSignals);
            
            // ✅ MULTI-TIMEFRAME CONFIRMATION GATE - Validate signals against mandatory timeframes
            const confirmedSignals = [];
            for (const signal of filteredSignals) {
              try {
                const confirmation = await multiTimeframeRef.current.confirmSignal(sym, signal.direction);
                
                if (confirmation.confirmed) {
                  confirmedSignals.push({
                    ...signal,
                    mtfScore: confirmation.score,
                    mtfBreakdown: confirmation.breakdown,
                    mtfAlignment: `${confirmation.alignedCount}/${confirmation.mandatoryTimeframes?.length || 'N/A'}`
                  });
                  console.log(`✅ [MTF Gate] ${signal.type} ${signal.direction.toUpperCase()} APPROVED | ${confirmation.alignedCount}/${confirmation.mandatoryTimeframes?.length} timeframes aligned | Reason: ${confirmation.reason}`);
                } else {
                  console.log(`🚫 [MTF Gate] ${signal.type} ${signal.direction.toUpperCase()} BLOCKED | Reason: ${confirmation.reason}`);
                  setStats(prev => ({
                    ...prev,
                    failedSignals: prev.failedSignals + 1
                  }));
                }
              } catch (mtfError) {
                console.warn(`⚠️  [MTF Gate] Error checking ${signal.type}: ${mtfError.message}, allowing signal through`);
                confirmedSignals.push(signal);
              }
            }
            
            filteredSignals = confirmedSignals;
            
            filteredSignals = filteredSignals.filter(s => {
              const now = Date.now();
              const key = `${s.type}-${s.symbol}-${s.direction}`;
              const lastTime = lastSignalTimeRef.current[key] || 0;
              const typeCount = signalTypeCountRef.current[key] || 0;
              
              if (now - lastTime < 3000 || typeCount >= 2) {
                return false;
              }
              
              lastSignalTimeRef.current[key] = now;
              signalTypeCountRef.current[key] = typeCount + 1;
              
              setTimeout(() => {
                signalTypeCountRef.current[key] = Math.max(0, (signalTypeCountRef.current[key] || 1) - 1);
              }, 10000);
              
              return true;
            });
            
            console.log(`✅ [ScalpTradingPanel] Filtered to ${filteredSignals.length} signals after MTF+regime+dedup for ${sym}`);
            
            setSignals(prev => {
              const now = Date.now();
              const deduped = filteredSignals.map(signal => ({ 
                ...signal, 
                _timestamp: now,
                id: `${signal.type}-${signal.symbol}-${signal.direction}-${Date.now()}-${Math.random()}`
              }));
              
              const recentPrev = prev.filter(s => (now - (s._timestamp || now)) < 10000);
              const merged = [...deduped, ...recentPrev];
              
              return removeConflictingSignals(merged).slice(0, 10);
            });

            setSignalHistory(prev => {
              const now = Date.now();
              // ✅ SCALP TRADING: Allow duplicate signal TYPES - multiple signals of same type+symbol+direction are OK
              // This enables concurrent execution of multiple triggers (e.g., 2x ADX breakouts at different times)
              const newEntries = filteredSignals.map(s => ({
                ...s,
                timestamp: new Date().toLocaleTimeString(),
                id: `${s.type}-${s.symbol}-${s.direction}-${Date.now()}-${Math.random()}`,
                _recordedAt: now
              }));
              
              // Record all signals without deduplication by type
              for (const entry of newEntries) {
                console.log(`📝 [SignalHistory] Added: ${entry.type} ${entry.direction.toUpperCase()} for ${entry.symbol}`);
              }
              
              const allSignals = [...newEntries, ...prev];
              
              const typeCounts = new Map();
              const limited = [];
              
              for (const signal of allSignals) {
                const count = typeCounts.get(signal.type) || 0;
                if (count < Math.min(3, settings.maxSignalsPerType)) {
                  limited.push(signal);
                  typeCounts.set(signal.type, count + 1);
                }
              }
              
              return limited.slice(0, 50);
            });

            setStats(prev => ({
              ...prev,
              successfulSignals: prev.successfulSignals + filteredSignals.length
            }));

            if (settings.autoExecute && filteredSignals.length > 0) {
              // ✅ SCALP TRADING: Execute ALL signals including duplicates of same type+symbol+direction
              // Each signal gets unique ID, so multiple ADX breakouts on BTC/USDT all execute
              for (const signal of filteredSignals) {
                // Use signal ID (unique with random suffix + signal ID if available) instead of type+symbol+direction
                // This allows the same signal type to execute multiple times
                const signalId = signal.id || `${signal.type}-${signal.symbol}-${signal.direction}-${Date.now()}-${Math.random()}`;
                
                // Only prevent re-execution of the EXACT SAME signal instance
                if (!executedSignalsRef.current.has(signalId)) {
                  console.log('🤖 [ScalpTradingPanel] Auto-executing signal:', signal);
                  await executeSignal(signal, sym);
                  
                  executedSignalsRef.current.add(signalId);
                  // Clean up after 15s to prevent memory leak
                  setTimeout(() => {
                    executedSignalsRef.current.delete(signalId);
                  }, 15000);
                } else {
                  console.log(`⏭️  [ScalpTradingPanel] Skipped duplicate execution for signal ${signalId}`);
                }
              }
            }
          }

          if (scalpSignalsRef.current.marketRegime) {
            setMarketRegime(scalpSignalsRef.current.marketRegime);
          }
        }
      } catch (error) {
        console.error('❌ [ScalpTradingPanel] Error in scalp trading loop:', error);
      }
    }, settings.refreshInterval);

    return () => {
      console.log('⏹️  [ScalpTradingPanel] Stopping trading loop');
      clearInterval(interval);
    };
  }, [isRunning, symbols, settings.refreshInterval]);

  // ============================================
  // TRADE SYNC - SYNC CLOSED TRADES TO ML SYSTEM
  // ============================================
  useEffect(() => {
    if (!tradeHistoryRef.current || !scalpSystemRef.current || !settings.enableML) return;

    const syncTrades = () => {
      try {
        const closedTrades = tradeHistoryRef.current.getClosedTrades();
        
        // Filter for current symbols that haven't been synced
        const unsynced = closedTrades.filter(trade => 
          symbols.includes(trade.symbol.toUpperCase()) &&
          !syncedTradeIdsRef.current.has(trade.id)
        );

        // Record each closed trade in the ML system
        unsynced.forEach(trade => {
          try {
            const signal = {
              type: trade.direction === 'BUY' ? 'auto_signal' : 'auto_signal',
              direction: trade.direction?.toLowerCase() || 'buy',
              indicator: 'auto'
            };

            const won = trade.result === 'WIN' || (trade.profitLoss > 0);
            const profit = won ? Math.abs(trade.profitLoss) : 0;
            const loss = !won ? Math.abs(trade.profitLoss) : 0;

            scalpSystemRef.current.recordTradeOutcome(
              signal,
              won,
              profit,
              loss,
              trade.entryPrice || 0,
              trade.exitPrice || 0
            );

            syncedTradeIdsRef.current.add(trade.id);
            console.log(`📊 Synced trade ${trade.id}: ${trade.direction} ${won ? 'WIN' : 'LOSS'}`);
          } catch (err) {
            console.error(`Failed to sync trade ${trade.id}:`, err.message);
          }
        });

        // If trades were synced, update stats
        if (unsynced.length > 0) {
          const report = scalpSystemRef.current.getSystemReport();
          if (report) {
            const totalProfit = report.trades.total > 0 ? Math.abs(parseFloat(report.trades.profit)) : 0;
            const profitFactor = totalProfit > 0 ? (totalProfit / Math.max(totalProfit * 0.5, 0.1)) : 1.0;
            
            setStats(prev => ({
              ...prev,
              winRate: parseFloat(report.trades.winRate),
              profitFactor: profitFactor.toFixed(2),
              mlAccuracy: (report.ml?.mlAccuracy || 0).toFixed(1),
              tradesExecuted: report.trades.total,
              totalProfit: report.trades.profit
            }));

            if (report.patterns) {
              setPatternStats(report.patterns);
            }

            if (report.ml?.signalTypePerformance) {
              setSignalTypePerformance(report.ml.signalTypePerformance);
            }
          }
        }
      } catch (err) {
        console.error('Trade sync error:', err);
      }
    };

    // Sync trades every 2 seconds
    tradeSyncIntervalRef.current = setInterval(syncTrades, 2000);

    return () => {
      if (tradeSyncIntervalRef.current) {
        clearInterval(tradeSyncIntervalRef.current);
      }
    };
  }, [symbols, settings.enableML]);

  useEffect(() => {
    if (!isRunning || activeTrades.length === 0) return;

    const monitorExits = () => {
      activeTrades.forEach(trade => {
        if (trade.status !== 'open') return;

        const currentPrice = currentPrices[trade.symbol] || trade.entryPrice;
        const exitCondition = exitStrategyRef.current.checkExitCondition(
          trade.id,
          currentPrice
        );

        if (exitCondition.shouldExit) {
          console.log(`🚪 [ExitMonitor] Trade ${trade.id} should exit: ${exitCondition.reason}`);
          closeTrade(trade.id, currentPrice, exitCondition);
        }
      });
    };

    exitMonitorIntervalRef.current = setInterval(monitorExits, 500);

    return () => {
      if (exitMonitorIntervalRef.current) {
        clearInterval(exitMonitorIntervalRef.current);
      }
    };
  }, [isRunning, activeTrades, currentPrices]);

  // Execute a signal - dispatch to BotControlService and place local order
  const executeSignal = useCallback(async (signal, targetSymbol = null) => {
    try {
      const sym = targetSymbol || signal.symbol || symbols[0];
      
      patternFilterRef.current.recordSignalTaken(signal, { confidence: signal.confidence });

      const finalConfidence = signal.confidence;
      console.log(`🎯 [ScalpTradingPanel] Executing ${signal.direction.toUpperCase()} signal for ${sym} | Confidence: ${(finalConfidence * 100).toFixed(1)}%`);
      
      const currentSize = winStreakRef.current.getCurrentSize();
      const streak = winStreakRef.current.getStreak();
      console.log(`📊 [ScalpTradingPanel] Win streak: ${streak} | Position size: ${currentSize.toFixed(4)}`);
      
      const botSignal = {
        symbol: sym,
        direction: signal.direction.toLowerCase(),
        confidence: finalConfidence,
        durationSeconds: signal.durationSeconds || 10,
        expiresAt: new Date(Date.now() + 10000).toISOString(),
        accountType: 'demo',
        timestamp: new Date().toISOString(),
        source: 'scalp_trading_panel',
        signalType: signal.type,
        trigger: signal.trigger,
        reasoning: signal.reasoning,
        tradeVariant: 'OTC'
      };

      console.log('📡 [ScalpTradingPanel] Dispatching signal to BotControlService:', botSignal);
      const event = new CustomEvent('iqcent-signal', {
        detail: botSignal
      });
      console.log('🚀 [ScalpTradingPanel] About to dispatch iqcent-signal event...');
      window.dispatchEvent(event);
      console.log('✅ [ScalpTradingPanel] Signal event dispatched to window');
      console.log('   - Symbol:', botSignal.symbol);
      console.log('   - Direction:', botSignal.direction);
      console.log('   - Confidence:', botSignal.confidence);
      console.log('   - Duration:', botSignal.durationSeconds, 'seconds');

      try {
        const availableExchanges = tradingService.getConnectedExchanges();
        if (availableExchanges && availableExchanges.length > 0) {
          const exchangeToUse = availableExchanges[0];
          
          const pyramidResult = await smartOrderRef.current.executePyramidedEntry(
            sym,
            signal.direction === 'buy' ? 'buy' : 'sell',
            currentSize,
            currentPrices[sym] || 0,
            null
          );

          if (pyramidResult.success) {
            console.log(`✅ Pyramided orders executed: ${pyramidResult.orders.length} orders, avg price: ${pyramidResult.avgPrice.toFixed(8)}`);
          } else {
            console.warn(`⚠️  Smart order execution failed: ${pyramidResult.reason}, falling back to market order`);
            
            await tradingService.placeMarketOrder({
              symbol: sym,
              side: signal.direction === 'buy' ? 'buy' : 'sell',
              quantity: currentSize,
              exchange: exchangeToUse
            });
          }
        } else {
          console.log('ℹ️  No exchange connected for local order tracking (this is optional)');
        }
      } catch (orderError) {
        console.warn('⚠️  Order placement failed (signal still sent to backend):', orderError.message);
      }

      const entryPrice = signal.priceAtSignal || currentPrices[sym] || 0;
      const tradeId = `${sym}-${Date.now()}`;
      
      const volatility = exitStrategyRef.current.calculateVolatility(
        marketDataRef.current.priceHistory?.[sym] || []
      );
      
      const exitStrategy = exitStrategyRef.current.createExitStrategy(
        tradeId,
        entryPrice,
        finalConfidence,
        signal.direction.toLowerCase(),
        sym,
        volatility
      );
      
      setActiveTrades(prev => [...prev, {
        id: tradeId,
        signal: signal.type,
        direction: signal.direction,
        entryPrice: entryPrice,
        size: currentSize,
        entryTime: new Date(),
        confidence: finalConfidence,
        status: 'open',
        symbol: sym,
        exitStrategy: exitStrategy,
        originalSignal: signal
      }]);

      // Add to executed trades for ML tracking
      setExecutedTrades(prev => [{
        id: tradeId,
        type: signal.type,
        direction: signal.direction,
        entryPrice: entryPrice,
        stopLoss: signal.stopLoss || entryPrice * (signal.direction === 'buy' ? 0.98 : 1.02),
        takeProfit: signal.takeProfit || entryPrice * (signal.direction === 'buy' ? 1.02 : 0.98),
        confidence: finalConfidence,
        timestamp: new Date().toLocaleTimeString(),
        status: 'pending'
      }, ...prev].slice(0, 20));

      setStats(prev => ({
        ...prev,
        tradesExecuted: prev.tradesExecuted + 1
      }));
    } catch (error) {
      console.error('❌ [ScalpTradingPanel] Failed to execute signal:', error);
      setStats(prev => ({
        ...prev,
        failedSignals: prev.failedSignals + 1
      }));
    }
  }, [symbols]);

  // Manual trade execution - dispatch to BotControlService
  const handleQuickTrade = (direction) => {
    console.log(`⚡ [ScalpTradingPanel] Quick ${direction.toUpperCase()} trade initiated`);
    
    if (symbols.length === 0) {
      console.warn('⚠️  No symbols selected for quick trade');
      return;
    }
    
    const signal = {
      type: 'manual',
      direction: direction,
      confidence: settings.confidenceThreshold,
      trigger: `Quick Trade ${direction.toUpperCase()}`,
      reasoning: 'Manual quick trade execution'
    };
    
    executeSignal(signal, symbols[0]);
  };

  const closeTrade = (tradeId, exitPrice = null, exitCondition = null) => {
    const trade = activeTrades.find(t => t.id === tradeId);
    if (!trade) return;

    const finalExitPrice = exitPrice || currentPrices[trade.symbol] || currentPrices[symbols[0]] || 0;
    const priceDifference = finalExitPrice - trade.entryPrice;
    const profitLoss = trade.direction === 'buy' 
      ? priceDifference * trade.size 
      : -priceDifference * trade.size;
    const profitLossPercent = trade.entryPrice > 0 ? ((priceDifference / trade.entryPrice) * 100) : 0;
    const won = profitLoss > 0;

    const closedTrade = {
      ...trade,
      exitPrice: finalExitPrice,
      profitLoss,
      profitLossPercent,
      won,
      exitTime: new Date(),
      duration: Math.round((new Date() - trade.entryTime) / 1000),
      exitReason: exitCondition?.reason || 'manual',
      partialExits: exitCondition?.partialExitsExecuted || null
    };

    console.log(`✅ Trade closed: ${trade.direction.toUpperCase()} | P&L: $${profitLoss.toFixed(2)} (${profitLossPercent.toFixed(2)}%) | Reason: ${closedTrade.exitReason}`);

    winStreakRef.current.recordTrade(tradeId, won, profitLossPercent / 100);
    
    if (trade.originalSignal) {
      patternFilterRef.current.recordTradeResult(trade.originalSignal, won, profitLossPercent / 100);
    }

    const streakStats = winStreakRef.current.getStats();
    const patternStats = patternFilterRef.current.getPatternStats();

    setActiveTrades(prev => prev.filter(t => t.id !== tradeId));
    setClosedTrades(prev => [closedTrade, ...prev].slice(0, 50));

    const performanceStats = exitStrategyRef.current.getPerformanceStats();
    
    setStats(prev => ({
      ...prev,
      totalProfit: prev.totalProfit + profitLoss,
      winRate: performanceStats.winRate,
      profitFactor: performanceStats.profitFactor,
      avgHoldDuration: performanceStats.avgHoldDuration,
      avgExecutionQuality: performanceStats.avgExecutionQuality,
      partialExitSuccess: performanceStats.partialExitSuccess
    }));

    setPatternStats(patternStats);
  };

  // Remove conflicting signals (opposite directions) for the same symbol
  // Keep multiple signals of the SAME direction
  const removeConflictingSignals = (signals) => {
    const symbolDirectionMap = {};
    const symbolConfidenceMap = {};
    const result = [];
    
    signals.forEach(signal => {
      const key = signal.symbol || signal.pair;
      
      if (!symbolDirectionMap[key]) {
        symbolDirectionMap[key] = signal.direction;
        symbolConfidenceMap[key] = signal.confidence;
        result.push(signal);
      } else if (symbolDirectionMap[key] === signal.direction) {
        result.push(signal);
      } else {
        const prevConfidence = symbolConfidenceMap[key] || 0;
        const currentIsHigher = signal.confidence > prevConfidence;
        
        if (currentIsHigher) {
          result.push(signal);
          const oldDir = symbolDirectionMap[key];
          symbolDirectionMap[key] = signal.direction;
          symbolConfidenceMap[key] = signal.confidence;
          console.log(`⚠️  Conflicting directions for ${key}: Removed ${oldDir?.toUpperCase()}, kept ${signal.direction.toUpperCase()} (${(signal.confidence * 100).toFixed(0)}% conf)`);
        } else {
          console.log(`⚠️  Conflicting directions for ${key}: Kept ${symbolDirectionMap[key]?.toUpperCase()}, discarded ${signal.direction.toUpperCase()} (${(signal.confidence * 100).toFixed(0)}% conf)`);
        }
      }
    });
    
    return result;
  };

  // Get color for confidence level
  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.75) return 'text-green-400';
    if (confidence >= 0.60) return 'text-yellow-400';
    if (confidence >= 0.50) return 'text-orange-400';
    return 'text-red-400';
  };

  // Get direction color
  const getDirectionColor = (direction) => {
    return direction === 'buy' ? 'text-green-400' : 'text-red-400';
  };

  // Get market regime color
  const getRegimeColor = (regime) => {
    if (regime === 'trending_up') return 'text-green-400 bg-green-900/30';
    if (regime === 'trending_down') return 'text-red-400 bg-red-900/30';
    if (regime === 'ranging') return 'text-blue-400 bg-blue-900/30';
    return 'text-gray-400 bg-gray-900/30';
  };

  // Professional card styling (matching IQCentTradingPanel)
  const panelStyle = {
    background: 'rgba(15, 23, 42, 0.92)',
    borderRadius: '16px',
    border: '1px solid rgba(71, 85, 105, 0.35)',
    color: '#e2e8f0',
    boxShadow: '0 20px 50px -15px rgba(0, 0, 0, 0.5)',
    overflow: 'hidden'
  };

  const headerStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '20px',
    borderBottom: '1px solid rgba(71, 85, 105, 0.3)',
    background: 'rgba(8, 15, 30, 0.6)'
  };

  const sectionStyle = {
    padding: '16px 20px',
    borderBottom: '1px solid rgba(71, 85, 105, 0.25)',
    background: 'rgba(30, 41, 59, 0.3)'
  };

  const tabsContainerStyle = {
    display: 'flex',
    borderBottom: '1px solid rgba(71, 85, 105, 0.25)',
    background: 'rgba(8, 15, 30, 0.4)'
  };

  const contentStyle = {
    padding: '20px',
    maxHeight: '400px',
    overflowY: 'auto',
    background: 'rgba(15, 23, 42, 0.6)'
  };

  return (
    <div style={panelStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: '#ffffff', margin: 0 }}>⚡ SCALP TRADING PANEL</h2>
          <span style={{
            padding: '6px 16px',
            borderRadius: '20px',
            fontSize: '13px',
            fontWeight: '600',
            background: isRunning ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
            color: isRunning ? '#4ade80' : '#f87171'
          }}>
            {isRunning ? '🟢 LIVE' : '🔴 STOPPED'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ position: 'relative', minWidth: '140px' }} data-symbol-selector>
            <button
              onClick={() => setShowSymbolSelector(!showSymbolSelector)}
              style={{
                width: '100%',
                padding: '8px 12px',
                background: 'rgba(30, 41, 59, 0.8)',
                color: '#e2e8f0',
                border: '1px solid rgba(71, 85, 105, 0.4)',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: '500',
                cursor: 'pointer',
                opacity: 1,
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <span>{symbols.length === 0 ? 'None' : symbols.length === 1 ? convertSymbolToSimpleForex(symbols[0]) : `${symbols.length} symbols`}</span>
              <span style={{ fontSize: '10px' }}>▼</span>
            </button>
            
            {showSymbolSelector && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                marginTop: '4px',
                background: 'rgba(15, 23, 42, 0.95)',
                border: '1px solid rgba(71, 85, 105, 0.5)',
                borderRadius: '8px',
                zIndex: 1000,
                maxHeight: '300px',
                overflowY: 'auto',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)'
              }}>
                <input
                  type="text"
                  placeholder="Search (e.g., BTC, ETH, SOL)"
                  value={symbolSearch}
                  onChange={(e) => setSymbolSearch(e.target.value.toUpperCase())}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: 'rgba(30, 41, 59, 0.6)',
                    color: '#e2e8f0',
                    border: 'none',
                    borderBottom: '1px solid rgba(71, 85, 105, 0.3)',
                    borderRadius: '8px 8px 0 0',
                    fontSize: '12px',
                    boxSizing: 'border-box'
                  }}
                />
                
                {(() => {
                  const seen = new Set();
                  return availableSymbols
                    .filter(s => {
                      const forex = convertSymbolToSimpleForex(s);
                      if (seen.has(forex)) return false;
                      if (s.includes(symbolSearch) || forex.replace('/', '').includes(symbolSearch)) {
                        seen.add(forex);
                        return true;
                      }
                      return false;
                    })
                    .slice(0, 50)
                    .map(s => (
                      <label
                        key={s}
                        style={{
                          padding: '10px 12px',
                          cursor: 'pointer',
                          borderBottom: '1px solid rgba(71, 85, 105, 0.2)',
                          color: symbols.includes(s) ? '#3b82f6' : '#cbd5e1',
                          background: symbols.includes(s) ? 'rgba(59, 130, 246, 0.15)' : 'transparent',
                          fontSize: '12px',
                          fontWeight: symbols.includes(s) ? '600' : '400',
                          transition: 'all 0.15s ease',
                          letterSpacing: '0.5px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = symbols.includes(s) ? 'rgba(59, 130, 246, 0.15)' : 'transparent'}
                      >
                        <input
                          type="checkbox"
                          checked={symbols.includes(s)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSymbols(prev => [...prev, s]);
                            } else {
                              setSymbols(prev => prev.filter(sym => sym !== s));
                            }
                          }}
                          style={{ cursor: 'pointer', width: '14px', height: '14px' }}
                        />
                        {convertSymbolToSimpleForex(s)}
                      </label>
                    ));
                })()}
              </div>
            )}
          </div>

          <button
            onClick={() => setIsRunning(!isRunning)}
            style={{
              padding: '8px 16px',
              background: isRunning ? '#dc2626' : '#16a34a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: '600',
              fontSize: '13px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              opacity: 0.9
            }}
            onMouseEnter={(e) => e.target.style.opacity = '1'}
            onMouseLeave={(e) => e.target.style.opacity = '0.9'}
          >
            {isRunning ? '⏹ Stop' : '▶ Start'}
          </button>

          <button
            onClick={() => setShowSettings(!showSettings)}
            style={{
              padding: '8px 16px',
              background: 'rgba(59, 130, 246, 0.8)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: '600',
              fontSize: '13px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              opacity: 0.9
            }}
            onMouseEnter={(e) => e.target.style.opacity = '1'}
            onMouseLeave={(e) => e.target.style.opacity = '0.8'}
          >
            ⚙️ Settings
          </button>
        </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div style={{
          ...sectionStyle,
          display: 'grid',
          gridTemplateColumns: 'repeat(6, 1fr)',
          gap: '16px'
        }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Confidence Threshold</label>
            <input
              type="number"
              min="0.30"
              max="0.90"
              step="0.05"
              value={settings.confidenceThreshold}
              onChange={(e) => setSettings({...settings, confidenceThreshold: parseFloat(e.target.value)})}
              style={{
                width: '100%',
                padding: '6px 8px',
                background: 'rgba(30, 41, 59, 0.8)',
                color: '#e2e8f0',
                border: '1px solid rgba(71, 85, 105, 0.3)',
                borderRadius: '6px',
                fontSize: '13px'
              }}
            />
            <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>{(settings.confidenceThreshold * 100).toFixed(0)}%</span>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Volume Surge Multiplier</label>
            <input
              type="number"
              min="1.0"
              max="2.0"
              step="0.1"
              value={settings.volumeSurgeMultiplier}
              onChange={(e) => setSettings({...settings, volumeSurgeMultiplier: parseFloat(e.target.value)})}
              style={{
                width: '100%',
                padding: '6px 8px',
                background: 'rgba(30, 41, 59, 0.8)',
                color: '#e2e8f0',
                border: '1px solid rgba(71, 85, 105, 0.3)',
                borderRadius: '6px',
                fontSize: '13px'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Max Signals/Type</label>
            <input
              type="number"
              min="1"
              max="100"
              value={settings.maxSignalsPerType}
              onChange={(e) => setSettings({...settings, maxSignalsPerType: parseInt(e.target.value)})}
              style={{
                width: '100%',
                padding: '6px 8px',
                background: 'rgba(30, 41, 59, 0.8)',
                color: '#e2e8f0',
                border: '1px solid rgba(71, 85, 105, 0.3)',
                borderRadius: '6px',
                fontSize: '13px'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Order Size</label>
            <input
              type="number"
              min="0.0001"
              max="10"
              step="0.0001"
              value={settings.orderSize}
              onChange={(e) => setSettings({...settings, orderSize: parseFloat(e.target.value)})}
              style={{
                width: '100%',
                padding: '6px 8px',
                background: 'rgba(30, 41, 59, 0.8)',
                color: '#e2e8f0',
                border: '1px solid rgba(71, 85, 105, 0.3)',
                borderRadius: '6px',
                fontSize: '13px'
              }}
            />
            <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>{settings.orderSize.toFixed(4)}</span>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Refresh Interval (ms)</label>
            <input
              type="number"
              min="500"
              max="30000"
              step="500"
              value={settings.refreshInterval}
              onChange={(e) => setSettings({...settings, refreshInterval: parseInt(e.target.value)})}
              style={{
                width: '100%',
                padding: '6px 8px',
                background: 'rgba(30, 41, 59, 0.8)',
                color: '#e2e8f0',
                border: '1px solid rgba(71, 85, 105, 0.3)',
                borderRadius: '6px',
                fontSize: '13px'
              }}
            />
            <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>{(settings.refreshInterval / 1000).toFixed(1)}s</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.autoExecute}
                onChange={(e) => setSettings({...settings, autoExecute: e.target.checked})}
                style={{ width: '16px', height: '16px', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '13px', color: '#cbd5e1' }}>Auto Execute</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.enableML}
                onChange={(e) => setSettings({...settings, enableML: e.target.checked})}
                style={{ width: '16px', height: '16px', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '13px', color: '#cbd5e1' }}>🤖 ML Learning</span>
            </label>
          </div>
        </div>
      )}

      {/* Market Info Bar */}
      <div style={{
        ...sectionStyle,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: '13px',
        padding: '16px 20px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
          <div>
            <span style={{ color: '#94a3b8' }}>Current Price:</span>
            <span style={{ color: '#ffffff', fontWeight: 'bold', marginLeft: '8px' }}>
              {symbols.length > 0 
                ? symbols.map(s => `${s}: $${(currentPrices[s] || 0).toFixed(2)}`).join(' | ')
                : 'No symbols'}
            </span>
          </div>
          <div>
            <span style={{ color: '#94a3b8' }}>Regime:</span>
            <span style={{
              marginLeft: '8px',
              padding: '4px 8px',
              borderRadius: '4px',
              fontSize: '12px',
              fontWeight: '600',
              display: 'inline-block',
              color: marketRegime.trend === 'trending_up' ? '#4ade80' : marketRegime.trend === 'trending_down' ? '#f87171' : '#60a5fa',
              background: marketRegime.trend === 'trending_up' ? 'rgba(34, 197, 94, 0.15)' : marketRegime.trend === 'trending_down' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(96, 165, 250, 0.15)'
            }}>
              {marketRegime.trend || 'Unknown'} (ADX: {marketRegime.strength?.toFixed(1) || '0'})
            </span>
          </div>
          <div>
            <span style={{ color: '#94a3b8' }}>Signals Generated:</span>
            <span style={{ color: '#fbbf24', fontWeight: 'bold', marginLeft: '8px' }}>{stats.successfulSignals}</span>
          </div>
          <div>
            <span style={{ color: '#94a3b8' }}>Trades Executed:</span>
            <span style={{ color: '#4ade80', fontWeight: 'bold', marginLeft: '8px' }}>{stats.tradesExecuted}</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={tabsContainerStyle}>
        {(settings.enableML ? ['signals', 'trades', 'closed', 'patterns', 'ml', 'risk', 'stats'] : ['signals', 'trades', 'closed', 'history', 'stats']).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              flex: 1,
              padding: '12px 16px',
              fontWeight: '600',
              fontSize: '13px',
              border: 'none',
              background: activeTab === tab ? 'rgba(59, 130, 246, 0.9)' : 'transparent',
              color: activeTab === tab ? '#ffffff' : '#94a3b8',
              borderBottom: activeTab === tab ? '2px solid #3b82f6' : 'none',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              if (activeTab !== tab) {
                e.target.style.color = '#e2e8f0';
              }
            }}
            onMouseLeave={(e) => {
              if (activeTab !== tab) {
                e.target.style.color = '#94a3b8';
              }
            }}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={contentStyle}>
        {/* Signals Tab */}
        {activeTab === 'signals' && (
          <div>
            {signals.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {signals.map((signal, idx) => (
                  <div
                    key={signal.id || idx}
                    style={{
                      background: 'rgba(30, 41, 59, 0.4)',
                      border: '1px solid rgba(71, 85, 105, 0.3)',
                      borderRadius: '8px',
                      padding: '12px',
                      transition: 'all 0.2s ease',
                      cursor: 'default'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(30, 41, 59, 0.6)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(30, 41, 59, 0.4)'}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                          <span style={{
                            fontSize: '16px',
                            fontWeight: 'bold',
                            color: signal.direction === 'buy' ? '#4ade80' : '#f87171'
                          }}>
                            {signal.direction === 'buy' ? '🔼 BUY' : '🔽 SELL'}
                          </span>
                          <span style={{
                            fontSize: '12px',
                            fontWeight: '600',
                            color: '#cbd5e1',
                            background: 'rgba(71, 85, 105, 0.3)',
                            padding: '4px 10px',
                            borderRadius: '4px'
                          }}>
                            {signal.type}
                          </span>
                          <span style={{
                            fontSize: '12px',
                            fontWeight: 'bold',
                            color: '#60a5fa',
                            background: 'rgba(96, 165, 250, 0.15)',
                            padding: '4px 10px',
                            borderRadius: '4px'
                          }}>
                            {convertSymbolToSimpleForex(signal.symbol)}
                          </span>
                          <span style={{
                            fontSize: '12px',
                            fontWeight: 'bold',
                            color: signal.confidence >= 0.75 ? '#4ade80' : signal.confidence >= 0.60 ? '#fbbf24' : signal.confidence >= 0.50 ? '#fb923c' : '#f87171'
                          }}>
                            {(signal.confidence * 100).toFixed(0)}% Confidence
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                          <div>Trigger: {signal.trigger}</div>
                          <div style={{ marginTop: '4px' }}>{signal.reasoning}</div>
                          {signal.mtfAlignment && (
                            <div style={{ marginTop: '6px', fontSize: '11px', color: '#4ade80', fontWeight: '600' }}>
                              ✅ MTF Confirmed: {signal.mtfAlignment} timeframes aligned (Score: {(signal.mtfScore * 100).toFixed(0)}%)
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => executeSignal(signal)}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '6px',
                          fontWeight: '600',
                          fontSize: '12px',
                          border: 'none',
                          color: '#ffffff',
                          background: signal.direction === 'buy' ? '#16a34a' : '#dc2626',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          marginLeft: '16px',
                          transition: 'all 0.2s ease',
                          opacity: 0.85
                        }}
                        onMouseEnter={(e) => e.target.style.opacity = '1'}
                        onMouseLeave={(e) => e.target.style.opacity = '0.85'}
                      >
                        Execute
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '32px 0' }}>
                {isRunning ? 'Waiting for signals...' : 'Start the panel to generate signals'}
              </div>
            )}

            {/* Quick Trade Buttons */}
            {isRunning && (
              <div style={{ marginTop: '16px', display: 'flex', gap: '12px' }}>
                <button
                  onClick={() => handleQuickTrade('buy')}
                  style={{
                    flex: 1,
                    background: '#16a34a',
                    color: '#ffffff',
                    fontWeight: 'bold',
                    padding: '10px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '13px',
                    transition: 'all 0.2s ease',
                    opacity: 0.85
                  }}
                  onMouseEnter={(e) => e.target.style.opacity = '1'}
                  onMouseLeave={(e) => e.target.style.opacity = '0.85'}
                >
                  ⚡ Quick BUY
                </button>
                <button
                  onClick={() => handleQuickTrade('sell')}
                  style={{
                    flex: 1,
                    background: '#dc2626',
                    color: '#ffffff',
                    fontWeight: 'bold',
                    padding: '10px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '13px',
                    transition: 'all 0.2s ease',
                    opacity: 0.85
                  }}
                  onMouseEnter={(e) => e.target.style.opacity = '1'}
                  onMouseLeave={(e) => e.target.style.opacity = '0.85'}
                >
                  ⚡ Quick SELL
                </button>
              </div>
            )}
          </div>
        )}

        {/* Trades Tab */}
        {activeTab === 'trades' && (
          <div>
            {activeTrades.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {activeTrades.map((trade, idx) => (
                  <div key={idx} style={{
                    background: 'rgba(30, 41, 59, 0.4)',
                    border: '1px solid rgba(71, 85, 105, 0.3)',
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{
                            fontWeight: 'bold',
                            color: trade.direction === 'buy' ? '#4ade80' : '#f87171'
                          }}>
                            {trade.direction.toUpperCase()}
                          </span>
                          <span style={{ color: '#94a3b8' }}>{trade.signal}</span>
                          <span style={{
                            fontSize: '12px',
                            background: 'rgba(71, 85, 105, 0.3)',
                            padding: '4px 10px',
                            borderRadius: '4px',
                            color: '#cbd5e1'
                          }}>
                            {trade.entryTime.toLocaleTimeString()}
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#94a3b8', marginTop: '6px' }}>
                          Entry: ${trade.entryPrice.toFixed(2)} | Size: {trade.size}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{
                          fontWeight: 'bold',
                          color: trade.confidence >= 0.75 ? '#4ade80' : trade.confidence >= 0.60 ? '#fbbf24' : trade.confidence >= 0.50 ? '#fb923c' : '#f87171'
                        }}>
                          {(trade.confidence * 100).toFixed(0)}%
                        </div>
                        <button 
                          onClick={() => closeTrade(trade.id)}
                          style={{
                            fontSize: '12px',
                            marginTop: '6px',
                            padding: '4px 10px',
                            background: '#dc2626',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            opacity: 0.85
                          }}
                          onMouseEnter={(e) => e.target.style.opacity = '1'}
                          onMouseLeave={(e) => e.target.style.opacity = '0.85'}
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '32px 0' }}>
                No active trades
              </div>
            )}
          </div>
        )}

        {/* Closed Trades Tab */}
        {activeTab === 'closed' && (
          <div>
            {closedTrades.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {closedTrades.map((trade, idx) => (
                  <div key={idx} style={{
                    background: 'rgba(30, 41, 59, 0.4)',
                    border: `2px solid ${trade.won ? '#4ade80' : '#f87171'}`,
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{
                            fontWeight: 'bold',
                            color: trade.direction === 'buy' ? '#4ade80' : '#f87171'
                          }}>
                            {trade.direction.toUpperCase()}
                          </span>
                          <span style={{ color: '#94a3b8' }}>{trade.signal}</span>
                          <span style={{
                            fontSize: '12px',
                            background: 'rgba(71, 85, 105, 0.3)',
                            padding: '4px 10px',
                            borderRadius: '4px',
                            color: '#cbd5e1'
                          }}>
                            {trade.duration}s
                          </span>
                          <span style={{
                            fontSize: '11px',
                            background: trade.won ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                            color: trade.won ? '#4ade80' : '#f87171',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontWeight: '600'
                          }}>
                            {trade.won ? '✓ WIN' : '✗ LOSS'}
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#94a3b8', marginTop: '6px' }}>
                          Entry: ${trade.entryPrice.toFixed(2)} | Exit: ${trade.exitPrice.toFixed(2)} | Size: {trade.size}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{
                          fontWeight: 'bold',
                          fontSize: '16px',
                          color: trade.won ? '#4ade80' : '#f87171'
                        }}>
                          ${trade.profitLoss.toFixed(2)}
                        </div>
                        <div style={{
                          fontSize: '12px',
                          color: trade.profitLossPercent > 0 ? '#4ade80' : '#f87171'
                        }}>
                          {trade.profitLossPercent > 0 ? '+' : ''}{trade.profitLossPercent.toFixed(2)}%
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '32px 0' }}>
                No closed trades yet
              </div>
            )}
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div>
            {signalHistory.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {signalHistory.slice(0, 20).map((signal) => (
                  <div key={signal.id} style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '12px',
                    background: 'rgba(30, 41, 59, 0.3)',
                    padding: '8px 12px',
                    borderRadius: '6px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ color: '#64748b' }}>{signal.timestamp}</span>
                      <span style={{
                        fontWeight: 'bold',
                        color: signal.direction === 'buy' ? '#4ade80' : '#f87171'
                      }}>
                        {signal.direction === 'buy' ? '📈' : '📉'}
                      </span>
                      <span style={{ color: '#94a3b8' }}>{signal.type}</span>
                    </div>
                    <span style={{
                      color: signal.confidence >= 0.75 ? '#4ade80' : signal.confidence >= 0.60 ? '#fbbf24' : signal.confidence >= 0.50 ? '#fb923c' : '#f87171'
                    }}>
                      {(signal.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '32px 0' }}>
                No signal history yet
              </div>
            )}
          </div>
        )}

        {/* Patterns Tab - ML */}
        {activeTab === 'patterns' && settings.enableML && (
          <div style={{ padding: '16px' }}>
            {Object.keys(patternStats).length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                {Object.entries(patternStats).map(([pattern, data]) => (
                  <div key={pattern} style={{
                    background: 'rgba(30, 41, 59, 0.4)',
                    border: '1px solid rgba(71, 85, 105, 0.3)',
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ fontWeight: 'bold', color: '#38bdf8', marginBottom: '6px' }}>{pattern}</div>
                    <div style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: '1.6' }}>
                      <div>WR: <span style={{ color: '#4ade80' }}>{(data.winRate * 100).toFixed(0)}%</span></div>
                      <div>Count: <span style={{ color: '#94a3b8' }}>{data.count}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '32px 0' }}>
                📊 No pattern data yet
              </div>
            )}
          </div>
        )}

        {/* ML Tab */}
        {activeTab === 'ml' && settings.enableML && (
          <div style={{ padding: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', marginBottom: '16px' }}>
              <div style={{
                background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.2), rgba(168, 85, 247, 0.05))',
                border: '1px solid rgba(168, 85, 247, 0.3)',
                borderRadius: '8px',
                padding: '12px'
              }}>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>ML ACCURACY</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#a855f7', marginTop: '4px' }}>{stats.mlAccuracy}%</div>
              </div>
              <div style={{
                background: 'linear-gradient(135deg, rgba(249, 115, 22, 0.2), rgba(249, 115, 22, 0.05))',
                border: '1px solid rgba(249, 115, 22, 0.3)',
                borderRadius: '8px',
                padding: '12px'
              }}>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>PROFIT FACTOR</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#f97316', marginTop: '4px' }}>{stats.profitFactor}x</div>
              </div>
            </div>
            {Object.keys(signalTypePerformance).length > 0 ? (
              <div>
                <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#38bdf8', marginBottom: '8px' }}>Signal Type Performance:</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
                  {Object.entries(signalTypePerformance).slice(0, 8).map(([type, perf]) => (
                    <div key={type} style={{
                      background: 'rgba(30, 41, 59, 0.4)',
                      border: '1px solid rgba(71, 85, 105, 0.3)',
                      borderRadius: '6px',
                      padding: '8px',
                      fontSize: '11px'
                    }}>
                      <div style={{ fontWeight: 'bold', color: '#38bdf8', marginBottom: '2px' }}>{type}</div>
                      <div style={{ color: '#cbd5e1' }}>WR: {(perf.winRate * 100).toFixed(0)}%</div>
                      <div style={{ color: '#cbd5e1' }}>PF: {perf.profitFactor?.toFixed(2)}x</div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>{perf.count} trades</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '24px 0' }}>
                🤖 Awaiting ML data...
              </div>
            )}
          </div>
        )}

        {/* Risk Tab */}
        {activeTab === 'risk' && settings.enableML && (
          <div style={{ padding: '16px' }}>
            {executedTrades.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {executedTrades.map((trade) => (
                  <div
                    key={trade.id}
                    style={{
                      background: 'rgba(30, 41, 59, 0.4)',
                      border: `2px solid ${trade.direction === 'buy' ? '#4ade80' : '#f87171'}`,
                      borderRadius: '8px',
                      padding: '10px',
                      fontSize: '11px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{
                        fontWeight: 'bold',
                        color: trade.direction === 'buy' ? '#4ade80' : '#f87171'
                      }}>
                        {trade.direction === 'buy' ? '▲' : '▼'} {trade.type}
                      </span>
                      <span style={{ color: '#94a3b8' }}>{trade.timestamp}</span>
                    </div>
                    <div style={{ color: '#cbd5e1', lineHeight: '1.5' }}>
                      <div>Entry: ${trade.entryPrice.toFixed(2)}</div>
                      <div style={{ color: '#f87171' }}>Stop Loss: ${trade.stopLoss.toFixed(2)}</div>
                      <div style={{ color: '#4ade80' }}>Take Profit: ${trade.takeProfit.toFixed(2)}</div>
                      <div style={{ color: '#fbbf24' }}>Confidence: {(trade.confidence * 100).toFixed(0)}%</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '32px 0' }}>
                💤 No executed trades
              </div>
            )}
          </div>
        )}

        {/* Stats Tab */}
        {activeTab === 'stats' && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '16px'
          }}>
            <div style={{
              background: 'rgba(30, 41, 59, 0.4)',
              border: '1px solid rgba(71, 85, 105, 0.3)',
              borderRadius: '8px',
              padding: '16px'
            }}>
              <div style={{ color: '#94a3b8', fontSize: '13px' }}>Trades Executed</div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#4ade80', marginTop: '8px' }}>{stats.tradesExecuted}</div>
            </div>
            <div style={{
              background: 'rgba(30, 41, 59, 0.4)',
              border: '1px solid rgba(71, 85, 105, 0.3)',
              borderRadius: '8px',
              padding: '16px'
            }}>
              <div style={{ color: '#94a3b8', fontSize: '13px' }}>Successful Signals</div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#60a5fa', marginTop: '8px' }}>{stats.successfulSignals}</div>
            </div>
            <div style={{
              background: 'rgba(30, 41, 59, 0.4)',
              border: '1px solid rgba(71, 85, 105, 0.3)',
              borderRadius: '8px',
              padding: '16px'
            }}>
              <div style={{ color: '#94a3b8', fontSize: '13px' }}>Failed Signals</div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#f87171', marginTop: '8px' }}>{stats.failedSignals}</div>
            </div>
            <div style={{
              background: 'rgba(30, 41, 59, 0.4)',
              border: '1px solid rgba(71, 85, 105, 0.3)',
              borderRadius: '8px',
              padding: '16px'
            }}>
              <div style={{ color: '#94a3b8', fontSize: '13px' }}>Win Rate</div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#fbbf24', marginTop: '8px' }}>
                {stats.tradesExecuted > 0 
                  ? ((stats.tradesExecuted / (stats.successfulSignals || 1)) * 100).toFixed(1)
                  : '0'}%
              </div>
            </div>
            {settings.enableML && (
              <>
                <div style={{
                  background: 'rgba(30, 41, 59, 0.4)',
                  border: '1px solid rgba(71, 85, 105, 0.3)',
                  borderRadius: '8px',
                  padding: '16px'
                }}>
                  <div style={{ color: '#94a3b8', fontSize: '13px' }}>ML Accuracy</div>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#a855f7', marginTop: '8px' }}>{stats.mlAccuracy}%</div>
                </div>
                <div style={{
                  background: 'rgba(30, 41, 59, 0.4)',
                  border: '1px solid rgba(71, 85, 105, 0.3)',
                  borderRadius: '8px',
                  padding: '16px'
                }}>
                  <div style={{ color: '#94a3b8', fontSize: '13px' }}>Profit Factor</div>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#f97316', marginTop: '8px' }}>{stats.profitFactor}x</div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ScalpTradingPanel;