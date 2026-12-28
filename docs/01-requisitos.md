# Requisitos — Gastos compartidos de piso

## Resumen

Requisitos del MVP para que un piso de 2–6 personas registre gastos compartidos y consulte, sin
cálculos manuales, cuánto debe cada uno y qué transferencias mínimas saldan las cuentas. Cubre
grupo y miembros, alta de gasto con reparto equitativo (todos o un subconjunto), saldos,
liquidaciones, historial y corrección/borrado. Todo lo demás queda fuera de alcance.

## Requisitos funcionales

| ID | Requisito | Verificación |
|---|---|---|
| RF-01 | Crear un grupo con nombre y un código/enlace único para compartirlo. | Al crear, el grupo existe con nombre y código distinto por grupo. |
| RF-02 | Añadir miembros por nombre al grupo y listarlos. | El miembro añadido aparece en la lista y puede ser pagador o participante. |
| RF-03 | Acceder a un grupo con su código/enlace e identificarse con un nombre de la lista. | Con código válido se accede al grupo; con código inválido, no. |
| RF-04 | Registrar un gasto con importe, concepto, fecha, pagador y participantes. | El gasto se guarda y aparece en el historial con todos sus datos. |
| RF-05 | Validar el gasto antes de guardar. | Importe > 0 y ≤ 2 decimales; concepto de 1–80 caracteres; fecha no futura; pagador miembro; al menos 1 participante miembro. |
| RF-06 | Repartir por defecto a partes iguales entre todos los miembros, permitiendo seleccionar un subconjunto. | Por defecto participan todos; se pueden desmarcar miembros y el reparto solo afecta a los seleccionados. |
| RF-07 | Calcular cuotas exactas al céntimo, sin pérdidas ni ganancias. | La suma de cuotas es igual al importe; la diferencia máxima entre cuotas es ≤ 1 céntimo. |
| RF-08 | Mostrar el saldo por persona: pagado, le corresponde y neto. | Neto = pagado − le corresponde; la suma de netos es 0,00 €. |
| RF-09 | Calcular liquidaciones «quién debe a quién» con pocas transferencias. | Cada transferencia > 0 €, deudor ≠ acreedor, número ≤ miembros − 1; al aplicarlas todos los saldos quedan a 0,00 €. |
| RF-10 | Mostrar el historial cronológico con el detalle del reparto. | Orden por fecha descendente; muestra concepto, importe, pagador, participantes y cuota. |
| RF-11 | Editar un gasto existente. | Al guardar, historial, saldos y liquidaciones reflejan los nuevos datos. |
| RF-12 | Borrar un gasto existente con confirmación previa. | Tras borrar, desaparece del historial y saldos y liquidaciones se recalculan. |

## Requisitos no funcionales

| ID | Requisito | Criterio medible |
|---|---|---|
| RNF-01 | Mobile-first y responsive. | Usable de 320 a 1440 px sin scroll horizontal; acciones principales al alcance de una mano; objetivos táctiles ≥ 44×44 px. |
| RNF-02 | Idioma español. | El 100 % de textos, errores y formatos está en español (es-ES); no hay cadenas visibles en otro idioma. |
| RNF-03 | Coste cero. | Solo servicios gratuitos o de código abierto; sin tarjeta, APIs de pago ni planes de pago; funciona en el plan gratuito elegido. |
| RNF-04 | Exactitud monetaria. | Cálculos en céntimos enteros, nunca en coma flotante; suma de cuotas = importe; suma de saldos = 0,00 €; desviación de 0 céntimos. |
| RNF-05 | Rendimiento. | Alta de gasto en ≤ 30 s y ≤ 5 campos; guardar/consultar con respuesta percibida < 1 s; saldos y liquidaciones < 500 ms con 6 miembros y 1.000 gastos. |
| RNF-06 | Persistencia. | Los datos sobreviven a recarga, cierre del navegador y acceso desde otro dispositivo con el mismo código; un gasto confirmado no se pierde. |
| RNF-07 | Usabilidad. | Alta de gasto en ≤ 3 pasos; errores mostrados junto al campo; estados vacíos con una acción clara. |
| RNF-08 | Accesibilidad. | WCAG 2.1 AA básico: contraste ≥ 4,5:1, etiquetas asociadas, foco visible y navegación por teclado; saldos no identificados solo por color (signo o texto). |
| RNF-09 | Seguridad. | HTTPS; código de grupo aleatorio de ≥ 8 caracteres no enumerable; validación también en servidor; sin contraseñas, datos bancarios ni secretos en el repositorio. |
| RNF-10 | Privacidad. | Solo se recogen nombres e importes; sin email ni teléfono obligatorios; sin trackers de terceros; los gastos se pueden borrar desde la app. |
| RNF-11 | Compatibilidad. | Últimas 2 versiones de Chrome, Safari, Firefox y Edge en móvil y escritorio; sin app nativa. |
| RNF-12 | Moneda. | Una moneda por grupo, EUR por defecto, formato es-ES («1.234,56 €»); sin conversión ni múltiples monedas. |

## Historias de usuario

### US-01 — Crear el grupo del piso y compartirlo

**Como** compañero que organiza la casa, **quiero** crear un grupo con el nombre del piso y un
código para compartir, **para** que el resto se una sin registrarse.

**Prioridad:** alta.

**Criterios de aceptación:**

- Dado que no tengo grupo, cuando creo uno con nombre «Piso Luna» y mi nombre «Ana», entonces veo el grupo con esos datos, Ana como primer miembro y un código/enlace para compartir.
- Dado un grupo creado, cuando otro compañero abre el enlace/código e introduce «Luis», entonces entra al mismo grupo y ve sus miembros y gastos.
- Dado un nombre de grupo vacío o solo con espacios, cuando intento crear, entonces se rechaza con un mensaje y no se crea el grupo.
- Dado un código inexistente o inválido, cuando intento acceder, entonces se muestra un error y no se accede.
- Dado que creo dos grupos, cuando comparo sus códigos, entonces son distintos entre sí.

### US-02 — Añadir y ver a los compañeros del piso

**Como** miembro del grupo, **quiero** añadir a mis compañeros por nombre y ver la lista, **para**
saber entre quiénes se reparten los gastos.

**Prioridad:** alta.

**Criterios de aceptación:**

- Dado el grupo «Piso Luna» con Ana, cuando añado «Luis», entonces aparece en la lista junto a Ana y queda disponible como pagador y participante.
- Dado un nombre vacío o solo con espacios, cuando lo añado, entonces se rechaza con un mensaje.
- Dado un nombre ya existente ignorando mayúsculas y espacios («luis » frente a «Luis»), cuando lo añado, entonces se rechaza como duplicado.
- Dado un miembro recién añadido sin gastos, cuando consulto saldos, entonces su pagado, le corresponde y neto son 0,00 €.
- Dado un grupo con miembros, cuando abro la lista, entonces veo todos los nombres y puedo seleccionarlos al registrar un gasto.

### US-03 — Registrar un gasto pagado por mí entre todo el piso

**Como** compañero, **quiero** apuntar un gasto con importe, concepto y fecha, pagado por mí y
repartido entre todos, **para** no olvidar quién puso el dinero.

**Prioridad:** alta.

**Criterios de aceptación:**

- Dado un grupo de 3 (Ana, Luis y Bea), cuando Ana registra 30,00 € «Compra» con fecha de hoy y participantes todos, entonces el gasto aparece en el historial y los saldos quedan Ana +20,00 €, Luis −10,00 € y Bea −10,00 €.
- Dado un importe de 10,00 € entre 3, cuando guardo, entonces las cuotas son 3,34 / 3,33 / 3,33 €, suman exactamente 10,00 € y la diferencia máxima es 1 céntimo.
- Dado un importe 0, negativo, vacío o no numérico, cuando guardo, entonces se rechaza con un mensaje y no se crea el gasto.
- Dado un importe con más de 2 decimales (por ejemplo 10,005), cuando guardo, entonces se rechaza indicando el formato válido.
- Dado un concepto vacío o de más de 80 caracteres, cuando guardo, entonces se rechaza con un mensaje.
- Dado una fecha futura, cuando guardo, entonces se rechaza; la fecha por defecto es hoy y puede cambiarse por una pasada.
- Dado un gasto guardado, cuando lo consulto, entonces veo importe, concepto, fecha, pagador y participantes.

### US-04 — Repartir un gasto entre solo algunos compañeros

**Como** compañero, **quiero** elegir quiénes participan en un gasto, **para** no cobrarle a quien
no estaba.

**Prioridad:** alta.

**Criterios de aceptación:**

- Dado un grupo de 4, cuando registro 12,00 € con participantes Ana y Luis, entonces Ana y Luis deben 6,00 € cada uno y Bea y Carlos no tienen deuda por ese gasto.
- Dado que Ana paga 10,00 € para Bea y Carlos (Ana no participa), cuando guardo, entonces Ana queda +10,00 €, Bea −5,00 € y Carlos −5,00 €.
- Dado un gasto con un solo participante, cuando guardo, entonces ese participante asume el 100 % del importe.
- Dado un gasto sin ningún participante seleccionado, cuando guardo, entonces se rechaza con un mensaje.
- Dado un pagador que no es miembro del grupo, entonces no aparece como opción y el gasto no se puede guardar con él.
- Dado un reparto con céntimos (10,00 € entre 3 de los 4), cuando guardo, entonces la suma de cuotas es 10,00 € y solo afecta a los 3 seleccionados.

### US-05 — Consultar cuánto debe cada persona

**Como** compañero que consulta, **quiero** ver el saldo de cada persona, **para** saber cuánto debo
o me deben sin hacer cuentas.

**Prioridad:** alta.

**Criterios de aceptación:**

- Dado un grupo con gastos, cuando abro «Saldos», entonces veo por cada miembro el total pagado, el total a su cargo y el saldo neto, con formato es-ES.
- Dado cualquier conjunto de gastos, entonces la suma de los saldos netos es exactamente 0,00 €.
- Dado un grupo sin gastos, entonces todos los saldos son 0,00 € y no hay deudas.
- Dado un gasto editado o borrado, cuando vuelvo a abrir «Saldos», entonces los importes reflejan el cambio.
- Dado un saldo positivo o negativo, entonces se distingue por signo y texto («te deben» / «debes»), no solo por color.

### US-06 — Ver quién debe pagar a quién

**Como** compañero, **quiero** una lista de transferencias para saldar las cuentas, **para** hacer el
mínimo de pagos posible.

**Prioridad:** alta.

**Criterios de aceptación:**

- Dado Ana +30,00 €, Luis −10,00 € y Bea −20,00 €, cuando abro «Liquidaciones», entonces veo «Luis paga 10,00 € a Ana» y «Bea paga 20,00 € a Ana» (2 transferencias, ≤ 3 − 1).
- Dado cualquier grupo, entonces cada transferencia tiene importe > 0 €, deudor ≠ acreedor y el número de transferencias es ≤ miembros − 1.
- Dado el listado de liquidaciones, cuando se aplican todas, entonces el saldo de cada miembro queda en 0,00 € y la suma de importes coincide con la suma de saldos positivos.
- Dado un grupo con todos los saldos a cero, entonces la lista está vacía y se muestra «cuentas saldadas».
- Dado un grupo sin gastos, entonces no se propone ninguna transferencia.

### US-07 — Revisar el historial de gastos

**Como** miembro, **quiero** ver los gastos en orden cronológico con su reparto, **para** recordar
qué se pagó y cómo se dividió.

**Prioridad:** media.

**Criterios de aceptación:**

- Dado un grupo con varios gastos, cuando abro «Historial», entonces veo la lista de más reciente a más antiguo.
- Dado un gasto del historial, entonces veo concepto, importe, fecha, quién pagó y la cuota de cada participante.
- Dado dos gastos con la misma fecha, entonces se ordenan por momento de creación, el último primero.
- Dado un grupo sin gastos, entonces veo un estado vacío con la acción «Añadir gasto».
- Dado un gasto con participantes parciales, entonces el detalle muestra solo a esos participantes y sus cuotas.

### US-08 — Corregir o borrar un gasto mal apuntado

**Como** miembro, **quiero** editar o borrar un gasto, **para** arreglar errores sin descuadrar las
cuentas.

**Prioridad:** media.

**Criterios de aceptación:**

- Dado un gasto de 30,00 € repartido entre 3, cuando edito el importe a 60,00 €, entonces el historial lo muestra y los saldos pasan a +40,00 / −20,00 / −20,00 €.
- Dado un gasto, cuando cambio participantes o pagador y guardo, entonces las cuotas, los saldos y las liquidaciones se recalculan con los nuevos datos.
- Dado un gasto, cuando pulso borrar, entonces se pide confirmación; si confirmo, desaparece del historial y saldos y liquidaciones se recalculan.
- Dado el único gasto del grupo, cuando lo borro, entonces todos los saldos quedan a 0,00 € y no hay liquidaciones.
- Dado una edición con importe 0 o negativo, cuando guardo, entonces se rechaza y el gasto conserva sus datos anteriores.
- Dado que borro un gasto, entonces los miembros del grupo se mantienen.

## Trazabilidad

| Capacidad del MVP | Requisitos | Historias |
|---|---|---|
| Grupo (casa) con miembros y acceso sin login | RF-01, RF-02, RF-03 | US-01, US-02 |
| Registrar un gasto | RF-04, RF-05 | US-03, US-04 |
| Reparto equitativo con selección de participantes | RF-06, RF-07 | US-03, US-04 |
| Saldos por persona | RF-08 | US-05 |
| Quién debe a quién (liquidaciones mínimas) | RF-09 | US-06 |
| Historial de gastos | RF-10 | US-07 |
| Editar y borrar gasto | RF-11, RF-12 | US-08 |

Todas las historias US-01…US-08 están cubiertas por al menos un RF, y todos los RF-01…RF-12
aparecen en al menos una historia.

## Dudas abiertas, decisiones y fuera de alcance

**Decisiones tomadas en esta fase (supuestos):**

- **Redondeo determinista:** los céntimos sobrantes se asignan de uno en uno a los participantes según el orden estable de la lista de miembros del grupo; la diferencia máxima entre cuotas es 1 céntimo y la suma siempre coincide con el importe.
- **Pagador no participante:** permitido (alguien puede pagar algo que consumen otros). El pagador sí debe ser miembro.
- **Fecha:** se admiten fechas pasadas y la de hoy; se rechazan fechas futuras.
- **Sin límite duro de miembros:** el MVP se valida con 2–6 personas, pero no se impone un máximo.
- **Sin roles ni permisos:** cualquiera con el código del grupo puede registrar, editar y borrar. No hay login ni contraseñas.
- **Moneda:** EUR fija en la práctica; no hay selector ni conversión en el MVP.

**Dudas abiertas (no bloquean el MVP):**

- ¿Debe poder eliminarse un miembro que ya tiene gastos? Se deja fuera de alcance; si se pide, exige decidir qué pasa con sus cuotas.
- ¿Se podrá pertenecer a varios grupos? La visión lo permite pero no lo prioriza; el MVP se optimiza para un grupo.
- ¿Se necesita paginación o filtros en el historial? No para el volumen objetivo (≤ 1.000 gastos).

**Fuera de alcance (según `docs/00-vision.md`):**

- Pagos reales o conexión bancaria.
- OCR de tickets o escaneo de facturas.
- Notificaciones push nativas y apps en tiendas.
- Múltiples monedas y conversión de divisas.
- Repartos por porcentajes, pesos o categorías.
- Login social, verificación de identidad, multi-grupo avanzado, roles y permisos.
- Gastos recurrentes automáticos y previsiones.
- Exportación contable/fiscal o informes para gestoría.
- Eliminación de miembros o del grupo, y edición del nombre del grupo o de los miembros.
