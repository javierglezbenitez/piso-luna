# Arquitectura — Gastos compartidos de piso

Fase 3. Deriva de `docs/01-requisitos.md` (RF-01…RF-12, RNF-01…RNF-12, US-01…US-08) y de
`docs/02-diseno-ux.md` (S1…S8). Objetivo: MVP para un piso de 2–6 personas, web mobile-first, en
español y con coste cero.

## 1. Resumen y decisiones de alto nivel

Un **monolito en un solo contenedor**: SPA React servida por la misma API Fastify, con **SQLite**
como única persistencia. El servidor es la autoridad: valida, reparte el gasto al guardar y
**deriva saldos y liquidaciones al leer**; los saldos nunca se almacenan.

Decisiones clave:

- **Un proceso y un origen**: sin CORS, sin servicios externos y sin *cold starts*.
- **SQLite en un volumen** en lugar de una base gestionada: ACID, copia de seguridad trivial y
  coste cero real.
- **Céntimos enteros de extremo a extremo**; reparto y liquidación viven en un paquete compartido
  y se ejecutan en el servidor.
- **Acceso por código de grupo** (capacidad de ~40 bits), sin login, tal como pide el MVP.
- **Local = producción**: el contenedor del Hito 6 es el artefacto que se despliega.

Supuestos: una instancia, ≤ 6 miembros y ≤ 1.000 gastos por grupo (RNF-05), EUR fijo (RNF-12),
servidor en `Europe/Madrid` para validar «hoy», y un host con disco persistente.

## 2. Stack gratuito y concreto

| Capa | Elección | Versión (mayor estable) | Por qué |
|---|---|---|---|
| Runtime | Node.js LTS | 24.x | LTS, `fetch`/`crypto` nativos, un solo lenguaje. |
| Lenguaje | TypeScript | 5.9.x | Tipos compartidos API/SPA; menos errores con dinero. |
| Frontend | React + Vite | 19.x / 7.x | SPA mobile-first, build rápido, sin SSR ni SEO. |
| Rutas UI | React Router | 7.x | 8 pantallas, enlace `?codigo=` y botón atrás. |
| Estilos | CSS Modules + custom properties | — | Tokens del sistema visual sin runtime ni dependencia. |
| Backend | Fastify | 5.x | HTTP ligero, `pino` integrado, plugins oficiales gratuitos. |
| Validación | Zod | 4.x | Esquemas compartidos; el servidor **siempre** revalida. *(MVP: validación manual en `src/api/modules/expenses/validation.ts`; ver nota abajo.)* |
| Persistencia | SQLite 3 + better-sqlite3 | 12.x | Fichero único, transacciones, WAL, sin servidor de BD. |
| Estático | `@fastify/static` | 8.x | La API sirve la SPA compilada; mismo origen. |
| Pruebas | Vitest + fast-check + Playwright | 3.x / 4.x / 1.x | Unitarias, propiedades matemáticas y e2e gratuitas. |
| Contenedores | Docker + Compose | 27.x / v2 | Requisito del Hito 6; imagen portable. |
| TLS/proxy | Caddy | 2.10.x | HTTPS automático si hay IP pública; alternativa: túnel gratuito. |
| Gestor de paquetes | npm workspaces | 11.x | Incluido con Node; sin herramienta extra. |

**Sin ORM, sin kit de UI y sin librería de estado**: 4 tablas, 8 pantallas y un modelo simple no
lo justifican; menos dependencias es menos superficie de fallo y menos coste.

Versiones: se fijan exactas en `package-lock.json` al crear el esqueleto (Hito 5). Si una mayor no
estuviera disponible, se usa la última estable de esa línea.

> Desviación aceptada en el MVP: la validación se hace a mano en
> `src/api/modules/expenses/validation.ts`; `zod` figuraba en esta tabla y se ha retirado
> del `package.json` para no arrastrar una dependencia muerta.

### Alternativas descartadas

| Alternativa | Por qué se descarta |
|---|---|
| Next.js full-stack (SSR) | No hay SEO ni primera carga crítica que lo pague; más superficie de despliegue. |
| Backend serverless (Workers/Lambda) | *Cold starts* y dos runtimes; el Hito 6 exige contenedor local. |
| PostgreSQL | Mejor concurrencia, pero sobredimensionado para 1.000 filas y añade un servicio que operar. |
| Guardar en `localStorage` | Incumple RNF-06: no hay acceso desde otro dispositivo. |
| Firebase/Supabase como backend | Dependencia de proveedor, cuotas/pausas del plan gratuito y lógica de negocio fuera del repo. |

### Despliegue: supuestos y perfiles

El artefacto es **una imagen Docker** que escucha en `3000`, sirve `/api/*` y la SPA, y escribe
SQLite en `DATABASE_PATH` (por defecto `/data/app.db`). Variables: `PORT`, `DATABASE_PATH`,
`TZ=Europe/Madrid`, `SEED_DEMO=0`, `LOG_LEVEL`.

| Perfil | Tarjeta | Disco persistente | Suspensión | Veredicto |
|---|---|---|---|---|
| Equipo propio (PC/Raspberry/NAS) + Docker + túnel gratuito (Cloudflare/Tailscale) | No | Sí | No | **Elegido**: cero coste real, HTTPS y sin abrir puertos. |
| VM de capa gratuita sin verificación con tarjeta + Docker + Caddy | No | Sí | No | Válido; depende de que el proveedor no pida tarjeta. |
| PaaS gratuito con disco efímero (p. ej. Render free) | No | No | Sí | Solo demo: pierde datos y tiene *cold start*. |
| PaaS que exige tarjeta (Fly, Railway, GCP, Azure, AWS) | Sí | — | — | Descartado por RNF-03 («sin tarjeta»). |
| Cloudflare Pages + Workers + D1 | No | Sí | No | Alternativa válida, pero cambia el runtime local/producción y el Hito 6 pide contenedor. Se revisa si no hay host. |

La producción de referencia es el primer perfil: el mismo `docker compose` del Hito 6 más un túnel
TLS gratuito. El Hito 11 concreta dominio, backups y arranque automático. Si en el futuro se
necesitan varias instancias, se migra a PostgreSQL (ver ADR-0001): el acceso a datos está aislado
en repositorios.

## 3. Diagrama de arquitectura

```
┌───────────────────────────────────────────────┐
│ Cliente (móvil / escritorio)                  │
│ React 19 SPA + CSS Modules                    │
│ · formularios y vista previa del reparto      │
│ · identidad local (groupId/memberId)          │
└───────────────────────┬───────────────────────┘
                        │ HTTPS, JSON, mismo origen
┌───────────────────────▼───────────────────────┐
│ Caddy / túnel TLS (solo en despliegue)        │
└───────────────────────┬───────────────────────┘
                        │
┌───────────────────────▼───────────────────────┐
│ API Fastify 5 (Node 24)                       │
│ · valida con Zod (servidor autoritativo)      │
│ · REPARTO al crear/editar gasto               │
│ · SALDOS y LIQUIDACIONES al leer              │
│ · sirve la SPA estática y /api                │
└───────┬───────────────────────────┬───────────┘
        │ SQL preparado             │ importa
┌───────▼──────────────┐   ┌────────▼──────────────────────┐
│ SQLite 3 (WAL)       │   │ packages/shared (TS puro)     │
│ /data/app.db         │   │ money · split · settlements   │
│ volumen persistente  │   │ schemas Zod · tipos de API    │
└───────┬──────────────┘   └───────────────┬───────────────┘
        │                                  │ mismo código en SPA
┌───────▼──────────────┐                   │ (solo vista previa)
│ Backups              │                   │
│ VACUUM INTO + retención 7 días            │
└──────────────────────┘                   ┘
```

Lectura del diagrama:

- **Cálculo de cuotas**: en el servidor al guardar, dentro de la transacción del gasto. El cliente
  calcula una vista previa con la misma función compartida, pero su resultado se descarta.
- **Saldos y liquidaciones**: siempre en el servidor y bajo demanda (`GET /balances`,
  `GET /settlements`); no hay tabla de saldos ni de transferencias.
- **Persistencia**: solo grupos, miembros, gastos y cuotas. El backup es una copia coherente del
  fichero, no un proceso de negocio.

```mermaid
flowchart LR
  U["Navegador móvil<br/>React 19 SPA"] -->|HTTPS JSON| A["API Fastify 5<br/>Node 24"]
  A --> D[("SQLite (WAL)<br/>/data/app.db")]
  A --> B["Backups<br/>VACUUM INTO"]
  A -. usa .-> S["packages/shared<br/>céntimos · reparto · liquidaciones · Zod"]
  U -. vista previa .-> S
```

## 4. Estructura de carpetas

```
.
├─ package.json                 # npm workspaces + scripts raíz
├─ package-lock.json
├─ tsconfig.base.json
├─ .env.example                 # PORT, DATABASE_PATH, SEED_DEMO (sin secretos)
├─ apps/
│  ├─ api/                      # Fastify: HTTP, validación, SQL, estáticos
│  │  ├─ src/
│  │  │  ├─ server.ts           # arranque y señales
│  │  │  ├─ app.ts              # composición de plugins y rutas
│  │  │  ├─ config.ts           # entorno tipado
│  │  │  ├─ db/
│  │  │  │  ├─ connection.ts    # WAL, foreign_keys, busy_timeout
│  │  │  │  ├─ migrate.ts       # PRAGMA user_version
│  │  │  │  ├─ migrations/001_init.sql
│  │  │  │  └─ seed.ts          # demo idempotente (solo con SEED_DEMO=1)
│  │  │  ├─ modules/
│  │  │  │  ├─ groups/          # routes + service + repository
│  │  │  │  ├─ members/
│  │  │  │  ├─ expenses/
│  │  │  │  ├─ balances/
│  │  │  │  └─ settlements/
│  │  │  └─ http/               # errores, request-id, rate limit
│  │  └─ test/                  # integración con SQLite temporal
│  └─ web/                      # SPA React
│     ├─ index.html
│     └─ src/
│        ├─ main.tsx · App.tsx · router.tsx
│        ├─ pages/              # Home, Group, ExpenseForm, History, Balances, Members
│        ├─ components/         # BalanceCard, MemberRow, ExpenseRow, Modal, Toast…
│        ├─ api/client.ts       # fetch tipado + mapeo de errores
│        ├─ lib/                # format (es-ES), identity (localStorage)
│        └─ styles/             # tokens.css, global.css
├─ packages/
│  └─ shared/src/               # TS puro, sin DOM ni Node
│     ├─ types.ts               # DTOs de la API
│     ├─ schemas.ts             # Zod de request/response
│     ├─ money.ts               # parse/format de céntimos
│     ├─ split.ts               # reparto exacto
│     └─ settlements.ts         # liquidaciones mínimas
├─ docker/
│  ├─ Dockerfile                # multi-stage, usuario no-root
│  ├─ compose.yaml              # app + volumen + backup
│  └─ Caddyfile                 # perfil con IP pública
├─ scripts/                     # backup.sh, restore.md
└─ docs/
   ├─ 03-arquitectura.md
   └─ adr/
```

Responsabilidades: `apps/web` solo presenta y captura; `apps/api` es la única que escribe en la
base; `packages/shared` no conoce HTTP ni SQL y es la fuente única de dinero y matemáticas. El
Hito 5 crea el esqueleto y el Hito 6 lo implementa; esta fase no escribe código.

## 5. Modelo de datos

Cuatro tablas. El **grupo** es la raíz; los **miembros** pertenecen a un grupo; cada **gasto**
tiene un pagador (miembro) y un **reparto** con una fila por participante. No hay tabla de saldos:
se derivan de `expenses` + `expense_shares`.

```mermaid
erDiagram
  GROUPS ||--o{ MEMBERS : tiene
  GROUPS ||--o{ EXPENSES : registra
  MEMBERS ||--o{ EXPENSES : paga
  EXPENSES ||--|{ EXPENSE_SHARES : se_reparte
  MEMBERS ||--o{ EXPENSE_SHARES : debe
```

### 5.1 DDL de referencia (SQLite)

Los importes son `INTEGER` en **céntimos**; nunca `REAL`. Las fechas-hora son texto ISO-8601 UTC
(`2026-12-05T10:15:00.000Z`) y la fecha del gasto es `YYYY-MM-DD`. `name_norm` lo calcula la API
(recorte, espacios colapsados, minúsculas es-ES) para detectar duplicados sin depender de
`NOCASE`, que en SQLite solo cubre ASCII.

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA synchronous = NORMAL;

CREATE TABLE groups (
  id          TEXT PRIMARY KEY,                 -- UUID v4
  name        TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  code        TEXT NOT NULL UNIQUE,             -- 8 símbolos, formato XXXX-XXXX
  currency    TEXT NOT NULL DEFAULT 'EUR' CHECK (currency = 'EUR'),
  created_at  TEXT NOT NULL
);

CREATE TABLE members (
  id          TEXT PRIMARY KEY,                 -- UUID v4
  group_id    TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  name        TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  name_norm   TEXT NOT NULL,
  position    INTEGER NOT NULL CHECK (position >= 0),  -- orden estable
  created_at  TEXT NOT NULL,
  UNIQUE (group_id, name_norm),
  UNIQUE (group_id, position),
  UNIQUE (group_id, id)                         -- clave padre de las FK compuestas
);

CREATE TABLE expenses (
  id           TEXT PRIMARY KEY,                -- UUID v4
  group_id     TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  description  TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 80),
  amount_cents INTEGER NOT NULL CHECK (amount_cents BETWEEN 1 AND 99999999),
  spent_on     TEXT NOT NULL
               CHECK (spent_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  payer_id     TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  FOREIGN KEY (group_id, payer_id) REFERENCES members(group_id, id),
  UNIQUE (group_id, id)
);

CREATE TABLE expense_shares (
  group_id     TEXT NOT NULL,
  expense_id   TEXT NOT NULL,
  member_id    TEXT NOT NULL,
  share_cents  INTEGER NOT NULL CHECK (share_cents BETWEEN 0 AND 99999999),
  position     INTEGER NOT NULL,                -- orden de visualización del reparto
  PRIMARY KEY (expense_id, member_id),
  FOREIGN KEY (group_id, expense_id) REFERENCES expenses(group_id, id) ON DELETE CASCADE,
  FOREIGN KEY (group_id, member_id) REFERENCES members(group_id, id),
  UNIQUE (expense_id, position)
);

CREATE INDEX idx_expenses_group_date
  ON expenses (group_id, spent_on DESC, created_at DESC);
CREATE INDEX idx_shares_group_member
  ON expense_shares (group_id, member_id);
```

Notas de integridad:

- Las **FK compuestas** (`group_id`, `payer_id`) y (`group_id`, `member_id`) impiden que un gasto
  apunte a un miembro de otro grupo aunque la API tuviera un fallo.
- `share_cents` admite 0 por el caso límite «1 céntimo entre 3» (cuotas 1/0/0, suma exacta y
  diferencia ≤ 1 céntimo). La API garantiza que la suma de cuotas es el importe; SQLite no puede
  expresar esa suma entre filas en un `CHECK`, así que se verifica en la transacción y en tests.
- `position` del miembro se asigna al crear (`0` para el creador, `max + 1` después) y no cambia.
  Es el orden que usan los chips, el reparto de céntimos y los desempates de liquidaciones.
- No hay borrado de miembros ni de grupos en la API (fuera de alcance); el borrado de un gasto
  elimina sus cuotas en cascada.

### 5.2 Importes y saldos

- **Almacenamiento**: `amount_cents` y `share_cents` son enteros; 30,00 € = `3000`. No existe
  ningún `FLOAT`/`REAL` en el esquema ni en el dominio.
- **Saldo derivado** (no almacenado): por miembro,
  `pagado = Σ gastos donde es pagador`, `le corresponde = Σ cuotas`, `neto = pagado − corresponde`.
  La suma de netos es 0 por construcción. Se calcula por SQL en cada `GET /balances`.
- **Liquidaciones**: se calculan al leer a partir de los netos; no se guardan.
- La moneda es `EUR` fija; el campo existe para no cerrar la puerta a otra moneda, pero la API
  rechaza cualquier otro valor.

## 6. Contrato de API REST

Base: `/api`. JSON en `camelCase`; sin versión en la ruta (si hay un cambio incompatible se añade
`/api/v2`). Sin autenticación: el **código de grupo es la capacidad**; la identidad del miembro
solo vive en el cliente para prerrellenar el pagador (ver ADR-0004). El servidor no confía en
ningún `memberId` enviado como identidad.

Cabeceras: `Content-Type: application/json`, `X-Request-Id` (eco o generado), `Cache-Control:
no-store` en la API. Cuerpo máximo 64 KB. Los endpoints de escritura rechazan campos desconocidos.

| Método | Ruta | Entrada | Salida | Éxito |
|---|---|---|---|---|
| GET | `/api/health` | — | `{status:"ok",db:"ok"}` | 200 |
| POST | `/api/groups` | `{name, memberName}` | `{group, member}` | 201 + `Location` |
| GET | `/api/groups/{code}` | — | `{group, members}` | 200 |
| GET | `/api/groups/{code}/members` | — | `{members}` | 200 |
| POST | `/api/groups/{code}/members` | `{name}` | `{member}` | 201 + `Location` |
| GET | `/api/groups/{code}/expenses?limit=` | `limit` 1–200 opcional | `{expenses}` | 200 |
| POST | `/api/groups/{code}/expenses` | gasto nuevo | `{expense}` | 201 + `Location` |
| GET | `/api/groups/{code}/expenses/{id}` | — | `{expense}` | 200 |
| PUT | `/api/groups/{code}/expenses/{id}` | gasto completo | `{expense}` | 200 |
| DELETE | `/api/groups/{code}/expenses/{id}` | — | — | 204 |
| GET | `/api/groups/{code}/balances` | — | `{currency, members, totals}` | 200 |
| GET | `/api/groups/{code}/settlements` | — | `{currency, transfers, totalCents}` | 200 |

`{code}` se normaliza (mayúsculas, se acepta con o sin guion) y se valida contra el patrón
`^[A-HJ-NP-Z2-9]{8}$`; si no existe, 404. Ningún endpoint permite listar grupos ni miembros de
otro grupo.

### 6.1 Ejemplos

**Crear grupo** — `POST /api/groups`

```json
{ "name": "Piso Luna", "memberName": "Ana" }
```

```json
{
  "group": {
    "id": "6f1c2f7e-8a1b-4c3d-9e0f-1a2b3c4d5e6f",
    "name": "Piso Luna",
    "code": "LUNA-7Q2F",
    "currency": "EUR",
    "createdAt": "2026-12-05T10:15:00.000Z"
  },
  "member": {
    "id": "0b7d6c1a-2f3e-4a5b-8c9d-0e1f2a3b4c5d",
    "name": "Ana",
    "position": 0,
    "createdAt": "2026-12-05T10:15:00.000Z"
  }
}
```

**Añadir miembro** — `POST /api/groups/LUNA-7Q2F/members` con `{"name":"Luis"}` → 201
`{"member":{"id":"…","name":"Luis","position":1,"createdAt":"…"}}`.

**Crear gasto** — `POST /api/groups/LUNA-7Q2F/expenses`

```json
{
  "description": "Compra semanal",
  "amountCents": 3000,
  "spentOn": "2026-12-05",
  "payerId": "0b7d6c1a-2f3e-4a5b-8c9d-0e1f2a3b4c5d",
  "participantIds": [
    "0b7d6c1a-2f3e-4a5b-8c9d-0e1f2a3b4c5d",
    "5c4b3a2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d"
  ]
}
```

```json
{
  "expense": {
    "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "groupId": "6f1c2f7e-8a1b-4c3d-9e0f-1a2b3c4d5e6f",
    "description": "Compra semanal",
    "amountCents": 3000,
    "spentOn": "2026-12-05",
    "payer": { "id": "0b7d…", "name": "Ana" },
    "shares": [
      { "memberId": "0b7d…", "name": "Ana",  "shareCents": 1500, "position": 0 },
      { "memberId": "5c4b…", "name": "Luis", "shareCents": 1500, "position": 1 }
    ],
    "createdAt": "2026-12-05T10:20:00.000Z",
    "updatedAt": "2026-12-05T10:20:00.000Z"
  }
}
```

Las cuotas **las calcula el servidor**; cualquier `shares` enviado por el cliente se ignora (y un
campo desconocido se rechaza). `GET /expenses` devuelve el mismo objeto por gasto, con sus
`shares`, ordenados por `spentOn` descendente y, a igual fecha, por inserción descendente
(`rowid DESC`). `limit=3` alimenta la vista Casa.

**Editar** — `PUT /api/groups/{code}/expenses/{id}` con el mismo cuerpo que el alta: reemplaza
todos los campos, recalcula cuotas en la misma transacción y conserva `id`/`createdAt`. **Borrar**
— `DELETE` → 204; las cuotas caen en cascada.

**Saldos** — `GET /api/groups/LUNA-7Q2F/balances` (Ana pagó 30,00 € entre tres)

```json
{
  "currency": "EUR",
  "members": [
    { "memberId": "0b7d…", "name": "Ana",  "position": 0,
      "paidCents": 3000, "owedCents": 1000, "netCents": 2000 },
    { "memberId": "5c4b…", "name": "Luis", "position": 1,
      "paidCents": 0,    "owedCents": 1000, "netCents": -1000 },
    { "memberId": "9a8b…", "name": "Bea",  "position": 2,
      "paidCents": 0,    "owedCents": 1000, "netCents": -1000 }
  ],
  "totals": { "paidCents": 3000, "owedCents": 3000, "netCents": 0 }
}
```

**Liquidaciones** — `GET /api/groups/LUNA-7Q2F/settlements`

```json
{
  "currency": "EUR",
  "transfers": [
    { "from": { "memberId": "5c4b…", "name": "Luis" },
      "to":   { "memberId": "0b7d…", "name": "Ana" },
      "amountCents": 1000 },
    { "from": { "memberId": "9a8b…", "name": "Bea" },
      "to":   { "memberId": "0b7d…", "name": "Ana" },
      "amountCents": 1000 }
  ],
  "totalCents": 2000
}
```

Grupo sin deudas → `transfers: []` y `totalCents: 0`. La UI muestra «¡Cuentas saldadas!».

### 6.2 Validaciones de servidor

Se aplican en **todas** las escrituras, aunque el cliente ya las haga; un cliente manipulado no
puede saltárselas. Fallo → 400 `VALIDATION_ERROR` con el detalle por campo.

| Campo | Regla | Mensaje de campo (es) |
|---|---|---|
| `name` (grupo) | recorte; 1–60 caracteres | «Escribe el nombre del piso.» |
| `name` (miembro) | recorte y espacios colapsados; 1–40; único por grupo sin distinguir mayúsculas | «Escribe un nombre.» / «Ese nombre ya existe en el grupo.» (409) |
| `amountCents` | entero; `1 ≤ x ≤ 99.999.999` | «El importe debe ser mayor que 0,00 €.» |
| `description` | recorte; 1–80 caracteres | «Escribe un concepto.» / «El concepto no puede pasar de 80 caracteres.» |
| `spentOn` | `YYYY-MM-DD` real; no futura respecto a «hoy» en `Europe/Madrid` | «Elige una fecha.» / «La fecha no puede ser futura.» |
| `payerId` | UUID de un miembro del grupo | «Elige quién pagó el gasto.» |
| `participantIds` | array de 1..N UUID, sin duplicados, todos del grupo | «Selecciona al menos un participante.» |
| `limit` | entero 1–200 | «Límite no válido.» |
| `code` | normalizado; 8 símbolos del alfabeto permitido | 404 `GROUP_NOT_FOUND` |

Sobre los **2 decimales**: la API solo acepta céntimos enteros, así que un importe con 3
decimales (`10.005`) no es representable y se rechaza. El cliente convierte «10,50» → `1050` al
parsear y muestra el error de formato antes de enviar; la regla del servidor es la del entero.
Importe máximo: 999.999,99 €.

Reglas de negocio adicionales: el pagador **puede** no ser participante; un participante con cuota
0 solo aparece en el caso límite de importe menor que el número de participantes; `currency` no se
acepta en el cuerpo (siempre EUR); no se puede editar un gasto de otro grupo (404).

### 6.3 Errores

Formato único:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Revisa los campos marcados.",
    "fields": { "amountCents": "El importe debe ser mayor que 0,00 €." }
  }
}
```

| HTTP | `code` | Cuándo | Mensaje para la UI |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | Esquema o regla de negocio | «Revisa los campos marcados.» |
| 404 | `GROUP_NOT_FOUND` | Código inexistente o inválido | «Este enlace no es válido o el grupo ya no existe.» |
| 404 | `MEMBER_NOT_FOUND` / `EXPENSE_NOT_FOUND` | Id ajeno al grupo o borrado | «No encontramos ese dato.» |
| 409 | `MEMBER_ALREADY_EXISTS` | Nombre normalizado duplicado | ««Luis» ya está en el grupo.» |
| 413 | `PAYLOAD_TOO_LARGE` | Cuerpo > 64 KB | «No hemos podido guardar…» |
| 429 | `RATE_LIMITED` | Límite por IP (10/min en lectura de grupo) | «Demasiados intentos. Espera un momento.» |
| 500 | `INTERNAL_ERROR` | Fallo no previsto | «Algo ha ido mal. Inténtalo de nuevo.» |

`message` va en español porque la UI lo muestra; `fields` permite pintar el error junto al campo
(RNF-07). Un error 500 nunca incluye stack ni SQL; se registra con `X-Request-Id`. Los rechazos
por FK inesperados se traducen a 400/404, no a 500.

## 7. Algoritmos de reparto y liquidación

Ambos viven en `packages/shared` como funciones puras, sin dependencias, y se prueban con
`fast-check`. El servidor es la única autoridad; el cliente reutiliza el reparto solo para la
vista previa.

### 7.1 Reparto equitativo exacto (céntimos)

Entrada: `amountCents > 0` y participantes únicos ordenados por `member.position`. El orden es el
de la lista de miembros del grupo, como fija `docs/01-requisitos.md`.

```
function splitEqually(amountCents, participantIdsOrdered):
    n = participantIdsOrdered.length
    assert n >= 1 and amountCents > 0
    base = floor(amountCents / n)
    remainder = amountCents mod n          # 0 <= remainder < n
    shares = []
    for i in 0 .. n-1:
        share = base + (i < remainder ? 1 : 0)
        shares.push({memberId: participantIdsOrdered[i], shareCents: share})
    assert sum(shares.shareCents) == amountCents
    assert max(shares) - min(shares) <= 1
    return shares
```

- 10,00 € entre 3 → base 333, resto 1 → **334 / 333 / 333** (suma 1000).
- 1 céntimo entre 3 → **1 / 0 / 0** (suma 1; diferencia 1). Cuota 0 permitida en este caso.
- El pagador no participa en el cálculo si no está en `participantIds`; su neto será positivo por
  el importe completo.

El reparto se **congela** en `expense_shares` al guardar: si en el futuro cambia el orden o la
lista de miembros, los gastos antiguos no se alteran. Al editar el gasto se recalculan todas sus
cuotas.

### 7.2 Saldos (derivados al leer)

```
function balances(groupId):
    members = SELECT id, name, position FROM members WHERE group_id = ?
              ORDER BY position
    paid    = SELECT payer_id, SUM(amount_cents) FROM expenses
              WHERE group_id = ? GROUP BY payer_id
    owed    = SELECT member_id, SUM(share_cents) FROM expense_shares
              WHERE group_id = ? GROUP BY member_id
    result = []
    for m in members:
        p = paid[m.id] or 0
        o = owed[m.id] or 0
        result.push({member, paidCents: p, owedCents: o, netCents: p - o})
    assert sum(result.netCents) == 0
    return result
```

Complejidad O(miembros + gastos + cuotas); con 1.000 gastos y 6 miembros son milisegundos. Un
miembro sin actividad aparece con todo a 0. La suma de netos es 0 porque cada gasto aporta
`+importe` al pagador y `−importe` entre las cuotas.

### 7.3 Liquidaciones mínimas (greedy determinista)

```
function settlements(nets):                # nets: [{memberId, position, netCents}]
    creditors = nets.filter(n > 0)
                     .sort(by netCents desc, then position asc)
    debtors   = nets.filter(n < 0)
                     .sort(by -netCents desc, then position asc)
    transfers = []
    i = 0; j = 0
    while i < creditors.length and j < debtors.length:
        amount = min(creditors[i].netCents, -debtors[j].netCents)
        transfers.push({from: debtors[j].memberId,
                        to:   creditors[i].memberId,
                        amountCents: amount})   # amount > 0 por construcción
        creditors[i].netCents -= amount
        debtors[j].netCents   += amount
        if creditors[i].netCents == 0: i += 1
        if debtors[j].netCents   == 0: j += 1
    # Orden de presentación estable para la UI: deudor y luego acreedor por position
    return transfers.sort(by from.position asc, then to.position asc)
```

Garantías (RNF-04, RF-09):

- **Cada transferencia es > 0** y `deudor ≠ acreedor` (los netos nulos se excluyen).
- **Cada iteración salda por completo al menos a un miembro** (acreedor o deudor). Con la
  conservación `Σ netos = 0`, como máximo se saldan los `n − 1` primeros y el último queda a cero
  solo: por tanto **transferencias ≤ n − 1**.
- **La suma de transferencias = suma de netos positivos** = suma de deudas, así que al aplicarlas
  todos los netos quedan a 0.
- El desempate por `position` hace la salida determinista y estable entre recargas.

No se busca el mínimo absoluto de transferencias: ese problema es NP-hard en general; el greedy
cumple la cota ≤ n − 1 que exige el requisito y es O(n log n) para n ≤ 6.

### 7.4 Invariantes que deben cubrir los tests

1. `sum(shares) == amountCents` para cualquier importe y subconjunto (property-based).
2. `max(share) − min(share) ≤ 1`.
3. `sum(netCents) == 0` tras crear, editar y borrar gastos.
4. Toda transferencia tiene `amountCents > 0`, extremos distintos y `count ≤ n − 1`.
5. Aplicar las transferencias deja todos los netos a 0.
6. Grupo sin gastos → todos los netos 0 y `transfers == []`.
7. Editar un gasto recalcula cuotas, saldos y liquidaciones; borrar el último deja todo a 0.

## 8. Convenciones

### 8.1 Identificadores

- **Entidades**: UUID v4 (`crypto.randomUUID()`), 36 caracteres, en `TEXT`. No se exponen códigos
  autoincrementales.
- **Grupo**: `code` público de 8 símbolos con alfabeto `A-HJ-NP-Z2-9` (sin `I`, `O`, `0`, `1`),
  mostrado como `XXXX-XXXX` (p. ej. `LUNA-7Q2F`). 32⁸ ≈ 1,1 × 10¹² combinaciones (~40 bits); se
  acepta minúscula y sin guion y se normaliza. Colisión al crear: reintentar hasta 5 veces.
- **URLs**: `/api/groups/{code}/...`; los ids de miembro/gasto van en el cuerpo o en la ruta
  anidada. Un id de otro grupo devuelve 404, nunca datos ajenos.

### 8.2 Fechas, horas e importes

| Contexto | Formato |
|---|---|
| API `spentOn` | `YYYY-MM-DD` (fecha civil, sin hora) |
| API `createdAt`/`updatedAt` | ISO-8601 UTC con milisegundos y `Z` |
| Base de datos | texto ISO; comparación lexicográfica correcta |
| UI fechas | «Hoy», «Ayer», «5 dic 2026» (`Intl.DateTimeFormat('es-ES')`) |
| API importes | enteros de céntimos (`amountCents`, `shareCents`, `netCents`) |
| UI importes | `Intl.NumberFormat('es-ES', {style:'currency', currency:'EUR'})` → «1.234,56 €» |
| Entrada UI | acepta coma o punto; rechaza más de 2 decimales; se convierte a céntimos antes de enviar |
| «Hoy» | `Europe/Madrid` en servidor; `max=hoy` en el control de fecha del cliente |

No se usa `Date` para aritmética monetaria en ningún punto. Los timestamps se generan en el
servidor; el cliente no puede fijar `createdAt`.

### 8.3 Errores, transacciones y consistencia

- Errores de dominio como `AppError { code, status, message, fields? }`; un `errorHandler` de
  Fastify los serializa y registra el resto como 500 genérico.
- **Toda escritura multi-tabla va en transacción**: crear/editar gasto = upsert del gasto +
  borrado/inserción de cuotas; crear miembro = calcular `position` + insertar. Si algo falla, no
  queda un gasto sin cuotas.
- SQL siempre con **sentencias preparadas** (`better-sqlite3`); nunca concatenación.
- Configuración de conexión: `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=5000`,
  `synchronous=NORMAL`. Una sola instancia de API escribe; no se comparte el fichero entre
  procesos.
- **Sin caché de saldos**: cada lectura agrega. `Cache-Control: no-store` evita datos viejos tras
  editar o borrar.
- Logs JSON de `pino` con `requestId`, método, ruta, estado y duración; sin cuerpos completos ni
  códigos de grupo en claro (se registran truncados).

### 8.4 Semillas de datos

`npm run seed` (solo si `SEED_DEMO=1`) crea de forma **idempotente** el grupo `LUNA-7Q2F`
«Piso Luna» con Ana, Luis, Bea y Carlos y 3 gastos de ejemplo (compra 30,00 €, luz 45,00 €,
limpieza 12,00 €) con fechas relativas a hoy y repartos distintos (todos y subconjunto). No se
ejecuta en producción. Los tests usan una base temporal propia y no dependen del seed.

### 8.5 Ejecución local y contenedores

Requisitos: Node 24 LTS, npm 11 y Docker (para el Hito 6).

```bash
npm install
npm run db:migrate          # aplica migrations/001_init.sql
SEED_DEMO=1 npm run seed    # opcional, datos de demo
npm run dev                 # API :3000 + Vite :5173 con proxy /api → :3000
npm test                    # unitarias + integración (SQLite temporal)
```

```bash
npm run build               # SPA estática + API compilada
docker compose -f docker/compose.yaml up -d --build   # http://localhost:8080
```

Contrato de la imagen: escucha en `3000`, sirve la SPA y `/api` en el mismo origen, escribe en el
volumen `app-data:/data` y expone `GET /api/health`. `docker/compose.yaml` añade un servicio de
backup (cron) que ejecuta `VACUUM INTO /backups/app-YYYYMMDD.db` y retiene 7 copias. El usuario del
contenedor no es root. La imagen base es `node:24-bookworm-slim` (glibc) para aprovechar los
binarios precompilados de `better-sqlite3`; si no hubiera prebuild, la etapa de build instala
`python3 make g++` y no se traslada al runtime.

## 9. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| SQLite sobre disco efímero o serverless | Pérdida de datos (RNF-06) | Contenedor con volumen persistente; el arranque falla si `DATABASE_PATH` no es escribible; backups diarios y restore probado. |
| Una sola instancia / escritor único | No escala horizontalmente | Aceptado para 2–6 personas; si crece, migrar a PostgreSQL (acceso a datos aislado). |
| Ediciones concurrentes del mismo gasto | «Last write wins» silencioso | Aceptado en MVP; la UI recarga tras guardar. Evolución: `If-Match` con `updatedAt`. |
| Doble envío por reintento de red | Gasto duplicado | Botón deshabilitado durante el guardado; evolución: `Idempotency-Key`. |
| Código de grupo filtrado o adivinado | Cualquiera con el código edita/borra | 40 bits, sin listado, rate limit por IP, HTTPS; sin roles por requisito (ADR-0004). |
| Error de redondeo | Descuadre visible | Céntimos enteros, una sola implementación, tests de propiedades e invariantes. |
| Zona horaria en «fecha no futura» | Rechazo/aceptación inesperada | «Hoy» se calcula siempre en `Europe/Madrid`; `spentOn` es fecha civil. |
| Módulo nativo `better-sqlite3` | Fallo de build en Docker/ARM | Imagen glibc, prebuilds y toolchain solo en la etapa de build. |
| Host gratuito que suspende o pide tarjeta | Incumple RNF-03/RNF-05 | Perfil elegido sin tarjeta y sin suspensión; el PaaS efímero se reserva para demos. |
| Backup nunca restaurado | Falsa sensación de seguridad | Runbook de restore y prueba trimestral; backup fuera del mismo volumen. |
| Dependencias comprometidas | Seguridad de la cadena de suministro | Lockfile, `npm audit`, mínimo de dependencias, sin scripts de terceros en cliente. |
| XSS en nombres/conceptos | Robo de sesión (no hay sesión) o UI rota | React escapa por defecto; nada de `dangerouslySetInnerHTML`; CSP sin terceros. |

## 10. Trazabilidad RNF → decisión

| RNF | Decisión arquitectónica |
|---|---|
| RNF-01 Mobile-first | SPA React responsive, ancho máximo 560 px, CSS con objetivos de 44 px; sin app nativa. |
| RNF-02 Español | Textos y mensajes de API en español; `Intl` con `es-ES`; `<html lang="es">`. |
| RNF-03 Coste cero | Stack 100 % OSS; un contenedor en host propio/VM sin tarjeta; sin servicios gestionados. |
| RNF-04 Exactitud | Céntimos enteros de extremo a extremo; reparto y liquidación en `packages/shared`; tests de propiedades; saldos derivados. |
| RNF-05 Rendimiento | Índices por grupo/fecha; agregados SQL; una sola consulta por pantalla; SPA ligera; objetivo < 500 ms con 1.000 gastos. |
| RNF-06 Persistencia | SQLite en volumen + WAL; servidor como fuente de verdad; backups y restore; el cliente no guarda gastos. |
| RNF-07 Usabilidad | API de escritura completa (la UI envía todo el formulario), errores por campo y valores por defecto en el cliente. |
| RNF-08 Accesibilidad | Componentes semánticos propios, foco visible, `aria-live`; sin kit que imponga patrones inaccesibles. |
| RNF-09 Seguridad | HTTPS en el proxy/túnel; código de 40 bits; validación de servidor con Zod; prepared statements; sin secretos en el repo. |
| RNF-10 Privacidad | Solo nombre e importes; sin email/teléfono/trackers; borrado real de gastos y cuotas en cascada. |
| RNF-11 Compatibilidad | Build Vite para navegadores *evergreen*; sin plugins nativos; mismas APIs en Chrome/Safari/Firefox/Edge. |
| RNF-12 Moneda | `currency = 'EUR'` fijo; céntimos; formato es-ES en UI; sin conversión. |

## 11. Límites de esta fase y traspaso

- **No** se implementa código ni se crean los ADR fuera de `docs/`; el Hito 5 crea el esqueleto y
  el Hito 6 implementa.
- El tech lead (Fase 4) puede trocear por módulos: `groups`, `members`, `expenses`, `balances`,
  `settlements`, y por pantallas S1–S8. Los contratos de §6 y los invariantes de §7.4 son la base
  de los tests de aceptación.
- Fuera de alcance y sin diseño: login/roles, multi-grupo avanzado, edición/borrado de miembros o
  grupo, monedas múltiples, paginación, exportación, pagos reales y notificaciones.
- Decisiones registradas: `docs/adr/0001-stack-y-despliegue-gratuito.md`,
  `docs/adr/0002-saldos-y-liquidaciones-derivados.md`,
  `docs/adr/0003-importes-en-centimos.md` y
  `docs/adr/0004-acceso-por-codigo-sin-login.md`.
