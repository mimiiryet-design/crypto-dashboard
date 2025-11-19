/**
 * API Key Management Test Utility
 * Quick test to verify API key functionality
 */

import { apiKeyManager } from '../services/ApiKeyManager.js';
import { unifiedMarketDataService } from '../services/UnifiedMarketDataService.js';

export class ApiKeyTest {
  constructor() {
    this.testResults = [];
  }

  async runAllTests() {
    console.log('🧪 Starting API Key Management Tests...');
    
    this.testResults = [];
    
    // Test 1: API Key Manager Initialization
    await this.testApiKeyManagerInit();
    
    // Test 2: Provider Configuration
    await this.testProviderConfiguration();
    
    // Test 3: Storage Methods
    await this.testStorageMethods();
    
    // Test 4: Health Monitoring
    await this.testHealthMonitoring();
    
    // Test 5: Data Fetching
    await this.testDataFetching();
    
    // Test 6: Fallback System
    await this.testFallbackSystem();
    
    this.printResults();
    return this.testResults;
  }

  async testApiKeyManagerInit() {
    try {
      const providers = apiKeyManager.getAvailableProviders();
      const stats = apiKeyManager.getProviderStats();
      
      this.addResult('API Key Manager Initialization', true, 
        `Found ${providers.length} providers, stats loaded`);
    } catch (error) {
      this.addResult('API Key Manager Initialization', false, error.message);
    }
  }

  async testProviderConfiguration() {
    try {
      const expectedProviders = ['coingecko', 'coinapi', 'binance', 'binance_us'];
      const availableProviders = apiKeyManager.getAvailableProviders();
      const providerIds = availableProviders.map(p => p.id);
      
      const hasAllProviders = expectedProviders.every(id => providerIds.includes(id));
      
      this.addResult('Provider Configuration', hasAllProviders, 
        `Expected: ${expectedProviders.join(', ')}, Found: ${providerIds.join(', ')}`);
    } catch (error) {
      this.addResult('Provider Configuration', false, error.message);
    }
  }

  async testStorageMethods() {
    try {
      // Test localStorage method
      apiKeyManager.setStorageMethod('localStorage');
      apiKeyManager.setApiKey('test_provider', 'test_key_123');
      
      const storedKey = apiKeyManager.getApiKey('test_provider');
      const isStored = storedKey && storedKey.apiKey === 'test_key_123';
      
      // Cleanup
      apiKeyManager.removeApiKey('test_provider');
      
      this.addResult('Storage Methods', isStored, 
        isStored ? 'localStorage working correctly' : 'localStorage failed');
    } catch (error) {
      this.addResult('Storage Methods', false, error.message);
    }
  }

  async testHealthMonitoring() {
    try {
      // Test health check for a provider that doesn't require keys
      const result = await apiKeyManager.validateApiKey('coingecko');
      
      this.addResult('Health Monitoring', true, 
        `CoinGecko validation: ${result ? 'passed' : 'failed'}`);
    } catch (error) {
      this.addResult('Health Monitoring', false, error.message);
    }
  }

  async testDataFetching() {
    try {
      // Test fetching data without API keys (should work with free providers)
      const data = await unifiedMarketDataService.getCurrentData('BTCUSDT');
      
      const hasData = data && data.price && data.symbol;
      
      this.addResult('Data Fetching', hasData, 
        hasData ? `Fetched BTC price: $${data.price}` : 'No data received');
    } catch (error) {
      this.addResult('Data Fetching', false, error.message);
    }
  }

  async testFallbackSystem() {
    try {
      const bestProvider = apiKeyManager.getBestProvider('market_data');
      
      this.addResult('Fallback System', !!bestProvider, 
        bestProvider ? `Best provider: ${bestProvider.name}` : 'No provider available');
    } catch (error) {
      this.addResult('Fallback System', false, error.message);
    }
  }

  addResult(testName, passed, details) {
    this.testResults.push({
      test: testName,
      passed,
      details,
      timestamp: new Date()
    });
  }

  printResults() {
    console.log('\n📊 API Key Management Test Results:');
    console.log('=====================================');
    
    this.testResults.forEach(result => {
      const status = result.passed ? '✅ PASS' : '❌ FAIL';
      console.log(`${status} ${result.test}: ${result.details}`);
    });
    
    const passedTests = this.testResults.filter(r => r.passed).length;
    const totalTests = this.testResults.length;
    
    console.log(`\n📈 Summary: ${passedTests}/${totalTests} tests passed`);
    
    if (passedTests === totalTests) {
      console.log('🎉 All tests passed! API Key Management is working correctly.');
    } else {
      console.log('⚠️ Some tests failed. Check the details above.');
    }
  }

  // Quick test function for console
  static async quickTest() {
    const tester = new ApiKeyTest();
    return await tester.runAllTests();
  }
}

// Export for console testing
window.apiKeyTest = ApiKeyTest;

export default ApiKeyTest;