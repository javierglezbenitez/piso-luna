# Piso Luna — Gastos compartidos
> ## - Desarrollo de software mediante una oficina virtual de 16 agentes de IA
> Esta app de gastos se usó para mostrar cómo trabaja una **oficina virtual de 16 agentes de IA**, desde el encargo hasta el despliegue. Lo importante no es solo la app, sino **cómo se construyó**: con modelos gratuitos, bajo mi dirección y revisión. Esta versión es simplemente una copia de la aplicación original, creada para mostrar el resultado de este modelo de desarrollo.

Aplicación web mínima para apuntar gastos compartidos de un piso y ver cuánto debe o le deben a cada persona. El piso es fijo («Piso Luna») y tiene 3 miembros: **Ana, Luis y Bea**.

## Qué hace

- Lista los gastos (concepto, fecha, quién pagó e importe) y permite añadir uno desde una sola página.
- Reparte cada gasto **a partes iguales entre los 3 miembros**, en céntimos enteros y sin perder céntimos (10,00 € → 3,34 € / 3,33 € / 3,33 €).
- Calcula los saldos de cada miembro en la API (`GET /api/balances`); la página muestra la tarjeta de saldo de Ana y la suma total de saldos (siempre 0,00 €).
- Guarda los datos en SQLite; la interfaz funciona en móvil y escritorio.

Fuera de alcance en esta entrega: grupos, login, alta/edición de miembros, reparto parcial, liquidaciones y edición/borrado de gastos. Ver `docs/04-backlog.md`.

## Requisitos

| Herramienta | Versión |
|---|---|
| Node.js | 24 LTS o superior (probado con `v26.13.1`) |
| npm | 11.x (probado con `11.20.0`) |
| Docker + Docker Compose | opcional, solo para el arranque con Docker (probado con Docker `29.9.3` y Compose `v5.7.1`) |
| git | reciente |

No se necesitan servicios externos, credenciales ni licencias de pago. `better-sqlite3` `13.2.0` incluye binarios precompilados.

## Arranque local paso a paso

Requisito: Node.js y npm instalados (`node --version`, `npm --version`).

```bash
# 1. Instalar dependencias (sin compilar módulos nativos)
npm ci --ignore-scripts

# 2. Crear la base de datos y aplicar migraciones (idempotente)
npm run db:migrate

# 3. Crear los miembros Ana, Luis y Bea (idempotente; sin esto no se pueden añadir gastos)
npm run seed

# 4. Arrancar en modo desarrollo
npm run dev
```

Abre **http://localhost:3000/** en el navegador. La API está en `http://localhost:3000/api/` y el health check en `http://localhost:3000/health`.

- Para parar el servidor: `Ctrl+C`.
- Alternativa sin watch: `npm run build && npm start` (sirve la misma dirección `http://localhost:3000/`).
- El servidor escucha solo en `127.0.0.1` por defecto (no es accesible desde la LAN).
- El servidor **no carga `.env` automáticamente**: las variables se pasan en el entorno del proceso. `.env.example` es solo una referencia; por ejemplo: `PORT=3001 npm run dev` (o `SEED_DEMO=1 npm run dev` para sembrar al arrancar).

## Arranque con Docker (opcional)

Requiere Docker Desktop/Engine en marcha y Node.js en el host para ejecutar los scripts.

```bash
# Staging en http://localhost:5001/
node scripts/deploy.mjs staging
node scripts/smoke.mjs http://localhost:5001

# Producción en http://localhost:5000/
node scripts/deploy.mjs prod
node scripts/smoke.mjs http://localhost:5000

# Parar ambos entornos
node scripts/deploy.mjs down
```

Abre **http://localhost:5001/** (staging) o **http://localhost:5000/** (producción). El contenedor publica solo en `127.0.0.1`, usa usuario no root y guarda la base SQLite en el volumen `app-data` (`/data/app.db`), que sobrevive a `down`.

Para borrar los datos de un entorno local: `docker compose -p app-staging down -v` (o `-p app-prod`). Rollback de producción: `node scripts/deploy.mjs rollback` (restaura `app:prod-previous` si existe).

## Cómo ejecutar los tests

```bash
npm test            # Vitest: 9 ficheros, 67 tests (unitarias + integración con SQLite temporal)
npm run lint        # TypeScript sin errores
npm run typecheck   # igual que lint
npm run build       # compila a dist/ y copia las migraciones
```

Los tests E2E de Playwright están en `e2e/` y necesitan una instancia arrancada con la base **sembrada y vacía** (no borran datos; el primer test exige lista vacía):

```bash
npm run e2e:install   # descarga Chromium la primera vez

# Contra staging Docker con base limpia:
docker compose -p app-staging down -v
node scripts/deploy.mjs staging
npm run e2e           # usa http://localhost:5001 por defecto
```

- Si no puedes descargar Chromium pero tienes Microsoft Edge: `E2E_CHANNEL=msedge npm run e2e`.
- Contra un servidor local: `E2E_BASE_URL=http://localhost:3000 npm run e2e`.
- En Windows PowerShell, ajusta las variables con `$env:E2E_CHANNEL = "msedge"` antes del comando.

## Estructura de carpetas

```text
.
├─ public/                 # Página única sin build: index.html, styles.css, app.js, format.js
├─ src/
│  ├─ api/
│  │  ├─ app.ts            # Composición Fastify, rutas y manejo de errores
│  │  ├─ server.ts         # Arranque HTTP
│  │  ├─ config.ts         # Configuración por variables de entorno
│  │  ├─ db/               # Conexión SQLite, migraciones y seed
│  │  ├─ domain/           # Dinero, reparto, saldos y fechas (puro)
│  │  ├─ http/             # Errores y envelope HTTP
│  │  ├─ modules/          # expenses (validación, repositorio, rutas) y balances
│  │  └─ __tests__/        # Tests de integración de health/members
│  ├─ web/                 # Tests de format.js y de la página
│  └─ vitest.config.ts
├─ e2e/                    # Tests Playwright (mvp.spec.ts, playwright.config.ts)
├─ scripts/                # deploy.mjs, smoke.mjs, copy-migrations.mjs
├─ docs/                   # Visión, requisitos, diseño UX, arquitectura, backlog, API, QA y seguridad
├─ Dockerfile
├─ docker-compose.yml
├─ pipeline.yml
└─ .github/workflows/ci.yml
```

## API

| Método | Ruta | Uso |
|---|---|---|
| GET | `/health`, `/api/health` | Estado de la API y SQLite |
| GET | `/api/members` | Miembros (`id`, `name`, `position`) |
| GET | `/api/expenses` | Gastos con sus cuotas, del más reciente al más antiguo |
| POST | `/api/expenses` | Crea un gasto: `{ concept, amount, payerId, spentOn? }` (`amount` en céntimos enteros) |
| GET | `/api/balances` | Pagado, adeudado, neto y total por miembro |

Detalle de errores y respuestas: [`docs/api.md`](docs/api.md).

## Variables de entorno

| Variable | Defecto | Descripción |
|---|---|---|
| `HOST` | `127.0.0.1` (`0.0.0.0` en Compose) | Interfaz donde escucha el servidor |
| `PORT` | `3000` | Puerto HTTP fuera de Docker |
| `DATABASE_PATH` | `./data/app.db` | Ruta del fichero SQLite (el directorio se crea solo) |
| `SEED_DEMO` | `0` (`1` en Compose) | Si vale `1`, siembra Ana, Luis y Bea al arrancar |
| `LOG_LEVEL` | `info` | Nivel de log de Fastify |
| `TZ` | `Europe/Madrid` | Zona horaria para «hoy» |

No hay secretos. `.env.staging` y `.env.prod` solo contienen variables de Compose (`APP_PORT`, `APP_IMAGE`, `APP_VERSION`).

## Limitaciones reales

- **Sin autenticación:** cualquiera que acceda a la URL puede leer y crear gastos. Pensada solo para uso local/loopback; no exponer a LAN ni a Internet sin añadir autenticación y TLS.
- **Piso y miembros fijos:** Ana, Luis y Bea; no hay grupos ni gestión de miembros. Si no se ejecuta el seed, no hay miembros y no se pueden crear gastos.
- **Reparto siempre igualitario** entre los 3; sin reparto parcial ni liquidaciones.
- **No hay edición ni borrado de gastos**, solo alta y listado. Por eso los E2E necesitan una base vacía.
- **La página solo muestra el saldo de Ana**; la API devuelve los saldos de los tres.
- **Seguridad pendiente:** sin rate limiting ni cabeceras de hardening (CSP/helmet).
- **Sin carga automática de `.env`**; se usan variables de entorno del proceso.
- **SQLite local:** un solo proceso servidor; no está pensada para despliegue multiinstancia.

## Cómo se construyó

El proyecto lo construyó un equipo de **16 agentes de IA definidos en Markdown** y ejecutados con **opencode**, usando **modelos gratuitos**, bajo mi dirección y revisión.

> **Nota:** Es posible configurar un equipo similar utilizando otros agentes de IA, como Claude Code o Cursor, mediante la definición de subagentes en `.claude/agents/` y los ajustes necesarios en su configuración. No obstante, esta alternativa no se ha probado ni validado en el contexto de este proyecto.

## Documentación

- [Visión](docs/00-vision.md) · [Requisitos](docs/01-requisitos.md) · [Diseño UX](docs/02-diseno-ux.md) · [Arquitectura](docs/03-arquitectura.md)
- [Backlog MVP](docs/04-backlog.md) · [Entorno local](docs/05-entorno.md) · [Contrato de API](docs/api.md)
- [Informe QA](docs/07-informe-qa.md) · [Informe de seguridad](docs/09-seguridad.md) · [Changelog](CHANGELOG.md)
