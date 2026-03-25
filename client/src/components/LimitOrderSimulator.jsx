import { useState } from 'react';
import { ShoppingCart, AlertCircle, CheckCircle2, Info, Trash2 } from 'lucide-react';
import { fmt } from '../utils/format.js';

const STORAGE_KEY = 'poly_sim_orders';

function loadOrders() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'); } catch { return []; }
}
function saveOrders(orders) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
}

/**
 * Panel de simulación de Limit Orders.
 * En modo simulado calcula P&L esperado sin enviar nada a la blockchain.
 * Para órdenes reales se requiere PRIVATE_KEY + integración CLOB.
 */
export default function LimitOrderSimulator({ market }) {
  const [side, setSide] = useState('YES'); // YES | NO
  const [action, setAction] = useState('BUY'); // BUY | SELL
  const [limitPrice, setLimitPrice] = useState('');
  const [amount, setAmount] = useState('');
  const [orders, setOrders] = useState(loadOrders);
  const [simResult, setSimResult] = useState(null);

  if (!market) {
    return (
      <div className="card flex items-center justify-center h-48 text-poly-muted text-xs">
        Selecciona un mercado para simular órdenes
      </div>
    );
  }

  const currentYes = market.tokens?.find((t) => t.outcome === 'Yes')?.price ?? 0.5;
  const currentNo = market.tokens?.find((t) => t.outcome === 'No')?.price ?? 0.5;
  const currentPrice = side === 'YES' ? currentYes : currentNo;

  const simulate = () => {
    const price = parseFloat(limitPrice);
    const usd = parseFloat(amount);
    if (!price || !usd || price <= 0 || price > 1 || usd <= 0) return;

    const shares = usd / price;
    const maxProfit = shares * 1 - usd; // cada share vale $1 si gana
    const maxLoss = -usd;
    const breakeven = price;
    const edge = action === 'BUY'
      ? ((currentPrice - price) / price * 100).toFixed(2)
      : ((price - currentPrice) / currentPrice * 100).toFixed(2);
    const isPriceGood = action === 'BUY' ? price < currentPrice : price > currentPrice;

    setSimResult({ price, usd, shares, maxProfit, maxLoss, breakeven, edge, isPriceGood });
  };

  const placeSimOrder = () => {
    if (!simResult) return;
    const order = {
      id: Date.now(),
      market: market.question,
      side,
      action,
      limitPrice: simResult.price,
      amount: simResult.usd,
      shares: simResult.shares,
      maxProfit: simResult.maxProfit,
      status: 'PENDING_SIM',
      createdAt: Date.now(),
    };
    setOrders((prev) => {
      const updated = [order, ...prev.slice(0, 49)];
      saveOrders(updated);
      return updated;
    });
    setLimitPrice('');
    setAmount('');
    setSimResult(null);
  };

  const removeOrder = (id) => {
    setOrders((prev) => {
      const updated = prev.filter((o) => o.id !== id);
      saveOrders(updated);
      return updated;
    });
  };

  return (
    <div className="card flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingCart size={14} className="text-poly-accent" />
          <h2 className="text-sm font-semibold text-poly-text">Simulador de Limit Orders</h2>
        </div>
        <span className="badge-yellow text-[10px]">Solo simulación</span>
      </div>

      {/* Mercado actual */}
      <div className="bg-poly-bg rounded-lg p-3 text-xs">
        <p className="text-poly-muted text-[10px] mb-1">Mercado seleccionado</p>
        <p className="text-poly-text leading-tight line-clamp-2">{market.question}</p>
        <div className="flex gap-3 mt-2">
          <span className="text-poly-green">YES: {fmt.pct(currentYes * 100)}</span>
          <span className="text-poly-red">NO: {fmt.pct(currentNo * 100)}</span>
          <span className="text-poly-muted">
            Liq: {fmt.usd(market.liquidity)}
          </span>
        </div>
      </div>

      {/* Formulario */}
      <div className="grid grid-cols-2 gap-2">
        {/* Outcome */}
        <div>
          <label className="text-[11px] text-poly-muted mb-1 block">Outcome</label>
          <div className="flex rounded-lg overflow-hidden border border-poly-border">
            {['YES', 'NO'].map((s) => (
              <button
                key={s}
                onClick={() => setSide(s)}
                className={`flex-1 py-1.5 text-xs font-medium transition-colors ${
                  side === s
                    ? s === 'YES' ? 'bg-poly-green text-poly-bg' : 'bg-poly-red text-white'
                    : 'text-poly-muted hover:text-poly-text'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Acción */}
        <div>
          <label className="text-[11px] text-poly-muted mb-1 block">Acción</label>
          <div className="flex rounded-lg overflow-hidden border border-poly-border">
            {['BUY', 'SELL'].map((a) => (
              <button
                key={a}
                onClick={() => setAction(a)}
                className={`flex-1 py-1.5 text-xs font-medium transition-colors ${
                  action === a ? 'bg-poly-accent text-poly-bg' : 'text-poly-muted hover:text-poly-text'
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        {/* Precio límite */}
        <div>
          <label className="text-[11px] text-poly-muted mb-1 block">
            Precio límite (0–1)
          </label>
          <div className="relative">
            <input
              type="number"
              min="0.01"
              max="0.99"
              step="0.01"
              className="input w-full text-xs pr-10"
              placeholder={currentPrice.toFixed(3)}
              value={limitPrice}
              onChange={(e) => setLimitPrice(e.target.value)}
            />
            <button
              onClick={() => setLimitPrice(currentPrice.toFixed(3))}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-poly-accent hover:underline"
            >
              MKT
            </button>
          </div>
        </div>

        {/* Cantidad USDC */}
        <div>
          <label className="text-[11px] text-poly-muted mb-1 block">Cantidad (USDC)</label>
          <input
            type="number"
            min="1"
            className="input w-full text-xs"
            placeholder="100"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
      </div>

      <button onClick={simulate} className="btn-primary w-full text-xs">
        Calcular simulación
      </button>

      {/* Resultado de simulación */}
      {simResult && (
        <div className={`rounded-lg p-3 border text-xs ${
          simResult.isPriceGood ? 'border-poly-green/30 bg-green-900/10' : 'border-poly-yellow/30 bg-yellow-900/10'
        }`}>
          <div className="flex items-center gap-1.5 mb-2">
            {simResult.isPriceGood
              ? <CheckCircle2 size={12} className="text-poly-green" />
              : <AlertCircle size={12} className="text-poly-yellow" />}
            <span className={simResult.isPriceGood ? 'text-poly-green font-medium' : 'text-poly-yellow font-medium'}>
              {simResult.isPriceGood ? 'Precio favorable vs mercado' : 'Precio desfavorable vs mercado'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <SimMetric label="Shares" value={simResult.shares.toFixed(2)} />
            <SimMetric label="Max profit" value={fmt.usd(simResult.maxProfit)} color="text-poly-green" />
            <SimMetric label="Max loss" value={fmt.usd(simResult.maxLoss)} color="text-poly-red" />
            <SimMetric label="Breakeven" value={fmt.pct(simResult.breakeven * 100)} />
            <SimMetric label="Edge vs mkt" value={`${simResult.edge}%`}
              color={simResult.isPriceGood ? 'text-poly-green' : 'text-poly-yellow'} />
            <SimMetric label="ROI máx" value={`${((simResult.maxProfit / simResult.usd) * 100).toFixed(1)}%`} color="text-poly-green" />
          </div>
          <button onClick={placeSimOrder} className="btn-primary w-full mt-3 text-xs">
            Registrar orden simulada
          </button>
        </div>
      )}

      {/* Historial de órdenes simuladas */}
      {orders.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] text-poly-muted">Órdenes simuladas ({orders.length})</p>
            <button
              onClick={() => { setOrders([]); saveOrders([]); }}
              className="text-[10px] text-poly-muted hover:text-poly-red transition-colors"
            >
              Limpiar todo
            </button>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {orders.map((o) => (
              <div key={o.id} className="flex items-center justify-between bg-poly-bg rounded px-2 py-1.5 text-[11px] group">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={o.side === 'YES' ? 'text-poly-green' : 'text-poly-red'}>
                    {o.action} {o.side}
                  </span>
                  <span className="text-poly-muted">@{o.limitPrice.toFixed(3)}</span>
                  <span className="text-poly-text">{fmt.usd(o.amount)}</span>
                  <span className="text-poly-muted truncate hidden sm:inline">{fmt.short(o.market, 30)}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-poly-yellow text-[10px]">{o.status}</span>
                  <button
                    onClick={() => removeOrder(o.id)}
                    className="opacity-0 group-hover:opacity-100 text-poly-muted hover:text-poly-red transition-all"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-start gap-1.5 text-[10px] text-poly-muted">
        <Info size={10} className="mt-0.5 shrink-0" />
        <span>
          Modo simulación. Para órdenes reales necesitas configurar PRIVATE_KEY en el servidor
          e integrar la firma EIP-712 con el CLOB de Polymarket.
        </span>
      </div>
    </div>
  );
}

function SimMetric({ label, value, color = 'text-poly-text' }) {
  return (
    <div>
      <p className="text-[10px] text-poly-muted">{label}</p>
      <p className={`font-medium ${color}`}>{value}</p>
    </div>
  );
}
