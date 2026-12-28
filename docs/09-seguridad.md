# 09 — Informe de seguridad (Fase 9)

- **Fecha:** 2026-12-15
- **Responsable:** `seguridad`
- **Alcance auditado (solo lectura):** `docs/03-arquitectura.md`, `docs/04-backlog.md`, `docs/05-entorno.md`, `docs/07-informe-qa.md`, `docs/reviews/mvp-2026-12-15.md`, `package.json`, `package-lock.json`, `src/api/**`, `public/**`, `Dockerfile`, `docker-compose.yml`, `pipeline.yml`, `.github/workflows/ci.yml`, `scripts/**`, `.env.example`, `.env.staging`, `.env.prod`, `.gitignore`.
- **Fuera de alcance:** modificar código/configuración, pruebas de penetración en vivo, revisión de infraestructura externa (no hay), autenticación/roles (no existen en el MVP).

## 1. Resumen ejecutivo

El MVP «Piso Luna» tiene una superficie pequeña y varios controles básicos bien aplicados: SQL parametrizado, validación de entrada en servidor, límites de tamaño de cuerpo, manejo de errores sin fuga de stack/SQL, frontend sin `innerHTML` y contenedor con usuario no root enlazado a `127.0.0.1`. No se encontraron secretos reales en los archivos de configuración versionados.

Sin embargo, `npm audit` reporta **11 vulnerabilidades** en dependencias (2 críticas, 4 altas, 5 moderadas). Las críticas/altas de **runtime** afectan a `fastify@5.2.1` (6 altas + 4 moderadas en el rango instalado) y `@fastify/static@8.0.3` (1 alta + 3 moderadas transitivas/directas). Varias de las vulnerabilidades de Fastify no son explotables tal como está usado el MVP (no hay schemas de Fastify, no hay auth hooks, no hay HTTP/2, no se usa `request.host/protocol` para decisiones de seguridad), pero la de `@fastify/static` (path traversal/bypass) sí aplica al componente que sirve la página estática. Las vulnerabilidades críticas (`vitest`, `tinypool`) y las altas de `playwright`/`esbuild`/`tsx` son de **desarrollo/CI**, no del runtime desplegado.

**Veredicto: APTO CON RESERVAS.** Apto para uso local/demo del MVP en la red prevista (loopback Docker, sin exposición pública), condicionado a actualizar dependencias de runtime antes de cualquier exposición fuera de `localhost` y a registrar las limitaciones de ausencia de autenticación.

## 2. Hallazgos

| ID | Severidad | Ubicación (evidencia) | Descripción | Recomendación |
|---|---|---|---|---|
| S-01 | Alta | `package.json` (`fastify` 5.2.1), `package-lock.json`; confirmado por `npm audit` | Fastify 5.2.1 tiene múltiples avisos: bypass de validación por `Content-Type`/tab (GHSA-mg2h-6x62-wpwc, GHSA-jx2c-rxcm-jvmq), bypass de schema/header (GHSA-9q9j-q6p8-xq58, GHSA-hwr6-493r-vm6h), colisión async de validación (GHSA-667r-xxjv-c9mm), bypass de auth en handlers not-found encapsulados con URLs malformadas (GHSA-p68q-wchp-6fh7), DoS HTTP/2 trailers (GHSA-4mh8-r7rc-xpvc), otros. **Impacto real en este MVP: bajo/medio**, porque la app no usa validación por schemas de Fastify, no define auth, no usa HTTP/2 ni confía en `request.protocol/host`; aun así la versión queda fuera de soporte de seguridad. | Actualizar `fastify` a una versión parcheada (>= 5.12.9 según `npm audit`; verificar compatibilidad). Añadir política de actualización periódica. |
| S-02 | Alta | `package.json` (`@fastify/static` 8.0.3), `src/api/app.ts:79-82` (sirve `public/` en `/`) | `@fastify/static` <= 10.1.1 tiene avisos de path traversal / bypass de guardas de ruta (GHSA-83w8-p2f5-377r alta; GHSA-x428-ghpx-8j92, GHSA-pr96-94w5-mx2h, GHSA-8pvw-jcv7-9cmj moderadas). La app expone archivos estáticos del directorio `public/`. No hay rutas con guardas personalizadas que saltar, pero el traversal/listado de directorio es relevante para un componente de servicio de ficheros. | Actualizar a `@fastify/static` parcheado (audit sugiere 11.0.0, cambio mayor: probar). Mantener `root` limitado a `public/` (ya está). Deshabilitar listado de directorios si no es necesario (revisar opciones por defecto de la versión actualizada). |
| S-03 | Media | Diseño MVP (`docs/04-backlog.md`: «sin login»), `src/api/app.ts` (rutas sin auth), `docker-compose.yml:12` | La API no tiene autenticación ni autorización: cualquiera con acceso a la URL puede listar miembros/gastos y crear gastos. Es coherente con el alcance del MVP, pero inseguro si se expone. El riesgo se mitiga parcialmente porque Compose publica en `127.0.0.1:${APP_PORT}:3000`. | Mantener el bind a loopback. Antes de exponer fuera de localhost, añadir control de acceso (aunque sea código compartido/capacidad como planteaba la arquitectura original, o auth mínima). Documentar explícitamente el supuesto «solo local/red de confianza». |
| S-04 | Media | `src/api/app.ts`, `docker-compose.yml`, `Dockerfile` | No se observan cabeceras de seguridad HTTP (CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, `Permissions-Policy`). La respuesta JSON de API sí fuerza `Cache-Control: no-store` (`app.ts:71-77`). La ausencia de CSP aumenta impacto ante un XSS futuro. | Añadir cabeceras de seguridad (vía `@fastify/helmet` o manuales). Definir una CSP mínima compatible con la página (`default-src 'self'`; sin inline scripts/estilos externos). |
| S-05 | Baja | `src/api/app.ts`, `src/api/modules/expenses/routes.ts` | No hay limitación de tasa (rate limiting). La arquitectura §6/§9 la mencionaba para lecturas de grupo; el MVP no la implementa. Permite abuso de fuerza bruta/log flooding/creación masiva de gastos si se expone. | Añadir rate limit en despliegues expuestos (p. ej. `@fastify/rate-limit`) o al menos en endpoints de escritura. |
| S-06 | Baja | `package.json` devDependencies; `npm audit` | Vulnerabilidades en toolchain de desarrollo: `vitest` (crítica en rangos reportados, incluye tinypool prototype pollution/RCE gadget y lectura de archivos en UI server), `@playwright/test`/`playwright` (alta), `esbuild`/`tsx` (moderada). No afectan al contenedor de runtime (`npm ci --omit=dev` en `Dockerfile:27`), pero sí al entorno de desarrollo/CI. | Actualizar devDependencies (`vitest` >= 3.2.7 según fix sugerido, `@playwright/test` >= 1.66.0, `tsx` parcheado). Evitar ejecutar Vitest UI en redes no confiables. |
| S-07 | Info | `docker-compose.yml:19`, `src/api/db/seed.ts` | `SEED_DEMO` por defecto es `1` en Compose (`${SEED_DEMO:-1}`) y el servidor siembra al arrancar si está activo (`server.ts:17-20`). Es idempotente y solo crea Ana/Luis/Bea, pero en un despliegue real podría sorprender. | Aceptable para demo local. Para entornos compartidos, poner `SEED_DEMO=0` por defecto o documentar el comportamiento. |
| S-08 | Info | `.env.staging`, `.env.prod`, `.env.example` | Los `.env.*` versionados no contienen secretos (solo puertos/imagen/versión). `.env` real está ignorado por `.gitignore`. No se observaron credenciales/API keys en código fuente ni en los ficheros auditados. | Mantener la regla: secretos solo en `.env` no versionado/secret manager. Añadir un chequeo automático de secretos en CI (gitleaks/trufflehog) en un ciclo futuro. |

## 3. Dependencias y secretos

### 3.1 Dependencias (`npm audit`)

Comando ejecutado (solo lectura): `npm audit --json`. Resultado: **11 vulnerabilidades** (2 críticas, 4 altas, 5 moderadas, 0 bajas). Total dependencias auditadas: 223 (88 prod, 136 dev, 79 opcionales).

| Paquete | Tipo | Severidad reportada | Fix sugerido por audit | Nota |
|---|---|---:|---|---|
| `fastify` 5.2.1 | runtime | alta/moderada | 5.12.9 (semver minor/patch) | Prioridad 1 para runtime. |
| `@fastify/static` 8.0.3 | runtime | alta/moderada | 11.0.0 (major) | Prioridad 1; requiere prueba de compatibilidad. |
| `glob` / `minimatch` (transitivas de static) | runtime/transitiva | moderada | vía `@fastify/static` 11.0.0 | Se resuelve al actualizar static. |
| `vitest` 3.0.5 | dev | crítica/moderada | 3.2.7 | No va a imagen prod (`--omit=dev`). |
| `tinypool` (transitiva vitest) | dev | crítica | vía vitest | No runtime. |
| `@vitest/mocker` (transitiva) | dev | moderada | vía vitest | No runtime. |
| `@playwright/test` / `playwright` 1.49.0 | dev | alta | 1.66.0 | No runtime. |
| `esbuild` / `tsx` | dev | moderada | tsx 4.23.16 | No runtime. |

**Limitación:** no se ejecutó un SCA adicional ni se verificó exploitabilidad en ejecución. `npm audit` solo cubre advisories conocidos.

### 3.2 Secretos y credenciales

- `.env.example`, `.env.staging`, `.env.prod`: sin secretos (solo configuración no sensible). Evidencia leída directamente.
- `.gitignore` ignora `.env`, `.env.*` (con excepción de example/staging/prod), `data/`, `*.db`, `*.log`. Adecuado para el MVP.
- Búsqueda por patrones (`password=`, `secret=`, `api_key=`, `sk-`, `AKIA`, `ghp_`) en el árbol: coincidencias solo en `node_modules/` y `e2e/playwright-report/` (artefacto), no en código fuente.
- **Limitación:** no pude ejecutar `git log --all`/`git ls-files` por restricciones del entorno de shell; no se descarta un secreto en historial antiguo por este medio. La revisión de historial queda como acción recomendada.

## 4. Controles presentes y huecos por alcance MVP

### Controles presentes

- **Validación de entrada en servidor:** `src/api/modules/expenses/validation.ts` valida tipos, rangos, longitud, fecha ISO real, no futura (`Europe/Madrid`), pertenencia del pagador y rechaza campos desconocidos (`ALLOWED_FIELDS`). `money.ts` exige enteros seguros en rango.
- **SQL seguro:** consultas con sentencias preparadas/parametrizadas (`better-sqlite3` `prepare` + `.all/.get/.run`), sin concatenación de entrada de usuario. `src/api/db/*`, `modules/*/repository.ts`.
- **Integridad de datos:** FK activadas (`foreign_keys=ON`), checks SQL (`amount_cents` rango, `spent_on` GLOB, `description` longitud), transacción para insertar gasto + cuotas (`repository.ts:143-155`), `PRAGMA busy_timeout/synchronous`.
- **Errores seguros:** handler central devuelve envelope controlado; 5xx se registra y devuelve mensaje genérico sin stack/SQL (`app.ts:106-129`, `http/errors.ts`).
- **Límite de cuerpo:** `bodyLimit: 64 * 1024` (`app.ts:39,66`).
- **No cache de API:** `Cache-Control: no-store` para `/api/*` (`app.ts:71-77`).
- **XSS mitigado en frontend:** renderizado con `textContent`/`createElement`/`replaceChildren`; no hay `innerHTML`, `dangerouslySetInnerHTML` ni `eval` en `public/app.js` y `public/index.html`.
- **Contenedor:** usuario no root (`USER node`), imagen slim, `npm ci --omit=dev --ignore-scripts`, datos en volumen `/data`.
- **Exposición de red limitada:** Compose bindea a `127.0.0.1` (`docker-compose.yml:12`), reduciendo exposición LAN.
- **CI:** lint, typecheck, tests y build en GitHub Actions (`.github/workflows/ci.yml`).

### Huecos aceptados por alcance MVP (no bloqueantes por sí solos en local)

- Sin autenticación/autorización (diseño explícito del MVP).
- Sin rate limiting.
- Sin cabeceras de hardening (CSP/helmet).
- Sin CSRF token (riesgo bajo al no haber cookies/sesión; API JSON same-origin).
- Sin auditoría de seguridad automatizada en CI (`npm audit`/SAST/secrets scan).
- Sin logs de seguridad estructurados más allá de pino/Fastify por defecto.
- Sin backups cifrados/rotación verificada (fuera de MVP; backup mencionado en arquitectura futura).

## 5. Acciones para backlog futuro (no arreglar ahora)

1. **Actualizar runtime:** subir `fastify` y `@fastify/static` a versiones parcheadas; ejecutar tests de integración tras el upgrade.
2. **Actualizar dev toolchain:** subir `vitest`, `@playwright/test`, `tsx` para limpiar advisories de CI/desarrollo.
3. **Añadir hardening HTTP:** CSP estricta, `nosniff`, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `Permissions-Policy` mínima.
4. **Rate limiting:** aplicar límites a POST/lecturas públicas si se expone el servicio.
5. **Control de acceso:** antes de salir de localhost, introducir un mecanismo de acceso (código de grupo/capacidad como en ADR-0004 o auth simple) y TLS.
6. **Seguridad en CI:** añadir `npm audit --omit=dev` (o equivalente), secret scanning y Dependabot/Renovate.
7. **Revisión de historial git:** comprobar que no hubo secretos commiteados en el pasado (`gitleaks` sobre historial completo).
8. **Revisar artefactos e2e en repo:** confirmar que `e2e/playwright-report/` y `test-results/` no estén versionados; mantenerlos ignorados.
9. **Política de dependencias:** fijar proceso de actualización y revisión de advisories para dependencias runtime.
10. **Registro de decisión de exposición:** documentar en despliegue que el MVP solo debe usarse en loopback/entorno de confianza mientras no exista auth.

## 6. Limitaciones de esta auditoría

- No se modificó código ni configuración.
- No se ejecutaron pruebas de explotación activas ni DAST.
- `npm audit --json` se ejecutó y aportó evidencia; no se pudo usar pipe/redirección por política del shell, pero el comando se ejecutó directamente.
- No se pudo inspeccionar historial git con comandos `git` por restricciones de permisos del entorno; la comprobación de secretos se limitó a archivos visibles y búsqueda por patrones en el árbol.
- No se revisó configuración TLS real de producción (el despliegue de referencia es local/loopback con Docker).

## 7. Veredicto final

**APTO CON RESERVAS**.

- Sin hallazgos de secretos expuestos en los archivos auditados.
- Sin vulnerabilidades críticas explotables confirmadas en el código propio del MVP.
- Existen vulnerabilidades **altas** en dependencias de **runtime** (`fastify`, `@fastify/static`) que deben tratarse antes de exposición no local; y vulnerabilidades críticas/altas en dependencias de desarrollo que deben tratarse en mantenimiento.
- El modelo sin autenticación es aceptable solo para el alcance MVP local/loopback declarado.

## 8. Revisión previa a publicación (2026-12-28)

Auditoría de solo lectura antes de publicar el repositorio:

- **Secretos:** escaneo de archivos actuales y de todos los objetos del historial git (`git rev-list --objects --all`) sin API keys, tokens, `chat_id`, claves privadas ni ficheros `.env` versionados. `.env.example`, `.env.staging` y `.env.prod` no contienen secretos. No se muestran valores sensibles en este informe.
- **Dato personal en archivos actuales:** `docs/07-informe-qa.md` incluía una ruta local de Windows con nombre de usuario en el mensaje de error de Playwright. Se sustituyó en el árbol actual por `%LOCALAPPDATA%` (sin tocar el historial).
- **Dato personal en historial git:** la ruta anterior sigue presente en el commit `3f70392`; además, todos los commits llevan nombre y correo personal en la autoría. Antes de publicar conviene reescribir el historial o crear un historial nuevo sin esos metadatos (requiere permiso expreso; no se ha modificado).
- **Exposición local corregida:** `src/api/server.ts` escuchaba en `0.0.0.0` por defecto, exponiendo la app sin autenticación a la LAN fuera de Docker. Ahora `HOST` vale `127.0.0.1` por defecto y `docker-compose.yml` fija `HOST=0.0.0.0` dentro del contenedor, manteniendo la publicación en loopback.
- **Formato de envío:** `POST /api/expenses` con `Content-Type: text/plain` devolvía 400 de validación en lugar de 415; ahora se rechaza con `415 UNSUPPORTED_MEDIA_TYPE`.
- **Dependencias actualizadas (2026-12-28):** `fastify` 5.12.10, `@fastify/static` 11.0.0 (compatible con Fastify 5; cambio mayor con validación estricta de rutas y dependencias actualizadas), `vitest` 5.1.2, `@playwright/test` 1.66.1 y `tsx` 4.23.16. `npm audit` queda en **0 vulnerabilidades**. Verificado con `npm test` (67/67), `lint`, `typecheck`, `build`, E2E (3/3) y Docker staging/prod con smoke OK. Los hallazgos S-01, S-02 y S-06 quedan resueltos.
- **Pendiente:** valorar cabeceras de hardening y rate limiting, y no exponer la app fuera de loopback sin autenticación.
