import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

export const marketsApi = {
  getAll: (params = {}) => api.get('/markets', { params }).then((r) => r.data),
  getById: (id) => api.get(`/markets/${id}`).then((r) => r.data),
  search: (query) => api.get('/markets', { params: { query } }).then((r) => r.data),
};

export const orderbookApi = {
  get: (tokenId) => api.get(`/orderbook/${tokenId}`).then((r) => r.data),
  midprice: (tokenId) => api.get(`/orderbook/${tokenId}/midprice`).then((r) => r.data),
  trades: (tokenId, limit = 20) =>
    api.get(`/orderbook/${tokenId}/trades`, { params: { limit } }).then((r) => r.data),
};

export const arbitrageApi = {
  history: (limit = 50) =>
    api.get('/arbitrage/history', { params: { limit } }).then((r) => r.data),
};
