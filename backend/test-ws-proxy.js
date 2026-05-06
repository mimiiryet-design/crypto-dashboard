import WebSocket from 'ws';
import { HttpProxyAgent } from 'http-proxy-agent';
import { HttpsProxyAgent } from 'https-proxy-agent';

const proxyUrl = 'https://7b839aeedf5dcd70e081:afa11482e13d8281@gw.dataimpulse.com:443';

console.log('🧪 Testing WebSocket through HTTP proxy on port 8080...\n');
console.log(`Proxy: ${proxyUrl.replace(/\/\/.+@/, '//***:***@')}`);
console.log('Target: Binance WebSocket (btcusdt@ticker)\n');

const wsUrl = 'wss://stream.binance.com:9443/ws/btcusdt@ticker';
const agent = new HttpsProxyAgent(proxyUrl, {
  rejectUnauthorized: false,
  timeout: 30000
});

console.log('⏳ Connecting...');
const startTime = Date.now();

const ws = new WebSocket(wsUrl, {
  agent: agent,
  handshakeTimeout: 30000
});

let dataReceived = false;

ws.on('open', () => {
  const elapsed = Date.now() - startTime;
  console.log(`✅ [${elapsed}ms] Connected successfully!\n`);
});

ws.on('message', (data) => {
  if (!dataReceived) {
    dataReceived = true;
    const elapsed = Date.now() - startTime;
    console.log(`✅ [${elapsed}ms] Data received!\n`);
    console.log('Sample data received:');
    console.log(data.toString().substring(0, 200) + '...\n');
    process.exit(0);
  }
});

ws.on('error', (error) => {
  const elapsed = Date.now() - startTime;
  console.error(`❌ [${elapsed}ms] Error: ${error.message}\n`);
  process.exit(1);
});

ws.on('close', () => {
  if (!dataReceived) {
    const elapsed = Date.now() - startTime;
    console.error(`❌ [${elapsed}ms] Connection closed without receiving data`);
    console.error('Proxy likely does not support WebSocket tunneling\n');
    process.exit(1);
  }
});

setTimeout(() => {
  const elapsed = Date.now() - startTime;
  if (!dataReceived) {
    console.error(`❌ [${elapsed}ms] Timeout - no response from proxy\n`);
    process.exit(1);
  }
}, 35000);
