import React, { useEffect, useState } from 'react';
import IQCentTradingPanel from './IQCentTradingPanel';
import ScalpTradingPanel from './ScalpTradingPanel';
import MLScalpTradingPanel from './MLScalpTradingPanel';
import InfiniteCapabilitiesMonitor from './InfiniteCapabilitiesMonitor';
// Commented out diagnostic test components that were causing CORS errors
// import CoinbaseAuthTest from './CoinbaseAuthTest';
// import CoinbaseDebugTest from './CoinbaseDebugTest';
// import CoinbaseSimpleTest from './CoinbaseSimpleTest';
// import CoinbaseJWTAnalyzer from './CoinbaseJWTAnalyzer';
import { botControlService } from '../services/BotControlService';

function Dashboard() {
  const [showInfiniteMonitor, setShowInfiniteMonitor] = useState(false);
  const [showScalpPanel, setShowScalpPanel] = useState(false);
  const [showMLScalpPanel, setShowMLScalpPanel] = useState(false);

  // Initialize bot control service on component mount
  useEffect(() => {
    console.log('✅ Dashboard mounted - BotControlService initialized');
    console.log('   Listening for: bot-control, iqcent-signal events');
  }, []);
  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-white">Crypto Dashboard</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setShowScalpPanel(!showScalpPanel)}
            className={`px-4 py-2 rounded font-semibold transition-all ${
              showScalpPanel
                ? 'bg-orange-600 hover:bg-orange-700 text-white'
                : 'bg-gray-700 hover:bg-gray-600 text-gray-100'
            }`}
          >
            {showScalpPanel ? '✖️ Close Scalp' : '⚡ Scalp Trading'}
          </button>
          <button
            onClick={() => setShowMLScalpPanel(!showMLScalpPanel)}
            className={`px-4 py-2 rounded font-semibold transition-all ${
              showMLScalpPanel
                ? 'bg-purple-600 hover:bg-purple-700 text-white'
                : 'bg-gray-700 hover:bg-gray-600 text-gray-100'
            }`}
          >
            {showMLScalpPanel ? '✖️ Close ML Scalp' : '🤖 ML Scalp'}
          </button>
          <button
            onClick={() => setShowInfiniteMonitor(!showInfiniteMonitor)}
            className={`px-4 py-2 rounded font-semibold transition-all ${
              showInfiniteMonitor
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-gray-700 hover:bg-gray-600 text-gray-100'
            }`}
          >
            {showInfiniteMonitor ? '✖️ Close Monitor' : '⚡ Open Infinite Monitor'}
          </button>
        </div>
      </div>
      
      {/* ⚡ SCALP TRADING PANEL - Real-time signal generation */}
      {showScalpPanel && (
        <div className="mb-6">
          <ScalpTradingPanel />
        </div>
      )}

      {/* 🤖 ML-POWERED SCALP TRADING PANEL - Advanced ML signals */}
      {showMLScalpPanel && (
        <div className="mb-6">
          <MLScalpTradingPanel symbol="BTC-USDT" isRunning={true} autoExecute={false} />
        </div>
      )}
      
      {/* IQCent Trading Portal - BOT CONTROL */}
      <div className="mb-6">
        <IQCentTradingPanel />
      </div>
      
      {/* Infinite Capabilities Monitor - AI Analysis Engine */}
      {showInfiniteMonitor && (
        <div className="mb-6">
          <InfiniteCapabilitiesMonitor />
        </div>
      )}
      
      {/* Diagnostic test components commented out to avoid CORS errors */}
      {/* JWT Analyzer First */}
      {/* <div className="mb-6">
        <CoinbaseJWTAnalyzer />
      </div>
      
      Simple Test 
      <div className="mb-6">
        <CoinbaseSimpleTest />
      </div>
      
      Coinbase Debug Test 
      <div className="mb-6">
        <CoinbaseDebugTest />
      </div>
      
      Coinbase Authentication Test 
      <div className="mb-6">
        <CoinbaseAuthTest />
      </div> */}
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-gray-400 text-sm font-medium">Market Overview</h3>
          <div className="text-white mt-2">
            Market data will be displayed here
          </div>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-gray-400 text-sm font-medium">Portfolio</h3>
          <div className="text-white mt-2">
            Portfolio information will be displayed here
          </div>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-gray-400 text-sm font-medium">Trading</h3>
          <div className="text-white mt-2">
            Trading tools will be displayed here
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;