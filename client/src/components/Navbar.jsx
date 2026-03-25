import { Activity, Radio } from 'lucide-react';

export default function Navbar({ connected, lastUpdate }) {
  return (
    <header className="sticky top-0 z-50 border-b border-poly-border bg-poly-bg/95 backdrop-blur">
      <div className="max-w-screen-2xl mx-auto px-4 h-14 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-2">
          <Activity className="text-poly-accent" size={20} />
          <span className="font-semibold text-poly-text text-sm tracking-wide">
            Poly<span className="text-poly-accent">Dashboard</span>
          </span>
        </div>

        {/* Status */}
        <div className="flex items-center gap-4 text-xs text-poly-muted">
          {lastUpdate && (
            <span>Última actualización: {new Date(lastUpdate).toLocaleTimeString('es-ES')}</span>
          )}
          <div className="flex items-center gap-1.5">
            <Radio size={12} className={connected ? 'text-poly-green' : 'text-poly-red'} />
            <span className={connected ? 'text-poly-green' : 'text-poly-red'}>
              {connected ? 'En vivo' : 'Desconectado'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
