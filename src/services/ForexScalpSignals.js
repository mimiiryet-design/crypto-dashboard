import { MomentumTrendAnalysisService } from './MomentumTrendAnalysisService.js';
import { OpportunityDetectionService } from './OpportunityDetectionService.js';
import { OscillationDetectionService } from './OscillationDetectionService.js';

export class ForexScalpSignals {
  constructor(config = {}) {
    this.signals = [];
    this.debug = config.debug || true;
    this.maxSignalsPerType = config.maxSignalsPerType || 3;
    this.timeframe = config.timeframe || '1m';
    this.momentumTrendAnalyzer = new MomentumTrendAnalysisService({ debug: this.debug });
    this.opportunityDetector = new OpportunityDetectionService({ debug: this.debug });
    this.oscillationDetector = new OscillationDetectionService();
    this.signalMinIntervalMs = this.getSignalMinIntervalForTimeframe(this.timeframe);
    this.dynamicThrottleWindows = new Map();
    this.lastSignalTimes = new Map();
    this.consecutiveSignals = new Map();
    this.supportResistanceLevels = new Map();
    this.higherTimeframeTrend = new Map();
    this.signalPerformance = new Map();
    this.pairSignals = new Map();
    this.fibonacciLevels = new Map();
    this.pairCooldowns = new Map();
    this.pairCooldownMeta = new Map();
    this.signalTypeWinRates = new Map();
    this.disabledSignalTypes = new Map();
    this.signalCombinationPerformance = new Map();
    this.hourlyPerformance = new Map();
    this.liquidityPools = new Map();
    this.orderBlocks = new Map();
    this.lastCandleCloseTime = new Map();
    this.marketStructure = new Map();
    this.imbalanceZones = new Map();
    this.momentumAcceleration = new Map();
    this.correlationCoefficients = new Map();
    this.volumeDelta = new Map();
    this.patternSequences = new Map();
    this.patternSequencePerformance = new Map();
    this.equityCurve = [];
    this.consecutiveLosses = 0;
    this.tradingPaused = false;
    this.pausedUntil = 0;
    
    this.correlatedPairs = {
      'EURUSD': ['GBPUSD', 'AUDUSD', 'NZDUSD'],
      'GBPUSD': ['EURUSD', 'EURGBP'],
      'USDJPY': ['EURJPY', 'GBPJPY'],
      'AUDUSD': ['EURUSD', 'NZDUSD'],
      'NZDUSD': ['AUDUSD', 'EURUSD']
    };
    
    this.performanceStats = {
      signalsGenerated: 0,
      averageGenerationTime: 0,
      totalGenerationTime: 0,
      minGenerationTime: Infinity,
      maxGenerationTime: 0
    };

    this.thresholds = this.getThresholdsForTimeframe(this.timeframe);
    this.indicatorPeriods = this.getIndicatorPeriodsForTimeframe(this.timeframe);

    this.signalWeights = {
      rsi_oversold: 0.55,
      rsi_overbought: 0.55,
      stochastic_oversold: 0.52,
      stochastic_overbought: 0.52,
      macd_bullish: 0.58,
      macd_bearish: 0.58,
      bollinger_lower: 0.50,
      bollinger_upper: 0.50,
      pin_bar: 0.53,
      engulfing: 0.54,
      adx_breakout: 0.50,
      volume_surge: 0.50
    };

    this.marketRegime = {
      trend: 'unknown',
      strength: 0,
      volatility: 0,
      volume: 0,
      lastUpdate: Date.now()
    };
  }

  detectTimeframeFromData(priceData) {
    if (!priceData || priceData.length < 2) return '5m';
    
    const firstTime = priceData[0].time;
    const secondTime = priceData[1].time;
    const diffMs = secondTime - firstTime;
    
    if (diffMs === 60000) return '1m';
    if (diffMs === 300000) return '5m';
    if (diffMs === 900000) return '15m';
    if (diffMs === 3600000) return '1h';
    return '5m';
  }

  getThresholdsForTimeframe(timeframe) {
    if (timeframe === '1m') {
      return {
        rsiOversold: 30,
        rsiOverbought: 70,
        stochasticOversold: 25,
        stochasticOverbought: 75,
        macdSignalThreshold: 0.00001,
        bollingerBandRatio: 0.70,
        adxWeakTrend: 15,
        adxStrongTrend: 20,
        atrMultiplier: 1.5,
        atrPeriod: 10,
        volumeSurgeMultiplier: 1.5,
        pinBarWickRatio: 0.50,
        engulfingBodyRatio: 1.01
      };
    } else if (timeframe === '15m') {
      return {
        rsiOversold: 28,
        rsiOverbought: 72,
        stochasticOversold: 18,
        stochasticOverbought: 82,
        macdSignalThreshold: 0.00002,
        bollingerBandRatio: 0.85,
        adxWeakTrend: 19,
        adxStrongTrend: 24,
        atrMultiplier: 1.5,
        atrPeriod: 14,
        volumeSurgeMultiplier: 1.4,
        pinBarWickRatio: 0.58,
        engulfingBodyRatio: 1.04
      };
    }

    return {
      rsiOversold: 30,
      rsiOverbought: 70,
      stochasticOversold: 20,
      stochasticOverbought: 80,
      macdSignalThreshold: 0.00005,
      bollingerBandRatio: 0.90,
      adxWeakTrend: 20,
      adxStrongTrend: 25,
      atrMultiplier: 1.5,
      atrPeriod: 14,
      volumeSurgeMultiplier: 1.3,
      pinBarWickRatio: 0.60,
      engulfingBodyRatio: 1.05
    };
  }

  getIndicatorPeriodsForTimeframe(timeframe) {
    if (timeframe === '1m') {
      return {
        rsi: 3,
        stochastic: 5,
        macd: { fast: 8, slow: 17, signal: 6 },
        bollinger: 12,
        atr: 9,
        adx: 10
      };
    } else if (timeframe === '15m') {
      return {
        rsi: 10,
        stochastic: 11,
        macd: { fast: 10, slow: 21, signal: 8 },
        bollinger: 18,
        atr: 12,
        adx: 13
      };
    }

    return {
      rsi: 14,
      stochastic: 14,
      macd: { fast: 12, slow: 26, signal: 9 },
      bollinger: 20,
      atr: 14,
      adx: 14
    };
  }

  getSignalMinIntervalForTimeframe(timeframe) {
    if (timeframe === '1m') {
      return 3000;
    } else if (timeframe === '5m') {
      return 30000;
    } else if (timeframe === '15m') {
      return 60000;
    }
    return 60000;
  }

  getEffectiveThrottleWindow(symbol, priceData) {
    const baseThrottle = this.signalMinIntervalMs;
    const oscillationAnalysis = this.oscillationDetector.detectOscillation(priceData, symbol);
    
    this.dynamicThrottleWindows.set(symbol, {
      base: baseThrottle,
      oscillation: oscillationAnalysis.throttleWindow,
      effective: Math.min(baseThrottle, oscillationAnalysis.throttleWindow),
      isOscillating: oscillationAnalysis.isOscillating,
      oscillationStrength: oscillationAnalysis.oscillationStrength,
      recommendation: oscillationAnalysis.recommendation,
      timestamp: Date.now()
    });
    
    return Math.min(baseThrottle, oscillationAnalysis.throttleWindow);
  }

  cleanupExpiredData() {
    const now = Date.now();
    const maxAge = 600000;
    
    for (const [key, value] of this.consecutiveSignals) {
      if (now - value.lastTime > maxAge) this.consecutiveSignals.delete(key);
    }
    
    for (const [key, value] of this.dynamicThrottleWindows) {
      if (now - value.timestamp > maxAge) this.dynamicThrottleWindows.delete(key);
    }
    
    for (const [key, value] of this.lastSignalTimes) {
      if (now - value > maxAge) this.lastSignalTimes.delete(key);
    }
    
    for (const [key, signals] of this.pairSignals) {
      const recentSignals = signals.filter(s => (now - s.timestamp) < maxAge);
      if (recentSignals.length === 0) {
        this.pairSignals.delete(key);
      } else if (recentSignals.length < signals.length) {
        this.pairSignals.set(key, recentSignals);
      }
    }
    
    for (const [key, value] of this.pairCooldowns) {
      if (now - value > 120000) this.pairCooldowns.delete(key);
    }
  }

  deduplicateSignals(signals, symbol) {
    if (signals.length <= 1) return signals;
    
    const seen = new Set();
    const deduped = [];
    const now = Date.now();
    
    for (const signal of signals) {
      const signatureKey = `${symbol}_${signal.type}_${signal.direction}`;
      
      if (seen.has(signatureKey)) {
        continue;
      }
      
      const lastSignalOfSameDirection = this.pairSignals.get(symbol)?.find(s => 
        s.direction === signal.direction && (now - s.timestamp) < 30000
      );
      
      if (lastSignalOfSameDirection && (signal.type === 'rsi_oversold' || signal.type === 'rsi_overbought')) {
        continue;
      }
      
      seen.add(signatureKey);
      deduped.push(signal);
    }
    
    return deduped;
  }

  shouldEmitSignal(symbol) {
    const lastSignalTime = this.lastSignalTimes.get(symbol);
    const now = Date.now();
    
    if (!lastSignalTime) {
      this.lastSignalTimes.set(symbol, now);
      return true;
    }

    const throttleInfo = this.dynamicThrottleWindows.get(symbol);
    const effectiveThrottle = throttleInfo?.effective || this.signalMinIntervalMs;
    const timeSinceLastSignal = now - lastSignalTime;

    if (timeSinceLastSignal >= effectiveThrottle) {
      this.lastSignalTimes.set(symbol, now);
      return true;
    }

    return false;
  }

  getThrottleInfo(symbol) {
    return this.dynamicThrottleWindows.get(symbol) || {
      base: this.signalMinIntervalMs,
      oscillation: this.signalMinIntervalMs,
      effective: this.signalMinIntervalMs,
      isOscillating: false,
      oscillationStrength: 0,
      recommendation: 'trend_following_mode'
    };
  }

  generateAllSignals(priceData, symbol) {
    const startTime = performance.now();
    
    if (Math.random() < 0.1) {
      this.cleanupExpiredData();
    }
    
    const detectedTimeframe = this.detectTimeframeFromData(priceData);
    const minCandles = detectedTimeframe === '1m' ? 30 : 50;
    
    if (!priceData || priceData.length < minCandles) {
      return [];
    }

    if (detectedTimeframe !== this.timeframe) {
      console.log(`   📊 [ForexScalpSignals] Detected timeframe: ${detectedTimeframe} (was ${this.timeframe}), updating thresholds`);
      this.timeframe = detectedTimeframe;
      this.thresholds = this.getThresholdsForTimeframe(this.timeframe);
      this.indicatorPeriods = this.getIndicatorPeriodsForTimeframe(this.timeframe);
      this.signalMinIntervalMs = this.getSignalMinIntervalForTimeframe(this.timeframe);
    }

    const cooldownCheck = this.checkPairCooldown(symbol, null);
    if (cooldownCheck.onCooldown) {
      const meta = this.pairCooldownMeta.get(symbol);
      this.trackCooldownMomentum(symbol, priceData, meta?.lastDirection);
      const momentumStatus = cooldownCheck.momentumBuilding ? '🚀 building' : '⏸️  neutral';
      console.log(`   ⏱️  [Cooldown] ${symbol} (${(cooldownCheck.remainingMs / 1000).toFixed(0)}s left) ${momentumStatus}`);
    }

    const srLevels = this.detectSupportResistanceLevels(priceData, symbol);
    console.log(`   📍 [S/R] ${symbol}: Support [${srLevels.support.map(s => s.toFixed(5)).join(', ')}], Resistance [${srLevels.resistance.map(r => r.toFixed(5)).join(', ')}]`);

    const fibLevels = this.detectFibonacciLevels(priceData, symbol);
    console.log(`   📐 [Fibonacci] ${symbol}: 38.2%=${fibLevels.level_382.toFixed(5)}, 50%=${fibLevels.level_500.toFixed(5)}, 61.8%=${fibLevels.level_618.toFixed(5)}`);

    const volumeProfile = this.analyzeVolumeProfile(priceData);
    console.log(`   📊 [Volume Profile] High-volume nodes: [${volumeProfile.highVolumeNodes.map(n => n.toFixed(5)).join(', ')}]`);

    const supplyDemandZones = this.detectSupplyDemandZones(priceData, symbol);
    console.log(`   🎯 [Supply/Demand] Demand zones: ${supplyDemandZones.demand.length}, Supply zones: ${supplyDemandZones.supply.length}`);

    const smcData = this.detectSmartMoneyConcepts(priceData, symbol);
    console.log(`   💰 [Smart Money] Order Blocks: ${smcData.orderBlocks.length}, FVGs: ${smcData.fairValueGaps.length}, Liquidity Grabs: ${smcData.liquidityGrabs.length}`);

    const liquidityPools = this.detectLiquidityPools(priceData, symbol);
    console.log(`   🎱 [Liquidity Pools] Detected ${liquidityPools.pools.length} pools`);

    const volatilityBreakout = this.detectVolatilityBreakout(priceData, symbol);
    if (volatilityBreakout.isSqueeze) {
      console.log(`   🔥 [Volatility] BB Squeeze detected${volatilityBreakout.isBreakout ? ` - BREAKOUT ${volatilityBreakout.direction}` : ' - awaiting breakout'}`);
    }

    const marketStructure = this.detectMarketStructure(priceData, symbol);
    console.log(`   🏗️  [Market Structure] Swing Highs: ${marketStructure.swingHighs.length}, Swing Lows: ${marketStructure.swingLows.length}, BOS: ${marketStructure.lastBOS?.type || 'None'}, CHoCH: ${marketStructure.lastCHoCH?.type || 'None'}`);

    const imbalanceZones = this.detectImbalanceZones(priceData, symbol);
    console.log(`   ⚡ [Imbalance Zones] Detected ${imbalanceZones.zones.length} unfilled zones`);

    const momentumAccel = this.detectMomentumAcceleration(priceData, symbol);
    if (momentumAccel.isAccelerating) {
      console.log(`   🚀 [Momentum Accel] ${momentumAccel.direction} acceleration detected (strength: ${(momentumAccel.strength * 100).toFixed(0)}%)`);
    }

    const volumeDelta = this.calculateVolumeDelta(priceData, symbol);
    console.log(`   📊 [Volume Delta] Trend: ${volumeDelta.trend}, Cumulative: ${volumeDelta.cumulativeDelta.toFixed(0)}`);

    const patternSequence = this.detectCandlePatternSequence(priceData, null);
    if (patternSequence.hasSequence) {
      console.log(`   🔗 [Pattern Sequence] ${patternSequence.fullSequence}`);
    }

    const tradingPauseCheck = this.checkTradingPauseStatus();
    if (tradingPauseCheck.isPaused) {
      console.log(`   🛑 [Equity Curve] Trading PAUSED - ${tradingPauseCheck.reason} (${tradingPauseCheck.remainingMinutes} min remaining)`);
      return [];
    }

    const newsProximityCheck = this.checkHighImpactNewsProximity(symbol);
    if (newsProximityCheck.shouldBlock) {
      console.log(`   📰 [News] ${newsProximityCheck.reason} - BLOCKING all signals`);
      return [];
    }

    const marketConditionsCheck = this.shouldSkipDueToMarketConditions(priceData);
    if (marketConditionsCheck.shouldSkip) {
      console.log(`   🌊 [Market Conditions] ${marketConditionsCheck.reason} - Suggest ${marketConditionsCheck.suggestedTimeframe}`);
      return [];
    }

    const sessionTransition = this.isSessionTransition();
    if (sessionTransition.isTransition) {
      console.log(`   🚫 [Session Transition] ${sessionTransition.session} - SKIPPING signals (${sessionTransition.reason})`);
      return [];
    }

    const candleCloseCheck = this.shouldWaitForCandleClose(priceData, symbol);
    if (candleCloseCheck.shouldWait) {
      console.log(`   ⏳ [Candle Close] Waiting ${candleCloseCheck.secondsRemaining}s for candle close`);
      return [];
    }

    const pairCooldownCheck = this.checkPairCooldown(symbol, null);
    if (pairCooldownCheck.onCooldown) {
      console.log(`   🛑 [COOLDOWN GATE BLOCKING] ${symbol} on cooldown - ${(pairCooldownCheck.remainingMs / 1000).toFixed(1)}s remaining. Last signal: ${this.pairCooldowns.get(symbol)}`);
      return [];
    }
    console.log(`   ✅ [Cooldown OK] ${symbol} available (last: ${this.pairCooldowns.get(symbol) ? new Date(this.pairCooldowns.get(symbol)).toISOString() : 'never'})`);

    const sessionCheck = this.shouldSkipDueToSession();
    if (sessionCheck.shouldSkip) {
      console.log(`   ⏰ [Session] ${symbol}: SKIPPING - ${sessionCheck.reason}`);
      return [];
    }
    console.log(`   ⏰ [Session] ${sessionCheck.session} - ${sessionCheck.reason}`);

    const effectiveThrottle = this.getEffectiveThrottleWindow(symbol, priceData);
    const throttleInfo = this.getThrottleInfo(symbol);
    console.log(`   ⏱️  [Throttle] ${symbol}: ${throttleInfo.isOscillating ? '🌊 Oscillating' : '📈 Trending'} - Base: ${throttleInfo.base}ms, Osc: ${throttleInfo.oscillation}ms, Effective: ${effectiveThrottle}ms`);

    const signals = [];
    const trendInfo = this.analyzeTrend(priceData);
    const volumeContext = this.analyzeVolumeContext(priceData);
    
    // ⚡ Check market conditions before generating signals
    const volatilityInfo = this.analyzeVolatility(priceData);
    const marketConditions = this.getMarketConditions(priceData, trendInfo, volatilityInfo);
    
    if (this.timeframe === '1m') {
      const adaptiveThresholds = this.getAdaptiveThresholds(volatilityInfo);
      const sessionInfo = this.getTradingSession();
      
      const sessionAdjustedThresholds = {
        ...adaptiveThresholds,
        rsiOversold: adaptiveThresholds.rsiOversold + sessionInfo.thresholdAdjustment.rsi,
        rsiOverbought: adaptiveThresholds.rsiOverbought - sessionInfo.thresholdAdjustment.rsi,
        bollingerBandRatio: Math.max(0.60, Math.min(0.85, adaptiveThresholds.bollingerBandRatio + sessionInfo.thresholdAdjustment.bb))
      };
      
      this.thresholds = { ...this.thresholds, ...sessionAdjustedThresholds };
      console.log(`   🎯 [Adaptive] RSI: ${this.thresholds.rsiOversold}/${this.thresholds.rsiOverbought}, BB: ${(this.thresholds.bollingerBandRatio * 100).toFixed(0)}% (${sessionInfo.session})`);
    }
    
    // Log market conditions but don't skip - let filters handle it
    if (marketConditions.shouldSkipGeneration) {
      console.log(`   ⚠️  Market conditions: ${marketConditions.reason}`);
    }
    
    try {
      if (this.timeframe === '1m') {
        const rsiSignals = this.generateRSISignals(priceData, symbol);
        signals.push(...rsiSignals);
        if (rsiSignals.length === 0) console.log(`       RSI: 0 signals`);
        
        const stochSignals = this.generateStochasticSignals(priceData, symbol);
        signals.push(...stochSignals);
        if (stochSignals.length === 0) console.log(`       Stochastic: 0 signals`);
        
        const bollingerSignals = this.generateBollingerBandSignals(priceData, symbol);
        signals.push(...bollingerSignals);
        if (bollingerSignals.length === 0) console.log(`       Bollinger Bands: 0 signals`);
        
        const priceActionSignals = this.generatePriceActionSignals(priceData, symbol);
        signals.push(...priceActionSignals);
        if (priceActionSignals.length === 0) console.log(`       Price Action: 0 signals`);
      } else {
        const rsiSignals = this.generateRSISignals(priceData, symbol);
        signals.push(...rsiSignals);
        if (rsiSignals.length === 0) console.log(`       RSI: 0 signals`);
        
        const stochSignals = this.generateStochasticSignals(priceData, symbol);
        signals.push(...stochSignals);
        if (stochSignals.length === 0) console.log(`       Stochastic: 0 signals`);
        
        const macdSignals = this.generateMACDSignals(priceData, symbol);
        signals.push(...macdSignals);
        if (macdSignals.length === 0) console.log(`       MACD: 0 signals`);
        
        const bollingerSignals = this.generateBollingerBandSignals(priceData, symbol);
        signals.push(...bollingerSignals);
        if (bollingerSignals.length === 0) console.log(`       Bollinger Bands: 0 signals`);
        
        const priceActionSignals = this.generatePriceActionSignals(priceData, symbol);
        signals.push(...priceActionSignals);
        if (priceActionSignals.length === 0) console.log(`       Price Action: 0 signals`);
        
        const adxSignals = this.generateADXBreakoutSignals(priceData, symbol);
        signals.push(...adxSignals);
        if (adxSignals.length === 0) console.log(`       ADX: 0 signals`);
        
        const volumeSignals = this.generateVolumeSurgeSignals(priceData, symbol);
        signals.push(...volumeSignals);
        if (volumeSignals.length === 0) console.log(`       Volume: 0 signals`);
        
        const momentumBuySignals = this.generateMomentumBuySignals(priceData, symbol);
        signals.push(...momentumBuySignals);
        if (momentumBuySignals.length === 0) console.log(`       Momentum Buy: 0 signals`);
        
        const trendFollowingSignals = this.generateTrendFollowingSignals(priceData, symbol);
        signals.push(...trendFollowingSignals);
        if (trendFollowingSignals.length === 0) console.log(`       Trend Following: 0 signals`);
        
        const emaScalpSignals = this.generateEMAScalpSignals(priceData, symbol);
        signals.push(...emaScalpSignals);
        if (emaScalpSignals.length === 0) console.log(`       EMA Scalp: 0 signals`);
      }
    } catch (error) {
      console.error('Error generating forex scalp signals:', error);
    }

    const withConfirmations = this.addConfirmationCounts(signals);
    console.log(`[SIGNAL PIPELINE] Before filtering: ${withConfirmations.length} signals`, withConfirmations.map(s => `${s.type}:${s.direction}`).join(', '));
    
    let finalSignals;
    
    if (this.timeframe === '1m') {
      const signalsByDirection = withConfirmations.reduce((acc, s) => {
        acc[s.direction] = (acc[s.direction] || 0) + 1;
        return acc;
      }, {});
      
      const adxValue = trendInfo.adx || 0;
      const isStrongTrend = adxValue > 30;
      
      let filteredByTrend = withConfirmations;
      if (isStrongTrend) {
        filteredByTrend = withConfirmations.filter(s => {
          const isCounterTrend = (trendInfo.isUptrend && s.direction === 'SELL') || 
                                 (trendInfo.isDowntrend && s.direction === 'BUY');
          const isOscillator = ['rsi_oversold', 'rsi_overbought', 'stochastic_oversold', 'stochastic_overbought'].includes(s.type);
          
          if (isCounterTrend && isOscillator) {
            console.log(`   [TrendFilter] Removed ${s.type} ${s.direction} (counter-trend in ADX ${adxValue.toFixed(1)})`);
            return false;
          }
          return true;
        });
        console.log(`   [TrendFilter] Strong trend (ADX ${adxValue.toFixed(1)}): ${filteredByTrend.length}/${withConfirmations.length} signals`);
      }
      
      const newsCheck = this.checkNewsEventProximity();
      if (newsCheck.nearEvent) {
        console.log(`   📰 [News Filter] High-impact event in ${newsCheck.minutesUntil}min - SKIPPING signals`);
        return [];
      }

      const momentumDivergence = this.detectMomentumDivergence(priceData, symbol);
      const consecutivePattern = this.detectConsecutiveCandlePattern(priceData);
      const orderFlow = this.analyzeOrderFlowImbalance(priceData);
      
      console.log(`   📊 [Advanced] MomentumDiv: ${momentumDivergence.bullish ? 'Bullish' : (momentumDivergence.bearish ? 'Bearish' : 'None')}, Pattern: ${consecutivePattern.pattern || 'None'}, OrderFlow: ${orderFlow.imbalance}`);

      const filteredByAdaptive = filteredByTrend.filter(s => {
        if (!this.isSignalTypeEnabled(s.type)) {
          console.log(`   🚫 [Adaptive Filter] ${s.type} is disabled due to poor performance`);
          return false;
        }
        return true;
      });

      const signalTypes = filteredByAdaptive.map(sig => sig.type);
      const combinationBoost = this.getSignalCombinationBoost(signalTypes);
      const hourlyBoost = this.getHourlyPerformanceBoost();
      const equityCurveAdj = this.getEquityCurveAdjustment();
      const currentPrice = priceData[priceData.length - 1].close;

      finalSignals = filteredByAdaptive.map(s => {
        const multiSignalBoost = signalsByDirection[s.direction] >= 2 ? 0.08 : 0;
        
        const cooldownMeta = this.pairCooldownMeta.get(symbol);
        const cooldownMomentumBoost = (cooldownMeta?.momentumBuilding && cooldownMeta?.momentumStrength > 0.3) ? 
                                      Math.min(0.10, cooldownMeta.momentumStrength * 0.15) : 0;
        if (cooldownMomentumBoost > 0) {
          console.log(`   📈 [Cooldown Momentum] ${symbol} ${s.direction} momentum built during wait (+${(cooldownMomentumBoost * 100).toFixed(0)}%)`);
        }
        
        const consecutiveKey = `${symbol}_${s.direction}`;
        const lastConsecutive = this.consecutiveSignals.get(consecutiveKey) || { count: 0, lastTime: 0 };
        const timeSinceLast = Date.now() - lastConsecutive.lastTime;
        const isConsecutive = timeSinceLast < 60000;
        const consecutiveCount = isConsecutive ? lastConsecutive.count + 1 : 1;
        const consecutiveBoost = Math.min(0.10, consecutiveCount * 0.03);
        
        this.consecutiveSignals.set(consecutiveKey, { count: consecutiveCount, lastTime: Date.now() });
        
        const mtfCheck = this.checkMultiTimeframeAlignment(s, symbol, priceData);
        const mtfBoost = mtfCheck.boost;
        
        const perfBoost = this.getSignalPerformanceBoost(s.type);
        
        const correlationCheck = this.checkCorrelationAgreement(symbol, s.direction);
        const correlationBoost = correlationCheck.boost;

        const fibCheck = this.isNearFibonacciLevel(currentPrice, symbol);
        const fibBoost = fibCheck.isNear ? 0.07 : 0;

        const sdZoneCheck = this.isNearSupplyDemandZone(currentPrice, supplyDemandZones);
        const sdBoost = sdZoneCheck.isNear ? 0.06 : 0;

        const momentumDivBoost = (s.direction === 'BUY' && momentumDivergence.bullish) || 
                                 (s.direction === 'SELL' && momentumDivergence.bearish) ? 0.08 : 0;

        const consecutivePatternBoost = consecutivePattern.pattern && consecutivePattern.direction === s.direction ? 0.07 : 0;

        const orderFlowBoost = (s.direction === 'BUY' && orderFlow.imbalance === 'buy') || 
                               (s.direction === 'SELL' && orderFlow.imbalance === 'sell') ? 0.05 : 0;

        const confluenceZone = this.detectPriceActionConfluenceZones(currentPrice, symbol, volumeProfile, supplyDemandZones);
        const confluenceBoost = confluenceZone.boost;

        const smcCheck = this.isNearSmartMoneyConcept(currentPrice, smcData, s.direction);
        const smcBoost = smcCheck.isNear ? 0.09 : 0;

        const volatilityBreakoutBoost = (volatilityBreakout.isBreakout && volatilityBreakout.direction === s.direction) ? 
                                        0.12 * volatilityBreakout.strength : 0;

        const multiPairDiv = this.detectMultiPairDivergence(symbol, s.direction);
        const multiPairDivBoost = multiPairDiv.boost;

        const liquiditySweep = this.checkLiquiditySweep(priceData, liquidityPools, s.direction);
        const liquiditySweepBoost = liquiditySweep.swept ? 0.07 : 0;

        const marketStructureCheck = this.checkMarketStructureAlignment(s.direction, marketStructure);
        const marketStructureBoost = marketStructureCheck.boost;

        const imbalanceZoneCheck = this.checkImbalanceZoneFill(currentPrice, imbalanceZones, s.direction);
        const imbalanceZoneBoost = imbalanceZoneCheck.boost;

        const momentumAccelCheck = this.checkMomentumAccelerationAlignment(s.direction, momentumAccel);
        const momentumAccelBoost = momentumAccelCheck.boost;

        const volumeDeltaCheck = this.checkVolumeDeltaAlignment(s.direction, volumeDelta);
        const volumeDeltaBoost = volumeDeltaCheck.boost;

        const patternSeqBoost = this.getPatternSequenceBoost(patternSequence.sequence);
        const patternSequenceBoost = patternSeqBoost.boost;
        
        const totalBoosts = multiSignalBoost + consecutiveBoost + mtfBoost + perfBoost + 
                           correlationBoost + fibBoost + sdBoost + momentumDivBoost + consecutivePatternBoost + 
                           orderFlowBoost + confluenceBoost + smcBoost + volatilityBreakoutBoost + multiPairDivBoost + 
                           liquiditySweepBoost + combinationBoost + hourlyBoost + marketStructureBoost + 
                           imbalanceZoneBoost + momentumAccelBoost + volumeDeltaBoost + patternSequenceBoost + 
                           cooldownMomentumBoost;
        
        const rawConfidence = Math.min(0.50, s.confidence * 1.05 + totalBoosts * 0.5);
        const adjustedConfidence = rawConfidence * equityCurveAdj.confidenceMultiplier;
        const cappedConfidence = Math.min(0.95, adjustedConfidence);
        
        if (s.direction) {
          this.recordPairSignal(symbol, s.direction);
          this.setPairCooldown(symbol, s.direction);
        }

        const grading = this.gradeSignalStrength({
          ...s,
          confidence: cappedConfidence,
          multiSignalConfirmation: signalsByDirection[s.direction] >= 2,
          consecutiveSignalCount: consecutiveCount,
          multiTimeframeAligned: mtfCheck.aligned,
          correlationAgreement: correlationCheck.agrees,
          hasDivergence: momentumDivBoost > 0,
          nearSupportResistance: s.nearSupportResistance || false,
          nearVolumeNode: s.nearVolumeNode || false,
          confluenceZone: confluenceZone.isConfluence,
          smartMoneyConcept: smcCheck.isNear,
          volatilityBreakout: volatilityBreakout.isBreakout && volatilityBreakout.direction === s.direction,
          multiPairDivergence: multiPairDiv.hasMultiPairDivergence,
          liquiditySweep: liquiditySweep.swept,
          marketStructureBreak: marketStructureCheck.aligned,
          imbalanceZoneFill: imbalanceZoneCheck.inZone,
          momentumAcceleration: momentumAccelCheck.aligned,
          volumeDeltaAlignment: volumeDeltaCheck.aligned,
          patternSequence: patternSequence.hasSequence
        }, priceData, symbol);

        const riskReward = this.calculateDynamicRiskReward(priceData, s.direction, currentPrice, marketStructure);
        const positionSize = this.calculatePositionSize(riskReward, grading.grade);
        const stopLoss = this.calculateDynamicStopLoss(priceData, s.direction, currentPrice);
        
        return {
          ...s,
          confidence: cappedConfidence,
          multiSignalConfirmation: signalsByDirection[s.direction] >= 2,
          consecutiveSignalCount: consecutiveCount,
          multiTimeframeAligned: mtfCheck.aligned,
          mtfReason: mtfCheck.reason,
          correlationAgreement: correlationCheck.agrees,
          correlationCount: correlationCheck.count,
          nearFibonacci: fibCheck.isNear,
          fibonacciLevel: fibCheck.levelName,
          nearSupplyDemand: sdZoneCheck.isNear,
          supplyDemandType: sdZoneCheck.type,
          hasMomentumDivergence: momentumDivBoost > 0,
          consecutivePattern: consecutivePattern.pattern,
          orderFlowAlignment: orderFlowBoost > 0,
          signalGrade: grading.grade,
          signalScore: grading.score,
          suggestedStopLoss: stopLoss?.stopLoss,
          stopLossPips: stopLoss?.distancePips,
          confluenceZone: confluenceZone.isConfluence,
          confluenceFactors: confluenceZone.factors,
          confluenceScore: confluenceZone.score,
          smartMoneyConcept: smcCheck.isNear,
          smcType: smcCheck.type,
          smcStrength: smcCheck.strength,
          volatilityBreakout: volatilityBreakout.isBreakout,
          breakoutDirection: volatilityBreakout.direction,
          breakoutStrength: volatilityBreakout.strength,
          multiPairDivergence: multiPairDiv.hasMultiPairDivergence,
          divergentPairs: multiPairDiv.pairs,
          liquiditySweep: liquiditySweep.swept,
          liquiditySweepType: liquiditySweep.type,
          signalCombinationQuality: combinationBoost > 0 ? 'high' : (combinationBoost < 0 ? 'low' : 'neutral'),
          hourlyPerformance: hourlyBoost > 0 ? 'favorable' : (hourlyBoost < 0 ? 'unfavorable' : 'neutral'),
          marketStructureBreak: marketStructureCheck.aligned,
          marketStructureType: marketStructureCheck.type,
          imbalanceZoneFill: imbalanceZoneCheck.inZone,
          imbalanceZoneType: imbalanceZoneCheck.zoneType,
          momentumAcceleration: momentumAccelCheck.aligned,
          momentumAccelStrength: momentumAccel.strength,
          volumeDeltaTrend: volumeDelta.trend,
          volumeDeltaAlignment: volumeDeltaCheck.aligned,
          patternSequence: patternSequence.sequence,
          patternSequenceQuality: patternSeqBoost.quality,
          riskRewardRatio: riskReward?.riskRewardRatio,
          suggestedTakeProfit: riskReward?.takeProfit,
          takeProfitPips: riskReward?.takeProfitPips,
          meetsMinimumRR: riskReward?.meetsMinimum,
          positionSize: positionSize?.size,
          positionRiskPercent: positionSize?.riskPercent,
          equityCurveStatus: equityCurveAdj.reason,
          acceptanceLevel: 'accept_1m_fast_mode'
        };
      }).filter(s => s !== null);
      
      const minConfidenceFor1m = 0.70;
      finalSignals = finalSignals.filter(s => {
        if (s.confidence < minConfidenceFor1m) {
          console.log(`   ❌ [Confidence Gate] Filtered ${s.type} ${s.direction} (${(s.confidence * 100).toFixed(0)}% < ${(minConfidenceFor1m * 100).toFixed(0)}%)`);
          return false;
        }
        return true;
      });
      
      console.log(`[SIGNAL PIPELINE] 1-minute fast mode: ${finalSignals.length} signals after confidence gate (0.70+ required)`);
    } else {
      const momentumUptrendSignals = withConfirmations.filter(s => s.type === 'momentum_uptrend');
      const otherSignals = withConfirmations.filter(s => s.type !== 'momentum_uptrend');
      
      const indicators = this.extractCurrentIndicators(priceData);
      let momentumFiltered = this.applyMomentumTrendAnalysis(otherSignals, indicators, trendInfo, priceData);
      console.log(`[SIGNAL PIPELINE] After momentum analysis: ${momentumFiltered.length} signals`);
      
      momentumFiltered.push(...momentumUptrendSignals.map(s => ({
        ...s,
        acceptanceLevel: 'accept_momentum_uptrend'
      })));
      
      const oscillationInfo = this.momentumTrendAnalyzer.detectOscillationPattern(priceData);
      if (momentumFiltered.length === 0 && oscillationInfo.isOscillating) {
        const reversalSignals = withConfirmations.filter(s => 
          ['bollinger_lower', 'bollinger_upper', 'pin_bar', 'engulfing'].includes(s.type)
        );
        if (reversalSignals.length > 0) {
          console.log(`[BYPASS] Oscillating market - allowing ${reversalSignals.length} reversal signals`);
          momentumFiltered = reversalSignals.map(s => ({
            ...s,
            confidence: Math.max(s.confidence, 0.55),
            acceptanceLevel: 'accept_reversal_oscillating'
          }));
        }
      }
      
      const atrValues = this.calculateATR(priceData, 14);
      const momentumAnalysis = this.momentumTrendAnalyzer.analyzeMomentumStrength(indicators);
      const opportunityReport = this.opportunityDetector.getOpportunityReport(priceData, symbol, momentumAnalysis.score, atrValues);
      
      if (!opportunityReport.hasOpportunity) {
        console.log(`[OPPORTUNITY] ${symbol}: No opportunity (Score: ${opportunityReport.opportunityScore.toFixed(0)}/100) - ${opportunityReport.canFireReason}`);
        return [];
      }
      
      console.log(`[OPPORTUNITY] ${symbol}: ✅ OPPORTUNITY DETECTED (Score: ${opportunityReport.opportunityScore.toFixed(0)}/100)`);
      console.log(`  └─ Volume: ${opportunityReport.opportunity.volumeSpike.hasSpike}, Volatility: ${opportunityReport.opportunity.volatility.isExpanding}, Rejection: ${opportunityReport.opportunity.rejection.hasRejection}, Swing: ${opportunityReport.opportunity.swingStructure.newSwingHigh || opportunityReport.opportunity.swingStructure.newSwingLow}`);
      
      const withTrendAlignment = this.addTrendAlignment(momentumFiltered, trendInfo);
      const withVolumeWeighting = this.addVolumeWeighting(withTrendAlignment, volumeContext);
      finalSignals = this.applyMAConvergenceBoost(withVolumeWeighting, priceData);
    }
    
    const boostedSignals = finalSignals;
    
    if (boostedSignals.length > 0) {
      const direction = boostedSignals[0].direction;
      this.opportunityDetector.recordDirection(symbol, direction);
      this.opportunityDetector.recordSignal(symbol);
      console.log(`[OPPORTUNITY] Recording ${direction} signal for ${symbol}`);
    }

    const endTime = performance.now();
    const generationTime = endTime - startTime;
    this.updatePerformanceStats(generationTime);

    const sortedSignals = boostedSignals.sort((a, b) => b.confidence - a.confidence);
    
    if (!this.shouldEmitSignal(symbol)) {
      const throttleInfo = this.getThrottleInfo(symbol);
      console.log(`   ⏱️  [ThrottleBlock] ${symbol}: Signal throttled (${throttleInfo.recommendation})`);
      return [];
    }

    const deduplicatedSignals = this.deduplicateSignals(sortedSignals, symbol);
    
    if (deduplicatedSignals.length < sortedSignals.length) {
      console.log(`   🔄 [Dedup] Filtered ${sortedSignals.length - deduplicatedSignals.length} duplicate signal(s)`);
    }

    if (deduplicatedSignals.length > 0) {
      const firstSignal = deduplicatedSignals[0];
      if (firstSignal.direction && !this.pairCooldowns.get(symbol)) {
        console.log(`   ⚠️  [Force Cooldown] Setting cooldown for ${symbol} ${firstSignal.direction} before return`);
        this.setPairCooldown(symbol, firstSignal.direction);
      }
    }

    return deduplicatedSignals;
  }

  generateRSISignals(priceData, symbol) {
    const signals = [];
    const rsiPeriod = this.indicatorPeriods.rsi;
    const rsi = this.calculateRSI(priceData, rsiPeriod);
    
    if (rsi.length < 2) return signals;
    
    const currentRSI = rsi[rsi.length - 1];
    const previousRSI = rsi[rsi.length - 2];
    
    const bullishDivergence = this.detectRSIDivergence(priceData, rsi, 'bullish');
    const bearishDivergence = this.detectRSIDivergence(priceData, rsi, 'bearish');
    
    if (currentRSI < this.thresholds.rsiOversold) {
      const rsiStrength = Math.abs(currentRSI - this.thresholds.rsiOversold) / this.thresholds.rsiOversold;
      const baseConfidence = this.timeframe === '1m' ? 0.65 : 0.55;
      const divergenceBoost = bullishDivergence ? 0.10 : 0;
      
      const currentPrice = priceData[priceData.length - 1].close;
      const nearSupport = this.isNearSupportResistance(currentPrice, symbol, 'support');
      const srBoost = nearSupport.isNear ? 0.08 : 0;
      
      signals.push({
        type: 'rsi_oversold',
        direction: 'BUY',
        confidence: baseConfidence + rsiStrength * 0.20 + divergenceBoost + srBoost,
        symbol,
        indicator: 'RSI',
        value: currentRSI,
        hasDivergence: bullishDivergence,
        nearSupportResistance: nearSupport.isNear,
        srLevel: nearSupport.level,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    } else if (currentRSI > this.thresholds.rsiOverbought) {
      const rsiStrength = Math.abs(currentRSI - this.thresholds.rsiOverbought) / (100 - this.thresholds.rsiOverbought);
      const baseConfidence = this.timeframe === '1m' ? 0.65 : 0.55;
      const divergenceBoost = bearishDivergence ? 0.10 : 0;
      
      const currentPrice = priceData[priceData.length - 1].close;
      const nearResistance = this.isNearSupportResistance(currentPrice, symbol, 'resistance');
      const srBoost = nearResistance.isNear ? 0.08 : 0;
      
      signals.push({
        type: 'rsi_overbought',
        direction: 'SELL',
        confidence: baseConfidence + rsiStrength * 0.20 + divergenceBoost + srBoost,
        symbol,
        indicator: 'RSI',
        value: currentRSI,
        hasDivergence: bearishDivergence,
        nearSupportResistance: nearResistance.isNear,
        srLevel: nearResistance.level,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    } else if (currentRSI > 40 && currentRSI < 60) {
      console.log(`       RSI neutral: ${currentRSI.toFixed(1)} (need <${this.thresholds.rsiOversold} or >${this.thresholds.rsiOverbought})`);
    }
    
    return signals.slice(0, this.maxSignalsPerType);
  }

  generateStochasticSignals(priceData, symbol) {
    const signals = [];
    const stochPeriod = this.timeframe === '1m' ? 4 : 14;
    const stochSmooth = this.timeframe === '1m' ? 2 : 3;
    const { k, d } = this.calculateStochastic(priceData, stochPeriod, stochSmooth);
    
    if (k.length < 2 || d.length < 2) return signals;
    
    const currentK = k[k.length - 1];
    const currentD = d[d.length - 1];
    const previousK = k[k.length - 2];
    const previousD = d[d.length - 2];
    
    if (currentK < this.thresholds.stochasticOversold && currentD < this.thresholds.stochasticOversold) {
      const stochStrength = Math.abs(currentK - 20) / 20;
      const baseConfidence = this.timeframe === '1m' ? 0.60 : 0.52;
      signals.push({
        type: 'stochastic_oversold',
        direction: 'BUY',
        confidence: baseConfidence + stochStrength * 0.23,
        symbol,
        indicator: 'Stochastic',
        value: currentK,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    }
    
    if (currentK > this.thresholds.stochasticOverbought && currentD > this.thresholds.stochasticOverbought) {
      const stochStrength = Math.abs(currentK - 80) / 20;
      const baseConfidence = this.timeframe === '1m' ? 0.60 : 0.52;
      signals.push({
        type: 'stochastic_overbought',
        direction: 'SELL',
        confidence: baseConfidence + stochStrength * 0.23,
        symbol,
        indicator: 'Stochastic',
        value: currentK,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    }
    
    return signals.slice(0, this.maxSignalsPerType);
  }

  generateMACDSignals(priceData, symbol) {
    const signals = [];
    const { macd, signal, histogram } = this.calculateMACD(priceData, 12, 26, 9);
    
    if (macd.length < 2) return signals;
    
    const currentMACD = macd[macd.length - 1];
    const currentSignal = signal[signal.length - 1];
    const currentHistogram = histogram[histogram.length - 1];
    const previousHistogram = histogram.length >= 2 ? histogram[histogram.length - 2] : 0;
    
    // Check for histogram cross above signal (bullish)
    if (currentHistogram > 0) {
      const macdStrength = Math.min(1, Math.abs(currentHistogram) * 1000);
      signals.push({
        type: 'macd_bullish',
        direction: 'BUY',
        confidence: 0.58 + macdStrength * 0.25,
        symbol,
        indicator: 'MACD',
        value: currentHistogram,
        timestamp: Date.now(),
        timeframe: '5m'
      });
    }
    
    // Check for histogram cross below signal (bearish)
    if (currentHistogram < 0) {
      const macdStrength = Math.min(1, Math.abs(currentHistogram) * 1000);
      signals.push({
        type: 'macd_bearish',
        direction: 'SELL',
        confidence: 0.58 + macdStrength * 0.25,
        symbol,
        indicator: 'MACD',
        value: currentHistogram,
        timestamp: Date.now(),
        timeframe: '5m'
      });
    }
    
    return signals.slice(0, this.maxSignalsPerType);
  }

  generateBollingerBandSignals(priceData, symbol) {
    const signals = [];
    const bbPeriod = this.indicatorPeriods.bollinger;
    const { upper, middle, lower } = this.calculateBollingerBands(priceData, bbPeriod, 2);
    
    if (upper.length === 0) return signals;
    
    const currentPrice = priceData[priceData.length - 1].close;
    const currentUpper = upper[upper.length - 1];
    const currentLower = lower[lower.length - 1];
    const currentMiddle = middle[middle.length - 1];
    const bandWidth = currentUpper - currentLower;
    
    const distanceFromMiddle = ((currentPrice - currentMiddle) / bandWidth) * 100;
    
    const bandRatio = this.thresholds.bollingerBandRatio;
    const lowerThreshold = currentLower + (bandWidth * (1 - bandRatio));
    const upperThreshold = currentUpper - (bandWidth * (1 - bandRatio));
    
    const baseConfidence = this.timeframe === '1m' ? 0.65 : 0.50;
    
    const volumeProfile = this.analyzeVolumeProfile(priceData);
    
    if (currentPrice <= lowerThreshold) {
      const distanceToLower = currentPrice - currentLower;
      const distanceTotal = lowerThreshold - currentLower;
      const bbStrength = Math.max(0, 1 - (distanceToLower / distanceTotal));
      
      const volumeNodeCheck = this.isNearHighVolumeNode(currentPrice, volumeProfile);
      const volumeBoost = volumeNodeCheck.isNear ? 0.06 : 0;
      
      signals.push({
        type: 'bollinger_lower',
        direction: 'BUY',
        confidence: baseConfidence + bbStrength * 0.25 + volumeBoost,
        symbol,
        indicator: 'BollingerBands',
        value: currentPrice,
        nearVolumeNode: volumeNodeCheck.isNear,
        volumeNode: volumeNodeCheck.node,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    }
    
    if (currentPrice >= upperThreshold) {
      const distanceToUpper = currentUpper - currentPrice;
      const distanceTotal = currentUpper - upperThreshold;
      const bbStrength = Math.max(0, 1 - (distanceToUpper / distanceTotal));
      
      const volumeNodeCheck = this.isNearHighVolumeNode(currentPrice, volumeProfile);
      const volumeBoost = volumeNodeCheck.isNear ? 0.06 : 0;
      
      signals.push({
        type: 'bollinger_upper',
        direction: 'SELL',
        confidence: baseConfidence + bbStrength * 0.25 + volumeBoost,
        symbol,
        indicator: 'BollingerBands',
        value: currentPrice,
        nearVolumeNode: volumeNodeCheck.isNear,
        volumeNode: volumeNodeCheck.node,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    }
    
    return signals.slice(0, this.maxSignalsPerType);
  }

  generatePriceActionSignals(priceData, symbol) {
    const signals = [];
    
    if (priceData.length < 3) return signals;
    
    const current = priceData[priceData.length - 1];
    const previous = priceData[priceData.length - 2];
    const prior = priceData[priceData.length - 3];
    
    const pinBarData = this.detectPinBar(prior, previous, current);
    if (pinBarData) {
      const wickRatio = pinBarData.wickRatio;
      const baseConfidence = this.timeframe === '1m' ? 0.70 : 0.68;
      const confidence = baseConfidence + (wickRatio * 0.20);
      signals.push({
        type: 'pin_bar',
        direction: pinBarData.direction,
        confidence: Math.min(0.90, confidence),
        symbol,
        indicator: 'PriceAction',
        value: current.close,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    }
    
    const engulfingData = this.detectEngulfing(previous, current);
    if (engulfingData) {
      const bodyRatio = engulfingData.bodyRatio;
      const baseConfidence = this.timeframe === '1m' ? 0.72 : 0.70;
      const confidence = baseConfidence + (bodyRatio * 0.15);
      signals.push({
        type: 'engulfing',
        direction: engulfingData.direction,
        confidence: Math.min(0.87, confidence),
        symbol,
        indicator: 'PriceAction',
        value: current.close,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    }
    
    const dojiData = this.detectDoji(current);
    if (dojiData) {
      const trendContext = this.analyzeTrend(priceData.slice(-10));
      const direction = trendContext.isUptrend ? 'SELL' : (trendContext.isDowntrend ? 'BUY' : null);
      if (direction) {
        signals.push({
          type: 'doji',
          direction,
          confidence: this.timeframe === '1m' ? 0.62 : 0.58,
          symbol,
          indicator: 'PriceAction',
          value: current.close,
          timestamp: Date.now(),
          timeframe: this.timeframe
        });
      }
    }
    
    const hammerData = this.detectHammer(current, previous);
    if (hammerData) {
      signals.push({
        type: 'hammer',
        direction: 'BUY',
        confidence: this.timeframe === '1m' ? 0.68 : 0.64,
        symbol,
        indicator: 'PriceAction',
        value: current.close,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    }
    
    const shootingStarData = this.detectShootingStar(current, previous);
    if (shootingStarData) {
      signals.push({
        type: 'shooting_star',
        direction: 'SELL',
        confidence: this.timeframe === '1m' ? 0.68 : 0.64,
        symbol,
        indicator: 'PriceAction',
        value: current.close,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    }

    const rejectionSignal = this.analyzeCandleBodyWickRatio(current);
    if (rejectionSignal && this.timeframe === '1m') {
      signals.push({
        type: rejectionSignal.type,
        direction: rejectionSignal.direction,
        confidence: 0.66 + (rejectionSignal.strength * 0.15),
        symbol,
        indicator: 'PriceAction',
        value: current.close,
        wickStrength: rejectionSignal.strength,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    }
    
    return signals.slice(0, this.maxSignalsPerType);
  }

  generateADXBreakoutSignals(priceData, symbol) {
    const signals = [];
    const { adx, diPlus, diMinus } = this.calculateADX(priceData, 14);
    
    if (adx.length < 1) return signals;
    
    const currentADX = adx[adx.length - 1];
    
    if (currentADX > this.thresholds.adxStrongTrend) {
      const currentDIPlus = diPlus[diPlus.length - 1];
      const currentDIMinus = diMinus[diMinus.length - 1];
      const direction = currentDIPlus > currentDIMinus ? 'BUY' : 'SELL';
      const adxStrength = Math.min(1, (currentADX - 25) / 50);
      signals.push({
        type: 'adx_breakout',
        direction,
        confidence: 0.70 + adxStrength * 0.13,
        symbol,
        indicator: 'ADX',
        value: currentADX,
        timestamp: Date.now(),
        timeframe: '5m'
      });
    }
    
    return signals.slice(0, this.maxSignalsPerType);
  }

  generateVolumeSurgeSignals(priceData, symbol) {
    const signals = [];
    const volumes = priceData.map(c => c.volume || 0).filter(v => v > 0);
    
    if (volumes.length < 2) return signals;
    
    const avgVolume = volumes.slice(0, -1).reduce((a, b) => a + b, 0) / Math.max(1, volumes.length - 1);
    const currentVolume = volumes[volumes.length - 1];
    const volumeMultiplier = this.thresholds.volumeSurgeMultiplier || 1.3;
    
    if (avgVolume > 0 && currentVolume > avgVolume * volumeMultiplier) {
      const current = priceData[priceData.length - 1];
      const previous = priceData[priceData.length - 2];
      
      const direction = current.close > previous.close ? 'BUY' : 'SELL';
      const volStrength = Math.min(1, (currentVolume / avgVolume - volumeMultiplier) / 2);
      signals.push({
        type: 'volume_surge',
        direction,
        confidence: 0.68 + volStrength * 0.14,
        symbol,
        indicator: 'Volume',
        value: currentVolume,
        timestamp: Date.now(),
        timeframe: '5m'
      });
    }
    
    return signals.slice(0, this.maxSignalsPerType);
  }

  generateTrendFollowingSignals(priceData, symbol) {
    const signals = [];
    if (priceData.length < 50) return signals;
    
    const closes = priceData.map(c => c.close);
    const highs = priceData.map(c => c.high);
    const lows = priceData.map(c => c.low);
    const current = priceData[priceData.length - 1];
    
    const sma20 = this.calculateSMA(priceData.slice(-20), 20);
    const sma50 = priceData.length >= 50 ? this.calculateSMA(priceData.slice(-50), 50) : sma20;
    
    if (sma20.length === 0) return signals;
    
    const currentSMA20 = sma20[sma20.length - 1];
    const currentSMA50 = sma50[sma50.length - 1];
    const isUptrend = currentSMA20 > currentSMA50;
    const isDowntrend = currentSMA20 < currentSMA50;
    
    // Check trend strength with ADX
    const adx = this.calculateADX(priceData, 14);
    const currentADX = adx.adx.length > 0 ? adx.adx[adx.adx.length - 1] : 0;
    const isTrendStrong = currentADX > this.thresholds.adxWeakTrend;
    
    if (!isTrendStrong) {
      console.log(`   📈 [TrendFollowing] ${symbol}: ADX ${currentADX.toFixed(1)} too weak (need >${this.thresholds.adxWeakTrend})`);
      return signals;
    }
    
    if (isUptrend) {
      // Look at more candles for more reliable support
      const recentLows = lows.slice(-30);
      const supportLevel = Math.min(...recentLows);
      const priceDiffFromSupport = current.close - supportLevel;
      const distancePercent = (priceDiffFromSupport / supportLevel) * 100;
      
      // Fire signal when price is 0.5-2% above support (approaching but not yet there)
      // OR when already at support with momentum to bounce
      const isNearSupport = distancePercent <= 2 && distancePercent >= 0.01;
      const isPriceAboveSMA = current.close > currentSMA20 * 0.995; // Within 0.5% of SMA
      
      if (isNearSupport && isPriceAboveSMA) {
        const distanceBoost = Math.min(0.15, (2 - distancePercent) * 0.1); // Closer to support = more confidence
        signals.push({
          type: 'trend_pullback_buy',
          direction: 'BUY',
          confidence: Math.min(0.80, 0.65 + distanceBoost),
          symbol,
          indicator: 'TrendFollowing',
          value: current.close,
          supportLevel,
          distancePercent,
          timestamp: Date.now(),
          timeframe: this.timeframe
        });
      }
    }
    
    if (isDowntrend) {
      // Look at more candles for more reliable resistance
      const recentHighs = highs.slice(-30);
      const resistanceLevel = Math.max(...recentHighs);
      const priceDiffFromResistance = resistanceLevel - current.close;
      const distancePercent = (priceDiffFromResistance / resistanceLevel) * 100;
      
      // Fire signal when price is 0.5-2% below resistance (approaching but not yet there)
      // OR when already at resistance with momentum to reject
      const isNearResistance = distancePercent <= 2 && distancePercent >= 0.01;
      const isPriceBelowSMA = current.close < currentSMA20 * 1.005; // Within 0.5% of SMA
      
      if (isNearResistance && isPriceBelowSMA) {
        const distanceBoost = Math.min(0.15, (2 - distancePercent) * 0.1); // Closer to resistance = more confidence
        signals.push({
          type: 'trend_pullback_sell',
          direction: 'SELL',
          confidence: Math.min(0.80, 0.65 + distanceBoost),
          symbol,
          indicator: 'TrendFollowing',
          value: current.close,
          resistanceLevel,
          distancePercent,
          timestamp: Date.now(),
          timeframe: this.timeframe
        });
      }
    }
    
    return signals;
  }

  generateEMAScalpSignals(priceData, symbol) {
    const signals = [];
    if (priceData.length < 15) return signals;
    
    const ema5 = this.calculateEMA(priceData, 5);
    const ema12 = this.calculateEMA(priceData, 12);
    
    if (ema5.length < 2 || ema12.length < 2) return signals;
    
    const currentEMA5 = ema5[ema5.length - 1];
    const currentEMA12 = ema12[ema12.length - 1];
    const previousEMA5 = ema5[ema5.length - 2];
    const previousEMA12 = ema12[ema12.length - 2];
    
    if (previousEMA5 <= previousEMA12 && currentEMA5 > currentEMA12) {
      signals.push({
        type: 'ema_cross_buy',
        direction: 'BUY',
        confidence: 0.66,
        symbol,
        indicator: 'EMA_Cross',
        value: currentEMA5,
        timestamp: Date.now(),
        timeframe: '1m'
      });
    }
    
    if (previousEMA5 >= previousEMA12 && currentEMA5 < currentEMA12) {
      signals.push({
        type: 'ema_cross_sell',
        direction: 'SELL',
        confidence: 0.66,
        symbol,
        indicator: 'EMA_Cross',
        value: currentEMA5,
        timestamp: Date.now(),
        timeframe: '1m'
      });
    }
    
    return signals;
  }

  generateMomentumBuySignals(priceData, symbol) {
    const signals = [];
    if (priceData.length < 20) return signals;
    
    const closes = priceData.map(c => c.close);
    const current = priceData[priceData.length - 1];
    const previous = priceData[priceData.length - 2];
    
    const rsiPeriod = this.indicatorPeriods.rsi || 5;
    const rsi = this.calculateRSI(priceData, rsiPeriod);
    
    if (rsi.length < 2) return signals;
    
    const currentRSI = rsi[rsi.length - 1];
    const previousRSI = rsi[rsi.length - 2];
    
    const rsiGoingUp = currentRSI > previousRSI;
    const rsiAbove50 = currentRSI > 50;
    const priceGoingUp = current.close > previous.close;
    
    if (rsiGoingUp && rsiAbove50 && priceGoingUp && currentRSI < this.thresholds.rsiOverbought) {
      const momentum = (currentRSI - 50) / 50;
      signals.push({
        type: 'momentum_uptrend',
        direction: 'BUY',
        confidence: Math.min(0.70, 0.55 + momentum * 0.12),
        symbol,
        indicator: 'MomentumRSI',
        value: currentRSI,
        timestamp: Date.now(),
        timeframe: this.timeframe
      });
    }
    
    return signals;
  }

  calculateRSI(data, period = 14) {
    if (data.length < period + 1) return [];
    
    const closes = data.map(d => d.close);
    const rsi = [];
    let avgGain = 0;
    let avgLoss = 0;
    
    for (let i = 1; i <= period; i++) {
      const change = closes[i] - closes[i - 1];
      if (change >= 0) {
        avgGain += change;
      } else {
        avgLoss += Math.abs(change);
      }
    }
    
    avgGain /= period;
    avgLoss /= period;
    
    for (let i = period; i < closes.length; i++) {
      const change = closes[i] - closes[i - 1];
      const currentGain = change >= 0 ? change : 0;
      const currentLoss = change < 0 ? Math.abs(change) : 0;
      
      avgGain = (avgGain * (period - 1) + currentGain) / period;
      avgLoss = (avgLoss * (period - 1) + currentLoss) / period;
      
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      rsi.push(100 - (100 / (1 + rs)));
    }
    
    return rsi;
  }

  calculateStochastic(data, period = 14, smoothK = 3) {
    const closes = data.map(d => d.close);
    const highs = data.map(d => d.high);
    const lows = data.map(d => d.low);
    
    const k = [];
    const d = [];
    
    for (let i = period; i < closes.length; i++) {
      const sliceHigh = Math.max(...highs.slice(i - period, i + 1));
      const sliceLow = Math.min(...lows.slice(i - period, i + 1));
      const range = sliceHigh - sliceLow;
      const kValue = range !== 0 ? ((closes[i] - sliceLow) / range) * 100 : 50;
      k.push(kValue);
    }
    
    for (let i = smoothK - 1; i < k.length; i++) {
      const sum = k.slice(i - smoothK + 1, i + 1).reduce((a, b) => a + b, 0);
      d.push(sum / smoothK);
    }
    
    return { k, d };
  }

  calculateMACD(data, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
    const ema12 = this.calculateEMA(data, fastPeriod);
    const ema26 = this.calculateEMA(data, slowPeriod);
    
    const macd = [];
    for (let i = 0; i < Math.min(ema12.length, ema26.length); i++) {
      macd.push(ema12[i] - ema26[i]);
    }
    
    const signal = this.calculateEMA(macd.map(m => ({ close: m })), signalPeriod);
    const histogram = [];
    
    for (let i = 0; i < Math.min(macd.length, signal.length); i++) {
      histogram.push(macd[i] - signal[i]);
    }
    
    return { macd, signal, histogram };
  }

  calculateEMA(data, period) {
    const closes = data.map(d => d.close || d);
    const multiplier = 2 / (period + 1);
    const ema = [closes[0]];
    
    for (let i = 1; i < closes.length; i++) {
      ema.push((closes[i] - ema[i - 1]) * multiplier + ema[i - 1]);
    }
    
    return ema;
  }

  calculateSMA(data, period) {
    const closes = data.map(d => d.close);
    const sma = [];
    
    for (let i = period - 1; i < closes.length; i++) {
      const sum = closes.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      sma.push(sum / period);
    }
    
    return sma;
  }

  calculateWMA(data, period) {
    const closes = data.map(d => d.close);
    const wma = [];
    
    const weights = Array.from({ length: period }, (_, i) => i + 1);
    const weightSum = weights.reduce((a, b) => a + b, 0);
    
    for (let i = period - 1; i < closes.length; i++) {
      const slice = closes.slice(i - period + 1, i + 1);
      const weightedSum = slice.reduce((sum, val, idx) => sum + val * weights[idx], 0);
      wma.push(weightedSum / weightSum);
    }
    
    return wma;
  }

  calculateBollingerBands(data, period = 20, devMultiplier = 2) {
    const sma = this.calculateSMA(data, period);
    const closes = data.map(d => d.close);
    
    const upper = [];
    const middle = [];
    const lower = [];
    
    for (let i = period - 1; i < closes.length; i++) {
      const slice = closes.slice(i - period + 1, i + 1);
      const avg = slice.reduce((a, b) => a + b, 0) / period;
      const variance = slice.reduce((sum, val) => sum + Math.pow(val - avg, 2), 0) / period;
      const stdDev = Math.sqrt(variance);
      
      middle.push(avg);
      upper.push(avg + stdDev * devMultiplier);
      lower.push(avg - stdDev * devMultiplier);
    }
    
    return { upper, middle, lower };
  }

  calculateATR(data, period = 14) {
    const highs = data.map(d => d.high);
    const lows = data.map(d => d.low);
    const closes = data.map(d => d.close);
    
    const tr = [];
    
    for (let i = 1; i < highs.length; i++) {
      const trValue = Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      );
      tr.push(trValue);
    }
    
    const atr = [];
    for (let i = period - 1; i < tr.length; i++) {
      const avgTR = tr.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
      atr.push(avgTR);
    }
    
    return atr;
  }

  calculateADX(data, period = 14) {
    const highs = data.map(d => d.high);
    const lows = data.map(d => d.low);
    const closes = data.map(d => d.close);
    
    const plusDM = [];
    const minusDM = [];
    const tr = [];
    
    for (let i = 1; i < highs.length; i++) {
      const upMove = highs[i] - highs[i - 1];
      const downMove = lows[i - 1] - lows[i];
      
      plusDM.push(upMove > downMove && upMove > 0 ? upMove : 0);
      minusDM.push(downMove > upMove && downMove > 0 ? downMove : 0);
      
      const trValue = Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      );
      tr.push(trValue);
    }
    
    const adx = [];
    const diPlus = [];
    const diMinus = [];
    
    for (let i = period - 1; i < tr.length; i++) {
      const sumTR = tr.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      const sumPlusDM = plusDM.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      const sumMinusDM = minusDM.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      
      if (sumTR === 0) {
        adx.push(0);
        diPlus.push(0);
        diMinus.push(0);
        continue;
      }
      
      const plusDIValue = (sumPlusDM / sumTR) * 100;
      const minusDIValue = (sumMinusDM / sumTR) * 100;
      const diSum = plusDIValue + minusDIValue;
      const adxValue = diSum !== 0 ? Math.abs(plusDIValue - minusDIValue) / diSum * 100 : 0;
      
      adx.push(adxValue);
      diPlus.push(plusDIValue);
      diMinus.push(minusDIValue);
    }
    
    return { adx, diPlus, diMinus };
  }

  detectPinBar(prior, previous, current) {
    const bodyHeight = Math.abs(previous.close - previous.open);
    const totalHeight = previous.high - previous.low;
    const upperWick = previous.high - Math.max(previous.open, previous.close);
    const lowerWick = Math.min(previous.open, previous.close) - previous.low;
    
    if (bodyHeight === 0) return null;
    
    const topWickRatio = upperWick / totalHeight;
    const bottomWickRatio = lowerWick / totalHeight;
    
    if (topWickRatio > this.thresholds.pinBarWickRatio && bottomWickRatio < 0.1) {
      return { direction: 'SELL', wickRatio: topWickRatio };
    }
    
    if (bottomWickRatio > this.thresholds.pinBarWickRatio && topWickRatio < 0.1) {
      return { direction: 'BUY', wickRatio: bottomWickRatio };
    }
    
    return null;
  }

  detectEngulfing(previous, current) {
    const prevBody = Math.abs(previous.close - previous.open);
    const currBody = Math.abs(current.close - current.open);
    
    if (currBody <= prevBody * this.thresholds.engulfingBodyRatio) {
      return null;
    }
    
    const bodyRatio = currBody / prevBody;
    
    if (previous.close > previous.open && current.close > current.open) {
      if (current.close > previous.close && current.open < previous.open) {
        return { direction: 'BUY', bodyRatio };
      }
    }
    
    if (previous.close < previous.open && current.close < current.open) {
      if (current.close < previous.close && current.open > previous.open) {
        return { direction: 'SELL', bodyRatio };
      }
    }
    
    return null;
  }

  detectDoji(candle) {
    const body = Math.abs(candle.close - candle.open);
    const totalRange = candle.high - candle.low;
    
    if (totalRange === 0) return null;
    
    const bodyRatio = body / totalRange;
    
    if (bodyRatio < 0.1) {
      return { type: 'doji', bodyRatio };
    }
    
    return null;
  }

  detectHammer(current, previous) {
    const body = Math.abs(current.close - current.open);
    const totalRange = current.high - current.low;
    const lowerWick = Math.min(current.open, current.close) - current.low;
    const upperWick = current.high - Math.max(current.open, current.close);
    
    if (totalRange === 0) return null;
    
    const lowerWickRatio = lowerWick / totalRange;
    const upperWickRatio = upperWick / totalRange;
    const bodyRatio = body / totalRange;
    
    if (lowerWickRatio > 0.6 && upperWickRatio < 0.1 && bodyRatio < 0.3) {
      const isDowntrend = previous.close < previous.open;
      if (isDowntrend) {
        return { type: 'hammer', lowerWickRatio };
      }
    }
    
    return null;
  }

  detectShootingStar(current, previous) {
    const body = Math.abs(current.close - current.open);
    const totalRange = current.high - current.low;
    const lowerWick = Math.min(current.open, current.close) - current.low;
    const upperWick = current.high - Math.max(current.open, current.close);
    
    if (totalRange === 0) return null;
    
    const lowerWickRatio = lowerWick / totalRange;
    const upperWickRatio = upperWick / totalRange;
    const bodyRatio = body / totalRange;
    
    if (upperWickRatio > 0.6 && lowerWickRatio < 0.1 && bodyRatio < 0.3) {
      const isUptrend = previous.close > previous.open;
      if (isUptrend) {
        return { type: 'shooting_star', upperWickRatio };
      }
    }
    
    return null;
  }

  checkMAConvergence(priceData, period = 20, convergenceThreshold = 0.005) {
    const sma = this.calculateSMA(priceData, period);
    const ema = this.calculateEMA(priceData, period);
    const wma = this.calculateWMA(priceData, period);
    
    if (sma.length === 0 || ema.length === 0 || wma.length === 0) {
      return { converged: false, sma: 0, ema: 0, wma: 0, convergence: 0 };
    }
    
    const currentSMA = sma[sma.length - 1];
    const currentEMA = ema[ema.length - 1];
    const currentWMA = wma[wma.length - 1];
    
    const avg = (currentSMA + currentEMA + currentWMA) / 3;
    const smaDiff = Math.abs(currentSMA - avg) / avg;
    const emaDiff = Math.abs(currentEMA - avg) / avg;
    const wmaDiff = Math.abs(currentWMA - avg) / avg;
    
    const maxDiff = Math.max(smaDiff, emaDiff, wmaDiff);
    const converged = maxDiff < convergenceThreshold;
    
    return {
      converged,
      sma: currentSMA,
      ema: currentEMA,
      wma: currentWMA,
      convergence: 1 - maxDiff,
      maxDiff
    };
  }

  applyMAConvergenceBoost(signals, priceData) {
    const maStatus = this.checkMAConvergence(priceData, 20, 0.005);
    
    const enhancedSignals = signals.map(signal => ({
      ...signal,
      originalConfidence: signal.confidence,
      hasMAConvergence: maStatus.converged,
      maConvergenceValue: maStatus.convergence
    }));

    return this.applyMultiIndicatorConfirmation(enhancedSignals, maStatus);
  }

  applyMultiIndicatorConfirmation(signals, maStatus) {
    if (signals.length === 0) return [];

    // Group signals by direction (BUY/SELL)
    const buySignals = signals.filter(s => s.direction === 'BUY');
    const sellSignals = signals.filter(s => s.direction === 'SELL');

    // Process each direction group
    const processedBuySignals = this.applyConfirmationBoost(buySignals, maStatus);
    const processedSellSignals = this.applyConfirmationBoost(sellSignals, maStatus);

    // Combine and return
    const combined = [...processedBuySignals, ...processedSellSignals];
    return combined.sort((a, b) => b.confidence - a.confidence);
  }

  applyConfirmationBoost(signals, maStatus) {
    if (signals.length === 0) return [];

    // Classify signals by indicator family
    const families = {
      oscillator: [],      // RSI, Stochastic
      trend: [],           // MACD, ADX
      volatility: [],      // Bollinger Bands
      priceAction: [],     // Pin Bar, Engulfing
      volume: []           // Volume Surge
    };

    signals.forEach(signal => {
      const type = signal.type || '';
      if (type.includes('rsi') || type.includes('stochastic')) {
        families.oscillator.push(signal);
      } else if (type.includes('macd') || type.includes('adx')) {
        families.trend.push(signal);
      } else if (type.includes('bollinger')) {
        families.volatility.push(signal);
      } else if (type.includes('pin_bar') || type.includes('engulfing')) {
        families.priceAction.push(signal);
      } else if (type.includes('volume')) {
        families.volume.push(signal);
      }
    });

    // Count active families
    const activeFamilies = Object.values(families).filter(arr => arr.length > 0).length;

    // Process signals with confirmation boost
    return signals.map(signal => {
      let boost = 0;
      let confirmationCount = 0;
      let confirmationDetails = [];

      // Check if other families agree
      if (families.oscillator.length > 0 && signal.type && !signal.type.includes('rsi') && !signal.type.includes('stochastic')) {
        confirmationCount++;
        confirmationDetails.push('oscillator');
      }
      if (families.trend.length > 0 && signal.type && !signal.type.includes('macd') && !signal.type.includes('adx')) {
        confirmationCount++;
        confirmationDetails.push('trend');
      }
      if (families.volatility.length > 0 && signal.type && !signal.type.includes('bollinger')) {
        confirmationCount++;
        confirmationDetails.push('volatility');
      }
      if (families.priceAction.length > 0 && signal.type && !signal.type.includes('pin_bar') && !signal.type.includes('engulfing')) {
        confirmationCount++;
        confirmationDetails.push('priceAction');
      }
      if (families.volume.length > 0 && signal.type && !signal.type.includes('volume')) {
        confirmationCount++;
        confirmationDetails.push('volume');
      }

      // Calculate boost based on confirmations
      // 1 other family: +0.10 boost
      // 2 other families: +0.15 boost
      // 3+ other families: +0.20 boost
      if (confirmationCount >= 3) {
        boost = 0.20;
      } else if (confirmationCount === 2) {
        boost = 0.15;
      } else if (confirmationCount === 1) {
        boost = 0.10;
      }

      // MA convergence adds extra boost
      if (maStatus && maStatus.converged) {
        boost += 0.08;
      }

      const newConfidence = Math.min(0.95, signal.originalConfidence + boost);

      return {
        ...signal,
        confirmationCount,
        confirmationDetails,
        boost,
        maConvergenceBoost: maStatus?.converged ? 0.08 : 0,
        confidence: newConfidence,
        isMultiConfirmed: confirmationCount >= 1
      };
    });
  }

  analyzeVolumeContext(priceData) {
    const volumes = priceData.map(c => c.volume || 0).filter(v => v > 0);
    
    if (volumes.length < 10) {
      return {
        avgVolume: 0,
        currentVolume: volumes[volumes.length - 1] || 0,
        highVolumePercentile: 50,
        isAboveAverage: false,
        volumeQuality: 'unknown'
      };
    }
    
    const recentVolumes = volumes.slice(-20);
    const avgVolume = recentVolumes.reduce((a, b) => a + b, 0) / recentVolumes.length;
    const currentVolume = volumes[volumes.length - 1];
    const maxVolume = Math.max(...recentVolumes);
    const minVolume = Math.min(...recentVolumes);
    
    const volumePercentile = ((currentVolume - minVolume) / (maxVolume - minVolume)) * 100;
    const isAboveAverage = currentVolume > avgVolume;
    
    let volumeQuality = 'low';
    if (volumePercentile > 75) volumeQuality = 'high';
    else if (volumePercentile > 50) volumeQuality = 'medium';
    else if (volumePercentile > 25) volumeQuality = 'low-medium';
    
    return {
      avgVolume,
      currentVolume,
      highVolumePercentile: volumePercentile,
      isAboveAverage,
      volumeQuality,
      recentAvg: avgVolume
    };
  }

  addVolumeWeighting(signals, volumeContext) {
    return signals.map(signal => {
      let volumeBoost = 0;
      
      if (volumeContext.isAboveAverage) {
        if (volumeContext.volumeQuality === 'high') {
          volumeBoost = 0.05;
        } else if (volumeContext.volumeQuality === 'medium') {
          volumeBoost = 0.03;
        } else {
          volumeBoost = 0.01;
        }
      } else {
        volumeBoost = -0.03;
      }
      
      return {
        ...signal,
        volumeBoost,
        adjustedConfidence: Math.max(0.3, Math.min(1, (signal.adjustedConfidence || signal.confidence) + volumeBoost)),
        volumeContext: volumeContext.volumeQuality
      };
    });
  }

  analyzeTrend(priceData) {
    const { adx, diPlus, diMinus } = this.calculateADX(priceData, 14);
    const sma20 = this.calculateSMA(priceData, 20);
    const sma50 = this.calculateSMA(priceData, 50);
    
    const currentADX = adx.length > 0 ? adx[adx.length - 1] : 20;
    const currentDIPlus = diPlus.length > 0 ? diPlus[diPlus.length - 1] : 20;
    const currentDIMinus = diMinus.length > 0 ? diMinus[diMinus.length - 1] : 20;
    const currentPrice = priceData[priceData.length - 1].close;
    const sma20Value = sma20.length > 0 ? sma20[sma20.length - 1] : currentPrice;
    const sma50Value = sma50.length > 0 ? sma50[sma50.length - 1] : currentPrice;
    
    const isUptrend = currentDIPlus > currentDIMinus;
    const isDowntrend = currentDIMinus > currentDIPlus;
    const trendStrength = Math.min(1, Math.max(0, (currentADX - 20) / 30));
    
    return {
      isUptrend,
      isDowntrend,
      isNeutral: !isUptrend && !isDowntrend,
      strength: trendStrength,
      adx: currentADX,
      price: currentPrice,
      sma20: sma20Value,
      sma50: sma50Value
    };
  }

  addTrendAlignment(signals, trendInfo) {
    return signals.map(signal => {
      let alignedWithTrend = false;
      let alignment = 'neutral';
      
      if (trendInfo.isUptrend && signal.direction === 'BUY') {
        alignedWithTrend = true;
        alignment = 'aligned';
      } else if (trendInfo.isDowntrend && signal.direction === 'SELL') {
        alignedWithTrend = true;
        alignment = 'aligned';
      } else if (trendInfo.isNeutral) {
        alignedWithTrend = true;
        alignment = 'neutral_trend';
      } else {
        alignment = 'counter_trend';
      }
      
      const confidenceBoost = alignedWithTrend ? 0.03 : -0.05;
      
      return {
        ...signal,
        trendAlignment: alignment,
        alignedWithTrend,
        confidenceAdjustment: confidenceBoost,
        adjustedConfidence: Math.max(0.3, Math.min(1, signal.confidence + confidenceBoost))
      };
    });
  }

  filterCounterTrendOscillators(signals, trendInfo) {
    const isStrongTrend = Math.abs(trendInfo.adx || 0) > 25;
    const isOscillatorSignal = (type) => ['rsi_oversold', 'rsi_overbought', 'stochastic_oversold', 'stochastic_overbought'].includes(type);
    
    console.log(`[TrendFilter] ADX=${trendInfo.adx?.toFixed(2)}, StrongTrend=${isStrongTrend}, Up=${trendInfo.isUptrend}, Down=${trendInfo.isDowntrend}, Signals In=${signals.length}`);
    signals.forEach(s => console.log(`  - Signal: ${s.type} ${s.direction}`));
    
    if (!isStrongTrend) {
      console.log(`[TrendFilter] ✓ ADX < 25, allowing all signals`);
      return signals;
    }
    
    const filtered = signals.filter(signal => {
      const isOscillator = isOscillatorSignal(signal.type);
      console.log(`  [Check] ${signal.type} ${signal.direction} - Oscillator=${isOscillator}`);
      
      if (!isOscillator) {
        return true;
      }
      
      if (trendInfo.isDowntrend && signal.direction === 'BUY') {
        console.log(`[TrendFilter] ✗ Removing ${signal.type} BUY in downtrend`);
        return false;
      }
      
      if (trendInfo.isUptrend && signal.direction === 'SELL') {
        console.log(`[TrendFilter] ✗ Removing ${signal.type} SELL in uptrend`);
        return false;
      }
      
      return true;
    });
    
    console.log(`[TrendFilter] Signals Out=${filtered.length}`);
    return filtered;
  }

  extractCurrentIndicators(priceData) {
    const rsi = this.calculateRSI(priceData, 14);
    const stochastic = this.calculateStochastic(priceData, 14, 3);
    
    return {
      rsi: rsi.length > 0 ? rsi[rsi.length - 1] : null,
      stochastic: stochastic.k && stochastic.k.length > 0 ? {
        k: stochastic.k[stochastic.k.length - 1],
        d: stochastic.d[stochastic.d.length - 1]
      } : null
    };
  }

  applyMomentumTrendAnalysis(signals, indicators, trendInfo, priceData) {
    const { processed, summary } = this.momentumTrendAnalyzer.processSignals(signals, indicators, trendInfo, priceData);
    
    console.log(`[MomentumTrendFilter] Summary: ${summary.accepted}/${summary.totalSignals} accepted | Momentum: ${summary.momentumScore}, Oscillating: ${summary.isOscillating} (${summary.swingCount} swings), Consolidating: ${summary.isConsolidating}, Price Valid: ${summary.priceStructureValid}`);
    
    const filtered = processed.filter(signal => {
      const isAccepted = signal.acceptanceLevel !== 'reject';
      
      if (!isAccepted) {
        console.log(`  [Reject] ${signal.type} ${signal.direction} (${(signal.adjustedConfidence * 100).toFixed(0)}% conf): ${signal.reasoning}`);
      } else {
        const adjustment = signal.confidenceAdjustment !== 1.0 ? ` (${(signal.confidenceAdjustment * 100).toFixed(0)}% adj)` : '';
        console.log(`  [Accept] ${signal.type} ${signal.direction} (${(signal.adjustedConfidence * 100).toFixed(0)}% conf)${adjustment}`);
      }
      
      return isAccepted;
    });

    return filtered.map(signal => ({
      ...signal,
      adjustedConfidence: signal.adjustedConfidence,
      confidence: signal.adjustedConfidence
    }));
  }

  addConfirmationCounts(signals) {
    return signals.map(signal => {
      const sameDirectionSignals = signals.filter(s => 
        s.direction === signal.direction && 
        s.type !== signal.type
      );
      
      const confirmationCount = sameDirectionSignals.length;
      
      return {
        ...signal,
        confirmationCount,
        isMultiConfirmed: confirmationCount >= 2
      };
    });
  }

  updatePerformanceStats(generationTime) {
    this.performanceStats.signalsGenerated++;
    this.performanceStats.totalGenerationTime += generationTime;
    this.performanceStats.minGenerationTime = Math.min(this.performanceStats.minGenerationTime, generationTime);
    this.performanceStats.maxGenerationTime = Math.max(this.performanceStats.maxGenerationTime, generationTime);
    this.performanceStats.averageGenerationTime = this.performanceStats.totalGenerationTime / this.performanceStats.signalsGenerated;
  }

  analyzeVolatility(priceData) {
    const closes = priceData.map(c => c.close);
    const highs = priceData.map(c => c.high);
    const lows = priceData.map(c => c.low);
    
    const atr = this.calculateATR(priceData, 14);
    const currentATR = atr[atr.length - 1];
    const avgATR = atr.slice(-20).reduce((a, b) => a + b) / 20;
    
    const volatilityRatio = currentATR / avgATR;
    const isVolatilitySpike = volatilityRatio > 1.5;
    
    const stdDev = Math.sqrt(closes.slice(-20).reduce((sq, n, _, arr) => {
      const mean = arr.reduce((a, b) => a + b) / arr.length;
      return sq + Math.pow(n - mean, 2);
    }, 0) / 20);
    
    return {
      atr: currentATR,
      avgATR,
      volatilityRatio,
      isVolatilitySpike,
      stdDev
    };
  }

  getMarketConditions(priceData, trendInfo, volatilityInfo) {
    const closes = priceData.map(c => c.close);
    const volumes = priceData.map(c => c.volume);
    
    const sma20 = this.calculateSMA(closes, 20);
    const sma50 = this.calculateSMA(closes, 50);
    const currentPrice = closes[closes.length - 1];
    
    const adxValue = trendInfo.adx || 0;
    const trendStrength = Math.min(1, Math.max(0, (adxValue - 20) / 30));
    const inStrongTrend = adxValue > 25;
    const inConsolidation = adxValue < 20;
    
    const priceRange = Math.max(...closes.slice(-20)) - Math.min(...closes.slice(-20));
    const avgPrice = closes.slice(-20).reduce((a, b) => a + b) / 20;
    const rangePercent = (priceRange / avgPrice) * 100;
    const isConsolidating = rangePercent < 0.5;
    
    let shouldSkipGeneration = false;
    let reason = 'Normal conditions';
    
    if (volatilityInfo.isVolatilitySpike) {
      shouldSkipGeneration = true;
      reason = `Volatility spike (ATR ${volatilityInfo.volatilityRatio.toFixed(2)}x avg)`;
    }
    
    return {
      shouldSkipGeneration,
      reason,
      inStrongTrend,
      inConsolidation,
      volatilityRatio: volatilityInfo.volatilityRatio,
      trendStrength
    };
  }

  detectRSIDivergence(priceData, rsi, type = 'bullish') {
    if (priceData.length < 10 || rsi.length < 10) return false;
    
    const recentPrices = priceData.slice(-10).map(c => c.close);
    const recentRSI = rsi.slice(-10);
    
    if (type === 'bullish') {
      const priceLowest = Math.min(...recentPrices.slice(-5));
      const priceLowestIdx = recentPrices.slice(-5).indexOf(priceLowest);
      const rsiLowest = Math.min(...recentRSI.slice(-5));
      const rsiLowestIdx = recentRSI.slice(-5).indexOf(rsiLowest);
      
      return priceLowestIdx < rsiLowestIdx && recentPrices[recentPrices.length - 1] < recentPrices[priceLowestIdx + 1];
    } else {
      const priceHighest = Math.max(...recentPrices.slice(-5));
      const priceHighestIdx = recentPrices.slice(-5).indexOf(priceHighest);
      const rsiHighest = Math.max(...recentRSI.slice(-5));
      const rsiHighestIdx = recentRSI.slice(-5).indexOf(rsiHighest);
      
      return priceHighestIdx < rsiHighestIdx && recentPrices[recentPrices.length - 1] > recentPrices[priceHighestIdx + 1];
    }
  }

  detectSupportResistanceLevels(priceData, symbol) {
    const lookback = this.timeframe === '1m' ? 20 : 30;
    const recentData = priceData.slice(-lookback);
    const highs = recentData.map(c => c.high);
    const lows = recentData.map(c => c.low);
    const closes = recentData.map(c => c.close);
    
    const pivotHighs = [];
    const pivotLows = [];
    
    for (let i = 2; i < recentData.length - 2; i++) {
      if (highs[i] > highs[i-1] && highs[i] > highs[i-2] && 
          highs[i] > highs[i+1] && highs[i] > highs[i+2]) {
        pivotHighs.push(highs[i]);
      }
      if (lows[i] < lows[i-1] && lows[i] < lows[i-2] && 
          lows[i] < lows[i+1] && lows[i] < lows[i+2]) {
        pivotLows.push(lows[i]);
      }
    }
    
    const resistanceLevels = pivotHighs.length > 0 ? 
      [...new Set(pivotHighs)].sort((a, b) => b - a).slice(0, 3) : [];
    const supportLevels = pivotLows.length > 0 ? 
      [...new Set(pivotLows)].sort((a, b) => a - b).slice(0, 3) : [];
    
    const levels = {
      resistance: resistanceLevels,
      support: supportLevels,
      timestamp: Date.now()
    };
    
    this.supportResistanceLevels.set(symbol, levels);
    return levels;
  }

  isNearSupportResistance(price, symbol, type = 'support') {
    const levels = this.supportResistanceLevels.get(symbol);
    if (!levels) return { isNear: false, distance: null, level: null };
    
    const targetLevels = type === 'support' ? levels.support : levels.resistance;
    if (targetLevels.length === 0) return { isNear: false, distance: null, level: null };
    
    const threshold = this.timeframe === '1m' ? 0.0003 : 0.0005;
    
    for (const level of targetLevels) {
      const distance = Math.abs(price - level);
      const distancePercent = distance / price;
      
      if (distancePercent <= threshold) {
        return { isNear: true, distance: distancePercent, level };
      }
    }
    
    return { isNear: false, distance: null, level: null };
  }

  getTradingSession() {
    const now = new Date();
    const utcHour = now.getUTCHours();
    const utcMinute = now.getUTCMinutes();
    const totalMinutes = utcHour * 60 + utcMinute;
    
    if (totalMinutes >= 0 && totalMinutes < 480) {
      return { 
        session: 'asian', 
        quality: 'low', 
        reason: 'Asian session - low liquidity',
        confidenceMultiplier: 0.95,
        thresholdAdjustment: { rsi: 3, bb: 0.05 }
      };
    }
    if (totalMinutes >= 480 && totalMinutes < 510) {
      return { 
        session: 'asian_london_overlap', 
        quality: 'medium', 
        reason: 'Asian-London overlap',
        confidenceMultiplier: 1.0,
        thresholdAdjustment: { rsi: 0, bb: 0 }
      };
    }
    if (totalMinutes >= 510 && totalMinutes < 720) {
      return { 
        session: 'london', 
        quality: 'high', 
        reason: 'London session - high liquidity',
        confidenceMultiplier: 1.05,
        thresholdAdjustment: { rsi: -2, bb: -0.03 }
      };
    }
    if (totalMinutes >= 720 && totalMinutes < 780) {
      return { 
        session: 'lunch', 
        quality: 'low', 
        reason: 'Lunch hour - reduced activity',
        confidenceMultiplier: 0.92,
        thresholdAdjustment: { rsi: 5, bb: 0.08 }
      };
    }
    if (totalMinutes >= 780 && totalMinutes < 960) {
      return { 
        session: 'london_ny_overlap', 
        quality: 'high', 
        reason: 'London-NY overlap - highest liquidity',
        confidenceMultiplier: 1.08,
        thresholdAdjustment: { rsi: -3, bb: -0.05 }
      };
    }
    if (totalMinutes >= 960 && totalMinutes < 1200) {
      return { 
        session: 'ny', 
        quality: 'medium', 
        reason: 'NY session',
        confidenceMultiplier: 1.02,
        thresholdAdjustment: { rsi: -1, bb: -0.02 }
      };
    }
    if (totalMinutes >= 1200 && totalMinutes < 1440) {
      return { 
        session: 'ny_close', 
        quality: 'low', 
        reason: 'NY close - low liquidity',
        confidenceMultiplier: 0.93,
        thresholdAdjustment: { rsi: 4, bb: 0.06 }
      };
    }
    
    return { 
      session: 'unknown', 
      quality: 'medium', 
      reason: 'Unknown session',
      confidenceMultiplier: 1.0,
      thresholdAdjustment: { rsi: 0, bb: 0 }
    };
  }

  shouldSkipDueToSession() {
    if (this.timeframe !== '1m') return { shouldSkip: false, reason: 'Session filter only for 1m' };
    
    const sessionInfo = this.getTradingSession();
    
    if (sessionInfo.quality === 'low') {
      return { shouldSkip: true, reason: sessionInfo.reason, session: sessionInfo.session };
    }
    
    return { shouldSkip: false, reason: 'Good trading session', session: sessionInfo.session };
  }

  analyzeVolumeProfile(priceData) {
    const lookback = this.timeframe === '1m' ? 20 : 30;
    const recentData = priceData.slice(-lookback);
    
    const priceRange = Math.max(...recentData.map(c => c.high)) - Math.min(...recentData.map(c => c.low));
    const bucketSize = priceRange / 10;
    const volumeProfile = new Map();
    
    recentData.forEach(candle => {
      const midPrice = (candle.high + candle.low) / 2;
      const bucket = Math.floor(midPrice / bucketSize) * bucketSize;
      const currentVol = volumeProfile.get(bucket) || 0;
      volumeProfile.set(bucket, currentVol + (candle.volume || 1));
    });
    
    const sortedBuckets = Array.from(volumeProfile.entries()).sort((a, b) => b[1] - a[1]);
    const highVolumeNodes = sortedBuckets.slice(0, 3).map(([price, vol]) => price);
    
    return {
      highVolumeNodes,
      totalVolume: Array.from(volumeProfile.values()).reduce((a, b) => a + b, 0),
      bucketSize
    };
  }

  isNearHighVolumeNode(price, volumeProfile) {
    const threshold = volumeProfile.bucketSize * 1.5;
    
    for (const node of volumeProfile.highVolumeNodes) {
      if (Math.abs(price - node) <= threshold) {
        return { isNear: true, node, distance: Math.abs(price - node) };
      }
    }
    
    return { isNear: false, node: null, distance: null };
  }

  analyze5mTrend(priceData) {
    if (priceData.length < 20) return { trend: 'unknown', strength: 0 };
    
    const recentData = priceData.slice(-20);
    const closes = recentData.map(c => c.close);
    const ema9 = this.calculateEMA(recentData, 9);
    const ema21 = this.calculateEMA(recentData, 21);
    
    if (ema9.length === 0 || ema21.length === 0) return { trend: 'unknown', strength: 0 };
    
    const currentEMA9 = ema9[ema9.length - 1];
    const currentEMA21 = ema21[ema21.length - 1];
    const currentPrice = closes[closes.length - 1];
    
    const isUptrend = currentEMA9 > currentEMA21 && currentPrice > currentEMA9;
    const isDowntrend = currentEMA9 < currentEMA21 && currentPrice < currentEMA9;
    
    const trendStrength = Math.abs(currentEMA9 - currentEMA21) / currentEMA21;
    
    return {
      trend: isUptrend ? 'up' : (isDowntrend ? 'down' : 'neutral'),
      strength: trendStrength,
      ema9: currentEMA9,
      ema21: currentEMA21
    };
  }

  checkMultiTimeframeAlignment(signal, symbol, priceData) {
    if (this.timeframe !== '1m') return { aligned: true, boost: 0 };
    
    const higherTF = this.analyze5mTrend(priceData);
    this.higherTimeframeTrend.set(symbol, higherTF);
    
    const signalDirection = signal.direction.toUpperCase();
    const trendDirection = higherTF.trend;
    
    if (trendDirection === 'neutral') {
      return { aligned: true, boost: 0, reason: '5m neutral' };
    }
    
    const isAligned = (signalDirection === 'BUY' && trendDirection === 'up') || 
                      (signalDirection === 'SELL' && trendDirection === 'down');
    
    if (isAligned) {
      const boost = higherTF.strength > 0.01 ? 0.07 : 0.04;
      return { aligned: true, boost, reason: `5m ${trendDirection}trend aligned` };
    }
    
    return { aligned: false, boost: -0.05, reason: `5m ${trendDirection}trend conflict` };
  }

  getAdaptiveThresholds(volatilityInfo) {
    const volatilityRatio = volatilityInfo.volatilityRatio;
    
    if (volatilityRatio > 1.5) {
      return {
        rsiOversold: 30,
        rsiOverbought: 70,
        bollingerBandRatio: 0.75
      };
    } else if (volatilityRatio > 1.2) {
      return {
        rsiOversold: 33,
        rsiOverbought: 67,
        bollingerBandRatio: 0.72
      };
    } else if (volatilityRatio < 0.8) {
      return {
        rsiOversold: 38,
        rsiOverbought: 62,
        bollingerBandRatio: 0.65
      };
    }
    
    return {
      rsiOversold: 35,
      rsiOverbought: 65,
      bollingerBandRatio: 0.70
    };
  }

  recordSignalOutcome(signalType, won) {
    const current = this.signalPerformance.get(signalType) || { wins: 0, losses: 0, total: 0 };
    
    if (won) {
      current.wins++;
    } else {
      current.losses++;
    }
    current.total++;
    current.winRate = current.wins / current.total;
    
    this.signalPerformance.set(signalType, current);
  }

  getSignalPerformanceBoost(signalType) {
    const perf = this.signalPerformance.get(signalType);
    
    if (!perf || perf.total < 5) {
      return 0;
    }
    
    if (perf.winRate >= 0.70) {
      return 0.08;
    } else if (perf.winRate >= 0.60) {
      return 0.05;
    } else if (perf.winRate <= 0.40) {
      return -0.05;
    } else if (perf.winRate <= 0.30) {
      return -0.08;
    }
    
    return 0;
  }

  recordPairSignal(symbol, direction) {
    const now = Date.now();
    const existingSignals = this.pairSignals.get(symbol) || [];
    
    existingSignals.push({
      direction,
      timestamp: now
    });
    
    const maxAge = 180000;
    const recentSignals = existingSignals.filter(s => (now - s.timestamp) < maxAge);
    
    this.pairSignals.set(symbol, recentSignals);
  }

  checkCorrelationAgreement(symbol, direction) {
    const correlatedPairs = this.correlatedPairs[symbol] || [];
    if (correlatedPairs.length === 0) return { agrees: false, boost: 0 };
    
    const now = Date.now();
    const maxAge = 120000;
    let agreementCount = 0;
    
    for (const pair of correlatedPairs) {
      const pairSignals = this.pairSignals.get(pair);
      if (pairSignals && Array.isArray(pairSignals)) {
        const recentSignal = pairSignals.find(s => (now - s.timestamp) < maxAge);
        if (recentSignal && recentSignal.direction === direction) {
          agreementCount++;
        }
      }
    }
    
    if (agreementCount >= 2) {
      return { agrees: true, boost: 0.06, count: agreementCount };
    } else if (agreementCount === 1) {
      return { agrees: true, boost: 0.03, count: agreementCount };
    }
    
    return { agrees: false, boost: 0, count: 0 };
  }

  requiresCandleConfirmation(signal, priceData, requiredCandles = 2) {
    if (requiredCandles <= 0) {
      return { confirmed: true, candles: 0, reason: 'No confirmation required' };
    }
    
    if (priceData.length < requiredCandles + 1) {
      return { confirmed: false, reason: `Not enough price data (have ${priceData.length}, need ${requiredCandles + 1})` };
    }
    
    const recentCandles = priceData.slice(-requiredCandles - 1);
    const signalDirection = signal.direction?.toUpperCase();
    
    if (signalDirection === 'BUY') {
      const allHigher = recentCandles.every((candle, idx) => {
        if (idx === 0) return true;
        return candle.close > recentCandles[idx - 1].close;
      });
      return allHigher ? { confirmed: true, candles: requiredCandles } : { confirmed: false, reason: `No ${requiredCandles}-candle uptrend confirmation` };
    } else if (signalDirection === 'SELL') {
      const allLower = recentCandles.every((candle, idx) => {
        if (idx === 0) return true;
        return candle.close < recentCandles[idx - 1].close;
      });
      return allLower ? { confirmed: true, candles: requiredCandles } : { confirmed: false, reason: `No ${requiredCandles}-candle downtrend confirmation` };
    }
    
    return { confirmed: false, reason: `Invalid direction: ${signalDirection}` };
  }

  detectFibonacciLevels(priceData, symbol) {
    const lookback = this.timeframe === '1m' ? 30 : 50;
    const recentData = priceData.slice(-lookback);
    const highs = recentData.map(c => c.high);
    const lows = recentData.map(c => c.low);
    
    const swingHigh = Math.max(...highs);
    const swingLow = Math.min(...lows);
    const range = swingHigh - swingLow;
    
    const fibLevels = {
      level_0: swingLow,
      level_236: swingLow + range * 0.236,
      level_382: swingLow + range * 0.382,
      level_500: swingLow + range * 0.500,
      level_618: swingLow + range * 0.618,
      level_786: swingLow + range * 0.786,
      level_100: swingHigh,
      swingHigh,
      swingLow,
      range,
      timestamp: Date.now()
    };
    
    this.fibonacciLevels.set(symbol, fibLevels);
    return fibLevels;
  }

  isNearFibonacciLevel(price, symbol) {
    const fibLevels = this.fibonacciLevels.get(symbol);
    if (!fibLevels) return { isNear: false, level: null, levelName: null, distance: null };
    
    const threshold = this.timeframe === '1m' ? 0.0004 : 0.0006;
    const keyLevels = [
      { name: '23.6%', value: fibLevels.level_236 },
      { name: '38.2%', value: fibLevels.level_382 },
      { name: '50%', value: fibLevels.level_500 },
      { name: '61.8%', value: fibLevels.level_618 },
      { name: '78.6%', value: fibLevels.level_786 }
    ];
    
    for (const level of keyLevels) {
      const distance = Math.abs(price - level.value);
      const distancePercent = distance / price;
      
      if (distancePercent <= threshold) {
        return { isNear: true, level: level.value, levelName: level.name, distance: distancePercent };
      }
    }
    
    return { isNear: false, level: null, levelName: null, distance: null };
  }

  detectMomentumDivergence(priceData, symbol) {
    if (priceData.length < 20) return { bullish: false, bearish: false };
    
    const closes = priceData.map(c => c.close);
    const rsi = this.calculateRSI(priceData, this.indicatorPeriods.rsi || 5);
    const { macd } = this.calculateMACD(priceData, 12, 26, 9);
    
    if (rsi.length < 10 || macd.length < 10) return { bullish: false, bearish: false };
    
    const recentPrices = closes.slice(-10);
    const recentRSI = rsi.slice(-10);
    const recentMACD = macd.slice(-10);
    
    const priceHigh1 = Math.max(...recentPrices.slice(0, 5));
    const priceHigh2 = Math.max(...recentPrices.slice(5, 10));
    const priceLow1 = Math.min(...recentPrices.slice(0, 5));
    const priceLow2 = Math.min(...recentPrices.slice(5, 10));
    
    const rsiHigh1 = Math.max(...recentRSI.slice(0, 5));
    const rsiHigh2 = Math.max(...recentRSI.slice(5, 10));
    const rsiLow1 = Math.min(...recentRSI.slice(0, 5));
    const rsiLow2 = Math.min(...recentRSI.slice(5, 10));
    
    const macdHigh1 = Math.max(...recentMACD.slice(0, 5));
    const macdHigh2 = Math.max(...recentMACD.slice(5, 10));
    const macdLow1 = Math.min(...recentMACD.slice(0, 5));
    const macdLow2 = Math.min(...recentMACD.slice(5, 10));
    
    const bullishRSIDivergence = priceLow2 < priceLow1 && rsiLow2 > rsiLow1;
    const bullishMACDDivergence = priceLow2 < priceLow1 && macdLow2 > macdLow1;
    const bearishRSIDivergence = priceHigh2 > priceHigh1 && rsiHigh2 < rsiHigh1;
    const bearishMACDDivergence = priceHigh2 > priceHigh1 && macdHigh2 < macdHigh1;
    
    return {
      bullish: bullishRSIDivergence || bullishMACDDivergence,
      bearish: bearishRSIDivergence || bearishMACDDivergence,
      rsiDivergence: { bullish: bullishRSIDivergence, bearish: bearishRSIDivergence },
      macdDivergence: { bullish: bullishMACDDivergence, bearish: bearishMACDDivergence }
    };
  }

  analyzeCandleBodyWickRatio(candle) {
    const body = Math.abs(candle.close - candle.open);
    const totalRange = candle.high - candle.low;
    const upperWick = candle.high - Math.max(candle.open, candle.close);
    const lowerWick = Math.min(candle.open, candle.close) - candle.low;
    
    if (totalRange === 0) return null;
    
    const bodyRatio = body / totalRange;
    const upperWickRatio = upperWick / totalRange;
    const lowerWickRatio = lowerWick / totalRange;
    
    let signal = null;
    
    if (upperWickRatio > 0.65 && bodyRatio < 0.25) {
      signal = { type: 'rejection_high', direction: 'SELL', strength: upperWickRatio };
    } else if (lowerWickRatio > 0.65 && bodyRatio < 0.25) {
      signal = { type: 'rejection_low', direction: 'BUY', strength: lowerWickRatio };
    }
    
    return signal;
  }

  detectConsecutiveCandlePattern(priceData) {
    if (priceData.length < 4) return { pattern: null, count: 0, direction: null };
    
    const recent = priceData.slice(-4);
    let consecutiveBullish = 0;
    let consecutiveBearish = 0;
    
    for (let i = 1; i < recent.length; i++) {
      if (recent[i].close > recent[i - 1].close) {
        consecutiveBullish++;
        consecutiveBearish = 0;
      } else if (recent[i].close < recent[i - 1].close) {
        consecutiveBearish++;
        consecutiveBullish = 0;
      } else {
        break;
      }
    }
    
    if (consecutiveBullish >= 3) {
      return { pattern: 'three_white_soldiers', count: consecutiveBullish, direction: 'BUY' };
    } else if (consecutiveBearish >= 3) {
      return { pattern: 'three_black_crows', count: consecutiveBearish, direction: 'SELL' };
    }
    
    return { pattern: null, count: 0, direction: null };
  }

  detectSupplyDemandZones(priceData, symbol) {
    const lookback = this.timeframe === '1m' ? 30 : 50;
    const recentData = priceData.slice(-lookback);
    const demandZones = [];
    const supplyZones = [];
    
    for (let i = 2; i < recentData.length - 2; i++) {
      const current = recentData[i];
      const prev = recentData[i - 1];
      const next = recentData[i + 1];
      
      const strongBullishMove = current.close > current.open && 
                                (current.close - current.open) > (current.high - current.low) * 0.6;
      const strongBearishMove = current.close < current.open && 
                                (current.open - current.close) > (current.high - current.low) * 0.6;
      
      if (strongBullishMove && prev.close < prev.open) {
        demandZones.push({
          high: current.high,
          low: current.low,
          strength: (current.close - current.open) / (current.high - current.low)
        });
      }
      
      if (strongBearishMove && prev.close > prev.open) {
        supplyZones.push({
          high: current.high,
          low: current.low,
          strength: (current.open - current.close) / (current.high - current.low)
        });
      }
    }
    
    return {
      demand: demandZones.slice(-3),
      supply: supplyZones.slice(-3)
    };
  }

  isNearSupplyDemandZone(price, zones) {
    for (const zone of zones.demand) {
      if (price >= zone.low && price <= zone.high) {
        return { isNear: true, type: 'demand', zone, strength: zone.strength };
      }
    }
    
    for (const zone of zones.supply) {
      if (price >= zone.low && price <= zone.high) {
        return { isNear: true, type: 'supply', zone, strength: zone.strength };
      }
    }
    
    return { isNear: false, type: null, zone: null, strength: 0 };
  }

  checkPairCooldown(symbol, direction) {
    const cooldownKey = symbol;
    const lastSignalTime = this.pairCooldowns.get(cooldownKey);
    
    if (!lastSignalTime) return { onCooldown: false, remainingMs: 0, momentumBuilding: false };
    
    const cooldownPeriod = 60000;
    const elapsed = Date.now() - lastSignalTime;
    
    if (elapsed < cooldownPeriod) {
      const momentumMeta = this.pairCooldownMeta?.get(symbol) || {};
      return { 
        onCooldown: true, 
        remainingMs: cooldownPeriod - elapsed,
        momentumBuilding: momentumMeta.momentumBuilding || false,
        momentumStrength: momentumMeta.momentumStrength || 0
      };
    }
    
    return { onCooldown: false, remainingMs: 0, momentumBuilding: false };
  }

  setPairCooldown(symbol, direction) {
    const cooldownKey = symbol;
    const now = Date.now();
    this.pairCooldowns.set(cooldownKey, now);
    console.log(`   ⏱️  [SET COOLDOWN] ${symbol} ${direction} - cooldown until ${new Date(now + 60000).toISOString()}`);
    this.pairCooldownMeta.set(symbol, {
      lastDirection: direction,
      momentumBuilding: false,
      momentumStrength: 0,
      startPrice: null,
      startTime: now
    });
  }

  trackCooldownMomentum(symbol, priceData, lastDirection) {
    if (!priceData || priceData.length < 2) return;
    
    const meta = this.pairCooldownMeta.get(symbol);
    if (!meta) return;
    
    const currentPrice = priceData[priceData.length - 1].close;
    const previousPrice = priceData[priceData.length - 2].close;
    const startPrice = meta.startPrice || previousPrice;
    
    meta.startPrice = startPrice;
    
    const timeSinceSignal = Date.now() - meta.startTime;
    if (timeSinceSignal > 60000) return;
    
    const rsi = this.calculateRSI(priceData, 3);
    const rsiMomentum = rsi.length > 0 ? rsi[rsi.length - 1] : 50;
    
    const momentum = lastDirection === 'BUY' ? rsiMomentum < 50 : rsiMomentum > 50;
    const priceMovement = lastDirection === 'BUY' ? currentPrice > startPrice : currentPrice < startPrice;
    
    const momentumAccelerating = Math.abs(rsiMomentum - 50) > 20;
    
    meta.momentumBuilding = momentum && priceMovement && momentumAccelerating;
    meta.momentumStrength = Math.abs(rsiMomentum - 50) / 50;
    
    this.pairCooldownMeta.set(symbol, meta);
  }

  calculateDynamicStopLoss(priceData, direction, entryPrice) {
    const atr = this.calculateATR(priceData, 14);
    if (atr.length === 0) return null;
    
    const currentATR = atr[atr.length - 1];
    const atrMultiplier = this.timeframe === '1m' ? 1.5 : 2.0;
    const stopDistance = currentATR * atrMultiplier;
    
    let stopLoss;
    if (direction === 'BUY') {
      stopLoss = entryPrice - stopDistance;
    } else {
      stopLoss = entryPrice + stopDistance;
    }
    
    return {
      stopLoss,
      atr: currentATR,
      distance: stopDistance,
      distancePips: (stopDistance * 10000).toFixed(1)
    };
  }

  analyzeOrderFlowImbalance(priceData) {
    if (priceData.length < 10) return { imbalance: 'neutral', strength: 0 };
    
    const recent = priceData.slice(-10);
    let buyingPressure = 0;
    let sellingPressure = 0;
    
    recent.forEach(candle => {
      const range = candle.high - candle.low;
      const closePosition = (candle.close - candle.low) / range;
      
      if (candle.close > candle.open) {
        buyingPressure += candle.volume * closePosition;
      } else {
        sellingPressure += candle.volume * (1 - closePosition);
      }
    });
    
    const totalPressure = buyingPressure + sellingPressure;
    if (totalPressure === 0) return { imbalance: 'neutral', strength: 0 };
    
    const buyRatio = buyingPressure / totalPressure;
    const sellRatio = sellingPressure / totalPressure;
    
    if (buyRatio > 0.65) {
      return { imbalance: 'buy', strength: buyRatio, ratio: buyRatio };
    } else if (sellRatio > 0.65) {
      return { imbalance: 'sell', strength: sellRatio, ratio: sellRatio };
    }
    
    return { imbalance: 'neutral', strength: 0.5, ratio: 0.5 };
  }

  gradeSignalStrength(signal, priceData, symbol) {
    let score = signal.confidence * 100;
    
    if (signal.multiSignalConfirmation) score += 10;
    if (signal.consecutiveSignalCount >= 2) score += 5;
    if (signal.multiTimeframeAligned) score += 8;
    if (signal.correlationAgreement) score += 5;
    if (signal.hasDivergence) score += 7;
    if (signal.nearSupportResistance) score += 6;
    if (signal.nearVolumeNode) score += 4;
    if (signal.confluenceZone) score += 12;
    if (signal.smartMoneyConcept) score += 10;
    if (signal.volatilityBreakout) score += 11;
    if (signal.multiPairDivergence) score += 8;
    if (signal.liquiditySweep) score += 7;
    if (signal.marketStructureBreak) score += 11;
    if (signal.imbalanceZoneFill) score += 9;
    if (signal.momentumAcceleration) score += 10;
    if (signal.volumeDeltaAlignment) score += 8;
    if (signal.patternSequence) score += 6;
    
    let grade;
    if (score >= 95) {
      grade = 'A+';
    } else if (score >= 90) {
      grade = 'A';
    } else if (score >= 85) {
      grade = 'B+';
    } else if (score >= 80) {
      grade = 'B';
    } else if (score >= 75) {
      grade = 'C+';
    } else if (score >= 70) {
      grade = 'C';
    } else {
      grade = 'D';
    }
    
    return { grade, score: Math.round(score) };
  }

  checkNewsEventProximity() {
    if (!this.calendarService) return { nearEvent: false, minutesUntil: null };
    
    const upcomingEvents = this.calendarService?.getUpcomingEvents?.(30) || [];
    const highImpactEvents = upcomingEvents.filter(e => e.impact === 'high');
    
    if (highImpactEvents.length === 0) return { nearEvent: false, minutesUntil: null };
    
    const nextEvent = highImpactEvents[0];
    const minutesUntil = (nextEvent.time - Date.now()) / 60000;
    
    if (minutesUntil <= 5) {
      return { nearEvent: true, minutesUntil: Math.round(minutesUntil), event: nextEvent };
    }
    
    return { nearEvent: false, minutesUntil: Math.round(minutesUntil) };
  }

  detectPriceActionConfluenceZones(price, symbol, volumeProfile, supplyDemandZones) {
    const confluenceFactors = [];
    let confluenceScore = 0;
    
    const srCheck = this.isNearSupportResistance(price, symbol, 'support');
    const srCheckResistance = this.isNearSupportResistance(price, symbol, 'resistance');
    if (srCheck.isNear || srCheckResistance.isNear) {
      confluenceFactors.push('S/R');
      confluenceScore += 25;
    }
    
    const fibCheck = this.isNearFibonacciLevel(price, symbol);
    if (fibCheck.isNear) {
      confluenceFactors.push(`Fib ${fibCheck.levelName}`);
      confluenceScore += 25;
    }
    
    const volumeNodeCheck = this.isNearHighVolumeNode(price, volumeProfile);
    if (volumeNodeCheck.isNear) {
      confluenceFactors.push('Volume Node');
      confluenceScore += 20;
    }
    
    const sdZoneCheck = this.isNearSupplyDemandZone(price, supplyDemandZones);
    if (sdZoneCheck.isNear) {
      confluenceFactors.push(`${sdZoneCheck.type} Zone`);
      confluenceScore += 30;
    }
    
    const isConfluence = confluenceFactors.length >= 3;
    const boost = isConfluence ? 0.10 : (confluenceFactors.length === 2 ? 0.05 : 0);
    
    return {
      isConfluence,
      factors: confluenceFactors,
      score: confluenceScore,
      boost,
      factorCount: confluenceFactors.length
    };
  }

  detectVolatilityBreakout(priceData, symbol) {
    if (priceData.length < 30) return { isBreakout: false, direction: null, strength: 0 };
    
    const { upper, middle, lower } = this.calculateBollingerBands(priceData, 20, 2);
    if (upper.length < 20) return { isBreakout: false, direction: null, strength: 0 };
    
    const recentBandwidths = [];
    for (let i = Math.max(0, upper.length - 20); i < upper.length; i++) {
      recentBandwidths.push(upper[i] - lower[i]);
    }
    
    const avgBandwidth = recentBandwidths.reduce((a, b) => a + b, 0) / recentBandwidths.length;
    const currentBandwidth = upper[upper.length - 1] - lower[lower.length - 1];
    const bandwidthRatio = currentBandwidth / avgBandwidth;
    
    const isSqueeze = bandwidthRatio < 0.50;
    
    if (!isSqueeze) {
      return { isBreakout: false, direction: null, strength: 0, isSqueeze: false };
    }
    
    const currentPrice = priceData[priceData.length - 1].close;
    const currentUpper = upper[upper.length - 1];
    const currentLower = lower[lower.length - 1];
    const currentMiddle = middle[middle.length - 1];
    
    const isBreakingUp = currentPrice > currentUpper;
    const isBreakingDown = currentPrice < currentLower;
    
    if (isBreakingUp) {
      const strength = (currentPrice - currentUpper) / (currentUpper - currentMiddle);
      return { isBreakout: true, direction: 'BUY', strength: Math.min(1, strength), isSqueeze: true };
    } else if (isBreakingDown) {
      const strength = (currentLower - currentPrice) / (currentMiddle - currentLower);
      return { isBreakout: true, direction: 'SELL', strength: Math.min(1, strength), isSqueeze: true };
    }
    
    return { isBreakout: false, direction: null, strength: 0, isSqueeze: true, awaitingBreakout: true };
  }

  detectSmartMoneyConcepts(priceData, symbol) {
    if (priceData.length < 20) return { orderBlocks: [], fairValueGaps: [], liquidityGrabs: [] };
    
    const orderBlocks = [];
    const fairValueGaps = [];
    const liquidityGrabs = [];
    
    for (let i = 3; i < priceData.length - 1; i++) {
      const current = priceData[i];
      const prev = priceData[i - 1];
      const prev2 = priceData[i - 2];
      const next = priceData[i + 1];
      
      const strongBullishMove = current.close > current.open && 
                                (current.close - current.open) > (current.high - current.low) * 0.7;
      const strongBearishMove = current.close < current.open && 
                                (current.open - current.close) > (current.high - current.low) * 0.7;
      
      if (strongBullishMove && prev.close < prev.open) {
        orderBlocks.push({
          type: 'bullish',
          high: prev.high,
          low: prev.low,
          index: i - 1,
          strength: (current.close - current.open) / (current.high - current.low)
        });
      }
      
      if (strongBearishMove && prev.close > prev.open) {
        orderBlocks.push({
          type: 'bearish',
          high: prev.high,
          low: prev.low,
          index: i - 1,
          strength: (current.open - current.close) / (current.high - current.low)
        });
      }
      
      if (prev.low > current.high) {
        fairValueGaps.push({
          type: 'bearish',
          top: prev.low,
          bottom: current.high,
          index: i
        });
      }
      
      if (prev.high < current.low) {
        fairValueGaps.push({
          type: 'bullish',
          top: current.low,
          bottom: prev.high,
          index: i
        });
      }
      
      const recentHigh = Math.max(...priceData.slice(Math.max(0, i - 10), i).map(c => c.high));
      const recentLow = Math.min(...priceData.slice(Math.max(0, i - 10), i).map(c => c.low));
      
      if (current.high > recentHigh && next.close < current.open) {
        liquidityGrabs.push({
          type: 'high',
          price: current.high,
          index: i
        });
      }
      
      if (current.low < recentLow && next.close > current.open) {
        liquidityGrabs.push({
          type: 'low',
          price: current.low,
          index: i
        });
      }
    }
    
    const smcData = {
      orderBlocks: orderBlocks.slice(-5),
      fairValueGaps: fairValueGaps.slice(-5),
      liquidityGrabs: liquidityGrabs.slice(-3)
    };
    
    this.orderBlocks.set(symbol, smcData);
    return smcData;
  }

  isNearSmartMoneyConcept(price, smcData, direction) {
    const threshold = 0.0005;
    
    for (const ob of smcData.orderBlocks) {
      if (direction === 'BUY' && ob.type === 'bullish') {
        if (price >= ob.low * (1 - threshold) && price <= ob.high * (1 + threshold)) {
          return { isNear: true, type: 'order_block', concept: ob, strength: ob.strength };
        }
      }
      if (direction === 'SELL' && ob.type === 'bearish') {
        if (price >= ob.low * (1 - threshold) && price <= ob.high * (1 + threshold)) {
          return { isNear: true, type: 'order_block', concept: ob, strength: ob.strength };
        }
      }
    }
    
    for (const fvg of smcData.fairValueGaps) {
      if (price >= fvg.bottom && price <= fvg.top) {
        const alignedDirection = (fvg.type === 'bullish' && direction === 'BUY') || 
                                 (fvg.type === 'bearish' && direction === 'SELL');
        if (alignedDirection) {
          return { isNear: true, type: 'fair_value_gap', concept: fvg, strength: 0.8 };
        }
      }
    }
    
    for (const lg of smcData.liquidityGrabs) {
      const distance = Math.abs(price - lg.price) / price;
      if (distance < threshold) {
        const alignedDirection = (lg.type === 'low' && direction === 'BUY') || 
                                 (lg.type === 'high' && direction === 'SELL');
        if (alignedDirection) {
          return { isNear: true, type: 'liquidity_grab', concept: lg, strength: 0.9 };
        }
      }
    }
    
    return { isNear: false, type: null, concept: null, strength: 0 };
  }

  recordSignalTypeOutcome(signalType, won) {
    const current = this.signalTypeWinRates.get(signalType) || { 
      wins: 0, 
      losses: 0, 
      total: 0, 
      winRate: 0,
      lastDisabledTime: 0
    };
    
    if (won) {
      current.wins++;
    } else {
      current.losses++;
    }
    current.total++;
    current.winRate = current.wins / current.total;
    
    this.signalTypeWinRates.set(signalType, current);
    
    if (current.total >= 20 && current.winRate < 0.45) {
      this.disabledSignalTypes.set(signalType, {
        disabledAt: Date.now(),
        winRate: current.winRate,
        total: current.total
      });
      console.log(`   🚫 [Adaptive Filter] Disabled ${signalType} (Win rate: ${(current.winRate * 100).toFixed(1)}% over ${current.total} trades)`);
    }
  }

  isSignalTypeEnabled(signalType) {
    const disabled = this.disabledSignalTypes.get(signalType);
    if (!disabled) return true;
    
    const cooldownPeriod = 3600000;
    const elapsed = Date.now() - disabled.disabledAt;
    
    if (elapsed >= cooldownPeriod) {
      this.disabledSignalTypes.delete(signalType);
      const stats = this.signalTypeWinRates.get(signalType);
      if (stats) {
        stats.wins = 0;
        stats.losses = 0;
        stats.total = 0;
        stats.winRate = 0;
        this.signalTypeWinRates.set(signalType, stats);
      }
      console.log(`   ✅ [Adaptive Filter] Re-enabled ${signalType} after cooldown`);
      return true;
    }
    
    return false;
  }

  shouldWaitForCandleClose(priceData, symbol) {
    if (this.timeframe !== '1m') return { shouldWait: false, secondsRemaining: 0 };
    
    const currentTime = Date.now();
    const lastCandle = priceData[priceData.length - 1];
    const candleStartTime = lastCandle.time;
    const candleCloseTime = candleStartTime + 60000;
    const timeRemaining = candleCloseTime - currentTime;
    
    if (timeRemaining > 5000) {
      return { shouldWait: true, secondsRemaining: Math.ceil(timeRemaining / 1000) };
    }
    
    return { shouldWait: false, secondsRemaining: 0 };
  }

  detectMultiPairDivergence(symbol, direction) {
    const correlatedPairs = this.correlatedPairs[symbol] || [];
    if (correlatedPairs.length === 0) return { hasMultiPairDivergence: false, count: 0, pairs: [] };
    
    const divergentPairs = [];
    const now = Date.now();
    
    for (const pair of correlatedPairs) {
      const pairSignals = this.pairSignals.get(pair);
      if (pairSignals && Array.isArray(pairSignals)) {
        const recentSignal = pairSignals[pairSignals.length - 1];
        if (recentSignal && recentSignal.direction === direction) {
          const age = now - recentSignal.timestamp;
          if (age < 120000) {
            divergentPairs.push(pair);
          }
        }
      }
    }
    
    const hasMultiPairDivergence = divergentPairs.length >= 2;
    const boost = hasMultiPairDivergence ? 0.08 : (divergentPairs.length === 1 ? 0.04 : 0);
    
    return {
      hasMultiPairDivergence,
      count: divergentPairs.length,
      pairs: divergentPairs,
      boost
    };
  }

  isSessionTransition() {
    const now = new Date();
    const utcHour = now.getUTCHours();
    const utcMinute = now.getUTCMinutes();
    const totalMinutes = utcHour * 60 + utcMinute;
    
    const londonOpen = 8 * 60;
    const nyOpen = 13 * 60;
    const tokyoOpen = 0;
    
    const transitionWindow = 5;
    
    const isNearLondonOpen = Math.abs(totalMinutes - londonOpen) <= transitionWindow;
    const isNearNYOpen = Math.abs(totalMinutes - nyOpen) <= transitionWindow;
    const isNearTokyoOpen = totalMinutes <= transitionWindow || totalMinutes >= (24 * 60 - transitionWindow);
    
    if (isNearLondonOpen) {
      return { isTransition: true, session: 'London Open', reason: 'High volatility during London open' };
    }
    if (isNearNYOpen) {
      return { isTransition: true, session: 'NY Open', reason: 'High volatility during NY open' };
    }
    if (isNearTokyoOpen) {
      return { isTransition: true, session: 'Tokyo Open', reason: 'High volatility during Tokyo open' };
    }
    
    return { isTransition: false, session: null, reason: null };
  }

  recordSignalCombinationOutcome(signalTypes, won) {
    const combinationKey = signalTypes.sort().join('+');
    const current = this.signalCombinationPerformance.get(combinationKey) || {
      wins: 0,
      losses: 0,
      total: 0,
      winRate: 0
    };
    
    if (won) {
      current.wins++;
    } else {
      current.losses++;
    }
    current.total++;
    current.winRate = current.wins / current.total;
    
    this.signalCombinationPerformance.set(combinationKey, current);
  }

  getSignalCombinationBoost(signalTypes) {
    const combinationKey = signalTypes.sort().join('+');
    const perf = this.signalCombinationPerformance.get(combinationKey);
    
    if (!perf || perf.total < 10) return 0;
    
    if (perf.winRate >= 0.70) {
      return 0.10;
    } else if (perf.winRate >= 0.60) {
      return 0.06;
    } else if (perf.winRate <= 0.40) {
      return -0.06;
    } else if (perf.winRate <= 0.30) {
      return -0.10;
    }
    
    return 0;
  }

  detectLiquidityPools(priceData, symbol) {
    if (priceData.length < 30) return { pools: [] };
    
    const recentData = priceData.slice(-30);
    const pools = [];
    
    const highs = recentData.map(c => c.high);
    const lows = recentData.map(c => c.low);
    
    for (let i = 5; i < recentData.length - 5; i++) {
      const localHigh = Math.max(...highs.slice(i - 5, i + 5));
      const localLow = Math.min(...lows.slice(i - 5, i + 5));
      
      if (recentData[i].high === localHigh) {
        pools.push({
          type: 'resistance',
          price: localHigh,
          index: i,
          strength: 1.0
        });
      }
      
      if (recentData[i].low === localLow) {
        pools.push({
          type: 'support',
          price: localLow,
          index: i,
          strength: 1.0
        });
      }
    }
    
    const uniquePools = [];
    const seen = new Set();
    
    for (const pool of pools) {
      const key = `${pool.type}_${pool.price.toFixed(5)}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniquePools.push(pool);
      }
    }
    
    this.liquidityPools.set(symbol, { pools: uniquePools.slice(-10) });
    return { pools: uniquePools.slice(-10) };
  }

  checkLiquiditySweep(priceData, liquidityPools, direction) {
    if (priceData.length < 3) return { swept: false, pool: null };
    
    const current = priceData[priceData.length - 1];
    const prev = priceData[priceData.length - 2];
    const prev2 = priceData[priceData.length - 3];
    
    for (const pool of liquidityPools.pools) {
      if (direction === 'BUY' && pool.type === 'support') {
        const sweptBelow = prev.low < pool.price && current.close > pool.price;
        if (sweptBelow) {
          return { swept: true, pool, type: 'support_sweep' };
        }
      }
      
      if (direction === 'SELL' && pool.type === 'resistance') {
        const sweptAbove = prev.high > pool.price && current.close < pool.price;
        if (sweptAbove) {
          return { swept: true, pool, type: 'resistance_sweep' };
        }
      }
    }
    
    return { swept: false, pool: null };
  }

  recordHourlyPerformance(hour, won) {
    const current = this.hourlyPerformance.get(hour) || {
      wins: 0,
      losses: 0,
      total: 0,
      winRate: 0
    };
    
    if (won) {
      current.wins++;
    } else {
      current.losses++;
    }
    current.total++;
    current.winRate = current.wins / current.total;
    
    this.hourlyPerformance.set(hour, current);
  }

  getHourlyPerformanceBoost() {
    const now = new Date();
    const currentHour = now.getUTCHours();
    
    const perf = this.hourlyPerformance.get(currentHour);
    
    if (!perf || perf.total < 10) return 0;
    
    if (perf.winRate >= 0.65) {
      return 0.05;
    } else if (perf.winRate <= 0.40) {
      return -0.05;
    }
    
    return 0;
  }

  detectMarketStructure(priceData, symbol) {
    if (priceData.length < 20) return { swingHighs: [], swingLows: [], lastBOS: null, lastCHoCH: null };
    
    const lookback = this.timeframe === '1m' ? 30 : 50;
    const recentData = priceData.slice(-lookback);
    const swingHighs = [];
    const swingLows = [];
    
    for (let i = 3; i < recentData.length - 3; i++) {
      const current = recentData[i];
      const isSwingHigh = 
        current.high > recentData[i-1].high &&
        current.high > recentData[i-2].high &&
        current.high > recentData[i-3].high &&
        current.high > recentData[i+1].high &&
        current.high > recentData[i+2].high &&
        current.high > recentData[i+3].high;
      
      const isSwingLow = 
        current.low < recentData[i-1].low &&
        current.low < recentData[i-2].low &&
        current.low < recentData[i-3].low &&
        current.low < recentData[i+1].low &&
        current.low < recentData[i+2].low &&
        current.low < recentData[i+3].low;
      
      if (isSwingHigh) {
        swingHighs.push({ price: current.high, index: i, time: current.time });
      }
      if (isSwingLow) {
        swingLows.push({ price: current.low, index: i, time: current.time });
      }
    }
    
    const currentPrice = priceData[priceData.length - 1].close;
    let lastBOS = null;
    let lastCHoCH = null;
    
    if (swingHighs.length >= 2) {
      const lastSwingHigh = swingHighs[swingHighs.length - 1];
      const prevSwingHigh = swingHighs[swingHighs.length - 2];
      
      if (currentPrice > lastSwingHigh.price && lastSwingHigh.price > prevSwingHigh.price) {
        lastBOS = { type: 'bullish_BOS', price: lastSwingHigh.price, strength: 0.9 };
      } else if (currentPrice > lastSwingHigh.price && lastSwingHigh.price < prevSwingHigh.price) {
        lastCHoCH = { type: 'bullish_CHoCH', price: lastSwingHigh.price, strength: 0.85 };
      }
    }
    
    if (swingLows.length >= 2) {
      const lastSwingLow = swingLows[swingLows.length - 1];
      const prevSwingLow = swingLows[swingLows.length - 2];
      
      if (currentPrice < lastSwingLow.price && lastSwingLow.price < prevSwingLow.price) {
        lastBOS = { type: 'bearish_BOS', price: lastSwingLow.price, strength: 0.9 };
      } else if (currentPrice < lastSwingLow.price && lastSwingLow.price > prevSwingLow.price) {
        lastCHoCH = { type: 'bearish_CHoCH', price: lastSwingLow.price, strength: 0.85 };
      }
    }
    
    const structure = {
      swingHighs: swingHighs.slice(-5),
      swingLows: swingLows.slice(-5),
      lastBOS,
      lastCHoCH,
      timestamp: Date.now()
    };
    
    this.marketStructure.set(symbol, structure);
    return structure;
  }

  checkMarketStructureAlignment(direction, marketStructure) {
    if (!marketStructure.lastBOS && !marketStructure.lastCHoCH) {
      return { aligned: false, boost: 0, type: null };
    }
    
    const recentBreak = marketStructure.lastBOS || marketStructure.lastCHoCH;
    const age = Date.now() - marketStructure.timestamp;
    
    if (age > 300000) {
      return { aligned: false, boost: 0, type: null };
    }
    
    if (direction === 'BUY' && (recentBreak.type === 'bullish_BOS' || recentBreak.type === 'bullish_CHoCH')) {
      const boost = recentBreak.type === 'bullish_BOS' ? 0.11 : 0.09;
      return { aligned: true, boost, type: recentBreak.type, strength: recentBreak.strength };
    }
    
    if (direction === 'SELL' && (recentBreak.type === 'bearish_BOS' || recentBreak.type === 'bearish_CHoCH')) {
      const boost = recentBreak.type === 'bearish_BOS' ? 0.11 : 0.09;
      return { aligned: true, boost, type: recentBreak.type, strength: recentBreak.strength };
    }
    
    return { aligned: false, boost: 0, type: null };
  }

  detectImbalanceZones(priceData, symbol) {
    if (priceData.length < 10) return { zones: [] };
    
    const lookback = this.timeframe === '1m' ? 30 : 50;
    const recentData = priceData.slice(-lookback);
    const zones = [];
    
    for (let i = 1; i < recentData.length; i++) {
      const current = recentData[i];
      const prev = recentData[i - 1];
      
      const bullishImbalance = current.low > prev.high;
      if (bullishImbalance) {
        const gapSize = current.low - prev.high;
        const gapPercent = (gapSize / prev.high) * 100;
        
        if (gapPercent > 0.01) {
          zones.push({
            type: 'bullish',
            top: current.low,
            bottom: prev.high,
            size: gapSize,
            sizePercent: gapPercent,
            index: i,
            filled: false,
            timestamp: current.time
          });
        }
      }
      
      const bearishImbalance = current.high < prev.low;
      if (bearishImbalance) {
        const gapSize = prev.low - current.high;
        const gapPercent = (gapSize / current.high) * 100;
        
        if (gapPercent > 0.01) {
          zones.push({
            type: 'bearish',
            top: prev.low,
            bottom: current.high,
            size: gapSize,
            sizePercent: gapPercent,
            index: i,
            filled: false,
            timestamp: current.time
          });
        }
      }
    }
    
    const currentPrice = priceData[priceData.length - 1].close;
    zones.forEach(zone => {
      if (currentPrice >= zone.bottom && currentPrice <= zone.top) {
        zone.filled = true;
      }
    });
    
    const unfilledZones = zones.filter(z => !z.filled).slice(-10);
    
    this.imbalanceZones.set(symbol, { zones: unfilledZones });
    return { zones: unfilledZones };
  }

  checkImbalanceZoneFill(price, imbalanceZones, direction) {
    if (!imbalanceZones || imbalanceZones.zones.length === 0) {
      return { inZone: false, zone: null, boost: 0 };
    }
    
    for (const zone of imbalanceZones.zones) {
      const inZone = price >= zone.bottom && price <= zone.top;
      
      if (inZone) {
        const alignedDirection = (zone.type === 'bullish' && direction === 'BUY') || 
                                 (zone.type === 'bearish' && direction === 'SELL');
        
        if (alignedDirection) {
          const boost = 0.09;
          return { inZone: true, zone, boost, zoneType: zone.type };
        }
      }
    }
    
    return { inZone: false, zone: null, boost: 0 };
  }

  detectMomentumAcceleration(priceData, symbol) {
    if (priceData.length < 10) return { isAccelerating: false, direction: null, strength: 0 };
    
    const closes = priceData.slice(-10).map(c => c.close);
    
    const roc1 = [];
    for (let i = 1; i < closes.length; i++) {
      roc1.push((closes[i] - closes[i - 1]) / closes[i - 1]);
    }
    
    const roc2 = [];
    for (let i = 1; i < roc1.length; i++) {
      roc2.push(roc1[i] - roc1[i - 1]);
    }
    
    if (roc2.length < 3) return { isAccelerating: false, direction: null, strength: 0 };
    
    const recentAcceleration = roc2.slice(-3);
    const avgAcceleration = recentAcceleration.reduce((a, b) => a + b, 0) / recentAcceleration.length;
    
    const threshold = 0.00001;
    
    if (avgAcceleration > threshold) {
      const strength = Math.min(1, Math.abs(avgAcceleration) * 100000);
      return { isAccelerating: true, direction: 'BUY', strength, acceleration: avgAcceleration };
    } else if (avgAcceleration < -threshold) {
      const strength = Math.min(1, Math.abs(avgAcceleration) * 100000);
      return { isAccelerating: true, direction: 'SELL', strength, acceleration: avgAcceleration };
    }
    
    return { isAccelerating: false, direction: null, strength: 0, acceleration: avgAcceleration };
  }

  checkMomentumAccelerationAlignment(direction, momentumAccel) {
    if (!momentumAccel.isAccelerating) {
      return { aligned: false, boost: 0 };
    }
    
    if (direction === momentumAccel.direction) {
      const boost = 0.10 * momentumAccel.strength;
      return { aligned: true, boost, strength: momentumAccel.strength };
    }
    
    return { aligned: false, boost: 0 };
  }

  calculateDynamicRiskReward(priceData, direction, entryPrice, marketStructure) {
    const atr = this.calculateATR(priceData, 14);
    if (atr.length === 0) return null;
    
    const currentATR = atr[atr.length - 1];
    const atrMultiplier = this.timeframe === '1m' ? 1.5 : 2.0;
    
    let stopLoss;
    let takeProfit;
    
    const recentSwings = direction === 'BUY' ? 
      (marketStructure.swingLows || []).slice(-3) : 
      (marketStructure.swingHighs || []).slice(-3);
    
    if (direction === 'BUY') {
      if (recentSwings.length > 0) {
        const nearestSwingLow = Math.max(...recentSwings.map(s => s.price));
        const swingBasedStop = nearestSwingLow - (currentATR * 0.5);
        const atrBasedStop = entryPrice - (currentATR * atrMultiplier);
        stopLoss = Math.max(swingBasedStop, atrBasedStop);
      } else {
        stopLoss = entryPrice - (currentATR * atrMultiplier);
      }
      
      const stopDistance = entryPrice - stopLoss;
      const minRR = 1.5;
      takeProfit = entryPrice + (stopDistance * minRR);
      
    } else {
      if (recentSwings.length > 0) {
        const nearestSwingHigh = Math.min(...recentSwings.map(s => s.price));
        const swingBasedStop = nearestSwingHigh + (currentATR * 0.5);
        const atrBasedStop = entryPrice + (currentATR * atrMultiplier);
        stopLoss = Math.min(swingBasedStop, atrBasedStop);
      } else {
        stopLoss = entryPrice + (currentATR * atrMultiplier);
      }
      
      const stopDistance = stopLoss - entryPrice;
      const minRR = 1.5;
      takeProfit = entryPrice - (stopDistance * minRR);
    }
    
    const stopDistance = Math.abs(entryPrice - stopLoss);
    const profitDistance = Math.abs(takeProfit - entryPrice);
    const riskRewardRatio = profitDistance / stopDistance;
    
    const meetsMinimum = riskRewardRatio >= 1.5;
    
    return {
      stopLoss,
      takeProfit,
      stopDistance,
      profitDistance,
      riskRewardRatio: riskRewardRatio.toFixed(2),
      stopLossPips: (stopDistance * 10000).toFixed(1),
      takeProfitPips: (profitDistance * 10000).toFixed(1),
      meetsMinimum,
      atr: currentATR
    };
  }

  calculatePositionSize(riskReward, signalGrade, accountBalance = 10000) {
    if (!riskReward || !riskReward.meetsMinimum) return { size: 0, risk: 0 };
    
    let baseRiskPercent = 0.01;
    
    if (signalGrade === 'A+') {
      baseRiskPercent = 0.02;
    } else if (signalGrade === 'A') {
      baseRiskPercent = 0.015;
    } else if (signalGrade === 'B+' || signalGrade === 'B') {
      baseRiskPercent = 0.01;
    } else {
      baseRiskPercent = 0.005;
    }
    
    const riskAmount = accountBalance * baseRiskPercent;
    const stopLossPips = parseFloat(riskReward.stopLossPips);
    const positionSize = riskAmount / (stopLossPips * 10);
    
    return {
      size: positionSize.toFixed(2),
      riskAmount: riskAmount.toFixed(2),
      riskPercent: (baseRiskPercent * 100).toFixed(2)
    };
  }

  calculateCorrelationCoefficient(priceData1, priceData2, period = 20) {
    if (!priceData1 || !priceData2 || priceData1.length < period || priceData2.length < period) {
      return 0;
    }
    
    const closes1 = priceData1.slice(-period).map(c => c.close);
    const closes2 = priceData2.slice(-period).map(c => c.close);
    
    const mean1 = closes1.reduce((a, b) => a + b, 0) / closes1.length;
    const mean2 = closes2.reduce((a, b) => a + b, 0) / closes2.length;
    
    let numerator = 0;
    let sum1Sq = 0;
    let sum2Sq = 0;
    
    for (let i = 0; i < closes1.length; i++) {
      const diff1 = closes1[i] - mean1;
      const diff2 = closes2[i] - mean2;
      numerator += diff1 * diff2;
      sum1Sq += diff1 * diff1;
      sum2Sq += diff2 * diff2;
    }
    
    const denominator = Math.sqrt(sum1Sq * sum2Sq);
    if (denominator === 0) return 0;
    
    return numerator / denominator;
  }

  updateCorrelationMatrix(symbol, priceData, allPairData) {
    const correlatedPairs = this.correlatedPairs[symbol] || [];
    const correlations = {};
    
    for (const pair of correlatedPairs) {
      const pairData = allPairData[pair];
      if (pairData && pairData.length >= 20) {
        const correlation = this.calculateCorrelationCoefficient(priceData, pairData, 20);
        correlations[pair] = correlation;
      }
    }
    
    this.correlationCoefficients.set(symbol, {
      correlations,
      timestamp: Date.now()
    });
    
    return correlations;
  }

  checkCorrelationWeightedAgreement(symbol, direction, allPairData) {
    if (this.timeframe !== '1m') return { agrees: false, boost: 0, weightedCount: 0 };
    
    const correlatedPairs = this.correlatedPairs[symbol] || [];
    if (correlatedPairs.length === 0) return { agrees: false, boost: 0, weightedCount: 0 };
    
    const correlationData = this.correlationCoefficients.get(symbol);
    if (!correlationData) return { agrees: false, boost: 0, weightedCount: 0 };
    
    const now = Date.now();
    const maxAge = 60000;
    let weightedAgreement = 0;
    let strongCorrelations = 0;
    
    for (const pair of correlatedPairs) {
      const pairSignals = this.pairSignals.get(pair);
      const correlation = correlationData.correlations[pair] || 0;
      
      if (pairSignals && Array.isArray(pairSignals)) {
        const recentSignal = pairSignals[pairSignals.length - 1];
        if (recentSignal && (now - recentSignal.timestamp) < maxAge) {
          if (recentSignal.direction === direction) {
            const absCorrelation = Math.abs(correlation);
            
            if (absCorrelation >= 0.7) {
              weightedAgreement += absCorrelation;
              strongCorrelations++;
            } else if (absCorrelation >= 0.5) {
              weightedAgreement += absCorrelation * 0.5;
            }
          }
        }
      }
    }
    
    if (strongCorrelations >= 2) {
      return { agrees: true, boost: 0.07, weightedCount: weightedAgreement, strongCount: strongCorrelations };
    } else if (strongCorrelations === 1) {
      return { agrees: true, boost: 0.04, weightedCount: weightedAgreement, strongCount: strongCorrelations };
    } else if (weightedAgreement > 0.5) {
      return { agrees: true, boost: 0.03, weightedCount: weightedAgreement, strongCount: strongCorrelations };
    }
    
    return { agrees: false, boost: 0, weightedCount: 0, strongCount: 0 };
  }

  calculateVolumeDelta(priceData, symbol) {
    if (priceData.length < 20) return { delta: 0, cumulativeDelta: 0, trend: 'neutral' };
    
    const lookback = this.timeframe === '1m' ? 20 : 30;
    const recentData = priceData.slice(-lookback);
    
    let cumulativeDelta = 0;
    const deltas = [];
    
    recentData.forEach(candle => {
      const range = candle.high - candle.low;
      if (range === 0) return;
      
      const closePosition = (candle.close - candle.low) / range;
      
      let buyVolume = 0;
      let sellVolume = 0;
      
      if (candle.close > candle.open) {
        buyVolume = candle.volume * closePosition;
        sellVolume = candle.volume * (1 - closePosition);
      } else if (candle.close < candle.open) {
        sellVolume = candle.volume * (1 - closePosition);
        buyVolume = candle.volume * closePosition;
      } else {
        buyVolume = candle.volume * 0.5;
        sellVolume = candle.volume * 0.5;
      }
      
      const delta = buyVolume - sellVolume;
      deltas.push(delta);
      cumulativeDelta += delta;
    });
    
    const recentDelta = deltas.slice(-5).reduce((a, b) => a + b, 0);
    
    let trend = 'neutral';
    if (cumulativeDelta > 0 && recentDelta > 0) {
      trend = 'bullish';
    } else if (cumulativeDelta < 0 && recentDelta < 0) {
      trend = 'bearish';
    }
    
    const deltaData = {
      delta: recentDelta,
      cumulativeDelta,
      trend,
      timestamp: Date.now()
    };
    
    this.volumeDelta.set(symbol, deltaData);
    return deltaData;
  }

  checkVolumeDeltaAlignment(direction, volumeDelta) {
    if (!volumeDelta || volumeDelta.trend === 'neutral') {
      return { aligned: false, boost: 0 };
    }
    
    if (direction === 'BUY' && volumeDelta.trend === 'bullish') {
      const strength = Math.min(1, Math.abs(volumeDelta.cumulativeDelta) / 1000000);
      const boost = 0.08 * (0.5 + strength * 0.5);
      return { aligned: true, boost, trend: volumeDelta.trend };
    }
    
    if (direction === 'SELL' && volumeDelta.trend === 'bearish') {
      const strength = Math.min(1, Math.abs(volumeDelta.cumulativeDelta) / 1000000);
      const boost = 0.08 * (0.5 + strength * 0.5);
      return { aligned: true, boost, trend: volumeDelta.trend };
    }
    
    return { aligned: false, boost: 0 };
  }

  detectCandlePatternSequence(priceData, currentSignalType) {
    if (priceData.length < 5) return { hasSequence: false, sequence: null, quality: 'unknown' };
    
    const recent = priceData.slice(-5);
    const patterns = [];
    
    for (let i = 2; i < recent.length; i++) {
      const current = recent[i];
      const prev = recent[i - 1];
      const prev2 = recent[i - 2];
      
      const pinBar = this.detectPinBar(prev2, prev, current);
      if (pinBar) patterns.push('pin_bar');
      
      const engulfing = this.detectEngulfing(prev, current);
      if (engulfing) patterns.push('engulfing');
      
      const doji = this.detectDoji(current);
      if (doji) patterns.push('doji');
      
      const hammer = this.detectHammer(current, prev);
      if (hammer) patterns.push('hammer');
      
      const shootingStar = this.detectShootingStar(current, prev);
      if (shootingStar) patterns.push('shooting_star');
      
      const isInsideBar = current.high < prev.high && current.low > prev.low;
      if (isInsideBar) patterns.push('inside_bar');
    }
    
    if (patterns.length < 2) {
      return { hasSequence: false, sequence: null, quality: 'unknown' };
    }
    
    const sequenceKey = patterns.slice(-2).sort().join('_after_');
    const fullSequence = patterns.join(' -> ');
    
    return {
      hasSequence: true,
      sequence: sequenceKey,
      fullSequence,
      patternCount: patterns.length,
      quality: 'unknown'
    };
  }

  recordPatternSequenceOutcome(sequence, won) {
    if (!sequence) return;
    
    const current = this.patternSequencePerformance.get(sequence) || {
      wins: 0,
      losses: 0,
      total: 0,
      winRate: 0
    };
    
    if (won) {
      current.wins++;
    } else {
      current.losses++;
    }
    current.total++;
    current.winRate = current.wins / current.total;
    
    this.patternSequencePerformance.set(sequence, current);
  }

  getPatternSequenceBoost(sequence) {
    if (!sequence) return { boost: 0, quality: 'unknown' };
    
    const perf = this.patternSequencePerformance.get(sequence);
    
    if (!perf || perf.total < 5) {
      return { boost: 0, quality: 'unknown' };
    }
    
    if (perf.winRate >= 0.70) {
      return { boost: 0.06, quality: 'high' };
    } else if (perf.winRate >= 0.60) {
      return { boost: 0.04, quality: 'medium' };
    } else if (perf.winRate <= 0.40) {
      return { boost: -0.04, quality: 'low' };
    }
    
    return { boost: 0, quality: 'neutral' };
  }

  determineOptimalTimeframe(priceData, volatilityInfo) {
    if (!volatilityInfo) {
      return { timeframe: this.timeframe, reason: 'No volatility data', shouldSwitch: false };
    }
    
    const atr = volatilityInfo.atr || 0;
    const avgATR = volatilityInfo.avgATR || atr;
    const volatilityRatio = atr / avgATR;
    
    const priceRange = Math.max(...priceData.slice(-20).map(c => c.high)) - 
                       Math.min(...priceData.slice(-20).map(c => c.low));
    const avgPrice = priceData.slice(-20).reduce((sum, c) => sum + c.close, 0) / 20;
    const rangePercent = (priceRange / avgPrice) * 100;
    
    if (volatilityRatio > 1.5 && rangePercent > 0.8) {
      return { 
        timeframe: '1m', 
        reason: 'High volatility - use 1m for precision',
        shouldSwitch: this.timeframe !== '1m',
        volatilityRatio,
        rangePercent
      };
    } else if (volatilityRatio < 0.7 && rangePercent < 0.3) {
      return { 
        timeframe: '15m', 
        reason: 'Low volatility/consolidation - use 15m to avoid noise',
        shouldSwitch: this.timeframe !== '15m',
        volatilityRatio,
        rangePercent
      };
    } else {
      return { 
        timeframe: '5m', 
        reason: 'Normal volatility - use 5m for balance',
        shouldSwitch: this.timeframe !== '5m',
        volatilityRatio,
        rangePercent
      };
    }
  }

  shouldSkipDueToMarketConditions(priceData) {
    const volatilityInfo = this.analyzeVolatility(priceData);
    const optimalTF = this.determineOptimalTimeframe(priceData, volatilityInfo);
    
    if (this.timeframe === '1m' && optimalTF.timeframe === '15m') {
      return { 
        shouldSkip: true, 
        reason: `Market too choppy for 1m (volatility: ${optimalTF.volatilityRatio.toFixed(2)}x, range: ${optimalTF.rangePercent.toFixed(2)}%)`,
        suggestedTimeframe: '15m'
      };
    }
    
    if (this.timeframe === '15m' && optimalTF.timeframe === '1m') {
      return { 
        shouldSkip: true, 
        reason: `Market too volatile for 15m (volatility: ${optimalTF.volatilityRatio.toFixed(2)}x, range: ${optimalTF.rangePercent.toFixed(2)}%)`,
        suggestedTimeframe: '1m'
      };
    }
    
    return { shouldSkip: false, reason: 'Market conditions suitable', suggestedTimeframe: this.timeframe };
  }

  checkHighImpactNewsProximity(symbol) {
    const now = Date.now();
    
    const upcomingEvents = [
      { time: now + 180000, impact: 'high', title: 'NFP', currency: 'USD' },
      { time: now + 300000, impact: 'medium', title: 'CPI', currency: 'EUR' }
    ];
    
    const relevantCurrencies = this.getRelevantCurrencies(symbol);
    
    for (const event of upcomingEvents) {
      if (event.impact !== 'high') continue;
      
      if (!relevantCurrencies.includes(event.currency)) continue;
      
      const minutesUntil = (event.time - now) / 60000;
      const minutesAfter = (now - event.time) / 60000;
      
      if (minutesUntil <= 5 && minutesUntil >= 0) {
        return {
          nearEvent: true,
          minutesUntil: Math.round(minutesUntil),
          event,
          reason: `High-impact ${event.title} in ${Math.round(minutesUntil)} minutes`,
          shouldBlock: true
        };
      }
      
      if (minutesAfter >= 0 && minutesAfter <= 5) {
        return {
          nearEvent: true,
          minutesAfter: Math.round(minutesAfter),
          event,
          reason: `High-impact ${event.title} just released (${Math.round(minutesAfter)} min ago)`,
          shouldBlock: true
        };
      }
    }
    
    return { nearEvent: false, shouldBlock: false, reason: 'No high-impact news nearby' };
  }

  getRelevantCurrencies(symbol) {
    const currencies = [];
    if (symbol.includes('USD')) currencies.push('USD');
    if (symbol.includes('EUR')) currencies.push('EUR');
    if (symbol.includes('GBP')) currencies.push('GBP');
    if (symbol.includes('JPY')) currencies.push('JPY');
    if (symbol.includes('AUD')) currencies.push('AUD');
    if (symbol.includes('NZD')) currencies.push('NZD');
    if (symbol.includes('CAD')) currencies.push('CAD');
    if (symbol.includes('CHF')) currencies.push('CHF');
    return currencies;
  }

  adjustConfidenceForNewsSentiment(confidence, direction, symbol) {
    const newsCheck = this.checkHighImpactNewsProximity(symbol);
    
    if (newsCheck.nearEvent && !newsCheck.shouldBlock) {
      return confidence * 0.85;
    }
    
    return confidence;
  }

  recordTradeOutcome(won, profit = 0) {
    this.equityCurve.push({
      won,
      profit,
      timestamp: Date.now()
    });
    
    if (this.equityCurve.length > 100) {
      this.equityCurve = this.equityCurve.slice(-100);
    }
    
    if (won) {
      this.consecutiveLosses = 0;
    } else {
      this.consecutiveLosses++;
      
      if (this.consecutiveLosses >= 5) {
        this.tradingPaused = true;
        this.pausedUntil = Date.now() + 3600000;
        console.log(`   🛑 [Equity Curve] Trading PAUSED after ${this.consecutiveLosses} consecutive losses (1 hour cooldown)`);
      }
    }
  }

  checkTradingPauseStatus() {
    if (!this.tradingPaused) {
      return { isPaused: false, reason: null };
    }
    
    const now = Date.now();
    if (now >= this.pausedUntil) {
      this.tradingPaused = false;
      this.consecutiveLosses = 0;
      console.log(`   ✅ [Equity Curve] Trading RESUMED after cooldown period`);
      return { isPaused: false, reason: 'Cooldown period ended' };
    }
    
    const remainingMinutes = Math.ceil((this.pausedUntil - now) / 60000);
    return { 
      isPaused: true, 
      reason: `Trading paused due to ${this.consecutiveLosses} consecutive losses`,
      remainingMinutes
    };
  }

  getEquityCurveMetrics() {
    if (this.equityCurve.length < 20) {
      return { 
        winRate: 0, 
        recentWinRate: 0, 
        positionSizeMultiplier: 1.0,
        status: 'insufficient_data'
      };
    }
    
    const last20 = this.equityCurve.slice(-20);
    const last50 = this.equityCurve.slice(-50);
    const last100 = this.equityCurve;
    
    const winRate20 = last20.filter(t => t.won).length / last20.length;
    const winRate50 = last50.length >= 50 ? last50.filter(t => t.won).length / last50.length : winRate20;
    const winRate100 = last100.length >= 100 ? last100.filter(t => t.won).length / last100.length : winRate50;
    
    let positionSizeMultiplier = 1.0;
    let status = 'normal';
    
    if (winRate20 < 0.50) {
      positionSizeMultiplier = 0.5;
      status = 'drawdown';
    } else if (winRate20 > 0.70) {
      positionSizeMultiplier = 1.5;
      status = 'hot_streak';
    }
    
    return {
      winRate20,
      winRate50,
      winRate100,
      positionSizeMultiplier,
      status,
      totalTrades: this.equityCurve.length,
      consecutiveLosses: this.consecutiveLosses
    };
  }

  getEquityCurveAdjustment() {
    const metrics = this.getEquityCurveMetrics();
    
    if (metrics.status === 'drawdown') {
      return { 
        confidenceMultiplier: 0.90, 
        positionSizeMultiplier: 0.5,
        reason: `Drawdown mode (${(metrics.winRate20 * 100).toFixed(0)}% win rate over last 20 trades)`
      };
    } else if (metrics.status === 'hot_streak') {
      return { 
        confidenceMultiplier: 1.05, 
        positionSizeMultiplier: 1.5,
        reason: `Hot streak (${(metrics.winRate20 * 100).toFixed(0)}% win rate over last 20 trades)`
      };
    }
    
    return { 
      confidenceMultiplier: 1.0, 
      positionSizeMultiplier: 1.0,
      reason: 'Normal equity curve'
    };
  }
}
