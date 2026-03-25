/**
 * Wrapper sobre la Gamma API pública de Polymarket.
 * Docs: https://docs.polymarket.com/#gamma-markets-api
 */
import axios from 'axios';

const client = axios.create({
  baseURL: process.env.GAMMA_API_URL || 'https://gamma-api.polymarket.com',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Obtiene mercados activos.
 * @param {Object} params - Filtros opcionales
 * @param {boolean} params.active - Solo mercados activos (default true)
 * @param {boolean} params.closed - Incluir cerrados
 * @param {string}  params.tag - Etiqueta ('crypto', 'politics', etc.)
 * @param {number}  params.limit - Máximo de resultados (default 50)
 * @param {number}  params.offset - Paginación
 * @param {string}  params.order - Campo de ordenación ('volume', 'startDate', etc.)
 * @param {string}  params.ascending - Dirección ('true'/'false')
 */
export async function getMarkets({
  active = true,
  closed = false,
  tag,
  limit = 50,
  offset = 0,
  order = 'volume24hr',
  ascending = false,
} = {}) {
  const params = { active, closed, limit, offset, order, ascending };
  if (tag) params.tag = tag;

  const { data } = await client.get('/markets', { params });
  return data; // array de objetos Market
}

/**
 * Obtiene un mercado por su condition_id o slug.
 */
export async function getMarketById(id) {
  const { data } = await client.get(`/markets/${id}`);
  return data;
}

/**
 * Busca mercados por texto libre.
 * La Gamma API no tiene búsqueda nativa, traemos un lote grande y filtramos.
 */
export async function searchMarkets(query, limit = 30) {
  const { data } = await client.get('/markets', {
    params: { active: true, limit: 500, order: 'volume24hr', ascending: false },
  });
  const q = query.toLowerCase();
  const matches = data.filter(
    (m) =>
      m.question?.toLowerCase().includes(q) ||
      m.slug?.toLowerCase().includes(q)
  );
  return matches.slice(0, limit);
}

/**
 * Normaliza un mercado raw de la API al modelo interno.
 * Calcula la probabilidad implícita a partir del midpoint price.
 */
export function normalizeMarket(raw) {
  const outcomes = typeof raw.outcomes === 'string'
    ? JSON.parse(raw.outcomes)
    : (raw.outcomes ?? []);
  const outcomePrices = raw.outcomePrices
    ? (typeof raw.outcomePrices === 'string' ? JSON.parse(raw.outcomePrices) : raw.outcomePrices)
    : outcomes.map(() => 0);

  const tokens = outcomes.map((outcome, i) => ({
    outcome,
    price: parseFloat(outcomePrices[i] ?? 0),
    impliedProbability: parseFloat(outcomePrices[i] ?? 0) * 100, // 0-100 %
  }));

  // Suma de precios — si difiere de 1, hay potencial de arbitraje
  const priceSum = tokens.reduce((s, t) => s + t.price, 0);
  const overround = ((priceSum - 1) * 100).toFixed(2); // en %

  return {
    id: raw.id,
    conditionId: raw.conditionId,
    question: raw.question,
    slug: raw.slug,
    description: raw.description,
    volume: parseFloat(raw.volume ?? 0),
    volume24hr: parseFloat(raw.volume24hr ?? 0),
    liquidity: parseFloat(raw.liquidity ?? 0),
    startDate: raw.startDate,
    endDate: raw.endDate,
    active: raw.active,
    closed: raw.closed,
    tokens,
    priceSum,
    overround: parseFloat(overround),
    tags: raw.tags ?? [],
    clobTokenIds: raw.clobTokenIds
      ? (typeof raw.clobTokenIds === 'string' ? JSON.parse(raw.clobTokenIds) : raw.clobTokenIds)
      : [],
    bestBid: parseFloat(raw.bestBid ?? 0),
    bestAsk: parseFloat(raw.bestAsk ?? 0),
    spread: parseFloat(raw.spread ?? 0),
    oneDayPriceChange: parseFloat(raw.oneDayPriceChange ?? 0),
  };
}
