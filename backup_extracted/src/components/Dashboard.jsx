import React from 'react';
import CoinbaseAuthTest from './CoinbaseAuthTest';
import CoinbaseDebugTest from './CoinbaseDebugTest';
import CoinbaseSimpleTest from './CoinbaseSimpleTest';
import CoinbaseJWTAnalyzer from './CoinbaseJWTAnalyzer';

function Dashboard() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-white mb-6">Crypto Dashboard</h1>
      
      {/* JWT Analyzer First */}
      <div className="mb-6">
        <CoinbaseJWTAnalyzer />
      </div>
      
      {/* Simple Test */}
      <div className="mb-6">
        <CoinbaseSimpleTest />
      </div>
      
      {/* Coinbase Debug Test */}
      <div className="mb-6">
        <CoinbaseDebugTest />
      </div>
      
      {/* Coinbase Authentication Test */}
      <div className="mb-6">
        <CoinbaseAuthTest />
      </div>
      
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