import { useState, useEffect } from 'react';
import { Clock, CheckCircle2, XCircle, DollarSign, TrendingUp, TrendingDown } from 'lucide-react';
import axios from 'axios';
import { fmt } from '../utils/format.js';

/**
 * Panel para visualizar órdenes del auto-trader y manuales.
 * Muestra estado, ejecución, P&L en tiempo real.
 */
export default function OrdersPanel({ markets = [] }) {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('ALL'); // ALL | PENDING | EXECUTED | CLOSED
  const [loading, setLoading] = useState(true);
  const [closingOrder, setClosingOrder] = useState(null);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await axios.get('/api/orders');
        setOrders(res.data || []);
        setLoading(false);
      } catch (err) {
        console.error('[OrdersPanel] Error fetching orders:', err.message);
      }
    };

    fetchOrders();
    const interval = setInterval(fetchOrders, 5000); // Polling cada 5 segundos
    return () => clearInterval(interval);
  }, []);

  const filteredOrders = orders.filter((o) => {
    if (filter === 'ALL') return true;
    if (filter === 'PENDING') return o.status.includes('PENDING');
    if (filter === 'EXECUTED') return o.status.includes('EXECUTED');
    if (filter === 'CLOSED') return o.status === 'CLOSED';
    return true;
  });

  const statusConfig = {
    PENDING_SIM: { icon: Clock, color: 'text-yellow-400', bg: 'bg-yellow-400/10', label: 'Pendiente' },
    PENDING_REAL: { icon: Clock, color: 'text-yellow-400', bg: 'bg-yellow-400/10', label: 'Pendiente' },
    EXECUTED_SIM: { icon: CheckCircle2, color: 'text-blue-400', bg: 'bg-blue-400/10', label: 'Ejecutada' },
    EXECUTED_REAL: { icon: CheckCircle2, color: 'text-green-400', bg: 'bg-green-400/10', label: 'Ejecutada' },
    CLOSED: { icon: DollarSign, color: 'text-poly-accent', bg: 'bg-poly-accent/10', label: 'Cerrada' },
    CANCELLED: { icon: XCircle, color: 'text-red-400', bg: 'bg-red-400/10', label: 'Cancelada' },
  };

  const getAgeString = (timestamp) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
    return `${Math.floor(seconds / 3600)}h`;
  };

  // Calcular P&L en tiempo real basado en precio actual del mercado
  const calculateLivePnL = (order) => {
    if (!order.status.includes('EXECUTED')) return null;

    // Buscar el mercado correspondiente
    const market = markets.find(m => m.id === order.marketId || m.question === order.marketQuestion);
    if (!market || !market.tokens) return null;

    // Obtener precio actual del side correspondiente
    const token = market.tokens.find(t => 
      t.outcome === order.side || 
      (order.side === 'YES' && t.outcome === 'Yes') ||
      (order.side === 'NO' && t.outcome === 'No')
    );
    
    const currentPrice = token?.price || order.executedPrice;

    // Calcular P&L
    if (order.action === 'BUY') {
      const buyValue = order.shares * order.executedPrice;
      const currentValue = order.shares * currentPrice;
      return currentValue - buyValue;
    } else {
      const sellValue = order.shares * order.executedPrice;
      const currentValue = order.shares * currentPrice;
      return sellValue - currentValue;
    }
  };

  // Cerrar posición manualmente
  const handleClosePosition = async (orderId) => {
    if (closingOrder === orderId) return;
    
    try {
      setClosingOrder(orderId);
      await axios.post(`/api/orders/${orderId}/close`);
      
      // Refrescar órdenes inmediatamente
      const res = await axios.get('/api/orders');
      setOrders(res.data || []);
    } catch (err) {
      console.error('[OrdersPanel] Error closing position:', err.message);
      alert(`Error al cerrar posición: ${err.response?.data?.error || err.message}`);
    } finally {
      setClosingOrder(null);
    }
  };

  if (loading) {
    return (
      <div className="card h-full flex items-center justify-center">
        <div className="text-poly-muted text-xs">Cargando órdenes...</div>
      </div>
    );
  }

  const stats = {
    pending: orders.filter((o) => o.status.includes('PENDING')).length,
    executed: orders.filter((o) => o.status.includes('EXECUTED')).length,
    closed: orders.filter((o) => o.status === 'CLOSED').length,
    totalPnl: orders.filter((o) => o.pnl).reduce((sum, o) => sum + o.pnl, 0),
  };

  return (
    <div className="card h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-poly-border">
        <h2 className="text-sm font-semibold text-poly-text flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-poly-accent" />
          Órdenes Activas
        </h2>
        <div className="text-[10px] text-poly-muted">
          {orders.length} total
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        <div className="bg-poly-bg-light rounded p-2">
          <div className="text-[10px] text-poly-muted">Pendientes</div>
          <div className="text-sm font-bold text-yellow-400">{stats.pending}</div>
        </div>
        <div className="bg-poly-bg-light rounded p-2">
          <div className="text-[10px] text-poly-muted">Ejecutadas</div>
          <div className="text-sm font-bold text-blue-400">{stats.executed}</div>
        </div>
        <div className="bg-poly-bg-light rounded p-2">
          <div className="text-[10px] text-poly-muted">Cerradas</div>
          <div className="text-sm font-bold text-poly-accent">{stats.closed}</div>
        </div>
        <div className="bg-poly-bg-light rounded p-2">
          <div className="text-[10px] text-poly-muted">P&L Total</div>
          <div className={`text-sm font-bold ${stats.totalPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {fmt.usd(stats.totalPnl)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-3">
        {['ALL', 'PENDING', 'EXECUTED', 'CLOSED'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-[10px] px-3 py-1 rounded transition-colors ${
              filter === f
                ? 'bg-poly-accent text-poly-bg font-semibold'
                : 'bg-poly-bg-light text-poly-muted hover:text-poly-text'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Orders List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
        {filteredOrders.length === 0 ? (
          <div className="text-center text-poly-muted text-xs py-8">
            No hay órdenes {filter !== 'ALL' && filter.toLowerCase()}
          </div>
        ) : (
          filteredOrders.map((order) => {
            const config = statusConfig[order.status] || statusConfig.PENDING_SIM;
            const Icon = config.icon;
            const age = getAgeString(order.createdAt);
            const truncatedMarket = order.marketQuestion?.slice(0, 50) || 'Mercado desconocido';
            const livePnL = calculateLivePnL(order);
            const isExecuted = order.status.includes('EXECUTED');
            const isClosing = closingOrder === order.id;

            return (
              <div
                key={order.id}
                className="bg-poly-bg-light rounded-lg p-3 hover:bg-poly-bg-light/80 transition-colors border border-poly-border/50"
              >
                {/* Market Name */}
                <div className="text-[11px] text-poly-text font-medium mb-2 truncate" title={order.marketQuestion}>
                  {truncatedMarket}...
                </div>

                {/* Order Details */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                      order.action === 'BUY' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                      {order.action}
                    </span>
                    <span className="text-[10px] text-poly-muted">
                      {order.side}
                    </span>
                  </div>
                  <div className={`flex items-center gap-1 px-2 py-0.5 rounded ${config.bg}`}>
                    <Icon className={`w-3 h-3 ${config.color}`} />
                    <span className={`text-[10px] font-medium ${config.color}`}>
                      {config.label}
                    </span>
                  </div>
                </div>

                {/* Price & Amount */}
                <div className="grid grid-cols-2 gap-2 text-[10px] mb-2">
                  <div>
                    <span className="text-poly-muted">Precio: </span>
                    <span className="text-poly-text font-medium">
                      {(order.executedPrice || order.limitPrice).toFixed(4)}
                    </span>
                  </div>
                  <div>
                    <span className="text-poly-muted">Monto: </span>
                    <span className="text-poly-text font-medium">{fmt.usd(order.amount)}</span>
                  </div>
                </div>

                {/* Footer: Age + P&L + Close Button */}
                <div className="flex items-center justify-between text-[10px] pt-2 border-t border-poly-border/30">
                  <span className="text-poly-muted">
                    hace {age}
                  </span>
                  
                  <div className="flex items-center gap-2">
                    {/* P&L en tiempo real o final */}
                    {order.status === 'CLOSED' && order.pnl !== undefined && (
                      <span className={`font-semibold ${order.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {order.pnl >= 0 ? '+' : ''}{fmt.usd(order.pnl)}
                      </span>
                    )}
                    
                    {isExecuted && livePnL !== null && (
                      <span className={`font-semibold ${livePnL >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {livePnL >= 0 ? '+' : ''}{fmt.usd(livePnL)} 📊
                      </span>
                    )}
                    
                    {/* Botón cerrar para órdenes ejecutadas */}
                    {isExecuted && (
                      <button
                        onClick={() => handleClosePosition(order.id)}
                        disabled={isClosing}
                        className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
                          isClosing
                            ? 'bg-gray-500/20 text-gray-400 cursor-wait'
                            : 'bg-poly-accent/20 text-poly-accent hover:bg-poly-accent hover:text-poly-bg'
                        }`}
                      >
                        {isClosing ? '...' : 'Cerrar'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
