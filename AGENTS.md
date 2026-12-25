# AGENTS.md — PunteIA

## Qué es el proyecto
**PunteIA** es un SaaS B2B para cruzar y puntear albaranes contra facturas de proveedores usando IA, detectando diferencias de precio, cantidad, IVA y duplicados. Pensado inicialmente para pymes y almacenes, pero con arquitectura escalable a cualquier sector.

## Marca y SEO base (sujeto a cambios)
- Nombre: PunteIA
- Title: PunteIA | Cruza albaranes y facturas con IA en segundos
- Meta description: Automatiza el punteo de albaranes y facturas de proveedores con IA. Detecta diferencias de precios, cantidades y duplicados sin picar datos a mano.
- H1: Deja de puntear albaranes y facturas a mano.
- Idioma principal: Español (con soporte preparado para inglés en el futuro).

## Reglas de desarrollo
- Mantener una interfaz limpia, moderna, rápida y pensada para usuarios no técnicos.
- Priorizar el MVP antes de añadir extras:
  1. Subida de documentos (PDF / imagen) de albarán y factura.
  2. Extracción estructurada de líneas (concepto, cantidad, precio unitario, descuento, total).
  3. Motor de cruce y detección de discrepancias con estado claro (OK / Diferencia de precio / Diferencia de cantidad / Falta línea).
  4. Panel de revisión rápida para validar o marcar incidencias.
- No inventar datos ni hardcodear credenciales o API keys (usar `.env.example`).
- Código modular, bien tipado y fácil de escalar.
