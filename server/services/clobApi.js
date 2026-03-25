/**
 * Wrapper sobre la CLOB API de Polymarket.
 * Docs: https://docs.polymarket.com/#clob-api
 *
 * La CLOB API maneja el order book on-chain en Polygon.
 */
import axios from 'axios';

const client = axios.create({
  baseURL: process.env.CLOB_API_URL || 'https://clob.polymarket.com',
  timeout: 10000,
});

/**
 * Obtiene el order book para un token específico.
 * @param {string} tokenId - El token_id del outcome (YES o NO)
 */
export async function getOrderBook(tokenId) {
  const { data } = await client.get(`/book`, { params: { token_id: tokenId } });
  return data;
}

/**
 * Obtiene el mid-price actual de un token.
 */
export async function getMidPrice(tokenId) {
  const { data } = await client.get(`/midpoint`, { params: { token_id: tokenId } });
  return parseFloat(data.mid ?? 0);
}

/**
 * Obtiene el spread actual (best ask - best bid).
 */
export async function getSpread(tokenId) {
  const { data } = await client.get(`/spread`, { params: { token_id: tokenId } });
  return parseFloat(data.spread ?? 0);
}

/**
 * Obtiene trades recientes de un mercado.
 */
export async function getLastTrades(tokenId, limit = 20) {
  const { data } = await client.get(`/trades`, {
    params: { token_id: tokenId, limit },
  });
  return data;
}

/**
 * Parsea el order book y calcula niveles de liquidez.
 */
export function parseOrderBook(raw) {
  const bids = (raw.bids ?? [])
    .map((b) => ({ price: parseFloat(b.price), size: parseFloat(b.size) }))
    .sort((a, b) => b.price - a.price) // desc
    .slice(0, 10);

  const asks = (raw.asks ?? [])
    .map((a) => ({ price: parseFloat(a.price), size: parseFloat(a.size) }))
    .sort((a, b) => a.price - b.price) // asc
    .slice(0, 10);

  const bestBid = bids[0]?.price ?? 0;
  const bestAsk = asks[0]?.price ?? 0;
  const spread = bestAsk - bestBid;
  const midpoint = (bestBid + bestAsk) / 2;

  return { bids, asks, bestBid, bestAsk, spread, midpoint };
}
