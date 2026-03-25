# Polymarket Dashboard

Dashboard en tiempo real para analizar mercados de predicción de [Polymarket](https://polymarket.com). Detecta oportunidades de arbitraje y scalping, visualiza tendencias de probabilidad y simula limit orders.

![stack](https://img.shields.io/badge/Node.js-20-green) ![stack](https://img.shields.io/badge/React-18-blue) ![stack](https://img.shields.io/badge/Tailwind-3-cyan) ![stack](https://img.shields.io/badge/ethers.js-6-purple)

![Dashboard screenshot](docs/dashboard.png)

---

## Características

- **Mercados en vivo** — lista ordenada por volumen 24h con probabilidades implícitas
- **Gráfico de tendencia** — evolución temporal de YES/NO para cualquier mercado
- **Detector de arbitraje** — escanea overround y spreads cada 15 segundos via WebSocket
- **Simulador de limit orders** — calcula P&L, ROI y edge sin arriesgar capital real
- **Búsqueda global** — busca cualquier mercado activo de Polymarket por texto
- **Persistencia** — las órdenes simuladas se guardan en localStorage

---

## Arquitectura

```
polymarket/
├── server/                  # Node.js + Express + WebSocket
│   ├── index.js             # Servidor HTTP + WS en el mismo puerto
│   ├── routes/
│   │   ├── markets.js       # GET /api/markets, /api/markets/:id
│   │   ├── orderbook.js     # GET /api/orderbook/:tokenId
│   │   └── arbitrage.js     # GET /api/arbitrage/history
│   └── services/
│       ├── gammaApi.js      # Wrapper Gamma API (mercados, precios)
│       ├── clobApi.js       # Wrapper CLOB API (order books)
│       ├── arbitrageScanner.js  # Scanner periódico → emite por WS
│       └── polygonWallet.js # ethers.js v6, firma EIP-712 para Polygon
└── client/                  # React + Vite + Tailwind CSS
    └── src/
        ├── App.jsx
        ├── api/polymarket.js
        ├── hooks/
        │   ├── useWebSocket.js   # Reconexión automática
        │   └── useMarkets.js
        └── components/
            ├── Navbar.jsx
            ├── StatsBar.jsx
            ├── MarketList.jsx
            ├── TrendChart.jsx         # Recharts AreaChart
            ├── ArbitragePanel.jsx
            └── LimitOrderSimulator.jsx
```

**APIs externas:**
| API | URL | Auth |
|-----|-----|------|
| Gamma API (mercados) | `https://gamma-api.polymarket.com` | No requerida |
| CLOB API (order books) | `https://clob.polymarket.com` | No requerida (lectura) |
| Polygon RPC | `https://polygon-rpc.com` | No requerida |

---

## Inicio rápido (desarrollo local)

### Requisitos
- Node.js 20+
- npm 9+

```bash
# 1. Clonar e instalar dependencias
git clone <repo>
cd polymarket
npm install
npm run install:all

# 2. Configurar entorno
cp server/.env.example server/.env
# Editar server/.env si es necesario (los valores por defecto funcionan sin cambios)

# 3. Arrancar servidor y cliente en paralelo
npm run dev
```

| Servicio | URL |
|----------|-----|
| Dashboard | http://localhost:5173 |
| API REST | http://localhost:3001/api |
| WebSocket | ws://localhost:3001/ws |

---

## Docker

### Producción con un solo comando

```bash
docker compose up --build
```

El dashboard queda accesible en **http://localhost**.

### Variables de entorno opcionales

Crea un archivo `.env` en la raíz del proyecto (junto a `docker-compose.yml`):

```env
# Intervalo del scanner de arbitraje (ms)
POLL_INTERVAL_MS=15000

# RPC de Polygon (usa uno propio de Alchemy/Infura para mayor fiabilidad)
POLYGON_RPC_URL=https://polygon-rpc.com

# Solo si quieres ejecutar órdenes reales (NUNCA commitear)
# PRIVATE_KEY=0x...
```

### Servicios Docker

| Servicio | Puerto interno | Puerto expuesto |
|----------|---------------|-----------------|
| `server` | 3001 | — (solo interno) |
| `client` | 80 | **80** |

El cliente (nginx) hace proxy de `/api/*` y `/ws` al servidor internamente.

---

## Cómo usar el dashboard

### 1. Explorar mercados
- La lista izquierda muestra los mercados con mayor volumen 24h
- La barra verde/roja indica la probabilidad implícita YES / NO
- Usa el buscador y pulsa **Enter** para buscar en toda la base de Polymarket

### 2. Ver tendencia de probabilidad
- Haz clic en cualquier mercado de la lista
- El gráfico central muestra la evolución de YES% y NO% en tiempo real
- Se actualiza cada 15 segundos automáticamente

### 3. Detector de arbitraje
El panel derecho muestra dos tipos de oportunidades detectadas automáticamente:

| Tipo | Condición | Qué significa |
|------|-----------|---------------|
| **Overround** | `sum(precios) > 1` | Comprar todos los outcomes garantiza profit teórico |
| **Spread Scalp** | `spread > 0.8¢` | Diferencia bid/ask aprovechable como market maker |

> En mercados muy líquidos estas oportunidades son raras y duran pocos segundos.

### 4. Simulador de limit orders
1. Selecciona un mercado
2. Elige **YES/NO** y **BUY/SELL**
3. Introduce un precio límite (entre 0 y 1) y cantidad en USDC
4. Pulsa **"Calcular simulación"** para ver:
   - Shares que recibirías
   - Profit máximo / pérdida máxima
   - ROI máximo
   - Edge vs precio actual del mercado
5. **"Registrar orden simulada"** guarda la orden en localStorage (persiste entre recargas)

---

## Órdenes reales en Polygon

El simulador no envía nada a la blockchain. Para ejecutar órdenes reales:

1. Añade tu `PRIVATE_KEY` en `server/.env`
2. El módulo `server/services/polygonWallet.js` ya expone `signTypedData()` para firma EIP-712
3. Implementa `POST /api/orders` construyendo la orden y firmándola contra `https://clob.polymarket.com/order`

> Usa siempre una wallet dedicada con capital limitado. Nunca la wallet principal.

---

## Scripts disponibles

```bash
npm run dev            # Arranca servidor + cliente en paralelo
npm run dev:server     # Solo el backend (puerto 3001)
npm run dev:client     # Solo el frontend (puerto 5173)
npm run install:all    # Instala dependencias de server/ y client/
```

---

## Tecnologías

- **Backend**: Node.js 20, Express 4, ws (WebSocket), ethers.js 6, axios
- **Frontend**: React 18, Vite 5, Tailwind CSS 3, Recharts, Lucide Icons
- **Infraestructura**: Docker, nginx (reverse proxy + SPA)
- **APIs**: Polymarket Gamma API, Polymarket CLOB API, Polygon RPC
