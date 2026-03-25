import { Router } from 'express';
import { getOpportunityHistory } from '../services/arbitrageScanner.js';

const router = Router();

// GET /api/arbitrage/history?limit=50
router.get('/history', (req, res) => {
  const { limit = 50 } = req.query;
  const history = getOpportunityHistory();
  res.json({
    opportunities: history.slice(-parseInt(limit)),
    total: history.length,
  });
});

export default router;
