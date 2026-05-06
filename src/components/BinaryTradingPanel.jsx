import React, { useState, useEffect, useRef, useCallback } from 'react';
import { UltraFastScalpSignals } from '../services/UltraFastScalpSignals';
import { BinaryOptionsStrategy } from '../services/BinaryOptionsStrategy';
import { OptimizedMarketDataService } from '../services/OptimizedMarketDataService';
import { MultiTimeframeADXFilter } from '../services/MultiTimeframeADXFilter';

const BinaryTradingPanel = ({ symbol: parentSymbol = 'BTC-USDT' }) => {
  const [activeTab, setActiveTab] = useState('active');
  const [isRunning, setIsRunning] = useState(false);
  const [activeTrades, setActiveTrades] = useState([]);
  const [closedTrades, setClosedTrades] = useState([]);
  const [stats, setStats] = useState({
    tradesExecuted: 0,
    wins: 0,
    losses: 0,
    winRate: 0,
    totalProfit: 0,
    profitFactor: 0,
    expectancy: 0
  });
  const [settings, setSettings] = useState({
    minConfidence: 0.60,
    autoExecute: true,
    maxActiveTrades: 3,
    refreshInterval: 500,
    showDebug: false,
    enableMTFFilter: true
  });
  const [mtfStats, setMtfStats] = useState({
    checksPerformed: 0,
    confirmed: 0,
    rejected: 0,
    confirmationRate: 0
  });
  const [currentPrices, setCurrentPrices] = useState({});
  const [showSettings, setShowSettings] = useState(false);

  const binaryStrategyRef = useRef(new BinaryOptionsStrategy({ debug: settings.showDebug }));
  const signalGeneratorRef = useRef(new UltraFastScalpSignals({ debug: false }));
  const marketDataRef = useRef(new OptimizedMarketDataService());
  const mtfFilterRef = useRef(new MultiTimeframeADXFilter(new OptimizedMarketDataService(), { 
    debug: false,
    enabled: true 
  }));
  const activeTradesMapRef = useRef(new Map());
  const tradingLoopRef = useRef(null);
  const lastSignalTimeRef = useRef({});

  useEffect(() => {
    return () => {
      if (tradingLoopRef.current) {
        clearInterval(tradingLoopRef.current);
      }
    };
  }, []);

  const checkAndExecuteSignals = useCallback(async (priceData, symbol) => {
    if (priceData.length < 50) return;

    const signals = signalGeneratorRef.current.generateAllSignals(priceData, symbol);
    if (signals.length === 0) return;

    const topSignal = signals[0];
    const validation = binaryStrategyRef.current.validateSignalForBinary(topSignal);

    if (!validation.isValid) {
      if (settings.showDebug) {
        console.log(`[Binary] Signal rejected: ${validation.reason}`);
      }
      return;
    }

    if (settings.enableMTFFilter) {
      const mtfConfirm = await mtfFilterRef.current.confirmSignal(topSignal, symbol);
      setMtfStats(mtfFilterRef.current.getStats());

      if (!mtfConfirm.confirmed) {
        if (settings.showDebug) {
          console.log(`[Binary] MTF Filter: ${mtfConfirm.reason}`);
        }
        return;
      }
    }

    const lastSignalTime = lastSignalTimeRef.current[symbol] || 0;
    const timeSinceLastSignal = Date.now() - lastSignalTime;

    if (timeSinceLastSignal < 5000) {
      if (settings.showDebug) {
        console.log(`[Binary] Throttling: ${timeSinceLastSignal}ms since last signal`);
      }
      return;
    }

    if (!settings.autoExecute) return;

    const currentPrice = priceData[priceData.length - 1].close;
    const activeBinaryTrades = Array.from(activeTradesMapRef.current.values());

    if (activeBinaryTrades.length >= settings.maxActiveTrades) {
      if (settings.showDebug) {
        console.log(`[Binary] Max active trades reached (${activeBinaryTrades.length})`);
      }
      return;
    }

    const trade = binaryStrategyRef.current.createBinaryTrade(
      topSignal,
      currentPrice,
      Date.now(),
      symbol
    );

    activeTradesMapRef.current.set(trade.id, trade);
    lastSignalTimeRef.current[symbol] = Date.now();

    console.log(`[📊 Binary] EXECUTED: ${topSignal.direction.toUpperCase()} @ ${currentPrice.toFixed(2)} (Conf: ${(topSignal.confidence * 100).toFixed(0)}%)`);
  }, [settings, settings.enableMTFFilter]);

  const updateAndCloseExpiredTrades = useCallback((currentPrices) => {
    const now = Date.now();
    const closedThisRound = [];

    activeTradesMapRef.current.forEach((trade, tradeId) => {
      const currentPrice = currentPrices[trade.symbol];
      if (!currentPrice) return;

      binaryStrategyRef.current.updateTradeWithPrice(tradeId, currentPrice, now);

      if (now >= trade.expiryTime) {
        const closedTrade = binaryStrategyRef.current.closeBinaryTrade(
          tradeId,
          currentPrice,
          now
        );

        if (closedTrade) {
          activeTradesMapRef.current.delete(tradeId);
          closedThisRound.push(closedTrade);
        }
      }
    });

    if (closedThisRound.length > 0) {
      setClosedTrades(prev => [...closedThisRound, ...prev].slice(0, 50));
      updateStats();
    }
  }, []);

  const updateStats = useCallback(() => {
    const report = binaryStrategyRef.current.generateBinaryReport();
    setStats({
      tradesExecuted: report.totalTrades,
      wins: report.totalWins,
      losses: report.totalLosses,
      winRate: parseFloat(report.winRate),
      totalProfit: parseFloat(report.totalProfitLoss),
      profitFactor: parseFloat(report.profitFactor),
      expectancy: parseFloat(report.expectancy)
    });
  }, []);

  useEffect(() => {
    if (!isRunning) {
      if (tradingLoopRef.current) {
        clearInterval(tradingLoopRef.current);
        tradingLoopRef.current = null;
      }
      return;
    }

    tradingLoopRef.current = setInterval(async () => {
      try {
        const priceData1m = await marketDataRef.current.getHistoricalDataOptimized(
          parentSymbol,
          '1m',
          100
        );

        if (!priceData1m || priceData1m.length === 0) return;

        const currentPrice = priceData1m[priceData1m.length - 1].close;
        setCurrentPrices(prev => ({ ...prev, [parentSymbol]: currentPrice }));

        await checkAndExecuteSignals(priceData1m, parentSymbol);
        updateAndCloseExpiredTrades({ [parentSymbol]: currentPrice });

        setActiveTrades(Array.from(activeTradesMapRef.current.values()));
      } catch (error) {
        console.error('[Binary] Trading loop error:', error);
      }
    }, settings.refreshInterval);

    return () => {
      if (tradingLoopRef.current) {
        clearInterval(tradingLoopRef.current);
      }
    };
  }, [isRunning, parentSymbol, settings.refreshInterval, checkAndExecuteSignals, updateAndCloseExpiredTrades]);

  return (
    <div className="binary-trading-panel bg-gradient-to-b from-slate-900 to-slate-950 rounded-lg border border-slate-700 p-6 text-white">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <span className="text-cyan-400">⚡</span> BINARY OPTIONS (1M)
          <span className={`ml-2 px-3 py-1 rounded-full text-sm ${isRunning ? 'bg-green-500/30 text-green-300' : 'bg-red-500/30 text-red-300'}`}>
            {isRunning ? '🟢 LIVE' : '🔴 STOPPED'}
          </span>
        </h2>
        <div className="flex gap-2">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded font-semibold text-sm"
          >
            ⚙️ Settings
          </button>
          <button
            onClick={() => setIsRunning(!isRunning)}
            className={`px-6 py-2 rounded font-semibold text-sm ${
              isRunning
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            {isRunning ? '⏹️ Stop' : '▶️ Start'}
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="mb-6 p-4 bg-slate-800 rounded border border-slate-600">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold mb-2">Min Confidence</label>
              <input
                type="range"
                min="0.50"
                max="0.80"
                step="0.05"
                value={settings.minConfidence}
                onChange={(e) => setSettings(prev => ({ ...prev, minConfidence: parseFloat(e.target.value) }))}
                className="w-full"
              />
              <div className="text-xs text-gray-400 mt-1">{(settings.minConfidence * 100).toFixed(0)}%</div>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2">Max Active Trades</label>
              <input
                type="number"
                min="1"
                max="10"
                value={settings.maxActiveTrades}
                onChange={(e) => setSettings(prev => ({ ...prev, maxActiveTrades: parseInt(e.target.value) }))}
                className="w-full px-2 py-1 bg-slate-700 rounded text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2">
                <input
                  type="checkbox"
                  checked={settings.autoExecute}
                  onChange={(e) => setSettings(prev => ({ ...prev, autoExecute: e.target.checked }))}
                  className="mr-2"
                />
                Auto Execute
              </label>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2">
                <input
                  type="checkbox"
                  checked={settings.showDebug}
                  onChange={(e) => setSettings(prev => ({ ...prev, showDebug: e.target.checked }))}
                  className="mr-2"
                />
                Debug Mode
              </label>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2">
                <input
                  type="checkbox"
                  checked={settings.enableMTFFilter}
                  onChange={(e) => {
                    setSettings(prev => ({ ...prev, enableMTFFilter: e.target.checked }));
                    mtfFilterRef.current.setEnabled(e.target.checked);
                  }}
                  className="mr-2"
                />
                3m/5m ADX Filter
              </label>
            </div>
          </div>

          {settings.enableMTFFilter && (
            <div className="mt-4 p-3 bg-slate-700 rounded border border-slate-600">
              <div className="text-sm font-semibold mb-2">📊 MTF Filter Stats</div>
              <div className="grid grid-cols-4 gap-2 text-xs">
                <div>
                  <div className="text-gray-400">Checks</div>
                  <div className="text-cyan-400 font-semibold">{mtfStats.checksPerformed}</div>
                </div>
                <div>
                  <div className="text-gray-400">Confirmed</div>
                  <div className="text-green-400 font-semibold">{mtfStats.confirmed}</div>
                </div>
                <div>
                  <div className="text-gray-400">Rejected</div>
                  <div className="text-red-400 font-semibold">{mtfStats.rejected}</div>
                </div>
                <div>
                  <div className="text-gray-400">Rate</div>
                  <div className="text-yellow-400 font-semibold">{mtfStats.confirmationRate}%</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-6 gap-4 mb-6">
        <div className="bg-slate-800 p-3 rounded border border-slate-600">
          <div className="text-xs text-gray-400">Trades</div>
          <div className="text-xl font-bold text-cyan-400">{stats.tradesExecuted}</div>
        </div>
        <div className="bg-slate-800 p-3 rounded border border-slate-600">
          <div className="text-xs text-gray-400">Win Rate</div>
          <div className="text-xl font-bold text-green-400">{stats.winRate.toFixed(1)}%</div>
        </div>
        <div className="bg-slate-800 p-3 rounded border border-slate-600">
          <div className="text-xs text-gray-400">Wins</div>
          <div className="text-xl font-bold text-green-400">{stats.wins}</div>
        </div>
        <div className="bg-slate-800 p-3 rounded border border-slate-600">
          <div className="text-xs text-gray-400">Losses</div>
          <div className="text-xl font-bold text-red-400">{stats.losses}</div>
        </div>
        <div className="bg-slate-800 p-3 rounded border border-slate-600">
          <div className="text-xs text-gray-400">Profit</div>
          <div className={`text-xl font-bold ${stats.totalProfit > 0 ? 'text-green-400' : stats.totalProfit < 0 ? 'text-red-400' : 'text-gray-400'}`}>
            {stats.totalProfit.toFixed(2)}%
          </div>
        </div>
        <div className="bg-slate-800 p-3 rounded border border-slate-600">
          <div className="text-xs text-gray-400">Profit Factor</div>
          <div className="text-xl font-bold text-blue-400">{stats.profitFactor.toFixed(2)}</div>
        </div>
      </div>

      <div className="mb-6">
        <div className="flex gap-2 mb-4 border-b border-slate-700">
          <button
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 font-semibold text-sm ${
              activeTab === 'active'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-gray-400 hover:text-gray-300'
            }`}
          >
            Active ({activeTrades.length})
          </button>
          <button
            onClick={() => setActiveTab('closed')}
            className={`px-4 py-2 font-semibold text-sm ${
              activeTab === 'closed'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-gray-400 hover:text-gray-300'
            }`}
          >
            Closed ({closedTrades.length})
          </button>
        </div>

        {activeTab === 'active' && (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {activeTrades.length === 0 ? (
              <div className="text-gray-500 text-center py-8">No active trades</div>
            ) : (
              activeTrades.map(trade => {
                const timeLeft = Math.max(0, (trade.expiryTime - Date.now()) / 1000);
                const currentPrice = currentPrices[trade.symbol] || trade.entryPrice;
                const priceChange = ((currentPrice - trade.entryPrice) / trade.entryPrice) * 100;
                const isWinning = (trade.direction === 'buy' && priceChange > 0) || (trade.direction === 'sell' && priceChange < 0);

                return (
                  <div
                    key={trade.id}
                    className={`p-3 rounded border ${
                      isWinning
                        ? 'bg-green-950 border-green-700'
                        : 'bg-red-950 border-red-700'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-semibold">{trade.symbol}</div>
                        <div className="text-xs text-gray-400">
                          {trade.direction.toUpperCase()} @ ${trade.entryPrice.toFixed(2)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`font-semibold ${isWinning ? 'text-green-400' : 'text-red-400'}`}>
                          {priceChange.toFixed(3)}%
                        </div>
                        <div className="text-xs text-gray-400">{timeLeft.toFixed(0)}s left</div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'closed' && (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {closedTrades.length === 0 ? (
              <div className="text-gray-500 text-center py-8">No closed trades</div>
            ) : (
              closedTrades.map(trade => (
                <div
                  key={trade.id}
                  className={`p-3 rounded border ${
                    trade.result === 'WIN'
                      ? 'bg-green-950 border-green-700'
                      : 'bg-red-950 border-red-700'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-semibold">{trade.symbol}</div>
                      <div className="text-xs text-gray-400">
                        {trade.direction.toUpperCase()} @ ${trade.entryPrice.toFixed(2)} → ${trade.exitPrice.toFixed(2)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-semibold ${trade.result === 'WIN' ? 'text-green-400' : 'text-red-400'}`}>
                        {trade.result === 'WIN' ? '✅' : '❌'} {(trade.profitLoss * 100).toFixed(2)}%
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <div className="text-xs text-gray-500 text-center">
        {isRunning ? `Updates every ${settings.refreshInterval}ms | ${symbol}` : 'Trading panel stopped'}
      </div>
    </div>
  );
};

export default BinaryTradingPanel;
