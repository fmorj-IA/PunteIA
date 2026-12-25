# MAP.md — Mapa del Repositorio (PunteIA)

Referencia rápida para ubicar archivos clave sin releer todo el repo en cada sesión. Actualizar al cerrar cada hito.

## Documentación y control (estado actual)
- `AGENTS.md` — Reglas fijas autocargadas por Antigravity (marca, MVP, coste cero, flujo).
- `ANTIGRAVITY_RULES.md` — Principios de ingeniería (KISS/YAGNI, ≤250 líneas/archivo) y hoja de ruta en 5 hitos.
- `PROJECT_SPEC.md` — Especificación funcional, stack (Next.js 15+, Supabase, Gemini `gemini-2.5-flash`), esquema SQL/RLS y JSON de extracción.
- `HANDOFF.md` — Estado actual y siguiente paso (≤20 líneas) para retomar en chat nuevo.
- `.agents/skills/model-routing/SKILL.md` — Política de roles, modelos, cuotas y `/swarm`.
- `config/models.toml` — Configuración estructurada de modelos por rol y topes de cuota.
- `scripts/verify.mjs` — Script único de verificación automática previo a cualquier revisión por IA.
- `README.md` — Descripción pública breve del proyecto.

## Estructura objetivo del MVP (pendiente — Hitos 1 a 4)
- `supabase/migrations/001_init.sql` — Tablas (`suppliers`, `documents`, `document_lines`, `alerts`), índice `unique(user_id, file_hash)` y RLS.
- `src/types/database.ts` — Tipos TypeScript compartidos y esquemas Zod.
- `src/lib/files/hash.ts` — Hashing SHA-256 pre-IA para deduplicación.
- `src/lib/ai/extractDocument.ts` — Extracción multimodal con Gemini + validación Zod.
- `src/lib/reconciliation/engine.ts` — Motor puro de cruce, duplicados lógicos, discrepancias y `financial_impact`.
- `src/lib/mockData.ts` — Datos demo para probar UI y motor sin consumir llamadas reales a Gemini.
- `src/app/` — Pantallas del MVP: `/dashboard`, `/upload`, `/review/[id]` (Split-Screen), `/export` (CSV Excel ES).
- `docs/reviews/<ID>.md` — Fichas cortas de revisión (`PASS`/`FAIL`), creadas bajo demanda.
