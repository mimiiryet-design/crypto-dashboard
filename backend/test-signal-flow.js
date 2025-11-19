/**
 * Test Signal Flow
 * Sends a test trade signal to the bot and monitors the result
 */

import axios from 'axios';

const BOT_URL = 'http://localhost:3001';

async function testSignalFlow() {
  try {
    console.log('\n╔══════════════════════════════════════════════════════════════╗');
    console.log('║          TESTING SIGNAL FLOW                                 ║');
    console.log('╚══════════════════════════════════════════════════════════════╝\n');

    // Test 1: Check if bot is ready
    console.log('1️⃣  Checking bot status...\n');
    const statusRes = await axios.get(`${BOT_URL}/api/bot/ready`);
    console.log('Bot status:', JSON.stringify(statusRes.data, null, 2));

    if (!statusRes.data.ready) {
      console.error('\n❌ Bot not ready. Initialize it first with POST /api/bot/init');
      return;
    }

    // Test 2: Get available currencies
    console.log('\n\n2️⃣  Getting available currencies...\n');
    const currRes = await axios.get(`${BOT_URL}/api/bot/currencies`);
    console.log('Available currencies:', currRes.data.currencies);

    // Test 3: Send a trade signal
    console.log('\n\n3️⃣  Sending test trade signal...\n');
    const tradePayload = {
      direction: 'buy',
      symbol: 'EUR/CAD',
      tradeSize: 3,
      expirySeconds: 60,
      accountType: 'demo'
    };
    
    console.log('Payload:', JSON.stringify(tradePayload, null, 2));
    console.log('\n📤 Sending POST /api/bot/execute-trade...\n');
    
    const tradeRes = await axios.post(`${BOT_URL}/api/bot/execute-trade`, tradePayload);
    console.log('Trade result:', JSON.stringify(tradeRes.data, null, 2));

    console.log('\n\n✅ Test completed');

  } catch (error) {
    console.error('\n❌ Test failed:');
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', JSON.stringify(error.response.data, null, 2));
    } else if (error.request) {
      console.error('No response:', error.request);
    } else {
      console.error('Error:', error.message);
    }
  }
}

testSignalFlow();