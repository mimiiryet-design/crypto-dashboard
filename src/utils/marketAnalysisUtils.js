export const calculateVolumeData = (data) => {
  if (!Array.isArray(data) || data.length === 0) {
    return { ratio: 0, avgVolume: 0 };
  }

  const volumes = data.map(d => d.volume);
  const avgVolume = volumes.reduce((sum, v) => sum + v, 0) / data.length;
  const lastVolume = volumes[volumes.length - 1];

  return {
    ratio: lastVolume / avgVolume,
    avgVolume
  };
};

export const isDataStale = (timestamp, maxAgeMs = 30000) => {
  if (!timestamp) return true;
  return Date.now() - timestamp > maxAgeMs;
};

export const getDataFreshnessText = (timestamp) => {
  if (!timestamp) return 'No data';
  
  const ageSecs = Math.round((Date.now() - timestamp) / 1000);
  
  if (ageSecs < 60) return `${ageSecs}s ago`;
  if (ageSecs < 3600) return `${Math.round(ageSecs / 60)}m ago`;
  return `${Math.round(ageSecs / 3600)}h ago`;
};

export const createDebounce = (callback, delay) => {
  let timeoutId = null;

  return (...args) => {
    if (timeoutId) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      callback(...args);
      timeoutId = null;
    }, delay);
  };
};

export const createAnalysisCacheKey = (symbol) => `analysis_${symbol}`;

export const shouldRefreshAnalysis = (cached, maxAgeMs = 30000) => {
  if (!cached) return true;
  return Date.now() - (cached.timestamp || 0) > maxAgeMs;
};
