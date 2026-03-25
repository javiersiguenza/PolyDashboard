import { useEffect, useRef, useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { fmt } from '../utils/format.js';

/**
 * TrendChart: muestra la evolución temporal de probabilidades.
 * Acumula snapshots que llegan por WebSocket o se generan periódicamente.
 */
export default function TrendChart({ market, priceHistory }) {
  if (!market) {
    return (
      <div className="card flex items-center justify-center h-56 text-poly-muted text-xs">
        Selecciona un mercado para ver la tendencia
      </div>
    );
  }

  const yesColor = '#3fb950';
  const noColor = '#f85149';

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-poly-surface border border-poly-border rounded-lg px-3 py-2 text-xs">
        <p className="text-poly-muted mb-1">{label}</p>
        {payload.map((p) => (
          <p key={p.name} style={{ color: p.color }}>
            {p.name}: {p.value?.toFixed(1)}%
          </p>
        ))}
      </div>
    );
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-poly-text">Tendencia de Probabilidad</h2>
          <p className="text-[11px] text-poly-muted mt-0.5 max-w-lg truncate">
            {market.question}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          {market.tokens?.map((t) => (
            <div key={t.outcome} className="flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: t.outcome === 'Yes' ? yesColor : noColor }}
              />
              <span className="text-poly-muted">{t.outcome}:</span>
              <span className="text-poly-text font-medium">
                {t.impliedProbability.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {priceHistory.length < 2 ? (
        <div className="h-40 flex items-center justify-center text-poly-muted text-xs">
          Acumulando datos en tiempo real...
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={priceHistory} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="gradYes" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={yesColor} stopOpacity={0.3} />
                <stop offset="95%" stopColor={yesColor} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradNo" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={noColor} stopOpacity={0.3} />
                <stop offset="95%" stopColor={noColor} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
            <XAxis dataKey="time" tick={{ fill: '#7d8590', fontSize: 10 }} />
            <YAxis domain={[0, 100]} tick={{ fill: '#7d8590', fontSize: 10 }} unit="%" />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="yes"
              name="Yes"
              stroke={yesColor}
              fill="url(#gradYes)"
              strokeWidth={2}
              dot={false}
            />
            <Area
              type="monotone"
              dataKey="no"
              name="No"
              stroke={noColor}
              fill="url(#gradNo)"
              strokeWidth={2}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
