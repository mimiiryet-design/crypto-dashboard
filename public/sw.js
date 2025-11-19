const CACHE_NAME = 'crypto-dashboard-v1';
const API_CACHE = 'crypto-api-cache-v1';

const urlsToCache = [
  '/',
  '/index.html',
  '/vite.svg'
];

self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Caching app shell');
      return cache.addAll(urlsToCache).catch(err => {
        console.warn('[Service Worker] Cache addAll error:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && cacheName !== API_CACHE) {
            console.log('[Service Worker] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  if (request.url.includes('/api/')) {
    event.respondWith(
      caches.open(API_CACHE).then((cache) => {
        return fetch(request)
          .then((response) => {
            if (response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => {
            console.log('[Service Worker] API offline, using cache for:', request.url);
            return cache.match(request)
              .then((cached) => {
                if (cached) {
                  return cached;
                }
                return new Response('Offline - no cache available', {
                  status: 503,
                  statusText: 'Service Unavailable'
                });
              });
          });
      })
    );
  } else {
    event.respondWith(
      caches.match(request).then((response) => {
        if (response) {
          return response;
        }
        return fetch(request).catch(() => {
          return new Response('Offline', {
            status: 503,
            statusText: 'Service Unavailable'
          });
        });
      })
    );
  }
});

self.addEventListener('sync', (event) => {
  console.log('[Service Worker] Background sync event:', event.tag);

  if (event.tag === 'sync-bot-data') {
    event.waitUntil(
      fetch('/api/binance/api/v3/ticker/24hr?symbol=BTCUSDT')
        .then(response => response.json())
        .then(data => {
          console.log('[Service Worker] Synced bot data:', data);
          self.clients.matchAll().then(clients => {
            clients.forEach(client => {
              client.postMessage({
                type: 'BACKGROUND_SYNC_COMPLETE',
                data: data
              });
            });
          });
        })
        .catch(err => {
          console.error('[Service Worker] Sync failed:', err);
          throw err;
        })
    );
  }
});

const MONITORING_STATE = {
  active: false,
  symbols: [],
  allowedConditions: { FAVORABLE: true, NEUTRAL: false, UNFAVORABLE: false },
  intervalId: null,
  checkInterval: 10000,
  port: null
};

self.addEventListener('message', (event) => {
  const { type, payload } = event.data || {};

  if (type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (type === 'START_BACKGROUND_MONITORING') {
    console.log('[Service Worker] Starting background monitoring:', payload);
    MONITORING_STATE.symbols = payload.symbols || [];
    MONITORING_STATE.allowedConditions = payload.allowedConditions || { FAVORABLE: true, NEUTRAL: false, UNFAVORABLE: false };
    MONITORING_STATE.active = true;
    MONITORING_STATE.port = event.ports[0];

    if (MONITORING_STATE.port) {
      MONITORING_STATE.port.onmessage = (msg) => {
        console.log('[Service Worker] Message from port:', msg.data);
      };
      MONITORING_STATE.port.start();
    }

    if (MONITORING_STATE.intervalId) {
      clearInterval(MONITORING_STATE.intervalId);
    }

    MONITORING_STATE.intervalId = setInterval(() => {
      checkMarketConditions();
    }, MONITORING_STATE.checkInterval);

    console.log('[Service Worker] Background monitoring started with interval:', MONITORING_STATE.checkInterval, 'port:', !!MONITORING_STATE.port);
  } else if (type === 'STOP_BACKGROUND_MONITORING') {
    console.log('[Service Worker] Stopping background monitoring');
    MONITORING_STATE.active = false;
    if (MONITORING_STATE.intervalId) {
      clearInterval(MONITORING_STATE.intervalId);
      MONITORING_STATE.intervalId = null;
    }
  } else if (type === 'UPDATE_MONITORING_CONFIG') {
    console.log('[Service Worker] Updating monitoring config:', payload);
    if (payload.symbols) MONITORING_STATE.symbols = payload.symbols;
    if (payload.allowedConditions) MONITORING_STATE.allowedConditions = payload.allowedConditions;
    if (payload.checkInterval) MONITORING_STATE.checkInterval = payload.checkInterval;
  }
});

async function checkMarketConditions() {
  if (!MONITORING_STATE.active || MONITORING_STATE.symbols.length === 0) {
    return;
  }

  try {
    const alerts = [];

    for (const symbol of MONITORING_STATE.symbols) {
      try {
        const response = await fetch(`/api/binance/api/v3/ticker/24hr?symbol=${symbol}`);
        if (!response.ok) continue;

        const data = await response.json();

        const alert = {
          symbol,
          timestamp: Date.now(),
          price: data.lastPrice,
          change24h: data.priceChangePercent,
          volume: data.volume
        };

        alerts.push(alert);
      } catch (err) {
        console.warn(`[Service Worker] Error fetching data for ${symbol}:`, err.message);
      }
    }

    if (alerts.length > 0 && MONITORING_STATE.port) {
      MONITORING_STATE.port.postMessage({
        type: 'BACKGROUND_MARKET_DATA',
        alerts: alerts,
        timestamp: Date.now()
      });
    }
  } catch (err) {
    console.error('[Service Worker] Background check error:', err);
  }
}

console.log('[Service Worker] Loaded');
