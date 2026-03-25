import { useState, useEffect, useCallback } from 'react';
import { marketsApi } from '../api/polymarket.js';

export function useMarkets(params = {}) {
  const [markets, setMarkets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await marketsApi.getAll(params);
      setMarkets(data.markets ?? []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(params)]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { markets, loading, error, refetch: fetch, setMarkets };
}
