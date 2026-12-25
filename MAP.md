# MAP.md — Mapa del Repositorio (PunteIA)

Referencia rápida para ubicar archivos clave sin releer todo el repo en cada sesión.

## Control y configuración
- `AGENTS.md` — Reglas fijas autocargadas por Antigravity (marca, MVP, coste cero, flujo).
- `ANTIGRAVITY_RULES.md` — Principios de ingeniería (≤250 líneas/archivo) y plan de hitos.
- `PROJECT_SPEC.md` — Especificación funcional, esquema SQL/RLS y JSON de extracción.
- `PROGRESS.md` — Checkpoints completados por hito.
- `HANDOFF.md` — Nota de relevo (≤20 líneas) para retomar en chat nuevo.
- `.agents/skills/model-routing/SKILL.md` + `config/models.toml` — Política de modelos, cuotas y `/swarm`.
- `scripts/verify.mjs` — Script único de verificación (`tsc`, `lint`, `test`, `build`, secretos, tamaño).
- `.env.example` — Variables de entorno (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`).

## Base de datos, i18n y Core Logic
- `supabase/migrations/001_init.sql` — Tablas (`suppliers`, `documents`, `document_lines`, `alerts`), `unique(user_id, file_hash)` y RLS.
- `src/types/database.ts` — Tipos TypeScript estrictos y esquemas Zod (incl. `math_mismatch`).
- `src/lib/i18n/` — Internacionalización completa `es` / `en` (`es.ts`, `en.ts`, `index.ts`, `server.ts`, `context.tsx`).
- `src/lib/supabase/client.ts` — Clientes Supabase y detección automática de Modo Demo.
- `src/lib/files/hash.ts` — Hash SHA-256 universal (Web Crypto API) para deduplicación pre-IA.
- `src/lib/ai/extractDocument.ts` — Extracción estructurada con `@google/genai` (`gemini-helium`) + Zod.
- `src/lib/reconciliation/engine.ts` + `lineDiagnostics.ts` — Motor puro de cruce, descuadres aritméticos/OCR y diagnóstico por línea.
- `src/lib/mockData.ts` + `src/lib/demoStore.ts` — Seed y store reactivo en memoria para Modo Demo sin `.env`.
- `tests/reconciliation.test.mjs` — Tests unitarios del motor de cruce, diagnóstico por línea y SHA-256.

## Interfaz de Usuario (Light/Dark Mode + ES/EN) y Server Actions
- `src/app/globals.css` + `src/app/layout.tsx` — Tema nativo `color-scheme` + `light-dark()` sin FOUC e i18n SSR.
- `src/components/layout/` — `SidebarShell.tsx` y `ThemeLanguageControls.tsx` (selector Sistema/Claro/Oscuro y ES/EN).
- `src/app/actions/documents.ts` — Server Actions (subida con SHA-256, guardar líneas con re-cruce, aprobar/reclamar).
- `src/app/api/export/route.ts` — Exportación CSV real (UTF-8 con BOM y `;`, cabeceras ES/EN).
- `src/app/(app)/dashboard/page.tsx` + `src/components/dashboard/DocumentsTableClient.tsx` — 4 KPIs (incl. Ahorro detectado), búsqueda y filtros.
- `src/app/(app)/upload/page.tsx` + `src/components/upload/` — Subida múltiple por lotes, captura cámara móvil y cola SHA-256.
- `src/app/(app)/review/[id]/page.tsx` + `src/components/review/` — Split-Screen con pestañas Factura/Albaranes, autofix 1-clic y WhatsApp/Email.
- `src/app/(app)/export/page.tsx` + `src/components/export/ExportClient.tsx` — Filtros por fecha/estado y descarga CSV.
- `src/components/ui/` — Componentes base (`button`, `card`, `table` sticky/accesible, `badge`, `input`, `dialog`, `tabs`).
