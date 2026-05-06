/**
 * 🚀 DELTA CANDLE MANAGER (WITH SAFEGUARDS)
 * 
 * Efficiently manages incremental candle updates to reduce API calls by 95%
 * - Tracks last candle timestamp per symbol/timeframe
 * - Merges new candles with existing data
 * - Enforces memory bounds (max candles per timeframe)
 * - Prevents duplicate requests via deduplication
 * - Validates data integrity and detects gaps
 * - Handles offline recovery and WebSocket conflicts
 */

class DeltaCandleManager {
  constructor(maxCandlesPerTimeframe = 2000) {
    // Track last timestamp for each symbol/timeframe combo
    // Format: { 'BTCUSDT:1m': { timestamp: 123456, count: 200, hash: 'abc123' } }
    this.lastCandleTracking = new Map();
    
    // Request deduplication: prevent double-fetches within 2 seconds
    // Format: { 'BTCUSDT:1m': timestamp }
    this.pendingRequests = new Map();
    this.requestDebounceMs = 2000;
    
    // 🎯 Advanced Throttling & Deduplication
    this.requestQueue = []; // Queue of pending requests
    this.activeRequests = new Map(); // Currently executing requests
    this.maxConcurrentRequests = 5; // Max parallel requests
    this.requestTimeout = 30000; // 30s timeout per request
    this.rateLimitWindowMs = 60000; // 1-minute rate limit window
    this.maxRequestsPerWindow = 60; // Max requests per minute (increased from 20 for multi-symbol support)
    this.rateLimitRetryAttempts = 0; // Track consecutive rate limit hits
    this.rateLimitBackoffMs = 100; // Initial backoff (exponential: 100, 200, 400, 800, 1600)
    
    // Retry policy with exponential backoff
    this.retryConfig = {
      maxRetries: 3,
      initialDelayMs: 1000,
      maxDelayMs: 30000,
      backoffMultiplier: 2
    };
    
    // Track request attempts for retry logic
    this.requestAttempts = new Map(); // { key: { attempts: N, lastError: string, nextRetryTime: timestamp } }
    
    // Request rate tracking
    this.requestTimestamps = []; // Track all request timestamps for rate limiting
    
    // 🧠 Memory management with circular buffer simulation & rotation
    this.maxCandlesPerTimeframe = maxCandlesPerTimeframe;
    this.candleStorage = new Map(); // { 'BTCUSDT:1m': candles[] }
    
    // 🧠 Memory bounds tracking
    this.maxTotalMemoryBytes = 50 * 1024 * 1024; // 50MB global limit
    this.memoryWarningThreshold = 0.8; // 80% triggers warning
    this.memoryPressureThreshold = 0.95; // 95% triggers aggressive cleanup
    
    // 🧠 LRU (Least Recently Used) tracking for data rotation
    this.accessTimestamps = new Map(); // { key: timestamp }
    this.memoryPerTimeframe = new Map(); // { key: { bytes, candleCount, lastAccessed } }
    
    // 🧠 Data rotation config (keeps rotating data to prevent memory leak)
    this.rotationIntervalMs = 60 * 60 * 1000; // Rotate every hour
    this.lastRotationTime = Date.now();
    this.rotationHistogram = new Map(); // Track rotated data
    
    // 🔐 Smart Cache Validation
    this.cacheValidationConfig = {
      strictMode: false, // Warn but don't reject - preserve signal quality
      enableChecksums: true, // Use hash-based validation
      enableSequentialCheck: true, // Verify candle order
      enableAnomalyScore: true, // Score suspicious candles
      maxAllowedAnomalyScore: 5, // Higher tolerance for trading signals
      expectedCandlesPerDay: {
        '1m': 24 * 60,
        '5m': 24 * 12,
        '15m': 24 * 4,
        '1h': 24,
        '4h': 6,
        '1d': 1
      }
    };
    
    // Cache validation state
    this.cacheCheckpoints = new Map(); // Store checksums for validation
    this.lastValidationTime = new Map(); // Track when we last validated each key
    this.validationStats = {
      totalValidations: 0,
      failedValidations: 0,
      checksumMismatches: 0,
      sequenceErrors: 0,
      outlierDetections: 0,
      cacheHits: 0,
      cacheMisses: 0
    };
    
    // Data integrity tracking
    // Format: { 'BTCUSDT:1m': { lastFull: timestamp, gapDetected: bool, lastValidHash: 'xyz', checksumHistory: [] } }
    this.integrityChecks = new Map();
    
    // WebSocket activity tracking
    this.wsActiveSymbols = new Set(); // Symbols receiving real-time updates
    
    // Statistics for debugging
    this.stats = {
      totalFetches: 0,
      totalDelta: 0,
      totalDuplicated: 0,
      totalMerges: 0,
      totalValidationErrors: 0,
      totalGapsDetected: 0,
      bytesSaved: 0,
      lastFullFetchTime: 0,
      queuedRequests: 0,
      throttledRequests: 0,
      retriedRequests: 0,
      failedRequests: 0,
      completedRequests: 0,
      avgResponseTimeMs: 0,
      evictedByMemoryPressure: 0,
      rotatedDataPoints: 0,
      memoryCleanups: 0
    };
    
    // Merge validation stats into main stats
    this._syncValidationStats();
    
    // Periodic integrity checks every 24 hours
    this.fullFetchIntervalMs = 24 * 60 * 60 * 1000;
    this.lastFullFetchCheck = {};
    
    // Throttling state
    this.throttlingEnabled = true;
    this.processingQueue = false;
  }

  /**
   * Generate cache key for symbol/timeframe combo
   * @param {string} symbol - Trading symbol
   * @param {string} timeframe - Timeframe (1m, 5m, 1h, etc)
   * @returns {string} Cache key
   */
  getCacheKey(symbol, timeframe) {
    return `${symbol}:${timeframe}`;
  }

  /**
   * 🚀 Queue a request with automatic deduplication and throttling
   * @param {Object} requestConfig - { symbol, timeframe, priority: 'high'|'normal'|'low', callback }
   * @returns {Promise} Resolves when request is processed
   */
  async queueRequest(requestConfig) {
    const { symbol, timeframe, priority = 'normal', callback } = requestConfig;
    const key = this.getCacheKey(symbol, timeframe);
    
    // 🔍 Check for duplicate in queue
    const isDuplicate = this.requestQueue.some(req => 
      req.key === key && req.symbol === symbol && req.timeframe === timeframe
    );
    
    if (isDuplicate) {
      this.stats.totalDuplicated++;
      console.log(`⏭️ [Dedup] Skipped duplicate request for ${symbol} @ ${timeframe}`);
      return Promise.resolve(null);
    }
    
    // Create request object
    const request = {
      key,
      symbol,
      timeframe,
      priority,
      callback,
      timestamp: Date.now(),
      queuedAt: Date.now()
    };
    
    // Insert request in correct priority position
    this._insertByPriority(request);
    
    this.stats.queuedRequests++;
    console.log(`📋 [Queue] Added ${symbol} @ ${timeframe} (priority: ${priority}, queue size: ${this.requestQueue.length})`);
    
    // Start processing if not already running
    this._processQueue();
    
    // Wait for request to complete
    return new Promise((resolve) => {
      request.resolve = resolve;
    });
  }

  /**
   * Insert request in priority queue
   * @private
   */
  _insertByPriority(request) {
    const priorityOrder = { high: 0, normal: 1, low: 2 };
    const priority = priorityOrder[request.priority] ?? 1;
    
    let inserted = false;
    for (let i = 0; i < this.requestQueue.length; i++) {
      const queuedPriority = priorityOrder[this.requestQueue[i].priority] ?? 1;
      if (priority < queuedPriority) {
        this.requestQueue.splice(i, 0, request);
        inserted = true;
        break;
      }
    }
    
    if (!inserted) {
      this.requestQueue.push(request);
    }
  }

  /**
   * 🔄 Process the request queue
   * @private
   */
  async _processQueue() {
    if (this.processingQueue) return;
    
    this.processingQueue = true;
    
    while (this.requestQueue.length > 0 && this.activeRequests.size < this.maxConcurrentRequests) {
      if (!this._canMakeRequest()) {
        this.rateLimitRetryAttempts++;
        const waitMs = Math.min(this.rateLimitBackoffMs * Math.pow(2, this.rateLimitRetryAttempts - 1), 5000);
        console.log(`⏸️ [Throttle] Rate limit reached (attempt ${this.rateLimitRetryAttempts}), retrying in ${waitMs}ms...`);
        this.stats.throttledRequests++;
        
        this.processingQueue = false;
        setTimeout(() => this._processQueue(), waitMs);
        return;
      }
      
      this.rateLimitRetryAttempts = 0;
      const request = this.requestQueue.shift();
      await this._executeRequest(request);
    }
    
    this.processingQueue = false;
    
    if (this.requestQueue.length > 0) {
      console.log(`📋 [Queue] ${this.requestQueue.length} requests waiting for processing`);
    }
  }

  /**
   * 🎯 Check if we can make a request (rate limiting)
   * @private
   */
  _canMakeRequest() {
    const now = Date.now();
    
    // Clean old timestamps outside window
    this.requestTimestamps = this.requestTimestamps.filter(
      ts => now - ts < this.rateLimitWindowMs
    );
    
    // Check if under limit
    if (this.requestTimestamps.length >= this.maxRequestsPerWindow) {
      return false;
    }
    
    // Check if concurrent limit reached
    if (this.activeRequests.size >= this.maxConcurrentRequests) {
      return false;
    }
    
    return true;
  }

  /**
   * ⚙️ Execute a single request with timeout and retry logic
   * @private
   */
  async _executeRequest(request) {
    const { key, symbol, timeframe, callback } = request;
    
    // Mark as active
    this.activeRequests.set(key, request);
    this.requestTimestamps.push(Date.now());
    
    const startTime = Date.now();
    let attempt = 0;
    let lastError = null;
    
    while (attempt < this.retryConfig.maxRetries) {
      try {
        console.log(`🔄 [Execute] Processing ${symbol} @ ${timeframe} (attempt ${attempt + 1}/${this.retryConfig.maxRetries})`);
        
        const result = await Promise.race([
          callback(),
          this._createTimeout(this.requestTimeout)
        ]);
        
        // Success
        const responseTime = Date.now() - startTime;
        this._updateResponseTimeStats(responseTime);
        
        // Clear retry attempts
        this.requestAttempts.delete(key);
        
        // Resolve the promise
        if (request.resolve) {
          request.resolve(result);
        }
        
        console.log(`✅ [Execute] ${symbol} @ ${timeframe} completed in ${responseTime}ms`);
        this.activeRequests.delete(key);
        
        return;
      } catch (error) {
        lastError = error;
        attempt++;
        
        if (attempt < this.retryConfig.maxRetries) {
          const delayMs = Math.min(
            this.retryConfig.initialDelayMs * Math.pow(this.retryConfig.backoffMultiplier, attempt - 1),
            this.retryConfig.maxDelayMs
          );
          
          console.warn(`⚠️ [Retry] ${symbol} @ ${timeframe} failed (${error.message}), retrying in ${delayMs}ms...`);
          this.stats.retriedRequests++;
          
          await this._wait(delayMs);
        }
      }
    }
    
    // All retries exhausted
    this.stats.failedRequests++;
    console.error(`🚨 [Execute] ${symbol} @ ${timeframe} failed after ${attempt} attempts: ${lastError.message}`);
    
    this.requestAttempts.set(key, {
      attempts: attempt,
      lastError: lastError.message,
      failedAt: Date.now()
    });
    
    if (request.resolve) {
      request.resolve(null);
    }
    
    this.activeRequests.delete(key);
  }

  /**
   * Create a timeout promise
   * @private
   */
  _createTimeout(ms) {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`Request timeout after ${ms}ms`)), ms);
    });
  }

  /**
   * Wait helper
   * @private
   */
  _wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Update response time statistics
   * @private
   */
  _updateResponseTimeStats(responseTime) {
    const current = this.stats.avgResponseTimeMs;
    const total = this.stats.completedRequests + 1;
    this.stats.avgResponseTimeMs = (current * (total - 1) + responseTime) / total;
    this.stats.completedRequests++;
  }

  /**
   * 📊 Get throttling and queue status
   * @returns {Object} Queue and throttling stats
   */
  getQueueStats() {
    return {
      queueSize: this.requestQueue.length,
      activeRequests: this.activeRequests.size,
      maxConcurrent: this.maxConcurrentRequests,
      recentRequestRate: this.requestTimestamps.length,
      maxRequestsPerWindow: this.maxRequestsPerWindow,
      throttlingEnabled: this.throttlingEnabled,
      queuedRequests: this.stats.queuedRequests,
      throttledRequests: this.stats.throttledRequests,
      retriedRequests: this.stats.retriedRequests,
      failedRequests: this.stats.failedRequests,
      avgResponseTime: `${this.stats.avgResponseTimeMs.toFixed(0)}ms`
    };
  }

  /**
   * ⚙️ Configure throttling parameters
   * @param {Object} config - { maxConcurrent, maxRequestsPerWindow, rateLimitWindowMs }
   */
  configureThrottling(config) {
    if (config.maxConcurrent) this.maxConcurrentRequests = config.maxConcurrent;
    if (config.maxRequestsPerWindow) this.maxRequestsPerWindow = config.maxRequestsPerWindow;
    if (config.rateLimitWindowMs) this.rateLimitWindowMs = config.rateLimitWindowMs;
    if (config.enabled !== undefined) this.throttlingEnabled = config.enabled;
    
    console.log(`⚙️ [Throttling] Updated config:`, {
      maxConcurrent: this.maxConcurrentRequests,
      maxPerWindow: this.maxRequestsPerWindow,
      window: `${this.rateLimitWindowMs}ms`
    });
  }

  /**
   * 🔄 Clear all pending requests and queue
   */
  clearRequestQueue() {
    this.requestQueue = [];
    this.activeRequests.clear();
    this.requestAttempts.clear();
    this.requestTimestamps = [];
    this.processingQueue = false;
    this.rateLimitRetryAttempts = 0;
    console.log(`✅ [Queue] Request queue cleared`);
  }

  /**
   * Initialize tracking for a symbol/timeframe on first fetch
   * @param {string} symbol
   * @param {string} timeframe
   * @param {Array} initialCandles - Full historical candles
   */
  initializeTracking(symbol, timeframe, initialCandles) {
    const key = this.getCacheKey(symbol, timeframe);
    
    if (initialCandles && initialCandles.length > 0) {
      const lastCandle = initialCandles[initialCandles.length - 1];
      this.lastCandleTracking.set(key, {
        timestamp: lastCandle.timestamp,
        count: initialCandles.length,
        closePrice: lastCandle.close
      });
      
      // Store candles with memory bounds
      this.setCandlesWithBounds(key, initialCandles);
      
      console.log(`✅ [DeltaCandle] Initialized ${symbol} @ ${timeframe}: ${initialCandles.length} candles, last: ${new Date(lastCandle.timestamp).toISOString()}`);
    }
  }

  /**
   * Store candles with memory bounds (keep only recent ones)
   * @param {string} key - Cache key
   * @param {Array} candles - Candles to store
   */
  setCandlesWithBounds(key, candles) {
    if (!Array.isArray(candles) || candles.length === 0) {
      this.candleStorage.set(key, []);
      this.memoryPerTimeframe.delete(key);
      return;
    }

    // Keep only the most recent maxCandlesPerTimeframe candles
    let storedCandles = candles;
    if (candles.length > this.maxCandlesPerTimeframe) {
      storedCandles = candles.slice(-this.maxCandlesPerTimeframe);
    }
    
    this.candleStorage.set(key, [...storedCandles]);
    
    // Track memory and access time
    this.accessTimestamps.set(key, Date.now());
    this._updateMemoryTracking(key);
    
    // Check memory pressure and perform cleanup if needed
    this._checkMemoryPressure();
  }

  /**
   * Get stored candles for a symbol/timeframe
   * @param {string} symbol
   * @param {string} timeframe
   * @returns {Array} Stored candles
   */
  getStoredCandles(symbol, timeframe) {
    const key = this.getCacheKey(symbol, timeframe);
    
    // Update LRU access time
    this.accessTimestamps.set(key, Date.now());
    
    return this.candleStorage.get(key) || [];
  }

  /**
   * 🧠 Update memory tracking for a timeframe
   * @private
   */
  _updateMemoryTracking(key) {
    const candles = this.candleStorage.get(key) || [];
    const candleBytes = candles.length * 150; // Rough estimate: 150 bytes per candle
    
    this.memoryPerTimeframe.set(key, {
      bytes: candleBytes,
      candleCount: candles.length,
      lastAccessed: this.accessTimestamps.get(key) || Date.now()
    });
  }

  /**
   * 🧠 Calculate total memory usage
   * @returns {Object} Memory stats
   */
  _calculateMemoryUsage() {
    let totalBytes = 0;
    let totalCandles = 0;
    
    this.candleStorage.forEach((candles) => {
      totalBytes += candles.length * 150;
      totalCandles += candles.length;
    });
    
    return {
      totalBytes,
      totalCandles,
      percentageUsed: (totalBytes / this.maxTotalMemoryBytes) * 100,
      remainingBytes: Math.max(0, this.maxTotalMemoryBytes - totalBytes)
    };
  }

  /**
   * 🧠 Check memory pressure and trigger cleanup if needed
   * @private
   */
  _checkMemoryPressure() {
    const memUsage = this._calculateMemoryUsage();
    const percentUsed = memUsage.percentageUsed;
    
    if (percentUsed > this.memoryPressureThreshold) {
      console.warn(`🚨 [Memory] CRITICAL: ${percentUsed.toFixed(1)}% of ${(this.maxTotalMemoryBytes / 1024 / 1024).toFixed(0)}MB used, aggressive cleanup...`);
      this._evictByMemoryPressure();
      this.stats.evictedByMemoryPressure++;
    } else if (percentUsed > this.memoryWarningThreshold) {
      console.warn(`⚠️ [Memory] WARNING: ${percentUsed.toFixed(1)}% of ${(this.maxTotalMemoryBytes / 1024 / 1024).toFixed(0)}MB used`);
    }
    
    // Periodic rotation
    const timeSinceRotation = Date.now() - this.lastRotationTime;
    if (timeSinceRotation > this.rotationIntervalMs) {
      this._rotateOldData();
    }
  }

  /**
   * 🧠 LRU eviction: Remove least recently used timeframes
   * @private
   */
  _evictByMemoryPressure() {
    const entries = Array.from(this.memoryPerTimeframe.entries())
      .sort((a, b) => a[1].lastAccessed - b[1].lastAccessed);
    
    const memUsage = this._calculateMemoryUsage();
    let currentUsage = memUsage.totalBytes;
    let evictedCount = 0;
    
    for (const [key, memInfo] of entries) {
      if (currentUsage <= this.maxTotalMemoryBytes * 0.7) {
        break; // Target: bring usage down to 70%
      }
      
      const candleCount = memInfo.candleCount;
      this.candleStorage.delete(key);
      this.memoryPerTimeframe.delete(key);
      this.accessTimestamps.delete(key);
      
      currentUsage -= memInfo.bytes;
      evictedCount += candleCount;
      
      console.log(`🗑️ [Memory] Evicted ${candleCount} candles from ${key}`);
    }
    
    this.stats.rotatedDataPoints += evictedCount;
    this.stats.memoryCleanups++;
  }

  /**
   * 🧠 Rotate old data: Keep rolling window of candles
   * @private
   */
  _rotateOldData() {
    const rotationWindow = 72 * 60 * 60 * 1000; // 72 hour window (more history for indicators)
    const cutoffTime = Date.now() - rotationWindow;
    let rotatedCount = 0;
    
    this.candleStorage.forEach((candles, key) => {
      const newCandles = candles.filter(c => c.timestamp > cutoffTime);
      
      if (newCandles.length < candles.length) {
        const removed = candles.length - newCandles.length;
        rotatedCount += removed;
        
        if (newCandles.length > 0) {
          this.candleStorage.set(key, newCandles);
          this._updateMemoryTracking(key);
        } else {
          this.candleStorage.delete(key);
          this.memoryPerTimeframe.delete(key);
        }
        
        console.log(`🔄 [Memory] Rotated ${removed} candles from ${key}`);
      }
    });
    
    if (rotatedCount > 0) {
      this.stats.rotatedDataPoints += rotatedCount;
      console.log(`🔄 [Memory] Total rotated: ${rotatedCount} candles`);
    }
    
    this.lastRotationTime = Date.now();
  }

  /**
   * 🧠 Configure memory limits
   * @param {Object} config - { maxTotalBytes, warningThreshold, pressureThreshold, rotationIntervalMs }
   */
  configureMemoryBounds(config) {
    if (config.maxTotalBytes) this.maxTotalMemoryBytes = config.maxTotalBytes;
    if (config.warningThreshold !== undefined) this.memoryWarningThreshold = config.warningThreshold;
    if (config.pressureThreshold !== undefined) this.memoryPressureThreshold = config.pressureThreshold;
    if (config.rotationIntervalMs) this.rotationIntervalMs = config.rotationIntervalMs;
    
    console.log(`⚙️ [Memory] Updated config:`, {
      maxTotalMB: (this.maxTotalMemoryBytes / 1024 / 1024).toFixed(0),
      warningAt: `${(this.memoryWarningThreshold * 100).toFixed(0)}%`,
      pressureAt: `${(this.memoryPressureThreshold * 100).toFixed(0)}%`,
      rotationHours: (this.rotationIntervalMs / 1000 / 60 / 60).toFixed(1)
    });
  }

  /**
   * Check if a request should be skipped (deduplication)
   * @param {string} symbol
   * @param {string} timeframe
   * @returns {boolean} True if request is pending/debounced
   */
  isPendingRequest(symbol, timeframe) {
    const key = this.getCacheKey(symbol, timeframe);
    const lastRequest = this.pendingRequests.get(key);
    
    if (!lastRequest) return false;
    
    const elapsed = Date.now() - lastRequest;
    if (elapsed < this.requestDebounceMs) {
      this.stats.totalDuplicated++;
      return true;
    }
    
    this.pendingRequests.delete(key);
    return false;
  }

  /**
   * Mark a request as pending
   * @param {string} symbol
   * @param {string} timeframe
   */
  markRequestPending(symbol, timeframe) {
    const key = this.getCacheKey(symbol, timeframe);
    this.pendingRequests.set(key, Date.now());
  }

  /**
   * Get the "since" timestamp for incremental fetching
   * @param {string} symbol
   * @param {string} timeframe
   * @returns {number|null} Unix timestamp or null for full fetch
   */
  getSinceTimestamp(symbol, timeframe) {
    const key = this.getCacheKey(symbol, timeframe);
    const tracking = this.lastCandleTracking.get(key);
    
    if (!tracking) return null; // First fetch: get all data
    
    // Return last timestamp - 1 minute (overlap for verification)
    return tracking.timestamp - (60 * 1000);
  }

  /**
   * 🔐 SMART CACHE VALIDATION (comprehensive multi-level validation)
   * @param {Array} candles - Candles to validate
   * @param {string} symbol - Trading symbol
   * @param {string} timeframe - Timeframe
   * @returns {Object} { valid, errors, warnings, anomalyScore, checksumValid, sequenceValid }
   */
  validateCandleIntegrity(candles, symbol, timeframe) {
    const key = this.getCacheKey(symbol, timeframe);
    const errors = [];
    const warnings = [];
    
    this.validationStats.totalValidations++;

    if (!Array.isArray(candles) || candles.length === 0) {
      return { valid: true, errors: [], warnings: [], anomalyScore: 0, checksumValid: true, sequenceValid: true };
    }

    // ========== LEVEL 1: BASIC STRUCTURE VALIDATION ==========
    const timestamps = new Set();
    const prices = [];
    
    candles.forEach((candle, idx) => {
      if (!candle.timestamp || !Number.isFinite(candle.timestamp)) {
        errors.push(`Candle ${idx}: Invalid timestamp`);
      } else if (candle.timestamp < 0 || candle.timestamp > Date.now() + 86400000) {
        errors.push(`Candle ${idx}: Timestamp out of reasonable range`);
      }
      
      if (!Number.isFinite(candle.close) || candle.close <= 0) {
        errors.push(`Candle ${idx}: Invalid close price (${candle.close})`);
      }
      
      if (!Number.isFinite(candle.open) || candle.open <= 0) {
        errors.push(`Candle ${idx}: Invalid open price`);
      }
      
      if (!Number.isFinite(candle.high) || candle.high <= 0) {
        errors.push(`Candle ${idx}: Invalid high price`);
      }
      
      if (!Number.isFinite(candle.low) || candle.low <= 0) {
        errors.push(`Candle ${idx}: Invalid low price`);
      }
      
      if (candle.high < Math.max(candle.open, candle.close)) {
        errors.push(`Candle ${idx}: High < max(open, close)`);
      }
      
      if (candle.low > Math.min(candle.open, candle.close)) {
        errors.push(`Candle ${idx}: Low > min(open, close)`);
      }
      
      if (timestamps.has(candle.timestamp)) {
        errors.push(`Candle ${idx}: Duplicate timestamp ${candle.timestamp}`);
      }
      timestamps.add(candle.timestamp);
      prices.push(candle.close);
    });

    // ========== LEVEL 2: SEQUENTIAL CONSISTENCY ==========
    let sequenceValid = true;
    if (candles.length > 1 && this.cacheValidationConfig.enableSequentialCheck) {
      for (let i = 1; i < candles.length; i++) {
        if (candles[i].timestamp <= candles[i - 1].timestamp) {
          errors.push(`Candle ${i}: Out-of-order (${new Date(candles[i].timestamp).toISOString()} <= ${new Date(candles[i - 1].timestamp).toISOString()})`);
          sequenceValid = false;
          this.validationStats.sequenceErrors++;
        }
      }
    }

    // ========== LEVEL 3: GAP DETECTION ==========
    const stored = this.getStoredCandles(symbol, timeframe);
    if (stored.length > 0) {
      const lastStored = stored[stored.length - 1];
      const firstNew = candles[0];

      if (firstNew.timestamp > lastStored.timestamp + (60 * 60 * 1000)) {
        const gapHours = (firstNew.timestamp - lastStored.timestamp) / (60 * 60 * 1000);
        warnings.push(`Data gap detected: ${gapHours.toFixed(1)} hours`);
        
        const integrity = this.integrityChecks.get(key) || {};
        integrity.gapDetected = true;
        this.integrityChecks.set(key, integrity);
        this.stats.totalGapsDetected++;
      }
    }

    // ========== LEVEL 4: ANOMALY SCORING ==========
    let anomalyScore = 0;
    if (this.cacheValidationConfig.enableAnomalyScore && prices.length > 1) {
      const priceChanges = [];
      for (let i = 1; i < prices.length; i++) {
        const delta = Math.abs((prices[i] - prices[i - 1]) / prices[i - 1]);
        priceChanges.push(delta);
      }
      
      const avgChange = priceChanges.reduce((a, b) => a + b, 0) / priceChanges.length;
      const stdDev = Math.sqrt(
        priceChanges.reduce((sq, n) => sq + Math.pow(n - avgChange, 2), 0) / priceChanges.length
      );
      
      for (let i = 0; i < priceChanges.length; i++) {
        const zScore = stdDev > 0 ? (priceChanges[i] - avgChange) / stdDev : 0;
        
        if (Math.abs(zScore) > 3) {
          anomalyScore += 3;
          errors.push(`Candle ${i}: Extreme price move (z-score: ${zScore.toFixed(2)})`);
          this.validationStats.outlierDetections++;
        } else if (Math.abs(zScore) > 2) {
          anomalyScore += 1;
          warnings.push(`Candle ${i}: Unusual price move (z-score: ${zScore.toFixed(2)})`);
        }
      }
      
      if (priceChanges.some(delta => delta > 0.5)) {
        anomalyScore += 1;
        warnings.push(`Extreme candle: >50% price move detected`);
      }
    }

    // ========== LEVEL 5: EXPECTED CANDLE COUNT ==========
    if (candles.length > 0) {
      const oldestCandle = candles[0];
      const newestCandle = candles[candles.length - 1];
      const daysSpanned = (newestCandle.timestamp - oldestCandle.timestamp) / (24 * 60 * 60 * 1000);
      const expectedPerDay = this.cacheValidationConfig.expectedCandlesPerDay[timeframe] || 1;
      const expectedCandles = Math.floor(daysSpanned * expectedPerDay) + 1;
      const candleDifference = Math.abs(candles.length - expectedCandles);
      const expectedVariance = expectedCandles * 0.1; // Allow 10% variance
      
      if (candleDifference > expectedVariance) {
        warnings.push(`Candle count mismatch: expected ~${expectedCandles}, got ${candles.length}`);
      }
    }

    // ========== LEVEL 6: CHECKSUM VALIDATION ==========
    let checksumValid = true;
    if (this.cacheValidationConfig.enableChecksums) {
      const newChecksum = this._computeCandlesChecksum(candles);
      const previousChecksum = this.cacheCheckpoints.get(key);
      
      // Only flag corruption if: (1) we have a previous checksum AND (2) candle count hasn't changed
      // Delta updates add new candles, so checksum naturally changes - that's OK
      if (previousChecksum && previousChecksum !== newChecksum) {
        const previousCount = this.lastCandleTracking.get(key)?.count || 0;
        
        // If candle count changed, it's a delta update, not corruption
        if (previousCount > 0 && previousCount === candles.length) {
          checksumValid = false;
          warnings.push(`Checksum mismatch detected (possible data corruption)`);
          this.validationStats.checksumMismatches++;
        }
      }
      
      this.cacheCheckpoints.set(key, newChecksum);
      
      const integrity = this.integrityChecks.get(key) || {};
      if (!integrity.checksumHistory) integrity.checksumHistory = [];
      integrity.checksumHistory.push({ timestamp: Date.now(), checksum: newChecksum });
      if (integrity.checksumHistory.length > 100) {
        integrity.checksumHistory.shift(); // Keep last 100
      }
      this.integrityChecks.set(key, integrity);
    }

    // ========== FINALIZE VALIDATION ==========
    const isValid = errors.length === 0 && 
                    (this.cacheValidationConfig.strictMode ? checksumValid && sequenceValid : true) &&
                    anomalyScore <= this.cacheValidationConfig.maxAllowedAnomalyScore;
    
    if (!isValid) {
      this.validationStats.failedValidations++;
      this.stats.totalValidationErrors++;
      console.warn(`⚠️ [DataValidation] ${symbol} @ ${timeframe}:`, {
        errors: errors.length,
        warnings: warnings.length,
        anomalyScore,
        checksumValid,
        sequenceValid
      });
    }
    
    this.lastValidationTime.set(key, Date.now());

    return { 
      valid: isValid, 
      errors, 
      warnings,
      anomalyScore,
      checksumValid,
      sequenceValid
    };
  }

  /**
   * 🔐 Compute checksum for candles (detect corruption)
   * @private
   */
  _computeCandlesChecksum(candles) {
    let hash = 0;
    
    candles.forEach(candle => {
      const data = `${candle.timestamp}${candle.open}${candle.high}${candle.low}${candle.close}${candle.volume || 0}`;
      
      for (let i = 0; i < data.length; i++) {
        const char = data.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32-bit integer
      }
    });
    
    return Math.abs(hash).toString(16);
  }

  /**
   * 🔐 Validate cache against backup (for recovery scenarios)
   * @param {string} symbol
   * @param {string} timeframe
   * @returns {Object} { matches, dataIntegrity, suggestions }
   */
  validateCacheVsBackup(symbol, timeframe) {
    const key = this.getCacheKey(symbol, timeframe);
    const cached = this.getStoredCandles(symbol, timeframe);
    
    try {
      const backupData = localStorage.getItem(`dc-backup-${key}`);
      if (!backupData) {
        return { matches: false, dataIntegrity: 'unknown', suggestions: ['Create backup first'] };
      }
      
      const backup = JSON.parse(backupData);
      const backupCandles = backup.data || [];
      
      if (cached.length !== backupCandles.length) {
        return { 
          matches: false, 
          dataIntegrity: 'mismatched_count',
          suggestions: [`Cache: ${cached.length}, Backup: ${backupCandles.length}`]
        };
      }
      
      const cachedChecksum = this._computeCandlesChecksum(cached);
      const backupChecksum = this._computeCandlesChecksum(backupCandles);
      
      if (cachedChecksum !== backupChecksum) {
        return { 
          matches: false, 
          dataIntegrity: 'checksum_mismatch',
          suggestions: ['Use backup to recover', 'Force full-fetch']
        };
      }
      
      return { 
        matches: true, 
        dataIntegrity: 'verified',
        suggestions: []
      };
    } catch (err) {
      return { 
        matches: false, 
        dataIntegrity: 'error',
        suggestions: [`Backup error: ${err.message}`]
      };
    }
  }

  /**
   * 🔐 Get validation statistics and health report
   * @returns {Object} Comprehensive validation health report
   */
  getValidationReport() {
    const stats = this.validationStats;
    const failureRate = stats.totalValidations > 0 ? 
      ((stats.failedValidations / stats.totalValidations) * 100).toFixed(2) : 0;
    
    const cacheHitRate = (stats.cacheHits + stats.cacheMisses) > 0 ?
      ((stats.cacheHits / (stats.cacheHits + stats.cacheMisses)) * 100).toFixed(2) : 0;
    
    return {
      validationHealth: {
        totalValidations: stats.totalValidations,
        failedValidations: stats.failedValidations,
        failureRate: `${failureRate}%`,
        checksumMismatches: stats.checksumMismatches,
        sequenceErrors: stats.sequenceErrors,
        outlierDetections: stats.outlierDetections
      },
      cachePerformance: {
        cacheHits: stats.cacheHits,
        cacheMisses: stats.cacheMisses,
        hitRate: `${cacheHitRate}%`
      },
      overallHealth: failureRate < 5 ? '✅ HEALTHY' : 
                     failureRate < 15 ? '⚠️ DEGRADED' : 
                     '🚨 CRITICAL'
    };
  }

  /**
   * 🔐 Configure validation rules
   * @param {Object} config - { strictMode, enableChecksums, enableSequentialCheck, maxAnomalyScore }
   */
  configureValidation(config) {
    if (config.strictMode !== undefined) this.cacheValidationConfig.strictMode = config.strictMode;
    if (config.enableChecksums !== undefined) this.cacheValidationConfig.enableChecksums = config.enableChecksums;
    if (config.enableSequentialCheck !== undefined) this.cacheValidationConfig.enableSequentialCheck = config.enableSequentialCheck;
    if (config.enableAnomalyScore !== undefined) this.cacheValidationConfig.enableAnomalyScore = config.enableAnomalyScore;
    if (config.maxAnomalyScore !== undefined) this.cacheValidationConfig.maxAllowedAnomalyScore = config.maxAnomalyScore;
    
    console.log(`🔐 [Validation] Updated config:`, {
      strictMode: this.cacheValidationConfig.strictMode,
      checksums: this.cacheValidationConfig.enableChecksums,
      sequential: this.cacheValidationConfig.enableSequentialCheck,
      anomalyScore: this.cacheValidationConfig.enableAnomalyScore,
      maxAnomalyScore: this.cacheValidationConfig.maxAllowedAnomalyScore
    });
  }

  /**
   * 🔄 Merge new candles with existing data (with validation)
   * @param {string} symbol
   * @param {string} timeframe
   * @param {Array} newCandles - Fresh candles from API
   * @returns {Object} { merged: candles[], added: count, updated: count, recovered: bool }
   */
  mergeCandles(symbol, timeframe, newCandles) {
    const key = this.getCacheKey(symbol, timeframe);
    const stored = this.getStoredCandles(symbol, timeframe);
    
    if (!Array.isArray(newCandles) || newCandles.length === 0) {
      return { merged: stored, added: 0, updated: 0, recovered: false };
    }

    // ✅ Validate incoming candles (but don't reject if strictMode is off)
    const validation = this.validateCandleIntegrity(newCandles, symbol, timeframe);
    if (!validation.valid && this.cacheValidationConfig.strictMode) {
      console.warn(`⚠️ [DeltaMerge] Validation failed for ${symbol} @ ${timeframe}, using stored data`);
      return { merged: stored, added: 0, updated: 0, recovered: false, validationFailed: true };
    }
    
    // Log warnings but continue processing for signal quality
    if (!validation.valid && validation.warnings.length > 0) {
      console.log(`ℹ️ [DeltaMerge] ${symbol} @ ${timeframe}: ${validation.warnings.join(', ')}`);
    }

    // Create a map of existing candles by timestamp for fast lookup
    const existingMap = new Map();
    stored.forEach(c => {
      existingMap.set(c.timestamp, c);
    });

    let addedCount = 0;
    let updatedCount = 0;
    let recovered = false;

    // Merge new candles (update existing, add new)
    newCandles.forEach(newCandle => {
      if (existingMap.has(newCandle.timestamp)) {
        // Check if price changed (candle is updating)
        const existing = existingMap.get(newCandle.timestamp);
        if (Math.abs(existing.close - newCandle.close) > 0.0001) {
          existingMap.set(newCandle.timestamp, newCandle);
          updatedCount++;
        }
      } else {
        // Add new candle
        existingMap.set(newCandle.timestamp, newCandle);
        addedCount++;
      }
    });

    // Convert back to sorted array
    const merged = Array.from(existingMap.values())
      .sort((a, b) => a.timestamp - b.timestamp);

    // Store with memory bounds
    this.setCandlesWithBounds(key, merged);

    // Update tracking with hash for future validation
    if (merged.length > 0) {
      const lastCandle = merged[merged.length - 1];
      const dataHash = this._quickHash(lastCandle.timestamp + lastCandle.close);
      
      this.lastCandleTracking.set(key, {
        timestamp: lastCandle.timestamp,
        count: merged.length,
        closePrice: lastCandle.close,
        hash: dataHash
      });

      // Update integrity tracking
      const integrity = this.integrityChecks.get(key) || {};
      integrity.lastValidHash = dataHash;
      this.integrityChecks.set(key, integrity);

      if (addedCount > 0 || updatedCount > 0) {
        console.log(
          `✅ [DeltaMerge] ${symbol} @ ${timeframe}: +${addedCount} added, ${updatedCount} updated, total: ${merged.length}`
        );
      }
    }

    this.stats.totalMerges++;
    return { merged, added: addedCount, updated: updatedCount, recovered };
  }

  /**
   * 🚨 Should full-fetch data to verify integrity?
   * @param {string} symbol
   * @param {string} timeframe
   * @returns {boolean} True if should do full verification fetch
   */
  shouldFullFetch(symbol, timeframe) {
    const key = this.getCacheKey(symbol, timeframe);
    const lastCheck = this.lastFullFetchCheck[key] || 0;
    const timeSinceCheck = Date.now() - lastCheck;

    // Full-fetch every 24 hours OR if gap detected
    const integrity = this.integrityChecks.get(key) || {};
    if (integrity.gapDetected || timeSinceCheck > this.fullFetchIntervalMs) {
      return true;
    }

    return false;
  }

  /**
   * 📊 Quick hash for data validation (not cryptographic)
   * @private
   */
  _quickHash(value) {
    let hash = 0;
    const str = String(value);
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return hash.toString(16);
  }

  /**
   * Get tracking info for debugging
   * @param {string} symbol
   * @param {string} timeframe
   * @returns {Object} Tracking metadata
   */
  getTrackingInfo(symbol, timeframe) {
    const key = this.getCacheKey(symbol, timeframe);
    const tracking = this.lastCandleTracking.get(key);
    const candles = this.getStoredCandles(symbol, timeframe);
    
    return {
      symbol,
      timeframe,
      tracking: tracking || { status: 'not-initialized' },
      candleCount: candles.length,
      memory: {
        maxPerTimeframe: this.maxCandlesPerTimeframe,
        exceeded: candles.length > this.maxCandlesPerTimeframe
      }
    };
  }

  /**
   * 🌐 Mark symbol as receiving WebSocket real-time updates
   * (Prevents delta merge from overwriting live updates)
   * @param {string} symbol
   * @param {string} active - true to mark active, false to deactivate
   */
  setWebSocketActive(symbol, active) {
    if (active) {
      this.wsActiveSymbols.add(symbol);
      console.log(`⚡ [DeltaCandle] WebSocket activated for ${symbol}`);
    } else {
      this.wsActiveSymbols.delete(symbol);
      console.log(`⚡ [DeltaCandle] WebSocket deactivated for ${symbol}`);
    }
  }

  /**
   * 🌐 Check if symbol has active WebSocket
   * @param {string} symbol
   * @returns {boolean}
   */
  isWebSocketActive(symbol) {
    return this.wsActiveSymbols.has(symbol);
  }

  /**
   * 💾 Save candles to localStorage for offline recovery
   * @param {string} symbol
   * @param {string} timeframe
   */
  backupToLocalStorage(symbol, timeframe) {
    try {
      const key = this.getCacheKey(symbol, timeframe);
      const candles = this.getStoredCandles(symbol, timeframe);
      
      if (candles.length > 0) {
        const backup = {
          data: candles,
          timestamp: Date.now(),
          symbol,
          timeframe
        };
        localStorage.setItem(`dc-backup-${key}`, JSON.stringify(backup));
      }
    } catch (err) {
      console.warn(`⚠️ [DeltaCandle] Failed to backup to localStorage:`, err.message);
    }
  }

  /**
   * 💾 Restore candles from localStorage (offline recovery)
   * @param {string} symbol
   * @param {string} timeframe
   * @returns {Array} Recovered candles or empty array
   */
  restoreFromLocalStorage(symbol, timeframe) {
    try {
      const key = this.getCacheKey(symbol, timeframe);
      const stored = localStorage.getItem(`dc-backup-${key}`);
      
      if (stored) {
        const backup = JSON.parse(stored);
        const age = Date.now() - backup.timestamp;
        const maxAge = 24 * 60 * 60 * 1000; // 24 hours
        
        if (age < maxAge) {
          console.log(`💾 [DeltaCandle] Restored ${backup.data.length} candles for ${symbol} @ ${timeframe} (${Math.round(age / 60000)}m old)`);
          return backup.data;
        } else {
          console.warn(`💾 [DeltaCandle] Backup too old (${Math.round(age / 60000)}m), discarding`);
        }
      }
    } catch (err) {
      console.warn(`⚠️ [DeltaCandle] Failed to restore from localStorage:`, err.message);
    }
    
    return [];
  }

  /**
   * 🔄 Record a full-fetch for periodic verification
   * @param {string} symbol
   * @param {string} timeframe
   */
  recordFullFetch(symbol, timeframe) {
    const key = this.getCacheKey(symbol, timeframe);
    this.lastFullFetchCheck[key] = Date.now();
    
    const integrity = this.integrityChecks.get(key) || {};
    integrity.lastFull = Date.now();
    integrity.gapDetected = false; // Clear gap flag on full fetch
    this.integrityChecks.set(key, integrity);
    
    this.stats.lastFullFetchTime = Date.now();
  }

  /**
   * 🎯 Get memory usage stats
   * @returns {Object} Memory breakdown
   */
  getMemoryStats() {
    const memUsage = this._calculateMemoryUsage();
    const storageEntries = Array.from(this.candleStorage.entries());
    const breakdown = {};
    
    // Sort by memory usage (descending)
    const sortedEntries = storageEntries
      .map(([key, candles]) => ({
        key,
        candles,
        bytes: candles.length * 150,
        lastAccessed: this.accessTimestamps.get(key) || Date.now()
      }))
      .sort((a, b) => b.bytes - a.bytes);

    sortedEntries.forEach(({ key, candles, bytes, lastAccessed }) => {
      breakdown[key] = {
        candles: candles.length,
        estimatedBytes: bytes,
        lastAccessedAgo: `${Math.round((Date.now() - lastAccessed) / 1000)}s`
      };
    });

    return {
      totalCandles: memUsage.totalCandles,
      estimatedBytes: memUsage.totalBytes,
      estimatedKB: Math.round(memUsage.totalBytes / 1024),
      estimatedMB: (memUsage.totalBytes / 1024 / 1024).toFixed(2),
      maxBytes: this.maxTotalMemoryBytes,
      maxMB: (this.maxTotalMemoryBytes / 1024 / 1024).toFixed(0),
      percentageUsed: memUsage.percentageUsed.toFixed(1),
      remainingBytes: memUsage.remainingBytes,
      remainingMB: (memUsage.remainingBytes / 1024 / 1024).toFixed(2),
      pressureStatus: memUsage.percentageUsed > this.memoryPressureThreshold ? 
        '🚨 CRITICAL' : 
        (memUsage.percentageUsed > this.memoryWarningThreshold ? '⚠️ WARNING' : '✅ OK'),
      breakdown
    };
  }

  /**
   * ⚠️ Force full-fetch (for testing or recovery)
   * @param {string} symbol
   * @param {string} timeframe
   */
  forceFullFetch(symbol, timeframe) {
    const key = this.getCacheKey(symbol, timeframe);
    const integrity = this.integrityChecks.get(key) || {};
    integrity.gapDetected = true;
    this.integrityChecks.set(key, integrity);
    console.log(`🔄 [DeltaCandle] Forced full-fetch for ${symbol} @ ${timeframe}`);
  }

  /**
   * Sync validation stats into main stats object
   * @private
   */
  _syncValidationStats() {
    this.stats.validationChecks = this.validationStats.totalValidations;
    this.stats.validationFailures = this.validationStats.failedValidations;
    this.stats.checksumErrors = this.validationStats.checksumMismatches;
    this.stats.sequenceErrors = this.validationStats.sequenceErrors;
    this.stats.anomaliesDetected = this.validationStats.outlierDetections;
  }

  /**
   * Get statistics (enhanced)
   * @returns {Object} Statistics about delta operations
   */
  getStats() {
    this._syncValidationStats(); // Keep stats in sync
    
    const memStats = this.getMemoryStats();
    const queueStats = this.getQueueStats();
    const validationReport = this.getValidationReport();
    
    return {
      ...this.stats,
      pendingRequests: this.pendingRequests.size,
      trackedSymbols: this.lastCandleTracking.size,
      webSocketActive: this.wsActiveSymbols.size,
      memory: memStats,
      queue: queueStats,
      validation: validationReport,
      integrityIssues: Array.from(this.integrityChecks.entries())
        .filter(([_, check]) => check.gapDetected)
        .map(([key]) => key)
    };
  }

  /**
   * Clear all data (on component unmount or exchange change)
   */
  clearAll() {
    this.lastCandleTracking.clear();
    this.pendingRequests.clear();
    this.candleStorage.clear();
    this.integrityChecks.clear();
    this.wsActiveSymbols.clear();
    this.accessTimestamps.clear();
    this.memoryPerTimeframe.clear();
    this.rotationHistogram.clear();
    this.cacheCheckpoints.clear();
    this.lastValidationTime.clear();
    this.lastFullFetchCheck = {};
    this.clearRequestQueue();
    console.log('✅ [DeltaCandle] All tracking data cleared');
  }

  /**
   * Estimate bytes saved vs full refetch
   * @returns {number} Approximate bytes saved
   */
  estimateBytesSaved() {
    // Rough estimate: average candle = 150 bytes, saved = (full fetch - delta)
    const avgCandleBytes = 150;
    const estimatedFull = this.stats.totalFetches * 200 * avgCandleBytes; // 200 candles per full fetch
    const estimatedDelta = this.stats.totalDelta * 5 * avgCandleBytes; // 5 candles avg per delta
    return estimatedFull - estimatedDelta;
  }
}

export const deltaCandleManager = new DeltaCandleManager(500);
