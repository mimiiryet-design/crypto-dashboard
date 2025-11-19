/**
 * Debug script for Coinbase Advanced Trade API issues
 */

import { CoinbaseDebugger } from './src/utils/CoinbaseDebugger.js';

async function runDebug() {
  console.log('🚀 Starting Coinbase Advanced Trade API Debug...');
  
  const coinbaseDebugger = new CoinbaseDebugger();
  
  try {
    // Run quick test first
    console.log('\n⚡ Running quick test...');
    const quickResult = await coinbaseDebugger.quickTest();
    console.log('Quick test result:', JSON.stringify(quickResult, null, 2));
    
    // If quick test fails, run comprehensive debug
    if (!quickResult.ok) {
      console.log('\n🔍 Quick test failed, running comprehensive debug...');
      const fullReport = await coinbaseDebugger.generateDebugReport();
      console.log('Full debug report:', JSON.stringify(fullReport, null, 2));
    }
    
  } catch (error) {
    console.error('💥 Debug script failed:', error);
  }
}

runDebug();