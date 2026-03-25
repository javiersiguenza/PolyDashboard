import { Wallet, TrendingUp, Settings, DollarSign, RefreshCw, Plus } from 'lucide-react';
import { useState } from 'react';
import { fmt } from '../utils/format.js';
import { useCapitalManager } from '../hooks/useCapitalManager.js';

export default function CapitalManager() {
  const { capital, stats, addFunds, resetBalance, setMode, updateMaxPositionSize, updateRealBalance } = useCapitalManager();
  const [showAddFunds, setShowAddFunds] = useState(false);
  const [amount, setAmount] = useState('100');
  const [showSettings, setShowSettings] = useState(false);
  const [maxPosition, setMaxPosition] = useState(capital.maxPositionSizePct.toString());

  const handleAddFunds = async () => {
    try {
      await addFunds(parseFloat(amount));
      setAmount('100');
      setShowAddFunds(false);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleReset = async () => {
    if (confirm('¿Resetear balance a $1,000?')) {
      try {
        await resetBalance(1000);
      } catch (err) {
        alert(err.message);
      }
    }
  };

  const handleModeToggle = async () => {
    try {
      const newMode = capital.mode === 'SIMULATION' ? 'REAL' : 'SIMULATION';
      
      if (newMode === 'REAL') {
        const walletAddress = prompt('Ingresa tu wallet address (Polygon):');
        if (!walletAddress) return;
        await setMode(newMode, walletAddress);
      } else {
        await setMode(newMode);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUpdateMaxPosition = async () => {
    try {
      const pct = parseFloat(maxPosition);
      if (isNaN(pct) || pct <= 0 || pct > 100) {
        alert('Porcentaje inválido');
        return;
      }
      await updateMaxPositionSize(pct);
      setShowSettings(false);
    } catch (err) {
      alert(err.message);
    }
  };

  const balance = capital.mode === 'SIMULATION' ? capital.virtualBalance : capital.realBalance;
  const isSimulation = capital.mode === 'SIMULATION';

  return (
    <div className="card flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wallet size={14} className="text-poly-accent" />
          <h2 className="text-sm font-semibold text-poly-text">Gestión de Capital</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-1.5 rounded hover:bg-poly-bg transition-colors"
            title="Configuración"
          >
            <Settings size={14} className="text-poly-muted" />
          </button>
          <span className={`text-[10px] px-2 py-0.5 rounded-full ${
            isSimulation 
              ? 'bg-yellow-900/30 text-poly-yellow border border-poly-yellow/30' 
              : 'bg-green-900/30 text-poly-green border border-poly-green/30'
          }`}>
            {capital.mode}
          </span>
        </div>
      </div>

      {/* Balance principal */}
      <div className="bg-poly-bg rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[10px] text-poly-muted mb-1">Balance Total</p>
            <p className="text-2xl font-bold text-poly-text">{fmt.usd(balance)}</p>
          </div>
          <button
            onClick={handleModeToggle}
            className="text-[10px] text-poly-accent hover:underline"
          >
            Cambiar a {isSimulation ? 'REAL' : 'SIM'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-[10px] text-poly-muted mb-0.5">Disponible</p>
            <p className="text-poly-green font-medium">{fmt.usd(capital.availableBalance)}</p>
          </div>
          <div>
            <p className="text-[10px] text-poly-muted mb-0.5">Asignado</p>
            <p className="text-poly-yellow font-medium">{fmt.usd(capital.allocatedAmount)}</p>
          </div>
        </div>
      </div>

      {/* Controles (solo simulación) */}
      {isSimulation && (
        <div className="flex gap-2">
          {!showAddFunds ? (
            <>
              <button
                onClick={() => setShowAddFunds(true)}
                className="btn-primary flex-1 text-xs flex items-center justify-center gap-1"
              >
                <Plus size={12} />
                Añadir Fondos
              </button>
              <button
                onClick={handleReset}
                className="btn-secondary text-xs flex items-center justify-center gap-1"
              >
                <RefreshCw size={12} />
                Reset
              </button>
            </>
          ) : (
            <div className="flex gap-2 w-full">
              <input
                type="number"
                min="1"
                step="100"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input flex-1 text-xs"
                placeholder="1000"
              />
              <button onClick={handleAddFunds} className="btn-primary text-xs px-4">
                Añadir
              </button>
              <button onClick={() => setShowAddFunds(false)} className="btn-secondary text-xs px-3">
                ✕
              </button>
            </div>
          )}
        </div>
      )}

      {/* Configuración expandible */}
      {showSettings && (
        <div className="bg-poly-bg rounded-lg p-3 space-y-3 text-xs">
          <div>
            <label className="text-[10px] text-poly-muted mb-1 block">
              Tamaño máximo de posición (% del balance)
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                max="100"
                value={maxPosition}
                onChange={(e) => setMaxPosition(e.target.value)}
                className="input flex-1 text-xs"
              />
              <button onClick={handleUpdateMaxPosition} className="btn-primary text-xs px-4">
                Guardar
              </button>
            </div>
            <p className="text-[9px] text-poly-muted mt-1">
              Máximo por trade: {fmt.usd(balance * (parseFloat(maxPosition) / 100))}
            </p>
          </div>
        </div>
      )}

      {/* Estadísticas */}
      <div className="bg-poly-bg rounded-lg p-3">
        <div className="flex items-center gap-1.5 mb-2">
          <TrendingUp size={11} className="text-poly-accent" />
          <p className="text-[10px] text-poly-muted">Estadísticas</p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <StatItem label="Trades" value={stats.totalTrades} />
          <StatItem label="P&L Total" value={fmt.usd(stats.totalPnL)} 
            color={stats.totalPnL >= 0 ? 'text-poly-green' : 'text-poly-red'} />
          <StatItem label="Win Rate" value={`${stats.winRate}%`} 
            color="text-poly-accent" />
          <StatItem label="Activos" value={stats.activeTrades} color="text-poly-yellow" />
          <StatItem label="Ganados" value={stats.winningTrades} color="text-poly-green" />
          <StatItem label="Perdidos" value={stats.losingTrades} color="text-poly-red" />
        </div>
      </div>
    </div>
  );
}

function StatItem({ label, value, color = 'text-poly-text' }) {
  return (
    <div>
      <p className="text-[9px] text-poly-muted">{label}</p>
      <p className={`font-medium ${color}`}>{value}</p>
    </div>
  );
}
