# ADR-0004 — Acceso por código sin login

- **Estado:** Aceptado
- **Fecha:** 2026-12-05

## Contexto

RF-03 pide entrar a un grupo con un código o enlace e identificarse con un nombre de la lista, sin
registro. Los requisitos excluyen login social, contraseñas y roles; el producto debe apuntar un
gasto en ≤ 30 s (RNF-07) y no recoger email ni teléfono (RNF-10). El modelo de confianza es un piso
de 2–6 personas que comparten un enlace por WhatsApp. RNF-09 exige HTTPS, un código aleatorio no
enumerable y validación en servidor.

## Decisión

El **código de grupo es la capacidad de acceso**. Es aleatorio, de 8 símbolos del alfabeto
`A-HJ-NP-Z2-9` (32 símbolos; 32⁸ ≈ 1,1 × 10¹², ~40 bits), se muestra como `XXXX-XXXX`, se
normaliza a mayúsculas y sin guion, y ante colisión se reintenta. No hay cuentas, contraseñas ni
tokens por miembro.

La identidad («Tú: Ana») se guarda solo en `localStorage` (`groupId`, `memberId` y nombre) para
prerrellenar el pagador y marcar «Tú»; **el servidor no la autentica**. Cualquiera con el código
puede crear, editar y borrar gastos, según los requisitos. Se sirve siempre por HTTPS, se aplica
rate limit por IP (10/min en lectura de grupo), no se listan grupos y los códigos se truncan en
logs.

## Alternativas consideradas

- **OAuth social (Google/Apple):** añade proveedor, configuración, PII y fricción; sobra para un
  piso y algunos proveedores exigen verificación o tarjeta.
- **Magic link por email:** requiere servicio de correo, recoge PII, tiene límites/costes y
  problemas de entrega; contradice RNF-10 y la simplicidad del MVP.
- **Contraseña por grupo:** hay que crearla, compartirla, resetearla y explicarla; una contraseña
  compartida es peor seguridad percibida que un código aleatorio y añade soporte.
- **Enlace público sin código:** enumerable y sin control; cualquiera podría probar ids.
- **Token por miembro:** más seguro y permitiría roles, pero exige un flujo de invitación y
  gestión de tokens; fuera del alcance del MVP.

## Consecuencias

- **A favor:** cero fricción y cero PII; crear o unirse son dos campos; coste cero; encaja con
  «compartir enlace» y con el modelo de confianza del piso.
- **En contra (riesgo asumido):** quien tenga el código puede leer y modificar todo, y un código
  filtrado da acceso completo; no hay auditoría de autor ni recuperación de identidad. Se mitiga
  con 40 bits de entropía, rate limit, HTTPS, ausencia de listados y no registrar códigos completos.
- **Evolución:** si el producto crece, se añaden tokens por miembro, roles y rotación de código;
  implicará migración y revisar este ADR. Limpiar el navegador obliga a volver a introducir el
  nombre, pero no pierde datos: el grupo vive en el servidor.
