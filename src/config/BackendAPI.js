
export const getBackendURL = () => {
  if (import.meta.env.PROD) {
    return import.meta.env.VITE_BACKEND_URL || 'https://crypto-dashboard-backend-xxxx.onrender.com';
  }
  return 'http://localhost:3001';
};

export class BackendBotAPI {
  static baseURL = getBackendURL();

  static async startBot(config) {
    try {
      const response = await fetch(`${this.baseURL}/api/bot/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      return response.json();
    } catch (error) {
      console.error('Failed to start bot:', error);
      throw error;
    }
  }

  static async stopBot() {
    try {
      const response = await fetch(`${this.baseURL}/api/bot/stop`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      return response.json();
    } catch (error) {
      console.error('Failed to stop bot:', error);
      throw error;
    }
  }

  static async getBotStatus() {
    try {
      const response = await fetch(`${this.baseURL}/api/bot/status`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      return response.json();
    } catch (error) {
      console.error('Failed to get bot status:', error);
      throw error;
    }
  }

  static async executeTrade(tradeConfig) {
    try {
      const response = await fetch(`${this.baseURL}/api/bot/execute-trade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tradeConfig)
      });
      return response.json();
    } catch (error) {
      console.error('Failed to execute trade:', error);
      throw error;
    }
  }

  static async getTradeHistory() {
    try {
      const response = await fetch(`${this.baseURL}/api/bot/trade-history`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      return response.json();
    } catch (error) {
      console.error('Failed to get trade history:', error);
      throw error;
    }
  }

  static async getMetrics() {
    try {
      const response = await fetch(`${this.baseURL}/api/bot/metrics`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      return response.json();
    } catch (error) {
      console.error('Failed to get bot metrics:', error);
      throw error;
    }
  }
}

export default BackendBotAPI;
