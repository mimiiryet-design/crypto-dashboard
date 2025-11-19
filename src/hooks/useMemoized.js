import { useRef, useCallback, useMemo } from 'react';
import { memoize, memoizeWithExpiration, memoizeLRU, memoizeAsync } from '../utils/memoize';

/**
 * Custom hook for memoizing functions in React components
 * 
 * @param {Function} fn - The function to memoize
 * @param {Object} options - Memoization options
 * @param {number} options.maxAge - Maximum age in milliseconds for time-based memoization
 * @param {number} options.maxSize - Maximum cache size for LRU memoization
 * @param {boolean} options.isAsync - Whether the function is async (returns a Promise)
 * @param {Array} dependencies - Dependencies array (similar to useCallback)
 * @returns {Function} - Memoized function
 */
export function useMemoized(fn, options = {}, dependencies = []) {
  // Use useRef to store the memoized function instance
  const memoizedFnRef = useRef(null);
  const originalFnRef = useRef(fn);
  
  // Update the original function reference when it changes
  originalFnRef.current = fn;
  
  // Create a stable callback that will be passed to the memoization function
  const stableCallback = useCallback((...args) => {
    return originalFnRef.current(...args);
  }, dependencies);
  
  // Create or update the memoized function when dependencies change
  useMemo(() => {
    // Choose the appropriate memoization strategy based on options
    if (options.maxAge) {
      memoizedFnRef.current = memoizeWithExpiration(stableCallback, options.maxAge);
    } else if (options.maxSize) {
      memoizedFnRef.current = memoizeLRU(stableCallback, options.maxSize);
    } else if (options.isAsync) {
      memoizedFnRef.current = memoizeAsync(stableCallback);
    } else {
      memoizedFnRef.current = memoize(stableCallback);
    }
  }, [stableCallback, options.maxAge, options.maxSize, options.isAsync]);
  
  return memoizedFnRef.current;
}

/**
 * Hook for memoizing expensive data transformations
 * 
 * @param {Function} computeFn - Function that computes the value
 * @param {Array} inputs - Array of inputs that the computation depends on
 * @returns {any} - The memoized computed value
 */
export function useMemoizedValue(computeFn, inputs) {
  // This is essentially a wrapper around React's useMemo
  return useMemo(() => computeFn(), inputs);
}

/**
 * Hook for memoizing async data fetching with expiration
 * 
 * @param {Function} fetchFn - Async function that fetches data
 * @param {Array} params - Parameters for the fetch function
 * @param {Object} options - Options for memoization
 * @param {number} options.maxAge - Cache expiration time in milliseconds
 * @returns {Function} - Memoized fetch function
 */
export function useMemoizedFetch(fetchFn, params = [], options = { maxAge: 60000 }) {
  return useMemoized(
    (...args) => fetchFn(...args),
    { isAsync: true, maxAge: options.maxAge },
    params
  );
}

export default useMemoized;