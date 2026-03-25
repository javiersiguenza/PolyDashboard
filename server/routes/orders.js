/**
 * API Router para ejecución y gestión de órdenes.
 */
import express from 'express';
import {
  createSmartOrder,
  cancelOrder,
  executeOrderManual,
  getAllOrders,
  getOrder,
  closePosition,
  cleanupOldOrders,
} from '../services/orderExecutor.js';

const router = express.Router();

/**
 * GET /api/orders
 * Obtiene todas las órdenes.
 */
router.get('/', (req, res) => {
  try {
    const orders = getAllOrders();
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/orders/:id
 * Obtiene una orden específica.
 */
router.get('/:id', (req, res) => {
  try {
    const order = getOrder(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Orden no encontrada' });
    }
    res.json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/orders/create
 * Crea una nueva orden con Smart Entry.
 * Body: {
 *   marketId: string,
 *   tokenId: string,
 *   side: 'YES' | 'NO',
 *   action: 'BUY' | 'SELL',
 *   amount: number,
 *   limitPrice?: number,
 *   autoExecute?: boolean
 * }
 */
router.post('/create', async (req, res) => {
  try {
    const { marketId, tokenId, side, action, amount, limitPrice, autoExecute } = req.body;
    
    if (!marketId || !tokenId || !side || !action || !amount) {
      return res.status(400).json({ error: 'Faltan parámetros requeridos' });
    }
    
    const order = await createSmartOrder({
      marketId,
      tokenId,
      side,
      action,
      amount,
      limitPrice,
      autoExecute: autoExecute || false,
    });
    
    res.json(order);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/orders/:id/cancel
 * Cancela una orden pendiente.
 */
router.post('/:id/cancel', (req, res) => {
  try {
    const order = cancelOrder(req.params.id);
    res.json(order);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/orders/:id/execute
 * Ejecuta una orden manualmente.
 * Body: { executedPrice?: number }
 */
router.post('/:id/execute', (req, res) => {
  try {
    const { executedPrice } = req.body;
    const order = executeOrderManual(req.params.id, executedPrice);
    res.json(order);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/orders/:id/close
 * Cierra una posición abierta.
 * Body: { closePrice?: number }
 */
router.post('/:id/close', async (req, res) => {
  try {
    const order = getOrder(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Orden no encontrada' });
    }
    
    let { closePrice } = req.body;
    
    // Si no se especifica precio, obtener el precio actual del mercado
    if (!closePrice) {
      try {
        const { getOrderBook, parseOrderBook } = await import('../services/clobApi.js');
        const rawBook = await getOrderBook(order.tokenId);
        const book = parseOrderBook(rawBook);
        
        // Usar el precio del lado opuesto (si compramos, vendemos al bestBid)
        closePrice = order.action === 'BUY' ? book.bestBid : book.bestAsk;
        
        // Fallback al midpoint si no hay bid/ask
        if (!closePrice || closePrice <= 0) {
          closePrice = book.midpoint;
        }
        
        console.log(`[API] Precio de cierre automático para ${order.id}: ${closePrice.toFixed(4)}`);
      } catch (err) {
        console.error('[API] Error obteniendo precio de mercado:', err.message);
        // Fallback al precio de ejecución
        closePrice = order.executedPrice;
      }
    }
    
    const closedOrder = closePosition(req.params.id, closePrice);
    res.json(closedOrder);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/orders/cleanup
 * Limpia órdenes antiguas.
 */
router.post('/cleanup', (req, res) => {
  try {
    const { maxAge = 86400000 } = req.body; // default 24h
    const cleaned = cleanupOldOrders(maxAge);
    res.json({ success: true, cleaned });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
