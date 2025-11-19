/**
 * useErrorHandler Hook
 * Provides consistent error handling capabilities to React components
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { 
  errorHandler, 
  AppError, 
  ErrorTypes, 
  ErrorSeverity,
  NetworkError,
  APIError,
  ValidationError,
  WebSocketError,
  DataProcessingError
} from '../services/ErrorHandler.js';

export const useErrorHandler = (options = {}) => {
  const {
    defaultErrorType = ErrorTypes.UNKNOWN,
    defaultSeverity = ErrorSeverity.MEDIUM,
    showToastByDefault = true,
    logErrorsByDefault = true,
    retryConfig = {}
  } = options;

  const [errors, setErrors] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const errorCallbackRef = useRef(null);


  // Handle error with consistent behavior
  const handleError = useCallback((error, customOptions = {}) => {
    const errorOptions = {
      showToast: showToastByDefault,
      logError: logErrorsByDefault,
      ...customOptions
    };

    const appError = errorHandler.handleError(error, errorOptions);
    
    // Add to local error state
    setErrors(prev => [appError, ...prev.slice(0, 9)]); // Keep last 10 errors
    
    return appError;
  }, [showToastByDefault, logErrorsByDefault]);

  // Clear specific error
  const clearError = useCallback((errorId) => {
    setErrors(prev => prev.filter(error => error.id !== errorId));
  }, []);

  // Clear all errors
  const clearAllErrors = useCallback(() => {
    setErrors([]);
  }, []);

  // Async operation wrapper with error handling
  const executeAsync = useCallback(async (operation, options = {}) => {
    const {
      loadingState = true,
      errorType = defaultErrorType,
      severity = defaultSeverity,
      context = {},
      onSuccess,
      onError,
      ...errorOptions
    } = options;

    if (loadingState) {
      setIsLoading(true);
    }

    try {
      const result = await operation();
      
      if (onSuccess) {
        onSuccess(result);
      }
      
      // Clear errors on success
      clearAllErrors();
      setRetryCount(0);
      
      return result;
    } catch (error) {
      const appError = handleError(
        new AppError(error.message, errorType, severity, { ...context, originalError: error }),
        errorOptions
      );
      
      if (onError) {
        onError(appError);
      }
      
      throw appError;
    } finally {
      if (loadingState) {
        setIsLoading(false);
      }
    }
  }, [defaultErrorType, defaultSeverity, handleError, clearAllErrors]);

  // Retry mechanism
  const executeWithRetry = useCallback(async (operation, options = {}) => {
    const mergedRetryConfig = { ...retryConfig, ...options };
    
    try {
      const result = await errorHandler.withRetry(async () => {
        setRetryCount(prev => prev + 1);
        return await executeAsync(operation, { loadingState: false, ...options });
      }, mergedRetryConfig);
      
      setRetryCount(0);
      return result;
    } catch (error) {
      setRetryCount(0);
      throw error;
    }
  }, [retryConfig, executeAsync]);

  // Network request wrapper
  const executeNetworkRequest = useCallback(async (requestFn, options = {}) => {
    return executeAsync(requestFn, {
      errorType: ErrorTypes.NETWORK,
      severity: ErrorSeverity.MEDIUM,
      ...options
    });
  }, [executeAsync]);

  // API request wrapper
  const executeAPIRequest = useCallback(async (requestFn, options = {}) => {
    return executeAsync(async () => {
      try {
        return await requestFn();
      } catch (error) {
        // Transform axios errors to APIError
        if (error.response) {
          throw new APIError(
            error.response.data?.message || error.message,
            error.response.status,
            {
              url: error.config?.url,
              method: error.config?.method,
              data: error.response.data
            }
          );
        } else if (error.request) {
          throw new NetworkError(
            'Network request failed',
            { url: error.config?.url, method: error.config?.method }
          );
        }
        throw error;
      }
    }, {
      errorType: ErrorTypes.API,
      severity: ErrorSeverity.MEDIUM,
      ...options
    });
  }, [executeAsync]);

  // WebSocket operation wrapper
  const executeWebSocketOperation = useCallback(async (operation, options = {}) => {
    return executeAsync(operation, {
      errorType: ErrorTypes.WEBSOCKET,
      severity: ErrorSeverity.MEDIUM,
      ...options
    });
  }, [executeAsync]);

  // Data processing wrapper
  const executeDataProcessing = useCallback(async (processingFn, options = {}) => {
    return executeAsync(processingFn, {
      errorType: ErrorTypes.DATA_PROCESSING,
      severity: ErrorSeverity.MEDIUM,
      ...options
    });
  }, [executeAsync]);

  // Validation wrapper
  const validateAndExecute = useCallback(async (validationFn, operation, options = {}) => {
    try {
      // Run validation first
      const validationResult = await validationFn();
      if (!validationResult.isValid) {
        throw new ValidationError(
          validationResult.message || 'Validation failed',
          validationResult.field,
          validationResult.context
        );
      }
      
      // Execute operation if validation passes
      return await executeAsync(operation, options);
    } catch (error) {
      if (error instanceof ValidationError) {
        handleError(error, { severity: ErrorSeverity.LOW, ...options });
        throw error;
      }
      throw error;
    }
  }, [executeAsync, handleError]);

  // Register for global error events
  useEffect(() => {
    if (options.listenToGlobalErrors) {
      errorCallbackRef.current = errorHandler.onError((error) => {
        setErrors(prev => [error, ...prev.slice(0, 9)]);
      });

      return () => {
        if (errorCallbackRef.current) {
          errorCallbackRef.current();
        }
      };
    }
  }, [options.listenToGlobalErrors]);

  // Get error statistics
  const getErrorStats = useCallback(() => {
    return {
      total: errors.length,
      byType: errors.reduce((acc, error) => {
        acc[error.type] = (acc[error.type] || 0) + 1;
        return acc;
      }, {}),
      bySeverity: errors.reduce((acc, error) => {
        acc[error.severity] = (acc[error.severity] || 0) + 1;
        return acc;
      }, {}),
      recent: errors.slice(0, 5)
    };
  }, [errors]);

  // Check if there are errors of specific type
  const hasErrorOfType = useCallback((errorType) => {
    return errors.some(error => error.type === errorType);
  }, [errors]);

  // Check if there are errors of specific severity
  const hasErrorOfSeverity = useCallback((severity) => {
    return errors.some(error => error.severity === severity);
  }, [errors]);

  // Get the most recent error
  const getLatestError = useCallback(() => {
    return errors[0] || null;
  }, [errors]);

  return {
    // Error state
    errors,
    isLoading,
    retryCount,
    hasErrors: errors.length > 0,
    
    // Error handling methods
    handleError,
    clearError,
    clearAllErrors,
    
    // Execution wrappers
    executeAsync,
    executeWithRetry,
    executeNetworkRequest,
    executeAPIRequest,
    executeWebSocketOperation,
    executeDataProcessing,
    validateAndExecute,
    
    // Error utilities
    getErrorStats,
    hasErrorOfType,
    hasErrorOfSeverity,
    getLatestError,
    
    // Error classes for convenience
    ErrorTypes,
    ErrorSeverity,
    AppError,
    NetworkError,
    APIError,
    ValidationError,
    WebSocketError,
    DataProcessingError
  };
};