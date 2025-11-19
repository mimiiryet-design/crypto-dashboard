/**
 * TradeArrowManager - Manages draggable trade direction arrows
 * Stores and retrieves arrow positions (x, y coordinates) for BUY/UP and SELL/DOWN
 * Uses localStorage for persistence across page reloads
 */

class TradeArrowManager {
  constructor() {
    this.STORAGE_KEY = 'trade_arrow_positions';
    this.DEFAULT_POSITIONS = {
      buy: { x: window.innerWidth - 150, y: 200 },
      sell: { x: window.innerWidth - 150, y: 100 }
    };
    this.listeners = [];
  }

  /**
   * Load arrow positions from localStorage
   */
  loadPositions() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to load arrow positions:', e);
    }
    return this.DEFAULT_POSITIONS;
  }

  /**
   * Save arrow positions to localStorage
   */
  savePositions(positions) {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(positions));
      this.notifyListeners(positions);
    } catch (e) {
      console.warn('Failed to save arrow positions:', e);
    }
  }

  /**
   * Update a single arrow position
   */
  updatePosition(direction, x, y) {
    const positions = this.loadPositions();
    positions[direction] = { x, y };
    this.savePositions(positions);
  }

  /**
   * Get position for a specific direction
   */
  getPosition(direction) {
    const positions = this.loadPositions();
    return positions[direction] || this.DEFAULT_POSITIONS[direction];
  }

  /**
   * Get all positions
   */
  getPositions() {
    return this.loadPositions();
  }

  /**
   * Reset to default positions
   */
  reset() {
    this.savePositions(this.DEFAULT_POSITIONS);
  }

  /**
   * Subscribe to position changes
   */
  subscribe(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(cb => cb !== callback);
    };
  }

  /**
   * Notify all listeners of position changes
   */
  notifyListeners(positions) {
    this.listeners.forEach(callback => callback(positions));
  }
}

export const tradeArrowManager = new TradeArrowManager();