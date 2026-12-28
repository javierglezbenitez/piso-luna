# Supuestos del proyecto

Decisiones tomadas por el Product Owner ante la ambigüedad del encargo. Si alguna cambia,
debe revisarse `docs/00-vision.md`.

1. **Un grupo por defecto (la casa)**: se optimiza la experiencia para "mi piso"; admitir
   varios grupos es posible pero no prioritario. *Por qué:* el encargo habla de compañeros
   de piso, no de un gestor de gastos genérico.
2. **Reparto equitativo por defecto** entre los participantes del gasto. *Por qué:* es el
   caso mayoritario y evita configurar porcentajes en cada apunte.
3. **Sin login social ni contraseñas complejas**: acceso con nombre + código/enlace de
   grupo. *Por qué:* reduce fricción y mantiene el MVP pequeño y de coste cero.
4. **Una sola moneda por grupo (EUR por defecto)**, sin conversión. *Por qué:* un piso
   comparte moneda; el multi-divisa añade complejidad sin valor en el MVP.
5. **Web responsive mobile-first, en español**, sin apps nativas ni push. *Por qué:* uso
   rápido desde el móvil y coste cero de publicación.
6. **Los saldos y liquidaciones se calculan a partir de los gastos**, no se almacenan como
   dato editable. *Por qué:* garantiza coherencia al corregir o borrar gastos.
7. **Sin pagos reales ni integraciones bancarias**: la app solo calcula quién debe a quién.
   *Por qué:* los pagos reales implican coste, cumplimiento y riesgos fuera de alcance.
8. **Coste cero**: solo herramientas gratuitas o de código abierto; nada de servicios de
   pago. *Por qué:* restricción explícita de la empresa.
9. **Repartos avanzados (porcentajes/pesos) fuera del MVP**. *Por qué:* el reparto
   equitativo con selección de participantes cubre el 90 % de los casos.
