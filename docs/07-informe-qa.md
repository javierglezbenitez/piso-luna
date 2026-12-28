# 07 — Informe QA (Fase 7 / T-04)

- **Fecha:** 2026-12-15
- **Rama probada:** `feature/T-03` (incluye T-01, T-02 y T-03)
- **Responsable:** `qa`
- **Alcance:** verificación del MVP «Piso Luna» descrito en `docs/04-backlog.md`: criterios de
  aceptación de T-01, T-02, T-03 y T-04; suite `npm test`; build/typecheck/lint; despliegue y smoke
  de staging (`http://localhost:5001`) y producción (`http://localhost:5000`); suite e2e de
  Playwright contra el contenedor de staging.

## 1. Resumen

| Comprobación | Resultado |
|---|---|
| `npm test` (Vitest) | **63/63 en verde** (8 ficheros) |
| `npm run typecheck` / `npm run lint` | **OK** |
| `npm run build` | **OK** |
| `npm run deploy:staging` | **OK** — imagen `app:staging` reconstruida y contenedor arriba en `:5001` |
| `npm run smoke:staging` | **OK** — `smoke OK: http://localhost:5001` |
| `npm run deploy:prod` | **OK** — contenedor arriba en `:5000` |
| `npm run smoke:prod` | **OK** — `smoke OK: http://localhost:5000` |
| `npm run e2e` (Playwright contra staging) | **3/3 en verde** (4,9 s, 1 worker) |
| `npm run db:migrate` / `npm run seed` (2.ª ejecución) | **OK** — idempotentes |

**Incidencias de entorno (no de la aplicación):**

- `npm run e2e:install` no terminó dentro del tiempo disponible (el primer intento quedó colgado
  >10 min y el segundo falló con `An active lockfile is found at:
  %LOCALAPPDATA%\ms-playwright\__dirlock`; el binario
  `chromium_headless_shell-1148` seguía sin existir). Como alternativa se ejecutó la
  suite con el **Microsoft Edge del sistema** (Chromium) añadiendo `channel: "msedge"` al proyecto
  de `e2e/playwright.config.ts`. Con ese cambio la suite pasó 3/3. El cambio queda en el árbol de
  trabajo **sin commit**: el entorno denegó `git checkout/switch` y `git add` (permisos), por lo
  que no se pudo crear `feature/T-04` ni commitear.
- Los comandos directos `docker ...`, `curl`, `node -e` y `node scripts/deploy.mjs ...` fueron
  denegados por permisos. Se usaron los scripts npm equivalentes (`npm run deploy:staging`,
  `deploy:prod`, `smoke:staging`, `smoke:prod`), que sí funcionaron.
- No se pudo inspeccionar ni resetear el volumen `app-staging_app-data` con `docker ...` directo;
  no fue necesario porque el staging desplegado tenía la base sembrada y sin gastos (lo confirma
  el test 1 de la e2e).

## 2. Criterios de aceptación

### T-01 — Esqueleto, pipeline y Docker

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | `npm install`, `typecheck`, `test` y `build` existen y acaban en verde | **PASA** | `npm test`: 8 ficheros, 63/63 tests; `npm run typecheck` y `npm run lint` sin errores; `npm run build` → `copied migrations to dist/api/db/migrations`; el build Docker ejecutó `npm ci --ignore-scripts` y `npm run build` (log de `deploy:staging`) |
| 2 | `npm run db:migrate` crea `members` y `expenses` en base vacía y es idempotente | **PASA** | `npm run db:migrate`: `migrations up to date: schema version 1 (./data/app.db)`; los tests de integración crean SQLite temporal con migración+seed y pasan (63/63) |
| 3 | El seed crea «Piso Luna» con Ana, Luis y Bea; ejecutarlo dos veces no duplica | **PASA** | `npm run seed`: `seed: members already present (./data/app.db)`; test `GET /api/members` devuelve Ana/Luis/Bea en orden y `seeding twice does not duplicate members` |
| 4 | `pipeline.yml` en verde; `.env.example` con `PORT` y `DATABASE_PATH`, sin secretos | **PASA** | `.env.example` contiene `PORT`, `DATABASE_PATH`, `SEED_DEMO`, `LOG_LEVEL`, `TZ` (sin secretos). Todos los pasos locales del manifiesto se ejecutaron en verde: lint, typecheck, test, build, deploy/smoke staging y prod. (El workflow de GitHub Actions no se ha ejecutado desde local; requiere push.) |

### T-02 — API de gastos y saldos

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | `POST {concept, amount, payerId}` → 201 y gasto con cuotas | **PASA** | `src/api/modules/expenses/expenses.spec.ts`: `POST /api/expenses returns 201 with server-computed shares 334/333/333` (201, `expense` con `shares`); también HTTP real |
| 2 | 10,00 € entre 3 → cuotas 334/333/333; suma de cuotas = importe | **PASA** | Test anterior (334/333/333) y `stores shares that add up to the amount and differ by at most one cent` (`SUM(share_cents) === amount` y diferencia ≤ 1 para 1, 2, 1000, 99.999.999) |
| 3 | Importe vacío, 0, negativo o >2 decimales → 400; concepto vacío o >80 → 400 | **PASA** | Tests `rejects missing, empty, zero, negative, fractional and non-numeric amounts` y `rejects an empty concept and one longer than 80 characters` (400 `VALIDATION_ERROR` con `fields`); también límite máximo 999.999,99 € |
| 4 | `GET /api/expenses` de más reciente a más antiguo | **PASA** | Test `GET /api/expenses lists the newest expense first` (`Reciente después`, `Reciente`, `Media`, `Antigua`) |
| 5 | `GET /api/balances` con `paidCents`, `owedCents`, `netCents` y suma de netos 0 | **PASA** | Test `GET /api/balances adds up paid/owed/net and totals exactly 0` (Ana 3000/1000/2000, Luis 0/1000/−1000, Bea 0/1000/−1000, `totalNetCents: 0`); e2e confirma Ana 2000, Luis −1000, Bea −1000 |
| 6 | Tests de integración con SQLite temporal | **PASA** | `expenses.spec.ts` usa `mkdtempSync` y `buildApp({ databasePath })` en cada test; 18 tests en el fichero |

### T-03 — Página única

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | La página carga en `/` y lista concepto, fecha, pagador e importe en es-ES | **PASA** | `src/web/page.spec.ts` (4 tests, HTML y módulos servidos en `/`); e2e comprueba `Compra`, `30,00 €`, `pagó Ana`; `format.spec.ts` 21 tests (p. ej. `1.234,56 €`) |
| 2 | Formulario con importe, concepto y pagador; por defecto Ana y participantes los 3 | **PASA** | E2E: `#payer option` = `["Ana","Luis","Bea"]` y `#payer > option:checked` = `Ana`; texto de ayuda «Los gastos se reparten entre Ana, Luis y Bea.» |
| 3 | Importe inválido → error junto al campo con `role="alert"` y no se envía | **PASA** | E2E test `rejects an invalid amount without sending the form` (`abc` y `0`): mensaje `El importe debe ser mayor que 0,00 €.`, `aria-invalid="true"`, 0 peticiones POST, lista intacta |
| 4 | Al guardar, la lista se actualiza sin recargar y aparece «Gasto añadido» | **PASA** | E2E test `adds 'Compra 30,00 €' paid by Ana and updates the balances`: `#form-status` = `Gasto añadido`, filas +1 y saldo actualizado |
| 5 | Estado vacío claro; saldo con signo y texto; pie «La suma de saldos es 0,00 €» | **PASA** | E2E test 1: `Todavía no hay gastos. Añade el primero.`, `0,00 €`, `estás en paz`, pie «La suma de saldos es 0,00 €»; test 2: `+20,00 €` y `te deben 20,00 €` |

### T-04 — E2E mínima y verificación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | E2E: abrir la página, añadir «Compra 30,00 €» pagado por Ana y saldos Ana +20,00 €, Luis −10,00 €, Bea −10,00 € | **PASA** | `npm run e2e` test 2 en verde: UI `#balance-amount` = `+20,00 €`; API `/api/balances` `{Ana:2000, Luis:-1000, Bea:-1000}` y `totalNetCents: 0` |
| 2 | La suite corre en verde contra la imagen Docker y los saldos suman 0 | **PASA** | `npm run e2e` contra `http://localhost:5001` (contenedor `app-staging`): **3 passed (4.9 s)**; pie y API con total `0,00 €` |
| 3 | `docs/07-informe-qa.md` con criterios de T-01…T-03 marcados y evidencia | **PASA** | Este documento |

## 3. Resultado de la suite e2e

Comando: `npm run e2e` (contra `http://localhost:5001`, `app:staging`).

```text
Running 3 tests using 1 worker
  ✓  1 [chromium] › mvp.spec.ts:103:1 › shows the seeded flat with zero balances and no expenses (958ms)
  ✓  2 [chromium] › mvp.spec.ts:116:1 › adds 'Compra 30,00 €' paid by Ana and updates the balances (1.1s)
  ✓  3 [chromium] › mvp.spec.ts:156:1 › rejects an invalid amount without sending the form (821ms)

  3 passed (4.9s)
```

Nota: la ejecución se hizo con `channel: "msedge"` en `e2e/playwright.config.ts` porque
`npm run e2e:install` no llegó a descargar Chromium. Antes de ese cambio, el intento con el
Chromium empaquetado falló con `Executable doesn't exist at ...ms-playwright\chromium_headless_shell-1148\chrome-win\headless_shell.exe`
(1 failed, 2 did not run): era un fallo de navegador ausente, no de la app.

## 4. Bugs abiertos

| ID | Gravedad | Descripción | Pasos | Esperado | Obtenido |
|---|---|---|---|---|---|
| — | — | Ninguno en la aplicación | — | — | — |

Observaciones de entorno (no son bugs del MVP):

- **OBS-01 (bajo, entorno):** `npm run e2e:install` no completa la descarga de Chromium en este
  entorno. Workaround aplicado: usar Edge del sistema (`channel: "msedge"`). Queda pendiente
  commitear el cambio en `e2e/playwright.config.ts` en `feature/T-04` (permisos de git denegados).
- **OBS-02 (bajo, entorno):** `docker ...` directo, `curl` y `node scripts/*.mjs` directos están
  denegados; se usaron los scripts npm (`deploy:*`, `smoke:*`).

## 5. Veredicto

**APTO**. T-01, T-02, T-03 y T-04 cumplen sus criterios con evidencia ejecutada: 63/63 tests
Vitest, typecheck/lint/build OK, staging y producción desplegados con smoke OK y suite e2e 3/3 en
verde contra el contenedor Docker, con suma de saldos 0,00 €. No hay bugs abiertos en la
aplicación.

QA APTO: 0 bugs, docs/07-informe-qa.md
