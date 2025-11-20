/**
 * API Key Management UI Component
 * Secure interface for managing crypto API keys
 */

import React, { useState, useEffect, memo } from 'react';
import { apiKeyManager } from '../services/ApiKeyManager.js';
import { 
  Key, 
  Shield, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Settings, 
  Eye, 
  EyeOff,
  Trash2,
  Plus,
  RefreshCw,
  Lock,
  Unlock,
  Info,
  Activity,
  Clock
} from 'lucide-react';

const ApiKeyManager = ({ isOpen, onClose }) => {
  const [providers, setProviders] = useState([]);
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [showKeys, setShowKeys] = useState({});
  const [storageMethod, setStorageMethod] = useState('localStorage');
  const [encryptionPassword, setEncryptionPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isValidating, setIsValidating] = useState({});
  const [healthStatus, setHealthStatus] = useState({});
  const [stats, setStats] = useState({});
  const [notification, setNotification] = useState(null);
  const [activeTab, setActiveTab] = useState('setup');

  // Show notification helper
  const showNotification = (message, type = 'info') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  useEffect(() => {
    if (isOpen) {
      loadProviders();
      loadStats();
      
      // Listen for health changes
      const handleHealthChange = (event) => {
        const { provider, status } = event.detail;
        setHealthStatus(prev => ({
          ...prev,
          [provider]: status
        }));
      };

      // Handle keyboard shortcuts
      const handleKeyDown = (event) => {
        if (event.key === 'Escape') {
          onClose();
        }
        if (event.key === 'Enter' && event.ctrlKey && selectedProvider && apiKey.trim()) {
          handleAddApiKey();
        }
      };

      window.addEventListener('apiHealthChange', handleHealthChange);
      window.addEventListener('keydown', handleKeyDown);
      
      return () => {
        window.removeEventListener('apiHealthChange', handleHealthChange);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, selectedProvider, apiKey, onClose]);

  const loadProviders = () => {
    const availableProviders = apiKeyManager.getAvailableProviders();
    setProviders(availableProviders);
    
    // Load current storage method
    setStorageMethod(apiKeyManager.storageMethod);
  };

  const loadStats = () => {
    const providerStats = apiKeyManager.getProviderStats();
    setStats(providerStats);
    
    // Extract health status
    const health = {};
    Object.entries(providerStats).forEach(([provider, data]) => {
      health[provider] = {
        status: data.health,
        lastCheck: data.lastCheck
      };
    });
    setHealthStatus(health);
  };

  const handleAddApiKey = async () => {
    if (!selectedProvider || !apiKey.trim()) return;

    try {
      setIsValidating(prev => ({ ...prev, [selectedProvider]: true }));
      
      await apiKeyManager.setApiKey(selectedProvider, apiKey.trim(), apiSecret.trim() || null);
      
      // Clear form
      setApiKey('');
      setApiSecret('');
      setSelectedProvider(null);
      
      // Reload data
      loadProviders();
      loadStats();
      
      showNotification(`✅ API key for ${apiKeyManager.providers[selectedProvider]?.name} added successfully!`, 'success');
      
    } catch (error) {
      console.error('Failed to add API key:', error);
      showNotification(`❌ Failed to add API key: ${error.message}`, 'error');
    } finally {
      setIsValidating(prev => ({ ...prev, [selectedProvider]: false }));
    }
  };

  const handleRemoveApiKey = (provider) => {
    const providerName = apiKeyManager.providers[provider]?.name || provider;
    if (confirm(`⚠️ Are you sure you want to remove the API key for ${providerName}?\n\nThis action cannot be undone.`)) {
      try {
        apiKeyManager.removeApiKey(provider);
        loadProviders();
        loadStats();
        showNotification(`🗑️ API key for ${providerName} removed successfully`, 'success');
      } catch (error) {
        showNotification(`❌ Failed to remove API key: ${error.message}`, 'error');
      }
    }
  };

  const handleValidateKey = async (provider) => {
    setIsValidating(prev => ({ ...prev, [provider]: true }));
    const providerName = apiKeyManager.providers[provider]?.name || provider;
    
    try {
      await apiKeyManager.validateApiKey(provider);
      loadStats();
      showNotification(`✅ ${providerName} API key validated successfully!`, 'success');
    } catch (error) {
      console.error('Validation failed:', error);
      showNotification(`❌ ${providerName} API key validation failed: ${error.message}`, 'error');
    } finally {
      setIsValidating(prev => ({ ...prev, [provider]: false }));
    }
  };

  const handleStorageMethodChange = (method) => {
    if (method === 'encrypted' && !encryptionPassword) {
      showNotification('⚠️ Please enter an encryption password first', 'warning');
      return;
    }
    
    try {
      apiKeyManager.setStorageMethod(method, encryptionPassword);
      setStorageMethod(method);
      showNotification(`🔒 Storage method changed to ${method === 'encrypted' ? 'encrypted' : 'basic'} storage`, 'success');
    } catch (error) {
      showNotification(`❌ Failed to change storage method: ${error.message}`, 'error');
    }
  };

  const toggleShowKey = (provider) => {
    setShowKeys(prev => ({
      ...prev,
      [provider]: !prev[provider]
    }));
  };

  const getHealthIcon = (status) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
    }
  };

  const getHealthColor = (status) => {
    switch (status) {
      case 'healthy':
        return 'text-green-600 bg-green-50';
      case 'error':
        return 'text-red-600 bg-red-50';
      default:
        return 'text-yellow-600 bg-yellow-50';
    }
  };

  const getHealthColorStyle = (health) => {
    switch (health) {
      case 'excellent': return { backgroundColor: 'rgba(0, 255, 0, 0.2)', color: '#00ff00', border: '1px solid rgba(0, 255, 0, 0.3)' };
      case 'good': return { backgroundColor: 'rgba(77, 166, 255, 0.2)', color: '#4da6ff', border: '1px solid rgba(77, 166, 255, 0.3)' };
      case 'fair': return { backgroundColor: 'rgba(255, 193, 7, 0.2)', color: '#ffc107', border: '1px solid rgba(255, 193, 7, 0.3)' };
      case 'poor': return { backgroundColor: 'rgba(255, 107, 107, 0.2)', color: '#ff6b6b', border: '1px solid rgba(255, 107, 107, 0.3)' };
      case 'healthy': return { backgroundColor: 'rgba(0, 255, 0, 0.2)', color: '#00ff00', border: '1px solid rgba(0, 255, 0, 0.3)' };
      case 'error': return { backgroundColor: 'rgba(255, 107, 107, 0.2)', color: '#ff6b6b', border: '1px solid rgba(255, 107, 107, 0.3)' };
      default: return { backgroundColor: 'rgba(136, 136, 136, 0.2)', color: '#888', border: '1px solid rgba(136, 136, 136, 0.3)' };
    }
  };

  const formatLastCheck = (timestamp) => {
    if (!timestamp) return 'Never';
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  if (!isOpen) return null;
  
  // Debug: Add a simple test div
  if (isOpen) {
    console.log('Modal should be visible now!');
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      {/* Notification */}
      {notification && (
        <div style={{
          position: 'fixed',
          top: '16px',
          right: '16px',
          zIndex: 60,
          padding: '12px 16px',
          borderRadius: '8px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
          maxWidth: '320px',
          backgroundColor: notification.type === 'success' ? '#d4edda' :
                          notification.type === 'error' ? '#f8d7da' :
                          notification.type === 'warning' ? '#fff3cd' : '#d1ecf1',
          color: notification.type === 'success' ? '#155724' :
                 notification.type === 'error' ? '#721c24' :
                 notification.type === 'warning' ? '#856404' : '#0c5460',
          border: `1px solid ${
            notification.type === 'success' ? '#c3e6cb' :
            notification.type === 'error' ? '#f5c6cb' :
            notification.type === 'warning' ? '#ffeaa7' : '#bee5eb'
          }`
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '14px', fontWeight: '500' }}>{notification.message}</span>
            <button
              onClick={() => setNotification(null)}
              style={{
                marginLeft: '12px',
                background: 'none',
                border: 'none',
                color: 'inherit',
                cursor: 'pointer',
                fontSize: '16px'
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}
      
      <div className="trading-panel" style={{
        background: 'linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,30,0.9))',
        color: '#e0e0e0',
        borderRadius: '12px',
        width: '100%',
        maxWidth: '1200px',
        maxHeight: '95vh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        border: '1px solid rgba(255,255,255,0.15)',
        backdropFilter: 'blur(15px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '15px 20px',
          borderBottom: '1px solid #2a2e3e'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ fontSize: '24px' }}>🔐</div>
            <div>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '600' }}>API Key Management</h2>
              <p style={{ margin: 0, fontSize: '13px', color: '#aaa' }}>Securely manage your cryptocurrency API keys</p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#aaa',
              cursor: 'pointer',
              fontSize: '20px',
              padding: '4px 8px',
              borderRadius: '4px',
              transition: 'color 0.2s'
            }}
            onMouseOver={(e) => e.target.style.color = '#fff'}
            onMouseOut={(e) => e.target.style.color = '#aaa'}
            title="Close"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div style={{
          display: 'flex',
          gap: '8px',
          padding: '0 20px',
          borderBottom: '1px solid #2a2e3e'
        }}>
          {[
            { id: 'setup', label: '🔧 Setup', icon: '🔧' },
            { id: 'keys', label: '🔑 My Keys', icon: '🔑' },
            { id: 'security', label: '🛡️ Security', icon: '🛡️' },
            { id: 'help', label: '❓ Help', icon: '❓' }
          ].map(tab => (
            <div
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '12px 16px',
                cursor: 'pointer',
                borderBottom: activeTab === tab.id ? '2px solid #00ff00' : '2px solid transparent',
                color: activeTab === tab.id ? '#00ff00' : '#aaa',
                fontSize: '13px',
                fontWeight: activeTab === tab.id ? '600' : '400',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => {
                if (activeTab !== tab.id) e.target.style.color = '#ccc';
              }}
              onMouseOut={(e) => {
                if (activeTab !== tab.id) e.target.style.color = '#aaa';
              }}
            >
              {tab.label}
            </div>
          ))}
        </div>

        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            
            {/* Setup Tab */}
            {activeTab === 'setup' && (
              <>
                {/* Quick Start Guide */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(0, 255, 0, 0.1), rgba(0, 200, 0, 0.1))',
                  border: '1px solid rgba(0, 255, 0, 0.3)',
                  borderRadius: '8px',
                  padding: '16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                    <div style={{ fontSize: '20px' }}>💡</div>
                    <div>
                      <h3 style={{ margin: '0 0 8px 0', color: '#00ff00', fontSize: '16px', fontWeight: '600' }}>Quick Start</h3>
                      <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#ccc' }}>
                        Get started in 3 easy steps: Choose a provider → Add your API key → Start trading!
                      </p>
                      <div style={{ fontSize: '12px', color: '#00cc00' }}>
                        <strong>Tip:</strong> CoinGecko works without an API key for basic features
                      </div>
                    </div>
                  </div>
                </div>

            {/* Storage Method Selection */}
            <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 p-4 rounded-xl">
              <h3 className="text-lg font-medium mb-3 flex items-center text-purple-800">
                <Shield className="w-5 h-5 mr-2" />
                Security Settings
              </h3>
              
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="flex items-center p-3 border-2 rounded-lg cursor-pointer transition-all hover:bg-purple-25 border-purple-200">
                    <input
                      type="radio"
                      name="storage"
                      value="localStorage"
                      checked={storageMethod === 'localStorage'}
                      onChange={(e) => handleStorageMethodChange(e.target.value)}
                      className="mr-3 text-purple-600"
                    />
                    <div className="flex items-center">
                      <Unlock className="w-4 h-4 mr-2 text-purple-600" />
                      <div>
                        <div className="font-medium text-purple-800">Basic Storage</div>
                        <div className="text-xs text-purple-600">Quick setup, browser storage</div>
                      </div>
                    </div>
                  </label>
                  
                  <label className="flex items-center p-3 border-2 rounded-lg cursor-pointer transition-all hover:bg-purple-25 border-purple-200">
                    <input
                      type="radio"
                      name="storage"
                      value="encrypted"
                      checked={storageMethod === 'encrypted'}
                      onChange={(e) => handleStorageMethodChange(e.target.value)}
                      className="mr-3 text-purple-600"
                    />
                    <div className="flex items-center">
                      <Lock className="w-4 h-4 mr-2 text-purple-600" />
                      <div>
                        <div className="font-medium text-purple-800">Encrypted Storage</div>
                        <div className="text-xs text-purple-600">Maximum security</div>
                      </div>
                    </div>
                  </label>
                </div>
                
                {storageMethod === 'encrypted' && (
                  <div className="mt-3 p-3 bg-purple-25 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter encryption password"
                        value={encryptionPassword}
                        onChange={(e) => setEncryptionPassword(e.target.value)}
                        className="flex-1 px-3 py-2 border border-purple-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      />
                      <button
                        onClick={() => setShowPassword(!showPassword)}
                        className="p-2 text-purple-600 hover:text-purple-800 hover:bg-purple-100 rounded-lg transition-colors"
                        title={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

                {/* Add New API Key */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(0, 150, 255, 0.1), rgba(0, 100, 200, 0.1))',
                  border: '1px solid rgba(0, 150, 255, 0.3)',
                  borderRadius: '8px',
                  padding: '16px'
                }}>
                  <h3 style={{ margin: '0 0 16px 0', color: '#4da6ff', fontSize: '16px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>➕</span> Add New API Key
                  </h3>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {/* Provider Selection */}
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: '#4da6ff', marginBottom: '8px', fontWeight: '500' }}>
                        Choose Provider
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                        {Object.entries(apiKeyManager.providers).map(([id, config]) => (
                          <div
                            key={id}
                            onClick={() => setSelectedProvider(id)}
                            style={{
                              padding: '12px',
                              border: selectedProvider === id ? '2px solid #4da6ff' : '1px solid #444',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              backgroundColor: selectedProvider === id ? 'rgba(77, 166, 255, 0.1)' : 'rgba(255, 255, 255, 0.05)',
                              transition: 'all 0.2s'
                            }}
                            onMouseOver={(e) => {
                              if (selectedProvider !== id) {
                                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                                e.currentTarget.style.borderColor = '#666';
                              }
                            }}
                            onMouseOut={(e) => {
                              if (selectedProvider !== id) {
                                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                                e.currentTarget.style.borderColor = '#444';
                              }
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                              <span style={{ fontWeight: '500', color: '#fff', fontSize: '13px' }}>{config.name}</span>
                              {!config.requiresKey && (
                                <span style={{
                                  fontSize: '10px',
                                  backgroundColor: 'rgba(0, 255, 0, 0.2)',
                                  color: '#00ff00',
                                  padding: '2px 6px',
                                  borderRadius: '10px',
                                  border: '1px solid rgba(0, 255, 0, 0.3)'
                                }}>
                                  FREE
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '11px', color: '#aaa', marginBottom: '8px' }}>
                              {config.description}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10px' }}>
                              <span style={{ color: '#4da6ff' }}>Priority: {config.priority}</span>
                              <span style={{ color: '#888' }}>{config.rateLimit}/min</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    {selectedProvider && (
                      <div style={{
                        padding: '16px',
                        backgroundColor: 'rgba(255, 255, 255, 0.05)',
                        borderRadius: '6px',
                        border: '1px solid rgba(77, 166, 255, 0.3)'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                          <div style={{ width: '8px', height: '8px', backgroundColor: '#4da6ff', borderRadius: '50%' }}></div>
                          <span style={{ fontWeight: '500', color: '#4da6ff', fontSize: '13px' }}>
                            Setting up {apiKeyManager.providers[selectedProvider]?.name}
                          </span>
                        </div>
                        
                        <div style={{ marginBottom: '12px' }}>
                          <label style={{ display: 'block', fontSize: '12px', color: '#ccc', marginBottom: '4px', fontWeight: '500' }}>
                            API Key {apiKeyManager.providers[selectedProvider]?.requiresKey ? '*' : '(Optional)'}
                          </label>
                          <div style={{ position: 'relative' }}>
                            <input
                              type="password"
                              placeholder="Enter your API key"
                              value={apiKey}
                              onChange={(e) => setApiKey(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '8px 12px',
                                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                border: '1px solid #444',
                                borderRadius: '4px',
                                color: '#fff',
                                fontSize: '13px'
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.ctrlKey) {
                                  e.preventDefault();
                                  if (apiKey.trim()) handleAddApiKey();
                                }
                              }}
                              onFocus={(e) => e.target.style.borderColor = '#4da6ff'}
                              onBlur={(e) => e.target.style.borderColor = '#444'}
                            />
                            {apiKey && (
                              <div style={{
                                position: 'absolute',
                                right: '8px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: '#00ff00',
                                fontSize: '14px'
                              }}>
                                ✓
                              </div>
                            )}
                          </div>
                          {apiKeyManager.providers[selectedProvider]?.requiresKey && !apiKey.trim() && (
                            <p style={{ fontSize: '11px', color: '#ff6b6b', marginTop: '4px' }}>This provider requires an API key</p>
                          )}
                        </div>
                    
                        {(selectedProvider === 'binance' || selectedProvider === 'binance_us') && (
                          <div style={{ marginBottom: '12px' }}>
                            <label style={{ display: 'block', fontSize: '12px', color: '#ccc', marginBottom: '4px', fontWeight: '500' }}>
                              API Secret (Optional for public data)
                            </label>
                            <div style={{ position: 'relative' }}>
                              <input
                                type="password"
                                placeholder="Enter your API secret"
                                value={apiSecret}
                                onChange={(e) => setApiSecret(e.target.value)}
                                style={{
                                  width: '100%',
                                  padding: '8px 12px',
                                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                  border: '1px solid #444',
                                  borderRadius: '4px',
                                  color: '#fff',
                                  fontSize: '13px'
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && !e.ctrlKey) {
                                    e.preventDefault();
                                    if (apiKey.trim()) handleAddApiKey();
                                  }
                                }}
                                onFocus={(e) => e.target.style.borderColor = '#4da6ff'}
                                onBlur={(e) => e.target.style.borderColor = '#444'}
                              />
                              {apiSecret && (
                                <div style={{
                                  position: 'absolute',
                                  right: '8px',
                                  top: '50%',
                                  transform: 'translateY(-50%)',
                                  color: '#00ff00',
                                  fontSize: '14px'
                                }}>
                                  ✓
                                </div>
                              )}
                            </div>
                            <p style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>
                              💡 API secret enables trading features. Leave empty for market data only.
                            </p>
                          </div>
                        )}
                    
                        <button
                          onClick={handleAddApiKey}
                          disabled={!apiKey.trim() || isValidating[selectedProvider]}
                          style={{
                            width: '100%',
                            background: !apiKey.trim() || isValidating[selectedProvider] 
                              ? 'rgba(77, 166, 255, 0.3)' 
                              : 'linear-gradient(135deg, #4da6ff, #0066cc)',
                            color: '#fff',
                            padding: '12px 16px',
                            borderRadius: '6px',
                            border: 'none',
                            cursor: !apiKey.trim() || isValidating[selectedProvider] ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: '500',
                            fontSize: '13px',
                            transition: 'all 0.2s'
                          }}
                          onMouseOver={(e) => {
                            if (!(!apiKey.trim() || isValidating[selectedProvider])) {
                              e.target.style.background = 'linear-gradient(135deg, #0066cc, #004499)';
                            }
                          }}
                          onMouseOut={(e) => {
                            if (!(!apiKey.trim() || isValidating[selectedProvider])) {
                              e.target.style.background = 'linear-gradient(135deg, #4da6ff, #0066cc)';
                            }
                          }}
                        >
                          {isValidating[selectedProvider] ? (
                            <>
                              <span style={{ marginRight: '8px' }}>🔄</span>
                              Validating...
                            </>
                          ) : (
                            <>
                              <span style={{ marginRight: '8px' }}>➕</span>
                              Add API Key
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* My Keys Tab */}
            {activeTab === 'keys' && (
              <>
                <div style={{
                  background: 'linear-gradient(135deg, rgba(255, 165, 0, 0.1), rgba(255, 140, 0, 0.1))',
                  border: '1px solid rgba(255, 165, 0, 0.3)',
                  borderRadius: '8px',
                  padding: '16px'
                }}>
                  <h3 style={{ margin: '0 0 16px 0', color: '#ffa500', fontSize: '16px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🔑</span> Your API Keys
                  </h3>
                  
                  {Object.keys(stats).length === 0 ? (
                    <div style={{
                      textAlign: 'center',
                      padding: '32px 16px',
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      borderRadius: '8px',
                      border: '2px dashed #444'
                    }}>
                      <div style={{ fontSize: '48px', marginBottom: '12px' }}>🔐</div>
                      <p style={{ color: '#ccc', marginBottom: '8px', fontSize: '14px' }}>No API keys configured yet</p>
                      <p style={{ fontSize: '12px', color: '#888' }}>Add your first API key in the Setup tab to get started</p>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {Object.entries(stats).map(([providerId, providerData]) => (
                        <div key={providerId} style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.05)',
                          border: '1px solid #444',
                          borderRadius: '8px',
                          padding: '16px',
                          transition: 'all 0.2s'
                        }}
                        onMouseOver={(e) => {
                          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                          e.currentTarget.style.borderColor = '#666';
                        }}
                        onMouseOut={(e) => {
                          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                          e.currentTarget.style.borderColor = '#444';
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {getHealthIcon(providerData.health)}
                                <span style={{ fontWeight: '600', fontSize: '16px', color: '#fff' }}>{providerData.name}</span>
                              </div>
                              
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{
                                  padding: '4px 8px',
                                  borderRadius: '12px',
                                  fontSize: '10px',
                                  fontWeight: '500',
                                  ...getHealthColorStyle(providerData.health)
                                }}>
                                  {providerData.health}
                                </span>
                                
                                {providerData.hasKey && (
                                  <span style={{
                                    padding: '4px 8px',
                                    backgroundColor: 'rgba(0, 255, 0, 0.2)',
                                    color: '#00ff00',
                                    borderRadius: '12px',
                                    fontSize: '10px',
                                    fontWeight: '500',
                                    border: '1px solid rgba(0, 255, 0, 0.3)'
                                  }}>
                                    ✓ CONFIGURED
                                  </span>
                                )}
                              </div>
                            </div>
                            
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              {providerData.hasKey && (
                                <>
                                  <button
                                    onClick={() => handleValidateKey(providerId)}
                                    disabled={isValidating[providerId]}
                                    style={{
                                      padding: '6px',
                                      backgroundColor: 'transparent',
                                      border: 'none',
                                      color: '#4da6ff',
                                      cursor: isValidating[providerId] ? 'not-allowed' : 'pointer',
                                      borderRadius: '4px',
                                      fontSize: '14px',
                                      transition: 'all 0.2s'
                                    }}
                                    onMouseOver={(e) => {
                                      if (!isValidating[providerId]) {
                                        e.target.style.backgroundColor = 'rgba(77, 166, 255, 0.1)';
                                      }
                                    }}
                                    onMouseOut={(e) => {
                                      e.target.style.backgroundColor = 'transparent';
                                    }}
                                    title="Test API Key"
                                  >
                                    {isValidating[providerId] ? '🔄' : '🔄'}
                                  </button>
                                  
                                  <button
                                    onClick={() => toggleShowKey(providerId)}
                                    style={{
                                      padding: '6px',
                                      backgroundColor: 'transparent',
                                      border: 'none',
                                      color: '#aaa',
                                      cursor: 'pointer',
                                      borderRadius: '4px',
                                      fontSize: '14px',
                                      transition: 'all 0.2s'
                                    }}
                                    onMouseOver={(e) => {
                                      e.target.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                                      e.target.style.color = '#fff';
                                    }}
                                    onMouseOut={(e) => {
                                      e.target.style.backgroundColor = 'transparent';
                                      e.target.style.color = '#aaa';
                                    }}
                                    title={showKeys[providerId] ? "Hide API Key" : "Show API Key"}
                                  >
                                    {showKeys[providerId] ? '🙈' : '👁️'}
                                  </button>
                                  
                                  <button
                                    onClick={() => handleRemoveApiKey(providerId)}
                                    style={{
                                      padding: '6px',
                                      backgroundColor: 'transparent',
                                      border: 'none',
                                      color: '#ff6b6b',
                                      cursor: 'pointer',
                                      borderRadius: '4px',
                                      fontSize: '14px',
                                      transition: 'all 0.2s'
                                    }}
                                    onMouseOver={(e) => {
                                      e.target.style.backgroundColor = 'rgba(255, 107, 107, 0.1)';
                                    }}
                                    onMouseOut={(e) => {
                                      e.target.style.backgroundColor = 'transparent';
                                    }}
                                    title="Remove API Key"
                                  >
                                    🗑️
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          
                          <div style={{ fontSize: '12px', color: '#aaa', marginBottom: '12px' }}>
                            {apiKeyManager.providers[providerId]?.description}
                          </div>
                          
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '12px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <span style={{ color: '#aaa' }}>Priority:</span>
                                <span style={{ fontWeight: '500', color: '#fff' }}>#{providerData.priority}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <span style={{ color: '#aaa' }}>Features:</span>
                                <span style={{ fontWeight: '500', color: '#fff', textAlign: 'right' }}>
                                  {providerData.features.slice(0, 2).join(', ')}
                                </span>
                              </div>
                            </div>
                            
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <span style={{ color: '#aaa' }}>Last Check:</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <span style={{ fontSize: '10px' }}>🕒</span>
                                  <span style={{ fontWeight: '500', color: '#fff' }}>{formatLastCheck(providerData.lastCheck)}</span>
                                </div>
                              </div>
                              {providerData.validated !== null && (
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                  <span style={{ color: '#aaa' }}>Status:</span>
                                  <span style={{
                                    padding: '2px 6px',
                                    borderRadius: '10px',
                                    fontSize: '10px',
                                    fontWeight: '500',
                                    backgroundColor: providerData.validated ? 'rgba(0, 255, 0, 0.2)' : 'rgba(255, 107, 107, 0.2)',
                                    color: providerData.validated ? '#00ff00' : '#ff6b6b',
                                    border: `1px solid ${providerData.validated ? 'rgba(0, 255, 0, 0.3)' : 'rgba(255, 107, 107, 0.3)'}`
                                  }}>
                                    {providerData.validated ? '✓ VALID' : '✗ INVALID'}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                          
                          {/* Rate Limit Info */}
                          <div style={{ marginTop: '16px', padding: '12px', backgroundColor: 'rgba(255, 255, 255, 0.03)', borderRadius: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                              <span style={{ fontSize: '12px', fontWeight: '500', color: '#ccc' }}>Rate Limit Usage</span>
                              <span style={{ fontSize: '12px', color: '#aaa' }}>
                                {providerData.rateLimit.used}/{providerData.rateLimit.limit} requests
                              </span>
                            </div>
                            <div style={{ backgroundColor: '#333', borderRadius: '10px', height: '8px', overflow: 'hidden' }}>
                              <div 
                                style={{ 
                                  height: '8px',
                                  borderRadius: '10px',
                                  transition: 'all 0.3s',
                                  backgroundColor: (providerData.rateLimit.used / providerData.rateLimit.limit) > 0.8 
                                    ? '#ff6b6b' 
                                    : (providerData.rateLimit.used / providerData.rateLimit.limit) > 0.6 
                                      ? '#ffc107' 
                                      : '#00ff00',
                                  width: `${Math.min((providerData.rateLimit.used / providerData.rateLimit.limit) * 100, 100)}%`
                                }}
                              />
                            </div>
                          </div>
                          
                          {/* Show API Key if toggled */}
                          {showKeys[providerId] && providerData.hasKey && (
                            <div style={{
                              marginTop: '16px',
                              padding: '12px',
                              backgroundColor: 'rgba(255, 193, 7, 0.1)',
                              border: '1px solid rgba(255, 193, 7, 0.3)',
                              borderRadius: '6px'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                <span style={{ fontSize: '16px' }}>⚠️</span>
                                <span style={{ fontSize: '12px', fontWeight: '500', color: '#ffc107' }}>API Key (Keep Secret!)</span>
                              </div>
                              <div style={{
                                fontSize: '11px',
                                fontFamily: 'monospace',
                                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                padding: '8px',
                                borderRadius: '4px',
                                border: '1px solid #444',
                                wordBreak: 'break-all',
                                color: '#fff'
                              }}>
                                {apiKeyManager.getApiKey(providerId)?.apiKey}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Security Tab */}
            {activeTab === 'security' && (
              <>
                {/* Storage Method Selection */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(138, 43, 226, 0.1), rgba(75, 0, 130, 0.1))',
                  border: '1px solid rgba(138, 43, 226, 0.3)',
                  borderRadius: '8px',
                  padding: '16px'
                }}>
                  <h3 style={{ margin: '0 0 16px 0', color: '#8a2be2', fontSize: '16px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🛡️</span> Security Settings
                  </h3>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: '12px',
                        border: storageMethod === 'localStorage' ? '2px solid #8a2be2' : '1px solid #444',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        backgroundColor: storageMethod === 'localStorage' ? 'rgba(138, 43, 226, 0.1)' : 'rgba(255, 255, 255, 0.05)',
                        transition: 'all 0.2s'
                      }}>
                        <input
                          type="radio"
                          name="storage"
                          value="localStorage"
                          checked={storageMethod === 'localStorage'}
                          onChange={(e) => handleStorageMethodChange(e.target.value)}
                          style={{ marginRight: '8px', accentColor: '#8a2be2' }}
                        />
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '16px' }}>🔓</span>
                          <div>
                            <div style={{ fontWeight: '500', color: '#fff', fontSize: '13px' }}>Basic Storage</div>
                            <div style={{ fontSize: '11px', color: '#aaa' }}>Quick setup, browser storage</div>
                          </div>
                        </div>
                      </label>
                      
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: '12px',
                        border: storageMethod === 'encrypted' ? '2px solid #8a2be2' : '1px solid #444',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        backgroundColor: storageMethod === 'encrypted' ? 'rgba(138, 43, 226, 0.1)' : 'rgba(255, 255, 255, 0.05)',
                        transition: 'all 0.2s'
                      }}>
                        <input
                          type="radio"
                          name="storage"
                          value="encrypted"
                          checked={storageMethod === 'encrypted'}
                          onChange={(e) => handleStorageMethodChange(e.target.value)}
                          style={{ marginRight: '8px', accentColor: '#8a2be2' }}
                        />
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '16px' }}>🔐</span>
                          <div>
                            <div style={{ fontWeight: '500', color: '#fff', fontSize: '13px' }}>Encrypted Storage</div>
                            <div style={{ fontSize: '11px', color: '#aaa' }}>Maximum security</div>
                          </div>
                        </div>
                      </label>
                    </div>
                    
                    {storageMethod === 'encrypted' && (
                      <div style={{
                        marginTop: '12px',
                        padding: '12px',
                        backgroundColor: 'rgba(138, 43, 226, 0.05)',
                        borderRadius: '6px'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Enter encryption password"
                            value={encryptionPassword}
                            onChange={(e) => setEncryptionPassword(e.target.value)}
                            style={{
                              flex: 1,
                              padding: '8px 12px',
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                              border: '1px solid #444',
                              borderRadius: '4px',
                              color: '#fff',
                              fontSize: '13px'
                            }}
                            onFocus={(e) => e.target.style.borderColor = '#8a2be2'}
                            onBlur={(e) => e.target.style.borderColor = '#444'}
                          />
                          <button
                            onClick={() => setShowPassword(!showPassword)}
                            style={{
                              padding: '8px',
                              backgroundColor: 'transparent',
                              border: 'none',
                              color: '#8a2be2',
                              cursor: 'pointer',
                              borderRadius: '4px',
                              fontSize: '14px'
                            }}
                            title={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? '🙈' : '👁️'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Help Tab */}
            {activeTab === 'help' && (
              <>
                <div style={{
                  background: 'linear-gradient(135deg, rgba(255, 140, 0, 0.1), rgba(255, 165, 0, 0.1))',
                  border: '1px solid rgba(255, 140, 0, 0.3)',
                  borderRadius: '8px',
                  padding: '16px'
                }}>
                  <h3 style={{ margin: '0 0 16px 0', color: '#ff8c00', fontSize: '16px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>❓</span> How to Get API Keys
                  </h3>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px' }}>
                    <div style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      padding: '16px',
                      borderRadius: '8px',
                      border: '1px solid rgba(255, 140, 0, 0.3)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <div style={{ width: '8px', height: '8px', backgroundColor: '#00ff00', borderRadius: '50%' }}></div>
                        <strong style={{ color: '#00ff00', fontSize: '14px' }}>CoinGecko</strong>
                        <span style={{
                          fontSize: '10px',
                          backgroundColor: 'rgba(0, 255, 0, 0.2)',
                          color: '#00ff00',
                          padding: '2px 6px',
                          borderRadius: '10px',
                          border: '1px solid rgba(0, 255, 0, 0.3)'
                        }}>
                          FREE
                        </span>
                      </div>
                      <p style={{ fontSize: '12px', color: '#ccc', marginBottom: '12px' }}>
                        Best for beginners - works without API key for basic features
                      </p>
                      <a 
                        href="https://www.coingecko.com/en/api" 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          fontSize: '12px',
                          color: '#4da6ff',
                          textDecoration: 'none',
                          fontWeight: '500'
                        }}
                        onMouseOver={(e) => e.target.style.color = '#0066cc'}
                        onMouseOut={(e) => e.target.style.color = '#4da6ff'}
                      >
                        Get Free API Key →
                      </a>
                    </div>

                    <div style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      padding: '16px',
                      borderRadius: '8px',
                      border: '1px solid rgba(255, 140, 0, 0.3)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <div style={{ width: '8px', height: '8px', backgroundColor: '#4da6ff', borderRadius: '50%' }}></div>
                        <strong style={{ color: '#4da6ff', fontSize: '14px' }}>CoinAPI</strong>
                        <span style={{
                          fontSize: '10px',
                          backgroundColor: 'rgba(77, 166, 255, 0.2)',
                          color: '#4da6ff',
                          padding: '2px 6px',
                          borderRadius: '10px',
                          border: '1px solid rgba(77, 166, 255, 0.3)'
                        }}>
                          PRO
                        </span>
                      </div>
                      <p style={{ fontSize: '12px', color: '#ccc', marginBottom: '12px' }}>
                        Professional-grade data with comprehensive coverage
                      </p>
                      <a 
                        href="https://www.coinapi.io/" 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          fontSize: '12px',
                          color: '#4da6ff',
                          textDecoration: 'none',
                          fontWeight: '500'
                        }}
                        onMouseOver={(e) => e.target.style.color = '#0066cc'}
                        onMouseOut={(e) => e.target.style.color = '#4da6ff'}
                      >
                        Sign Up →
                      </a>
                    </div>

                    <div style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      padding: '16px',
                      borderRadius: '8px',
                      border: '1px solid rgba(255, 140, 0, 0.3)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <div style={{ width: '8px', height: '8px', backgroundColor: '#ffc107', borderRadius: '50%' }}></div>
                        <strong style={{ color: '#ffc107', fontSize: '14px' }}>Binance</strong>
                        <span style={{
                          fontSize: '10px',
                          backgroundColor: 'rgba(255, 193, 7, 0.2)',
                          color: '#ffc107',
                          padding: '2px 6px',
                          borderRadius: '10px',
                          border: '1px solid rgba(255, 193, 7, 0.3)'
                        }}>
                          TRADING
                        </span>
                      </div>
                      <p style={{ fontSize: '12px', color: '#ccc', marginBottom: '12px' }}>
                        High-performance trading data and real-time updates
                      </p>
                      <a 
                        href="https://www.binance.com/" 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          fontSize: '12px',
                          color: '#4da6ff',
                          textDecoration: 'none',
                          fontWeight: '500'
                        }}
                        onMouseOver={(e) => e.target.style.color = '#0066cc'}
                        onMouseOut={(e) => e.target.style.color = '#4da6ff'}
                      >
                        Create Account →
                      </a>
                    </div>
                  </div>

                  <div style={{
                    marginTop: '16px',
                    padding: '12px',
                    backgroundColor: 'rgba(255, 193, 7, 0.1)',
                    borderRadius: '6px',
                    border: '1px solid rgba(255, 193, 7, 0.3)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      <span style={{ fontSize: '16px', marginTop: '2px' }}>⚠️</span>
                      <div style={{ fontSize: '12px', color: '#ffc107' }}>
                        <strong>Security Tip:</strong> Never share your API keys with anyone. Use read-only permissions when possible and enable IP restrictions for maximum security.
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
        
        {/* Footer with shortcuts */}
        <div style={{
          borderTop: '1px solid #2a2e3e',
          padding: '12px 20px',
          backgroundColor: 'rgba(255, 255, 255, 0.02)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: '#aaa' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <span>💡 <strong>Tips:</strong></span>
              <span>Press <kbd style={{ padding: '2px 6px', backgroundColor: '#333', borderRadius: '3px', fontSize: '10px' }}>Esc</kbd> to close</span>
              <span>Press <kbd style={{ padding: '2px 6px', backgroundColor: '#333', borderRadius: '3px', fontSize: '10px' }}>Ctrl+Enter</kbd> to add key</span>
            </div>
            <div style={{ fontSize: '10px', color: '#666' }}>
              Secure API Key Management v1.0
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default memo(ApiKeyManager, (prevProps, nextProps) => {
  return prevProps.isOpen === nextProps.isOpen && prevProps.onClose === nextProps.onClose;
});