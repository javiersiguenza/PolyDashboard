import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import marketsRouter from './routes/markets.js';
import orderbookRouter from './routes/orderbook.js';
import arbitrageRouter from './routes/arbitrage.js';
import { startArbitrageScanner } from './services/arbitrageScanner.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

// Rutas REST
app.use('/api/markets', marketsRouter);
app.use('/api/orderbook', orderbookRouter);
app.use('/api/arbitrage', arbitrageRouter);

app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: Date.now() }));

// Servidor HTTP + WebSocket compartiendo el mismo puerto
const httpServer = createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

// Broadcast helper
export const broadcast = (type, data) => {
  const msg = JSON.stringify({ type, data, ts: Date.now() });
  wss.clients.forEach((client) => {
    if (client.readyState === 1) client.send(msg);
  });
};

wss.on('connection', (ws) => {
  console.log('[WS] Cliente conectado. Total:', wss.clients.size);
  ws.send(JSON.stringify({ type: 'CONNECTED', data: { msg: 'Polymarket Dashboard WS listo' } }));

  ws.on('close', () => console.log('[WS] Cliente desconectado. Total:', wss.clients.size));
  ws.on('error', (err) => console.error('[WS] Error:', err.message));
});

// Iniciar scanner de arbitraje (emite eventos al WebSocket)
startArbitrageScanner();

httpServer.listen(PORT, () => {
  console.log(`[Server] Escuchando en http://localhost:${PORT}`);
  console.log(`[WS]     WebSocket en ws://localhost:${PORT}/ws`);
});
