/**
 * Retry Manager
 * Handles intelligent retry logic for transient failures
 * 
 * Features:
 * - Error classification (transient vs permanent)
 * - Configurable retry counts per error type
 * - Retry tracking and logging
 * - Automatic retry with immediate retry (no delay)
 * - Integration with TradeHistoryManager for logging
 */

export class RetryManager {
  constructor(options = {}) {
    // Retry configuration
    this.config = {
      // Transient errors: retry up to 3 times
      maxTransientRetries: options.maxTransientRetries || 3,
      
      // Permanent errors: don't retry (0 retries)
      maxPermanentRetries: options.maxPermanentRetries || 0,
      
      // Enable retry logging to console
      verbose: options.verbose !== false,
      
      // Callbacks for monitoring
      onRetry: options.onRetry,
      onRetryExhausted: options.onRetryExhausted,
      onSuccess: options.onSuccess
    };

    // Error tracking
    this.retryStats = {
      totalAttempts: 0,
      totalRetries: 0,
      successfulRetries: 0,
      failedRetries: 0
    };
  }

  /**
   * Classify error as transient or permanent
   * Returns { isTransient, category, retryCount }
   */
  classifyError(error) {
    const errorStr = error?.message?.toLowerCase() || '';
    const statusCode = error?.status || error?.statusCode || 0;

    // Network/Connection errors (transient)
    if (
      errorStr.includes('network') ||
      errorStr.includes('timeout') ||
      errorStr.includes('econnrefused') ||
      errorStr.includes('econnreset') ||
      errorStr.includes('etimedout') ||
      errorStr.includes('socket') ||
      statusCode === 0 // Network error
    ) {
      return {
        isTransient: true,
        category: 'NETWORK_ERROR',
        retryCount: this.config.maxTransientRetries,
        description: 'Network connectivity issue'
      };
    }

    // Server errors 5xx (transient)
    if (statusCode >= 500 && statusCode < 600) {
      return {
        isTransient: true,
        category: 'SERVER_ERROR',
        retryCount: this.config.maxTransientRetries,
        description: `Server error ${statusCode}`
      };
    }

    // Timeout errors (transient)
    if (
      errorStr.includes('abort') ||
      errorStr.includes('canceled') ||
      statusCode === 408 || // Request Timeout
      statusCode === 504    // Gateway Timeout
    ) {
      return {
        isTransient: true,
        category: 'TIMEOUT_ERROR',
        retryCount: this.config.maxTransientRetries,
        description: 'Request timeout'
      };
    }

    // Authentication errors (permanent - don't retry)
    if (
      errorStr.includes('unauthorized') ||
      errorStr.includes('forbidden') ||
      errorStr.includes('authentication') ||
      errorStr.includes('invalid api key') ||
      statusCode === 401 || // Unauthorized
      statusCode === 403    // Forbidden
    ) {
      return {
        isTransient: false,
        category: 'AUTH_ERROR',
        retryCount: this.config.maxPermanentRetries,
        description: 'Authentication/authorization failed'
      };
    }

    // Validation errors (permanent - don't retry)
    if (
      errorStr.includes('validation') ||
      errorStr.includes('invalid') ||
      errorStr.includes('bad request') ||
      statusCode === 400 || // Bad Request
      statusCode === 422    // Unprocessable Entity
    ) {
      return {
        isTransient: false,
        category: 'VALIDATION_ERROR',
        retryCount: this.config.maxPermanentRetries,
        description: 'Validation error'
      };
    }

    // Not found errors (permanent - don't retry)
    if (statusCode === 404) {
      return {
        isTransient: false,
        category: 'NOT_FOUND_ERROR',
        retryCount: this.config.maxPermanentRetries,
        description: 'Resource not found'
      };
    }

    // Default: treat unknown errors as transient (conservative)
    return {
      isTransient: true,
      category: 'UNKNOWN_ERROR',
      retryCount: this.config.maxTransientRetries,
      description: 'Unknown error'
    };
  }

  /**
   * Execute a function with automatic retry logic
   * 
   * @param {Function} fn - Async function to execute
   * @param {string} operationName - Name of operation for logging
   * @param {object} context - Context for logging (used in callbacks)
   * @returns {Promise<any>} - Result of successful execution
   */
  async execute(fn, operationName = 'operation', context = {}) {
    const startTime = Date.now();
    let lastError = null;
    let retryCount = 0;
    let totalAttempts = 0;

    while (true) {
      totalAttempts++;
      this.retryStats.totalAttempts++;

      try {
        // Execute the operation
        const result = await fn();

        // Success!
        if (this.config.verbose && totalAttempts > 1) {
          console.log(
            `✅ [RetryManager] ${operationName}: Success on attempt ${totalAttempts}`
          );
        }

        if (retryCount > 0) {
          this.retryStats.successfulRetries++;
          if (this.config.onSuccess) {
            this.config.onSuccess({
              operationName,
              attempts: totalAttempts,
              duration: Date.now() - startTime,
              ...context
            });
          }
        }

        return result;
      } catch (error) {
        lastError = error;
        const errorInfo = this.classifyError(error);

        // Check if we should retry
        if (retryCount < errorInfo.retryCount) {
          retryCount++;
          this.retryStats.totalRetries++;

          if (this.config.verbose) {
            console.warn(
              `⚠️  [RetryManager] ${operationName}: Attempt ${totalAttempts} failed (${errorInfo.category})`
            );
            console.warn(
              `   → Retrying... (${retryCount}/${errorInfo.retryCount}) - ${errorInfo.description}`
            );
          }

          if (this.config.onRetry) {
            this.config.onRetry({
              operationName,
              attempt: totalAttempts,
              retryAttempt: retryCount,
              maxRetries: errorInfo.retryCount,
              error: error.message,
              category: errorInfo.category,
              duration: Date.now() - startTime,
              ...context
            });
          }

          // Immediate retry (no delay as per requirements)
          continue;
        }

        // No more retries available
        this.retryStats.failedRetries++;

        if (this.config.verbose) {
          console.error(
            `❌ [RetryManager] ${operationName}: Failed after ${totalAttempts} attempt(s) - ${errorInfo.category}`
          );
          console.error(
            `   → ${errorInfo.description}: ${error.message}`
          );
        }

        if (this.config.onRetryExhausted) {
          this.config.onRetryExhausted({
            operationName,
            attempts: totalAttempts,
            error: error.message,
            category: errorInfo.category,
            duration: Date.now() - startTime,
            ...context
          });
        }

        throw error;
      }
    }
  }

  /**
   * Execute with detailed retry tracking for trade operations
   * Includes retry count in result
   */
  async executeWithTracking(fn, operationName, context = {}) {
    const result = {
      success: false,
      attempts: 0,
      retries: 0,
      duration: 0,
      result: null,
      error: null
    };

    const startTime = Date.now();
    let attempt = 0;
    let retryCount = 0;
    let lastError = null;

    while (true) {
      attempt++;
      result.attempts = attempt;
      result.retries = retryCount;

      try {
        result.result = await fn();
        result.success = true;
        result.duration = Date.now() - startTime;
        return result;
      } catch (error) {
        lastError = error;
        const errorInfo = this.classifyError(error);

        if (retryCount < errorInfo.retryCount) {
          retryCount++;

          if (this.config.verbose) {
            console.warn(
              `⚠️  [RetryManager] ${operationName}: Attempt ${attempt} failed`
            );
            console.warn(
              `   → Retrying... (${retryCount}/${errorInfo.retryCount})`
            );
          }

          continue;
        }

        // Failed after all retries
        result.error = error.message;
        result.duration = Date.now() - startTime;
        result.errorCategory = errorInfo.category;
        return result;
      }
    }
  }

  /**
   * Get retry statistics
   */
  getStats() {
    return {
      ...this.retryStats,
      successRate: this.retryStats.totalAttempts > 0
        ? ((this.retryStats.totalAttempts - this.retryStats.failedRetries) / this.retryStats.totalAttempts * 100).toFixed(2) + '%'
        : 'N/A'
    };
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.retryStats = {
      totalAttempts: 0,
      totalRetries: 0,
      successfulRetries: 0,
      failedRetries: 0
    };
  }

  /**
   * Check if error is transient (worth retrying)
   */
  isTransientError(error) {
    return this.classifyError(error).isTransient;
  }

  /**
   * Check if error is permanent (don't retry)
   */
  isPermanentError(error) {
    return !this.classifyError(error).isTransient;
  }
}

// Singleton instance for application-wide use
let singletonInstance = null;

export function getRetryManager() {
  if (!singletonInstance) {
    singletonInstance = new RetryManager({
      verbose: true,
      maxTransientRetries: 3,
      maxPermanentRetries: 0
    });
  }
  return singletonInstance;
}