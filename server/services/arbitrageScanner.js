/**
 * Scanner de arbitraje / scalping en marcos de 5-15 min.
 *
 * Detecta dos tipos de oportunidades:
 * 1. OVERROUND_ARBITRAGE: sum(prices) > 1 — el mercado está "cargado" más
 *    de lo que debería. Teóricamente, comprar todos los outcomes garantiza profit.
 * 2. SPREAD_SCALP: spread > umbral en el order book — oportunidad de market-making.
 */
import { getMarkets, normalizeMarket } from './gammaApi.js';
import { getOrderBook, parseOrderBook } from './clobApi.js';
import { broadcast } from '../index.js';

const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL_MS ?? '15000');
const OVERROUND_THRESHOLD = 0.05; // % mínimo de overround para alertar
const SPREAD_THRESHOLD = 0.008;   // spread mínimo (0.8¢) para scalp
const MAX_MARKETS_TO_SCAN = 20;   // limitar llamadas API

let scannerInterval = null;
const opportunityHistory = [];

export function startArbitrageScanner() {
  console.log(`[ArbitrageScanner] Iniciando scan cada ${POLL_INTERVAL / 1000}s`);
  runScan(); // primera ejecución inmediata
  scannerInterval = setInterval(runScan, POLL_INTERVAL);
}

export function stopArbitrageScanner() {
  if (scannerInterval) clearInterval(scannerInterval);
}

export function getOpportunityHistory() {
  return opportunityHistory.slice(-100); // últimas 100
}

async function runScan() {
  try {
    const raw = await getMarkets({ active: true, limit: MAX_MARKETS_TO_SCAN, order: 'volume24hr' });
    const markets = raw.map(normalizeMarket);

    const opportunities = [];

    for (const market of markets) {
      // --- Tipo 1: Overround arbitrage (solo con datos Gamma API) ---
      if (market.overround > OVERROUND_THRESHOLD) {
        const profit = calculateArbitrageProfit(market.tokens);
        opportunities.push({
          type: 'OVERROUND_ARBITRAGE',
          marketId: market.id,
          question: market.question,
          overround: market.overround,
          priceSum: market.priceSum,
          estimatedProfit: profit,
          tokens: market.tokens,
          detectedAt: Date.now(),
        });
      }

      // --- Tipo 2: Spread scalping (datos directos de Gamma API) ---
      if (market.spread >= SPREAD_THRESHOLD && market.bestBid > 0 && market.bestAsk > 0) {
        const mid = (market.bestBid + market.bestAsk) / 2;
        const scalpProfit = mid > 0 ? ((market.spread / mid) * 100).toFixed(2) : 0;
        opportunities.push({
          type: 'SPREAD_SCALP',
          marketId: market.id,
          question: market.question,
          bestBid: market.bestBid,
          bestAsk: market.bestAsk,
          spread: market.spread,
          midpoint: mid,
          scalpProfitPct: parseFloat(scalpProfit),
          detectedAt: Date.now(),
        });
      }
    }

    if (opportunities.length > 0) {
      opportunityHistory.push(...opportunities);
      broadcast('ARBITRAGE_UPDATE', { opportunities, scannedAt: Date.now() });
      console.log(`[ArbitrageScanner] ${opportunities.length} oportunidades detectadas`);
    } else {
      broadcast('SCAN_COMPLETE', { scannedMarkets: markets.length, opportunities: 0, ts: Date.now() });
    }

    // También emitir los top mercados actualizados
    const topMarkets = markets
      .sort((a, b) => b.volume24hr - a.volume24hr)
      .slice(0, 10);
    broadcast('MARKETS_UPDATE', { markets: topMarkets, ts: Date.now() });

  } catch (err) {
    console.error('[ArbitrageScanner] Error en scan:', err.message);
  }
}

/**
 * Calcula el profit teórico de un arbitraje de overround.
 * Fórmula: profit% = (1 - 1/sum(prices)) * 100
 */
function calculateArbitrageProfit(tokens) {
  const priceSum = tokens.reduce((s, t) => s + t.price, 0);
  if (priceSum <= 0) return 0;
  return parseFloat(((1 - 1 / priceSum) * 100).toFixed(4));
}

/**
 * Escanea spreads del CLOB para detectar oportunidades de scalping.
 */
async function scanSpreads(market) {
  const opportunities = [];

  // Intentamos con los clobTokenIds si la API los provee
  // (en la Gamma API el campo puede llamarse clobTokenIds o tokenIds)
  const tokenIds = market.clobTokenIds ?? [];
  if (!tokenIds.length) return [];

  for (const tokenId of tokenIds.slice(0, 2)) {
    try {
      const rawBook = await getOrderBook(tokenId);
      const book = parseOrderBook(rawBook);

      if (book.spread >= SPREAD_THRESHOLD && book.bestBid > 0) {
        const scalpProfit = ((book.spread / book.midpoint) * 100).toFixed(2);
        opportunities.push({
          type: 'SPREAD_SCALP',
          marketId: market.id,
          tokenId,
          question: market.question,
          bestBid: book.bestBid,
          bestAsk: book.bestAsk,
          spread: book.spread,
          midpoint: book.midpoint,
          scalpProfitPct: parseFloat(scalpProfit),
          bids: book.bids.slice(0, 3),
          asks: book.asks.slice(0, 3),
          detectedAt: Date.now(),
        });
      }
    } catch (_) {
      // Silenciar errores por token individual
    }
  }

  return opportunities;
}
