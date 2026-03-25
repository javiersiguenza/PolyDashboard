/**
 * Motor de Auto-Trading para oportunidades de arbitraje.
 * Detecta y ejecuta automáticamente cuando se cumplen las condiciones.
 */
import { createSmartOrder, executeOrderManual } from './orderExecutor.js';
import { getAvailableBalance, getCapitalState, validateOrderCapital } from './capitalManager.js';
import { broadcast } from '../index.js';

// Configuración del auto-trader
let autoTradeConfig = {
  enabled: false,
  minProfitPct: 2.0, // % mínimo de profit estimado para ejecutar
  maxTradesPerScan: 3, // máximo de trades por ciclo
  capitalPerTrade: 100, // USDC por trade (si es 0, usa % del balance)
  capitalPerTradePct: 0, // % del balance disponible (0 = usa monto fijo)
  onlySimulation: true, // true = solo ejecuta en modo simulación
  tradeOverround: true, // ejecutar arbitraje de overround
  tradeSpread: false, // ejecutar scalping de spread
};

const executedOpportunities = new Set(); // prevenir duplicados

/**
 * Inicializa el auto-trader con configuración personalizada.
 */
export function initAutoTrader(config = {}) {
  autoTradeConfig = { ...autoTradeConfig, ...config };
  console.log('[AutoTrader] Configuración:', autoTradeConfig);
}

/**
 * Obtiene la configuración actual.
 */
export function getAutoTradeConfig() {
  return { ...autoTradeConfig };
}

/**
 * Actualiza la configuración del auto-trader.
 */
export function updateAutoTradeConfig(updates) {
  autoTradeConfig = { ...autoTradeConfig, ...updates };
  broadcast('AUTOTRADE_CONFIG_UPDATE', autoTradeConfig);
  console.log('[AutoTrader] Configuración actualizada:', updates);
  return autoTradeConfig;
}

/**
 * Activa o desactiva el auto-trading.
 */
export function setAutoTradeEnabled(enabled) {
  autoTradeConfig.enabled = enabled;
  broadcast('AUTOTRADE_CONFIG_UPDATE', autoTradeConfig);
  console.log(`[AutoTrader] ${enabled ? 'Activado' : 'Desactivado'}`);
  return enabled;
}

/**
 * Procesa oportunidades de arbitraje y ejecuta trades si aplica.
 */
export async function processArbitrageOpportunities(opportunities) {
  if (!autoTradeConfig.enabled) {
    return { executed: 0, reason: 'Auto-trade desactivado' };
  }
  
  const capitalState = getCapitalState();
  
  // Verificar si solo queremos simular
  if (autoTradeConfig.onlySimulation && capitalState.mode !== 'SIMULATION') {
    return { executed: 0, reason: 'Auto-trade solo activo en modo simulación' };
  }
  
  // Filtrar oportunidades válidas
  const validOpportunities = opportunities.filter(opp => {
    // Verificar tipo de oportunidad
    if (opp.type === 'OVERROUND_ARBITRAGE' && !autoTradeConfig.tradeOverround) return false;
    if (opp.type === 'SPREAD_SCALP' && !autoTradeConfig.tradeSpread) return false;
    
    // Verificar profit mínimo
    const profit = opp.type === 'OVERROUND_ARBITRAGE' 
      ? opp.estimatedProfit 
      : opp.scalpProfitPct;
    if (profit < autoTradeConfig.minProfitPct) return false;
    
    // Evitar duplicados recientes (últimos 5 minutos)
    const oppKey = `${opp.marketId}_${opp.type}_${Math.floor(opp.detectedAt / 300000)}`;
    if (executedOpportunities.has(oppKey)) return false;
    
    return true;
  });
  
  if (validOpportunities.length === 0) {
    return { executed: 0, reason: 'Sin oportunidades válidas' };
  }
  
  // Ordenar por profit (descendente)
  validOpportunities.sort((a, b) => {
    const profitA = a.type === 'OVERROUND_ARBITRAGE' ? a.estimatedProfit : a.scalpProfitPct;
    const profitB = b.type === 'OVERROUND_ARBITRAGE' ? b.estimatedProfit : b.scalpProfitPct;
    return profitB - profitA;
  });
  
  // Ejecutar hasta maxTradesPerScan
  const toExecute = validOpportunities.slice(0, autoTradeConfig.maxTradesPerScan);
  const results = [];
  
  for (const opp of toExecute) {
    try {
      const result = await executeArbitrageOpportunity(opp);
      results.push(result);
      
      // Marcar como ejecutada
      const oppKey = `${opp.marketId}_${opp.type}_${Math.floor(opp.detectedAt / 300000)}`;
      executedOpportunities.add(oppKey);
      
      // Limpiar set cada 10 minutos
      if (executedOpportunities.size > 100) {
        executedOpportunities.clear();
      }
    } catch (err) {
      console.error('[AutoTrader] Error ejecutando oportunidad:', err.message);
      results.push({ success: false, error: err.message, opportunity: opp });
    }
  }
  
  const executed = results.filter(r => r.success).length;
  
  if (executed > 0) {
    broadcast('AUTOTRADE_EXECUTED', { executed, results });
    console.log(`[AutoTrader] ${executed} trades ejecutados automáticamente`);
  }
  
  return { executed, results };
}

/**
 * Ejecuta una oportunidad de arbitraje específica.
 */
async function executeArbitrageOpportunity(opportunity) {
  const capitalState = getCapitalState();
  
  // Calcular monto a invertir
  let tradeAmount;
  if (autoTradeConfig.capitalPerTradePct > 0) {
    const available = getAvailableBalance();
    tradeAmount = available * (autoTradeConfig.capitalPerTradePct / 100);
  } else {
    tradeAmount = autoTradeConfig.capitalPerTrade;
  }
  
  // Validar capital
  const validation = validateOrderCapital(tradeAmount);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }
  
  console.log(`[AutoTrader] Ejecutando ${opportunity.type} en ${opportunity.question.substring(0, 50)}...`);
  console.log(`[AutoTrader] Profit estimado: ${opportunity.estimatedProfit || opportunity.scalpProfitPct}% | Monto: $${tradeAmount}`);
  
  if (opportunity.type === 'OVERROUND_ARBITRAGE') {
    return executeOverroundArbitrage(opportunity, tradeAmount);
  } else {
    return executeSpreadScalp(opportunity, tradeAmount);
  }
}

/**
 * Ejecuta un arbitraje de overround (comprar todos los outcomes).
 */
async function executeOverroundArbitrage(opportunity, totalAmount) {
  const orders = [];
  
  // Distribuir capital proporcionalmente entre outcomes
  const tokens = opportunity.tokens || [];
  if (tokens.length === 0) {
    throw new Error('No hay tokens disponibles para arbitraje');
  }
  
  // La API de Polymarket no expone tokenIds directamente en Gamma,
  // así que usamos una estrategia simplificada: compramos el outcome YES
  // Este es un ejemplo - en producción necesitarías los tokenIds exactos
  
  try {
    const order = await createSmartOrder({
      marketId: opportunity.marketId,
      tokenId: opportunity.marketId, // En prod, usar el tokenId real
      side: 'YES',
      action: 'BUY',
      amount: totalAmount,
      autoExecute: true,
      marketQuestion: opportunity.question,
    });
    
    orders.push(order);
    
    console.log(`[AutoTrader] ✓ Orden de arbitraje creada: ${order.id}`);
    
    return {
      success: true,
      opportunity,
      orders,
      totalAmount,
      estimatedProfit: opportunity.estimatedProfit,
    };
  } catch (err) {
    console.error('[AutoTrader] Error creando orden de arbitraje:', err.message);
    throw err;
  }
}

/**
 * Ejecuta un scalp de spread (comprar en bid, vender en ask).
 */
async function executeSpreadScalp(opportunity, amount) {
  try {
    // Comprar en el Best Bid
    const buyOrder = await createSmartOrder({
      marketId: opportunity.marketId,
      tokenId: opportunity.tokenId || opportunity.marketId,
      side: 'YES',
      action: 'BUY',
      amount: amount,
      limitPrice: opportunity.bestBid,
      autoExecute: false, // esperar ejecución
      marketQuestion: opportunity.question,
    });
    
    console.log(`[AutoTrader] ✓ Orden de scalping creada: ${buyOrder.id} @ ${opportunity.bestBid}`);
    
    // En un sistema real, aquí programaríamos la venta en el Ask
    // Por ahora solo registramos la compra
    
    return {
      success: true,
      opportunity,
      orders: [buyOrder],
      totalAmount: amount,
      estimatedProfit: opportunity.scalpProfitPct,
    };
  } catch (err) {
    console.error('[AutoTrader] Error creando orden de scalping:', err.message);
    throw err;
  }
}

/**
 * Detiene todas las operaciones automáticas.
 */
export function stopAutoTrader() {
  autoTradeConfig.enabled = false;
  executedOpportunities.clear();
  broadcast('AUTOTRADE_STOPPED', { timestamp: Date.now() });
  console.log('[AutoTrader] Detenido');
}

/**
 * Obtiene estadísticas del auto-trader.
 */
export function getAutoTraderStats() {
  return {
    enabled: autoTradeConfig.enabled,
    config: autoTradeConfig,
    executedCount: executedOpportunities.size,
  };
}
