# Backlog — Gastos compartidos de piso

Fase 4 (revisada). **Alcance reducido por orden del CEO:** un MVP minúsculo que se pueda
entregar de principio a fin en una sola jornada: **una API y una página sencilla, 4 tareas**.
El backlog anterior de 29 tareas se sustituye por este. Lo que no está aquí queda fuera de
esta entrega.

## 1. Alcance del MVP

- **Un único piso fijo**, «Piso Luna», con 3 miembros de ejemplo (Ana, Luis, Bea) creados por
  el seed. Sin crear grupos, sin códigos de invitación, sin login.
- **Gastos**: concepto, importe en céntimos enteros, pagador y fecha. El reparto siempre es
  **a partes iguales entre los 3** y lo calcula el servidor (nunca el cliente).
- **Una sola página** servida por la propia API: lista de gastos, formulario para añadir y
  una tarjeta con lo que debe o le deben Ana.
- **Contrato de API mínimo** (5 endpoints): `GET /api/health`, `GET /api/members`,
  `GET /api/expenses`, `POST /api/expenses`, `GET /api/balances`.
- **Fuera de alcance** (se pospone a un ciclo futuro, anotado en §6): crear/unirse a grupos
  (US-01), alta de miembros (US-02), reparto parcial (US-04), liquidaciones (US-06), edición
  y borrado de gastos (US-08) y todo el diseño de S1–S8 de `docs/02-diseno-ux.md`.

## 2. Columnas del tablero

| Columna | Significado |
|---|---|
| **Todo** | Tarea definida, sin empezar. |
| **In progress** | Alguien trabaja en ella; una sola tarea activa por persona. |
| **Review** | Código y tests listos; pendiente de revisión. |
| **Done** | Cumple el DoD (§5). |

Una tarea solo pasa a **In progress** cuando sus dependencias están en **Done**.

## 3. Tareas

| ID | Título | Responsable | Depende de | Historias | Est. |
|---|---|---|---|---|---|
| T-01 | Esqueleto: repo, pipeline CI y Docker local | devops | — | — | S |
| T-02 | API de gastos y saldos | dev-backend | T-01 | US-03, US-05 |
| T-03 | Página única: lista y alta de gastos | dev-frontend | T-02 | US-03, US-05 |
| T-04 | E2E mínima y verificación del MVP | qa | T-03 | todas las del MVP |

Camino crítico: T-01 → T-02 → T-03 → T-04.

### T-01 — Esqueleto, pipeline y Docker

- **Objetivo:** proyecto Node + TypeScript de un solo paquete (`src/api/`, `src/web/`,
  `public/`), SQLite con `001_init.sql` y seed del piso fijo, `pipeline.yml` con install,
  typecheck, test y build, y `Dockerfile` basado en la plantilla de
  `docs/.oficina/plantillas/deploy/`.
- **Responsable:** devops · **Dependencias:** — · **Historias:** — (habilitador).
- **Criterios de aceptación:**
  - `npm install`, `npm run typecheck`, `npm test` y `npm run build` existen y acaban en verde.
  - `npm run db:migrate` crea `members` y `expenses` en una base vacía y es idempotente.
  - El seed crea «Piso Luna» con Ana, Luis y Bea; ejecutarlo dos veces no duplica.
  - `pipeline.yml` pasa en verde. `.env.example` con `PORT` y `DATABASE_PATH`, sin secretos.
- **Notas:** `docs/03-arquitectura.md` §4 y §5.1; céntimos `INTEGER` (ADR-0003).

### T-02 — API de gastos y saldos

- **Objetivo:** Fastify con `GET /api/health`, `GET /api/members`, `GET /api/expenses`,
  `POST /api/expenses` y `GET /api/balances`. Reparto a partes iguales en el servidor con
  resto en orden de `position` (céntimos exactos). Errores con formato estándar
  `{code, message, fields?}`.
- **Responsable:** dev-backend · **Dependencias:** T-01 · **Historias:** US-03, US-05.
- **Criterios de aceptación:**
  - `POST` con `{concept, amount, payerId}` devuelve 201 y el gasto con sus cuotas.
  - 10,00 € entre 3 → cuotas `334/333/333`; la suma de cuotas siempre es el importe.
  - Importe vacío, 0, negativo o con más de 2 decimales → 400; concepto vacío o > 80 → 400.
  - `GET /api/expenses` devuelve los gastos de más reciente a más antiguo.
  - `GET /api/balances` devuelve por miembro `paidCents`, `owedCents`, `netCents` y la suma
    de netos es exactamente 0.
  - Tests de integración con SQLite temporal para los casos anteriores.
- **Notas:** §6 y §7.1–§7.2; el servidor ignora cualquier `shares` del cliente.

### T-03 — Página única

- **Objetivo:** una página HTML/CSS/JS servida por la API que liste los gastos, permita
  añadir uno y muestre el saldo de Ana. Sin SPA, sin router, sin build de frontend propio.
- **Responsable:** dev-frontend · **Dependencias:** T-02 · **Historias:** US-03, US-05.
- **Criterios de aceptación:**
  - La página carga en `/`, lista concepto, fecha, pagador e importe en formato es-ES.
  - Formulario con importe, concepto y pagador; por defecto pagador Ana y participantes los 3.
  - Importe inválido → error junto al campo con `role="alert"` y no se envía.
  - Al guardar, la lista se actualiza sin recargar y aparece el aviso «Gasto añadido».
  - Estado vacío con texto claro cuando no hay gastos; saldo siempre con signo y texto
    («te deben» / «debes») y pie «La suma de saldos es 0,00 €».
- **Notas:** reutiliza `docs/wireframes/` como referencia, con libertad para simplificar.

### T-04 — E2E mínima y verificación

- **Objetivo:** prueba end-to-end con Playwright del flujo completo contra el contenedor y
  veredicto de salida del MVP.
- **Responsable:** qa · **Dependencias:** T-03 · **Historias:** todas las del MVP.
- **Criterios de aceptación:**
  - E2E: abrir la página, añadir «Compra 30,00 €» pagado por Ana y ver el saldo actualizado
    (Ana +20,00 €, Luis −10,00 €, Bea −10,00 €).
  - La suite corre en verde contra la imagen Docker y los saldos suman 0.
  - `docs/07-informe-qa.md` con los criterios de T-01…T-03 marcados y evidencia.
- **Notas:** no corrige código; los fallos vuelven a la tarea de origen.

## 4. Trazabilidad US → tareas

| Historia | Implementación | Prueba |
|---|---|---|
| US-03 Registrar gasto | T-02 (API), T-03 (página) | T-02, T-04 |
| US-05 Saldos | T-02 (API), T-03 (tarjeta) | T-02, T-04 |

Las historias restantes están fuera de alcance en esta entrega (§6).

## 5. Definición de «hecho» (DoD)

Una tarea está **Done** cuando:

1. Cumple todos sus criterios de aceptación de forma verificable.
2. Los tests (unitarios, integración o e2e según la tarea) están en verde y se han ejecutado.
3. No introduce secretos, credenciales ni dependencias de pago.
4. La documentación afectada está actualizada.
5. No deja `TODO` bloqueantes ni rompe los invariantes de `docs/03-arquitectura.md` §7.4.

## 6. Fuera de alcance (ciclo siguiente)

- US-01 crear/compartir grupo y US-02 alta de miembros.
- US-04 reparto parcial y US-06 liquidaciones.
- US-07 historial con detalle y US-08 edición/borrado.
- Pantallas S1, S3–S8 y pasada de accesibilidad completa.
- Backups, monitorización avanzada y release a un host externo: basta el Docker local.

backlog listo: docs/04-backlog.md
