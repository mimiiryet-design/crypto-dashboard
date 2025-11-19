/**
 * Exchange Services Index
 * Provides unified access to all exchange clients and related utilities
 * 
 * ARCHITECTURE OVERVIEW:
 * ┌────────────────────────────────────────────────────────────────┐
 * │  Exchange Factory (Recommended)                                 │
 * │  - Client creation, caching, validation                        │
 * │  - Connection pooling & testing                                │
 * │  - Multi-client management                                     │
 * └────────────────────────────────────────────────────────────────┘
 *            ↓
 * ┌────────────────────────────────────────────────────────────────┐
 * │  Exchange Clients (Core)                                        │
 * │  - BinanceClient: High volume, WebSocket, margin/futures      │
 * │  - CoinbaseClient: US regulated, spot & margin                │
 * │  - KrakenClient: Europe focused, spot & futures               │
 * │  - KucoinClient: Altcoin focus, spot & margin                 │
 * └────────────────────────────────────────────────────────────────┘
 *            ↓
 * ┌────────────────────────────────────────────────────────────────┐
 * │  Base Exchange Client (Foundation)                             │
 * │  - Standardized interface for all exchanges                    │
 * │  - Retry logic with exponential backoff                        │
 * │  - Rate limiting & health checks                               │
 * │  - Error handling & validation                                 │
 * └────────────────────────────────────────────────────────────────┘
 */

// ============================================
// CLIENT CLASSES (Direct imports)
// ============================================
export { BinanceClient } from './BinanceClient';
export { CoinbaseClient } from './CoinbaseClient';
export { KrakenClient } from './KrakenClient';
export { KucoinClient } from './KucoinClient';
export { BaseExchangeClient } from './BaseExchangeClient';

// ============================================
// FACTORY & UTILITIES
// ============================================
export {
  ExchangeClientFactory,
  exchangeClientFactory,
  createExchangeClient,
  getExchangeClientFactory
} from './ExchangeClientFactory';

// ============================================
// CONFIGURATION & VALIDATION
// ============================================
export {
  EXCHANGE_CONFIGS,
  getExchangeConfig,
  getSupportedExchanges,
  validateCredentials,
  mergeConfig
} from './ExchangeConfig';

// ============================================
// QUICK START EXAMPLES
// ============================================

/**
 * EXAMPLE 1: Using the Factory (Recommended)
 * 
 * import { createExchangeClient } from './services/exchange';
 * 
 * const client = await createExchangeClient('binance', {
 *   apiKey: process.env.BINANCE_API_KEY,
 *   secret: process.env.BINANCE_API_SECRET
 * });
 * 
 * const balance = await client.getAccountInfo();
 */

/**
 * EXAMPLE 2: Direct Client Creation (Legacy)
 * 
 * import { BinanceClient } from './services/exchange';
 * 
 * const client = new BinanceClient({
 *   apiKey: process.env.BINANCE_API_KEY,
 *   secret: process.env.BINANCE_API_SECRET
 * });
 */

/**
 * EXAMPLE 3: Multiple Clients
 * 
 * import { getExchangeClientFactory, getSupportedExchanges } from './services/exchange';
 * 
 * const factory = getExchangeClientFactory();
 * const clients = await factory.createMultipleClients({
 *   binance: { apiKey: '...', secret: '...' },
 *   coinbase: { apiKey: '...', secret: '...', passphrase: '...' }
 * });
 */

/**
 * EXAMPLE 4: Check Supported Exchanges
 * 
 * import { getSupportedExchanges } from './services/exchange';
 * 
 * const exchanges = getSupportedExchanges();
 * exchanges.forEach(ex => console.log(`${ex.name}: ${ex.description}`));
 */