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
- Código modular, bien tipado (TS estricto + Zod), KISS/YAGNI y archivos ≤250 líneas (ver `ANTIGRAVITY_RULES.md`).

## Política Antigravity (coste cero — Google AI Pro)
- En agentes de desarrollo: **solo modelos incluidos en suscripción**. Prohibido usar API keys externas, Fast mode o créditos extra. (`GEMINI_API_KEY` solo aplica al runtime de la app vía `.env.local`).
- Antes de delegar, planificar hitos `M`/`L`/`sec` o lanzar `/swarm`, consulta la skill `.agents/skills/model-routing/SKILL.md` y los topes en `config/models.toml`.
- Tareas `S`: ejecutar directamente sin abrir `/swarm`. Revisiones con worker limpio: avisar al usuario si hace falta escribir `/swarm`.

## Flujo de trabajo y archivos de control
- Consulta `MAP.md` (mapa del repo), `HANDOFF.md` (estado actual ≤20 líneas) y `PROJECT_SPEC.md` antes de leer el resto del código.
- Ejecuta siempre `node scripts/verify.mjs` en verde antes de cualquier revisión por IA o cierre de hito.
- Al cerrar cada bloque o hito grande, actualiza `HANDOFF.md` (y `MAP.md` si cambió la estructura) y avisa al usuario si conviene compactar contexto o abrir un chat nuevo.
