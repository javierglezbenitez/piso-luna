# 05 — Entorno local

Todo el MVP corre en local con herramientas gratuitas: **Node 24 LTS**, **npm**,
**Docker + Compose** y **git**. Sin servicios externos, credenciales ni licencias de pago.

## 1. Requisitos

| Herramienta | Versión objetivo | Comprobación |
|---|---|---|
| Node.js | 24 LTS (en este equipo se validó con `v26.13.1`) | `node --version` |
| npm | 11.x (validado con `11.20.0`) | `npm --version` |
| Docker + Compose | Docker Desktop / Engine con `docker compose` (validado con `v5.7.1`) | `docker compose version` |
| git | reciente | `git --version` |

> `better-sqlite3` se fijó en `13.2.0` (exacta) porque `12.0.0` no tiene prebuilt para
> Node 26 y fallaba al compilar sin Visual Studio. `13.2.0` incluye binarios precompilados
> para Windows, Linux y macOS (x64/arm64) y requiere Node `>=22`.

## 2. Instalación

```bash
npm ci --ignore-scripts
```

`--ignore-scripts` es necesario: `better-sqlite3` 13.x ya trae el binario precompilado y
`esbuild` usa paquetes opcionales por plataforma; sin ese flag npm intenta ejecutar
`node-gyp rebuild` y falla si no hay Python/compilador C++ (como en `node:24-bookworm-slim`).
Es la misma opción usada en `Dockerfile`, `.github/workflows/ci.yml` y `pipeline.yml`.
`package-lock.json` está versionado para que `npm ci` sea reproducible.

## 3. Variables de entorno

El servidor lee las variables de `process.env`; **no carga `.env` automáticamente**. Usa
`.env.example` como referencia y exporta las variables en tu shell. `.env` está ignorado por git
para no subir secretos. No hay secretos en la configuración.

| Variable | Defecto | Uso |
|---|---|---|
| `HOST` | `127.0.0.1` (`0.0.0.0` en Compose) | Interfaz de escucha; por defecto solo loopback |
| `PORT` | `3000` | Puerto HTTP fuera de Docker |
| `DATABASE_PATH` | `./data/app.db` | Fichero SQLite; el directorio se crea solo |
| `SEED_DEMO` | `0` (`1` en Docker Compose) | Si vale `1`, siembra Ana, Luis y Bea al arrancar |
| `LOG_LEVEL` | `info` | `trace`, `debug`, `info`, `warn` o `error` |
| `TZ` | `Europe/Madrid` | Zona horaria del proceso |

`.env.staging` y `.env.prod` solo contienen variables de Compose (`APP_PORT`, `APP_IMAGE`,
`APP_VERSION`): staging en `5001` y producción en `5000`. Nunca llevan secretos.

## 4. Base de datos: migración y seed

```bash
npm run db:migrate   # crea members, expenses y expense_shares (idempotente)
npm run seed         # inserta Ana, Luis y Bea (idempotente)
```

Ambos leen `DATABASE_PATH` (por defecto `./data/app.db`, ignorado por git). La migración usa
`PRAGMA user_version` y el seed usa `ON CONFLICT DO NOTHING`; ejecutarlos dos veces no
duplica nada.

Salida real comprobada en esta fase:

```text
migrations applied: schema version 1 (./data/app.db)
migrations up to date: schema version 1 (./data/app.db)
seed: 3 member(s) inserted (./data/app.db)
seed: members already present (./data/app.db)
```

## 5. Desarrollo, tests y build

```bash
npm run dev        # tsx watch en http://localhost:3000
npm run lint       # tsc --noEmit
npm run typecheck  # tsc --noEmit
npm test           # Vitest: unitarias + integración con SQLite temporal
npm run build      # compila TypeScript a dist/ y copia migraciones
npm start          # node dist/api/server.js (requiere build previo)
```

`npm test` incluye `src/**/*.spec.ts` y excluye `e2e/**`, `dist/` y
`_backup-2026-12-15/`. Estado actual: **67/67 tests en verde** (9 ficheros; incluye los tests
añadidos en la revisión previa a publicación).

## 6. Docker local

Staging y producción son dos proyectos Compose (`app-staging`, `app-prod`) sobre la misma
imagen base; la imagen final se construye con `node:24-bookworm-slim` y `npm ci --omit=dev
--ignore-scripts`.

```bash
# Staging en http://localhost:5001
node scripts/deploy.mjs staging
node scripts/smoke.mjs http://localhost:5001

# Producción en http://localhost:5000 (etiqueta la imagen de staging como app:prod)
node scripts/deploy.mjs prod
node scripts/smoke.mjs http://localhost:5000

# Rollback: restaura app:prod-previous en 5000
node scripts/deploy.mjs rollback

# Parar ambos
node scripts/deploy.mjs down
```

La base de datos vive en el volumen `app-data` montado en `/data` y sobrevive a
`docker compose down`. Para limpiarlo en local: `docker compose -p app-staging down -v`
(y lo mismo con `-p app-prod`).

## 7. `pipeline.yml`

`pipeline.yml` es el manifiesto local canónico (lo ejecuta una persona o un agente; no es
un workflow de GitHub Actions). El CI real está en `.github/workflows/ci.yml` (GitHub
Actions, `ubuntu-latest`, Node 24, caché npm, `npm ci --ignore-scripts`).

| Bloque | Paso | Comando |
|---|---|---|
| `ci` | install | `npm ci --ignore-scripts` |
| `ci` | lint | `npm run lint` |
| `ci` | typecheck | `npm run typecheck` |
| `ci` | test | `npm test` |
| `ci` | build | `npm run build` |
| `cd` | deploy_staging | `node scripts/deploy.mjs staging` |
| `cd` | smoke_staging | `node scripts/smoke.mjs http://localhost:5001` |
| `cd` | deploy_prod | `node scripts/deploy.mjs prod` |
| `cd` | smoke_prod | `node scripts/smoke.mjs http://localhost:5000` |
| `rollback` | restore_prod | `node scripts/deploy.mjs rollback` |

## 8. Rollback

Si `smoke_prod` falla:

```bash
node scripts/deploy.mjs rollback
```

Restaura `app:prod-previous` y vuelve a levantar el puerto 5000. Si no hay imagen anterior,
detiene producción y sale con error para que nadie asuma que hay servicio.

## 9. Sin Docker

```bash
npm run build && npm start   # http://localhost:3000
```

Los puertos 5001/5000 y los pasos `cd`/`rollback` son específicos de Docker. `GET /health`
y `GET /api/health` responden `{"status":"ok","db":"ok"}`; `scripts/smoke.mjs` comprueba
`status === "ok"`.

## 10. Pruebas end-to-end

La suite de Playwright vive en `e2e/` y no forma parte del pipeline (necesita Docker y un
navegador). Se lanza a mano contra staging con base limpia:

```bash
npm run e2e:install                 # descarga Chromium (una sola vez)
docker compose -p app-staging down -v
node scripts/deploy.mjs staging
npm run e2e                         # Playwright contra http://localhost:5001
```

Por defecto se usa el Chromium empaquetado de Playwright. Si no está disponible y hay un
Microsoft Edge instalado, se puede usar con `E2E_CHANNEL=msedge npm run e2e`. Contra un servidor
local: `E2E_BASE_URL=http://localhost:3000 npm run e2e`.
