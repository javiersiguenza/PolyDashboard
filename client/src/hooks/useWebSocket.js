import { useEffect, useRef, useCallback, useState } from 'react';

// En dev apunta al puerto del servidor directamente.
// En producción (Docker/nginx) usa el mismo host/puerto que el navegador.
const isDev = import.meta.env.DEV;
const WS_URL = isDev
  ? `ws://${window.location.hostname}:3001/ws`
  : `ws://${window.location.host}/ws`;

export function useWebSocket(handlers = {}) {
  const wsRef = useRef(null);
  const handlersRef = useRef(handlers);
  const [connected, setConnected] = useState(false);
  const reconnectTimer = useRef(null);

  // Mantener handlers actualizados sin reconectar
  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      console.log('[WS] Conectado');
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        const handler = handlersRef.current[msg.type];
        if (handler) handler(msg.data);
        const catchAll = handlersRef.current['*'];
        if (catchAll) catchAll(msg);
      } catch (e) {
        console.warn('[WS] Mensaje inválido:', e);
      }
    };

    ws.onclose = () => {
      setConnected(false);
      console.log('[WS] Desconectado. Reconectando en 3s...');
      reconnectTimer.current = setTimeout(connect, 3000);
    };

    ws.onerror = (err) => {
      console.error('[WS] Error:', err);
      ws.close();
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((type, data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, data }));
    }
  }, []);

  return { connected, send };
}
