# MAP.md — Mapa del Repositorio (PunteIA)

Referencia rápida para ubicar archivos clave sin releer todo el repo en cada sesión.

## Control y configuración
- `AGENTS.md` — Reglas fijas autocargadas por Antigravity (marca, MVP, coste cero, flujo).
- `ANTIGRAVITY_RULES.md` — Principios de ingeniería (≤250 líneas/archivo) y plan de 5 hitos.
- `PROJECT_SPEC.md` — Especificación funcional, esquema SQL/RLS y JSON de extracción.
- `PROGRESS.md` — Checkpoints completados por hito.
- `HANDOFF.md` — Nota de relevo (≤20 líneas) para retomar en chat nuevo.
- `.agents/skills/model-routing/SKILL.md` + `config/models.toml` — Política de modelos, cuotas y `/swarm`.
- `scripts/verify.mjs` — Script único de verificación (`tsc`, `lint`, `test`, `build`, secretos, tamaño).
- `.env.example` — Variables de entorno (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`).

## Base de datos y Core Logic
- `supabase/migrations/001_init.sql` — Tablas (`suppliers`, `documents`, `document_lines`, `alerts`), `unique(user_id, file_hash)` y RLS.
- `src/types/database.ts` — Tipos TypeScript estrictos y esquemas Zod.
- `src/lib/supabase/client.ts` — Clientes Supabase y detección automática de Modo Demo.
- `src/lib/files/hash.ts` — Hash SHA-256 universal (Web Crypto API) para deduplicación pre-IA.
- `src/lib/ai/extractDocument.ts` — Extracción estructurada con `@google/genai` (`gemini-helium`) + Zod.
- `src/lib/reconciliation/engine.ts` — Motor puro de cruce (duplicados, cantidades, precios >2%, manuscritas, impacto €).
- `src/lib/mockData.ts` + `src/lib/demoStore.ts` — Seed y store en memoria para Modo Demo sin `.env`.
- `tests/reconciliation.test.mjs` — Tests unitarios del motor de cruce y SHA-256.

## Interfaz de Usuario y Server Actions
- `src/app/actions/documents.ts` — Server Actions (subida con SHA-256, guardar líneas, aprobar/reclamar).
- `src/app/api/export/route.ts` — Exportación CSV real (UTF-8 con BOM y `;` para Excel España).
- `src/app/(app)/dashboard/page.tsx` — Centro de control con 3 KPIs y alertas priorizadas.
- `src/app/(app)/upload/page.tsx` + `src/components/upload/UploadDropzone.tsx` — Subida drag & drop + aviso SHA-256.
- `src/app/(app)/review/[id]/page.tsx` + `src/components/review/` — Vista Split-Screen, zoom, edición, aprobación y copia de reclamación.
- `src/app/(app)/export/page.tsx` + `src/components/export/ExportClient.tsx` — Filtros por fecha/estado y descarga CSV.
- `src/components/ui/` — Componentes base (`button`, `card`, `table`, `badge`, `input`, `dialog`, `tabs`).
- `public/demo/` — Documentos SVG de demostración para el visor Split-Screen.
