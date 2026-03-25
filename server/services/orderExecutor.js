/**
 * Motor de ejecución de órdenes con lógica inteligente.
 * - Smart Entry: coloca límit orders en Best Bid en lugar de market orders
 * - Gestión del ciclo de vida de órdenes (PENDING -> EXECUTED/CANCELLED)
 * - Soporte para EIP-712 signatures para CLOB de Polymarket
 */
import { getOrderBook, parseOrderBook } from './clobApi.js';
import { 
  allocateCapital, 
  executeOrder, 
  releaseCapital, 
  getCapitalState,
  addVirtualFunds,
  closePosition as closePositionCapital
} from './capitalManager.js';
import { signTypedData, getWallet } from './polygonWallet.js';
import { broadcast } from '../index.js';
import axios from 'axios';

// Almacén de órdenes en memoria
const orders = new Map();
let orderIdCounter = Date.now();

/**
 * Obtiene todas las órdenes.
 */
export function getAllOrders() {
  return Array.from(orders.values());
}

/**
 * Obtiene una orden por ID.
 */
export function getOrder(orderId) {
  return orders.get(orderId);
}

/**
 * Crea una nueva orden con Smart Entry.
 * - Si action = BUY: coloca el límite en el Best Bid (para ahorrar spread)
 * - Si action = SELL: coloca el límite en el Best Ask
 */
export async function createSmartOrder({
  marketId,
  tokenId,
  side, // 'YES' | 'NO'
  action, // 'BUY' | 'SELL'
  amount, // cantidad en USDC
  limitPrice = null, // opcional, si no se provee usa Best Bid/Ask
  autoExecute = false,
  marketQuestion = null, // nombre del mercado (opcional)
}) {
  const orderId = `order_${orderIdCounter++}`;
  
  // Obtener el order book para determinar Best Bid/Ask
  let calculatedPrice = limitPrice;
  if (!calculatedPrice) {
    try {
      const rawBook = await getOrderBook(tokenId);
      const book = parseOrderBook(rawBook);
      
      if (action === 'BUY') {
        // Colocar en Best Bid (el precio más alto de compra)
        calculatedPrice = book.bestBid > 0 ? book.bestBid : book.midpoint * 0.98;
      } else {
        // Colocar en Best Ask (el precio más bajo de venta)
        calculatedPrice = book.bestAsk > 0 ? book.bestAsk : book.midpoint * 1.02;
      }
      
      console.log(`[OrderExecutor] Smart Entry: ${action} @ ${calculatedPrice.toFixed(4)} (Best ${action === 'BUY' ? 'Bid' : 'Ask'})`);
    } catch (err) {
      console.error('[OrderExecutor] Error obteniendo order book, usando precio por defecto:', err.message);
      calculatedPrice = 0.5; // fallback
    }
  }
  
  // Reservar capital
  try {
    allocateCapital(orderId, amount);
  } catch (err) {
    throw new Error(`No se pudo crear la orden: ${err.message}`);
  }
  
  const order = {
    id: orderId,
    marketId,
    marketQuestion: marketQuestion || marketId, // usar question o fallback a ID
    tokenId,
    side,
    action,
    amount,
    limitPrice: calculatedPrice,
    shares: amount / calculatedPrice,
    status: getCapitalState().mode === 'SIMULATION' ? 'PENDING_SIM' : 'PENDING_REAL',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    autoExecute,
    executedAt: null,
    executedPrice: null,
    pnl: 0,
  };
  
  orders.set(orderId, order);
  broadcast('ORDER_CREATED', order);
  
  console.log(`[OrderExecutor] Orden creada: ${orderId} | ${action} ${side} @ ${calculatedPrice.toFixed(4)} x $${amount}`);
  
  return order;
}

/**
 * Cancela una orden pendiente y libera el capital.
 */
export function cancelOrder(orderId) {
  const order = orders.get(orderId);
  if (!order) {
    throw new Error(`Orden ${orderId} no encontrada`);
  }
  
  if (!['PENDING_SIM', 'PENDING_REAL'].includes(order.status)) {
    throw new Error(`No se puede cancelar una orden con estado ${order.status}`);
  }
  
  order.status = 'CANCELLED';
  order.updatedAt = Date.now();
  
  releaseCapital(orderId);
  broadcast('ORDER_CANCELLED', order);
  
  console.log(`[OrderExecutor] Orden cancelada: ${orderId}`);
  return order;
}

/**
 * Ejecuta una orden manualmente.
 */
export function executeOrderManual(orderId, executedPrice = null) {
  const order = orders.get(orderId);
  if (!order) {
    throw new Error(`Orden ${orderId} no encontrada`);
  }
  
  if (!['PENDING_SIM', 'PENDING_REAL'].includes(order.status)) {
    throw new Error(`Orden ${orderId} ya fue ejecutada o cancelada`);
  }
  
  const price = executedPrice || order.limitPrice;
  const capitalState = getCapitalState();
  
  // Ejecutar la orden en el sistema de capital
  executeOrder(orderId, order.amount, 0);
  
  order.status = capitalState.mode === 'SIMULATION' ? 'EXECUTED_SIM' : 'EXECUTED_REAL';
  order.executedAt = Date.now();
  order.executedPrice = price;
  order.updatedAt = Date.now();
  
  broadcast('ORDER_EXECUTED', order);
  
  console.log(`[OrderExecutor] Orden ejecutada: ${orderId} @ ${price.toFixed(4)}`);
  return order;
}

/**
 * Listener que monitorea órdenes pendientes y las ejecuta cuando el precio es favorable.
 * Se ejecuta cada N segundos.
 */
export function startOrderListener(intervalMs = 5000) {
  console.log(`[OrderExecutor] Listener iniciado (cada ${intervalMs / 1000}s)`);
  
  const checkOrders = async () => {
    const pending = Array.from(orders.values()).filter(o => 
      o.status === 'PENDING_SIM' || o.status === 'PENDING_REAL'
    );
    
    for (const order of pending) {
      try {
        // SIMULACIÓN: auto-ejecutar después de 10-30 segundos (simula fill)
        if (order.status === 'PENDING_SIM') {
          const orderAge = Date.now() - order.createdAt;
          const simFillTime = 15000 + Math.random() * 15000; // 15-30 segundos
          
          if (orderAge >= simFillTime) {
            // Simular ejecución al precio límite con pequeña variación
            const slippage = (Math.random() - 0.5) * 0.01; // ±0.5% de slippage
            const executedPrice = order.limitPrice * (1 + slippage);
            
            executeOrderManual(order.id, executedPrice);
            console.log(`[OrderExecutor] ✓ Orden simulada ejecutada: ${order.id} @ ${executedPrice.toFixed(4)} (edad: ${(orderAge/1000).toFixed(1)}s)`);
          }
          continue; // Skip real API check for simulation orders
        }
        
        // REAL: consultar CLOB API para órdenes reales
        if (order.status === 'PENDING_REAL') {
          // Obtener precio actual del mercado
          const rawBook = await getOrderBook(order.tokenId);
          const book = parseOrderBook(rawBook);
          const currentPrice = book.midpoint;
          
          // Lógica de ejecución:
          // - BUY: ejecutar si el precio actual <= limitPrice
          // - SELL: ejecutar si el precio actual >= limitPrice
          const shouldExecute = order.action === 'BUY' 
            ? currentPrice <= order.limitPrice
            : currentPrice >= order.limitPrice;
          
          if (shouldExecute) {
            executeOrderManual(order.id, currentPrice);
            console.log(`[OrderExecutor] ✓ Orden real auto-ejecutada: ${order.id} (trigger: ${currentPrice.toFixed(4)} vs ${order.limitPrice.toFixed(4)})`);
          }
        }
      } catch (err) {
        console.error(`[OrderExecutor] Error monitoreando orden ${order.id}:`, err.message);
      }
    }
  };
  
  // Primera ejecución inmediata
  checkOrders();
  
  // Repetir cada intervalMs
  return setInterval(checkOrders, intervalMs);
}

/**
 * Cierra una posición abierta y calcula P&L.
 */
export function closePosition(orderId, closePrice = null) {
  const order = orders.get(orderId);
  if (!order) {
    throw new Error(`Orden ${orderId} no encontrada`);
  }
  
  if (!order.status.startsWith('EXECUTED')) {
    throw new Error(`Orden ${orderId} no está ejecutada`);
  }
  
  const price = closePrice || order.limitPrice;
  
  // Calcular P&L
  let pnl = 0;
  if (order.action === 'BUY') {
    // Compramos a executedPrice, vendemos a closePrice
    const buyValue = order.shares * order.executedPrice;
    const sellValue = order.shares * price;
    pnl = sellValue - buyValue;
  } else {
    // Vendimos a executedPrice, compramos a closePrice
    const sellValue = order.shares * order.executedPrice;
    const buyValue = order.shares * price;
    pnl = sellValue - buyValue;
  }
  
  order.status = 'CLOSED';
  order.closePrice = price;
  order.pnl = pnl;
  order.closedAt = Date.now();
  order.updatedAt = Date.now();
  
  // Registrar en el capital manager
  const capitalState = getCapitalState();
  if (capitalState.mode === 'SIMULATION') {
    // Devolver el capital invertido + P&L
    addVirtualFunds(order.amount + pnl);
    // Registrar en el historial
    closePositionCapital(orderId, pnl);
  }
  
  broadcast('POSITION_CLOSED', order);
  
  console.log(`[OrderExecutor] Posición cerrada: ${orderId} | P&L: $${pnl.toFixed(2)}`);
  return order;
}

/**
 * Crea y envía una orden real al CLOB de Polymarket usando EIP-712.
 * NOTA: Implementación básica, requiere ajustes según la especificación exacta del CLOB.
 */
export async function submitRealOrder(order) {
  const wallet = getWallet();
  if (!wallet) {
    throw new Error('No hay wallet configurada. Necesitas PRIVATE_KEY en .env');
  }
  
  // Domain para EIP-712 (ejemplo, verificar con docs oficiales)
  const domain = {
    name: 'Polymarket CTF Exchange',
    version: '1',
    chainId: 137, // Polygon
    verifyingContract: process.env.CLOB_CONTRACT_ADDRESS || '0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E',
  };
  
  // Types para la orden
  const types = {
    Order: [
      { name: 'salt', type: 'uint256' },
      { name: 'maker', type: 'address' },
      { name: 'signer', type: 'address' },
      { name: 'taker', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
      { name: 'makerAmount', type: 'uint256' },
      { name: 'takerAmount', type: 'uint256' },
      { name: 'side', type: 'uint8' },
      { name: 'expiration', type: 'uint256' },
      { name: 'nonce', type: 'uint256' },
      { name: 'feeRateBps', type: 'uint256' },
      { name: 'signatureType', type: 'uint8' },
    ],
  };
  
  // Valor de la orden
  const value = {
    salt: Math.floor(Math.random() * 1000000),
    maker: wallet.address,
    signer: wallet.address,
    taker: '0x0000000000000000000000000000000000000000',
    tokenId: order.tokenId,
    makerAmount: Math.floor(order.shares * 1e6), // USDC tiene 6 decimales
    takerAmount: Math.floor(order.amount * 1e6),
    side: order.action === 'BUY' ? 0 : 1,
    expiration: Math.floor(Date.now() / 1000) + 86400, // 24h
    nonce: Date.now(),
    feeRateBps: 0,
    signatureType: 0,
  };
  
  // Firmar
  const signature = await signTypedData(domain, types, value);
  
  // Enviar a la CLOB API
  const clobUrl = process.env.CLOB_API_URL || 'https://clob.polymarket.com';
  const response = await axios.post(`${clobUrl}/order`, {
    ...value,
    signature,
  });
  
  console.log(`[OrderExecutor] Orden real enviada al CLOB: ${order.id}`);
  return response.data;
}

/**
 * Elimina órdenes antiguas de la memoria.
 */
export function cleanupOldOrders(maxAge = 86400000) {
  const now = Date.now();
  let cleaned = 0;
  
  for (const [id, order] of orders.entries()) {
    if (order.status === 'CLOSED' || order.status === 'CANCELLED') {
      if (now - order.updatedAt > maxAge) {
        orders.delete(id);
        cleaned++;
      }
    }
  }
  
  if (cleaned > 0) {
    console.log(`[OrderExecutor] ${cleaned} órdenes antiguas eliminadas`);
  }
  
  return cleaned;
}
