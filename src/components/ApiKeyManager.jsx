/**
 * API Key Management UI Component
 * Secure interface for managing crypto API keys
 */

import React, { useState, useEffect } from 'react';
import { apiKeyManager } from '../services/ApiKeyManager.js';
import CoinbaseDiagnostic from '../utils/CoinbaseDiagnostic.js';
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
  console.log('ApiKeyManager rendered with isOpen:', isOpen);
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

      window.addEventListener('apiHealthChange', handleHealthChange);
      return () => window.removeEventListener('apiHealthChange', handleHealthChange);
    }
  }, [isOpen]);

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
      
    } catch (error) {
      console.error('Failed to add API key:', error);
      alert(`Failed to add API key: ${error.message}`);
    } finally {
      setIsValidating(prev => ({ ...prev, [selectedProvider]: false }));
    }
  };

  const handleRemoveApiKey = (provider) => {
    if (confirm(`Are you sure you want to remove the API key for ${provider}?`)) {
      apiKeyManager.removeApiKey(provider);
      loadProviders();
      loadStats();
    }
  };

  const handleValidateKey = async (provider) => {
    setIsValidating(prev => ({ ...prev, [provider]: true }));
    
    try {
      await apiKeyManager.validateApiKey(provider);
      loadStats();
    } catch (error) {
      console.error('Validation failed:', error);
    } finally {
      setIsValidating(prev => ({ ...prev, [provider]: false }));
    }
  };

  const handleStorageMethodChange = (method) => {
    if (method === 'encrypted' && !encryptionPassword) {
      alert('Please enter an encryption password first');
      return;
    }
    
    apiKeyManager.setStorageMethod(method, encryptionPassword);
    setStorageMethod(method);
  };

  const handleTestCoinbaseCredentials = async () => {
    if (!apiKey.trim() || !apiSecret.trim()) {
      alert('Please enter both API Key and Private Key');
      return;
    }

    try {
      console.log('🔍 Testing Coinbase credentials...');
      const diagnostic = new CoinbaseDiagnostic();
      const result = await diagnostic.runDiagnostic(apiKey.trim(), apiSecret.trim());
      
      // Show results in an alert (you could make this a proper modal)
      const successCount = result.results.filter(r => r.type === 'success').length;
      const errorCount = result.results.filter(r => r.type === 'error').length;
      
      if (errorCount === 0) {
        alert(`✅ SUCCESS! Coinbase credentials are working correctly.\n\nPassed ${successCount} tests.\n\nCheck the browser console for detailed results.`);
      } else {
        alert(`❌ FAILED! Found ${errorCount} issue(s) with your Coinbase credentials.\n\nCheck the browser console for detailed diagnostic results.`);
      }
      
    } catch (error) {
      console.error('Credential test failed:', error);
      alert(`❌ Test failed: ${error.message}\n\nCheck the browser console for more details.`);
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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center space-x-3">
            <Key className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-semibold">API Key Management</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Storage Method Selection */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-lg font-medium mb-3 flex items-center">
              <Shield className="w-5 h-5 mr-2" />
              Storage Security
            </h3>
            
            <div className="space-y-3">
              <div className="flex items-center space-x-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="storage"
                    value="localStorage"
                    checked={storageMethod === 'localStorage'}
                    onChange={(e) => handleStorageMethodChange(e.target.value)}
                    className="mr-2"
                  />
                  <Unlock className="w-4 h-4 mr-1" />
                  Local Storage (Basic)
                </label>
                
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="storage"
                    value="encrypted"
                    checked={storageMethod === 'encrypted'}
                    onChange={(e) => handleStorageMethodChange(e.target.value)}
                    className="mr-2"
                  />
                  <Lock className="w-4 h-4 mr-1" />
                  Encrypted Storage
                </label>
              </div>
              
              {storageMethod === 'encrypted' && (
                <div className="flex items-center space-x-2">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Encryption password"
                    value={encryptionPassword}
                    onChange={(e) => setEncryptionPassword(e.target.value)}
                    className="flex-1 px-3 py-2 border rounded-md"
                  />
                  <button
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-2 text-gray-500 hover:text-gray-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Add New API Key */}
          <div className="bg-blue-50 p-4 rounded-lg">
            <h3 className="text-lg font-medium mb-3 flex items-center">
              <Plus className="w-5 h-5 mr-2" />
              Add New API Key
            </h3>
            
            <div className="space-y-3">
              <select
                value={selectedProvider || ''}
                onChange={(e) => setSelectedProvider(e.target.value)}
                className="w-full px-3 py-2 border rounded-md"
              >
                <option value="">Select Provider</option>
                {Object.entries(apiKeyManager.providers).map(([id, config]) => (
                  <option key={id} value={id}>
                    {config.name} {config.requiresKey ? '(Requires Key)' : '(Optional)'}
                  </option>
                ))}
              </select>
              
              {selectedProvider && (
                <>
                  <input
                    type="password"
                    placeholder="API Key"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="w-full px-3 py-2 border rounded-md"
                  />
                  
                  {(selectedProvider === 'binance' || selectedProvider === 'binance_us') && (
                    <input
                      type="password"
                      placeholder="API Secret (Optional for public data)"
                      value={apiSecret}
                      onChange={(e) => setApiSecret(e.target.value)}
                      className="w-full px-3 py-2 border rounded-md"
                    />
                  )}
                  
                  {selectedProvider === 'coinbase' && (
                    <>
                      <div className="bg-blue-50 p-3 rounded-md text-sm">
                        <div className="flex items-start space-x-2">
                          <Info className="w-4 h-4 text-blue-600 mt-0.5" />
                          <div>
                            <p className="font-medium text-blue-800">Coinbase Advanced Trade API Setup:</p>
                            <ul className="mt-1 text-blue-700 space-y-1">
                              <li>• API Key should be in format: organizations/your-org-id/apiKeys/your-key-id</li>
                              <li>• Private Key should be the full PKCS#8 Private Key (including headers)</li>
                              <li>• Get these from Coinbase Developer Platform → API Keys</li>
                            </ul>
                          </div>
                        </div>
                      </div>
                      <textarea
                        placeholder="Private Key (PKCS#8 Private Key in PEM format)&#10;-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                        value={apiSecret}
                        onChange={(e) => setApiSecret(e.target.value)}
                        className="w-full px-3 py-2 border rounded-md h-32 font-mono text-sm"
                        style={{ resize: 'vertical' }}
                      />
                      
                      {apiKey.trim() && apiSecret.trim() && (
                        <button
                          onClick={() => handleTestCoinbaseCredentials()}
                          className="w-full bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 flex items-center justify-center"
                        >
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Test Coinbase Credentials
                        </button>
                      )}
                    </>
                  )}
                  
                  <button
                    onClick={handleAddApiKey}
                    disabled={!apiKey.trim() || isValidating[selectedProvider]}
                    className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center"
                  >
                    {isValidating[selectedProvider] ? (
                      <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Plus className="w-4 h-4 mr-2" />
                    )}
                    Add API Key
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Provider Status */}
          <div>
            <h3 className="text-lg font-medium mb-3 flex items-center">
              <Activity className="w-5 h-5 mr-2" />
              Provider Status
            </h3>
            
            <div className="space-y-3">
              {Object.entries(stats).map(([providerId, providerData]) => (
                <div key={providerId} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      <div className="flex items-center space-x-2">
                        {getHealthIcon(providerData.health)}
                        <span className="font-medium">{providerData.name}</span>
                      </div>
                      
                      <span className={`px-2 py-1 rounded-full text-xs ${getHealthColor(providerData.health)}`}>
                        {providerData.health}
                      </span>
                      
                      {providerData.hasKey && (
                        <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">
                          Configured
                        </span>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      {providerData.hasKey && (
                        <>
                          <button
                            onClick={() => handleValidateKey(providerId)}
                            disabled={isValidating[providerId]}
                            className="p-1 text-blue-600 hover:text-blue-800"
                            title="Validate API Key"
                          >
                            {isValidating[providerId] ? (
                              <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                              <RefreshCw className="w-4 h-4" />
                            )}
                          </button>
                          
                          <button
                            onClick={() => toggleShowKey(providerId)}
                            className="p-1 text-gray-600 hover:text-gray-800"
                            title="Show/Hide API Key"
                          >
                            {showKeys[providerId] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                          
                          <button
                            onClick={() => handleRemoveApiKey(providerId)}
                            className="p-1 text-red-600 hover:text-red-800"
                            title="Remove API Key"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  
                  <div className="text-sm text-gray-600 mb-2">
                    {apiKeyManager.providers[providerId]?.description}
                  </div>
                  
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center space-x-4">
                      <span>Priority: {providerData.priority}</span>
                      <span>Features: {providerData.features.join(', ')}</span>
                    </div>
                    
                    <div className="flex items-center space-x-2 text-gray-500">
                      <Clock className="w-3 h-3" />
                      <span>Last check: {formatLastCheck(providerData.lastCheck)}</span>
                    </div>
                  </div>
                  
                  {/* Rate Limit Info */}
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <div className="flex items-center space-x-2">
                      <span>Rate Limit:</span>
                      <div className="bg-gray-200 rounded-full h-2 w-24">
                        <div 
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ 
                            width: `${(providerData.rateLimit.used / providerData.rateLimit.limit) * 100}%` 
                          }}
                        />
                      </div>
                      <span>{providerData.rateLimit.used}/{providerData.rateLimit.limit}</span>
                    </div>
                    
                    {providerData.validated !== null && (
                      <span className={`px-2 py-1 rounded text-xs ${
                        providerData.validated ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {providerData.validated ? 'Valid' : 'Invalid'}
                      </span>
                    )}
                  </div>
                  
                  {/* Show API Key if toggled */}
                  {showKeys[providerId] && providerData.hasKey && (
                    <div className="mt-2 p-2 bg-gray-100 rounded text-sm font-mono">
                      {apiKeyManager.getApiKey(providerId)?.apiKey}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Help Section */}
          <div className="bg-yellow-50 p-4 rounded-lg">
            <h3 className="text-lg font-medium mb-2 flex items-center">
              <Info className="w-5 h-5 mr-2" />
              Getting API Keys
            </h3>
            
            <div className="space-y-2 text-sm">
              <div>
                <strong>CoinGecko:</strong> Free tier available at{' '}
                <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                  coingecko.com/api
                </a>
              </div>
              <div>
                <strong>CoinAPI:</strong> Professional API at{' '}
                <a href="https://www.coinapi.io/" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                  coinapi.io
                </a>
              </div>
              <div>
                <strong>Binance:</strong> Create account at{' '}
                <a href="https://www.binance.com/" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                  binance.com
                </a>{' '}
                and generate API key in account settings
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApiKeyManager;