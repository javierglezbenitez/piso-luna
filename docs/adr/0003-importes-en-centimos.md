# ADR-0003 — Importes en céntimos

- **Estado:** Aceptado
- **Fecha:** 2026-12-05

## Contexto

RNF-04 exige exactitud monetaria sin desviación: la suma de cuotas debe ser el importe y la suma de
saldos 0,00 €. Los números en coma flotante binaria no representan de forma exacta valores como
0,10 € (`0.1 + 0.2 !== 0.3`), y el reparto de 10,00 € entre 3 necesita una regla determinista para
el céntimo sobrante. El importe se teclea en formato es-ES («10,50»), pero se calcula y almacena
en el servidor.

## Decisión

**Todo el dinero es entero en céntimos**, de extremo a extremo: `amountCents`, `shareCents`,
`paidCents`, `owedCents` y `netCents`; en SQLite, columnas `INTEGER` (nunca `REAL`). La API solo
acepta céntimos enteros y rechaza cualquier valor no entero (lo que cubre la regla de ≤ 2
decimales). La conversión ocurre solo en los bordes: el cliente parsea «10,50» → `1050` y formatea
con `Intl.NumberFormat('es-ES')`; el servidor no formatea.

Reparto determinista: `base = floor(importe / n)` y `resto = importe mod n`; los primeros `resto`
participantes **en el orden estable de miembros** (`position`) reciben un céntimo más. El
resultado se congela en `expense_shares` al guardar y se recalcula al editar. Se admite cuota 0 en
el caso límite de importe menor que participantes (1 céntimo entre 3 → 1/0/0). Importe máximo:
999.999,99 €. Prohibido `parseFloat` para dinero, `toFixed` para calcular y cualquier `REAL`.

## Alternativas consideradas

- **`number` en euros (coma flotante):** simple, pero introduce errores de redondeo y viola
  RNF-04; el redondeo por gasto no garantiza que la suma cuadre.
- **`decimal.js`/`big.js`:** evita el error binario, pero añade dependencia y conversiones; aun así
  habría que definir la regla de reparto y persistir de forma exacta.
- **`NUMERIC` de PostgreSQL:** exacto en base de datos, pero exige un servidor y sigue necesitando
  la lógica de distribución del céntimo; no aporta sobre enteros.
- **Guardar importes formateados como texto:** evita perder decimales, pero impide sumar y ordenar
  con SQL y traslada el problema a cada consulta.

## Consecuencias

- **A favor:** sumas y comparaciones exactas, reparto reproducible, independiente del motor y
  trivial de testear con `fast-check`; la base no puede guardar fracciones de céntimo.
- **En contra:** hay que convertir en la UI y validar el formato; los informes deben dividir para
  mostrar euros; el caso de cuota 0 debe contemplarse en la interfaz; el límite máximo debe
  validarse también en el cliente.
- **Invariantes:** `Σ cuotas = importe`, `max(cuota) − min(cuota) ≤ 1` y `Σ netos = 0`, cubiertos
  por tests unitarios y de propiedades.
