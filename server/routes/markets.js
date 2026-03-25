import { Router } from 'express';
import { getMarkets, getMarketById, searchMarkets, normalizeMarket } from '../services/gammaApi.js';

const router = Router();

// GET /api/markets?tag=crypto&limit=20&order=volume24hr
router.get('/', async (req, res) => {
  try {
    const { tag, limit = 50, offset = 0, order = 'volume24hr', query } = req.query;

    let raw;
    if (query) {
      raw = await searchMarkets(query, parseInt(limit));
    } else {
      raw = await getMarkets({ active: true, tag, limit: parseInt(limit), offset: parseInt(offset), order });
    }

    const markets = raw.map(normalizeMarket);
    res.json({ markets, total: markets.length });
  } catch (err) {
    console.error('[/api/markets]', err.message);
    res.status(502).json({ error: 'Error consultando Gamma API', detail: err.message });
  }
});

// GET /api/markets/:id
router.get('/:id', async (req, res) => {
  try {
    const raw = await getMarketById(req.params.id);
    res.json(normalizeMarket(raw));
  } catch (err) {
    console.error('[/api/markets/:id]', err.message);
    res.status(502).json({ error: 'Mercado no encontrado', detail: err.message });
  }
});

export default router;
