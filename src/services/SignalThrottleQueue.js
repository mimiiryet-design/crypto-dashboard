/**
 * Signal Throttle Queue
 * Implements sequential signal processing with configurable delays
 * Prevents bot overload by processing signals one at a time
 */

export class SignalThrottleQueue {
  constructor(options = {}) {
    this.minDelayBetweenSignals = options.minDelayBetweenSignals || 500;
    this.maxQueueSize = options.maxQueueSize || 50;
    this.maxSignalAge = options.maxSignalAge || 30000;
    this.maxRetries = options.maxRetries || 3;
    this.failedSignalExpireMs = options.failedSignalExpireMs || 300000;
    
    this.queue = [];
    this.lastSignalTime = 0;
    this.failedSignals = new Map();
    this.deduplicationCache = new Set();
    
    this.onSignalProcessed = options.onSignalProcessed || (() => {});
    this.onSignalFailed = options.onSignalFailed || (() => {});
    this.onQueueUpdated = options.onQueueUpdated || (() => {});

    this.expiryCheckInterval = setInterval(() => this.expireOldFailures(), 30000);
  }

  getSignalKey(signal) {
    return `${signal.symbol}:${signal.direction}:${signal.source || 'default'}`;
  }

  /**
   * Check if an identical signal already exists in the queue using cache
   * O(1) operation instead of O(n)
   */
  isDuplicateSignal(signal) {
    return this.deduplicationCache.has(this.getSignalKey(signal));
  }

  expireOldFailures() {
    const now = Date.now();
    const keysToDelete = [];

    for (const [key, value] of this.failedSignals) {
      if (now - value.timestamp > this.failedSignalExpireMs) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.failedSignals.delete(key));
  }

  /**
   * Add a signal to the queue with priority
   * @param {Object} signal - The signal object
   * @param {string} priority - 'high', 'normal', or 'low'
   * @returns {boolean} - True if queued successfully
   */
  enqueue(signal, priority = 'normal') {
    if (this.queue.length >= this.maxQueueSize) {
      return false;
    }

    if (this.isDuplicateSignal(signal)) {
      return false;
    }

    const queueItem = {
      signal,
      priority,
      timestamp: Date.now(),
      attempts: 0
    };

    const signalKey = this.getSignalKey(signal);
    this.deduplicationCache.add(signalKey);

    if (priority === 'high') {
      this.queue.unshift(queueItem);
    } else if (priority === 'low') {
      this.queue.push(queueItem);
    } else {
      this.queue.push(queueItem);
    }

    this.onQueueUpdated(this.getQueueStats());
    return true;
  }

  /**
   * Get the first signal without removing it
   * @returns {Object|null} - First queue item or null
   */
  peekFirst() {
    if (this.queue.length === 0) {
      return null;
    }
    return this.queue[0];
  }

  /**
   * Remove and return the first signal from the queue
   * @returns {Object|null} - First queue item or null
   */
  dequeueFirst() {
    if (this.queue.length === 0) {
      return null;
    }

    const item = this.queue.shift();
    const signalKey = this.getSignalKey(item.signal);
    this.deduplicationCache.delete(signalKey);

    const waitTime = Date.now() - item.timestamp;

    this.onSignalProcessed({
      remainingInQueue: this.queue.length,
      waitTimeMs: waitTime
    });

    this.onQueueUpdated(this.getQueueStats());
    return item;
  }

  /**
   * Get the current size of the queue
   * @returns {number} - Number of signals in queue
   */
  getSize() {
    return this.queue.length;
  }

  /**
   * Get minimum delay before next signal can be processed
   * @returns {number} - Milliseconds to wait
   */
  getMinDelay() {
    const timeSinceLastSignal = Date.now() - this.lastSignalTime;
    const delayRemaining = Math.max(0, this.minDelayBetweenSignals - timeSinceLastSignal);
    return delayRemaining;
  }

  /**
   * Update last signal time (called after signal is sent)
   */
  updateLastSignalTime() {
    this.lastSignalTime = Date.now();
  }

  /**
   * Get comprehensive queue statistics
   * @returns {Object} - Queue stats including next signal info
   */
  getQueueStats() {
    const nextItem = this.queue[0];
    const nextSignal = nextItem ? nextItem.signal : null;
    
    let totalWaitTime = 0;
    this.queue.forEach((item) => {
      totalWaitTime += Date.now() - item.timestamp;
    });

    const averageWaitTime = this.queue.length > 0 ? totalWaitTime / this.queue.length : 0;
    const timeSinceLastSignal = Date.now() - this.lastSignalTime;
    const minDelayRemaining = Math.max(0, this.minDelayBetweenSignals - timeSinceLastSignal);

    return {
      queueSize: this.queue.length,
      maxQueueSize: this.maxQueueSize,
      nextSignal,
      averageWaitTimeMs: Math.round(averageWaitTime),
      minDelayRemainingMs: minDelayRemaining,
      failedSignalsCount: this.failedSignals.size
    };
  }

  /**
   * Clear the queue
   */
  clear() {
    this.queue = [];
    this.failedSignals.clear();
    this.deduplicationCache.clear();
    this.onQueueUpdated(this.getQueueStats());
  }

  /**
   * Cleanup resources (intervals, etc)
   */
  destroy() {
    if (this.expiryCheckInterval) {
      clearInterval(this.expiryCheckInterval);
    }
    this.clear();
  }

  /**
   * Check if a signal has expired (too old)
   * @param {Object} item - Queue item
   * @returns {boolean} - True if signal is too old
   */
  isSignalExpired(item) {
    const age = Date.now() - item.timestamp;
    return age > this.maxSignalAge;
  }

  /**
   * Mark a signal as failed and increment retry count
   * @param {Object} item - Queue item
   * @param {string} error - Error message
   * @returns {boolean} - True if signal should be retried
   */
  markSignalFailed(item, error) {
    item.attempts++;

    if (item.attempts >= this.maxRetries) {
      this.failedSignals.set(item.signal.id || item.signal.symbol, {
        attempts: item.attempts,
        error,
        timestamp: Date.now()
      });

      this.onSignalFailed({
        error,
        attempts: item.attempts,
        signal: item.signal
      });

      return false;
    }

    return true;
  }

  /**
   * Get failed signals log
   * @returns {Array} - Array of failed signal entries
   */
  getFailedSignals() {
    return Array.from(this.failedSignals.values());
  }
}
