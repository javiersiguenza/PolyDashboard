import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import marketsRouter from './routes/markets.js';
import orderbookRouter from './routes/orderbook.js';
import arbitrageRouter from './routes/arbitrage.js';
import capitalRouter from './routes/capital.js';
import ordersRouter from './routes/orders.js';
import autotradeRouter from './routes/autotrade.js';
import { startArbitrageScanner, getOpportunityHistory } from './services/arbitrageScanner.js';
import { initCapitalManager } from './services/capitalManager.js';
import { startOrderListener } from './services/orderExecutor.js';
import { initAutoTrader, processArbitrageOpportunities } from './services/autoTrader.js';
import { initWallet, getWallet } from './services/polygonWallet.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

// Rutas REST
app.use('/api/markets', marketsRouter);
app.use('/api/orderbook', orderbookRouter);
app.use('/api/arbitrage', arbitrageRouter);
app.use('/api/capital', capitalRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/autotrade', autotradeRouter);

app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: Date.now() }));

// Servidor HTTP + WebSocket compartiendo el mismo puerto
const httpServer = createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

// Broadcast helper base
const baseBroadcast = (type, data) => {
  const msg = JSON.stringify({ type, data, ts: Date.now() });
  wss.clients.forEach((client) => {
    if (client.readyState === 1) client.send(msg);
  });
};

// Broadcast con hook para auto-trader
export const broadcast = (type, data) => {
  baseBroadcast(type, data);
  
  // Si hay oportunidades de arbitraje, procesarlas con auto-trader
  if (type === 'ARBITRAGE_UPDATE' && data.opportunities) {
    processArbitrageOpportunities(data.opportunities).catch(err => {
      console.error('[AutoTrader] Error procesando oportunidades:', err.message);
    });
  }
};

wss.on('connection', (ws) => {
  console.log('[WS] Cliente conectado. Total:', wss.clients.size);
  ws.send(JSON.stringify({ type: 'CONNECTED', data: { msg: 'Polymarket Dashboard WS listo' } }));

  ws.on('close', () => console.log('[WS] Cliente desconectado. Total:', wss.clients.size));
  ws.on('error', (err) => console.error('[WS] Error:', err.message));
});

// Inicializar servicios
console.log('=== Inicializando Polymarket Dashboard ===');

// 1. Inicializar Wallet de Polygon
initWallet();
const wallet = getWallet();

// 2. Inicializar gestor de capital
const capitalConfig = {
  mode: process.env.TRADING_MODE || 'SIMULATION',
  initialVirtualBalance: parseFloat(process.env.INITIAL_VIRTUAL_BALANCE || '1000'),
  maxPositionSizePct: parseFloat(process.env.MAX_POSITION_SIZE_PCT || '5'),
};
initCapitalManager(capitalConfig);

// 3. Inicializar auto-trader
const autoTradeConfig = {
  enabled: process.env.AUTOTRADE_ENABLED === 'true',
  minProfitPct: parseFloat(process.env.AUTOTRADE_MIN_PROFIT || '2.0'),
  maxTradesPerScan: parseInt(process.env.AUTOTRADE_MAX_TRADES || '3'),
  capitalPerTrade: parseFloat(process.env.AUTOTRADE_CAPITAL_PER_TRADE || '100'),
  capitalPerTradePct: parseFloat(process.env.AUTOTRADE_CAPITAL_PCT || '0'),
  onlySimulation: process.env.AUTOTRADE_ONLY_SIM !== 'false',
  tradeOverround: process.env.AUTOTRADE_OVERROUND !== 'false',
  tradeSpread: process.env.AUTOTRADE_SPREAD === 'true',
};
initAutoTrader(autoTradeConfig);

// 4. Iniciar listener de órdenes (monitorea órdenes pendientes cada 5s)
startOrderListener(5000);

// 5. Iniciar scanner de arbitraje (emite eventos al WebSocket)
startArbitrageScanner();

console.log('=== Servicios iniciados ===');
console.log(`- Modo de trading: ${capitalConfig.mode}`);
console.log(`- Balance virtual inicial: $${capitalConfig.initialVirtualBalance}`);
console.log(`- Auto-trade: ${autoTradeConfig.enabled ? 'ACTIVO' : 'INACTIVO'}`);
if (wallet) {
  console.log(`- Wallet conectada: ${wallet.address}`);
}

httpServer.listen(PORT, () => {
  console.log(`[Server] Escuchando en http://localhost:${PORT}`);
  console.log(`[WS]     WebSocket en ws://localhost:${PORT}/ws`);
});
