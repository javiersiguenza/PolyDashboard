import { useState, useEffect, useRef } from 'react';
import { Search, RefreshCw, ChevronRight, X } from 'lucide-react';
import { marketsApi } from '../api/polymarket.js';
import { normalizeMarket } from '../utils/normalizeMarket.js';
import { fmt } from '../utils/format.js';

export default function MarketList({ markets: defaultMarkets, loading: defaultLoading, onSelect, onRefetch, selectedMarket }) {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null); // null = mostrar lista por defecto
  const [searching, setSearching] = useState(false);
  const [sortKey, setSortKey] = useState('volume24hr');
  const inputRef = useRef(null);

  const runSearch = async (q) => {
    if (!q.trim()) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const data = await marketsApi.getAll({ query: q, limit: 30 });
      setSearchResults(data.markets ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setSearching(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') runSearch(query);
    if (e.key === 'Escape') clearSearch();
  };

  const clearSearch = () => {
    setQuery('');
    setSearchResults(null);
  };

  const handleSelect = (market) => {
    onSelect(market);
    // No limpiar la búsqueda al seleccionar — el usuario puede seguir explorando
  };

  const isSearching = query.trim().length > 0;
  const displayList = searchResults ?? defaultMarkets;
  const loading = searching || (defaultLoading && !searchResults);

  const sorted = [...displayList].sort((a, b) => b[sortKey] - a[sortKey]);

  return (
    <div className="card flex flex-col gap-3 h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-poly-text">Mercados Activos</h2>
        <button onClick={onRefetch} className="btn-ghost p-1.5" title="Actualizar">
          <RefreshCw size={14} className={defaultLoading ? 'animate-spin text-poly-accent' : ''} />
        </button>
      </div>

      {/* Controles */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-poly-muted" />
          <input
            ref={inputRef}
            className="input w-full pl-8 pr-8 text-xs"
            placeholder="Buscar... (Enter para buscar en API)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          {isSearching && (
            <button
              onClick={clearSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-poly-muted hover:text-poly-text"
            >
              <X size={12} />
            </button>
          )}
        </div>
        <select
          className="input text-xs"
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value)}
        >
          <option value="volume24hr">Volumen 24h</option>
          <option value="volume">Volumen total</option>
          <option value="liquidity">Liquidez</option>
        </select>
      </div>

      {searchResults && (
        <p className="text-[10px] text-poly-accent -mt-1">
          {searchResults.length} resultados para "{query}" — <button onClick={clearSearch} className="underline">ver todos</button>
        </p>
      )}

      {/* Lista */}
      <div className="overflow-y-auto flex-1 -mx-1 space-y-1">
        {loading && (
          <div className="text-center py-8 text-poly-muted text-xs">
            {searching ? `Buscando "${query}"...` : 'Cargando mercados...'}
          </div>
        )}
        {!loading && sorted.length === 0 && (
          <div className="text-center py-8 text-poly-muted text-xs">Sin resultados</div>
        )}
        {!loading && sorted.map((market) => (
          <MarketRow
            key={market.id}
            market={market}
            onSelect={handleSelect}
            isSelected={selectedMarket?.id === market.id}
          />
        ))}
      </div>

      <div className="text-xs text-poly-muted text-right">
        {sorted.length} mercados{searchResults ? ' (búsqueda)' : ''}
      </div>
    </div>
  );
}

function MarketRow({ market, onSelect, isSelected }) {
  const yesToken = market.tokens?.find((t) => t.outcome === 'Yes') ?? market.tokens?.[0];
  const yesProb = yesToken?.impliedProbability ?? 0;
  const { label: orLabel, color: orColor } = fmt.overround(market.overround);

  return (
    <button
      onClick={() => onSelect(market)}
      className={`w-full text-left px-2 py-2.5 rounded-lg transition-colors group ${
        isSelected
          ? 'bg-poly-accent/10 border border-poly-accent/30'
          : 'hover:bg-poly-border/50 border border-transparent'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className={`text-xs truncate leading-tight ${isSelected ? 'text-poly-accent' : 'text-poly-text'}`}>
            {market.question}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[10px] text-poly-muted">
              Vol 24h: {fmt.usd(market.volume24hr)}
            </span>
            <span className={`text-[10px] ${orColor}`}>OR: {orLabel}</span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <ProbBar yes={yesProb} />
          <ChevronRight
            size={12}
            className={isSelected ? 'text-poly-accent' : 'text-poly-border group-hover:text-poly-muted transition-colors'}
          />
        </div>
      </div>
    </button>
  );
}

function ProbBar({ yes }) {
  const no = 100 - yes;
  return (
    <div className="flex items-center gap-1">
      <span className="text-[10px] text-poly-green font-medium">{yes.toFixed(0)}%</span>
      <div className="w-16 h-1.5 rounded-full overflow-hidden bg-poly-border">
        <div
          className="h-full bg-poly-green transition-all duration-500"
          style={{ width: `${yes}%` }}
        />
      </div>
      <span className="text-[10px] text-poly-red font-medium">{no.toFixed(0)}%</span>
    </div>
  );
}
