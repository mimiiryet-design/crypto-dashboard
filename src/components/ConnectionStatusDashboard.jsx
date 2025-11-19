/**
 * Connection Status Dashboard
 * 
 * Displays real-time status of all connections:
 * - Backend Server (Node.js)
 * - Puppeteer Browser (automated trading)
 * - Frontend (React dashboard)
 * 
 * Features:
 * - Real-time status updates
 * - Connection latency display
 * - Auto-recovery status tracking
 * - Operation queue monitoring
 * - Detailed health summaries
 */

import React, { useState, useEffect, useCallback } from 'react';

export function ConnectionStatusDashboard({ connectionManager }) {
  const [status, setStatus] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  // Periodically fetch connection status
  const updateStatus = useCallback(() => {
    if (!connectionManager) return;
    
    const currentStatus = connectionManager.getStatus();
    setStatus(currentStatus);
    setLastUpdate(new Date());
  }, [connectionManager]);

  // Setup interval for status updates
  useEffect(() => {
    updateStatus();
    const interval = setInterval(updateStatus, 2000);

    // Subscribe to connection events for real-time updates
    if (connectionManager) {
      const events = ['connection-lost', 'connection-restored', 'recovery-failed'];
      events.forEach(event => {
        connectionManager.on(event, updateStatus);
      });
    }

    return () => clearInterval(interval);
  }, [connectionManager, updateStatus]);

  if (!connectionManager || !status) {
    return (
      <div className="bg-gray-900 border border-gray-700 rounded-lg p-4">
        <div className="text-gray-400">Connection manager not initialized</div>
      </div>
    );
  }

  const getStatusColor = (connStatus) => {
    if (connStatus === 'connected') return 'text-green-400';
    if (connStatus === 'disconnected') return 'text-red-400';
    if (connStatus === 'error') return 'text-red-500';
    return 'text-yellow-400';
  };

  const getStatusBgColor = (connStatus) => {
    if (connStatus === 'connected') return 'bg-green-900 border-green-700';
    if (connStatus === 'disconnected') return 'bg-red-900 border-red-700';
    if (connStatus === 'error') return 'bg-red-900 border-red-700';
    return 'bg-yellow-900 border-yellow-700';
  };

  const getHealthColor = (overallStatus) => {
    if (overallStatus === 'healthy') return 'bg-green-900 text-green-100 border-green-700';
    if (overallStatus === 'degraded') return 'bg-yellow-900 text-yellow-100 border-yellow-700';
    if (overallStatus === 'critical') return 'bg-orange-900 text-orange-100 border-orange-700';
    return 'bg-red-900 text-red-100 border-red-700';
  };

  const getHealthIcon = (overallStatus) => {
    if (overallStatus === 'healthy') return '🟢';
    if (overallStatus === 'degraded') return '🟡';
    if (overallStatus === 'critical') return '🟠';
    return '🔴';
  };

  const backend = status.connections.backend;
  const puppeteer = status.connections.puppeteer;
  const frontend = status.connections.frontend;
  const overall = status.overall;

  return (
    <div className="space-y-4">
      {/* Overall Status Header */}
      <div className={`border rounded-lg p-4 cursor-pointer transition-all ${getHealthColor(overall)}`}
           onClick={() => setIsExpanded(!isExpanded)}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="text-3xl">{getHealthIcon(overall)}</span>
            <div>
              <div className="text-lg font-bold">
                {overall.toUpperCase()}
              </div>
              <div className="text-sm opacity-75">
                Last updated: {lastUpdate.toLocaleTimeString()}
              </div>
            </div>
          </div>
          <div className="text-2xl">
            {isExpanded ? '▼' : '▶'}
          </div>
        </div>
      </div>

      {/* Expanded Details */}
      {isExpanded && (
        <div className="space-y-4 bg-gray-800 border border-gray-700 rounded-lg p-6">
          {/* Backend Status */}
          <div className={`border-l-4 pl-4 py-3 rounded ${getStatusBgColor(backend.status)}`}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-lg flex items-center space-x-2">
                <span className={`${getStatusColor(backend.status)} text-xl`}>📡</span>
                <span>Backend Server</span>
              </h3>
              <span className={`px-3 py-1 rounded text-sm font-mono ${getStatusColor(backend.status)}`}>
                {backend.status.toUpperCase()}
              </span>
            </div>
            
            <div className="space-y-1 text-sm text-gray-300">
              <div>Checks: <span className="text-gray-100">{backend.checkCount}</span></div>
              <div>Failures: <span className="text-gray-100">{backend.failureCount}</span></div>
              {backend.latency && (
                <div>Latency: <span className="text-gray-100">{backend.latency}ms</span></div>
              )}
              {backend.lastConnected && (
                <div>Last Connected: <span className="text-gray-100">{new Date(backend.lastConnected).toLocaleTimeString()}</span></div>
              )}
              {backend.recovering && (
                <div className="text-yellow-300 mt-2 flex items-center space-x-2">
                  <span>⚠️ Recovering</span>
                  <span>({backend.recoveryAttempts} attempts)</span>
                </div>
              )}
              {backend.error && (
                <div className="text-red-300 mt-2">Error: {backend.error}</div>
              )}
            </div>
          </div>

          {/* Puppeteer Status */}
          <div className={`border-l-4 pl-4 py-3 rounded ${getStatusBgColor(puppeteer.status)}`}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-lg flex items-center space-x-2">
                <span className={`${getStatusColor(puppeteer.status)} text-xl`}>🤖</span>
                <span>Puppeteer Bot</span>
              </h3>
              <span className={`px-3 py-1 rounded text-sm font-mono ${getStatusColor(puppeteer.status)}`}>
                {puppeteer.status.toUpperCase()}
              </span>
            </div>

            <div className="space-y-1 text-sm text-gray-300">
              <div>Bot State: <span className="text-gray-100 capitalize">{puppeteer.botState}</span></div>
              <div>Checks: <span className="text-gray-100">{puppeteer.checkCount}</span></div>
              <div>Failures: <span className="text-gray-100">{puppeteer.failureCount}</span></div>
              {puppeteer.lastConnected && (
                <div>Last Connected: <span className="text-gray-100">{new Date(puppeteer.lastConnected).toLocaleTimeString()}</span></div>
              )}
              {puppeteer.recovering && (
                <div className="text-yellow-300 mt-2 flex items-center space-x-2">
                  <span>⚠️ Recovering</span>
                  <span>({puppeteer.recoveryAttempts} attempts)</span>
                </div>
              )}
              {puppeteer.error && (
                <div className="text-red-300 mt-2">Error: {puppeteer.error}</div>
              )}
            </div>
          </div>

          {/* Frontend Status */}
          <div className={`border-l-4 pl-4 py-3 rounded ${getStatusBgColor(frontend.status)}`}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-lg flex items-center space-x-2">
                <span className={`${getStatusColor(frontend.status)} text-xl`}>⚛️</span>
                <span>Frontend Dashboard</span>
              </h3>
              <span className={`px-3 py-1 rounded text-sm font-mono ${getStatusColor(frontend.status)}`}>
                {frontend.status.toUpperCase()}
              </span>
            </div>

            <div className="space-y-1 text-sm text-gray-300">
              <div>Checks: <span className="text-gray-100">{frontend.checkCount}</span></div>
            </div>
          </div>

          {/* Operation Queue Status */}
          {status.queue && (
            <div className="bg-gray-700 border border-gray-600 rounded p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold flex items-center space-x-2">
                  <span>📋</span>
                  <span>Operation Queue</span>
                </h3>
                <span className="text-sm px-2 py-1 bg-gray-600 rounded">
                  {status.queue.size} pending
                </span>
              </div>

              {status.queue.size > 0 && (
                <div className="space-y-2">
                  <div className="text-sm text-gray-300">
                    {status.queue.isProcessing ? (
                      <span className="text-blue-300 flex items-center space-x-2">
                        <span>⏳</span>
                        <span>Processing queued operations...</span>
                      </span>
                    ) : (
                      <span className="text-yellow-300 flex items-center space-x-2">
                        <span>⏸️</span>
                        <span>Waiting for connection to resume</span>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Health Summary */}
          {status.health && status.health.length > 0 && (
            <div className="bg-orange-900 border border-orange-700 rounded p-4">
              <h3 className="font-bold mb-2 flex items-center space-x-2">
                <span>⚠️</span>
                <span>Issues Detected</span>
              </h3>
              <ul className="space-y-1 text-sm text-orange-100">
                {status.health.map((issue, idx) => (
                  <li key={idx} className="flex items-center space-x-2">
                    <span>•</span>
                    <span>{issue}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Refresh Button */}
          <div className="pt-2">
            <button
              onClick={updateStatus}
              className="w-full bg-blue-900 hover:bg-blue-800 text-blue-100 font-mono py-2 px-4 rounded transition-colors"
            >
              🔄 Refresh Status
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ConnectionStatusDashboard;
