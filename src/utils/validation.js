/**
 * Validation Utilities
 * Comprehensive input validation functions for the crypto dashboard
 */

/**
 * Validates API keys
 * @param {string} key - The API key to validate
 * @param {string} provider - The API provider (e.g., 'binance', 'coingecko')
 * @returns {Object} - Validation result with isValid and message properties
 */
export const validateApiKey = (key, provider) => {
  // Allow empty keys for services that have free tiers
  if (!key && ['coingecko', 'binance'].includes(provider.toLowerCase())) {
    return { isValid: true, message: 'Using free tier' };
  }

  // Basic validation - API keys should not contain certain characters
  if (key && /[<>{}()/\\]/.test(key)) {
    return { 
      isValid: false, 
      message: 'API key contains invalid characters' 
    };
  }

  // Provider-specific validation
  switch (provider.toLowerCase()) {
    case 'binance':
      if (key && key.length < 10) {
        return { isValid: false, message: 'Binance API key is too short' };
      }
      break;
    case 'coinapi':
      if (key && !/^[A-Z0-9-]{36}$/.test(key)) {
        return { isValid: false, message: 'CoinAPI key should be 36 characters (UUID format)' };
      }
      break;
    case 'coingecko':
      if (key && key.length < 20) {
        return { isValid: false, message: 'CoinGecko API key is too short' };
      }
      break;
    default:
      // Generic validation for other providers
      if (key && key.length < 8) {
        return { isValid: false, message: 'API key is too short' };
      }
  }

  return { isValid: true, message: 'Valid API key' };
};

/**
 * Validates trading parameters
 * @param {Object} params - Trading parameters
 * @returns {Object} - Validation result with isValid, errors, and sanitized parameters
 */
export const validateTradingParams = (params) => {
  const errors = {};
  const sanitized = { ...params };

  // Validate numeric parameters
  const numericParams = [
    'shortPeriod', 'longPeriod', 'period', 'oversoldLevel', 'overboughtLevel',
    'positionSize', 'initialCapital', 'fastPeriod', 'slowPeriod', 'signalPeriod'
  ];

  numericParams.forEach(param => {
    if (param in params) {
      // Convert to number and validate
      const value = Number(params[param]);
      
      if (isNaN(value)) {
        errors[param] = 'Must be a number';
      } else {
        // Apply constraints based on parameter type
        switch (param) {
          case 'positionSize':
            if (value <= 0 || value > 1) {
              errors[param] = 'Position size must be between 0 and 1';
            } else {
              sanitized[param] = value;
            }
            break;
          case 'initialCapital':
            if (value <= 0) {
              errors[param] = 'Initial capital must be positive';
            } else {
              sanitized[param] = value;
            }
            break;
          case 'oversoldLevel':
            if (value < 0 || value > 50) {
              errors[param] = 'Oversold level must be between 0 and 50';
            } else {
              sanitized[param] = value;
            }
            break;
          case 'overboughtLevel':
            if (value < 50 || value > 100) {
              errors[param] = 'Overbought level must be between 50 and 100';
            } else {
              sanitized[param] = value;
            }
            break;
          default:
            // General validation for period parameters
            if (value <= 0) {
              errors[param] = 'Period must be positive';
            } else {
              sanitized[param] = value;
            }
        }
      }
    }
  });

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized
  };
};

/**
 * Validates cryptocurrency symbol
 * @param {string} symbol - The symbol to validate
 * @returns {Object} - Validation result with isValid and sanitized symbol
 */
export const validateSymbol = (symbol) => {
  if (!symbol || typeof symbol !== 'string') {
    return { isValid: false, sanitized: 'BTC-USDT' }; // Default to BTC if invalid
  }

  // Remove any HTML tags and special characters (keep hyphen for Coinbase format)
  const sanitized = symbol
    .replace(/<[^>]*>/g, '')
    .replace(/[^\w-]/g, '')
    .toUpperCase();

  // Ensure it ends with a common trading pair
  if (!sanitized.endsWith('USDT') && !sanitized.endsWith('USD') && 
      !sanitized.endsWith('BTC') && !sanitized.endsWith('ETH')) {
    return { isValid: false, sanitized: sanitized.includes('-') ? sanitized + 'USDT' : sanitized + 'USDT' };
  }

  return { isValid: true, sanitized };
};

/**
 * Sanitizes user input to prevent XSS attacks
 * @param {string} input - The user input to sanitize
 * @returns {string} - Sanitized input
 */
export const sanitizeInput = (input) => {
  if (typeof input !== 'string') {
    return '';
  }
  
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\\/g, '&#92;')
    .replace(/`/g, '&#96;');
};

/**
 * Validates date range
 * @param {Date|string} startDate - Start date
 * @param {Date|string} endDate - End date
 * @returns {Object} - Validation result with isValid and message
 */
export const validateDateRange = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  if (isNaN(start.getTime())) {
    return { isValid: false, message: 'Invalid start date' };
  }
  
  if (isNaN(end.getTime())) {
    return { isValid: false, message: 'Invalid end date' };
  }
  
  if (start > end) {
    return { isValid: false, message: 'Start date must be before end date' };
  }
  
  // Limit date range to reasonable values (e.g., max 5 years)
  const fiveYearsInMs = 5 * 365 * 24 * 60 * 60 * 1000;
  if (end - start > fiveYearsInMs) {
    return { isValid: false, message: 'Date range cannot exceed 5 years' };
  }
  
  return { isValid: true, message: 'Valid date range' };
};

/**
 * Validates optimization parameters
 * @param {Object} params - Optimization parameters
 * @returns {Object} - Validation result with isValid and errors
 */
export const validateOptimizationParams = (params) => {
  const errors = {};
  
  // Validate optimization target
  if (params.optimizationTarget) {
    const validTargets = ['sharpeRatio', 'totalReturn', 'profitFactor', 'winRate', 'composite'];
    if (!validTargets.includes(params.optimizationTarget)) {
      errors.optimizationTarget = 'Invalid optimization target';
    }
  }
  
  // Validate optimization method
  if (params.optimizationMethod) {
    const validMethods = ['grid', 'genetic'];
    if (!validMethods.includes(params.optimizationMethod)) {
      errors.optimizationMethod = 'Invalid optimization method';
    }
  }
  
  // Validate parameter ranges
  if (params.parameterRanges) {
    Object.entries(params.parameterRanges).forEach(([param, range]) => {
      if (range.type === 'range') {
        if (range.min >= range.max) {
          errors[`${param}.range`] = 'Min value must be less than max value';
        }
        if (range.step <= 0) {
          errors[`${param}.step`] = 'Step must be positive';
        }
      } else if (range.type === 'list') {
        if (!Array.isArray(range.values) || range.values.length === 0) {
          errors[`${param}.values`] = 'Must provide a non-empty array of values';
        }
      }
    });
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};