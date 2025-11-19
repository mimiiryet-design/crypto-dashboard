/**
 * Currency Learning System - Multi-Armed Bandit Implementation
 * 
 * Uses Thompson Sampling to balance exploration/exploitation
 * Tracks and learns optimal currency selection based on:
 * - Win rate per currency
 * - Profit/loss amounts
 * - Consistency (variance in returns)
 * - Timeframe interactions
 * 
 * Stored in backend database for persistence
 */

import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'currency_learning.db');

export class CurrencyLearner {
  constructor() {
    this.db = null;
    this.learningEnabled = true;
    this.explorationRate = 0.15; // 15% exploration, 85% exploitation
    this.currencyCache = new Map(); // In-memory cache of currency stats
    this.initialized = false;
  }

  /**
   * Initialize database and create schema if needed
   */
  async initialize() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(DB_PATH, (err) => {
        if (err) {
          console.error('[CurrencyLearner] Database error:', err);
          return reject(err);
        }

        this.db.serialize(() => {
          // Create tables if they don't exist
          this.db.run(`
            CREATE TABLE IF NOT EXISTS currency_performance (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              currency TEXT NOT NULL,
              total_trades INTEGER DEFAULT 0,
              wins INTEGER DEFAULT 0,
              losses INTEGER DEFAULT 0,
              total_profit REAL DEFAULT 0,
              total_loss REAL DEFAULT 0,
              min_result REAL,
              max_result REAL,
              variance_sum REAL DEFAULT 0,
              mean_result REAL DEFAULT 0,
              confidence_alpha REAL DEFAULT 1,
              confidence_beta REAL DEFAULT 1,
              last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              UNIQUE(currency)
            )
          `);

          this.db.run(`
            CREATE TABLE IF NOT EXISTS currency_pair_performance (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              primary_currency TEXT NOT NULL,
              secondary_currency TEXT,
              trades INTEGER DEFAULT 0,
              wins INTEGER DEFAULT 0,
              total_profit REAL DEFAULT 0,
              win_rate REAL DEFAULT 0,
              avg_profit REAL DEFAULT 0,
              last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              UNIQUE(primary_currency, secondary_currency)
            )
          `);

          this.db.run(`
            CREATE TABLE IF NOT EXISTS trade_history (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              currency TEXT NOT NULL,
              direction TEXT NOT NULL,
              entry_time DATETIME,
              exit_time DATETIME,
              profit_loss REAL,
              timeframe TEXT,
              signal_confidence REAL,
              symbol TEXT,
              status TEXT,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
          `);

          this.db.run(`
            CREATE INDEX IF NOT EXISTS idx_currency ON currency_performance(currency)
          `);

          this.db.run(`
            CREATE INDEX IF NOT EXISTS idx_currency_pair ON currency_pair_performance(primary_currency)
          `);

          this.db.run(`
            CREATE INDEX IF NOT EXISTS idx_trade_history ON trade_history(currency, created_at)
          `, (err) => {
            if (err) reject(err);
            else {
              this.initialized = true;
              this.loadCurrencyCache();
              resolve();
            }
          });
        });
      });
    });
  }

  /**
   * Load currency statistics into memory cache
   */
  loadCurrencyCache() {
    return new Promise((resolve) => {
      this.db.all(`
        SELECT * FROM currency_performance
        ORDER BY total_trades DESC
      `, (err, rows) => {
        if (err) {
          console.error('[CurrencyLearner] Error loading cache:', err);
          resolve();
          return;
        }

        this.currencyCache.clear();
        rows?.forEach(row => {
          this.currencyCache.set(row.currency, row);
        });

        console.log(`[CurrencyLearner] Loaded ${rows?.length || 0} currencies into cache`);
        resolve();
      });
    });
  }

  /**
   * Record a completed trade with results
   */
  async recordTrade(currency, direction, profitLoss, timeframe = '1m', confidence = 0.5, symbol = null) {
    if (!this.initialized) {
      console.warn('[CurrencyLearner] Not initialized, skipping record');
      return;
    }

    return new Promise((resolve) => {
      const isWin = profitLoss > 0;
      const timestamp = new Date().toISOString();

      // Record in trade history
      this.db.run(`
        INSERT INTO trade_history (currency, direction, profit_loss, timeframe, signal_confidence, symbol, status, entry_time)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [currency, direction, profitLoss, timeframe, confidence, symbol, isWin ? 'win' : 'loss', timestamp], (err) => {
        if (err) console.error('[CurrencyLearner] Trade history error:', err);
      });

      // Update currency performance
      this.db.get(`
        SELECT * FROM currency_performance WHERE currency = ?
      `, [currency], (err, row) => {
        if (err) {
          console.error('[CurrencyLearner] Fetch error:', err);
          return resolve();
        }

        if (!row) {
          // First trade for this currency
          const alpha = isWin ? 2 : 1; // Beta-Binomial prior
          const beta = isWin ? 1 : 2;

          this.db.run(`
            INSERT INTO currency_performance 
            (currency, total_trades, wins, losses, total_profit, total_loss, min_result, max_result, 
             confidence_alpha, confidence_beta, mean_result, variance_sum)
            VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [
            currency,
            isWin ? 1 : 0,
            isWin ? 0 : 1,
            isWin ? profitLoss : 0,
            isWin ? 0 : Math.abs(profitLoss),
            profitLoss,
            profitLoss,
            alpha,
            beta,
            profitLoss,
            0
          ], (err) => {
            if (err) console.error('[CurrencyLearner] Insert error:', err);
            this.currencyCache.set(currency, { currency, total_trades: 1, wins: isWin ? 1 : 0 });
            resolve();
          });
        } else {
          // Update existing
          const newTotalTrades = row.total_trades + 1;
          const newWins = row.wins + (isWin ? 1 : 0);
          const newLosses = row.losses + (isWin ? 0 : 1);
          const newTotalProfit = row.total_profit + (isWin ? profitLoss : 0);
          const newTotalLoss = row.total_loss + (isWin ? 0 : Math.abs(profitLoss));

          // Update confidence using Bayesian approach
          const newAlpha = row.confidence_alpha + (isWin ? 1 : 0);
          const newBeta = row.confidence_beta + (isWin ? 0 : 1);

          // Calculate new mean and variance
          const oldMean = row.mean_result || 0;
          const newMean = (row.mean_result * row.total_trades + profitLoss) / newTotalTrades;
          const variance = (profitLoss - oldMean) * (profitLoss - newMean);
          const newVarianceSum = (row.variance_sum || 0) + variance;

          this.db.run(`
            UPDATE currency_performance 
            SET total_trades = ?, wins = ?, losses = ?, total_profit = ?, total_loss = ?,
                min_result = ?, max_result = ?, confidence_alpha = ?, confidence_beta = ?,
                mean_result = ?, variance_sum = ?, last_updated = CURRENT_TIMESTAMP
            WHERE currency = ?
          `, [
            newTotalTrades,
            newWins,
            newLosses,
            newTotalProfit,
            newTotalLoss,
            Math.min(row.min_result, profitLoss),
            Math.max(row.max_result, profitLoss),
            newAlpha,
            newBeta,
            newMean,
            newVarianceSum,
            currency
          ], (err) => {
            if (err) console.error('[CurrencyLearner] Update error:', err);
            this.currencyCache.set(currency, { ...row, total_trades: newTotalTrades, wins: newWins });
            resolve();
          });
        }
      });
    });
  }

  /**
   * Get recommended currency using Thompson Sampling
   * Balances exploration (trying new currencies) with exploitation (using best ones)
   */
  async getRecommendedCurrency(availableCurrencies = null) {
    if (!this.initialized) {
      // Return random if not initialized
      return availableCurrencies?.[0] || 'EUR/USD';
    }

    return new Promise((resolve) => {
      this.db.all(`
        SELECT currency, 
               wins,
               losses,
               total_trades,
               confidence_alpha as alpha,
               confidence_beta as beta,
               mean_result,
               CASE WHEN total_trades = 0 THEN 0 ELSE CAST(wins as REAL) / total_trades END as win_rate
        FROM currency_performance
        ORDER BY total_trades DESC, win_rate DESC
        LIMIT 50
      `, (err, rows) => {
        if (err || !rows || rows.length === 0) {
          console.log('[CurrencyLearner] No historical data, random selection');
          resolve(availableCurrencies?.[0] || 'EUR/USD');
          return;
        }

        // Filter to available currencies if specified
        let candidates = rows;
        if (availableCurrencies && availableCurrencies.length > 0) {
          candidates = rows.filter(r => availableCurrencies.includes(r.currency));
          if (candidates.length === 0) {
            candidates = rows; // Fallback to all if none match
          }
        }

        // Thompson Sampling: draw from Beta distribution for each currency
        const samples = candidates.map(c => ({
          currency: c.currency,
          sample: this.sampleBeta(c.alpha, c.beta),
          winRate: c.win_rate,
          trades: c.total_trades,
          meanProfit: c.mean_result || 0
        }));

        // Sometimes explore (random selection from candidates)
        if (Math.random() < this.explorationRate) {
          const choice = samples[Math.floor(Math.random() * samples.length)];
          console.log(`[CurrencyLearner] 🔍 EXPLORE: ${choice.currency} (${choice.trades} trades, ${(choice.winRate*100).toFixed(1)}% win rate)`);
          resolve(choice.currency);
          return;
        }

        // Exploit: pick the highest sample
        const best = samples.reduce((a, b) => a.sample > b.sample ? a : b);
        console.log(`[CurrencyLearner] 📈 EXPLOIT: ${best.currency} (${best.trades} trades, ${(best.winRate*100).toFixed(1)}% win rate, sample: ${best.sample.toFixed(3)})`);
        resolve(best.currency);
      });
    });
  }

  /**
   * Sample from Beta distribution using inverse transform
   * Used for Thompson Sampling
   */
  sampleBeta(alpha, beta) {
    const x = this.sampleGamma(alpha, 1);
    const y = this.sampleGamma(beta, 1);
    return x / (x + y);
  }

  /**
   * Sample from Gamma distribution
   */
  sampleGamma(shape, scale) {
    let sum = 0;
    for (let i = 0; i < Math.floor(shape); i++) {
      sum += -Math.log(Math.random());
    }
    const frac = shape - Math.floor(shape);
    let g = 1;
    let em = -Math.log(Math.random());
    let diff = 1.1239 + 1.1368 / (9 * frac - 2);
    let u = Math.random();
    
    while (true) {
      if (u <= 0.767 - 3.36 / frac) {
        g = frac * Math.pow(-Math.log((1 - u) / 0.767), 1 / frac);
      } else if (u > 0.767 && u < 1) {
        if (Math.log(u / (1 - u)) < -Math.log(em) + frac * Math.log(em / frac) - 1.1239) {
          g = frac * em / frac;
        }
      } else {
        continue;
      }
      break;
    }
    return scale * (g + sum);
  }

  /**
   * Get statistics for a specific currency
   */
  async getCurrencyStats(currency) {
    if (!this.initialized) return null;

    return new Promise((resolve) => {
      this.db.get(`
        SELECT *,
               CASE WHEN total_trades = 0 THEN 0 ELSE CAST(wins as REAL) / total_trades END as win_rate,
               CASE WHEN total_trades = 0 THEN 0 ELSE (total_profit - total_loss) / total_trades END as avg_profit
        FROM currency_performance
        WHERE currency = ?
      `, [currency], (err, row) => {
        if (err) {
          console.error('[CurrencyLearner] Fetch stats error:', err);
          resolve(null);
        } else {
          resolve(row);
        }
      });
    });
  }

  /**
   * Get leaderboard of top performing currencies
   */
  async getLeaderboard(limit = 10) {
    if (!this.initialized) return [];

    return new Promise((resolve) => {
      this.db.all(`
        SELECT currency,
               total_trades,
               wins,
               losses,
               total_profit,
               total_loss,
               CASE WHEN total_trades = 0 THEN 0 ELSE CAST(wins as REAL) / total_trades END as win_rate,
               CASE WHEN total_trades = 0 THEN 0 ELSE (total_profit - total_loss) / total_trades END as avg_profit,
               mean_result,
               SQRT(CASE WHEN total_trades <= 1 THEN 0 ELSE variance_sum / (total_trades - 1) END) as std_dev
        FROM currency_performance
        WHERE total_trades >= 5
        ORDER BY (CAST(wins as REAL) / total_trades) DESC, total_trades DESC, mean_result DESC
        LIMIT ?
      `, [limit], (err, rows) => {
        if (err) {
          console.error('[CurrencyLearner] Leaderboard error:', err);
          resolve([]);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  /**
   * Get recent performance trends (last N trades)
   */
  async getRecentTrends(currency, limit = 20) {
    if (!this.initialized) return [];

    return new Promise((resolve) => {
      this.db.all(`
        SELECT currency, direction, profit_loss, status, timeframe, signal_confidence, created_at
        FROM trade_history
        WHERE currency = ?
        ORDER BY created_at DESC
        LIMIT ?
      `, [currency, limit], (err, rows) => {
        if (err) {
          console.error('[CurrencyLearner] Trends error:', err);
          resolve([]);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  /**
   * Clear all learning data (for reset/testing)
   */
  async clearAll() {
    if (!this.initialized) return;

    return new Promise((resolve) => {
      this.db.serialize(() => {
        this.db.run('DELETE FROM trade_history');
        this.db.run('DELETE FROM currency_pair_performance');
        this.db.run('DELETE FROM currency_performance', () => {
          this.currencyCache.clear();
          console.log('[CurrencyLearner] All learning data cleared');
          resolve();
        });
      });
    });
  }

  /**
   * Export learning data for analysis
   */
  async exportLearningData() {
    if (!this.initialized) return null;

    return new Promise((resolve) => {
      Promise.all([
        new Promise(r => this.db.all('SELECT * FROM currency_performance', (e, rows) => r(rows || []))),
        new Promise(r => this.db.all('SELECT * FROM trade_history', (e, rows) => r(rows || []))),
        new Promise(r => this.db.all('SELECT * FROM currency_pair_performance', (e, rows) => r(rows || [])))
      ]).then(([currencies, trades, pairs]) => {
        resolve({
          currencies,
          trades,
          pairs,
          exportedAt: new Date().toISOString()
        });
      });
    });
  }

  /**
   * Close database connection
   */
  close() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      } else {
        resolve();
      }
    });
  }
}

export default CurrencyLearner;