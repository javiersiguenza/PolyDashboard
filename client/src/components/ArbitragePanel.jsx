import { AlertTriangle, TrendingUp, Zap, Clock, Settings, DollarSign, Play, Pause } from 'lucide-react';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { fmt } from '../utils/format.js';

// Usa ruta relativa para que funcione con el proxy de nginx en Docker
// y con el proxy de Vite en desarrollo local
const API_URL = import.meta.env.VITE_API_URL || '';

export default function ArbitragePanel({ opportunities }) {
  const [autoTradeConfig, setAutoTradeConfig] = useState({
    enabled: false,
    minProfitPct: 2.0,
    capitalPerTrade: 100,
    capitalPerTradePct: 0,
    maxTradesPerScan: 3,
    tradeOverround: true,
    tradeSpread: false,
  });
  const [showConfig, setShowConfig] = useState(false);
  const [configForm, setConfigForm] = useState({ ...autoTradeConfig });
  
  const sorted = [...opportunities].sort((a, b) => b.detectedAt - a.detectedAt).slice(0, 20);

  // Cargar configuración inicial
  useEffect(() => {
    fetchAutoTradeConfig();
  }, []);

  const fetchAutoTradeConfig = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/autotrade/config`);
      setAutoTradeConfig(data);
      setConfigForm(data);
    } catch (err) {
      console.error('Error fetching autotrade config:', err);
    }
  };

  const toggleAutoTrade = async () => {
    try {
      const endpoint = autoTradeConfig.enabled ? 'disable' : 'enable';
      await axios.post(`${API_URL}/api/autotrade/${endpoint}`);
      setAutoTradeConfig(prev => ({ ...prev, enabled: !prev.enabled }));
    } catch (err) {
      alert(err.response?.data?.error || err.message);
    }
  };

  const saveConfig = async () => {
    try {
      const { data } = await axios.post(`${API_URL}/api/autotrade/config`, configForm);
      setAutoTradeConfig(data);
      setShowConfig(false);
    } catch (err) {
      alert(err.response?.data?.error || err.message);
    }
  };

  return (
    <div className="card flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap size={14} className="text-poly-yellow" />
          <h2 className="text-sm font-semibold text-poly-text">Detector de Arbitraje</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge-yellow">{opportunities.length} detectadas</span>
          <button
            onClick={() => setShowConfig(!showConfig)}
            className="p-1 rounded hover:bg-poly-bg transition-colors"
            title="Configuración"
          >
            <Settings size={12} className="text-poly-muted" />
          </button>
        </div>
      </div>

      {/* Panel de configuración Auto-Trade */}
      {showConfig && (
        <div className="bg-poly-bg rounded-lg p-3 space-y-3 text-xs border border-poly-border">
          <div className="flex items-center justify-between">
            <span className="text-poly-text font-medium">Configuración Auto-Trade</span>
            <button onClick={() => setShowConfig(false)} className="text-poly-muted hover:text-poly-text">
              ✕
            </button>
          </div>
          
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-poly-muted block mb-1">Profit mínimo (%)</label>
              <input
                type="number"
                min="0.1"
                step="0.1"
                value={configForm.minProfitPct}
                onChange={(e) => setConfigForm(prev => ({ ...prev, minProfitPct: parseFloat(e.target.value) }))}
                className="input w-full text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] text-poly-muted block mb-1">Max trades/scan</label>
              <input
                type="number"
                min="1"
                max="10"
                value={configForm.maxTradesPerScan}
                onChange={(e) => setConfigForm(prev => ({ ...prev, maxTradesPerScan: parseInt(e.target.value) }))}
                className="input w-full text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] text-poly-muted block mb-1">Capital por trade ($)</label>
              <input
                type="number"
                min="0"
                step="10"
                value={configForm.capitalPerTrade}
                onChange={(e) => setConfigForm(prev => ({ ...prev, capitalPerTrade: parseFloat(e.target.value) }))}
                className="input w-full text-xs"
                disabled={configForm.capitalPerTradePct > 0}
              />
            </div>
            <div>
              <label className="text-[10px] text-poly-muted block mb-1">Capital por trade (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={configForm.capitalPerTradePct}
                onChange={(e) => setConfigForm(prev => ({ ...prev, capitalPerTradePct: parseFloat(e.target.value) }))}
                className="input w-full text-xs"
              />
            </div>
          </div>

          {/* Estrategias de Trading */}
          <div className="border-t border-poly-border pt-3 space-y-2">
            <p className="text-[10px] text-poly-muted font-medium">Estrategias</p>
            
            {/* Arbitraje Overround */}
            <label className="flex items-center justify-between cursor-pointer hover:bg-poly-border/20 p-2 rounded transition-colors">
              <div className="flex items-center gap-2">
                <TrendingUp size={12} className="text-poly-green" />
                <div>
                  <p className="text-poly-text font-medium">Arbitraje Overround</p>
                  <p className="text-[9px] text-poly-muted">Suma de precios {'>'} 1 (bajo riesgo)</p>
                </div>
              </div>
              <div className="relative">
                <input
                  type="checkbox"
                  checked={configForm.tradeOverround ?? true}
                  onChange={(e) => setConfigForm(prev => ({ ...prev, tradeOverround: e.target.checked }))}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-poly-border rounded-full peer peer-checked:bg-poly-green transition-colors"></div>
                <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full transition-transform peer-checked:translate-x-4"></div>
              </div>
            </label>

            {/* Spread Scalping */}
            <label className="flex items-center justify-between cursor-pointer hover:bg-poly-border/20 p-2 rounded transition-colors">
              <div className="flex items-center gap-2">
                <Zap size={12} className="text-poly-yellow" />
                <div>
                  <p className="text-poly-text font-medium">Spread Scalping</p>
                  <p className="text-[9px] text-poly-muted">Market-making (riesgo medio)</p>
                </div>
              </div>
              <div className="relative">
                <input
                  type="checkbox"
                  checked={configForm.tradeSpread ?? false}
                  onChange={(e) => setConfigForm(prev => ({ ...prev, tradeSpread: e.target.checked }))}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-poly-border rounded-full peer peer-checked:bg-poly-yellow transition-colors"></div>
                <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full transition-transform peer-checked:translate-x-4"></div>
              </div>
            </label>
          </div>
          
          <button onClick={saveConfig} className="btn-primary w-full text-xs">
            Guardar configuración
          </button>
        </div>
      )}

      {/* Toggle Auto-Trade */}
      <div className="flex flex-col gap-1">
        <button
          onClick={toggleAutoTrade}
          className={`w-full py-2 px-3 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-2 ${
            autoTradeConfig.enabled
              ? 'bg-poly-green/20 text-poly-green border border-poly-green/30 hover:bg-poly-green/30'
              : 'bg-poly-bg text-poly-muted border border-poly-border hover:bg-poly-border/30'
          }`}
        >
          {autoTradeConfig.enabled ? <Pause size={12} /> : <Play size={12} />}
          Auto-Trade {autoTradeConfig.enabled ? 'ACTIVO' : 'INACTIVO'}
        </button>
        {autoTradeConfig.enabled && (
          <div className="text-[9px] text-poly-muted px-2 space-y-0.5">
            <div className="flex items-center gap-1">
              <span>Min: {autoTradeConfig.minProfitPct}%</span>
              <span>•</span>
              <span>${autoTradeConfig.capitalPerTrade > 0 
                ? `${autoTradeConfig.capitalPerTrade}/trade` 
                : `${autoTradeConfig.capitalPerTradePct}% balance`}</span>
            </div>
            <div className="flex items-center gap-2">
              {autoTradeConfig.tradeOverround && (
                <span className="flex items-center gap-1 text-poly-green">
                  <TrendingUp size={9} />
                  Arbitraje
                </span>
              )}
              {autoTradeConfig.tradeSpread && (
                <span className="flex items-center gap-1 text-poly-yellow">
                  <Zap size={9} />
                  Scalping
                </span>
              )}
              {!autoTradeConfig.tradeOverround && !autoTradeConfig.tradeSpread && (
                <span className="text-poly-red">⚠️ Sin estrategias activas</span>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="overflow-y-auto flex-1 space-y-2">
        {sorted.length === 0 && (
          <div className="text-center py-8 text-poly-muted text-xs">
            <AlertTriangle size={20} className="mx-auto mb-2 text-poly-muted" />
            Sin oportunidades actualmente
            <br />
            <span className="text-[10px]">El scanner actualiza cada 15 segundos</span>
          </div>
        )}

        {sorted.map((opp, i) => (
          <OpportunityCard key={`${opp.marketId}-${opp.detectedAt}-${i}`} opp={opp} />
        ))}
      </div>
    </div>
  );
}

function OpportunityCard({ opp }) {
  const isOverround = opp.type === 'OVERROUND_ARBITRAGE';

  return (
    <div className={`rounded-lg p-3 border text-xs ${
      isOverround
        ? 'border-poly-green/30 bg-green-900/10'
        : 'border-poly-yellow/30 bg-yellow-900/10'
    }`}>
      {/* Tipo + tiempo */}
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-1.5">
          {isOverround ? (
            <TrendingUp size={11} className="text-poly-green" />
          ) : (
            <Zap size={11} className="text-poly-yellow" />
          )}
          <span className={`font-semibold ${isOverround ? 'text-poly-green' : 'text-poly-yellow'}`}>
            {isOverround ? 'Arbitraje' : 'Scalping'}
          </span>
        </div>
        <div className="flex items-center gap-1 text-poly-muted">
          <Clock size={9} />
          <span>{fmt.ts(opp.detectedAt)}</span>
        </div>
      </div>

      {/* Pregunta */}
      <p className="text-poly-text leading-tight mb-2 line-clamp-2">{opp.question}</p>

      {/* Métricas */}
      {isOverround ? (
        <div className="flex gap-3">
          <Metric label="Overround" value={`+${opp.overround?.toFixed(2)}%`} color="text-poly-green" />
          <Metric label="Sum precios" value={opp.priceSum?.toFixed(4)} />
          <Metric label="Profit est." value={`${opp.estimatedProfit?.toFixed(3)}%`} color="text-poly-green" />
        </div>
      ) : (
        <div className="flex gap-3">
          <Metric label="Bid" value={fmt.pct(opp.bestBid * 100)} />
          <Metric label="Ask" value={fmt.pct(opp.bestAsk * 100)} />
          <Metric label="Spread" value={fmt.pct(opp.spread * 100)} color="text-poly-yellow" />
          <Metric label="Scalp %" value={`${opp.scalpProfitPct}%`} color="text-poly-yellow" />
        </div>
      )}

      {/* Tokens (si disponibles) */}
      {isOverround && opp.tokens?.length > 0 && (
        <div className="mt-2 flex gap-2">
          {opp.tokens.map((t) => (
            <span key={t.outcome} className="text-[10px] text-poly-muted">
              {t.outcome}: <span className="text-poly-text">{fmt.pct(t.price * 100)}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, color = 'text-poly-text' }) {
  return (
    <div>
      <p className="text-[10px] text-poly-muted">{label}</p>
      <p className={`font-medium ${color}`}>{value}</p>
    </div>
  );
}
