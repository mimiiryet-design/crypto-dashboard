/**
 * Memoization utility for the crypto dashboard
 * 
 * This utility provides several memoization strategies:
 * 1. Basic memoization - Caches results based on arguments
 * 2. Time-based memoization - Caches results with expiration
 * 3. LRU (Least Recently Used) cache - Limits cache size
 */

/**
 * Basic memoization function that caches results based on arguments
 * @param {Function} fn - The function to memoize
 * @returns {Function} - Memoized function
 */
export function memoize(fn) {
  const cache = new Map();
  
  return function(...args) {
    // Create a key from the arguments
    const key = JSON.stringify(args);
    
    // If we've seen these arguments before, return the cached result
    if (cache.has(key)) {
      return cache.get(key);
    }
    
    // Otherwise, call the function and cache the result
    const result = fn.apply(this, args);
    cache.set(key, result);
    return result;
  };
}

/**
 * Time-based memoization that expires cache entries after a specified time
 * @param {Function} fn - The function to memoize
 * @param {number} maxAge - Maximum age in milliseconds
 * @returns {Function} - Memoized function with time-based expiration
 */
export function memoizeWithExpiration(fn, maxAge = 60000) { // Default: 1 minute
  const cache = new Map();
  
  return function(...args) {
    const key = JSON.stringify(args);
    const cached = cache.get(key);
    
    const now = Date.now();
    
    // If we have a cached value that hasn't expired
    if (cached && now - cached.timestamp < maxAge) {
      return cached.value;
    }
    
    // Call the function and cache the result with timestamp
    const result = fn.apply(this, args);
    cache.set(key, { value: result, timestamp: now });
    return result;
  };
}

/**
 * LRU (Least Recently Used) cache implementation
 * Limits the cache size and removes least recently used items
 * @param {Function} fn - The function to memoize
 * @param {number} maxSize - Maximum number of items to keep in cache
 * @returns {Function} - Memoized function with LRU cache
 */
export function memoizeLRU(fn, maxSize = 100) {
  const cache = new Map();
  
  return function(...args) {
    const key = JSON.stringify(args);
    
    // If we've seen these arguments before
    if (cache.has(key)) {
      // Get the value
      const value = cache.get(key);
      // Delete and re-add to make it the most recently used
      cache.delete(key);
      cache.set(key, value);
      return value;
    }
    
    // Call the function
    const result = fn.apply(this, args);
    
    // If we're at capacity, delete the oldest item (first item in Map)
    if (cache.size >= maxSize) {
      const oldestKey = cache.keys().next().value;
      cache.delete(oldestKey);
    }
    
    // Add the new result
    cache.set(key, result);
    return result;
  };
}

/**
 * Memoize a function that returns a Promise
 * @param {Function} fn - The async function to memoize
 * @returns {Function} - Memoized async function
 */
export function memoizeAsync(fn) {
  const cache = new Map();
  
  return async function(...args) {
    const key = JSON.stringify(args);
    
    if (cache.has(key)) {
      return cache.get(key);
    }
    
    try {
      // For async functions, we need to cache the promise
      const resultPromise = fn.apply(this, args);
      cache.set(key, resultPromise);
      return await resultPromise;
    } catch (error) {
      // If there's an error, remove the failed promise from cache
      cache.delete(key);
      throw error;
    }
  };
}

/**
 * Memoize a React component's render
 * This is a simplified version of React.memo with custom comparison
 * @param {Function} component - React component to memoize
 * @param {Function} areEqual - Custom comparison function (optional)
 * @returns {Function} - Memoized component
 */
export function memoizeComponent(component, areEqual) {
  // This is just a wrapper around React.memo
  // React.memo should be imported in the component file that uses this
  // For now, we'll return the component as-is to avoid React import issues
  console.warn('memoizeComponent: Use React.memo directly in your component file');
  return component;
}

/**
 * Clear all memoization caches
 * This function returns a new memoized function with a fresh cache
 * @param {Function} memoizedFn - The memoized function
 * @param {Function} originalFn - The original function
 * @param {Object} options - Options for the memoization function
 * @returns {Function} - New memoized function with fresh cache
 */
export function clearMemoizeCache(memoizedFn, originalFn, options = {}) {
  // Determine which memoization function was used
  if (options.maxAge) {
    return memoizeWithExpiration(originalFn, options.maxAge);
  } else if (options.maxSize) {
    return memoizeLRU(originalFn, options.maxSize);
  } else if (options.isAsync) {
    return memoizeAsync(originalFn);
  } else {
    return memoize(originalFn);
  }
}

export default memoize;