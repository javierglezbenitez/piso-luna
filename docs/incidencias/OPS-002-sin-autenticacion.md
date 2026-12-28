# OPS-002 — API sin autenticación ni control de acceso

- **Estado:** abierta (limitación aceptada del MVP)
- **Severidad:** media
- **Detectada:** 2026-12-15 (auditoría de seguridad, fase 9; S-03)
- **Componente:** API HTTP completa (`/api/*`) y página `/`

## Síntoma

La aplicación no implementa autenticación ni autorización. Cualquier cliente con acceso a la URL puede:

- Listar miembros (`GET /api/members`).
- Listar gastos (`GET /api/expenses`).
- Crear gastos (`POST /api/expenses`).
- Ver saldos (`GET /api/balances`).

Es coherente con el alcance del MVP («sin login», `docs/04-backlog.md`), pero no es seguro ante exposición de red.

## Impacto

- **En entorno actual (localhost/loopback):** bajo. Docker publica en `127.0.0.1:${APP_PORT}:3000`, por lo que solo el propio equipo puede acceder.
- **Si se publica en `0.0.0.0`, LAN o Internet:** alto. Cualquiera podría leer y modificar los datos del piso.

## Propuesta para backlog

1. Mantener el bind a `127.0.0.1` mientras no haya control de acceso.
2. Antes de cualquier exposición fuera de localhost, introducir control de acceso (código compartido/capacidad por grupo, o auth mínima) y TLS.
3. Añadir rate limiting en endpoints de escritura (`POST /api/expenses`) como defensa complementaria.
4. Documentar el supuesto «solo local/red de confianza» en cualquier despliegue futuro.

## Mitigación vigente

- `docker-compose.yml` bindea puertos a `127.0.0.1` (`127.0.0.1:5000:3000` / `127.0.0.1:5001:3000`).
- Smoke y operación se realizan sobre localhost.
- No hay secretos ni datos personales reales en la base de demo.
