/**
 * Centralized Error Handler Service
 * Provides consistent error handling, logging, and user feedback across the application
 */

import { toast } from 'react-toastify';

// Error Types and Classifications
export const ErrorTypes = {
  NETWORK: 'NETWORK',
  API: 'API',
  VALIDATION: 'VALIDATION',
  AUTHENTICATION: 'AUTHENTICATION',
  PERMISSION: 'PERMISSION',
  RATE_LIMIT: 'RATE_LIMIT',
  WEBSOCKET: 'WEBSOCKET',
  DATA_PROCESSING: 'DATA_PROCESSING',
  UNKNOWN: 'UNKNOWN'
};

export const ErrorSeverity = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL'
};

// Custom Error Classes
export class AppError extends Error {
  constructor(message, type = ErrorTypes.UNKNOWN, severity = ErrorSeverity.MEDIUM, context = {}) {
    super(message);
    this.name = 'AppError';
    this.type = type;
    this.severity = severity;
    this.context = context;
    this.timestamp = new Date();
    this.id = this.generateErrorId();
  }

  generateErrorId() {
    return `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      message: this.message,
      type: this.type,
      severity: this.severity,
      context: this.context,
      timestamp: this.timestamp,
      stack: this.stack
    };
  }
}

export class NetworkError extends AppError {
  constructor(message, context = {}) {
    super(message, ErrorTypes.NETWORK, ErrorSeverity.MEDIUM, context);
    this.name = 'NetworkError';
  }
}

export class APIError extends AppError {
  constructor(message, statusCode, context = {}) {
    super(message, ErrorTypes.API, ErrorSeverity.MEDIUM, { ...context, statusCode });
    this.name = 'APIError';
    this.statusCode = statusCode;
  }
}

export class ValidationError extends AppError {
  constructor(message, field, context = {}) {
    super(message, ErrorTypes.VALIDATION, ErrorSeverity.LOW, { ...context, field });
    this.name = 'ValidationError';
    this.field = field;
  }
}

export class WebSocketError extends AppError {
  constructor(message, context = {}) {
    super(message, ErrorTypes.WEBSOCKET, ErrorSeverity.MEDIUM, context);
    this.name = 'WebSocketError';
  }
}

export class DataProcessingError extends AppError {
  constructor(message, context = {}) {
    super(message, ErrorTypes.DATA_PROCESSING, ErrorSeverity.MEDIUM, context);
    this.name = 'DataProcessingError';
  }
}

// Main Error Handler Service
export class ErrorHandler {
  constructor() {
    this.errorLog = [];
    this.maxLogSize = 1000;
    this.retryConfig = {
      maxRetries: 3,
      baseDelay: 1000,
      maxDelay: 10000,
      backoffFactor: 2
    };
    this.errorCallbacks = new Map();
    this.suppressedErrors = new Map();
    
    // Initialize error monitoring
    if (typeof window !== 'undefined') {
      this.initializeErrorMonitoring();
    }
  }

  /**
   * Initialize global error monitoring
   */
  initializeErrorMonitoring() {
    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.handleError(
        new AppError(
          `Unhandled Promise Rejection: ${event.reason}`,
          ErrorTypes.UNKNOWN,
          ErrorSeverity.HIGH,
          { reason: event.reason }
        )
      );
    });

    // Handle global JavaScript errors
    window.addEventListener('error', (event) => {
      this.handleError(
        new AppError(
          `Global Error: ${event.message}`,
          ErrorTypes.UNKNOWN,
          ErrorSeverity.HIGH,
          {
            filename: event.filename,
            lineno: event.lineno,
            colno: event.colno,
            error: event.error
          }
        )
      );
    });
  }

  /**
   * Main error handling method
   */
  handleError(error, options = {}) {
    const {
      showToast = true,
      logError = true,
      suppressDuplicates = true,
      context = {}
    } = options;

    // Convert to AppError if needed
    const appError = this.normalizeError(error, context);

    // Check for duplicate suppression
    if (suppressDuplicates && this.isDuplicateError(appError)) {
      return appError;
    }

    // Log the error
    if (logError) {
      this.logError(appError);
    }

    // Show user notification
    if (showToast) {
      this.showErrorToast(appError);
    }

    // Trigger error callbacks
    this.triggerErrorCallbacks(appError);

    // Report to external services (if configured)
    this.reportError(appError);

    return appError;
  }

  /**
   * Convert any error to AppError
   */
  normalizeError(error, context = {}) {
    if (error instanceof AppError) {
      return error;
    }

    if (error instanceof Error) {
      // Classify common error types
      let type = ErrorTypes.UNKNOWN;
      let severity = ErrorSeverity.MEDIUM;

      if (error.name === 'TypeError' || error.name === 'ReferenceError') {
        type = ErrorTypes.DATA_PROCESSING;
        severity = ErrorSeverity.HIGH;
      } else if (error.message.includes('fetch') || error.message.includes('network')) {
        type = ErrorTypes.NETWORK;
      } else if (error.message.includes('401') || error.message.includes('unauthorized')) {
        type = ErrorTypes.AUTHENTICATION;
        severity = ErrorSeverity.HIGH;
      } else if (error.message.includes('403') || error.message.includes('forbidden')) {
        type = ErrorTypes.PERMISSION;
        severity = ErrorSeverity.HIGH;
      } else if (error.message.includes('429') || error.message.includes('rate limit')) {
        type = ErrorTypes.RATE_LIMIT;
      }

      return new AppError(error.message, type, severity, { ...context, originalError: error });
    }

    // Handle string errors
    if (typeof error === 'string') {
      return new AppError(error, ErrorTypes.UNKNOWN, ErrorSeverity.MEDIUM, context);
    }

    // Handle unknown error types
    return new AppError(
      `Unknown error: ${JSON.stringify(error)}`,
      ErrorTypes.UNKNOWN,
      ErrorSeverity.MEDIUM,
      { ...context, originalError: error }
    );
  }

  /**
   * Check if error is a duplicate
   */
  isDuplicateError(error) {
    const errorKey = `${error.type}_${error.message}`;
    const now = Date.now();
    
    if (this.suppressedErrors.has(errorKey)) {
      const lastOccurrence = this.suppressedErrors.get(errorKey);
      if (now - lastOccurrence < 5000) { // 5 second suppression window
        return true;
      }
    }
    
    this.suppressedErrors.set(errorKey, now);
    return false;
  }

  /**
   * Log error to internal log
   */
  logError(error) {
    // Add to internal log
    this.errorLog.unshift(error.toJSON());
    
    // Maintain log size
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog = this.errorLog.slice(0, this.maxLogSize);
    }

    // Console logging based on severity
    const logMethod = this.getLogMethod(error.severity);
    logMethod(`[${error.type}] ${error.message}`, {
      id: error.id,
      context: error.context,
      timestamp: error.timestamp
    });
  }

  /**
   * Get appropriate console log method based on severity
   */
  getLogMethod(severity) {
    switch (severity) {
      case ErrorSeverity.LOW:
        return console.info;
      case ErrorSeverity.MEDIUM:
        return console.warn;
      case ErrorSeverity.HIGH:
      case ErrorSeverity.CRITICAL:
        return console.error;
      default:
        return console.log;
    }
  }

  /**
   * Show error toast notification
   */
  showErrorToast(error) {
    const message = this.getUserFriendlyMessage(error);
    
    switch (error.severity) {
      case ErrorSeverity.LOW:
        toast.info(message, { autoClose: 3000 });
        break;
      case ErrorSeverity.MEDIUM:
        toast.warn(message, { autoClose: 5000 });
        break;
      case ErrorSeverity.HIGH:
        toast.error(message, { autoClose: 7000 });
        break;
      case ErrorSeverity.CRITICAL:
        toast.error(message, { autoClose: false });
        break;
      default:
        toast(message);
    }
  }

  /**
   * Convert technical error to user-friendly message
   */
  getUserFriendlyMessage(error) {
    const messageMap = {
      [ErrorTypes.NETWORK]: 'Network connection issue. Please check your internet connection.',
      [ErrorTypes.API]: 'Service temporarily unavailable. Please try again in a moment.',
      [ErrorTypes.VALIDATION]: 'Please check your input and try again.',
      [ErrorTypes.AUTHENTICATION]: 'Authentication required. Please log in again.',
      [ErrorTypes.PERMISSION]: 'You don\'t have permission to perform this action.',
      [ErrorTypes.RATE_LIMIT]: 'Too many requests. Please wait a moment before trying again.',
      [ErrorTypes.WEBSOCKET]: 'Real-time connection lost. Attempting to reconnect...',
      [ErrorTypes.DATA_PROCESSING]: 'Error processing data. Please refresh and try again.',
      [ErrorTypes.UNKNOWN]: 'An unexpected error occurred. Please try again.'
    };

    return messageMap[error.type] || error.message;
  }

  /**
   * Register error callback
   */
  onError(callback, errorType = null) {
    const key = errorType || 'global';
    if (!this.errorCallbacks.has(key)) {
      this.errorCallbacks.set(key, new Set());
    }
    this.errorCallbacks.get(key).add(callback);

    // Return unsubscribe function
    return () => {
      const callbacks = this.errorCallbacks.get(key);
      if (callbacks) {
        callbacks.delete(callback);
      }
    };
  }

  /**
   * Trigger error callbacks
   */
  triggerErrorCallbacks(error) {
    // Trigger type-specific callbacks
    const typeCallbacks = this.errorCallbacks.get(error.type);
    if (typeCallbacks) {
      typeCallbacks.forEach(callback => {
        try {
          callback(error);
        } catch (callbackError) {
          console.error('Error in error callback:', callbackError);
        }
      });
    }

    // Trigger global callbacks
    const globalCallbacks = this.errorCallbacks.get('global');
    if (globalCallbacks) {
      globalCallbacks.forEach(callback => {
        try {
          callback(error);
        } catch (callbackError) {
          console.error('Error in global error callback:', callbackError);
        }
      });
    }
  }

  /**
   * Report error to external monitoring service
   */
  reportError(error) {
    // This would integrate with services like Sentry, LogRocket, etc.
    // For now, we'll just log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.group(`🚨 Error Report: ${error.id}`);
      console.error('Error:', error);
      console.error('Stack:', error.stack);
      console.error('Context:', error.context);
      console.groupEnd();
    }
  }

  /**
   * Retry mechanism with exponential backoff
   */
  async withRetry(operation, options = {}) {
    const {
      maxRetries = this.retryConfig.maxRetries,
      baseDelay = this.retryConfig.baseDelay,
      maxDelay = this.retryConfig.maxDelay,
      backoffFactor = this.retryConfig.backoffFactor,
      retryCondition = () => true
    } = options;

    let lastError;
    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        
        // Check if we should retry
        if (!retryCondition(error) || attempt === maxRetries) {
          throw error;
        }
        
        // Calculate delay with exponential backoff and jitter
        const delay = Math.min(
          maxDelay,
          baseDelay * Math.pow(backoffFactor, attempt) * (0.8 + Math.random() * 0.4)
        );
        
        console.warn(`Retry attempt ${attempt + 1}/${maxRetries} after ${Math.round(delay)}ms`);
        
        // Wait before next attempt
        await new Promise(resolve => setTimeout(resolve, delay));
        
        attempt++;
      }
    }

    throw lastError;
  }

  /**
   * Get error log
   */
  getErrorLog() {
    return [...this.errorLog];
  }

  /**
   * Clear error log
   */
  clearErrorLog() {
    this.errorLog = [];
  }
}

// Singleton instance
export const errorHandler = new ErrorHandler();