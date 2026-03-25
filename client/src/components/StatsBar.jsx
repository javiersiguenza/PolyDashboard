import { DollarSign, BarChart2, Zap, Clock } from 'lucide-react';
import { fmt } from '../utils/format.js';

export default function StatsBar({ markets, opportunities, lastScan }) {
  const totalVol24h = markets.reduce((s, m) => s + (m.volume24hr ?? 0), 0);
  const totalLiq = markets.reduce((s, m) => s + (m.liquidity ?? 0), 0);
  const arbCount = opportunities.filter((o) => o.type === 'OVERROUND_ARBITRAGE').length;
  const scalpCount = opportunities.filter((o) => o.type === 'SPREAD_SCALP').length;

  const stats = [
    { icon: BarChart2, label: 'Mercados activos', value: markets.length, color: 'text-poly-accent' },
    { icon: DollarSign, label: 'Volumen 24h', value: fmt.usd(totalVol24h), color: 'text-poly-text' },
    { icon: DollarSign, label: 'Liquidez total', value: fmt.usd(totalLiq), color: 'text-poly-text' },
    { icon: Zap, label: 'Arbitraje', value: arbCount, color: 'text-poly-green' },
    { icon: Zap, label: 'Scalping', value: scalpCount, color: 'text-poly-yellow' },
    {
      icon: Clock,
      label: 'Último scan',
      value: lastScan ? fmt.ts(lastScan) : '—',
      color: 'text-poly-muted',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {stats.map(({ icon: Icon, label, value, color }) => (
        <div key={label} className="card flex flex-col gap-1 py-3">
          <div className="flex items-center gap-1.5">
            <Icon size={12} className={color} />
            <span className="text-[10px] text-poly-muted">{label}</span>
          </div>
          <p className={`text-sm font-semibold ${color}`}>{value}</p>
        </div>
      ))}
    </div>
  );
}
