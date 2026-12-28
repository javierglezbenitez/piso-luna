# Wireframe — S2 Vista casa (grupo)

Pantalla raíz tras crear o unirse a un grupo. Objetivo: ver el saldo propio de un vistazo y apuntar
un gasto en un toque. Mobile 360 px; contenido a una columna.

```
┌──────────────────────────────────────────┐
│  Piso Luna                 [LUNA-7Q2F] ⤴ │ 1
│  Tú: Ana                                 │ 2
├──────────────────────────────────────────┤
│                                          │
│  TU SALDO                                │ 3
│  +5,00 €   te deben                      │
│  Pagado 30,00 € · te corresponde 25,00 € │
│                                          │
├──────────────────────────────────────────┤
│  EL PISO                                 │ 4
│  Ana (tú)                    +5,00 €     │
│                              te deben    │
│  Luis                       +20,00 €     │
│                              a favor     │
│  Bea                        −25,00 €     │
│                              debe        │
│  ──────────────────────────────────────  │
│  Suma                         0,00 €     │
├──────────────────────────────────────────┤
│  ÚLTIMOS GASTOS                          │ 5
│  Compra semanal              30,00 €     │
│  Hoy · pagó Ana · 10,00 € por persona    │
│  ──────────────────────────────────────  │
│  Factura de la luz           45,00 €     │
│  Ayer · pagó Luis · 15,00 € por persona  │
│  ──────────────────────────────────────  │
│  Ver todo el historial →                 │ 6
│                                          │
│                              ( + )       │ 7
├──────────────────────────────────────────┤
│   Casa     Historial    Saldos  Miembros │ 8
│    ●                                     │
└──────────────────────────────────────────┘
```

## Anotaciones

1. **Cabecera del grupo.** Nombre del piso y chip con el código. Tocar el chip copia el código;
   el icono ⤴ abre «Compartir enlace» (Web Share API o copiar al portapapeles). Aviso: «Enlace
   copiado».
2. **Identidad local.** Muestra con qué nombre entré («Tú: Ana»). Se usa para prerrellenar el
   pagador. Sin acción (no hay cambio de identidad en el MVP).
3. **Tarjeta «Tu saldo».** Respuesta principal: neto con signo y texto («te deben»), más desglose
   pagado / te corresponde. Verde de saldo a favor, pero el significado va en el texto. Tocar la
   tarjeta no hace nada (evita destinos ambiguos); el detalle está en la pestaña Saldos.
4. **Resumen del piso.** Neto por miembro en orden estable de la lista; cada fila lleva signo y
   etiqueta («a favor» / «debe»; en mi fila, «te deben» / «debes»). Pie con la suma `0,00 €` como
   prueba de cuadre. Filas de 44 px como mínimo.
5. **Últimos 3 gastos.** Concepto, importe, fecha legible, pagador y cuota por persona. Cada fila
   abre el detalle (S7). Si hay menos de 3, se muestran los que haya.
6. **«Ver todo el historial».** Enlace a la pestaña Historial (S6).
7. **FAB «+».** 56 px, fijo abajo a la derecha sobre la barra; abre «Añadir gasto» (S3). Es la
   acción principal y debe quedar al alcance del pulgar. Se oculta al hacer scroll hacia abajo.
8. **Barra inferior.** 4 pestañas con etiqueta e icono: Casa · Historial · Saldos · Miembros.
   Activa con `aria-current="page"`; objetivo táctil ≥ 44 px; «Casa» marcada con ● en el wireframe.

## Variante: estado vacío (sin gastos)

```
┌──────────────────────────────────────────┐
│  Piso Luna                 [LUNA-7Q2F] ⤴ │
│  Tú: Ana                                 │
├──────────────────────────────────────────┤
│                                          │
│              ( icono casa )              │
│                                          │
│        Aún no hay gastos en el piso      │
│   Apunta el primero y repártelo entre    │
│   todos.                                 │
│                                          │
│          [  + Añadir gasto  ]            │
│                                          │
│  EL PISO                                 │
│  Ana                           0,00 €    │
│  Luis                          0,00 €    │
│  Bea                           0,00 €    │
│  Suma                          0,00 €    │
├──────────────────────────────────────────┤
│   Casa     Historial    Saldos  Miembros │
│    ●                                     │
└──────────────────────────────────────────┘
```

- Sin gastos no se muestran «Últimos gastos» ni el FAB: el CTA del estado vacío es la única acción
  principal, para no duplicar llamadas a la acción.
- Los saldos se muestran a `0,00 €` para que se entienda que el grupo existe y está cuadrado.

## Estados de la pantalla

| Estado | Representación |
|---|---|
| Cargando | Esqueletos de tarjeta de saldo + 3 filas; texto «Cargando…» para lectores. |
| Error de red | Banner bajo la cabecera: «No hemos podido cargar el piso.» [Reintentar]. |
| Error de grupo | «Este enlace no es válido o el grupo ya no existe.» [Volver al inicio]. |
| Éxito al guardar | Vuelve aquí con aviso «Gasto añadido» y saldos ya recalculados. |
