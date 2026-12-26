# MAP.md — Mapa del Repositorio (PunteIA)

Referencia rápida para ubicar archivos clave sin releer todo el repo en cada sesión.

## Control, configuración y scripts
- `AGENTS.md` — Reglas fijas autocargadas por Antigravity (marca, MVP, coste cero, flujo).
- `ANTIGRAVITY_RULES.md` — Principios de ingeniería (≤250 líneas/archivo) y plan de hitos.
- `PROJECT_SPEC.md` — Especificación funcional, esquema SQL/RLS y JSON de extracción.
- `PROGRESS.md` — Checkpoints completados por hito.
- `HANDOFF.md` — Nota de relevo (≤20 líneas) para retomar en chat nuevo.
- `.agents/skills/model-routing/SKILL.md` + `config/models.toml` — Política de modelos, cuotas y `/swarm`.
- `docs/superpowers/plans/` — Planes de ejecución compactos (`2026-12-26-b0-hito0-hardening.md`).
- `scripts/verify.mjs` — Script único de verificación (`tsc`, `lint`, `test`, `build`, secretos, tamaño).
- `scripts/benchmark.mjs` — CLI `B0` para validar 25–30 PDFs/fotos reales con umbrales Go/No-Go.
- `.env.example` — Variables de entorno (Supabase, `GEMINI_API_KEY` con `store: false`, Vertex AI UE `europe-west1`).

## Base de datos, IA, i18n y Core Logic
- `supabase/migrations/001_init.sql` — Tablas con FKs compuestas multi-tenant, `matched_invoice_id`, `is_credit_note`, RLS y 10 tipos de alerta.
- `src/types/database.ts` — Tipos TS estrictos y Zod fiscal (`tax_breakdown`, `ordered_qty`/`received_qty`, `discount_pct`, `is_ambiguous`, nulos).
- `src/lib/i18n/` — Internacionalización completa `es` / `en` (`es.ts`, `en.ts`, `index.ts`, `server.ts`, `context.tsx`).
- `src/lib/supabase/client.ts` — Clientes Supabase y `isGeminiConfigured()` delegado en `isAiConfigured()`.
- `src/lib/files/` — `hash.ts` (SHA-256 pre-IA) y `csv.ts` (anti-CSV Formula Injection + rango mensual dinámico).
- `src/lib/ai/` — `extractionSchema.ts`, `extractDocument.ts` (Vertex AI UE `generateContent` / API `store: false`, `low` thinking, retry `gemini-4-neon`), `uploadPolicy.ts` (sin fallback demo en error IA) y `benchmarkMetrics.ts`.
- `src/lib/reconciliation/` — `fiscal.ts` (céntimos, normalizadores y `validateFiscalMath`), `matcher.ts` (N:M recapitulativas + fallback SKU→desc), `engine.ts`, `lineDiagnostics.ts` y `approvalPolicy.ts` (no sobrescribe `total_amount`).
- `src/lib/mockData.ts` + `src/lib/demoStore.ts` — Seed y store reactivo en memoria (pre-Supabase).
- `tests/*.test.mjs` — Suites unitarias (`fiscal`, `extractDocument`, `benchmark`, `reconciliation`, `storeIntegrity`, `exportSafety`).

## Interfaz de Usuario (Light/Dark Mode + ES/EN) y Server Actions
- `src/app/globals.css` + `src/app/layout.tsx` + `src/app/(app)/layout.tsx` — Tema `light-dark()` sin FOUC, i18n SSR y flags honestos de entorno.
- `src/components/layout/` — `SidebarShell.tsx` (badge honesto `IA activa · Memoria` / `Modo Demo`) y `ThemeLanguageControls.tsx`.
- `src/app/actions/documents.ts` — Server Actions (subida SHA-256 sin fallback silencioso, guardar líneas con `totalAmount` opcional).
- `src/app/api/export/route.ts` — Exportación CSV segura (UTF-8 BOM, `;`, `sanitizeCsvCell`, ES/EN).
- `src/app/(app)/dashboard/page.tsx` + `src/components/dashboard/DocumentsTableClient.tsx` — KPIs, búsqueda y filtros.
- `src/app/(app)/upload/page.tsx` + `src/components/upload/` — Subida por lotes, cámara móvil y cola SHA-256.
- `src/app/(app)/review/[id]/page.tsx` + `src/components/review/` — Split-Screen con `ReviewHeader.tsx` (total legal editable), `ReviewLinesTable.tsx` (añadir/borrar/editar líneas), `DocumentViewer.tsx` (enlace PDF sin zoom roto) y `ReviewAlerts.tsx`.
- `src/app/(app)/export/page.tsx` + `src/components/export/ExportClient.tsx` — Filtros dinámicos del mes en curso y descarga CSV.
- `src/components/ui/` — Componentes base (`button`, `card`, `table`, `badge`, `input`, `dialog`, `tabs`).
