/**
 * Secure Data Fetching Utilities
 * Provides sanitized data fetching from external sources
 */

/**
 * Sanitizes API response data to prevent XSS and injection attacks
 * @param {any} data - The data to sanitize
 * @returns {any} - Sanitized data
 */
const sanitizeResponseData = (data) => {
  if (typeof data === 'string') {
    // Sanitize strings to prevent XSS
    return data
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/\\/g, '&#92;')
      .replace(/`/g, '&#96;');
  } else if (Array.isArray(data)) {
    // Recursively sanitize arrays
    return data.map(item => sanitizeResponseData(item));
  } else if (data !== null && typeof data === 'object') {
    // Recursively sanitize objects
    const sanitized = {};
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        sanitized[key] = sanitizeResponseData(data[key]);
      }
    }
    return sanitized;
  }
  
  // Return primitives as-is
  return data;
};

/**
 * Validates URL to prevent SSRF attacks
 * @param {string} url - The URL to validate
 * @returns {boolean} - Whether the URL is valid and safe
 */
const isValidUrl = (url) => {
  try {
    const parsedUrl = new URL(url);
    
    // Check for allowed protocols
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return false;
    }
    
    // Prevent localhost and private IP access
    const hostname = parsedUrl.hostname;
    if (
      hostname === 'localhost' || 
      hostname === '127.0.0.1' || 
      hostname.startsWith('192.168.') || 
      hostname.startsWith('10.') || 
      hostname.startsWith('172.16.')
    ) {
      return false;
    }
    
    return true;
  } catch (error) {
    return false;
  }
};

/**
 * Secure fetch wrapper that sanitizes responses
 * @param {string} url - The URL to fetch
 * @param {Object} options - Fetch options
 * @returns {Promise<any>} - Sanitized response data
 */
export const secureFetch = async (url, options = {}) => {
  // Validate URL
  if (!isValidUrl(url)) {
    throw new Error('Invalid or unsafe URL');
  }
  
  try {
    // Set default headers for security
    const secureOptions = {
      ...options,
      headers: {
        ...options.headers,
        'Content-Security-Policy': "default-src 'self'",
        'X-Content-Type-Options': 'nosniff'
      }
    };
    
    const response = await fetch(url, secureOptions);
    
    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}: ${response.statusText}`);
    }
    
    // Handle different response types
    const contentType = response.headers.get('content-type');
    let data;
    
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else if (contentType && contentType.includes('text/')) {
      data = await response.text();
    } else {
      // For binary data, return as-is
      return response;
    }
    
    // Sanitize the response data
    return sanitizeResponseData(data);
  } catch (error) {
    console.error('Secure fetch error:', error);
    throw error;
  }
};

/**
 * Secure API request with rate limiting and retry logic
 * @param {string} url - The URL to fetch
 * @param {Object} options - Fetch options
 * @param {Object} config - Configuration for retries and rate limiting
 * @returns {Promise<any>} - Sanitized response data
 */
export const secureApiRequest = async (url, options = {}, config = {}) => {
  const { 
    maxRetries = 3, 
    retryDelay = 1000,
    timeout = 10000
  } = config;
  
  // Add timeout to fetch
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  const fetchOptions = {
    ...options,
    signal: controller.signal
  };
  
  let retries = 0;
  let lastError;
  
  while (retries < maxRetries) {
    try {
      const result = await secureFetch(url, fetchOptions);
      clearTimeout(timeoutId);
      return result;
    } catch (error) {
      lastError = error;
      retries++;
      
      // Don't retry if it's a validation error
      if (error.message === 'Invalid or unsafe URL') {
        break;
      }
      
      // Don't retry if it's an abort error (timeout)
      if (error.name === 'AbortError') {
        break;
      }
      
      // Wait before retrying
      if (retries < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, retryDelay * retries));
      }
    }
  }
  
  clearTimeout(timeoutId);
  throw lastError;
};