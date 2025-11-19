/**
 * Error Boundary Component
 * Catches JavaScript errors anywhere in the child component tree and displays a fallback UI
 */

import React from 'react';
import { errorHandler, AppError, ErrorTypes, ErrorSeverity } from '../services/ErrorHandler.js';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null
    };
  }

  static getDerivedStateFromError(error) {
    // Update state so the next render will show the fallback UI
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Create structured error
    const appError = new AppError(
      error.message,
      ErrorTypes.UNKNOWN,
      ErrorSeverity.HIGH,
      {
        componentStack: errorInfo.componentStack,
        errorBoundary: this.props.name || 'Unknown',
        props: this.props.errorContext || {}
      }
    );

    // Handle the error through our centralized system
    errorHandler.handleError(appError, {
      showToast: false, // Don't show toast as we'll show custom UI
      logError: true
    });

    // Update state with error details
    this.setState({
      error: appError,
      errorInfo,
      errorId: appError.id
    });
  }

  handleRetry = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null
    });
  };

  handleReportError = () => {
    if (this.state.error) {
      // Copy error details to clipboard
      const errorDetails = {
        id: this.state.errorId,
        message: this.state.error.message,
        timestamp: this.state.error.timestamp,
        context: this.state.error.context
      };

      navigator.clipboard.writeText(JSON.stringify(errorDetails, null, 2))
        .then(() => {
          alert('Error details copied to clipboard');
        })
        .catch(() => {
          console.error('Failed to copy error details');
        });
    }
  };

  render() {
    if (this.state.hasError) {
      // Custom fallback UI
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.handleRetry);
      }

      // Default fallback UI
      return (
        <div className="error-boundary">
          <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
              <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
                <div className="text-center">
                  <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
                    <svg
                      className="h-6 w-6 text-red-600"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                      />
                    </svg>
                  </div>
                  
                  <h2 className="mt-4 text-lg font-medium text-gray-900">
                    Something went wrong
                  </h2>
                  
                  <p className="mt-2 text-sm text-gray-600">
                    {this.props.userFriendlyMessage || 
                     'An unexpected error occurred. Please try refreshing the page.'}
                  </p>

                  {this.state.errorId && (
                    <p className="mt-2 text-xs text-gray-400">
                      Error ID: {this.state.errorId}
                    </p>
                  )}

                  <div className="mt-6 flex flex-col space-y-3">
                    <button
                      onClick={this.handleRetry}
                      className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                      Try Again
                    </button>

                    <button
                      onClick={() => window.location.reload()}
                      className="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                      Refresh Page
                    </button>

                    {process.env.NODE_ENV === 'development' && (
                      <button
                        onClick={this.handleReportError}
                        className="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-500 bg-gray-50 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                      >
                        Copy Error Details
                      </button>
                    )}
                  </div>

                  {process.env.NODE_ENV === 'development' && this.state.error && (
                    <details className="mt-6 text-left">
                      <summary className="text-sm font-medium text-gray-700 cursor-pointer">
                        Technical Details
                      </summary>
                      <div className="mt-2 p-3 bg-gray-100 rounded text-xs font-mono text-gray-600 overflow-auto max-h-40">
                        <div><strong>Message:</strong> {this.state.error.message}</div>
                        <div><strong>Type:</strong> {this.state.error.type}</div>
                        <div><strong>Severity:</strong> {this.state.error.severity}</div>
                        {this.state.error.context && (
                          <div><strong>Context:</strong> {JSON.stringify(this.state.error.context, null, 2)}</div>
                        )}
                        {this.state.errorInfo && (
                          <div><strong>Component Stack:</strong> {this.state.errorInfo.componentStack}</div>
                        )}
                      </div>
                    </details>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Higher-order component for easier usage
export const withErrorBoundary = (Component, errorBoundaryProps = {}) => {
  const WrappedComponent = (props) => (
    <ErrorBoundary {...errorBoundaryProps}>
      <Component {...props} />
    </ErrorBoundary>
  );

  WrappedComponent.displayName = `withErrorBoundary(${Component.displayName || Component.name})`;
  return WrappedComponent;
};

// Hook for error boundary context
export const useErrorHandler = () => {
  const handleError = (error, options = {}) => {
    return errorHandler.handleError(error, options);
  };

  const withRetry = (operation, options = {}) => {
    return errorHandler.withRetry(operation, options);
  };

  return {
    handleError,
    withRetry,
    onError: errorHandler.onError.bind(errorHandler)
  };
};

export default ErrorBoundary;