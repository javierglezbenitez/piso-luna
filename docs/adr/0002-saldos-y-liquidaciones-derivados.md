# ADR-0002 — Saldos y liquidaciones derivados

- **Estado:** Aceptado
- **Fecha:** 2026-12-05

## Contexto

RF-08 exige saldo por persona (pagado, le corresponde y neto) con suma exactamente 0,00 €; RF-09,
liquidaciones con ≤ miembros − 1 transferencias. RF-11 y RF-12 permiten editar y borrar gastos, y
tras hacerlo saldos y liquidaciones deben reflejarlo (US-05, US-08). Los datos cambian poco y el
volumen es pequeño (≤ 6 miembros, ≤ 1.000 gastos), pero un descuadre visible destruye la confianza
en la app.

## Decisión

**No se almacenan saldos ni transferencias.** La base solo guarda grupos, miembros, gastos y cuotas
(`expense_shares`). En cada lectura:

- `GET /api/groups/{code}/balances` agrega por SQL `pagado = Σ gastos como pagador` y
  `le corresponde = Σ cuotas`; `neto = pagado − corresponde`.
- `GET /api/groups/{code}/settlements` calcula los netos y aplica el greedy determinista de
  `packages/shared` (acreedores/deudores ordenados; cada transferencia salda al menos a un miembro).

El cliente muestra lo que devuelve el servidor; solo usa la función compartida para la vista previa
del reparto, nunca como fuente de verdad.

## Alternativas consideradas

- **Tabla de saldos actualizada en cada escritura:** lecturas más rápidas, pero duplica el estado,
  exige transacciones complejas en alta/edición/borrado y cualquier fallo deja saldos desviados que
  hay que reconstruir desde los gastos de todos modos.
- **Caché materializada o triggers:** optimización prematura; añade invalidación y una segunda
  fuente de verdad sin necesidad a este volumen.
- **Calcular en el frontend con todo el historial:** duplica la lógica, confía en el cliente,
  obliga a descargar todos los gastos y puede discrepar entre dispositivos.
- **Guardar una foto de saldos por gasto:** no resuelve la agregación ni las ediciones; sigue
  necesitando recálculo.

## Consecuencias

- **A favor:** los saldos siempre cuadran con los gastos; editar o borrar no requiere reconciliar
  nada; menos esquema y menos bugs; una sola implementación de la matemática, probada con
  propiedades (suma de netos = 0, transferencias ≤ n − 1).
- **En contra:** cada lectura cuesta O(gastos + cuotas); con 1.000 gastos son milisegundos, pero
  no habría que hacerlo con millones de filas. Si el rendimiento se degradara, se añadiría una
  caché invalidada por escritura, nunca como dato editable.
- **Límite:** no hay histórico de saldos («cuánto debía el 1 de enero»), fuera de alcance del MVP.
