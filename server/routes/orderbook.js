import { Router } from 'express';
import { getOrderBook, parseOrderBook, getMidPrice, getLastTrades } from '../services/clobApi.js';

const router = Router();

// GET /api/orderbook/:tokenId
router.get('/:tokenId', async (req, res) => {
  try {
    const raw = await getOrderBook(req.params.tokenId);
    const book = parseOrderBook(raw);
    res.json(book);
  } catch (err) {
    console.error('[/api/orderbook]', err.message);
    res.status(502).json({ error: 'Error consultando CLOB API', detail: err.message });
  }
});

// GET /api/orderbook/:tokenId/midprice
router.get('/:tokenId/midprice', async (req, res) => {
  try {
    const mid = await getMidPrice(req.params.tokenId);
    res.json({ mid });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// GET /api/orderbook/:tokenId/trades?limit=20
router.get('/:tokenId/trades', async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const trades = await getLastTrades(req.params.tokenId, parseInt(limit));
    res.json({ trades });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

export default router;
