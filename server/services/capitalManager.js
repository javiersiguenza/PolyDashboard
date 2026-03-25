/**
 * Sistema de gestión de capital para Polymarket.
 * Maneja tanto fondos virtuales (simulación) como reales (Polygon USDC).
 */
import { getUSDCBalance } from './polygonWallet.js';
import { broadcast } from '../index.js';

// Estado de capital en memoria
let capitalState = {
  mode: 'SIMULATION', // SIMULATION | REAL
  virtualBalance: 1000.0, // Balance inicial simulado
  realBalance: 0.0, // Balance real en USDC (Polygon)
  allocatedCapital: {}, // { orderId: amount }
  positionSizes: [], // historial de posiciones
  maxPositionSizePct: 5, // % máximo del capital por operación
};

/**
 * Inicializa el gestor de capital.
 */
export function initCapitalManager(config = {}) {
  capitalState.mode = config.mode || 'SIMULATION';
  capitalState.virtualBalance = config.initialVirtualBalance || 1000.0;
  capitalState.maxPositionSizePct = config.maxPositionSizePct || 5;
  
  console.log(`[CapitalManager] Iniciado en modo ${capitalState.mode}`);
  console.log(`[CapitalManager] Balance virtual inicial: $${capitalState.virtualBalance}`);
  
  return capitalState;
}

/**
 * Obtiene el estado actual del capital.
 */
export function getCapitalState() {
  return {
    ...capitalState,
    availableBalance: getAvailableBalance(),
    allocatedAmount: getTotalAllocated(),
  };
}

/**
 * Obtiene el balance disponible según el modo.
 */
export function getAvailableBalance() {
  const total = capitalState.mode === 'SIMULATION' 
    ? capitalState.virtualBalance 
    : capitalState.realBalance;
  
  const allocated = getTotalAllocated();
  return Math.max(0, total - allocated);
}

/**
 * Obtiene el total de capital asignado a órdenes activas.
 */
export function getTotalAllocated() {
  return Object.values(capitalState.allocatedCapital).reduce((sum, amt) => sum + amt, 0);
}

/**
 * Actualiza el balance real desde Polygon.
 */
export async function updateRealBalance(walletAddress) {
  try {
    const balance = await getUSDCBalance(walletAddress);
    capitalState.realBalance = parseFloat(balance);
    broadcast('CAPITAL_UPDATE', getCapitalState());
    console.log(`[CapitalManager] Balance real actualizado: $${capitalState.realBalance}`);
    return capitalState.realBalance;
  } catch (err) {
    console.error('[CapitalManager] Error al actualizar balance real:', err.message);
    throw err;
  }
}

/**
 * Añade fondos virtuales (solo en modo simulación).
 */
export function addVirtualFunds(amount) {
  if (capitalState.mode !== 'SIMULATION') {
    throw new Error('Solo se pueden añadir fondos virtuales en modo SIMULATION');
  }
  
  capitalState.virtualBalance += amount;
  broadcast('CAPITAL_UPDATE', getCapitalState());
  console.log(`[CapitalManager] +$${amount} añadidos. Nuevo balance: $${capitalState.virtualBalance}`);
  return capitalState.virtualBalance;
}

/**
 * Resetea el balance virtual al valor inicial.
 */
export function resetVirtualBalance(amount = 1000) {
  if (capitalState.mode !== 'SIMULATION') {
    throw new Error('Solo se puede resetear balance virtual en modo SIMULATION');
  }
  
  capitalState.virtualBalance = amount;
  capitalState.allocatedCapital = {};
  capitalState.positionSizes = [];
  broadcast('CAPITAL_UPDATE', getCapitalState());
  console.log(`[CapitalManager] Balance virtual reseteado a $${amount}`);
  return amount;
}

/**
 * Cambia el modo de operación (SIMULATION <-> REAL).
 */
export function setMode(mode, walletAddress = null) {
  if (!['SIMULATION', 'REAL'].includes(mode)) {
    throw new Error('Modo inválido. Usa SIMULATION o REAL');
  }
  
  const oldMode = capitalState.mode;
  capitalState.mode = mode;
  
  // Si cambiamos a REAL, actualizar balance
  if (mode === 'REAL' && walletAddress) {
    updateRealBalance(walletAddress).catch(console.error);
  }
  
  broadcast('CAPITAL_UPDATE', getCapitalState());
  console.log(`[CapitalManager] Modo cambiado: ${oldMode} -> ${mode}`);
}

/**
 * Valida si una orden puede ser ejecutada según el capital disponible.
 */
export function validateOrderCapital(orderAmount) {
  const available = getAvailableBalance();
  const maxAllowed = (capitalState.mode === 'SIMULATION' 
    ? capitalState.virtualBalance 
    : capitalState.realBalance) * (capitalState.maxPositionSizePct / 100);
  
  if (orderAmount <= 0) {
    return { valid: false, reason: 'Monto debe ser mayor a 0' };
  }
  
  if (orderAmount > available) {
    return { 
      valid: false, 
      reason: `Capital insuficiente. Disponible: $${available.toFixed(2)}` 
    };
  }
  
  if (orderAmount > maxAllowed) {
    return { 
      valid: false, 
      reason: `Excede límite por posición (${capitalState.maxPositionSizePct}%): $${maxAllowed.toFixed(2)}` 
    };
  }
  
  return { valid: true };
}

/**
 * Reserva capital para una orden pendiente.
 */
export function allocateCapital(orderId, amount) {
  const validation = validateOrderCapital(amount);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }
  
  capitalState.allocatedCapital[orderId] = amount;
  capitalState.positionSizes.push({
    orderId,
    amount,
    timestamp: Date.now(),
    status: 'ALLOCATED',
  });
  
  broadcast('CAPITAL_UPDATE', getCapitalState());
  console.log(`[CapitalManager] Capital reservado: $${amount} para orden ${orderId}`);
  return true;
}

/**
 * Libera capital de una orden cancelada.
 */
export function releaseCapital(orderId) {
  const amount = capitalState.allocatedCapital[orderId];
  if (!amount) return false;
  
  delete capitalState.allocatedCapital[orderId];
  
  // Actualizar historial
  const position = capitalState.positionSizes.find(p => p.orderId === orderId);
  if (position) position.status = 'RELEASED';
  
  broadcast('CAPITAL_UPDATE', getCapitalState());
  console.log(`[CapitalManager] Capital liberado: $${amount} de orden ${orderId}`);
  return true;
}

/**
 * Ejecuta una orden: descuenta del balance y libera la asignación.
 */
export function executeOrder(orderId, executedAmount, profit = 0) {
  const allocatedAmount = capitalState.allocatedCapital[orderId];
  if (!allocatedAmount) {
    throw new Error(`Orden ${orderId} no tiene capital asignado`);
  }
  
  // Descontar del balance correspondiente
  if (capitalState.mode === 'SIMULATION') {
    capitalState.virtualBalance -= executedAmount;
  } else {
    capitalState.realBalance -= executedAmount;
  }
  
  // Liberar la asignación
  delete capitalState.allocatedCapital[orderId];
  
  // Actualizar historial
  const position = capitalState.positionSizes.find(p => p.orderId === orderId);
  if (position) {
    position.status = 'EXECUTED';
    position.executedAmount = executedAmount;
    position.executedAt = Date.now();
  }
  
  broadcast('CAPITAL_UPDATE', getCapitalState());
  console.log(`[CapitalManager] Orden ${orderId} ejecutada: -$${executedAmount}`);
  return getCapitalState();
}

/**
 * Registra el cierre de una posición con P&L.
 */
export function closePosition(orderId, pnl) {
  const position = capitalState.positionSizes.find(p => p.orderId === orderId);
  if (!position) {
    console.warn(`[CapitalManager] Posición ${orderId} no encontrada`);
    return;
  }
  
  // Añadir P&L al balance
  if (capitalState.mode === 'SIMULATION') {
    capitalState.virtualBalance += pnl;
  } else {
    capitalState.realBalance += pnl;
  }
  
  position.status = 'CLOSED';
  position.pnl = pnl;
  position.closedAt = Date.now();
  
  broadcast('CAPITAL_UPDATE', getCapitalState());
  console.log(`[CapitalManager] Posición ${orderId} cerrada. P&L: $${pnl.toFixed(2)}`);
}

/**
 * Actualiza el límite de tamaño de posición.
 */
export function updateMaxPositionSize(percentaje) {
  if (percentaje <= 0 || percentaje > 100) {
    throw new Error('El porcentaje debe estar entre 0 y 100');
  }
  
  capitalState.maxPositionSizePct = percentaje;
  broadcast('CAPITAL_UPDATE', getCapitalState());
  console.log(`[CapitalManager] Tamaño máximo de posición actualizado: ${percentaje}%`);
}

/**
 * Obtiene estadísticas del historial de posiciones.
 */
export function getPositionStats() {
  const executed = capitalState.positionSizes.filter(p => p.status === 'EXECUTED' || p.status === 'CLOSED');
  const closed = capitalState.positionSizes.filter(p => p.status === 'CLOSED');
  
  const totalPnL = closed.reduce((sum, p) => sum + (p.pnl || 0), 0);
  const winningTrades = closed.filter(p => (p.pnl || 0) > 0).length;
  const losingTrades = closed.filter(p => (p.pnl || 0) < 0).length;
  
  return {
    totalTrades: executed.length,
    activeTrades: executed.length - closed.length,
    closedTrades: closed.length,
    totalPnL,
    winRate: closed.length > 0 ? (winningTrades / closed.length * 100).toFixed(2) : 0,
    winningTrades,
    losingTrades,
  };
}
