# 12 — Operación y mantenimiento (Fase 12)

- **Fecha:** 2026-12-15
- **Responsable:** `sre`
- **Proyecto:** Piso Luna (MVP de gastos compartidos)
- **Versión desplegada:** `v0.1.0` (tag local `v0.1.0`, commit `3d622a2`)
- **Referencia:** `docs/05-entorno.md`, `docs/07-informe-qa.md`, `docs/09-seguridad.md`, `docs/11-despliegue.md`, `pipeline.yml`, `docker-compose.yml`, `scripts/deploy.mjs`, `scripts/smoke.mjs`

## 1. Estado actual

| Elemento | Valor |
|---|---|
| Versión | `v0.1.0` (`package.json` / tag local) |
| Commit desplegado | `3d622a2` |
| Producción local (Docker) | `http://localhost:5000` |
| Staging local (Docker) | `http://localhost:5001` |
| Health producción | `http://localhost:5000/health` |
| Health staging | `http://localhost:5001/health` |
| Respuesta esperada de health | `{"status":"ok","db":"ok"}` (código 200) |
| Estado de salud (último despliegue) | **OK** — smoke staging y producción pasaron en fase 11 (`smoke OK: http://localhost:5001`, `smoke OK: http://localhost:5000`) |
| Bind de red | `127.0.0.1` (solo loopback; ver `docker-compose.yml`) |
| Base de datos | SQLite en volumen Docker `app-data` montado en `/data/app.db` |
| Modo local (sin Docker) | `http://localhost:3000` (por defecto) |

**Veredicto operativo:** servicio desplegado y sano en local. Hay incidencias abiertas de seguridad/mantenimiento que no impiden la operación local, pero sí condicionan cualquier exposición fuera de `localhost` (ver sección 6).

## 2. Cómo arrancar, parar y ver logs

### 2.1 Docker (recomendado para staging/prod local)

Los scripts usan Docker Compose con dos proyectos: `app-staging` (`.env.staging`, puerto 5001) y `app-prod` (`.env.prod`, puerto 5000). Ambos usan la misma `docker-compose.yml` y el volumen `app-data`.

```bash
# Arrancar / redesplegar staging (construye imagen app:staging)
node scripts/deploy.mjs staging
# o: npm run deploy:staging

# Arrancar / redesplegar producción (etiqueta app:staging -> app:prod, guarda app:prod-previous)
node scripts/deploy.mjs prod
# o: npm run deploy:prod

# Parar staging y producción (conserva el volumen app-data)
node scripts/deploy.mjs down

# Ver estado de contenedores
docker compose -p app-staging ps
docker compose -p app-prod ps

# Ver logs (seguir en tiempo real)
docker compose -p app-staging logs -f --tail=200
docker compose -p app-prod logs -f --tail=200

# Ver logs desde una hora concreta (ejemplo)
docker compose -p app-prod logs --since=1h
```

Notas:
- `deploy.mjs down` ejecuta `docker compose down` en ambos proyectos; **no borra** el volumen `app-data`.
- Para borrar también el volumen (borra datos): `docker compose -p app-staging down -v` / `docker compose -p app-prod down -v`. **No ejecutar sin confirmación explícita del Jefe de Proyecto** (pérdida de datos).
- Los contenedores usan `restart: unless-stopped`.

### 2.2 Modo local (sin Docker)

```bash
npm ci --ignore-scripts
npm run db:migrate
npm run seed              # opcional: crea Ana, Luis y Bea si no existen
npm run build
npm start                 # http://localhost:3000
```

Para desarrollo con recarga:

```bash
npm run dev               # tsx watch en http://localhost:3000
```

Variables relevantes (ver `.env.example`): `PORT` (defecto 3000), `DATABASE_PATH` (defecto `./data/app.db`), `SEED_DEMO` (`0`/`1`), `LOG_LEVEL` (`info` por defecto), `TZ` (`Europe/Madrid`).

## 3. Comprobaciones de salud y smoke

### 3.1 Health check

```bash
# Producción
curl http://localhost:5000/health
curl http://localhost:5000/api/health

# Staging
curl http://localhost:5001/health
```

Resultado esperado: HTTP 200 con cuerpo JSON que contenga `"status":"ok"` y `"db":"ok"`. Si `db` no está OK o no responde, tratar como incidencia.

### 3.2 Smoke test automatizado

```bash
node scripts/smoke.mjs http://localhost:5001   # staging
node scripts/smoke.mjs http://localhost:5000   # producción
# o: npm run smoke:staging / npm run smoke:prod
```

Comportamiento (`scripts/smoke.mjs`): hace `GET /health` cada 1 s durante hasta 30 s; exige HTTP 200 y `body.status === "ok"`. Sale con código 0 (`smoke OK`) o 1 (`smoke FALLIDO`).

### 3.3 Comprobación funcional mínima (manual)

1. Abrir `http://localhost:5000/`.
2. Confirmar que se ven los miembros (Ana, Luis, Bea) y el pie «La suma de saldos es 0,00 €».
3. Crear un gasto de prueba solo si el entorno es de pruebas y se acuerda con el Jefe de Proyecto; si no, limitarse a la lectura (`GET /api/members`, `GET /api/balances`).

### 3.4 Comprobación tras despliegue

Ejecutar siempre en este orden:

```bash
node scripts/deploy.mjs staging
node scripts/smoke.mjs http://localhost:5001
node scripts/deploy.mjs prod
node scripts/smoke.mjs http://localhost:5000
```

Si falla el smoke de producción, aplicar rollback (sección 5).

## 4. Backup y restore básico (SQLite)

### 4.1 Datos a proteger

- **Fichero DB (contenedor):** `/data/app.db` (volumen Docker `app-data`).
- **Fichero DB (modo local):** `./data/app.db` (o el valor de `DATABASE_PATH`).
- **Esquema/migraciones:** versionadas en código (`src/api/db/migrations/`); se pueden recrear con `npm run db:migrate`.
- **Semilla:** `npm run seed` recrea solo los 3 miembros de demo (idempotente). No recupera gastos.

### 4.2 Backup (Docker, recomendado con app parada)

La forma más segura es copiar el fichero con el contenedor detenido, para evitar una copia inconsistente.

```bash
# 1) Parar (conserva volumen). Coordinar ventana con Jefe de Proyecto.
node scripts/deploy.mjs down

# 2) Copiar la DB desde el volumen a un fichero local de backup
docker run --rm -v app-prod_app-data:/data -v ${PWD}:/backup alpine cp /data/app.db /backup/app.db.backup-YYYYMMDD-HHMM

# 3) Levantar de nuevo
node scripts/deploy.mjs prod
node scripts/smoke.mjs http://localhost:5000
```

Notas:
- El nombre real del volumen puede ser `<proyecto>_app-data` (p. ej. `app-prod_app-data` o `app-staging_app-data`). Comprobar con `docker volume ls`.
- Si existen ficheros `-wal` o `-shm` junto a `app.db`, copiarlos también. La configuración actual no fuerza WAL, pero conviene comprobar.
- Alternativa en caliente (solo si `sqlite3` está disponible): `sqlite3 ./data/app.db ".backup './data/app.db.backup'"`. No usar copia simple del fichero mientras hay escrituras.

### 4.3 Restore

```bash
# 1) Parar la app
node scripts/deploy.mjs down

# 2) Restaurar el fichero en el volumen (sobrescribe la DB actual)
docker run --rm -v app-prod_app-data:/data -v ${PWD}:/backup alpine cp /backup/app.db.backup-YYYYMMDD-HHMM /data/app.db

# 3) Levantar y verificar
node scripts/deploy.mjs prod
node scripts/smoke.mjs http://localhost:5000
```

Precauciones:
- Hacer backup del estado actual antes de restaurar.
- No mezclar backups de esquemas incompatibles; esta versión usa `PRAGMA user_version` = 1.
- Restaurar implica volver al estado de datos del momento del backup (se pierden gastos posteriores).
- No ejecutar `down -v` salvo petición explícita: elimina el volumen.

### 4.4 Modo local (sin Docker)

```bash
# Backup (app parada)
copy .\data\app.db .\data\app.db.backup-YYYYMMDD-HHMM

# Restore (app parada)
copy .\data\app.db.backup-YYYYMMDD-HHMM .\data\app.db
```

## 5. Rollback

### 5.1 Cuándo hacer rollback

- El smoke de producción falla tras un despliegue (`node scripts/smoke.mjs http://localhost:5000` sale con error).
- `/health` no responde `{"status":"ok","db":"ok"}` tras desplegar.
- La página o la API devuelve errores 5xx de forma repetida tras un cambio.

### 5.2 Comando

```bash
node scripts/deploy.mjs rollback
# o: npm run deploy:rollback
```

Efecto (`scripts/deploy.mjs`): si existe la imagen `app:prod-previous`, la reetiqueta como `app:prod` y recrea el contenedor de producción en `http://localhost:5000`. Si no existe imagen anterior, detiene producción y sale con error (no deja servicio en estado desconocido).

### 5.3 Verificación post-rollback

```bash
node scripts/smoke.mjs http://localhost:5000
curl http://localhost:5000/health
```

Confirmar también la página principal en `http://localhost:5000/`. Registrar la incidencia (sección 6).

## 6. Incidencias conocidas / vigilancia

### 6.1 Incidencias abiertas

| ID | Severidad | Resumen | Impacto operativo | Detalle |
|---|---|---|---|---|
| OPS-001 | Alta | Resuelta (2026-12-28): dependencias de runtime actualizadas (`fastify@5.12.10`, `@fastify/static@11.0.0`); `npm audit` en 0 | — | `docs/incidencias/OPS-001-dependencias-runtime-vulnerables.md` |
| OPS-002 | Media | API sin autenticación ni control de acceso | Bajo en localhost (bind 127.0.0.1); alto si se expone | `docs/incidencias/OPS-002-sin-autenticacion.md` |

### 6.2 Qué vigilar

- **Health:** `GET /health` debe devolver 200 y `{"status":"ok","db":"ok"}`. Si falla, revisar logs de `app-prod`.
- **Errores 5xx / arranques en bucle:** `docker compose -p app-prod logs --tail=200`. El contenedor tiene `restart: unless-stopped`; un bucle de reinicio indica fallo de arranque (DB, migración, puerto).
- **Crecimiento de la DB:** `data/app.db` crece con los gastos. No hay límite de tamaño ni rotación; vigilar en uso prolongado.
- **Permisos del volumen:** si el contenedor no puede leer/escribir `/data/app.db`, la API fallará. Revisar propietario/permisos del volumen.
- **Exposición accidental:** confirmar que los puertos publicados siguen siendo `127.0.0.1:5000` y `127.0.0.1:5001` (no `0.0.0.0`).
- **Dependencias:** las vulnerabilidades de OPS-001 están aceptadas solo para local; revisar antes de cualquier cambio de exposición.
- **Ausencia de rate limit / cabeceras de hardening:** aceptado en MVP local. Si se observa abuso o se cambia el despliegue, escalar al backlog (S-04/S-05 de seguridad).

### 6.3 Limitaciones conocidas (no incidencias nuevas)

- Sin autenticación (diseño MVP).
- Sin rate limiting ni cabeceras de hardening (CSP/helmet).
- Sin backups automáticos programados.
- Sin monitorización externa/alertas (entorno local).
- `SEED_DEMO` por defecto es `1` en Compose: al arrancar siembra Ana/Luis/Bea (idempotente). No borra datos existentes.

## 7. Tareas de mantenimiento futuras

Prioridad sugerida (para backlog, no urgentes salvo cambio de exposición):

1. **[Alta] Actualizar dependencias de runtime** (`fastify`, `@fastify/static`) y revalidar tests/smoke. (OPS-001 / S-01, S-02)
2. **[Alta] Actualizar devDependencies** (`vitest`, `@playwright/test`, `tsx`) para limpiar avisos de CI/dev. (S-06)
3. **[Media] Añadir control de acceso** antes de exponer fuera de localhost; mantener bind loopback hasta entonces. (OPS-002 / S-03)
4. **[Media] Hardening HTTP**: cabeceras de seguridad (CSP, `X-Content-Type-Options`, `frame-ancestors`, `Referrer-Policy`, `Permissions-Policy`) vía `@fastify/helmet` o equivalente. (S-04)
5. **[Media] Rate limiting** en endpoints de escritura. (S-05)
6. **[Media] Backups periódicos**: definir rutina (copia del volumen/DB) y probar restore; considerar `sqlite3 .backup`.
7. **[Baja] Seguridad en CI**: `npm audit --omit=dev`, secret scanning, Dependabot/Renovate. (S-06, S-08)
8. **[Baja] Revisión de historial git** para secretos (gitleaks sobre historial completo). (S-08)
9. **[Baja] Revisar `SEED_DEMO` por defecto** para entornos compartidos (poner `0` por defecto fuera de demo).
10. **[Baja] Documentar/automatizar verificación post-despliegue** (health + smoke + comprobación manual mínima) como checklist de release.
