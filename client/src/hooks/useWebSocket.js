import { useEffect, useRef, useCallback, useState } from 'react';

// Usa ruta relativa para WebSocket - funciona con proxy de Vite (dev) y nginx (prod)
// El protocolo ws/wss se determina según el protocolo de la página (http/https)
const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const WS_URL = `${protocol}//${window.location.host}/ws`;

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
