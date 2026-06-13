# NachoWallet

Billetera digital full-stack con Node.js, Express, SQLite y React.

## Requisitos

- Node.js 18+
- npm

## Configuracion

```bash
# Backend
cp .env.example .env

# Frontend
cp frontend/.env.example frontend/.env
```

Variables principales:

| Variable | Descripcion |
|----------|-------------|
| `PORT` | Puerto del API (default: 5000) |
| `JWT_SECRET` | Secreto para firmar tokens JWT |
| `FRONTEND_URL` | Origen permitido por CORS |
| `VITE_API_URL` | URL base del API para el frontend |

## Ejecucion

```bash
# Terminal 1 — Backend
npm install
npm start

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

- API: http://localhost:5000
- App: http://localhost:5173

## Tests

```bash
npm test
```

## Estructura

```
src/
  app.js              # Factory de Express (testeable)
  server.js           # Punto de entrada
  constants/          # Comisiones, saldos iniciales, etc.
  services/           # Logica de negocio reutilizable
  routes/             # Endpoints REST
  middleware/         # Auth, rate limiting
frontend/src/
  components/         # UI compartida (AnimatedModal, etc.)
  pages/              # Pantallas
```
