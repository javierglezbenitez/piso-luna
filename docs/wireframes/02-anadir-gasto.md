# Wireframe — S3 Añadir / editar gasto

Formulario de alta (y edición) de gasto. Objetivo: guardar en ≤ 30 s y ≤ 3 pasos. Valores por
defecto: fecha hoy, pagador = yo, participantes = todos. En móvil el CTA queda fijo sobre el teclado.

```
┌──────────────────────────────────────────┐
│  ←   Añadir gasto                        │ 1
├──────────────────────────────────────────┤
│                                          │
│  IMPORTE *                               │ 2
│  ┌────────────────────────────────┐      │
│  │ 30,00                      €   │      │
│  └────────────────────────────────┘      │
│  ⚠ El importe debe ser mayor que 0,00 €  │ 3
│                                          │
│  CONCEPTO *                              │ 4
│  ┌────────────────────────────────┐      │
│  │ Compra semanal                 │      │
│  └────────────────────────────────┘      │
│                             12 / 80      │
│                                          │
│  FECHA *                                 │ 5
│  ┌────────────────────────────────┐      │
│  │ 05/12/2026                [📅] │      │
│  └────────────────────────────────┘      │
│                                          │
│  PAGÓ *                                  │ 6
│  ┌────────────────────────────────┐      │
│  │ Ana (tú)                     ▾ │      │
│  └────────────────────────────────┘      │
│                                          │
│  ENTRE QUIÉNES *           [ Todos ✓ ]   │ 7
│  ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│  │ Ana    ✓ │ │ Luis   ✓ │ │ Bea    ✓ │  │ 8
│  └──────────┘ └──────────┘ └──────────┘  │
│  ┌──────────┐                            │
│  │ Carlos ✓ │                            │
│  └──────────┘                            │
│  4 personas · 7,50 € cada una            │ 9
│  El pagador no tiene que participar.     │
│                                          │
├──────────────────────────────────────────┤
│         [    Guardar gasto    ]          │ 10
└──────────────────────────────────────────┘
```

## Anotaciones

1. **Cabecera y salida.** «←» vuelve sin guardar. Si hay cambios, modal «¿Descartar cambios?»
   [Seguir editando] [Descartar]. En edición el título es «Editar gasto» y el CTA «Guardar cambios».
2. **Importe.** Foco inicial y teclado numérico (`inputmode="decimal"`). Acepta coma o punto; se
   muestra con coma es-ES. Sufijo «€» fijo. `enterkeyhint="done"` para saltar al guardado.
3. **Error junto al campo.** Icono + texto, `role="alert"` y `aria-describedby`. No depende del
   color. El foco va al primer campo con error. Ejemplos: «Escribe el importe.», «Usa como máximo 2
   decimales (por ejemplo, 10,50).», «Introduce un importe válido (por ejemplo, 12,50).».
4. **Concepto.** Máximo 80 caracteres con contador visible a partir de 60. Error si está vacío o se
   pasa: «Escribe un concepto.» / «El concepto no puede pasar de 80 caracteres.».
5. **Fecha.** Control nativo, por defecto hoy, `max=hoy`. Error: «La fecha no puede ser futura.».
6. **Pagador.** Selector con los miembros del grupo; por defecto yo («Ana (tú)»). Solo se ofrecen
   miembros, así que no se puede elegir un pagador ajeno al piso. Obligatorio.
7. **«Todos».** Marca o desmarca a la vez. Estado seleccionado con ✓, borde grueso y no solo color.
   Si se desmarcan personas, «Todos» pasa a no marcado.
8. **Chips de participantes.** Alto ≥ 44 px, orden estable de miembros, selección múltiple real
   (`checkbox` en un `fieldset` con `legend`). Se puede desmarcar al pagador: pagar no implica
   participar. Mínimo un participante.
9. **Vista previa del reparto.** Importe entre seleccionados, orientativa: «4 personas · 7,50 € cada
   una». Con céntimos se muestra «≈ 3,33 €» y se avisa de que el reparto exacto se ajusta al guardar
   (céntimos en orden de lista, suma exacta). Se oculta si no hay participantes.
10. **CTA fijo.** Ancho completo, 48 px, sobre el teclado y respetando `safe-area`. Durante el
    guardado: «Guardando…», deshabilitado. Éxito: vuelve a Casa o Historial con «Gasto añadido»; en
    edición, «Cambios guardados». Error de red: banner y no se pierde lo escrito.

## Estados y variantes

| Caso | Qué cambia |
|---|---|
| Enviar con participantes vacío | Bajo los chips: «Selecciona al menos un participante.»; no se guarda. |
| Enviar sin concepto | «Escribe un concepto.» bajo el campo; foco ahí. |
| Guardando | CTA «Guardando…» deshabilitado; el resto del formulario bloqueado. |
| Error de red | «No hemos podido guardar. Comprueba tu conexión e inténtalo de nuevo.» [Reintentar]. |
| Edición | Título «Editar gasto», CTA «Guardar cambios», campos prerrellenados con el gasto actual. |
| Gasto inválido en edición | Se rechaza y se conservan los datos anteriores; el formulario mantiene lo escrito. |

## Modal de confirmación de borrado (desde S7 Detalle)

```
┌──────────────────────────────────────┐
│  ¿Borrar «Compra semanal»?           │
│                                      │
│  Esta acción no se puede deshacer.   │
│  Los saldos se recalcularán.         │
│                                      │
│  [            Cancelar            ]  │
│  [           Sí, borrar           ]  │
└──────────────────────────────────────┘
```

- Foco inicial en «Cancelar»; «Esc» y tocar fuera cierran; foco atrapado y devuelto al botón de
  origen. «Sí, borrar» en rojo `#B91C1C`; al confirmar vuelve al historial con «Gasto borrado».
