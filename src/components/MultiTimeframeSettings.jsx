import React, { useState, useEffect } from 'react';
import { 
  DEFAULT_SETTINGS, 
  getMultiTimeframeSettings as getSettings, 
  saveMultiTimeframeSettings,
  getAvailableTimeframes,
  getAvailableProfiles,
  getSelectedProfile,
  setSelectedProfile,
  getADXSettings,
  setADXSettings
} from '../services/MultiTimeframeSettingsProvider';

const loadInitialSettings = () => {
  try {
    return getSettings();
  } catch {
    return DEFAULT_SETTINGS;
  }
};

const loadInitialADXSettings = () => {
  try {
    return getADXSettings();
  } catch {
    return DEFAULT_SETTINGS.adxSettings;
  }
};

export function MultiTimeframeSettings() {
  const [settings, setSettings] = useState(loadInitialSettings);
  const [saved, setSaved] = useState(false);
  const [selectedProfile, setSelectedProfileState] = useState(getSelectedProfile);
  const [adxSettings, setAdxSettingsState] = useState(loadInitialADXSettings);

  useEffect(() => {
    const profile = getSelectedProfile();
    setSelectedProfileState(profile);
  }, []);

  const handleToggleEnabled = (enabled) => {
    const newSettings = { ...settings, enabled };
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleScoreChange = (score) => {
    const newSettings = { ...settings, minConfirmationScore: score };
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleRefreshChange = (ms) => {
    const newSettings = { ...settings, cacheRefreshMs: ms };
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleTimeframeToggle = (timeframe) => {
    const newTimeframes = settings.selectedTimeframes.includes(timeframe)
      ? settings.selectedTimeframes.filter(tf => tf !== timeframe)
      : [...settings.selectedTimeframes, timeframe];
    
    if (newTimeframes.length === 0) {
      alert('At least one timeframe must be selected');
      return;
    }
    
    const newSettings = { ...settings, selectedTimeframes: newTimeframes };
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const saveSettings = (newSettings) => {
    saveMultiTimeframeSettings(newSettings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleProfileChange = (profileKey) => {
    setSelectedProfile(profileKey);
    setSelectedProfileState(profileKey);
    const loadedSettings = getSettings();
    setSettings(loadedSettings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const resetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    saveMultiTimeframeSettings(DEFAULT_SETTINGS);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleADXSettingChange = (key, value) => {
    const newAdxSettings = { ...adxSettings, [key]: value };
    setAdxSettingsState(newAdxSettings);
    setADXSettings(newAdxSettings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
      padding: '16px',
      background: 'rgba(15, 23, 42, 0.4)',
      borderRadius: '8px'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: '12px',
        borderBottom: '1px solid rgba(71, 85, 105, 0.2)'
      }}>
        <div>
          <h3 style={{
            margin: '0 0 4px 0',
            fontSize: '14px',
            fontWeight: '600',
            color: '#e2e8f0'
          }}>
            🎯 Trading Profiles & Multi-Timeframe Confirmation
          </h3>
          <p style={{
            margin: 0,
            fontSize: '11px',
            color: '#94a3b8'
          }}>
            Validate {settings.selectedTimeframes.length > 1 
              ? `${settings.selectedTimeframes[0]} signals with ${settings.selectedTimeframes.slice(1).join(' + ')} alignment` 
              : `${settings.selectedTimeframes[0]} signals`}
          </p>
        </div>
        {saved && (
          <div style={{
            fontSize: '12px',
            color: '#22c55e',
            fontWeight: '600'
          }}>
            ✓ Saved
          </div>
        )}
      </div>

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '12px',
        background: 'rgba(71, 85, 105, 0.1)',
        borderRadius: '6px',
        border: '1px solid rgba(56, 189, 248, 0.3)'
      }}>
        <div style={{
          fontSize: '12px',
          fontWeight: '600',
          color: '#cbd5f0'
        }}>
          📊 Quick Profile Selection
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: '8px'
        }}>
          {getAvailableProfiles().map(profile => (
            <button
              key={profile.key}
              onClick={() => handleProfileChange(profile.key)}
              style={{
                padding: '10px 12px',
                background: selectedProfile === profile.key 
                  ? 'rgba(56, 189, 248, 0.3)' 
                  : 'rgba(71, 85, 105, 0.2)',
                border: `2px solid ${selectedProfile === profile.key 
                  ? '#38bdf8' 
                  : '#475569'}`,
                color: selectedProfile === profile.key ? '#60a5fa' : '#94a3b8',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: '600',
                transition: 'all 200ms',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px'
              }}
              onMouseEnter={(e) => {
                if (selectedProfile !== profile.key) {
                  e.currentTarget.style.background = 'rgba(71, 85, 105, 0.3)';
                }
              }}
              onMouseLeave={(e) => {
                if (selectedProfile !== profile.key) {
                  e.currentTarget.style.background = 'rgba(71, 85, 105, 0.2)';
                }
              }}
              title={profile.description}
            >
              <span>{profile.name}</span>
              <span style={{ fontSize: '9px', opacity: 0.7 }}>
                {profile.timeframes.join('→')}
              </span>
            </button>
          ))}
        </div>
        <div style={{
          fontSize: '10px',
          color: '#94a3b8',
          marginTop: '4px'
        }}>
          💡 Profiles automatically set timeframes and confirmation thresholds optimized for each trading style.
        </div>
      </div>

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 12px',
          background: 'rgba(71, 85, 105, 0.1)',
          borderRadius: '6px'
        }}>
          <label style={{
            fontSize: '12px',
            color: '#cbd5f0',
            fontWeight: '500',
            cursor: 'pointer',
            userSelect: 'none'
          }}>
            Enable Confirmation
          </label>
          <button
            onClick={() => handleToggleEnabled(!settings.enabled)}
            style={{
              padding: '6px 14px',
              background: settings.enabled ? 'rgba(34, 197, 94, 0.2)' : 'rgba(71, 85, 105, 0.2)',
              border: `1px solid ${settings.enabled ? '#22c55e' : '#475569'}`,
              color: settings.enabled ? '#22c55e' : '#94a3b8',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: '600',
              transition: 'all 200ms'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = settings.enabled
                ? 'rgba(34, 197, 94, 0.3)'
                : 'rgba(71, 85, 105, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = settings.enabled
                ? 'rgba(34, 197, 94, 0.2)'
                : 'rgba(71, 85, 105, 0.2)';
            }}
          >
            {settings.enabled ? '✓ ON' : '○ OFF'}
          </button>
        </div>

        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          padding: '10px 12px',
          background: 'rgba(71, 85, 105, 0.1)',
          borderRadius: '6px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <label style={{
              fontSize: '12px',
              color: '#cbd5f0',
              fontWeight: '500'
            }}>
              Min Confirmation Score
            </label>
            <span style={{
              fontSize: '11px',
              color: '#38bdf8',
              fontWeight: '600',
              background: 'rgba(56, 189, 248, 0.15)',
              padding: '2px 6px',
              borderRadius: '3px'
            }}>
              {settings.minConfirmationScore.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={settings.minConfirmationScore}
            onChange={(e) => handleScoreChange(parseFloat(e.target.value))}
            style={{
              width: '100%',
              cursor: 'pointer'
            }}
          />
          <div style={{
            fontSize: '10px',
            color: '#94a3b8',
            display: 'flex',
            justifyContent: 'space-between'
          }}>
            <span>More Restrictive</span>
            <span>More Permissive</span>
          </div>
          <p style={{
            margin: '4px 0 0 0',
            fontSize: '10px',
            color: '#64748b',
            fontStyle: 'italic'
          }}>
            ℹ️ Requires alignment score from all 3 timeframes. Higher = fewer false signals.
          </p>
        </div>

        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          padding: '10px 12px',
          background: 'rgba(71, 85, 105, 0.1)',
          borderRadius: '6px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <label style={{
              fontSize: '12px',
              color: '#cbd5f0',
              fontWeight: '500'
            }}>
              Cache Refresh Interval
            </label>
            <span style={{
              fontSize: '11px',
              color: '#f97316',
              fontWeight: '600',
              background: 'rgba(249, 115, 22, 0.15)',
              padding: '2px 6px',
              borderRadius: '3px'
            }}>
              {settings.cacheRefreshMs}ms
            </span>
          </div>
          <select
            value={settings.cacheRefreshMs}
            onChange={(e) => handleRefreshChange(parseInt(e.target.value))}
            style={{
              padding: '6px 8px',
              background: 'rgba(15, 23, 42, 0.5)',
              border: '1px solid rgba(71, 85, 105, 0.3)',
              color: '#cbd5f0',
              borderRadius: '4px',
              fontSize: '11px',
              cursor: 'pointer'
            }}
          >
            <option value={1000}>1 sec (fast, more API calls)</option>
            <option value={2000}>2 sec (balanced)</option>
            <option value={5000}>5 sec (default, recommended)</option>
            <option value={10000}>10 sec (slow, fewer API calls)</option>
          </select>
          <p style={{
            margin: '4px 0 0 0',
            fontSize: '10px',
            color: '#64748b',
            fontStyle: 'italic'
          }}>
            ℹ️ How often to fetch updated candle data. Faster = more responsive, slower = fewer API calls.
          </p>
        </div>

        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          padding: '10px 12px',
          background: 'rgba(71, 85, 105, 0.1)',
          borderRadius: '6px'
        }}>
          <label style={{
            fontSize: '12px',
            color: '#cbd5f0',
            fontWeight: '500'
          }}>
            Selected Timeframes
          </label>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(60px, 1fr))',
            gap: '8px'
          }}>
            {getAvailableTimeframes().map(timeframe => (
              <button
                key={timeframe}
                onClick={() => handleTimeframeToggle(timeframe)}
                style={{
                  padding: '6px 8px',
                  background: settings.selectedTimeframes.includes(timeframe)
                    ? 'rgba(59, 130, 246, 0.3)'
                    : 'rgba(71, 85, 105, 0.2)',
                  border: `1px solid ${settings.selectedTimeframes.includes(timeframe)
                    ? '#3b82f6'
                    : '#475569'}`,
                  color: settings.selectedTimeframes.includes(timeframe)
                    ? '#60a5fa'
                    : '#94a3b8',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '10px',
                  fontWeight: '500',
                  transition: 'all 200ms'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = settings.selectedTimeframes.includes(timeframe)
                    ? 'rgba(59, 130, 246, 0.4)'
                    : 'rgba(71, 85, 105, 0.3)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = settings.selectedTimeframes.includes(timeframe)
                    ? 'rgba(59, 130, 246, 0.3)'
                    : 'rgba(71, 85, 105, 0.2)';
                }}
              >
                {timeframe}
              </button>
            ))}
          </div>
          <p style={{
            margin: '4px 0 0 0',
            fontSize: '10px',
            color: '#64748b',
            fontStyle: 'italic'
          }}>
            ℹ️ Select which timeframes to use for confirmation. Requires at least one timeframe.
          </p>
        </div>
      </div>

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        padding: '12px',
        background: 'rgba(99, 102, 241, 0.1)',
        borderRadius: '6px',
        border: '1px solid rgba(99, 102, 241, 0.3)'
      }}>
        <div style={{
          fontSize: '12px',
          fontWeight: '600',
          color: '#cbd5f0'
        }}>
          ⚡ Early ADX Breakout Settings
        </div>
        <p style={{
          margin: '0 0 8px 0',
          fontSize: '11px',
          color: '#94a3b8',
          fontStyle: 'italic'
        }}>
          Catch trends 5-10 candles earlier by firing when ADX enters a range while rising, then resetting on pullback.
        </p>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '8px 0'
        }}>
          <input
            type="checkbox"
            checked={adxSettings.enableEarlyADX}
            onChange={(e) => handleADXSettingChange('enableEarlyADX', e.target.checked)}
            style={{
              width: '16px',
              height: '16px',
              cursor: 'pointer'
            }}
          />
          <label style={{
            flex: 1,
            fontSize: '11px',
            color: '#cbd5f0',
            cursor: 'pointer'
          }}>
            Enable Early ADX Detection
          </label>
          <span style={{
            fontSize: '11px',
            color: adxSettings.enableEarlyADX ? '#4ade80' : '#94a3b8',
            fontWeight: '600'
          }}>
            {adxSettings.enableEarlyADX ? '✓ ON' : '○ OFF'}
          </span>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '12px',
          marginTop: '8px'
        }}>
          <div>
            <label style={{
              display: 'block',
              fontSize: '10px',
              color: '#94a3b8',
              marginBottom: '6px',
              fontWeight: '600'
            }}>
              Early ADX Threshold (Start Looking)
            </label>
            <input
              type="range"
              min="15"
              max="35"
              value={adxSettings.earlyADXThreshold}
              onChange={(e) => handleADXSettingChange('earlyADXThreshold', parseInt(e.target.value))}
              style={{
                width: '100%',
                height: '6px',
                borderRadius: '3px',
                background: 'rgba(99, 102, 241, 0.2)',
                outline: 'none',
                cursor: 'pointer'
              }}
            />
            <div style={{
              fontSize: '11px',
              color: '#60a5fa',
              fontWeight: '600',
              marginTop: '4px'
            }}>
              {adxSettings.earlyADXThreshold}
            </div>
          </div>

          <div>
            <label style={{
              display: 'block',
              fontSize: '10px',
              color: '#94a3b8',
              marginBottom: '6px',
              fontWeight: '600'
            }}>
              ADX Upper Bound (Stop at)
            </label>
            <input
              type="range"
              min="35"
              max="60"
              value={adxSettings.adxUpperBound}
              onChange={(e) => handleADXSettingChange('adxUpperBound', parseInt(e.target.value))}
              style={{
                width: '100%',
                height: '6px',
                borderRadius: '3px',
                background: 'rgba(99, 102, 241, 0.2)',
                outline: 'none',
                cursor: 'pointer'
              }}
            />
            <div style={{
              fontSize: '11px',
              color: '#60a5fa',
              fontWeight: '600',
              marginTop: '4px'
            }}>
              {adxSettings.adxUpperBound}
            </div>
          </div>
        </div>

        <div style={{
          fontSize: '9px',
          color: '#64748b',
          padding: '8px',
          background: 'rgba(71, 85, 105, 0.2)',
          borderRadius: '4px',
          marginTop: '4px'
        }}>
          💡 <strong>Range:</strong> ADX between {adxSettings.earlyADXThreshold}-{adxSettings.adxUpperBound} while rising → Signal fires once, then resets on pullback
        </div>
      </div>

      <div style={{
        display: 'flex',
        gap: '8px',
        paddingTop: '8px',
        borderTop: '1px solid rgba(71, 85, 105, 0.2)'
      }}>
        <button
          onClick={resetSettings}
          style={{
            flex: 1,
            padding: '8px 12px',
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#f87171',
            borderRadius: '4px',
            fontSize: '11px',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 200ms'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(239, 68, 68, 0.25)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)';
          }}
        >
          Reset to Defaults
        </button>
      </div>

      <div style={{
        padding: '10px 12px',
        background: 'rgba(56, 189, 248, 0.1)',
        borderRadius: '4px',
        borderLeft: '3px solid rgba(56, 189, 248, 0.5)'
      }}>
        <p style={{
          margin: 0,
          fontSize: '10px',
          color: '#cbd5f0',
          lineHeight: '1.5'
        }}>
          <strong>Status:</strong> {settings.enabled ? '✓ Multi-timeframe confirmation is ACTIVE' : '○ Multi-timeframe confirmation is DISABLED'}
        </p>
        <p style={{
          margin: '4px 0 0 0',
          fontSize: '10px',
          color: '#94a3b8',
          lineHeight: '1.5'
        }}>
          Signals will be confirmed when {settings.selectedTimeframes.join(', ')} align with minimum score of {settings.minConfirmationScore.toFixed(2)}.
        </p>
      </div>
    </div>
  );
}
