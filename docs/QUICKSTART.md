# 🚀 Quick Start - Sistema de Trading Automático

## ¿Qué se implementó?

### 1. **Capital Manager** 💼
- Balance virtual ($1,000 inicial) para simulación sin riesgo
- Integración con blockchain Polygon para trading real
- Control de position sizing (máximo % del capital por trade)
- Estadísticas P&L en tiempo real (win rate, trades, profit)

### 2. **Smart Order Execution** 🎯
- Las órdenes se colocan en **Best Bid/Ask** automáticamente
- Ahorra el spread vs market orders (3-5% de savings típico)
- Order Listener monitorea cada 5 segundos y ejecuta cuando el precio es favorable
- Estados de órdenes: PENDING → EXECUTED → CLOSED

### 3. **Auto-Trading Engine** 🤖
- Detecta oportunidades de arbitraje automáticamente
- Ejecuta trades cuando profit > umbral configurado (default: 2%)
- Configurable: capital por trade, max trades por ciclo
- Dos estrategias: Overround Arbitrage y Spread Scalping

### 4. **UI Mejorada** 🎨
- Nuevo panel "Capital Manager" con controles de fondos
- Detector de Arbitraje con toggle Auto-Trade
- Configuración inline para ajustar parámetros de trading
- Indicadores visuales de estado (Simulación vs Real, Auto-Trade ON/OFF)

---

## 🏃 Instalación y Ejecución

### Opción 1: Docker (Recomendado - Producción)

```bash
# 1. Clonar el repositorio
git clone <tu-repo>
cd polymarket

# 2. Configurar variables de entorno (opcional)
cp server/.env.example server/.env
# Edita server/.env si quieres cambiar configuraciones

# 3. Construir e iniciar con Docker
docker-compose up --build

# 4. Abrir el navegador
# http://localhost
```

**Ventajas:**
- ✅ Todo configurado automáticamente
- ✅ Nginx como reverse proxy
- ✅ Healthchecks para asegurar inicio correcto
- ✅ Ideal para despliegue en servidor

### Opción 2: Desarrollo Local (Sin Docker)

```bash
# 1. Backend
cd server
npm install
cp .env.example .env
# Edita .env si quieres cambiar configuraciones
npm run dev

# 2. En otra terminal - Frontend
cd client
npm install
npm run dev

# 3. Abrir el navegador
# http://localhost:5173
```

**Ventajas:**
- ✅ Hot reload inmediato en cambios
- ✅ Debugging más fácil
- ✅ Ideal para desarrollo

**Nota:** El frontend usa proxies automáticos:
- `/api/*` → `http://localhost:3001`
- `/ws` → `ws://localhost:3001`

---

## 📋 Configuración Inicial

### Variables de Entorno del Backend

Crea/edita `server/.env`:
```bash
TRADING_MODE=SIMULATION              # O "REAL" para blockchain
INITIAL_VIRTUAL_BALANCE=1000         # Balance inicial virtual
AUTOTRADE_ENABLED=false              # Activar auto-trade al iniciar
AUTOTRADE_MIN_PROFIT=2.0             # % mínimo profit para ejecutar
MAX_POSITION_SIZE_PCT=5              # Max 5% del balance por trade
```

### 2. Iniciar servidor

```bash
npm run dev
```

Verás:
```
=== Inicializando Polymarket Dashboard ===
[Wallet] Modo solo lectura (sin PRIVATE_KEY)
[CapitalManager] Iniciado en modo SIMULATION
[CapitalManager] Balance virtual inicial: $1000
[OrderExecutor] Listener iniciado (cada 5s)
[ArbitrageScanner] Iniciando scan cada 15s
[Server] Escuchando en http://localhost:3001
```

### 3. Iniciar frontend

```bash
cd ../client
npm install
npm run dev
```

Abre: http://localhost:5173

---

## � Solución a Problemas de Conexión

Si ves errores como `ERR_CONNECTION_REFUSED` o `Network Error`:

### En Desarrollo Local:

1. **Verifica que el backend esté corriendo:**
```bash
curl http://localhost:3001/api/health
# Debe responder: {"status":"ok","ts":...}
```

2. **El frontend usa proxies automáticos** (ya configurados en `vite.config.js`):
   - `/api/*` → `http://localhost:3001`
   - `/ws` → `ws://localhost:3001`

3. **Si siguen los errores:**
```bash
# Detén todo
# Ctrl+C en ambas terminales

# Limpia y reinicia
cd server && npm run dev
cd client && npm run dev
```

### En Docker:

1. **Verifica que los contenedores estén corriendo:**
```bash
docker-compose ps
# Deben aparecer como "Up" y "healthy"
```

2. **Si el cliente muestra errores:**
```bash
# Reconstruye las imágenes
docker-compose down
docker-compose up --build
```

3. **Ver logs en tiempo real:**
```bash
# Logs del servidor
docker-compose logs -f server

# Logs del cliente
docker-compose logs -f client
```

4. **Nginx usa resolución DNS dinámica** (ya configurado):
   - Espera a que el servidor pase su healthcheck
   - Usa el resolver interno de Docker: `127.0.0.11`

---

## �📱 Cómo Usar

### Modo 1: Simulación (Recomendado para empezar)

1. **Abre el dashboard** → Verás el panel "Capital Manager" arriba a la izquierda
2. **Balance inicial**: $1,000 USDC virtual
3. **Añadir fondos**: Click en "Añadir Fondos" para inyectar más capital virtual
4. **Ver oportunidades**: El "Detector de Arbitraje" escanea cada 15 segundos
5. **Activar Auto-Trade**:
   - Click en ⚙️ para configurar:
     - Profit mínimo: 2% (ajústalo según tu estrategia)
     - Capital por trade: $100 o 5% del balance
     - Max trades/scan: 3
   - Click en "Auto-Trade INACTIVO" → Se pone verde "ACTIVO"
6. **Monitorear**:
   - El sistema ejecutará automáticamente cuando detecte profit > 2%
   - Las órdenes aparecen en el simulador como PENDING_SIM
   - Cada 5 segundos el listener verifica si ejecutar
   - Cuando se ejecuta: EXECUTED_SIM
   - Verás el P&L en las estadísticas

### Modo 2: Trading Real (Avanzado)

⚠️ **ADVERTENCIA**: Este modo usa fondos reales en blockchain.

1. **Configura tu wallet**:
   ```bash
   # En server/.env
   PRIVATE_KEY=0xTU_CLAVE_PRIVADA_AQUI
   POLYGON_RPC_URL=https://polygon-rpc.com
   ```

2. **Asegúrate de tener USDC en Polygon**:
   - Contrato USDC: `0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174`
   - Necesitas suficiente USDC para operar

3. **Cambiar a modo REAL**:
   - En el Capital Manager, click "Cambiar a REAL"
   - Ingresa tu wallet address (0x...)
   - El sistema leerá tu balance real de USDC

4. **Auto-Trade en Real**:
   - Por seguridad, `AUTOTRADE_ONLY_SIM=true` por defecto
   - Si quieres auto-trade real, cambia a `false` en .env
   - Las órdenes se firmarán con EIP-712 y se enviarán al CLOB

---

## 🎮 Ejemplo de Uso

### Escenario: Arbitraje Automático

```
1. Sistema detecta:
   Mercado: "Bitcoin > $100k en 2025?"
   YES: 0.55 (55%)
   NO: 0.52 (52%)
   Suma: 1.07 → 7% overround ✅

2. Auto-Trader evalúa:
   ✅ Profit 7% > mínimo 2%
   ✅ Capital disponible: $950
   ✅ Monto orden: $100 < límite $50 (5% de $1000)
   → EJECUTAR

3. OrderExecutor crea Smart Order:
   - Consulta order book
   - Coloca límite en Best Bid: 0.54 (mejor que market 0.55)
   - Reserva $100 de capital
   - Estado: PENDING_SIM

4. Order Listener (5s después):
   - Precio actual: 0.53
   - 0.53 <= 0.54 (límite)
   - → EJECUTAR orden
   - Estado: EXECUTED_SIM
   - Balance: $1000 - $100 = $900 disponible

5. Usuario cierra posición:
   - Resultado del mercado: YES gana
   - Shares × $1 = $185.19
   - P&L: +$85.19
   - Balance final: $1085.19 ✅
   - Win Rate: 100% (1/1)
```

---

## 📊 API Endpoints

### Gestión de Capital
```bash
# Ver estado
curl http://localhost:3001/api/capital

# Añadir $500 virtuales
curl -X POST http://localhost:3001/api/capital/add-funds \
  -H "Content-Type: application/json" \
  -d '{"amount": 500}'

# Cambiar tamaño máximo de posición a 10%
curl -X POST http://localhost:3001/api/capital/max-position \
  -H "Content-Type: application/json" \
  -d '{"percentage": 10}'
```

### Auto-Trading
```bash
# Activar auto-trade
curl -X POST http://localhost:3001/api/autotrade/enable

# Configurar profit mínimo a 1.5%
curl -X POST http://localhost:3001/api/autotrade/config \
  -H "Content-Type: application/json" \
  -d '{"minProfitPct": 1.5}'

# Ver estadísticas
curl http://localhost:3001/api/autotrade/stats
```

### Órdenes
```bash
# Listar todas las órdenes
curl http://localhost:3001/api/orders

# Crear orden con Smart Entry
curl -X POST http://localhost:3001/api/orders/create \
  -H "Content-Type: application/json" \
  -d '{
    "marketId": "12345",
    "tokenId": "67890",
    "side": "YES",
    "action": "BUY",
    "amount": 100
  }'

# Cancelar orden
curl -X POST http://localhost:3001/api/orders/order_123456/cancel
```

---

## 🔧 Configuración Avanzada

### Position Sizing

**Conservador** (recomendado):
```bash
MAX_POSITION_SIZE_PCT=2  # Máximo 2% por trade
```

**Moderado**:
```bash
MAX_POSITION_SIZE_PCT=5  # Máximo 5% por trade
```

**Agresivo** (riesgoso):
```bash
MAX_POSITION_SIZE_PCT=10  # Máximo 10% por trade
```

### Auto-Trading

**Config conservadora** (alta precisión):
```bash
AUTOTRADE_MIN_PROFIT=3.0       # Solo ejecuta si profit > 3%
AUTOTRADE_MAX_TRADES=1         # Máximo 1 trade por scan
AUTOTRADE_CAPITAL_PCT=2        # Usa 2% del balance por trade
```

**Config agresiva** (más oportunidades):
```bash
AUTOTRADE_MIN_PROFIT=1.0       # Ejecuta con profit > 1%
AUTOTRADE_MAX_TRADES=5         # Hasta 5 trades por scan
AUTOTRADE_CAPITAL_PER_TRADE=200  # $200 fijo por trade
```

---

## ⚠️ Troubleshooting

### "Capital insuficiente"
```bash
# Verifica balance disponible
curl http://localhost:3001/api/capital

# Si es simulación, añade fondos
curl -X POST http://localhost:3001/api/capital/add-funds \
  -d '{"amount": 1000}'

# O reduce el monto de la orden
```

### Auto-Trade no ejecuta
```bash
# 1. Verifica que esté activado
curl http://localhost:3001/api/autotrade/config
# Debe mostrar "enabled": true

# 2. Verifica logs del servidor
# Busca en la consola:
# [AutoTrader] X trades ejecutados automáticamente

# 3. Reduce el profit mínimo
curl -X POST http://localhost:3001/api/autotrade/config \
  -d '{"minProfitPct": 1.0}'
```

### Balance real no aparece
```bash
# Verifica la conexión RPC
curl http://localhost:3001/api/health

# Actualiza manualmente
curl -X POST http://localhost:3001/api/capital/update-real-balance \
  -d '{"walletAddress": "0xTU_WALLET"}'

# Verifica que tengas USDC en Polygon
# Explorador: https://polygonscan.com/address/0xTU_WALLET
```

---

## 📈 Mejores Prácticas

1. **Empieza en Simulación**: Prueba estrategias 1-2 semanas antes de usar fondos reales
2. **Position Sizing Conservador**: 2-5% máximo por trade
3. **Profit Targets Realistas**: 1-3% es rentable en volumen
4. **Monitorea el Win Rate**: Si cae < 50%, revisa la estrategia
5. **Límites de Auto-Trade**: Usa maxTradesPerScan para evitar sobre-exposición
6. **Revisa Logs**: Los logs del servidor muestran cada decisión del auto-trader

---

## 📖 Documentación Completa

- [Capital Management System](CAPITAL_MANAGEMENT.md) - Guía completa con arquitectura
- [README.md](../README.md) - Documentación general del proyecto
- [.env.example](../server/.env.example) - Todas las variables de configuración

---

## 🎓 Próximos Pasos

1. **Prueba el modo simulación** durante unos días
2. **Ajusta la configuración** según tus resultados
3. **Analiza las estadísticas** de P&L y win rate
4. **Cuando estés listo**, cambia a modo REAL con capital pequeño
5. **Escala gradualmente** según los resultados

---

## 💡 Tips

- **Logs en tiempo real**: Abre la consola del navegador (F12) para ver eventos WebSocket
- **Servidor logs**: La consola del servidor muestra cada decisión del auto-trader
- **Persistencia**: Las órdenes simuladas se guardan en localStorage del navegador
- **Reset rápido**: Click en "Reset" en el Capital Manager para empezar de cero

---

**¡Buena suerte con tu trading automatizado! 🚀**

Si tienes dudas, revisa los logs del servidor y la [documentación completa](CAPITAL_MANAGEMENT.md).
