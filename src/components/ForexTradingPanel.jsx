import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ForexScalpSignals } from '../services/ForexScalpSignals';
import { ForexMarketDataService } from '../services/ForexMarketDataService';
import { EconomicCalendarService } from '../services/EconomicCalendarService';
import { VolatilityDetectionService } from '../services/VolatilityDetectionService';
import axios from 'axios';

const ForexTradingPanel = ({ 
  backendUrl = 'http://localhost:3001',
  onStatusChange = null 
}) => {
  const [activeTab, setActiveTab] = useState('signals');
  const [signals, setSignals] = useState([]);
  const [activeTrades, setActiveTrades] = useState([]);
  const [closedTrades, setClosedTrades] = useState([]);
  const [signalHistory, setSignalHistory] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedPairs, setSelectedPairs] = useState(['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'NZDUSD', 'EURGBP', 'EURJPY', 'GBPJPY', 'AUDJPY', 'EURCHF', 'GBPCHF', 'AUDCHF', 'CADCHF', 'USDCAD', 'AUDCAD']);
  const [currentPrices, setCurrentPrices] = useState({});
  const [botStatus, setBotStatus] = useState('disconnected');
  
  const [stats, setStats] = useState({
    tradesExecuted: 0,
    winRate: 0,
    totalProfit: 0,
    profitableTrades: 0,
    losingTrades: 0,
    successfulSignals: 0,
    failedSignals: 0,
    currentStreak: 0,
    streakType: 'none',
    streakMultiplier: 1.0,
    maxConsecutiveWins: 0,
    maxConsecutiveLosses: 0
  });

  const [settings, setSettings] = useState({
    confidenceThreshold: 0.65,
    minConfidenceWithoutConfirmation: 0.70,
    refreshInterval: 8000,
    orderSize: 300,
    autoExecute: true,
    maxSignalsPerType: 1,
    enableAutoTrading: false,
    enableScalpMode: true,
    volumeSurgeMultiplier: 1.3,
    partialProfitEnabled: true,
    partialProfitLevel: 0.004,
    candleConfirmationCount: 0,
    accountEquity: 1000,
    riskPercentage: 2,
    useDynamicPositionSizing: true,
    maxOrderSize: 1000,
    minOrderSize: 50,
    bidAskSpreadPips: 2,
    slippagePips: 1
  });

  const [showSettings, setShowSettings] = useState(false);
  const [availablePairs, setAvailablePairs] = useState([]);
  const [pairSearch, setPairSearch] = useState('');
  const [showPairSelector, setShowPairSelector] = useState(false);

  const scalpSignalsRef = useRef(new ForexScalpSignals({ maxSignalsPerType: 1 }));
  const marketDataRef = useRef(new ForexMarketDataService({ backendUrl }));
  const calendarRef = useRef(new EconomicCalendarService());
  const volatilityDetectorRef = useRef(new VolatilityDetectionService());
  const tradeHistoryRef = useRef(new Map());
  const lastExecutedSignalRef = useRef(new Map());
  const lastProcessedCandleRef = useRef(new Map());
  const pairVolatilityRef = useRef(new Map());
  const dynamicIntervalRef = useRef(15000);
  const recentTradesRef = useRef([]);

  useEffect(() => {
    scalpSignalsRef.current.maxSignalsPerType = settings.maxSignalsPerType;
  }, [settings.maxSignalsPerType]);

  useEffect(() => {
    setBotStatus('ready');
    if (onStatusChange) onStatusChange('ready');
    
    console.log('✅ ForexTradingPanel: Ready');
    
    const pairs = marketDataRef.current.getAvailableForexPairs();
    const uniquePairs = [...new Set(pairs.map(p => p.toUpperCase()))];
    setAvailablePairs(uniquePairs);
    
    console.log(`📡 Available pairs: ${uniquePairs.length}`);
    console.log(`   ${uniquePairs.join(' | ')}`);

    return () => {
      try {
        if (marketDataRef.current) {
          marketDataRef.current.cleanup?.();
        }
      } catch (e) {
        console.warn('Error cleaning up market data:', e);
      }
    };
  }, [onStatusChange]);

  useEffect(() => {
    console.log(`🎯 Monitoring ${selectedPairs.length} pairs: ${selectedPairs.join(' | ')}`);
  }, [selectedPairs]);

  useEffect(() => {
    const loadCalendar = async () => {
      try {
        const events = await calendarRef.current.loadCalendar();
        const upcoming = calendarRef.current.getUpcomingEvents(60);
        if (upcoming.length > 0) {
          console.log(`📅 [EconomicCalendar] Next 60 minutes: ${upcoming.length} events`);
          upcoming.forEach(e => {
            console.log(`   └─ ${calendarRef.current.formatEvent(e)}`);
          });
        }
      } catch (error) {
        console.warn('📅 [EconomicCalendar] Failed to load calendar:', error.message);
      }
    };
    
    loadCalendar();
    const calendarRefresh = setInterval(loadCalendar, 3600000);
    return () => clearInterval(calendarRefresh);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showPairSelector && e.target.closest && !e.target.closest('[data-pair-selector]')) {
        setShowPairSelector(false);
      }
    };

    if (showPairSelector) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showPairSelector]);



  useEffect(() => {
    if (!isRunning || selectedPairs.length === 0) {
      console.log('📊 [ForexTradingPanel] Trading loop not running (isRunning=false or no pairs selected)');
      return;
    }

    console.log('▶️  [ForexTradingPanel] Starting polling trading loop for pairs:', selectedPairs);
    let isProcessing = false;
    let timeoutId = null;
    
    const runTradingCycle = async () => {
      if (isProcessing) {
        console.log('⚠️ [ForexTradingPanel] Previous cycle still processing, skipping - retrying in 1s');
        timeoutId = setTimeout(runTradingCycle, 1000);
        return;
      }
      isProcessing = true;
      const cycleStats = { pairsProcessed: 0, pairsWithData: 0, pairsWithSignals: 0, totalRawSignals: 0, totalFinalSignals: 0 };
      let totalVolatilityTier = 0;
      let volatilityAnalysisCount = 0;
      try {
        console.log(`\n🔄 [ForexTradingPanel] Starting trading cycle at ${new Date().toLocaleTimeString()} - Processing ${selectedPairs.length} pairs`);
        
        const pairDataFetch = selectedPairs.map(pair => 
          marketDataRef.current.getHistoricalData(pair, '1m', 100)
            .then(priceData => ({ pair, priceData }))
            .catch(err => {
              console.error(`❌ [ForexTradingPanel] Error fetching ${pair}:`, err.message);
              return { pair, priceData: null };
            })
        );
        
        const allPairData = await Promise.all(pairDataFetch);
        
        for (const { pair, priceData } of allPairData) {
          cycleStats.pairsProcessed++;
          console.log(`📊 [ForexTradingPanel] ${pair}: Fetched ${priceData?.length || 0} candles`);
          
          if (!priceData || priceData.length === 0) {
            console.error(`❌ [ForexTradingPanel] NO DATA for ${pair}`);
            setBotStatus('error');
            continue;
          }

          cycleStats.pairsWithData++;

          if (priceData.length < 50) {
            console.warn(`⚠️  [ForexTradingPanel] Only ${priceData.length} candles for ${pair}, need 50+ (too few for indicators)`);
            continue;
          }

          const volatilityAnalysis = volatilityDetectorRef.current.analyzeVolatility(priceData);
          pairVolatilityRef.current.set(pair, volatilityAnalysis);
          volatilityDetectorRef.current.recordVolatilityPoint(pair, volatilityAnalysis.volatilityTier);
          totalVolatilityTier += volatilityAnalysis.volatilityTier;
          volatilityAnalysisCount++;
          console.log(`   📊 [Volatility] ${pair}: Tier ${volatilityAnalysis.volatilityTier} (${volatilityAnalysis.regime}), ATR: ${volatilityAnalysis.atrPercent.toFixed(3)}%, Polling: ${volatilityAnalysis.pollingInterval}ms`);

          const eventCheck = calendarRef.current.shouldSkipTrading(2, pair);
          if (eventCheck.shouldSkip) {
            console.log(`📅 [ForexTradingPanel] ${pair}: SKIPPING - ${eventCheck.reason}`);
            continue;
          }

          setBotStatus('ready');
          const latestPrice = priceData[priceData.length - 1].close;
          const latestCandle = priceData[priceData.length - 1];
          const latestCandleTime = latestCandle.time || latestCandle.timestamp;
          const lastProcessed = lastProcessedCandleRef.current.get(pair);
          const now = Date.now();
          
          // Skip signal generation ONLY if same candle AND processed within last 10 seconds
          // This allows faster re-analysis in oscillating markets while avoiding duplicates
          const shouldSkip = lastProcessed && 
                            lastProcessed.candleTime === latestCandleTime &&
                            (now - lastProcessed.processTime) < 10000;
          
          if (shouldSkip) {
            console.log(`   ⏭️  [ForexTradingPanel] ${pair}: Skipping (same candle, processed ${Math.round((now - lastProcessed.processTime) / 1000)}s ago)`);
            setCurrentPrices(prev => ({ ...prev, [pair]: latestPrice }));
            continue;
          }
          
          console.log(`   ✅ [ForexTradingPanel] ${pair}: Processing (new candle or cache expired)`);
          lastProcessedCandleRef.current.set(pair, { candleTime: latestCandleTime, processTime: now });
          setCurrentPrices(prev => ({ ...prev, [pair]: latestPrice }));

          const newSignals = scalpSignalsRef.current.generateAllSignals(priceData, pair);
          cycleStats.totalRawSignals += newSignals.length;
          
          const detectedTimeframe = priceData.length >= 2 ? 
            (priceData[1].time - priceData[0].time === 60000 ? '1m' : '5m') : '5m';
          
          if (newSignals.length === 0) {
            console.log(`   ├─ Generated 0 signals (no indicator conditions met)`);
          } else {
            console.log(`   ├─ Generated ${newSignals.length} raw signals:`);
            newSignals.forEach(s => console.log(`   │  - ${s.type} (${s.direction}, ${(s.confidence*100).toFixed(0)}% confidence)`));
          }
          
          if (newSignals.length > 0) {
            cycleStats.pairsWithSignals++;
            
            // Stage 1: Confidence threshold filter
            const afterConfidenceFilter = newSignals.filter(s => s.confidence >= settings.confidenceThreshold);
            console.log(`   ├─ After confidence threshold (${(settings.confidenceThreshold * 100).toFixed(0)}%): ${afterConfidenceFilter.length}/${newSignals.length}`);
            
            if (afterConfidenceFilter.length === 0) {
              console.log(`   │  (signals were too weak: ${newSignals.map(s => `${s.type}@${(s.confidence*100).toFixed(0)}%`).join(', ')})`);
            }
            
            // Stage 2: Quality check (skip for 1-minute)
            const afterQualityFilter = detectedTimeframe === '1m' ? 
              afterConfidenceFilter : 
              afterConfidenceFilter.filter(s => isHighQualityScalpSignal(s));
            console.log(`   ├─ After quality check: ${afterQualityFilter.length}/${afterConfidenceFilter.length}${detectedTimeframe === '1m' ? ' (skipped for 1m)' : ''}`);
            
            // Stage 2.5: Spread filter (1-minute only)
            let afterSpreadFilter = afterQualityFilter;
            if (detectedTimeframe === '1m') {
              const spreadPips = settings.bidAskSpreadPips || 2;
              const maxSpreadPips = pair.includes('JPY') ? 3 : (pair.includes('GBP') ? 4 : 3);
              
              if (spreadPips > maxSpreadPips) {
                console.log(`   ├─ After spread filter: 0/${afterQualityFilter.length} (spread ${spreadPips} pips > max ${maxSpreadPips})`);
                afterSpreadFilter = [];
              } else {
                console.log(`   ├─ After spread filter: ${afterQualityFilter.length}/${afterQualityFilter.length} (spread ${spreadPips} pips OK)`);
              }
            }
            
            // Calculate ATR for risk management
            const atrValues = scalpSignalsRef.current.calculateATR(priceData, 14);
            const currentATR = atrValues.length > 0 ? atrValues[atrValues.length - 1] : 0;
            
            // Map to trading format with ATR data
            let filteredSignals = afterSpreadFilter.map(s => ({ 
              ...s, 
              pair, 
              priceAtSignal: latestPrice,
              atr: currentATR,
              id: `${s.type}-${pair}-${s.direction}-${Date.now()}`
            }));
            
            // Stage 3: Candle confirmation (2+ consecutive candles confirming direction)
            filteredSignals = filteredSignals.filter(s => {
              const reversalPatterns = ['pin_bar', 'engulfing', 'bollinger_lower', 'bollinger_upper', 'adx_breakout'];
              const isReversalPattern = reversalPatterns.includes(s.type);
              const isIsolated = (s.confirmationCount || 0) === 0;
              
              if (isReversalPattern && settings.candleConfirmationCount > 0) {
                console.log(`   │  Skipped confirmation check for ${s.type} (reversal pattern, always allowed)`);
                return true;
              }
              
              if (isIsolated && settings.candleConfirmationCount >= 3) {
                console.log(`   │  Skipped confirmation check for ${s.type} (isolated signal, confirmation relaxed)`);
                return true;
              }
              
              const confirmation = scalpSignalsRef.current.requiresCandleConfirmation(s, priceData, settings.candleConfirmationCount);
              if (!confirmation.confirmed) {
                console.log(`   │  Filtered: ${s.type} - ${confirmation.reason}`);
                return false;
              }
              return true;
            });
            console.log(`   ├─ After candle confirmation: ${filteredSignals.length}/${afterQualityFilter.length}`);
            
            // Stage 4: Remove conflicts
            const beforeConflict = filteredSignals.length;
            filteredSignals = removeConflictingSignals(filteredSignals);
            console.log(`   ├─ After conflict removal: ${filteredSignals.length}/${beforeConflict}`);
            
            // Stage 5: Top signal only
            filteredSignals = filteredSignals.sort((a, b) => b.confidence - a.confidence).slice(0, 1);
            
            cycleStats.totalFinalSignals += filteredSignals.length;
            console.log(`   └─ Final signals for ${pair}: ${filteredSignals.length} (${filteredSignals[0]?.type || 'none'} @ ${filteredSignals[0]?.direction || '-'} ${(filteredSignals[0]?.confidence * 100 || 0).toFixed(0)}%)`);
            
            setSignals(prev => {
              const now = Date.now();
              const decayedPrev = prev.map(s => {
                const ageMs = now - (s.generatedAt || s.timestamp || now);
                const ageSeconds = ageMs / 1000;
                const decayRate = detectedTimeframe === '1m' ? 0.02 : 0.01;
                const decayFactor = Math.max(0.5, 1 - (ageSeconds * decayRate));
                
                return {
                  ...s,
                  confidence: s.originalConfidence ? s.originalConfidence * decayFactor : s.confidence * decayFactor,
                  originalConfidence: s.originalConfidence || s.confidence,
                  decayFactor,
                  ageSeconds
                };
              });
              
              const withGeneratedTime = filteredSignals.map(s => ({
                ...s,
                generatedAt: now,
                originalConfidence: s.confidence
              }));
              
              const merged = [...withGeneratedTime, ...decayedPrev];
              const deduped = removeDuplicateSignals(removeConflictingSignals(merged));
              return deduped.slice(0, 10);
            });
            
            setSignalHistory(prev => [
              ...filteredSignals.slice(0, 1).map(s => ({
                ...s,
                timestamp: new Date().toISOString(),
                id: `${s.type}-${pair}-${s.direction}-${Date.now()}`
              })),
              ...prev
            ].slice(0, 20));

            if (settings.autoExecute && filteredSignals.length > 0) {
              const topSignal = filteredSignals[0];
              const signalKey = `${pair}_${topSignal.type}_${topSignal.direction}`;
              const lastExecuted = lastExecutedSignalRef.current.get(signalKey);
              const now = Date.now();
              const cooldownMs = detectedTimeframe === '1m' ? 3000 : 5000;
              
              if (!lastExecuted || (now - lastExecuted) > cooldownMs) {
                console.log('🤖 [ForexTradingPanel] Auto-executing top signal:', topSignal);
                executeForexTrade(topSignal, pair);
                lastExecutedSignalRef.current.set(signalKey, now);
              } else {
                console.log(`⏱️  [ForexTradingPanel] Signal cooldown active for ${signalKey} (${cooldownMs - (now - lastExecuted)}ms remaining)`);
              }
            }
          }
        }
      } catch (error) {
        console.error('Error in trading loop:', error);
      } finally {
        isProcessing = false;
        const avgVolatilityTier = volatilityAnalysisCount > 0 ? totalVolatilityTier / volatilityAnalysisCount : 3;
        const nextPollingInterval = volatilityDetectorRef.current.calculateDynamicPollingInterval(Math.round(avgVolatilityTier));
        dynamicIntervalRef.current = nextPollingInterval;
        
        console.log(`\n📈 CYCLE SUMMARY:`);
        console.log(`   ├─ Pairs processed: ${cycleStats.pairsProcessed}`);
        console.log(`   ├─ Pairs with data: ${cycleStats.pairsWithData}`);
        console.log(`   ├─ Pairs with generated signals: ${cycleStats.pairsWithSignals}`);
        console.log(`   ├─ Total raw signals: ${cycleStats.totalRawSignals}`);
        console.log(`   ├─ Total final signals: ${cycleStats.totalFinalSignals}`);
        console.log(`   ├─ Avg Volatility Tier: ${avgVolatilityTier.toFixed(1)}`);
        console.log(`   └─ Next polling interval: ${nextPollingInterval}ms (Tier ${Math.round(avgVolatilityTier)})\n`);
        
        timeoutId = setTimeout(runTradingCycle, nextPollingInterval);
      }
    };

    // Start with initial polling interval (will be overridden by first cycle's dynamic calculation)
    const initialInterval = dynamicIntervalRef.current || settings.refreshInterval || 15000;
    timeoutId = setTimeout(runTradingCycle, initialInterval);

    return () => {
      console.log('⏹️  [ForexTradingPanel] Stopping polling trading loop');
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [isRunning, selectedPairs, settings.refreshInterval, settings.autoExecute, settings.confidenceThreshold, settings.candleConfirmationCount, settings.accountEquity, settings.riskPercentage, settings.useDynamicPositionSizing]);

  useEffect(() => {
    if (activeTrades.length === 0) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const tradesToClose = [];
      
      activeTrades.forEach((trade, idx) => {
        const currentPrice = currentPrices[trade.pair] || 0;
        if (currentPrice === 0) return;
        
        const durationMs = now - trade.entryTime.getTime();
        const durationSec = Math.floor(durationMs / 1000);
        let exitReason = null;
        let exitPrice = currentPrice;
        
        const isBuy = trade.direction.toUpperCase() === 'BUY';
        const currentPnL = isBuy ? currentPrice - trade.entryPrice : trade.entryPrice - currentPrice;
        const drawdown = isBuy ? trade.entryPrice - currentPrice : currentPrice - trade.entryPrice;
        
        const updatedTrade = { ...trade };
        if (currentPnL > updatedTrade.maxProfit) {
          updatedTrade.maxProfit = currentPnL;
        }
        if (drawdown > updatedTrade.maxDrawdown) {
          updatedTrade.maxDrawdown = drawdown;
        }
        
        if (updatedTrade.maxProfit > 0 && !updatedTrade.breakevenTriggered) {
          updatedTrade.breakevenStop = trade.entryPrice;
          updatedTrade.breakevenTriggered = true;
        }
        
        if (isBuy) {
          if (currentPrice >= trade.takeProfit) {
            exitReason = `TP_HIT (${(trade.tpPips || 10).toFixed(1)} pips)`;
          } else if (currentPrice <= trade.stopLoss) {
            exitReason = `SL_HIT (${(trade.slPips || 15).toFixed(1)} pips)`;
          } else if (updatedTrade.breakevenTriggered && currentPrice <= updatedTrade.breakevenStop) {
            exitReason = `BREAKEVEN_EXIT`;
          } else if (updatedTrade.maxDrawdown > (trade.atr * 2)) {
            exitReason = `MAX_DRAWDOWN (${(updatedTrade.maxDrawdown * 10000).toFixed(1)}p)`;
          } else if (durationMs >= 120000) {
            exitReason = 'MAX_TIME (2 minutes)';
          }
        } else {
          if (currentPrice <= trade.takeProfit) {
            exitReason = `TP_HIT (${(trade.tpPips || 10).toFixed(1)} pips)`;
          } else if (currentPrice >= trade.stopLoss) {
            exitReason = `SL_HIT (${(trade.slPips || 15).toFixed(1)} pips)`;
          } else if (updatedTrade.breakevenTriggered && currentPrice >= updatedTrade.breakevenStop) {
            exitReason = `BREAKEVEN_EXIT`;
          } else if (updatedTrade.maxDrawdown > (trade.atr * 2)) {
            exitReason = `MAX_DRAWDOWN (${(updatedTrade.maxDrawdown * 10000).toFixed(1)}p)`;
          } else if (durationMs >= 120000) {
            exitReason = 'MAX_TIME (2 minutes)';
          }
        }
        
        if (!exitReason && durationMs >= 5000) {
          const priceMovePips = Math.abs(currentPrice - trade.entryPrice) / 0.0001;
          const slDistancePips = Math.abs(trade.stopLoss - trade.entryPrice) / 0.0001;
          const reversalThreshold = slDistancePips * 0.5;
          
          if (isBuy) {
            if (currentPrice < trade.entryPrice - reversalThreshold) {
              exitReason = `REVERSAL_DETECTED (${priceMovePips.toFixed(1)}p below entry)`;
            }
          } else {
            if (currentPrice > trade.entryPrice + reversalThreshold) {
              exitReason = `REVERSAL_DETECTED (${priceMovePips.toFixed(1)}p above entry)`;
            }
          }
        }
        
        activeTrades[idx] = updatedTrade;
        
        if (exitReason) {
          tradesToClose.push({ trade: updatedTrade, exitPrice, exitReason, duration: durationSec });
        }
      });
      
      if (activeTrades.length > 0) {
        setActiveTrades([...activeTrades]);
      }
      
      if (tradesToClose.length > 0) {
        setActiveTrades(prev => {
          const remaining = prev.filter(t => !tradesToClose.find(tc => tc.trade.id === t.id));
          return remaining;
        });
        
        setClosedTrades(prev => {
          const closed = tradesToClose.map(({ trade, exitPrice, exitReason, duration }) => {
            const isBuy = trade.direction.toUpperCase() === 'BUY';
            const spreadCostPips = settings.bidAskSpreadPips * 2;
            const slippageCostPips = settings.slippagePips;
            const totalCostPips = spreadCostPips + slippageCostPips;
            const totalCostInPrice = totalCostPips * 0.0001;
            
            let pnl;
            if (isBuy) {
              pnl = (exitPrice - trade.entryPrice - totalCostInPrice) * trade.amount;
            } else {
              pnl = (trade.entryPrice - exitPrice - totalCostInPrice) * trade.amount;
            }
            
            const pnlPercent = ((exitPrice - trade.entryPrice) / trade.entryPrice) * 100;
            const isWin = pnl > 0;
            
            const closedTrade = {
              ...trade,
              exitPrice,
              pnl,
              pnlPercent,
              duration,
              isWin,
              exitTime: new Date(),
              exitReason,
              status: 'closed'
            };
            
            recentTradesRef.current.push(closedTrade);
            if (recentTradesRef.current.length > 50) {
              recentTradesRef.current.shift();
            }
            
            console.log(`✅ [ForexTradingPanel] Closed ${trade.pair} ${trade.direction} @ ${exitReason}: ${pnl > 0 ? '+' : ''}$${pnl.toFixed(2)} (${pnlPercent.toFixed(2)}%)`);
            
            return closedTrade;
          });
          return [...closed, ...prev].slice(0, 50);
        });
        
        setStats(prev => {
          let totalWins = prev.profitableTrades;
          let totalLosses = prev.losingTrades;
          let totalProfit = prev.totalProfit;
          let maxWins = prev.maxConsecutiveWins;
          let maxLosses = prev.maxConsecutiveLosses;
          
          tradesToClose.forEach(({ trade, exitPrice }) => {
            const isBuy = trade.direction.toUpperCase() === 'BUY';
            const pnl = isBuy ? (exitPrice - trade.entryPrice) * trade.amount : (trade.entryPrice - exitPrice) * trade.amount;
            totalProfit += pnl;
            if (pnl > 0) totalWins++;
            else totalLosses++;
          });
          
          const streakData = calculateStreak();
          
          if (streakData.type === 'win' && streakData.streak > maxWins) {
            maxWins = streakData.streak;
          } else if (streakData.type === 'loss' && streakData.streak > maxLosses) {
            maxLosses = streakData.streak;
          }
          
          return {
            ...prev,
            totalProfit,
            profitableTrades: totalWins,
            losingTrades: totalLosses,
            winRate: ((totalWins) / (prev.tradesExecuted || 1)) * 100,
            currentStreak: streakData.streak,
            streakType: streakData.type,
            streakMultiplier: streakData.multiplier,
            maxConsecutiveWins: maxWins,
            maxConsecutiveLosses: maxLosses
          };
        });
      }
    }, 500);

    return () => clearInterval(interval);
  }, [activeTrades, currentPrices]);

  const calculateStreak = () => {
    const lastTrades = recentTradesRef.current.slice(-10);
    if (lastTrades.length === 0) return { streak: 0, type: 'none', multiplier: 1.0 };
    
    let currentStreak = 0;
    let streakType = 'none';
    let multiplier = 1.0;
    
    let consecutiveWins = 0;
    let consecutiveLosses = 0;
    
    for (let i = lastTrades.length - 1; i >= 0; i--) {
      if (lastTrades[i]) {
        if (lastTrades[i].isWin) {
          consecutiveWins++;
          consecutiveLosses = 0;
        } else {
          consecutiveLosses++;
          consecutiveWins = 0;
        }
      }
    }
    
    if (consecutiveWins >= 3) {
      currentStreak = consecutiveWins;
      streakType = 'win';
      multiplier = 1 + (consecutiveWins - 3) * 0.1;
    } else if (consecutiveLosses >= 3) {
      currentStreak = consecutiveLosses;
      streakType = 'loss';
      multiplier = Math.max(0.5, 1 - (consecutiveLosses - 3) * 0.1);
    }
    
    return { streak: currentStreak, type: streakType, multiplier };
  };

  const checkCurrencyExposure = (newPair) => {
    const currencyMap = {
      'EUR': { base: ['EURUSD', 'EURGBP', 'EURJPY', 'EURCHF'], quote: ['GBPEUR', 'JPYEUR', 'CHFEUR'] },
      'GBP': { base: ['GBPUSD', 'GBPJPY', 'GBPCHF'], quote: ['EURUSD', 'AUDUSD', 'NZDUSD'] },
      'USD': { base: ['USDJPY', 'USDCHF', 'USDCAD'], quote: ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD'] },
      'JPY': { base: ['USDJPY', 'EURJPY', 'GBPJPY', 'CHFJPY'], quote: ['USDCHF'] },
      'AUD': { base: ['AUDUSD', 'AUDJPY'], quote: ['EURUSD'] },
      'CAD': { base: ['USDCAD', 'CADCHF'], quote: ['USDJPY'] },
      'CHF': { base: ['USDCHF', 'AUDCHF', 'CADCHF'], quote: ['USDCAD'] }
    };
    
    const getBaseCurrency = (pair) => pair.substring(0, 3).toUpperCase();
    const getQuoteCurrency = (pair) => pair.substring(3, 6).toUpperCase();
    
    const newBase = getBaseCurrency(newPair);
    const newQuote = getQuoteCurrency(newPair);
    
    let exposureCount = 0;
    const exposedCurrencies = new Set();
    
    activeTrades.forEach(trade => {
      const tradeBase = getBaseCurrency(trade.pair);
      const tradeQuote = getQuoteCurrency(trade.pair);
      
      if (tradeBase === newBase || tradeBase === newQuote) {
        exposureCount++;
        exposedCurrencies.add(tradeBase);
      }
      if (tradeQuote === newBase || tradeQuote === newQuote) {
        exposureCount++;
        exposedCurrencies.add(tradeQuote);
      }
    });
    
    return {
      safe: exposureCount <= 2,
      exposureCount,
      exposedCurrencies: Array.from(exposedCurrencies),
      warning: exposureCount > 1 ? `⚠️ High exposure to ${Array.from(exposedCurrencies).join(',')}` : ''
    };
  };

  const calculateDynamicPositionSize = (entryPrice, stopLoss, atr) => {
    if (!settings.useDynamicPositionSizing) {
      return Math.max(settings.minOrderSize, Math.min(settings.maxOrderSize, settings.orderSize));
    }
    
    const riskAmount = (settings.accountEquity * settings.riskPercentage) / 100;
    const slDistance = Math.abs(stopLoss - entryPrice);
    
    if (slDistance === 0) {
      return Math.max(settings.minOrderSize, Math.min(settings.maxOrderSize, settings.orderSize));
    }
    
    const positionSize = riskAmount / slDistance;
    const streakData = calculateStreak();
    const streakAdjustedSize = positionSize * streakData.multiplier;
    const finalSize = Math.max(settings.minOrderSize, Math.min(settings.maxOrderSize, Math.floor(streakAdjustedSize)));
    
    const riskInDollars = finalSize * slDistance;
    const riskPercent = (riskInDollars / settings.accountEquity) * 100;
    
    let streakInfo = '';
    if (streakData.streak > 0) {
      streakInfo = ` | Streak: ${streakData.streak} ${streakData.type}s (${(streakData.multiplier * 100).toFixed(0)}%)`;
    }
    
    console.log(`💰 [Position Sizing] Account: $${settings.accountEquity} | Risk: ${settings.riskPercentage}% ($${riskAmount.toFixed(2)}) | SL Distance: ${(slDistance * 10000).toFixed(1)}p | Position Size: ${finalSize} | Actual Risk: ${riskPercent.toFixed(2)}%${streakInfo}`);
    
    return finalSize;
  };

  const executeForexTrade = async (signal, pair = null) => {
    try {
      const targetPair = pair || signal.pair || selectedPairs[0];
      console.log('🎯 [ForexTradingPanel] executeForexTrade called with signal:', signal, 'pair:', targetPair);
      const tradeId = `${targetPair}_${Date.now()}`;
      
      console.log(`🎯 [ForexTradingPanel] Executing ${signal.direction.toUpperCase()} signal`);
      
      if (!signal.direction) {
        console.error('❌ [ForexTradingPanel] Signal has no direction property!', signal);
        throw new Error('Signal missing direction property');
      }
      
      const exposureCheck = checkCurrencyExposure(targetPair);
      if (exposureCheck.warning) {
        console.warn(exposureCheck.warning);
      }
      if (!exposureCheck.safe) {
        console.log(`⚠️ [ForexTradingPanel] Restricted trade due to currency exposure: ${exposureCheck.exposureCount} active exposures`);
      }
      
      const forexSymbol = targetPair.includes('/') 
        ? targetPair 
        : `${targetPair.substring(0, 3)}/${targetPair.substring(3)}`;
      
      console.log(`📝 [ForexTradingPanel] Converted symbol: ${targetPair} -> ${forexSymbol}`);
      
      const botSignal = {
        symbol: forexSymbol,
        direction: signal.direction.toLowerCase(),
        confidence: signal.confidence || settings.confidenceThreshold,
        durationSeconds: signal.durationSeconds || 60,
        expiresAt: new Date(Date.now() + (signal.durationSeconds || 60) * 1000).toISOString(),
        accountType: 'demo',
        timestamp: new Date().toISOString(),
        source: 'forex_trading_panel',
        signalType: signal.type,
        trigger: signal.trigger,
        reasoning: signal.reasoning
      };

      console.log('📡 [ForexTradingPanel] About to dispatch event:', botSignal);
      
      let quote = null;
      try {
        const quoteResponse = await marketDataRef.current.getQuote(targetPair);
        if (quoteResponse) {
          quote = quoteResponse;
          console.log(`💱 [ForexTradingPanel] Quote received: bid=${quote.bid.toFixed(5)}, ask=${quote.ask.toFixed(5)}, spread=${(quote.spread * 10000).toFixed(1)}pips`);
        }
      } catch (quoteError) {
        console.warn(`⚠️ [ForexTradingPanel] Failed to fetch quote for ${targetPair}:`, quoteError.message);
      }
      
      const event = new CustomEvent('iqcent-signal', {
        detail: botSignal
      });
      window.dispatchEvent(event);
      console.log('✅ [ForexTradingPanel] Signal event dispatched to window');

      let entryPrice = signal.priceAtSignal || currentPrices[targetPair] || 0;
      let slippageAmount = 0;
      
      if (quote) {
        const isLargePairSpread = quote.spread > 0.00015;
        const slippageRatio = isLargePairSpread ? 1.5 : 1.0;
        slippageAmount = quote.spread * slippageRatio;
        
        if (signal.direction.toUpperCase() === 'BUY') {
          entryPrice = quote.ask + slippageAmount;
          console.log(`   📊 BUY entry: ask(${quote.ask.toFixed(5)}) + slippage(${slippageAmount.toFixed(6)}) = ${entryPrice.toFixed(5)}`);
        } else {
          entryPrice = quote.bid - slippageAmount;
          console.log(`   📊 SELL entry: bid(${quote.bid.toFixed(5)}) - slippage(${slippageAmount.toFixed(6)}) = ${entryPrice.toFixed(5)}`);
        }
      }
      
      const atr = signal.atr || 0.0010;
      const slMultiplier = 1.5;
      const tpMultiplier = 1.0;
      
      let stopLoss, takeProfit;
      if (signal.direction.toUpperCase() === 'BUY') {
        stopLoss = entryPrice - (atr * slMultiplier);
        takeProfit = entryPrice + (atr * tpMultiplier);
      } else {
        stopLoss = entryPrice + (atr * slMultiplier);
        takeProfit = entryPrice - (atr * tpMultiplier);
      }
      
      const positionSize = calculateDynamicPositionSize(entryPrice, stopLoss, atr);
      
      const newTrade = {
        id: tradeId,
        pair: targetPair,
        direction: signal.direction,
        entryPrice: entryPrice,
        amount: positionSize,
        entryTime: new Date(),
        signal: signal.type,
        confidence: signal.confidence,
        status: 'open',
        stopLoss: stopLoss,
        takeProfit: takeProfit,
        atr: atr,
        slPips: Math.abs(stopLoss - entryPrice) / 0.0001,
        tpPips: Math.abs(takeProfit - entryPrice) / 0.0001,
        riskRewardRatio: Math.abs(takeProfit - entryPrice) / Math.abs(stopLoss - entryPrice),
        maxProfit: 0,
        maxDrawdown: 0,
        breakevenStop: null,
        breakevenTriggered: false
      };

      setActiveTrades(prev => [...prev, newTrade]);
      tradeHistoryRef.current.set(tradeId, newTrade);
      
      setStats(prev => ({
        ...prev,
        tradesExecuted: prev.tradesExecuted + 1,
        successfulSignals: prev.successfulSignals + 1
      }));

      console.log(`✅ Forex trade signal sent: ${targetPair} ${signal.direction}`);
    } catch (error) {
      console.error('Error executing trade:', error);
      setStats(prev => ({
        ...prev,
        failedSignals: prev.failedSignals + 1
      }));
    }
  };

  const closeTrade = useCallback((tradeId) => {
    const trade = activeTrades.find(t => t.id === tradeId);
    if (!trade) return;

    const currentPrice = currentPrices[trade.pair] || 0;
    const isBuy = trade.direction.toUpperCase() === 'BUY';
    const pnl = isBuy ? (currentPrice - trade.entryPrice) * trade.amount : (trade.entryPrice - currentPrice) * trade.amount;
    const pnlPercent = ((currentPrice - trade.entryPrice) / trade.entryPrice) * 100;
    const duration = Math.floor((Date.now() - trade.entryTime) / 1000);
    const isWin = pnl > 0;

    const spreadCostPips = settings.bidAskSpreadPips * 2;
    const slippageCostPips = settings.slippagePips;
    const totalCostPips = spreadCostPips + slippageCostPips;
    const totalCostInPrice = totalCostPips * 0.0001;
    
    let pnlAfterCosts;
    if (isBuy) {
      pnlAfterCosts = (currentPrice - trade.entryPrice - totalCostInPrice) * trade.amount;
    } else {
      pnlAfterCosts = (trade.entryPrice - currentPrice - totalCostInPrice) * trade.amount;
    }
    
    const closedTrade = {
      ...trade,
      exitPrice: currentPrice,
      pnl: pnlAfterCosts,
      pnlPercent,
      duration,
      isWin: pnlAfterCosts > 0,
      exitTime: new Date(),
      exitReason: 'MANUAL',
      status: 'closed'
    };
    
    recentTradesRef.current.push(closedTrade);
    if (recentTradesRef.current.length > 50) {
      recentTradesRef.current.shift();
    }

    setClosedTrades(prev => [closedTrade, ...prev].slice(0, 50));
    setActiveTrades(prev => prev.filter(t => t.id !== tradeId));

    const profitableTrades = closedTrades.filter(t => t.isWin).length + (closedTrade.isWin ? 1 : 0);
    const winRate = (profitableTrades / (stats.tradesExecuted || 1)) * 100;
    
    const streakData = calculateStreak();

    setStats(prev => ({
      ...prev,
      totalProfit: prev.totalProfit + pnlAfterCosts,
      profitableTrades: profitableTrades,
      losingTrades: stats.tradesExecuted - profitableTrades,
      winRate,
      currentStreak: streakData.streak,
      streakType: streakData.type,
      streakMultiplier: streakData.multiplier
    }));
  }, [activeTrades, closedTrades, currentPrices, stats.tradesExecuted]);

  const filteredPairs = (() => {
    const pairs = pairSearch
      ? availablePairs.filter(p => p.toUpperCase().includes(pairSearch.toUpperCase()))
      : availablePairs;
    
    const seen = new Set();
    return pairs.filter(p => {
      const upper = p.toUpperCase();
      if (seen.has(upper)) return false;
      seen.add(upper);
      return true;
    });
  })();

  // 🎯 Remove conflicting signals (opposite directions) for the same pair
  // Keep multiple signals of the SAME direction
  const removeConflictingSignals = (signals) => {
    const pairDirectionMap = {};
    const result = [];
    
    signals.forEach(signal => {
      const key = signal.pair || signal.symbol;
      
      if (!pairDirectionMap[key]) {
        pairDirectionMap[key] = signal.direction;
        result.push(signal);
      } else if (pairDirectionMap[key] === signal.direction) {
        result.push(signal);
      } else {
        const higher = signal.confidence > pairDirectionMap[`${key}_confidence`] ? signal.direction : pairDirectionMap[key];
        const lower = higher === signal.direction ? pairDirectionMap[key] : signal.direction;
        
        if (higher === signal.direction) {
          result.push(signal);
          pairDirectionMap[key] = signal.direction;
          console.log(`⚠️  Conflicting directions for ${key}: Removed ${lower.toUpperCase()}, kept ${signal.direction.toUpperCase()} (${(signal.confidence * 100).toFixed(0)}% conf)`);
        } else {
          console.log(`⚠️  Conflicting directions for ${key}: Kept ${pairDirectionMap[key].toUpperCase()}, discarded ${signal.direction.toUpperCase()} (${(signal.confidence * 100).toFixed(0)}% conf)`);
        }
      }
      pairDirectionMap[`${key}_confidence`] = signal.confidence;
    });
    
    return result;
  };

  // 🎯 Remove duplicate signals (same pair + direction)
  const removeDuplicateSignals = (signals) => {
    const seen = new Set();
    const result = [];
    
    signals.forEach(signal => {
      const key = `${signal.pair || signal.symbol}:${signal.direction}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push(signal);
      } else {
        console.log(`⚠️  Duplicate signal rejected: ${signal.pair || signal.symbol} ${signal.direction.toUpperCase()} (already in display)`);
      }
    });
    
    return result;
  };

  // 🎯 Filter signals for 1-minute scalp mode
  const isHighQualityScalpSignal = (signal) => {
    if (!settings.enableScalpMode) return true;
    
    const acceptedSignals = [
      'rsi_oversold', 'rsi_overbought',
      'stochastic_oversold', 'stochastic_overbought',
      'macd_bullish', 'macd_bearish',
      'pin_bar', 'engulfing',
      'volume_surge', 'adx_breakout',
      'bollinger_lower', 'bollinger_upper',
      'momentum_uptrend',
      'trend_pullback_buy', 'trend_pullback_sell',
      'ema_cross_buy', 'ema_cross_sell'
    ];
    
    const isAcceptedSignal = acceptedSignals.includes(signal.type);
    if (!isAcceptedSignal) {
      console.log(`⚠️ Signal filtered: Not in accepted signals list (type: ${signal.type})`);
      return false;
    }
    
    const confirmationCount = signal.confirmationCount || 0;
    const hasMAConvergence = signal.hasMAConvergence || signal.maConvergenceBoost > 0;
    const isMultiConfirmed = confirmationCount >= 2;
    const alignedWithTrend = signal.alignedWithTrend !== false;
    const counterTrend = signal.trendAlignment === 'counter_trend';
    const volumeQuality = signal.volumeContext || 'unknown';
    const finalConfidence = signal.adjustedConfidence || signal.confidence;
    const isReversalPattern = ['pin_bar', 'engulfing', 'bollinger_lower', 'bollinger_upper', 'adx_breakout'].includes(signal.type);
    
    if (counterTrend && confirmationCount < 2 && !isReversalPattern) {
      console.log(`⚠️ Signal filtered: Counter-trend ${signal.type} with insufficient confirmations (need 2+, have ${confirmationCount})`);
      return false;
    }
    
    // Tier 1: 2+ confirmations - requires only base confidence threshold
    if (isMultiConfirmed) {
      if (finalConfidence >= settings.confidenceThreshold) {
        const trendLabel = alignedWithTrend ? '(aligned)' : '(counter-trend)';
        console.log(`✅ Signal accepted: ${confirmationCount} conf ${signal.type} ${trendLabel} vol:${volumeQuality} (${(finalConfidence * 100).toFixed(0)}% conf)`);
        return true;
      } else {
        console.log(`⚠️ Signal filtered: ${confirmationCount} confirmations but weak (${(finalConfidence * 100).toFixed(0)}% < ${(settings.confidenceThreshold * 100).toFixed(0)}%)`);
        return false;
      }
    }
    
    // Tier 2: MA convergence + 1 confirmation + good confidence
    if (hasMAConvergence && confirmationCount >= 1 && finalConfidence >= 0.68) {
      console.log(`✅ Signal accepted: MA conv + ${confirmationCount} conf ${signal.type} vol:${volumeQuality} (${(finalConfidence * 100).toFixed(0)}% conf)`);
      return true;
    }
    
    // Tier 3: Single confirmation needs high confidence
    if (confirmationCount === 1 && finalConfidence >= 0.72) {
      console.log(`✅ Signal accepted: Single conf high-conf ${signal.type} vol:${volumeQuality} (${(finalConfidence * 100).toFixed(0)}% conf)`);
      return true;
    }
    
    // Tier 4: Isolated signals need high confidence (0.70+)
    if (confirmationCount === 0) {
      if (finalConfidence >= 0.70) {
        console.log(`✅ Signal accepted: Isolated high-conf ${signal.type} vol:${volumeQuality} (${(finalConfidence * 100).toFixed(0)}% conf)`);
        return true;
      } else {
        console.log(`⚠️ Signal filtered: Isolated weak ${signal.type} vol:${volumeQuality} (${(finalConfidence * 100).toFixed(0)}% < 70%, 0 conf)`);
        return false;
      }
    }
    
    return false;
  };



  const streakDisplay = stats.currentStreak > 0 ? `${stats.currentStreak} ${stats.streakType}${stats.streakType === 'win' ? 's' : ''}` : 'None';
  const streakMultiplierDisplay = stats.streakMultiplier !== 1.0 ? ` (${(stats.streakMultiplier * 100).toFixed(0)}%)` : '';
  
  const statsDisplay = {
    'Trades': stats.tradesExecuted,
    'Win Rate': `${stats.winRate.toFixed(1)}%`,
    'Profit': `$${stats.totalProfit.toFixed(2)}`,
    'Wins': stats.profitableTrades,
    'Losses': stats.losingTrades,
    'Streak': `${streakDisplay}${streakMultiplierDisplay}`,
    'Max Streak': `${Math.max(stats.maxConsecutiveWins, stats.maxConsecutiveLosses)}`
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: '#ffffff', margin: 0 }}>💱 FOREX TRADING PANEL</h2>
          <span style={styles.statusBadge}>
            {botStatus === 'connected' ? '🟢 CONNECTED' : botStatus === 'ready' ? '🟡 READY' : botStatus === 'error' ? '🔴 NO DATA' : '🔴 OFFLINE'}
          </span>
        </div>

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
          onMouseLeave={(e) => e.target.style.opacity = '0.9'}
        >
          ⚙️ Settings
        </button>
      </div>

      <div style={styles.controls}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }} data-pair-selector>
          <label style={{ fontSize: '13px', fontWeight: '500', color: '#94a3b8', whiteSpace: 'nowrap' }}>Pairs:</label>
          <div style={styles.pairSelector}>
            <button
              onClick={() => setShowPairSelector(!showPairSelector)}
              style={{
                ...styles.searchInput,
                width: 'auto',
                minWidth: '160px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <span>{selectedPairs.length === 0 ? 'None' : selectedPairs.length === 1 ? selectedPairs[0] : `${selectedPairs.length} pairs`}</span>
              <span style={{ fontSize: '10px' }}>▼</span>
            </button>

            {showPairSelector && (
              <div style={styles.pairDropdown}>
                <input
                  type="text"
                  placeholder="Search pairs..."
                  value={pairSearch}
                  onChange={(e) => setPairSearch(e.target.value.toUpperCase())}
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
                <div style={{ display: 'flex', gap: '8px', padding: '8px 12px', borderBottom: '1px solid rgba(71, 85, 105, 0.3)' }}>
                  <button
                    onClick={() => setSelectedPairs(availablePairs)}
                    style={{
                      flex: 1,
                      padding: '6px 8px',
                      fontSize: '11px',
                      background: 'rgba(34, 197, 94, 0.2)',
                      color: '#22c55e',
                      border: '1px solid rgba(34, 197, 94, 0.3)',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontWeight: '500'
                    }}
                  >
                    Select All
                  </button>
                  <button
                    onClick={() => setSelectedPairs([])}
                    style={{
                      flex: 1,
                      padding: '6px 8px',
                      fontSize: '11px',
                      background: 'rgba(239, 68, 68, 0.2)',
                      color: '#ef4444',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontWeight: '500'
                    }}
                  >
                    Clear All
                  </button>
                </div>
                {filteredPairs.slice(0, 20).map(pair => (
                  <label
                    key={pair}
                    style={{
                      ...styles.pairOption,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      cursor: 'pointer',
                      background: selectedPairs.includes(pair) ? 'rgba(59, 130, 246, 0.15)' : 'transparent',
                      color: selectedPairs.includes(pair) ? '#3b82f6' : '#cbd5e1',
                      fontWeight: selectedPairs.includes(pair) ? '600' : '400'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = selectedPairs.includes(pair) ? 'rgba(59, 130, 246, 0.15)' : 'transparent'}
                  >
                    <input
                      type="checkbox"
                      checked={selectedPairs.includes(pair)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedPairs(prev => [...prev, pair]);
                        } else {
                          setSelectedPairs(prev => prev.filter(p => p !== pair));
                        }
                      }}
                      style={{ cursor: 'pointer', width: '14px', height: '14px' }}
                    />
                    {pair}
                  </label>
                ))}
              </div>
            )}
          </div>
          <span style={styles.priceDisplay}>
            {selectedPairs.length > 0 
              ? selectedPairs.map(p => `${p}: ${(currentPrices[p] || 0).toFixed(4)}`).join(' | ')
              : 'No pairs selected'}
          </span>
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
          onMouseLeave={(e) => e.target.style.opacity = '0.85'}
        >
          {isRunning ? '⏹ Stop' : '▶ Start'}
        </button>
      </div>

      {showSettings && (
        <div style={styles.settingsPanel}>
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#cbd5e1', fontSize: '13px', fontWeight: '600', cursor: 'pointer', marginBottom: '12px' }}>
              <input
                type="checkbox"
                checked={settings.enableScalpMode}
                onChange={(e) => setSettings(prev => ({ ...prev, enableScalpMode: e.target.checked }))}
                style={{ cursor: 'pointer', width: '16px', height: '16px' }}
              />
              🎯 1-Minute Scalp Mode
            </label>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Confidence Threshold</label>
              <input
                type="number"
                min="0.30"
                max="0.90"
                step="0.05"
                value={settings.confidenceThreshold}
                onChange={(e) => setSettings(prev => ({ ...prev, confidenceThreshold: parseFloat(e.target.value) }))}
                style={styles.numberInput}
              />
              <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>{(settings.confidenceThreshold * 100).toFixed(0)}%</span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Candle Confirmation</label>
              <input
                type="number"
                min="1"
                max="5"
                step="1"
                value={settings.candleConfirmationCount}
                onChange={(e) => setSettings(prev => ({ ...prev, candleConfirmationCount: parseInt(e.target.value) }))}
                style={styles.numberInput}
              />
              <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>{settings.candleConfirmationCount} candle{settings.candleConfirmationCount !== 1 ? 's' : ''}</span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Account Equity ($)</label>
              <input
                type="number"
                min="100"
                max="1000000"
                step="100"
                value={settings.accountEquity}
                onChange={(e) => setSettings(prev => ({ ...prev, accountEquity: parseFloat(e.target.value) }))}
                style={styles.numberInput}
              />
              <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>${settings.accountEquity.toFixed(0)}</span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Risk Per Trade (%)</label>
              <input
                type="number"
                min="0.1"
                max="10"
                step="0.1"
                value={settings.riskPercentage}
                onChange={(e) => setSettings(prev => ({ ...prev, riskPercentage: parseFloat(e.target.value) }))}
                style={styles.numberInput}
              />
              <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>{settings.riskPercentage.toFixed(1)}%</span>
            </div>


            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#cbd5e1', fontSize: '13px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={settings.useDynamicPositionSizing}
                  onChange={(e) => setSettings(prev => ({ ...prev, useDynamicPositionSizing: e.target.checked }))}
                  style={{ cursor: 'pointer' }}
                />
                📊 Dynamic Sizing
              </label>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Spread (pips)</label>
              <input
                type="number"
                min="0.5"
                max="10"
                step="0.5"
                value={settings.bidAskSpreadPips}
                onChange={(e) => setSettings(prev => ({ ...prev, bidAskSpreadPips: parseFloat(e.target.value) }))}
                style={styles.numberInput}
              />
              <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>{settings.bidAskSpreadPips}p</span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Slippage (pips)</label>
              <input
                type="number"
                min="0"
                max="5"
                step="0.5"
                value={settings.slippagePips}
                onChange={(e) => setSettings(prev => ({ ...prev, slippagePips: parseFloat(e.target.value) }))}
                style={styles.numberInput}
              />
              <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>{settings.slippagePips}p</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginTop: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Max Order Size</label>
              <input
                type="number"
                min="50"
                max="10000"
                step="50"
                value={settings.maxOrderSize}
                onChange={(e) => setSettings(prev => ({ ...prev, maxOrderSize: parseFloat(e.target.value) }))}
                style={styles.numberInput}
              />
              <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>{settings.maxOrderSize} units</span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>Min Order Size</label>
              <input
                type="number"
                min="10"
                max="500"
                step="10"
                value={settings.minOrderSize}
                onChange={(e) => setSettings(prev => ({ ...prev, minOrderSize: parseFloat(e.target.value) }))}
                style={styles.numberInput}
              />
              <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>{settings.minOrderSize} units</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#cbd5e1', fontSize: '13px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={settings.autoExecute}
                  onChange={(e) => setSettings(prev => ({ ...prev, autoExecute: e.target.checked }))}
                  style={{ cursor: 'pointer' }}
                />
                🤖 Auto Execute
              </label>
            </div>
          </div>


        </div>
      )}

      <div style={styles.statsPanel}>
        {Object.entries(statsDisplay).map(([key, value]) => (
          <div key={key} style={styles.statBox}>
            <div style={styles.statLabel}>{key}</div>
            <div style={{ ...styles.statValue, color: key === 'Profit' && parseFloat(stats.totalProfit) < 0 ? '#ef4444' : '#4ade80' }}>
              {value}
            </div>
          </div>
        ))}
      </div>

      <div style={styles.tabsContainer}>
        <div style={styles.tabs}>
          {['signals', 'trades', 'closed', 'history', 'status'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                ...styles.tab,
                ...(activeTab === tab ? styles.tabActive : {})
              }}
            >
              {tab === 'status' ? '📊 Status' : tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div style={styles.content}>
        {activeTab === 'signals' && (
          <div>
            {botStatus === 'error' ? (
              <div style={{ ...styles.emptyMessage, color: '#ef4444', padding: '20px', textAlign: 'center' }}>
                <p style={{ fontSize: '16px', fontWeight: 'bold' }}>❌ Backend Offline</p>
                <p style={{ fontSize: '13px', color: '#cbd5e1' }}>Start the backend server to receive real market data:</p>
                <code style={{ background: 'rgba(30, 41, 59, 0.8)', padding: '10px', borderRadius: '4px', display: 'block', marginTop: '10px', fontSize: '12px' }}>
                  cd backend && node server.js
                </code>
              </div>
            ) : signals.length === 0 ? (
              <p style={styles.emptyMessage}>No signals generated yet</p>
            ) : (
              signals.map((signal, idx) => (
                <div key={signal.id || idx} style={styles.signalCard}>
                  <div style={styles.signalHeader}>
                    <span style={styles.directionBadge(signal.direction)}>
                      {signal.direction?.toUpperCase() || 'UNKNOWN'}
                    </span>
                    <span style={styles.signalType}>{signal.pair || 'N/A'}</span>
                    <span style={styles.signalType}>{signal.type || 'unknown'}</span>
                    <span style={styles.confidence}>Confidence: {(signal.confidence * 100).toFixed(0)}%</span>
                  </div>
                  <button
                    onClick={() => executeForexTrade(signal)}
                    style={{
                      ...styles.button,
                      marginTop: '8px',
                      width: '100%'
                    }}
                    onMouseEnter={(e) => e.target.style.opacity = '1'}
                    onMouseLeave={(e) => e.target.style.opacity = '0.9'}
                  >
                    Execute Trade
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'trades' && (
          <div>
            {activeTrades.length === 0 ? (
              <p style={styles.emptyMessage}>No active trades</p>
            ) : (
              activeTrades.map(trade => (
                <div key={trade.id} style={styles.tradeCard}>
                  <div style={styles.tradeInfo}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{
                        fontWeight: 'bold',
                        color: trade.direction === 'BUY' ? '#4ade80' : '#f87171'
                      }}>
                        {trade.direction}
                      </span>
                      <span style={{ color: '#94a3b8', fontSize: '13px' }}>{trade.pair}</span>
                      <span style={{
                        fontSize: '12px',
                        background: 'rgba(71, 85, 105, 0.3)',
                        padding: '4px 10px',
                        borderRadius: '4px',
                        color: '#cbd5e1'
                      }}>
                        {trade.signal}
                      </span>
                    </div>
                    <div style={{ fontSize: '13px', color: '#94a3b8', marginTop: '6px' }}>
                      Entry: ${trade.entryPrice.toFixed(4)} | Size: {trade.amount} | RRR: {(trade.riskRewardRatio || 0).toFixed(2)}:1
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                      SL: ${trade.stopLoss.toFixed(4)} ({(trade.slPips || 0).toFixed(1)}p) | TP: ${trade.takeProfit.toFixed(4)} ({(trade.tpPips || 0).toFixed(1)}p)
                    </div>
                  </div>
                  <button
                    onClick={() => closeTrade(trade.id)}
                    style={{
                      padding: '8px 16px',
                      background: '#f59e0b',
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
                    Close
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'closed' && (
          <div>
            {closedTrades.length === 0 ? (
              <p style={styles.emptyMessage}>No closed trades yet</p>
            ) : (
              closedTrades.map(trade => (
                <div
                  key={trade.id}
                  style={{
                    ...styles.tradeCard,
                    borderLeft: `4px solid ${trade.isWin ? '#22c55e' : '#ef4444'}`
                  }}
                >
                  <div style={styles.tradeInfo}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{
                        fontWeight: 'bold',
                        color: trade.direction === 'BUY' ? '#4ade80' : '#f87171'
                      }}>
                        {trade.direction}
                      </span>
                      <span style={{ color: '#94a3b8', fontSize: '13px' }}>{trade.pair}</span>
                      <span style={{
                        fontSize: '12px',
                        background: trade.isWin ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        padding: '4px 10px',
                        borderRadius: '4px',
                        color: trade.isWin ? '#4ade80' : '#f87171',
                        fontWeight: 'bold'
                      }}>
                        {trade.isWin ? '✓ WIN' : '✗ LOSS'}
                      </span>
                    </div>
                    <div style={{ fontSize: '13px', color: '#94a3b8', marginTop: '6px' }}>
                      Entry: ${trade.entryPrice.toFixed(4)} | Exit: ${trade.exitPrice.toFixed(4)} | {trade.exitReason}
                    </div>
                    <div style={{
                      fontSize: '13px',
                      color: trade.isWin ? '#4ade80' : '#f87171',
                      fontWeight: 'bold',
                      marginTop: '4px'
                    }}>
                      P&L: ${trade.pnl.toFixed(2)} ({trade.pnlPercent.toFixed(2)}%)
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                      Duration: {trade.duration}s | SL: ${trade.stopLoss?.toFixed(4) || 'N/A'} | TP: ${trade.takeProfit?.toFixed(4) || 'N/A'}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div>
            {signalHistory.length === 0 ? (
              <p style={styles.emptyMessage}>No signal history</p>
            ) : (
              signalHistory.map((signal, idx) => (
                <div key={signal.id || idx} style={styles.historyItem}>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>{new Date(signal.timestamp).toLocaleTimeString()}</span>
                  <span style={{
                    backgroundColor: signal.direction?.toUpperCase() === 'BUY' ? '#22c55e' : '#ef4444',
                    color: 'white',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    fontWeight: '600',
                    fontSize: '12px'
                  }}>
                    {signal.direction?.toUpperCase() || 'UNKNOWN'}
                  </span>
                  <span style={{ color: '#cbd5e1', fontSize: '12px' }}>{signal.pair || 'N/A'}</span>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>{signal.type || 'unknown'}</span>
                  <span style={{ fontSize: '11px', color: signal.confidence >= 0.75 ? '#4ade80' : '#fbbf24' }}>
                    {(signal.confidence * 100).toFixed(0)}%
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'status' && (
          <div>
            <div style={{ background: 'rgba(30, 41, 59, 0.4)', borderRadius: '8px', padding: '16px' }}>
              <h4 style={{ color: '#cbd5e1', fontSize: '13px', fontWeight: '600', marginBottom: '12px' }}>📊 Panel Status</h4>
              <div style={{ color: '#cbd5e1', fontSize: '13px' }}>
                <p>Active Pairs: {selectedPairs.length}</p>
                <p>Active Trades: {activeTrades.length}</p>
                <p>Bot Status: {botStatus}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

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

const contentStyle = {
  padding: '20px',
  maxHeight: '400px',
  overflowY: 'auto',
  background: 'rgba(15, 23, 42, 0.6)'
};

const tabsContainerStyle = {
  display: 'flex',
  borderBottom: '1px solid rgba(71, 85, 105, 0.25)',
  background: 'rgba(8, 15, 30, 0.4)'
};

const styles = {
  container: panelStyle,
  header: headerStyle,
  statusBadge: {
    padding: '6px 16px',
    borderRadius: '20px',
    fontSize: '13px',
    fontWeight: '600',
    background: 'rgba(34, 197, 94, 0.2)',
    color: '#4ade80'
  },
  controls: sectionStyle,
  pairSelector: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
    flex: 1,
    position: 'relative'
  },
  searchInput: {
    padding: '8px 12px',
    background: 'rgba(30, 41, 59, 0.8)',
    color: '#e2e8f0',
    border: '1px solid rgba(71, 85, 105, 0.4)',
    borderRadius: '8px',
    fontSize: '13px',
    minWidth: '140px'
  },
  pairDropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    background: 'rgba(15, 23, 42, 0.95)',
    border: '1px solid rgba(71, 85, 105, 0.5)',
    borderRadius: '8px',
    zIndex: 1000,
    maxHeight: '300px',
    overflowY: 'auto',
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)',
    marginTop: '4px'
  },
  pairOption: {
    padding: '10px 12px',
    cursor: 'pointer',
    borderBottom: '1px solid rgba(71, 85, 105, 0.2)',
    color: '#cbd5e1',
    fontSize: '12px',
    transition: 'all 0.15s ease'
  },
  priceDisplay: {
    fontSize: '18px',
    fontWeight: 'bold',
    color: '#4ade80',
    minWidth: '100px',
    textAlign: 'right'
  },
  button: {
    padding: '8px 16px',
    background: '#16a34a',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    opacity: 0.9
  },
  buttonRed: {
    padding: '8px 16px',
    background: '#dc2626',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    opacity: 0.9
  },
  settingsPanel: sectionStyle,
  settingRow: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
    marginBottom: '10px'
  },
  numberInput: {
    padding: '6px 8px',
    background: 'rgba(30, 41, 59, 0.8)',
    color: '#e2e8f0',
    border: '1px solid rgba(71, 85, 105, 0.3)',
    borderRadius: '6px',
    fontSize: '13px',
    width: '100px'
  },
  statsPanel: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
    gap: '12px',
    padding: '16px 20px',
    background: 'rgba(30, 41, 59, 0.3)',
    borderBottom: '1px solid rgba(71, 85, 105, 0.25)'
  },
  statBox: {
    background: 'rgba(30, 41, 59, 0.4)',
    border: '1px solid rgba(71, 85, 105, 0.3)',
    borderRadius: '8px',
    padding: '16px',
    textAlign: 'center'
  },
  statLabel: {
    color: '#94a3b8',
    fontSize: '13px'
  },
  statValue: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#4ade80',
    marginTop: '8px'
  },
  tabsContainer: tabsContainerStyle,
  tabs: {
    display: 'flex'
  },
  tab: {
    flex: 1,
    padding: '16px 20px',
    background: 'transparent',
    color: '#cbd5e1',
    border: 'none',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: '500',
    borderBottom: '2px solid transparent',
    transition: 'all 0.2s ease'
  },
  tabActive: {
    color: '#3b82f6',
    borderBottom: '2px solid #3b82f6'
  },
  content: contentStyle,
  signalCard: {
    background: 'rgba(30, 41, 59, 0.4)',
    border: '1px solid rgba(71, 85, 105, 0.3)',
    borderRadius: '8px',
    padding: '12px',
    marginBottom: '8px'
  },
  signalHeader: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
    marginBottom: '8px'
  },
  directionBadge: (direction) => ({
    color: 'white',
    padding: '4px 8px',
    borderRadius: '4px',
    fontWeight: 'bold',
    fontSize: '12px',
    background: direction === 'BUY' ? '#22c55e' : '#ef4444'
  }),
  signalType: {
    color: '#3b82f6',
    fontSize: '13px'
  },
  confidence: {
    marginLeft: 'auto',
    fontSize: '12px',
    color: '#94a3b8'
  },
  tradeCard: {
    background: 'rgba(30, 41, 59, 0.4)',
    border: '1px solid rgba(71, 85, 105, 0.3)',
    borderRadius: '8px',
    padding: '12px',
    marginBottom: '8px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  tradeInfo: {
    flex: 1,
    fontSize: '13px'
  },
  emptyMessage: {
    textAlign: 'center',
    color: '#64748b',
    padding: '40px 20px',
    fontSize: '13px'
  },
  historyItem: {
    display: 'flex',
    gap: '10px',
    padding: '8px 0',
    borderBottom: '1px solid rgba(71, 85, 105, 0.2)',
    fontSize: '12px',
    color: '#cbd5e1'
  },
  statusCard: {
    background: 'rgba(30, 41, 59, 0.4)',
    border: '1px solid rgba(71, 85, 105, 0.3)',
    borderRadius: '8px',
    padding: '12px',
    textAlign: 'center'
  },
  statusLabel: {
    fontSize: '11px',
    color: '#94a3b8',
    marginBottom: '6px'
  },
  statusValue: {
    fontSize: '24px',
    fontWeight: '700',
    color: '#4ade80'
  }
};

export default ForexTradingPanel;
