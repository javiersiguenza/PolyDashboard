import { useState, useEffect } from 'react';
import axios from 'axios';

// Usa ruta relativa para que funcione con el proxy de nginx en Docker
// y con el proxy de Vite en desarrollo local
const API_URL = import.meta.env.VITE_API_URL || '';

/**
 * Hook para gestionar el estado del capital.
 */
export function useCapitalManager() {
  const [capital, setCapital] = useState({
    mode: 'SIMULATION',
    virtualBalance: 0,
    realBalance: 0,
    availableBalance: 0,
    allocatedAmount: 0,
    maxPositionSizePct: 5,
    loading: true,
    error: null,
  });

  const [stats, setStats] = useState({
    totalTrades: 0,
    activeTrades: 0,
    closedTrades: 0,
    totalPnL: 0,
    winRate: 0,
    winningTrades: 0,
    losingTrades: 0,
  });

  // Cargar estado inicial
  useEffect(() => {
    fetchCapitalState();
    fetchStats();
    
    // Actualizar cada 10 segundos
    const interval = setInterval(() => {
      fetchCapitalState();
      fetchStats();
    }, 10000);
    
    return () => clearInterval(interval);
  }, []);

  const fetchCapitalState = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/capital`);
      setCapital(prev => ({ ...prev, ...data, loading: false, error: null }));
    } catch (err) {
      setCapital(prev => ({ ...prev, loading: false, error: err.message }));
    }
  };

  const fetchStats = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/capital/stats`);
      setStats(data);
    } catch (err) {
      console.error('Error fetching capital stats:', err);
    }
  };

  const addFunds = async (amount) => {
    try {
      const { data } = await axios.post(`${API_URL}/api/capital/add-funds`, { amount });
      setCapital(prev => ({ ...prev, ...data.state }));
      return data;
    } catch (err) {
      throw new Error(err.response?.data?.error || err.message);
    }
  };

  const resetBalance = async (amount = 1000) => {
    try {
      const { data } = await axios.post(`${API_URL}/api/capital/reset`, { amount });
      setCapital(prev => ({ ...prev, ...data.state }));
      return data;
    } catch (err) {
      throw new Error(err.response?.data?.error || err.message);
    }
  };

  const setMode = async (mode, walletAddress = null) => {
    try {
      const { data } = await axios.post(`${API_URL}/api/capital/mode`, { mode, walletAddress });
      setCapital(prev => ({ ...prev, ...data.state }));
      return data;
    } catch (err) {
      throw new Error(err.response?.data?.error || err.message);
    }
  };

  const updateMaxPositionSize = async (percentage) => {
    try {
      const { data } = await axios.post(`${API_URL}/api/capital/max-position`, { percentage });
      setCapital(prev => ({ ...prev, ...data.state }));
      return data;
    } catch (err) {
      throw new Error(err.response?.data?.error || err.message);
    }
  };

  const updateRealBalance = async (walletAddress) => {
    try {
      const { data } = await axios.post(`${API_URL}/api/capital/update-real-balance`, { walletAddress });
      setCapital(prev => ({ ...prev, ...data.state }));
      return data;
    } catch (err) {
      throw new Error(err.response?.data?.error || err.message);
    }
  };

  return {
    capital,
    stats,
    addFunds,
    resetBalance,
    setMode,
    updateMaxPositionSize,
    updateRealBalance,
    refresh: fetchCapitalState,
  };
}
