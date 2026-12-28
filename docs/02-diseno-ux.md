# Diseño UX — Gastos compartidos de piso

Fase 2. Cubre US-01…US-08 de `docs/01-requisitos.md`. Web mobile-first, español, coste cero.
Un grupo = una casa. Sin login: código de grupo + nombre.

## 1. Principios de diseño

1. **Mobile-first, una mano.** Todo se usa a 320 px sin scroll horizontal; acciones principales en
   la mitad inferior de la pantalla. Contenido centrado con ancho máximo de 560 px.
2. **Apuntar en ≤ 30 s y ≤ 3 pasos.** Importe con teclado numérico y foco inicial; fecha = hoy,
   pagador = yo y participantes = todos por defecto. Solo se teclean importe y concepto.
3. **Sin fricción ni registro.** Crear o unirse son 2 campos. Nada de contraseñas, emails ni
   ajustes previos. El código se comparte con un toque.
4. **El saldo se entiende de un vistazo.** Una tarjeta responde «¿cuánto debo?»; el detalle queda a
   un toque. Saldo siempre con signo **y** texto (`+20,00 € · te deben`), nunca solo color.
5. **Confianza en los números.** Todo importe en formato es-ES (`1.234,56 €`), con cifras
   tabulares. Se muestra que la suma de saldos es `0,00 €` y el reparto exacto al céntimo.
6. **Corregir es seguro.** Editar recalcula todo; borrar exige confirmación y no toca a los
   miembros.

## 2. Flujos principales

**F1 — Crear grupo (US-01).**
Entrada → «Crear grupo» → nombre del piso + tu nombre → «Crear grupo» → Casa con código y botón
«Compartir enlace». Si el nombre está vacío o solo tiene espacios, error junto al campo y no se crea.

**F2 — Unirse a un grupo (US-01).**
Entrada → «Tengo un código» → pegar código o abrir enlace (se prerrellena) → validar → «¿Quién
eres?»: elegir nombre de la lista o «No estoy en la lista» y escribirlo → Casa. Código inválido:
error en el campo, sin acceso. Nombre vacío: error. Nombre duplicado: error.

**F3 — Añadir compañero (US-02).**
Miembros → campo «Nombre» + «Añadir» → aparece en la lista y queda disponible como pagador y
participante. Vacío o duplicado (sin distinguir mayúsculas/espacios): error y no se añade.

**F4 — Registrar gasto (US-03, US-04).**
FAB «+» (Casa o Historial) o CTA del estado vacío → formulario con valores por defecto → rellenar
importe y concepto → «Guardar gasto» → vuelve a la pantalla anterior con aviso «Gasto añadido» y
saldos ya actualizados. El reparto se calcula al guardar; la vista previa es orientativa.

**F5 — Consultar saldos (US-05).**
Pestaña Saldos → por persona: pagado, le corresponde y neto (signo + texto). Pie con «La suma de
saldos es 0,00 €». Sin gastos: todos a `0,00 €` con invitación a apuntar el primero.

**F6 — Ver liquidaciones (US-06).**
Saldos → selector «Saldos | Liquidaciones» → lista «Luis paga 10,00 € a Ana». Sin deudas:
«¡Cuentas saldadas!». Sin gastos: no se propone ninguna transferencia.

**F7 — Revisar historial y detalle (US-07).**
Pestaña Historial → lista de más reciente a más antiguo (empate de fecha: último creado primero) →
tocar una fila abre el detalle con pagador, participantes y cuota de cada uno. Volver conserva la
posición de la lista.

**F8 — Editar o borrar (US-08).**
Detalle → «Editar» abre el mismo formulario prerrellenado → «Guardar cambios» → aviso y recálculo.
Detalle → «Borrar gasto» → modal «¿Borrar “Compra”? Esta acción no se puede deshacer.» → «Sí,
borrar» → vuelve al historial con aviso; saldos y liquidaciones recalculados. Si era el último
gasto, todo queda a `0,00 €`. Si la edición no es válida, se conservan los datos anteriores.

## 3. Mapa de pantallas

```
S1 Entrada
 ├─ Crear grupo ─────────────────────────► S2 Casa
 ├─ Unirse con código ───────────────────► S2 Casa
 └─ Enlace con ?codigo ─► S1b ¿Quién eres? ─► S2 Casa

S2 Casa [pestaña]
 ├─ FAB «+» ────────────────────────────► S3 Añadir gasto ─► S2/S6 + aviso
 ├─ Chip de código / Compartir enlace
 ├─ Último gasto ────────────────────────► S7 Detalle
 └─ «Ver todo» ──────────────────────────► S6 Historial

S6 Historial [pestaña]
 ├─ Fila ────────────────────────────────► S7 Detalle
 │   ├─ Editar ─────────────────────────► S3 Editar gasto ─► S7/S6
 │   └─ Borrar ─────────────────────────► modal de confirmación
 └─ Vacío + CTA ─────────────────────────► S3 Añadir gasto

S4 Saldos [pestaña]
 └─ Selector «Saldos | Liquidaciones» ──► S5 Liquidaciones

S8 Miembros [pestaña]
 └─ Añadir miembro (en la propia pantalla)
```

## 4. Inventario de pantallas

### S1 — Entrada (crear o unirse)

- **Objetivo:** empezar en una sola decisión, sin explicación previa.
- **Elementos:** nombre de la app y claim «Las cuentas del piso, claras.»; botón primario
  «Crear grupo»; botón secundario «Tengo un código»; microcopy «Sin registro: solo un nombre y un
  código». Al elegir, el formulario aparece en la misma pantalla:
  - Crear: «Nombre del piso», «Tu nombre», CTA «Crear grupo».
  - Unirse: «Código del piso», CTA «Entrar»; después, «¿Quién eres?» con la lista de miembros y
    «No estoy en la lista» (campo de nombre).
- **Estados:** carga en el botón (`Creando…` / `Entrando…`); error de código, nombre vacío o
  duplicado junto al campo; éxito → Casa.

### S2 — Casa / vista del grupo

- **Objetivo:** responder «¿cómo van las cuentas?» y permitir apuntar en un toque.
- **Elementos:** cabecera con nombre del piso, chip con el código (tocar = copiar) y «Compartir
  enlace»; identidad local «Tú: Ana»; tarjeta «Tu saldo» (neto, pagado, te corresponde); resumen
  del piso con el neto de cada miembro y total `0,00 €`; últimos 3 gastos con «Ver todo»; FAB «+».
- **Estados:** vacío («Aún no hay gastos en el piso» + CTA); esqueletos de carga; error con
  «Reintentar»; aviso tras guardar.

### S3 — Añadir / editar gasto

- **Objetivo:** registrar en ≤ 30 s, con dos campos que teclear.
- **Elementos:** cabecera con «←» y título (en edición, «Editar gasto»); importe, concepto, fecha,
  pagador, participantes y vista previa del reparto; CTA fijo «Guardar gasto» («Guardar cambios» al
  editar). Detalle de campos en §6.
- **Estados:** validación junto al campo; guardando con CTA deshabilitado; error de red sin perder
  lo escrito; éxito → pantalla anterior + aviso. Salir con cambios pide «Descartar cambios».

### S4 — Saldos

- **Objetivo:** saber cuánto ha puesto y cuánto debe cada persona.
- **Elementos:** título «Saldos del piso»; selector «Saldos | Liquidaciones»; fila por miembro con
  nombre, pagado, le corresponde y neto con signo y texto; mi fila marcada «Tú»; pie «La suma de
  saldos es 0,00 €»; ayuda breve «Neto = pagado − te corresponde».
- **Estados:** sin gastos, todos a `0,00 €` y CTA para apuntar; esqueletos; error con reintento.

### S5 — Liquidaciones

- **Objetivo:** saber exactamente quién paga a quién con el mínimo de transferencias.
- **Elementos:** mismo selector; frase «Con estos pagos las cuentas quedan a cero.»; filas
  «Luis → Ana · 10,00 €» con texto «Luis paga a Ana»; ninguna acción de pago real (la app solo
  calcula).
- **Estados:** cuentas a cero → «¡Cuentas saldadas!» con icono de check y texto; sin gastos → «Aún
  no hay gastos que saldar»; carga y error como S4.

### S6 — Historial

- **Objetivo:** recordar qué se pagó y cómo se dividió.
- **Elementos:** lista descendente; cada fila: concepto, fecha legible («Hoy», «Ayer», «5 dic
  2026»), «Pagó Ana», importe y tu cuota; sin filtros ni paginación en el MVP; CTA «+» también aquí.
- **Estados:** vacío con CTA «Añadir gasto»; esqueletos; error con reintento.

### S7 — Detalle de gasto

- **Objetivo:** ver el reparto exacto y corregirlo.
- **Elementos:** concepto e importe grandes; fecha; «Pagó Ana»; lista de participantes con su cuota
  (solo los seleccionados); comprobación «Las cuotas suman 30,00 €»; acciones «Editar» y «Borrar
  gasto» (peligro, separada).
- **Estados:** carga; error; modal de borrado con foco atrapado; éxito → historial + aviso.

### S8 — Miembros

- **Objetivo:** mantener la lista de personas entre las que se reparte.
- **Elementos:** lista de nombres con insignia «Tú»; campo «Nombre» + botón «Añadir»; ayuda «Los
  nombres se usan para pagar y participar». No se editan ni eliminan miembros (fuera de alcance).
- **Estados:** si solo estás tú, «Añade a tus compañeros para repartir gastos»; error de nombre
  vacío o duplicado; carga y error.

## 5. Navegación y jerarquía

- **Barra inferior fija** con 4 pestañas, etiqueta siempre visible (no solo icono): **Casa ·
  Historial · Saldos · Miembros**. Objetivo táctil ≥ 44 px; `aria-current="page"` en la activa.
- **FAB «+»** de 56 px, fijo abajo a la derecha por encima de la barra, solo en Casa e Historial.
  Es la acción principal del producto.
- **Liquidaciones** no ocupa pestaña: vive dentro de Saldos con un selector de dos opciones. Evita
  una quinta pestaña y mantiene juntos «cuánto» y «a quién».
- **Jerarquía:** Casa (raíz) → Saldos (respuesta rápida) → Liquidaciones (detalle accionable);
  Historial → Detalle → Editar/Borrar. El formulario de gasto es modal en el flujo: al guardar se
  vuelve al origen.
- **Atrás:** en formulario con cambios pide confirmación; en detalle vuelve a la lista sin perder
  scroll; el modal se cierra con «Cancelar», «Esc» o tocando fuera.
- **Enlace profundo:** `…?codigo=XXXX` abre directamente «¿Quién eres?». Tras entrar, siempre Casa.

## 6. Formularios

### 6.1 Alta de gasto (S3)

| Campo | Control | Valor por defecto | Validación | Mensaje de error (es) |
|---|---|---|---|---|
| Importe | Texto, `inputmode="decimal"`, sufijo € | Vacío, con foco | Obligatorio, numérico, > 0, ≤ 2 decimales; acepta coma o punto | «Escribe el importe.» / «El importe debe ser mayor que 0,00 €.» / «Usa como máximo 2 decimales (por ejemplo, 10,50).» / «Introduce un importe válido (por ejemplo, 12,50).» |
| Concepto | Texto, 80 caracteres | Vacío | 1–80 tras recortar espacios | «Escribe un concepto.» / «El concepto no puede pasar de 80 caracteres.» |
| Fecha | Selector de fecha nativo, `max=hoy` | Hoy | Obligatoria, no futura | «Elige una fecha.» / «La fecha no puede ser futura.» |
| Pagador | Selector de miembros | Yo | Miembro del grupo (solo se ofrecen miembros) | «Elige quién pagó el gasto.» |
| Participantes | Chips de selección múltiple + «Todos» | Todos | ≥ 1 miembro | «Selecciona al menos un participante.» |

- **Pasos:** (1) importe y concepto, (2) revisar pagador y participantes —ya rellenos—, (3) guardar.
- **Ayuda:** «El pagador no tiene que participar» y vista previa «4 personas · 7,50 € cada una»
  (orientativa; los céntimos se ajustan al guardar en el orden de la lista).
- **Edición:** mismos campos prerrellenados, título «Editar gasto», CTA «Guardar cambios»; si falla,
  no se pierde nada.
- **Formato:** se muestra `30,00 €`; no se admite moneda distinta de EUR.

### 6.2 Otros formularios

| Formulario | Campos | Por defecto | Validación / error |
|---|---|---|---|
| Crear grupo | Nombre del piso; tu nombre | Vacíos | No vacíos tras recortar: «Escribe el nombre del piso.» / «Escribe tu nombre.» |
| Unirse | Código; luego nombre | Código prerrellenado si viene de enlace | Código válido: «Ese código no existe. Revísalo e inténtalo de nuevo.»; nombre no vacío y no duplicado |
| Añadir miembro | Nombre | Vacío | No vacío: «Escribe un nombre.»; único sin distinguir mayúsculas/espacios: ««Luis» ya está en el grupo.» |

- Errores siempre **junto al campo**, con icono y texto (no solo color), `role="alert"`.
- El foco va al primer campo con error al enviar; el botón solo se deshabilita mientras guarda.

## 7. Estados y microcopy

| Estado | Cuándo | Qué se ve |
|---|---|---|
| **Vacío** | Sin gastos / sin deudas / solo tú | Casa: «Aún no hay gastos en el piso. Apunta el primero y repártelo entre todos.» + CTA. Historial: mismo mensaje + «Añadir gasto». Saldos: «Todo a 0,00 €. Cuando apuntes un gasto verás aquí quién debe a quién.» Liquidaciones: «¡Cuentas saldadas! No hay transferencias pendientes.» Miembros: «Añade a tus compañeros para repartir gastos.» |
| **Cargando** | Al abrir pantalla o guardar | Esqueletos de 3 filas (no spinner a pantalla completa) + texto «Cargando…» para lectores. Botón: «Guardando…», deshabilitado. |
| **Error de campo** | Validación | Mensaje bajo el campo, borde de error, icono ⚠ y foco en el primer error. |
| **Error de red** | Fallo al cargar/guardar | Banner: «No hemos podido guardar. Comprueba tu conexión e inténtalo de nuevo.» [Reintentar]. No se pierde lo escrito. |
| **Error de grupo** | Código inválido o grupo inexistente | «Este enlace no es válido o el grupo ya no existe.» [Volver al inicio]. Sin acceso. |
| **Éxito** | Acción completada | Aviso inferior 4 s: «Gasto añadido», «Cambios guardados», «Gasto borrado», «Miembro añadido», «Enlace copiado». Anunciado con `aria-live="polite"`. |

Tono: tuteo, frases cortas, sin culpar («Revisa…», no «Has hecho mal…»), sin signos de exclamación
salvo el positivo «¡Cuentas saldadas!».

## 8. Sistema visual

### 8.1 Tipografía

- **Familia:** pila del sistema (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`). Sin
  webfonts: coste cero y carga instantánea.
- **Escala:** 32/28 (importe y saldo), 24 (título de pantalla), 20 (título de sección), 16 (cuerpo),
  14 (secundario, mínimo). Pesos 400, 600 y 700. Interlineado 1,4; títulos 1,2.
- **Números:** `font-variant-numeric: tabular-nums` en todos los importes para que las columnas
  alineen.

### 8.2 Espaciado y forma

- Base 4 px; escala 4, 8, 12, 16, 24, 32. Margen lateral 16; relleno de tarjeta 16; separación entre
  secciones 24.
- Radios: 8 px en campos, 12 px en tarjetas y botones, 999 px en chips.
- Ancho máximo de contenido 560 px, centrado. Barra inferior y CTA respetan `safe-area-inset-bottom`.

### 8.3 Paleta accesible (contraste ≥ 4,5:1)

| Uso | Color | Fondo | Contraste |
|---|---|---|---|
| Texto principal | `#111827` | `#FFFFFF` | 17,7:1 |
| Texto secundario | `#4B5563` | `#FFFFFF` | 7,5:1 |
| Primario (botón, enlaces) | `#0F5132` | `#FFFFFF` | 9,4:1 |
| Texto sobre primario | `#FFFFFF` | `#0F5132` | 9,4:1 |
| Saldo a favor | `#166534` | `#FFFFFF` | 7,1:1 |
| Saldo en contra | `#991B1B` | `#FFFFFF` | 8,3:1 |
| Error de campo | `#B91C1C` | `#FFFFFF` | 6,5:1 |
| Botón destructivo | `#B91C1C` con texto blanco | — | 6,5:1 |
| Fondo de app | `#F9FAFB` | — | — |
| Borde decorativo | `#D1D5DB` | — | — |
| Borde de campo | `#6B7280` | `#FFFFFF` | 4,8:1 |
| Foco | `#1D4ED8` (anillo 2 px, offset 2) | `#FFFFFF` | 6,7:1 |

- **Semántica de saldo:** siempre signo + palabra + color. En tu tarjeta: `+20,00 € · te deben`,
  `−10,00 € · debes`, `0,00 € · en paz`. En la lista del piso, en tercera persona:
  `+20,00 € · a favor`, `−10,00 € · debe`. El color nunca es el único indicador.
- Los tonos semánticos de saldo (`#166534` / `#991B1B`) no se usan para otra cosa; el verde
  primario `#0F5132` es el color de marca y de acciones.

### 8.4 Componentes

| Componente | Reglas |
|---|---|
| Botón primario | Altura 48 px, ancho completo en formularios, fondo `#0F5132`, texto blanco, radio 12. Estados pressed/disabled/focus visibles. |
| Botón secundario | Borde 1 px `#0F5132`, texto `#0F5132`, fondo blanco. |
| Botón destructivo | Fondo `#B91C1C`, texto blanco; solo en confirmaciones. |
| Tarjeta de saldo | Etiqueta 14, importe 32 con signo, texto semántico («te deben») y desglose pagado/a cargo en 14. |
| Fila de lista | 56–64 px de alto; título 16/600, meta 14 gris, importe a la derecha tabular; chevron si abre detalle. |
| Chip seleccionable | Alto mínimo 44 px; ✓ visible y borde grueso al seleccionar (no solo relleno). |
| Campo | Etiqueta 14/600 asociada, altura 48, borde 1 px `#6B7280`, texto de ayuda y error debajo. |
| Modal | Hoja centrada de máx. 400 px; título, cuerpo, acciones apiladas; foco atrapado; «Cancelar» primero. |
| Aviso (toast) | Sobre la barra inferior, fondo `#111827`, texto blanco, 4 s, `aria-live="polite"`. |
| Selector segmentado | Dos opciones «Saldos | Liquidaciones», 44 px, subrayado/relleno en la activa. |

## 9. Accesibilidad y usabilidad

- **Objetivos táctiles ≥ 44×44 px**, con 8 px de separación mínima entre acciones.
- **Foco visible** en todo elemento interactivo (anillo 2 px, nunca `outline: none`); orden de
  tabulación natural; navegación completa por teclado.
- **Teclados:** importe con `inputmode="decimal"` y `enterkeyhint="done"`; fecha con control nativo;
  sin teclado alfabético para números.
- **Etiquetas reales**, no placeholders como etiqueta; `fieldset`/`legend` para participantes;
  errores con `aria-describedby` y `role="alert"`.
- **Modal:** `role="dialog"`, `aria-modal`, foco inicial en «Cancelar», «Esc» cierra, el foco vuelve
  al botón que lo abrió.
- **Lectores de pantalla:** avisos y cambios de saldo con `aria-live="polite"`; «Cargando…» textual.
- **Sin dependencia del color:** saldo por signo + texto; error por icono + texto; selección por ✓.
- **Zoom 200 %** y texto ampliado sin scroll horizontal; sin gestos como única vía.
- **Movimiento reducido:** respetar `prefers-reduced-motion`; transiciones ≤ 150 ms.
- **Idioma:** `<html lang="es">`, formatos es-ES, fechas legibles («5 dic 2026»).
- **Una acción principal por pantalla**; el FAB no aparece en Saldos ni Miembros para no competir
  con la lectura.

## 10. Trazabilidad y límites

| Historia | Pantallas |
|---|---|
| US-01 Crear/compartir grupo | S1, S2 |
| US-02 Añadir/ver miembros | S1 (al unirse), S8 |
| US-03 Registrar gasto | S3 |
| US-04 Reparto parcial | S3 |
| US-05 Saldos | S2 (resumen), S4 |
| US-06 Liquidaciones | S5 |
| US-07 Historial y detalle | S6, S7 |
| US-08 Editar/borrar | S7 → S3, modal de borrado |

No se diseñan (fuera de alcance): login, multi-grupo, roles, categorías, monedas, pagos reales,
notificaciones, exportación ni edición de miembros o del nombre del grupo.

Wireframes: `docs/wireframes/01-vista-casa.md` y `docs/wireframes/02-anadir-gasto.md`.
