# Sistema de Gestión de Capital y Auto-Trading - Polymarket Dashboard

## 🎯 Nuevas Funcionalidades

### 1. Gestión de Fondos (Bankroll Management)

#### Modo Simulación
- **Balance Virtual**: Inicia con $1,000 USDC simulado (configurable)
- **Inyección de Fondos**: Añade fondos virtuales en cualquier momento
- **Reset de Balance**: Reinicia el balance a su valor inicial
- **Sin Riesgo**: Todo el trading es simulado, ideal para pruebas y estrategias

#### Modo Real
- **Integración Blockchain**: Lee el balance real de USDC en Polygon
- **Wallet Connection**: Usa tu PRIVATE_KEY para conectar tu wallet
- **Balance en Tiempo Real**: Actualización automática desde la red Polygon
- **Transacciones Reales**: Ejecuta órdenes firmadas con EIP-712

#### Control de Riesgos
- **Tamaño Máximo de Posición**: Define el % máximo del capital por operación (default: 5%)
- **Capital Asignado vs Disponible**: Tracking en tiempo real de fondos comprometidos
- **Validación de Capital**: No permite órdenes que excedan los límites establecidos

### 2. Smart Entry (Entrada Inteligente)

En lugar de comprar directamente al precio de mercado (Market Order), el sistema:

1. **Consulta el Order Book** del mercado objetivo
2. **Coloca Limit Orders en el Best Bid/Ask**:
   - **BUY**: Coloca la orden en el Best Bid (precio más alto de compra) para ahorrar spread
   - **SELL**: Coloca la orden en el Best Ask (precio más bajo de venta)
3. **Ahorro de Costos**: Evita pagar el spread completo, mejorando el P&L
4. **Fallback Inteligente**: Si no hay order book disponible, usa el midpoint con ajuste

#### Ejemplo:
```
Mercado: "Bitcoin > $100k en 2025?"
Best Bid: 0.62 | Best Ask: 0.65 | Spread: 0.03 (3¢)

Market Order BUY @ 0.65 → Costo: $325 por 500 shares
Smart Entry BUY @ 0.62 → Costo: $310 por 500 shares
Ahorro: $15 (4.6%)
```

### 3. Motor de Auto-Trading

El sistema puede ejecutar automáticamente operaciones de arbitraje cuando detecta oportunidades rentables.

#### Configuración
- **Min Profit (%)**: Solo ejecuta si el profit estimado supera este umbral (default: 2%)
- **Capital por Trade**: Monto fijo en USDC o % del balance disponible
- **Max Trades/Scan**: Límite de ejecuciones automáticas por ciclo (default: 3)
- **Solo Simulación**: Opción para ejecutar solo en modo virtual
- **Tipos de Arbitraje**:
  - ✅ **Overround**: Suma de precios > 1 (arbitraje garantizado)
  - ⚠️ **Spread Scalping**: Diferencial bid-ask > umbral

#### Estados de Órdenes
- `PENDING_SIM` / `PENDING_REAL`: Orden creada, esperando ejecución
- `EXECUTED_SIM` / `EXECUTED_REAL`: Orden ejecutada
- `CLOSED`: Posición cerrada con P&L calculado
- `CANCELLED`: Orden cancelada

#### Order Listener
Un proceso background monitorea las órdenes pendientes cada 5 segundos:
- Compara el precio actual del mercado con el precio límite
- Ejecuta automáticamente cuando el precio es favorable
- Actualiza el estado de las órdenes en tiempo real

### 4. Interfaz de Usuario

#### Panel de Capital Manager
- **Balance Total**: Muestra balance virtual o real según el modo
- **Disponible / Asignado**: Separación clara del capital libre vs comprometido
- **Estadísticas P&L**:
  - Total de trades
  - P&L acumulado
  - Win Rate
  - Trades activos / cerrados
- **Controles**:
  - Toggle Simulación ↔️ Real
  - Añadir fondos virtuales
  - Reset balance
  - Configurar tamaño máximo de posición

#### Panel de Arbitraje Mejorado
- **Toggle Auto-Trade**: Activa/desactiva el trading automático
- **Configuración Inline**:
  - Ajusta profit mínimo
  - Define capital por trade
  - Limita trades por scan
- **Indicadores Visuales**: Muestra configuración activa cuando auto-trade está ON

#### Simulador de Órdenes
- Los órdenes ahora se integran con el sistema de capital
- El balance se descuenta automáticamente al ejecutarse
- Historial de órdenes con estados en tiempo real

## 📡 API Endpoints

### Capital Management

```bash
# Obtener estado del capital
GET /api/capital

# Añadir fondos virtuales (solo simulación)
POST /api/capital/add-funds
Body: { "amount": 1000 }

# Resetear balance virtual
POST /api/capital/reset
Body: { "amount": 1000 }

# Cambiar modo (SIMULATION / REAL)
POST /api/capital/mode
Body: { "mode": "SIMULATION", "walletAddress": "0x..." }

# Actualizar tamaño máximo de posición
POST /api/capital/max-position
Body: { "percentage": 5 }

# Obtener estadísticas
GET /api/capital/stats

# Actualizar balance real desde blockchain
POST /api/capital/update-real-balance
Body: { "walletAddress": "0x..." }
```

### Order Management

```bash
# Listar todas las órdenes
GET /api/orders

# Obtener orden específica
GET /api/orders/:id

# Crear orden con Smart Entry
POST /api/orders/create
Body: {
  "marketId": "string",
  "tokenId": "string",
  "side": "YES" | "NO",
  "action": "BUY" | "SELL",
  "amount": 100,
  "limitPrice": 0.5,  // opcional
  "autoExecute": false
}

# Cancelar orden
POST /api/orders/:id/cancel

# Ejecutar orden manualmente
POST /api/orders/:id/execute
Body: { "executedPrice": 0.52 }

# Cerrar posición
POST /api/orders/:id/close
Body: { "closePrice": 0.58 }

# Limpiar órdenes antiguas
POST /api/orders/cleanup
```

### Auto-Trading

```bash
# Obtener configuración
GET /api/autotrade/config

# Actualizar configuración
POST /api/autotrade/config
Body: {
  "minProfitPct": 2.0,
  "maxTradesPerScan": 3,
  "capitalPerTrade": 100,
  "capitalPerTradePct": 0,
  "onlySimulation": true,
  "tradeOverround": true,
  "tradeSpread": false
}

# Activar auto-trade
POST /api/autotrade/enable

# Desactivar auto-trade
POST /api/autotrade/disable

# Detener completamente
POST /api/autotrade/stop

# Obtener estadísticas
GET /api/autotrade/stats
```

## 🔧 Configuración

### Variables de Entorno (`.env`)

```bash
# Trading Mode
TRADING_MODE=SIMULATION          # SIMULATION o REAL
INITIAL_VIRTUAL_BALANCE=1000     # Balance inicial virtual
MAX_POSITION_SIZE_PCT=5          # Max % del balance por trade

# Auto-Trading
AUTOTRADE_ENABLED=false          # Activar al iniciar
AUTOTRADE_MIN_PROFIT=2.0         # % mínimo de profit
AUTOTRADE_MAX_TRADES=3           # Max trades por scan
AUTOTRADE_CAPITAL_PER_TRADE=100  # USDC fijo por trade
AUTOTRADE_CAPITAL_PCT=0          # O % del balance (si > 0)
AUTOTRADE_ONLY_SIM=true          # Solo ejecutar en simulación
AUTOTRADE_OVERROUND=true         # Ejecutar arbitraje overround
AUTOTRADE_SPREAD=false           # Ejecutar spread scalping

# Blockchain (para modo REAL)
POLYGON_RPC_URL=https://polygon-rpc.com
PRIVATE_KEY=0x...                # Tu wallet privada (NUNCA commitear)
CLOB_CONTRACT_ADDRESS=0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E
```

## 🚀 Uso

### 1. Iniciar el Sistema

```bash
# Backend
cd server
npm install
cp .env.example .env
# Edita .env con tu configuración
npm run dev

# Frontend
cd client
npm install
npm run dev
```

### 2. Modo Simulación (Recomendado para empezar)

1. Abre el dashboard en `http://localhost:5173`
2. El **Capital Manager** muestra $1,000 virtuales
3. Añade más fondos con el botón **"Añadir Fondos"**
4. El **Detector de Arbitraje** encuentra oportunidades automáticamente
5. Activa **Auto-Trade** para ejecutar automáticamente
6. Monitorea el P&L en tiempo real

### 3. Modo Real (Avanzado)

⚠️ **ADVERTENCIA**: Modo real ejecuta transacciones en blockchain con fondos reales.

1. Configura `PRIVATE_KEY` en `.env` con tu wallet de Polygon
2. Asegúrate de tener USDC en tu wallet (Polygon)
3. En la UI, clickea **"Cambiar a REAL"**
4. Ingresa tu wallet address
5. El sistema leerá tu balance real de USDC
6. Las órdenes se firmarán con EIP-712 y se enviarán al CLOB

### 4. Auto-Trading

1. Abre el panel de **Detector de Arbitraje**
2. Click en el ⚙️ para abrir configuración
3. Ajusta:
   - **Profit mínimo**: Ej. 2% (solo ejecuta si profit > 2%)
   - **Capital por trade**: $100 fijo o 5% del balance
   - **Max trades/scan**: 3 (ejecuta máximo 3 por ciclo)
4. Guarda la configuración
5. Activa con el botón **"Auto-Trade INACTIVO"** → **"Auto-Trade ACTIVO"**
6. El sistema ejecutará automáticamente cuando detecte oportunidades

## 📊 Arquitectura

### Backend Services

```
server/
├── services/
│   ├── capitalManager.js      # Gestión de fondos (virtual/real)
│   ├── orderExecutor.js        # Smart Entry + ejecución de órdenes
│   ├── autoTrader.js           # Motor de auto-trading
│   ├── arbitrageScanner.js     # Detector de oportunidades
│   ├── polygonWallet.js        # Integración blockchain
│   ├── clobApi.js              # CLOB API wrapper
│   └── gammaApi.js             # Gamma API wrapper
└── routes/
    ├── capital.js              # API de capital
    ├── orders.js               # API de órdenes
    └── autotrade.js            # API de auto-trading
```

### Frontend Components

```
client/src/
├── components/
│   ├── CapitalManager.jsx      # Panel de gestión de capital
│   ├── ArbitragePanel.jsx      # Detector + auto-trade controls
│   └── LimitOrderSimulator.jsx # Simulador de órdenes
└── hooks/
    └── useCapitalManager.js    # Hook de capital state
```

### Flujo de Datos

```
1. ArbitrageScanner detecta oportunidad
   ↓
2. Broadcast via WebSocket al frontend
   ↓
3. Si Auto-Trade activo:
   - Valida profit mínimo
   - Valida capital disponible
   ↓
4. AutoTrader crea Smart Order
   - OrderExecutor obtiene Best Bid/Ask
   - CapitalManager reserva capital
   ↓
5. OrderListener monitorea cada 5s
   - Compara precio actual vs límite
   - Ejecuta si es favorable
   ↓
6. Orden ejecutada:
   - CapitalManager descuenta balance
   - Frontend actualiza UI
   ↓
7. Usuario cierra posición:
   - Se calcula P&L
   - Balance se actualiza con profit/loss
```

## 🔒 Seguridad

### Modo Simulación
- ✅ Sin riesgo financiero
- ✅ Ideal para desarrollo y pruebas
- ✅ Balance virtual aislado

### Modo Real
- ⚠️ Requiere PRIVATE_KEY (nunca commitear)
- ⚠️ Las transacciones son irreversibles
- ⚠️ Revisa siempre las órdenes antes de ejecutar
- 🔐 Usa variables de entorno para credenciales
- 🔐 Considera hardware wallet para producción

### Firmas EIP-712
Las órdenes reales usan firmas tipadas EIP-712:
- Mayor seguridad vs firmas simples
- Compatible con el CLOB de Polymarket
- Valida el dominio y el contrato

## 📈 Estrategias Soportadas

### 1. Arbitraje de Overround
**Concepto**: Cuando la suma de precios de todos los outcomes > 1, existe una oportunidad de arbitraje.

```
Ejemplo:
YES: 0.55 (55%)
NO:  0.52 (52%)
Suma: 1.07 → 7% de overround

Comprar ambos outcomes garantiza profit sin importar el resultado.
```

### 2. Spread Scalping
**Concepto**: Market-making aprovechando el spread bid-ask.

```
Ejemplo:
Best Bid: 0.62
Best Ask: 0.65
Spread: 0.03 (3¢)

Estrategia:
1. Comprar @ 0.62 (Best Bid)
2. Vender @ 0.65 (Best Ask)
Profit: 3¢ por share (4.8%)
```

## 🐛 Troubleshooting

### Error: "Capital insuficiente"
- Verifica el balance disponible en Capital Manager
- Reduce el monto de la orden
- Libera capital cancelando órdenes pendientes

### Error: "Excede límite por posición"
- Ajusta MAX_POSITION_SIZE_PCT en .env o en la UI
- Default: 5% del balance por trade

### Auto-Trade no ejecuta
- Verifica que esté activado (botón verde)
- Revisa que el profit mínimo no sea demasiado alto
- Confirma que haya oportunidades detectadas
- Check logs del servidor para errores

### Balance real no se actualiza
- Verifica POLYGON_RPC_URL en .env
- Confirma que la wallet tenga USDC en Polygon
- Revisa que el contrato de USDC sea correcto:
  `0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174`

## 🎓 Mejores Prácticas

1. **Empieza en Simulación**: Prueba estrategias sin riesgo
2. **Position Sizing Conservador**: No más de 2-5% por trade
3. **Profit Targets Realistas**: 1-3% es rentable en alta frecuencia
4. **Monitorea el P&L**: Revisa stats regularmente
5. **Limits de Auto-Trade**: Usa maxTradesPerScan para controlar exposición
6. **Backtesting**: Usa el historial de órdenes para analizar performance

## 🔮 Roadmap Futuro

- [ ] Dashboard de Analytics con gráficos de P&L
- [ ] Estrategias personalizadas con scripts
- [ ] Trailing stops y take-profit automáticos
- [ ] Integración con APIs de exchange (CEX)
- [ ] Multi-wallet support
- [ ] Notificaciones push/email
- [ ] Machine Learning para detección de patrones
- [ ] Copy-trading de traders exitosos

## 📄 Licencia

Este proyecto es de código abierto y está disponible bajo la licencia MIT.

**Disclaimer**: Este software es solo para fines educativos e informativos. No constituye asesoramiento financiero. Opera bajo tu propio riesgo.
