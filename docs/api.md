# API — Piso Luna (MVP)

Contrato real de la API implementada en `src/api/`. Documenta solo lo que existe en el código.

## Convenciones

- **Base URL local:** `http://localhost:3000` (Docker staging: `http://localhost:5001`, prod: `http://localhost:5000`).
- **Formato:** JSON (`Content-Type: application/json`).
- **Importes:** enteros en **céntimos** (`amountCents`, `shareCents`, `paidCents`, `owedCents`, `netCents`). Ejemplo: `30,00 €` = `3000`. Nunca se usan decimales de euro en la API.
- **Fecha del gasto (`spentOn`):** `YYYY-MM-DD` (fecha civil). La fecha «hoy» se valida en zona `Europe/Madrid`.
- **Reparto:** el servidor reparte el importe a partes iguales entre los miembros existentes en orden de `position` (Ana, Luis, Bea). El cliente no envía cuotas.
- **Caché:** las respuestas bajo `/api/*` se sirven con `Cache-Control: no-store`.
- **Límite de cuerpo:** 64 KB.

## Formato de error

Todas las respuestas de error usan el mismo sobre:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Revisa los campos marcados.",
  "fields": {
    "amount": "El importe debe ser mayor que 0,00 €."
  }
}
```

- `code`: identificador estable en inglés.
- `message`: mensaje en español, apto para mostrar en UI.
- `fields` (opcional): mapa campo → mensaje cuando el error es de validación por campo.

Códigos observados:

| HTTP | `code` | Cuándo |
|---:|---|---|
| 400 | `VALIDATION_ERROR` | Cuerpo inválido, campos faltantes/inválidos o campos desconocidos. |
| 404 | `NOT_FOUND` | Ruta o recurso no encontrado. |
| 413 | `PAYLOAD_TOO_LARGE` | Cuerpo mayor que 64 KB. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Tipo de contenido no admitido. |
| 429 | `RATE_LIMITED` | Demasiadas peticiones (mapeado por el manejador de errores). |
| 500 | `INTERNAL_ERROR` | Error inesperado (sin detalles internos). |
| 503 | — | Health check con BD no disponible: `{"status":"error","db":"error"}`. |

## Endpoints

### 1. Health check

- **Método:** `GET`
- **Ruta:** `/api/health` (también disponible como `/health`)
- **Request:** sin cuerpo.

**Respuesta 200**

```json
{
  "status": "ok",
  "db": "ok"
}
```

**Respuesta 503** (BD no disponible)

```json
{
  "status": "error",
  "db": "error"
}
```

**Ejemplo**

```bash
curl -s http://localhost:3000/api/health
```

---

### 2. Listar miembros

- **Método:** `GET`
- **Ruta:** `/api/members`
- **Request:** sin cuerpo.

**Respuesta 200**

```json
{
  "members": [
    { "id": 1, "name": "Ana", "position": 0 },
    { "id": 2, "name": "Luis", "position": 1 },
    { "id": 3, "name": "Bea", "position": 2 }
  ]
}
```

Notas:
- Los miembros salen ordenados por `position` ascendente.
- En el MVP los miembros son fijos (seed): Ana, Luis y Bea.

**Ejemplo**

```bash
curl -s http://localhost:3000/api/members
```

---

### 3. Listar gastos

- **Método:** `GET`
- **Ruta:** `/api/expenses`
- **Request:** sin cuerpo.

**Respuesta 200**

```json
{
  "expenses": [
    {
      "id": 7,
      "concept": "Compra semanal",
      "amountCents": 3000,
      "spentOn": "2026-12-15",
      "payerId": 1,
      "payerName": "Ana",
      "createdAt": "2026-12-15 10:20:00.000",
      "shares": [
        { "memberId": 1, "name": "Ana", "shareCents": 1000, "position": 0 },
        { "memberId": 2, "name": "Luis", "shareCents": 1000, "position": 1 },
        { "memberId": 3, "name": "Bea", "shareCents": 1000, "position": 2 }
      ]
    }
  ]
}
```

Notas:
- Orden: más reciente primero (`spentOn` DESC, `id` DESC).
- Cada gasto incluye sus cuotas (`shares`) calculadas por el servidor.
- Si no hay gastos, devuelve `{"expenses": []}`.

**Ejemplo**

```bash
curl -s http://localhost:3000/api/expenses
```

---

### 4. Crear gasto

- **Método:** `POST`
- **Ruta:** `/api/expenses`
- **Request body (JSON):**

```json
{
  "concept": "Compra semanal",
  "amount": 3000,
  "payerId": 1,
  "spentOn": "2026-12-15"
}
```

Campos:

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---:|---|
| `concept` | string | sí | 1–80 caracteres tras recortar espacios. |
| `amount` | number (entero) | sí | Céntimos enteros; mínimo `1` (0,01 €), máximo `99999999` (999.999,99 €). No se aceptan decimales ni strings. |
| `payerId` | number (entero) | sí | ID de un miembro existente. |
| `spentOn` | string | no | `YYYY-MM-DD` real, no futura (según `Europe/Madrid`). Si falta, es `null` o `""`, se usa el día actual. |

Campos desconocidos: se rechazan con `400 VALIDATION_ERROR` (detalle por campo `Este campo no está permitido.`). El cliente no debe enviar `shares` ni `participantIds`.

**Respuesta 201**

```json
{
  "expense": {
    "id": 1,
    "concept": "Compra semanal",
    "amountCents": 3000,
    "spentOn": "2026-12-15",
    "payerId": 1,
    "payerName": "Ana",
    "createdAt": "2026-12-15 10:20:00.000",
    "shares": [
      { "memberId": 1, "name": "Ana", "shareCents": 1000, "position": 0 },
      { "memberId": 2, "name": "Luis", "shareCents": 1000, "position": 1 },
      { "memberId": 3, "name": "Bea", "shareCents": 1000, "position": 2 }
    ]
  }
}
```

**Errores 400 (ejemplos)**

Importe inválido:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Revisa los campos marcados.",
  "fields": {
    "amount": "El importe debe ser mayor que 0,00 €."
  }
}
```

Varios campos inválidos a la vez:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Revisa los campos marcados.",
  "fields": {
    "concept": "Escribe un concepto.",
    "amount": "El importe debe ser mayor que 0,00 €.",
    "payerId": "Elige quién pagó el gasto."
  }
}
```

Mensajes de validación posibles (según código):
- `amount`: `El importe debe ser mayor que 0,00 €.` / `El importe no puede pasar de 999.999,99 €.`
- `concept`: `Escribe un concepto.` / `El concepto no puede pasar de 80 caracteres.`
- `payerId`: `Elige quién pagó el gasto.`
- `spentOn`: `Elige una fecha válida.` / `La fecha no puede ser futura.`
- campo desconocido: `Este campo no está permitido.`

**Ejemplo**

```bash
curl -s -X POST http://localhost:3000/api/expenses \
  -H "Content-Type: application/json" \
  -d '{"concept":"Compra semanal","amount":3000,"payerId":1,"spentOn":"2026-12-15"}'
```

Ejemplo con reparto no exacto (10,00 € entre 3 = 1000 céntimos):

```bash
curl -s -X POST http://localhost:3000/api/expenses \
  -H "Content-Type: application/json" \
  -d '{"concept":"Café","amount":1000,"payerId":1}'
```

Respuesta (cuotas): `334, 333, 333` (suma 1000; diferencia máxima 1 céntimo).

---

### 5. Ver saldos

- **Método:** `GET`
- **Ruta:** `/api/balances`
- **Request:** sin cuerpo.

**Respuesta 200**

```json
{
  "members": [
    {
      "memberId": 1,
      "name": "Ana",
      "position": 0,
      "paidCents": 3000,
      "owedCents": 1000,
      "netCents": 2000
    },
    {
      "memberId": 2,
      "name": "Luis",
      "position": 1,
      "paidCents": 0,
      "owedCents": 1000,
      "netCents": -1000
    },
    {
      "memberId": 3,
      "name": "Bea",
      "position": 2,
      "paidCents": 0,
      "owedCents": 1000,
      "netCents": -1000
    }
  ],
  "totalNetCents": 0
}
```

Notas:
- `netCents = paidCents - owedCents`.
- `netCents` positivo: al miembro le deben; negativo: el miembro debe.
- `totalNetCents` debe ser siempre `0` (invariante de consistencia).
- Los miembros sin actividad aparecen con valores a 0.

**Ejemplo**

```bash
curl -s http://localhost:3000/api/balances
```

## Notas de implementación (útiles para integradores)

- El reparto se calcula con `splitEqually` (dominio): `base = floor(amount/n)`, el resto reparte +1 céntimo a los primeros participantes en orden de `position`.
- El alta de gasto y sus cuotas se guardan en una transacción SQLite.
- La persistencia es SQLite (WAL). No hay autenticación en el MVP: la API debe usarse solo en entorno local/de confianza.
- La página web del MVP consume estos mismos endpoints desde `/`.
