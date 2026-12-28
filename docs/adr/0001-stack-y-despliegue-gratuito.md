# ADR-0001 — Stack y despliegue gratuito

- **Estado:** Aceptado
- **Fecha:** 2026-12-05

## Contexto

MVP para un piso de 2–6 personas, web mobile-first y en español, con **coste cero real** (RNF-03:
sin tarjeta, sin planes de pago) y persistencia entre dispositivos (RNF-06). El volumen objetivo es
≤ 1.000 gastos por grupo (RNF-05) y el Hito 6 exige contenedores locales. El equipo es pequeño y
no hay requisitos de SSR, SEO, multi-región ni tiempo real.

## Decisión

Un **monolito en un solo contenedor**: SPA React 19 + Vite 7 + TypeScript 5.9 servida por la misma
API Fastify 5 sobre Node.js 24 LTS, con **SQLite 3** (`better-sqlite3` 12) en un volumen
persistente. Validación con Zod 4, `pino` para logs y `@fastify/static` para la SPA; npm
workspaces con un paquete `shared` para dinero, reparto, liquidaciones y esquemas. Sin ORM, sin kit
de UI y sin librería de estado.

El artefacto es una imagen Docker que escucha en `3000`, sirve `/api` y la SPA en el mismo origen y
escribe en `DATABASE_PATH` (`/data/app.db`). `docker compose` es el entorno local del Hito 6 y el
mismo contenedor se despliega en un equipo propio o VM gratuita **sin tarjeta**, expuesto con un
túnel TLS gratuito (Cloudflare Tunnel o Tailscale Funnel) o Caddy si hay IP pública.

## Alternativas consideradas

- **Next.js + Vercel:** no hay SEO ni primera carga que justifiquen SSR; añade un runtime distinto
  al local y depende de un PaaS con funciones serverless y límites de plan.
- **PostgreSQL gestionado (Neon/Supabase free):** buena concurrencia, pero añade un servicio que
  operar, pausas/cuotas del plan gratuito y cold starts; sobredimensionado para 1.000 filas.
- **Firebase/Supabase como backend:** lock-in de proveedor, lógica de negocio fuera del repo y
  cuotas/pausas que comprometen RNF-06.
- **Cloudflare Pages + Workers + D1:** válido y sin tarjeta, pero parte el runtime local/producción,
  cambia el SQL y no encaja con el contenedor exigido en el Hito 6. Se revisa si no hay host.
- **Solo `localStorage`:** incumple el acceso desde otro dispositivo (RNF-06).

## Consecuencias

- **A favor:** coste cero real, un solo origen (sin CORS), local = producción, backups triviales
  (copia del fichero), pocas dependencias y despliegue portable.
- **En contra:** una sola instancia y un solo escritor; no escala horizontalmente. Hay que asumir
  operación básica (TLS, actualizaciones, backups) y el host debe tener disco persistente. El
  módulo nativo exige imagen glibc con prebuilds.
- **Migración:** si hicieran falta varias instancias, se cambia a PostgreSQL; el SQL está aislado
  en repositorios y el dominio no depende del motor.
