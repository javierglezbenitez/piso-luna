# OPS-001 — Dependencias de runtime con vulnerabilidades conocidas

- **Estado:** resuelta (2026-12-28)
- **Severidad:** alta
- **Detectada:** 2026-12-15 (auditoría de seguridad, fase 9)
- **Componente:** `fastify@5.2.1`, `@fastify/static@8.0.3` (runtime)

## Síntoma

`npm audit` reporta vulnerabilidades en dependencias de runtime:

- `fastify@5.2.1`: 6 avisos de severidad alta y 4 moderada (bypass de validación por `Content-Type`/tab, bypass de schema/header, colisión async de validación, bypass de auth en not-found encapsulados con URL malformada, DoS HTTP/2 trailers, entre otros). Fix sugerido: `>= 5.12.9`.
- `@fastify/static@8.0.3`: 1 alta y 3 moderadas (path traversal / bypass de guardas de ruta; GHSA-83w8-p2f5-377r, GHSA-x428-ghpx-8j92, GHSA-pr96-94w5-mx2h, GHSA-8pvw-jcv7-9cmj). Fix sugerido: `11.0.0` (major).

## Impacto

- **Explotabilidad actual (MVP local):** baja/media. La app no usa schemas de validación de Fastify, no define auth hooks, no usa HTTP/2 y no confía en `request.host/protocol` para decisiones de seguridad. El riesgo de `@fastify/static` aplica al servidor de ficheros estáticos (`public/`), aunque la raíz ya está limitada.
- **Si se expone fuera de localhost:** el riesgo sube a alto. No debe exponerse el servicio fuera de loopback sin actualizar.

## Propuesta para backlog

1. Actualizar `fastify` a versión parcheada (>= 5.12.9) y ejecutar `npm test`, `npm run typecheck` y smoke.
2. Actualizar `@fastify/static` a versión parcheada (>= 11.0.0) y verificar compatibilidad (cambio major) con los tests y el servido de `public/`.
3. Actualizar también devDependencies con avisos (`vitest`, `@playwright/test`, `tsx`) en la misma ventana de mantenimiento.
4. Añadir comprobación periódica (`npm audit --omit=dev` en CI / Dependabot o Renovate).

## Mitigación vigente

- Servicio bindeado a `127.0.0.1` (no expuesto a LAN).
- Imagen de producción instala solo deps de producción (`npm ci --omit=dev`).
- Sin datos sensibles reales; base SQLite local de demo.

## Resolución

El 2026-12-28 se actualizaron las dependencias con avisos: `fastify` 5.12.10, `@fastify/static` 11.0.0 (compatible con Fastify 5), `vitest` 5.1.2, `@playwright/test` 1.66.1 y `tsx` 4.23.16. `npm audit` queda en **0 vulnerabilidades**. Verificado con 67/67 tests, lint, typecheck, build, E2E (3/3) y Docker staging/prod con smoke OK.
