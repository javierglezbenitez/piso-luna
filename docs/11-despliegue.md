# 11 — Despliegue (Fase 11)

- **Fecha:** 2026-12-15
- **Responsable:** `release-manager`
- **Versión:** `v0.1.0` (SemVer, `package.json` sin cambios; ya estaba en `0.1.0`)
- **Commit desplegado:** `3d622a2` (`feat(web): integrate T-03 page formatting and tests`)
- **Tag:** `v0.1.0` creado localmente en `3d622a2` (`git tag -a v0.1.0 -m "Release v0.1.0 - Piso Luna MVP"`). No se hizo `git push` del tag ni de la rama (restricción de la oficina).

## 1. Prerrequisitos (gate de release)

| Prerrequisito | Estado | Evidencia |
|---|---|---|
| QA | **APTO** | `docs/07-informe-qa.md` (63/63 Vitest, e2e 3/3, smoke staging/prod OK en fase 7) |
| Seguridad | **APTO CON RESERVAS** (no bloqueado) | `docs/09-seguridad.md` (sin secretos; dependencias actualizadas el 2026-12-28 y `npm audit` en 0 vulnerabilidades; sin auth, aceptable solo en loopback) |
| `npm run typecheck` | **OK** | Ejecutado en esta fase, salida limpia (`tsc --noEmit -p tsconfig.json`) |
| `npm test` | **OK** | Ejecutado en esta fase: **8 ficheros, 63/63 tests en verde** (Vitest 3.0.5, duración 2.34 s) |
| Docker disponible | **OK** | `node scripts/deploy.mjs staging` construyó y levantó el contenedor (comando `docker --version` directo denegado por política del shell, pero Docker funcionó vía scripts) |

Decisión: se cumplen los gates (QA APTO, seguridad no BLOQUEADO, CI local en verde). Se procede al despliegue local.

## 2. Pasos ejecutados (CD real)

Comandos ejecutados en orden, según `pipeline.yml` (`cd`):

| # | Paso | Comando | Resultado | Evidencia |
|---|---|---|---|---|
| 1 | Tag de release | `git tag -a v0.1.0 -m "Release v0.1.0 - Piso Luna MVP"` | **OK** | `git tag --list "v*"` → `v0.1.0` |
| 2 | Deploy staging | `node scripts/deploy.mjs staging` | **OK** | Imagen `app:staging` construida (`docker build -t app:staging .`), contenedor `app-staging-app-1` recreado y arrancado. Salida final: `staging desplegado en http://localhost:5001` |
| 3 | Smoke staging | `node scripts/smoke.mjs http://localhost:5001` | **OK** | `smoke OK: http://localhost:5001` (comprueba `GET /health` responde `{"status":"ok"}`) |
| 4 | Deploy producción | `node scripts/deploy.mjs prod` | **OK** | Etiqueta `app:staging` como `app:prod` (y guarda `app:prod-previous` si existía), contenedor `app-prod-app-1` recreado. Salida final: `producción desplegada en http://localhost:5000` |
| 5 | Smoke producción | `node scripts/smoke.mjs http://localhost:5000` | **OK** | `smoke OK: http://localhost:5000` |

No se ejecutó rollback porque el smoke de producción pasó.

## 3. URLs locales

| Entorno | URL | Estado |
|---|---|---|
| Staging | `http://localhost:5001` | Desplegado, smoke OK |
| Producción local | `http://localhost:5000` | Desplegado, smoke OK |
| Health (prod) | `http://localhost:5000/health` | Comprobado por smoke (`status: ok`) |
| Health (staging) | `http://localhost:5001/health` | Comprobado por smoke (`status: ok`) |

Ambos entornos bindean a `127.0.0.1` (ver `docker-compose.yml`), coherente con la reserva de seguridad S-03 (MVP sin autenticación).

## 4. Rollback

- **¿Se usó?** No. El smoke de producción fue OK.
- **Cómo ejecutarlo** (si `smoke_prod` falla o se detecta un problema):
  ```bash
  node scripts/deploy.mjs rollback
  ```
  Restaura la imagen `app:prod-previous` y vuelve a levantar producción en `http://localhost:5000`. Si no existe imagen anterior, detiene producción y sale con error (no deja un servicio en estado desconocido).
- **Verificación post-rollback recomendada:** `node scripts/smoke.mjs http://localhost:5000` y comprobar `http://localhost:5000/health`.

## 5. Observaciones y limitaciones

- No se hizo `git push` ni se publicó en ningún servicio externo (restricción cumplida).
- No se modificó código de la app ni tests.
- El tag `v0.1.0` existe solo en el repositorio local.
- Seguridad en `APTO CON RESERVAS`: antes de exponer fuera de `localhost` hay que actualizar `fastify`/`@fastify/static` y añadir control de acceso (ver `docs/09-seguridad.md`, S-01/S-02/S-03).
- El despliegue usa la imagen Docker local; no hay registro de imágenes ni host externo.
- `CHANGELOG.md` y `package.json` ya reflejan `0.1.0`/estado del MVP; no se modificaron.

## 6. Resultado

**Release `v0.1.0` publicado en local (staging + producción Docker) con smoke tests OK. Sin rollback.**
