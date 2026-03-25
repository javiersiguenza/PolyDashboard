import { AlertTriangle, TrendingUp, Zap, Clock } from 'lucide-react';
import { fmt } from '../utils/format.js';

export default function ArbitragePanel({ opportunities }) {
  const sorted = [...opportunities].sort((a, b) => b.detectedAt - a.detectedAt).slice(0, 20);

  return (
    <div className="card flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap size={14} className="text-poly-yellow" />
          <h2 className="text-sm font-semibold text-poly-text">Detector de Arbitraje</h2>
        </div>
        <span className="badge-yellow">{opportunities.length} detectadas</span>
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
