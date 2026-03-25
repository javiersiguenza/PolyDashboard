import { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from './components/Navbar.jsx';
import MarketList from './components/MarketList.jsx';
import TrendChart from './components/TrendChart.jsx';
import ArbitragePanel from './components/ArbitragePanel.jsx';
import LimitOrderSimulator from './components/LimitOrderSimulator.jsx';
import OrdersPanel from './components/OrdersPanel.jsx';
import StatsBar from './components/StatsBar.jsx';
import CapitalManager from './components/CapitalManager.jsx';
import { useMarkets } from './hooks/useMarkets.js';
import { useWebSocket } from './hooks/useWebSocket.js';
import { marketsApi } from './api/polymarket.js';
import { fmt } from './utils/format.js';

const MAX_HISTORY_POINTS = 60;
const CHART_POLL_MS = 15000;

export default function App() {
  const { markets, loading, refetch, setMarkets } = useMarkets({ limit: 50, order: 'volume24hr' });
  const [selectedMarket, setSelectedMarket] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [priceHistory, setPriceHistory] = useState([]);
  const [lastScan, setLastScan] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);

  const selectedRef = useRef(selectedMarket);
  useEffect(() => { selectedRef.current = selectedMarket; }, [selectedMarket]);

  // Polling independiente para el mercado seleccionado (funciona para cualquier mercado)
  useEffect(() => {
    if (!selectedMarket) return;

    const addPoint = async () => {
      try {
        const market = await marketsApi.getById(selectedMarket.id);
        const yesToken = market.tokens?.find((t) => t.outcome === 'Yes') ?? market.tokens?.[0];
        const noToken  = market.tokens?.find((t) => t.outcome === 'No')  ?? market.tokens?.[1];
        setPriceHistory((prev) => [
          ...prev.slice(-MAX_HISTORY_POINTS + 1),
          {
            time: fmt.ts(Date.now()),
            yes: yesToken?.impliedProbability ?? 0,
            no:  noToken?.impliedProbability  ?? 0,
          },
        ]);
        // Actualizar también los datos del mercado seleccionado en el simulador
        setSelectedMarket(market);
      } catch (e) {
        console.warn('[chart poll]', e.message);
      }
    };

    addPoint(); // punto inmediato al seleccionar
    const timer = setInterval(addPoint, CHART_POLL_MS);
    return () => clearInterval(timer);
  }, [selectedMarket?.id]); // solo re-arranca si cambia el mercado

  // WebSocket — actualiza lista global y stats
  const wsHandlers = {
    MARKETS_UPDATE: (data) => {
      setMarkets(data.markets);
      setLastUpdate(data.ts);
    },
    ARBITRAGE_UPDATE: (data) => {
      setOpportunities((prev) => {
        const ids = new Set(prev.map((o) => `${o.marketId}-${o.detectedAt}`));
        const news = (data.opportunities ?? []).filter(
          (o) => !ids.has(`${o.marketId}-${o.detectedAt}`)
        );
        return [...news, ...prev].slice(0, 100);
      });
      setLastScan(data.scannedAt);
    },
    SCAN_COMPLETE: (data) => setLastScan(data.ts),
  };

  const { connected } = useWebSocket(wsHandlers);

  const handleSelectMarket = (market) => {
    setSelectedMarket(market);
    setPriceHistory([]);
  };

  return (
    <div className="min-h-screen bg-poly-bg">
      <Navbar connected={connected} lastUpdate={lastUpdate} />

      <main className="max-w-screen-2xl mx-auto px-4 py-6 space-y-6">
        <StatsBar markets={markets} opportunities={opportunities} lastScan={lastScan} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3 space-y-6">
            <CapitalManager />
            <div className="h-[400px]">
              <MarketList
                markets={markets}
                loading={loading}
                onSelect={handleSelectMarket}
                onRefetch={refetch}
                selectedMarket={selectedMarket}
              />
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col gap-6">
            <TrendChart market={selectedMarket} priceHistory={priceHistory} />
            <OrdersPanel markets={markets} />
          </div>

          <div className="lg:col-span-3 h-[600px]">
            <ArbitragePanel opportunities={opportunities} />
          </div>
        </div>

        <footer className="text-center text-[11px] text-poly-muted py-4 border-t border-poly-border">
          Polymarket Dashboard · Solo análisis, no consejo financiero ·{' '}
          <span className="text-poly-accent">Datos via Gamma API</span>
        </footer>
      </main>
    </div>
  );
}
