/**
 * Unified Connection Manager
 * 
 * Monitors and maintains connections across three layers:
 * 1. Backend Server (Node.js Puppeteer bot)
 * 2. Puppeteer Browser (automated trading browser)
 * 3. Frontend (React dashboard)
 * 
 * Features:
 * - Periodic health checks for all connections
 * - Automatic reconnection with exponential backoff
 * - Event notifications on connection state changes
 * - Operation queue when connections are lost
 * - Detailed connection status and diagnostics
 * - Recovery strategies for different failure scenarios
 */

export class UnifiedConnectionManager {
  constructor(backendUrl = 'http://localhost:3001', options = {}) {
    // Configuration
    this.backendUrl = backendUrl;
    this.options = {
      healthCheckInterval: options.healthCheckInterval || 5000,      // 5s between checks
      healthCheckTimeout: options.healthCheckTimeout || 3000,        // 3s timeout per check
      reconnectBackoffStart: options.reconnectBackoffStart || 1000,  // 1s initial backoff
      reconnectBackoffMax: options.reconnectBackoffMax || 30000,     // 30s max backoff
      reconnectBackoffMultiplier: options.reconnectBackoffMultiplier || 1.5,
      maxReconnectAttempts: options.maxReconnectAttempts || 10,
      debug: options.debug !== false
    };

    // Connection states
    this.connections = {
      backend: {
        status: 'unknown',          // 'connected', 'disconnected', 'error', 'unknown'
        lastCheck: null,
        lastConnected: null,
        checkCount: 0,
        failureCount: 0,
        latency: null,
        error: null,
        recovering: false,
        recoveryAttempts: 0
      },
      puppeteer: {
        status: 'unknown',
        lastCheck: null,
        lastConnected: null,
        checkCount: 0,
        failureCount: 0,
        botState: 'disconnected',   // Reflects PuppeteerBotClient state
        error: null,
        recovering: false,
        recoveryAttempts: 0
      },
      frontend: {
        status: 'connected',        // Frontend always connected (it's running this code!)
        lastCheck: null,
        checkCount: 0
      }
    };

    // Event listeners
    this.listeners = new Map();

    // Operation queue for when connections are lost
    this.operationQueue = [];
    this.isProcessingQueue = false;

    // Recovery management
    this.recoveryCallbacks = new Map();
    this.reconnectDelays = {
      backend: 0,
      puppeteer: 0
    };

    // Start monitoring
    this.healthCheckTimer = null;
    this.startHealthChecks();

    this.log('🟢 [UnifiedConnectionManager] Initialized and monitoring started');
  }

  /**
   * Start periodic health checks
   */
  startHealthChecks() {
    if (this.healthCheckTimer) clearInterval(this.healthCheckTimer);

    this.healthCheckTimer = setInterval(async () => {
      try {
        await this.performAllHealthChecks();
      } catch (error) {
        this.log('❌ [HealthCheck] Unexpected error during health checks:', error.message);
      }
    }, this.options.healthCheckInterval);
  }

  /**
   * Perform all health checks in parallel
   */
  async performAllHealthChecks() {
    const results = await Promise.allSettled([
      this.checkBackendHealth(),
      this.checkPuppeteerHealth(),
      this.checkFrontendHealth()
    ]);

    // Process queue if connections are restored
    if (this.isQueueProcessingNeeded()) {
      this.startQueueProcessor();
    }
  }

  /**
   * Check backend server health
   */
  async checkBackendHealth() {
    const startTime = Date.now();
    const conn = this.connections.backend;
    conn.checkCount++;
    conn.lastCheck = new Date();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.options.healthCheckTimeout);

      const response = await fetch(`${this.backendUrl}/api/health`, {
        method: 'GET',
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        conn.status = 'connected';
        conn.lastConnected = new Date();
        conn.latency = Date.now() - startTime;
        conn.failureCount = 0;
        conn.error = null;

        // Update bot state from backend response
        if (data.botState) {
          conn.botState = data.botState;
        }

        // Stop recovery if it was in progress
        if (conn.recovering) {
          this.log('✅ [Backend] Reconnected successfully');
          conn.recovering = false;
          conn.recoveryAttempts = 0;
          this.emit('connection-restored', { type: 'backend', latency: conn.latency });
        }

        return { connected: true, data };
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      conn.status = 'disconnected';
      conn.failureCount++;
      conn.error = error.message;

      // Start recovery if not already recovering
      if (!conn.recovering && conn.failureCount >= 2) {
        conn.recovering = true;
        this.log(`⚠️  [Backend] Connection lost. Starting recovery...`);
        this.emit('connection-lost', { type: 'backend', error: error.message });
        this.startBackendRecovery();
      }

      return { connected: false, error: error.message };
    }
  }

  /**
   * Check Puppeteer/Bot connection status
   */
  async checkPuppeteerHealth() {
    const conn = this.connections.puppeteer;
    conn.checkCount++;
    conn.lastCheck = new Date();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.options.healthCheckTimeout);

      const response = await fetch(`${this.backendUrl}/api/bot/status`, {
        method: 'GET',
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        conn.status = 'connected';
        conn.lastConnected = new Date();
        conn.botState = data.state || 'ready';
        conn.failureCount = 0;
        conn.error = null;

        // Stop recovery if it was in progress
        if (conn.recovering) {
          this.log('✅ [Puppeteer] Reconnected successfully');
          conn.recovering = false;
          conn.recoveryAttempts = 0;
          this.emit('connection-restored', { type: 'puppeteer', state: conn.botState });
        }

        return { connected: true, data };
      } else if (response.status === 503) {
        throw new Error('Bot recovering from crash');
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      conn.status = 'disconnected';
      conn.failureCount++;
      conn.error = error.message;

      // Start recovery if not already recovering
      if (!conn.recovering && conn.failureCount >= 2) {
        conn.recovering = true;
        this.log(`⚠️  [Puppeteer] Connection lost. Starting recovery...`);
        this.emit('connection-lost', { type: 'puppeteer', error: error.message });
        this.startPuppeteerRecovery();
      }

      return { connected: false, error: error.message };
    }
  }

  /**
   * Check frontend connection (always connected if this code is running)
   */
  async checkFrontendHealth() {
    const conn = this.connections.frontend;
    conn.checkCount++;
    conn.lastCheck = new Date();
    conn.status = 'connected';

    return { connected: true };
  }

  /**
   * Start backend recovery process
   */
  async startBackendRecovery() {
    const conn = this.connections.backend;
    const maxAttempts = this.options.maxReconnectAttempts;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      conn.recoveryAttempts = attempt;

      const backoffMs = Math.min(
        this.options.reconnectBackoffStart * Math.pow(this.options.reconnectBackoffMultiplier, attempt - 1),
        this.options.reconnectBackoffMax
      );

      this.log(`🔧 [Backend Recovery] Attempt ${attempt}/${maxAttempts}, waiting ${backoffMs}ms...`);

      await new Promise(resolve => setTimeout(resolve, backoffMs));

      // Try to reconnect
      const result = await this.checkBackendHealth();
      if (result.connected) {
        this.log('✅ [Backend] Recovery successful');
        return true;
      }
    }

    // Recovery exhausted
    conn.recovering = false;
    this.log('❌ [Backend] Recovery exhausted - manual intervention may be needed');
    this.emit('recovery-failed', { type: 'backend' });
    return false;
  }

  /**
   * Start Puppeteer recovery process
   */
  async startPuppeteerRecovery() {
    const conn = this.connections.puppeteer;
    const maxAttempts = 5;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      conn.recoveryAttempts = attempt;

      const backoffMs = Math.min(
        this.options.reconnectBackoffStart * Math.pow(this.options.reconnectBackoffMultiplier, attempt - 1),
        this.options.reconnectBackoffMax
      );

      this.log(`🔧 [Puppeteer Recovery] Attempt ${attempt}/${maxAttempts}, waiting ${backoffMs}ms...`);

      await new Promise(resolve => setTimeout(resolve, backoffMs));

      // Try to reinitialize bot via backend
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        const response = await fetch(`${this.backendUrl}/api/bot/init`, {
          method: 'POST',
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          this.log('✅ [Puppeteer] Recovery successful - bot reinitialized');
          conn.status = 'connected';
          conn.botState = 'ready';
          conn.recovering = false;
          return true;
        }
      } catch (error) {
        this.log(`⚠️  [Puppeteer Recovery] Attempt ${attempt} failed: ${error.message}`);
      }
    }

    // Recovery exhausted
    conn.recovering = false;
    this.log('❌ [Puppeteer] Recovery exhausted - manual reinitialization needed');
    this.emit('recovery-failed', { type: 'puppeteer' });
    return false;
  }

  /**
   * Check if queue processing is needed
   */
  isQueueProcessingNeeded() {
    return (
      this.operationQueue.length > 0 &&
      this.connections.backend.status === 'connected' &&
      !this.isProcessingQueue
    );
  }

  /**
   * Add operation to queue (when connections are lost)
   */
  queueOperation(operation, metadata = {}) {
    const queueItem = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      operation,
      metadata,
      timestamp: new Date(),
      retryCount: 0,
      maxRetries: 5
    };

    this.operationQueue.push(queueItem);
    this.log(`📋 [Queue] Operation queued: ${metadata.type || 'unknown'} (Queue size: ${this.operationQueue.length})`);

    // Start processing if backend is connected
    if (this.isQueueProcessingNeeded()) {
      this.startQueueProcessor();
    }

    return queueItem.id;
  }

  /**
   * Process queued operations when connections are restored
   */
  async startQueueProcessor() {
    if (this.isProcessingQueue || this.operationQueue.length === 0) return;

    this.isProcessingQueue = true;
    this.log(`🔄 [Queue] Starting to process ${this.operationQueue.length} queued operations...`);

    while (this.operationQueue.length > 0) {
      const queueItem = this.operationQueue[0];

      try {
        await queueItem.operation();
        this.operationQueue.shift();
        this.log(`✅ [Queue] Operation processed: ${queueItem.metadata.type || 'unknown'}`);
      } catch (error) {
        queueItem.retryCount++;

        if (queueItem.retryCount >= queueItem.maxRetries) {
          this.log(`❌ [Queue] Operation failed after ${queueItem.maxRetries} retries: ${error.message}`);
          this.operationQueue.shift();
          this.emit('queue-operation-failed', { queueItem, error: error.message });
        } else {
          this.log(`⚠️  [Queue] Operation retry ${queueItem.retryCount}/${queueItem.maxRetries}: ${error.message}`);
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      }
    }

    this.isProcessingQueue = false;
    this.log('✅ [Queue] All queued operations processed');
    this.emit('queue-complete');
  }

  /**
   * Get comprehensive connection status
   */
  getStatus() {
    return {
      timestamp: new Date(),
      overall: this.getOverallStatus(),
      connections: {
        backend: {
          ...this.connections.backend,
          recoveryInProgress: this.connections.backend.recovering
        },
        puppeteer: {
          ...this.connections.puppeteer,
          recoveryInProgress: this.connections.puppeteer.recovering
        },
        frontend: this.connections.frontend
      },
      queue: {
        size: this.operationQueue.length,
        isProcessing: this.isProcessingQueue
      },
      health: this.getHealthSummary()
    };
  }

  /**
   * Get overall connection status
   */
  getOverallStatus() {
    const backend = this.connections.backend.status;
    const puppeteer = this.connections.puppeteer.status;
    const frontend = this.connections.frontend.status;

    if (backend === 'connected' && puppeteer === 'connected' && frontend === 'connected') {
      return 'healthy';
    } else if (backend === 'connected' && frontend === 'connected') {
      return 'degraded';
    } else if (frontend === 'connected') {
      return 'critical';
    } else {
      return 'offline';
    }
  }

  /**
   * Get health summary for dashboard
   */
  getHealthSummary() {
    const summaries = [];

    if (this.connections.backend.status !== 'connected') {
      summaries.push(`Backend: ${this.connections.backend.status} (${this.connections.backend.error})`);
    }
    if (this.connections.puppeteer.status !== 'connected') {
      summaries.push(`Puppeteer: ${this.connections.puppeteer.status} (${this.connections.puppeteer.error})`);
    }
    if (this.connections.backend.recovering) {
      summaries.push(`Backend recovering (attempt ${this.connections.backend.recoveryAttempts})`);
    }
    if (this.connections.puppeteer.recovering) {
      summaries.push(`Puppeteer recovering (attempt ${this.connections.puppeteer.recoveryAttempts})`);
    }

    return summaries;
  }

  /**
   * Event listener management
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event);
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          this.log(`❌ [Event] Error in listener for ${event}:`, error.message);
        }
      });
    }
  }

  /**
   * Logging helper
   */
  log(message, data = null) {
    if (this.options.debug) {
      if (data) {
        console.log(message, data);
      } else {
        console.log(message);
      }
    }
  }

  /**
   * Cleanup
   */
  destroy() {
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }
    this.listeners.clear();
    this.operationQueue = [];
    this.log('🔴 [UnifiedConnectionManager] Destroyed');
  }
}

// Singleton instance
let singletonInstance = null;

export function getConnectionManager(backendUrl, options) {
  if (!singletonInstance) {
    singletonInstance = new UnifiedConnectionManager(backendUrl, options);
  }
  return singletonInstance;
}
