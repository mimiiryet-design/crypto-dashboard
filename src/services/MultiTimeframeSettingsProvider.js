/**
 * Centralized provider for multi-timeframe confirmation settings
 * Ensures consistent settings across all modules
 */

const SETTINGS_KEY = 'multiTimeframeSettings';
const PROFILE_KEY = 'selectedTradingProfile';

export const TRADING_PROFILES = {
  SCALP: {
    name: 'Scalp',
    description: 'Ultra-fast trades (1-5 minutes)',
    timeframes: ['1m', '3m', '5m'],
    minConfirmationScore: 0.35,
    cacheRefreshMs: 1000
  },
  FAST_SWING: {
    name: 'FastSwing',
    description: 'Short-term swing trades (5-30 minutes)',
    timeframes: ['5m', '15m', '30m'],
    minConfirmationScore: 0.40,
    cacheRefreshMs: 2000
  },
  SWING: {
    name: 'Swing',
    description: 'Medium-term swing trades (15 min - 4 hours)',
    timeframes: ['15m', '1h', '4h'],
    minConfirmationScore: 0.45,
    cacheRefreshMs: 5000
  },
  CUSTOM: {
    name: 'Custom',
    description: 'User-defined timeframes',
    timeframes: ['1m', '5m', '15m'],
    minConfirmationScore: 0.40,
    cacheRefreshMs: 5000,
    isCustom: true
  }
};

export const DEFAULT_SETTINGS = {
  enabled: true,
  minConfirmationScore: 0.40,
  cacheRefreshMs: 5000,
  selectedTimeframes: ['1m', '5m', '15m'],
  profile: 'SCALP'
};

const AVAILABLE_TIMEFRAMES = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '8h', '12h', '1d'];

/**
 * Get current profile
 */
export function getSelectedProfile() {
  if (typeof window === 'undefined') {
    return 'SCALP';
  }
  
  try {
    const stored = localStorage.getItem(PROFILE_KEY);
    if (stored && Object.keys(TRADING_PROFILES).includes(stored)) {
      return stored;
    }
  } catch (error) {
    console.warn('[MultiTimeframeSettings] Failed to get profile:', error.message);
  }
  
  return 'SCALP';
}

/**
 * Set trading profile and update settings accordingly
 */
export function setSelectedProfile(profileKey) {
  if (typeof window === 'undefined') {
    return;
  }
  
  if (!Object.keys(TRADING_PROFILES).includes(profileKey)) {
    console.warn(`[MultiTimeframeSettings] Invalid profile: ${profileKey}`);
    return;
  }
  
  try {
    localStorage.setItem(PROFILE_KEY, profileKey);
    
    const profile = TRADING_PROFILES[profileKey];
    const currentSettings = getMultiTimeframeSettings();
    
    const newSettings = {
      ...currentSettings,
      profile: profileKey,
      selectedTimeframes: profile.timeframes,
      minConfirmationScore: profile.minConfirmationScore,
      cacheRefreshMs: profile.cacheRefreshMs
    };
    
    saveMultiTimeframeSettings(newSettings);
    console.log(`✅ Profile switched to: ${profile.name} ${profile.timeframes.join(' → ')}`);
  } catch (error) {
    console.error('[MultiTimeframeSettings] Failed to set profile:', error.message);
  }
}

/**
 * Get current multi-timeframe settings from localStorage
 */
export function getMultiTimeframeSettings() {
  if (typeof window === 'undefined') {
    return DEFAULT_SETTINGS;
  }
  
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      const selectedTimeframes = Array.isArray(parsed.selectedTimeframes) 
        ? parsed.selectedTimeframes.filter(tf => AVAILABLE_TIMEFRAMES.includes(tf))
        : DEFAULT_SETTINGS.selectedTimeframes;
      
      return {
        enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_SETTINGS.enabled,
        minConfirmationScore: typeof parsed.minConfirmationScore === 'number' ? 
          Math.max(0, Math.min(1, parsed.minConfirmationScore)) : 
          DEFAULT_SETTINGS.minConfirmationScore,
        cacheRefreshMs: typeof parsed.cacheRefreshMs === 'number' ? 
          parsed.cacheRefreshMs : 
          DEFAULT_SETTINGS.cacheRefreshMs,
        selectedTimeframes: selectedTimeframes.length > 0 ? selectedTimeframes : DEFAULT_SETTINGS.selectedTimeframes,
        profile: parsed.profile || DEFAULT_SETTINGS.profile
      };
    }
  } catch (error) {
    console.warn('[MultiTimeframeSettings] Failed to parse settings:', error.message);
  }
  
  return DEFAULT_SETTINGS;
}

/**
 * Save settings to localStorage
 */
export function saveMultiTimeframeSettings(settings) {
  if (typeof window === 'undefined') {
    return;
  }
  
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('[MultiTimeframeSettings] Failed to save settings:', error.message);
  }
}

/**
 * Get cache refresh interval in milliseconds
 */
export function getCacheRefreshInterval() {
  const settings = getMultiTimeframeSettings();
  return settings.cacheRefreshMs;
}

/**
 * Check if confirmation is enabled
 */
export function isConfirmationEnabled() {
  const settings = getMultiTimeframeSettings();
  return settings.enabled;
}

/**
 * Get minimum confirmation score threshold
 */
export function getMinConfirmationScore() {
  const settings = getMultiTimeframeSettings();
  return settings.minConfirmationScore;
}

/**
 * Get selected timeframes for confirmation
 */
export function getSelectedTimeframes() {
  const settings = getMultiTimeframeSettings();
  return settings.selectedTimeframes;
}

/**
 * Get all available timeframes for selection
 */
export function getAvailableTimeframes() {
  return AVAILABLE_TIMEFRAMES;
}

/**
 * Get all trading profiles
 */
export function getAvailableProfiles() {
  return Object.entries(TRADING_PROFILES).map(([key, profile]) => ({
    key,
    ...profile
  }));
}

/**
 * Get profile info by key
 */
export function getProfileByKey(key) {
  return TRADING_PROFILES[key] || null;
}
