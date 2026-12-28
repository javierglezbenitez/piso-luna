# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es/1.1.0/).
Este proyecto usa versionado semántico de forma simple para el MVP.

## [0.1.0] - 2026-12-15

### Añadido

- API Fastify con SQLite para el piso fijo «Piso Luna» (miembros sembrados: Ana, Luis y Bea).
- Endpoints: `GET /api/health`, `GET /api/members`, `GET /api/expenses`, `POST /api/expenses`, `GET /api/balances`.
- Reparto equitativo en el servidor en céntimos enteros (resto en orden de posición); la suma de cuotas iguala el importe y la suma de netos es 0.
- Validación de entrada en servidor (importe, concepto, pagador, fecha no futura) y formato de error `{code, message, fields?}`.
- Página única (`/`) servida por la API: lista de gastos, formulario de alta y tarjeta de saldo de Ana.
- Migración SQLite idempotente (`001_init.sql`) y seed idempotente de miembros.
- Tests automatizados (Vitest, unitarios e integración con SQLite temporal) y E2E con Playwright.
- Dockerfile multi-stage (usuario no root) y Docker Compose para despliegue local (staging 5001, producción 5000, volumen persistente).
- Scripts de despliegue/smoke/rollback y pipeline local (`pipeline.yml`) más CI en GitHub Actions.
- Documentación del MVP: visión, requisitos, arquitectura, backlog, entorno, informe QA, informe de seguridad y contrato de API.

### Seguridad

- SQL con sentencias parametrizadas, límite de cuerpo (64 KB), `Cache-Control: no-store` en `/api/*` y bind a `127.0.0.1` en Docker.
- Auditoría de seguridad documentada con reservas (sin auth por alcance MVP; dependencias runtime con avisos pendientes de actualización).
