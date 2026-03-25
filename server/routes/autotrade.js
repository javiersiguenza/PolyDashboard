/**
 * API Router para auto-trading.
 */
import express from 'express';
import {
  getAutoTradeConfig,
  updateAutoTradeConfig,
  setAutoTradeEnabled,
  getAutoTraderStats,
  stopAutoTrader,
} from '../services/autoTrader.js';

const router = express.Router();

/**
 * GET /api/autotrade/config
 * Obtiene la configuración actual del auto-trader.
 */
router.get('/config', (req, res) => {
  try {
    const config = getAutoTradeConfig();
    res.json(config);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/autotrade/config
 * Actualiza la configuración del auto-trader.
 * Body: {
 *   enabled?: boolean,
 *   minProfitPct?: number,
 *   maxTradesPerScan?: number,
 *   capitalPerTrade?: number,
 *   capitalPerTradePct?: number,
 *   onlySimulation?: boolean,
 *   tradeOverround?: boolean,
 *   tradeSpread?: boolean
 * }
 */
router.post('/config', (req, res) => {
  try {
    const updates = req.body;
    const config = updateAutoTradeConfig(updates);
    res.json(config);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/autotrade/enable
 * Activa el auto-trading.
 */
router.post('/enable', (req, res) => {
  try {
    setAutoTradeEnabled(true);
    res.json({ success: true, enabled: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/autotrade/disable
 * Desactiva el auto-trading.
 */
router.post('/disable', (req, res) => {
  try {
    setAutoTradeEnabled(false);
    res.json({ success: true, enabled: false });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/autotrade/stop
 * Detiene completamente el auto-trader.
 */
router.post('/stop', (req, res) => {
  try {
    stopAutoTrader();
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * GET /api/autotrade/stats
 * Obtiene estadísticas del auto-trader.
 */
router.get('/stats', (req, res) => {
  try {
    const stats = getAutoTraderStats();
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
