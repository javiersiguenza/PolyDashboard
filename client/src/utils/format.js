export const fmt = {
  usd: (v) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v ?? 0),

  pct: (v, decimals = 1) => `${(v ?? 0).toFixed(decimals)}%`,

  prob: (v) => `${((v ?? 0) * 100).toFixed(1)}%`,

  num: (v, decimals = 2) =>
    new Intl.NumberFormat('en-US', { maximumFractionDigits: decimals }).format(v ?? 0),

  ts: (ms) =>
    new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),

  short: (str, len = 60) =>
    str && str.length > len ? str.slice(0, len) + '...' : (str ?? ''),

  overround: (v) => {
    if (v > 1) return { label: `+${v.toFixed(2)}%`, color: 'text-poly-green' };
    if (v < -0.5) return { label: `${v.toFixed(2)}%`, color: 'text-poly-red' };
    return { label: `${v.toFixed(2)}%`, color: 'text-poly-muted' };
  },
};
