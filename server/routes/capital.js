/**
 * API Router para gestión de capital y órdenes.
 */
import express from 'express';
import {
  getCapitalState,
  addVirtualFunds,
  resetVirtualBalance,
  setMode,
  updateMaxPositionSize,
  getPositionStats,
  updateRealBalance,
} from '../services/capitalManager.js';

const router = express.Router();

/**
 * GET /api/capital
 * Obtiene el estado actual del capital.
 */
router.get('/', (req, res) => {
  try {
    const state = getCapitalState();
    res.json(state);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/capital/add-funds
 * Añade fondos virtuales (solo en modo simulación).
 * Body: { amount: number }
 */
router.post('/add-funds', (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Amount debe ser mayor a 0' });
    }
    const newBalance = addVirtualFunds(amount);
    res.json({ success: true, newBalance, state: getCapitalState() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/capital/reset
 * Resetea el balance virtual.
 * Body: { amount?: number }
 */
router.post('/reset', (req, res) => {
  try {
    const { amount = 1000 } = req.body;
    const newBalance = resetVirtualBalance(amount);
    res.json({ success: true, newBalance, state: getCapitalState() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/capital/mode
 * Cambia el modo de operación (SIMULATION / REAL).
 * Body: { mode: 'SIMULATION' | 'REAL', walletAddress?: string }
 */
router.post('/mode', async (req, res) => {
  try {
    const { mode, walletAddress } = req.body;
    if (!['SIMULATION', 'REAL'].includes(mode)) {
      return res.status(400).json({ error: 'Mode debe ser SIMULATION o REAL' });
    }
    setMode(mode, walletAddress);
    
    // Si cambió a REAL y hay walletAddress, actualizar balance
    if (mode === 'REAL' && walletAddress) {
      await updateRealBalance(walletAddress);
    }
    
    res.json({ success: true, mode, state: getCapitalState() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/capital/max-position
 * Actualiza el tamaño máximo de posición (%).
 * Body: { percentage: number }
 */
router.post('/max-position', (req, res) => {
  try {
    const { percentage } = req.body;
    if (!percentage || percentage <= 0 || percentage > 100) {
      return res.status(400).json({ error: 'Percentage debe estar entre 0 y 100' });
    }
    updateMaxPositionSize(percentage);
    res.json({ success: true, percentage, state: getCapitalState() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * GET /api/capital/stats
 * Obtiene estadísticas de las posiciones.
 */
router.get('/stats', (req, res) => {
  try {
    const stats = getPositionStats();
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/capital/update-real-balance
 * Actualiza el balance real desde la blockchain.
 * Body: { walletAddress: string }
 */
router.post('/update-real-balance', async (req, res) => {
  try {
    const { walletAddress } = req.body;
    if (!walletAddress) {
      return res.status(400).json({ error: 'walletAddress requerido' });
    }
    const balance = await updateRealBalance(walletAddress);
    res.json({ success: true, balance, state: getCapitalState() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
