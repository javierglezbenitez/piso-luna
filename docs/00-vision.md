# Visión del producto — Gastos compartidos de piso

## Problema

En un piso compartido, los gastos comunes (compra, limpieza, luz, internet, cena) se pagan
sin orden: uno adelanta el dinero, otro paga la compra, y al mes nadie recuerda quién puso
qué. El resultado son **cuentas mentales**, notas sueltas en el móvil, mensajes de chat
perdidos y discusiones por "yo ya pagué esto" o "me debes 30". No existe un sitio único ni
un cálculo fiable de quién debe a quién.

Lo que falta es simple: **apuntar el gasto en el momento** (quién pagó, cuánto y entre
quiénes se reparte) y tener **un saldo claro** en cualquier momento.

## Usuarios

1. **Compañero de piso que apunta** (perfil principal). Joven, usa el móvil, está en el
   supermercado o acaba de pagar la factura. Quiere registrar el gasto en menos de 30
   segundos, sin crear cuentas ni configurar nada.
2. **Compañero que consulta**. No apunta casi nada, pero quiere ver "¿cuánto debo?" antes de
   hacer una transferencia. Necesita una respuesta clara, sin hacer cuentas.
3. **Grupo pequeño de convivencia** (2–6 personas, un piso). Es la unidad de uso: un grupo =
   una casa con sus miembros y sus gastos.

Contexto de uso: móvil, de pie, con prisa, tras una compra o al revisar el mes. La interfaz
debe ser **mobile-first y de un solo flujo corto**.

## Objetivo

Que un piso pueda **sustituir las cuentas mentales y el chat** por un registro único de
gastos compartidos, y saber en cualquier momento **quién debe a quién y cuánto**, con el
**mínimo número de transferencias** para saldar las cuentas.

Resultado medible del MVP: un grupo de 2–6 personas puede registrar todos sus gastos
compartidos de un mes y obtener, sin cálculos manuales, un saldo por persona y una lista de
liquidaciones ("A paga 25 € a B") que cuadra a cero.

## Alcance del MVP

1. **Grupo (casa) con miembros**: crear un grupo, añadir nombres de compañeros (sin cuentas
   complejas) y ver sus miembros.
2. **Registrar un gasto**: importe, concepto, fecha, **quién pagó** y **entre quiénes se
   reparte** (todos o un subconjunto).
3. **Reparto equitativo por defecto**: dividir el importe a partes iguales entre los
   participantes, con posibilidad de ajustar quién entra en el reparto.
4. **Saldos por persona**: cuánto ha pagado y cuánto le corresponde a cada uno; saldo
   positivo/negativo respecto al grupo.
5. **Quién debe a quién**: cálculo de **liquidaciones mínimas** (el menor número razonable de
   transferencias para dejar todos los saldos a cero).
6. **Historial de gastos**: lista cronológica de los gastos del grupo, con quién pagó y
   detalle del reparto; poder corregir o borrar un gasto mal apuntado.

## Fuera de alcance

- **Pagos reales o conexión bancaria**: no se mueve dinero; la app solo calcula. Las
  transferencias las hace el usuario por su cuenta.
- **OCR de tickets o escaneo de facturas**.
- **Notificaciones push nativas** y apps en tiendas (App Store / Play Store).
- **Múltiples monedas y conversión de divisas** (una sola moneda por grupo).
- **Repartos avanzados** (por porcentajes, pesos o categorías por persona) más allá de
  equitativo + selección de participantes.
- **Login social, verificación de identidad, multi-grupo avanzado** y roles/permisos.
- **Gastos recurrentes automáticos** y previsiones.
- **Exportación contable/fiscal** o informes para gestoría.

## Supuestos

1. **Un grupo por defecto por usuario/dispositivo**: el caso real es "mi piso". Se podrá
   tener más de un grupo, pero la experiencia se optimiza para uno.
2. **Reparto equitativo por defecto** entre todos los miembros; el usuario solo ajusta quién
   participa.
3. **Sin cuentas de usuario pesadas**: se entra con un nombre y un enlace/código de grupo;
   no hay login social ni contraseñas complejas en el MVP.
4. **Una sola moneda por grupo** (EUR por defecto), configurable como texto, sin conversión.
5. **Web responsive mobile-first**, en **español**, sin apps nativas.
6. **Coste cero**: solo tecnologías y servicios gratuitos o de código abierto; sin servicios
   de pago ni APIs bancarias.
7. **Los saldos se calculan, no se guardan como verdad**: se derivan de los gastos, de modo
   que corregir un gasto recalcula todo.
8. **Persistencia sencilla**: los datos viven en el backend gratuito elegido en la fase de
   arquitectura; no se asume integración con terceros.
