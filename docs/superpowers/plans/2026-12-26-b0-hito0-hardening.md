# PunteIA Plan 1 — Bloque `B0 + Hito 0` y Hardening de Integridad

**Goal:** Construir el adaptador IA preparado para Vertex AI UE / Gemini (`store: false`, `thinking_level: "low"`, reintento `gemini-4-neon`), el CLI `scripts/benchmark.mjs` (`B0`), y cerrar los fallos críticos de integridad financiera, motor de cruce N:M, revisión Split-Screen y exportación segura (`Hito 0`).

**Global Rules:**
- Todo archivo bajo `src/` ≤ 250 líneas; `HANDOFF.md` ≤ 20 líneas.
- Compatibilidad Node 22 nativo (`tests/*.test.mjs`, `scripts/benchmark.mjs`): imports relativos `.ts`, `import type`, sin `enum` TS propios.
- Sin secretos hardcodeados, sin conversión automática de unidades (sinónimos + `unit_mismatch`), sin GRNI, sin `confidence` numérico por celda del LLM, sin exportadores ERP.
- Paridad estricta ES/EN en `src/lib/i18n/{es,en}.ts`.

## Tareas
1. **Task 1 — Esquema fiscal español, Zod, SQL y `fiscal.ts`:** ampliar `AlertTypeSchema`, `TaxBreakdownRowSchema`, campos nulos/descuentos/`ordered_qty`/`received_qty`/`is_credit_note`/`is_ambiguous`, FKs compuestas multi-tenant en `001_init.sql`, `fiscal.ts` en céntimos enteros + tests en `tests/fiscal.test.mjs`.
2. **Task 2 — Adaptador IA (`extractionSchema.ts` + `extractDocument.ts`):** ruta Vertex AI UE (`models.generateContent`, `ThinkingLevel.LOW`, `responseJsonSchema`) y Developer API (`interactions.create`, `store: false`, `thinking_level: "low"`), 1 reintento con `gemini-4-neon` si `!math.isBalanced`, actualizar `client.ts` y `.env.example` + tests en `tests/extractDocument.test.mjs`.
3. **Task 3 — CLI Benchmark `B0`:** `src/lib/ai/benchmarkMetrics.ts` (umbrales Go/No-Go), `scripts/benchmark.mjs` (`--ground-truth`, `--out`, `--no-retry`, `--limit`, `--dry-run`), script `benchmark` en `package.json` + tests en `tests/benchmark.test.mjs`.
4. **Task 4 — Motor de Cruce Hito 0 (`matcher.ts`, `engine.ts`, `lineDiagnostics.ts`):** agrupación recapitulativas N:M, fallback SKU → descripción, `unmatched_line`, `unit_mismatch`, `duplicate_doc_modified`, exención `is_credit_note`, `albaran_already_billed` y `validateFiscalMath` completo + tests en `tests/reconciliation.test.mjs`.
5. **Task 5 — Integridad Upload/Store y badge honesto:** `uploadPolicy.ts` (sin fallback silencioso a demo con IA configurada), `approvalPolicy.ts` (`canAutoApproveInvoice`, `applyLinesPatch` sin sobrescribir `total_amount`), actualizar `documents.ts`, `demoStore.ts`, `layout.tsx` y `SidebarShell.tsx` + tests en `tests/storeIntegrity.test.mjs`.
6. **Task 6 — Fixes UI Revisión, Visor PDF y Exportación Segura:** `csv.ts` (`sanitizeCsvCell`, `getCurrentMonthDateRange`), `/api/export/route.ts`, `ExportClient.tsx`, `DocumentViewer.tsx` (ocultar zoom roto en PDF), `ReviewHeader.tsx`, `SplitReviewClient.tsx` (guard `saveRes.ok`, edición total legal, añadir/borrar/editar líneas) y `ReviewLinesTable.tsx` + tests en `tests/exportSafety.test.mjs`.
7. **Task 7 — Verificación final:** `MAP.md`, `HANDOFF.md` (≤ 20 líneas), `node scripts/verify.mjs`, `node scripts/benchmark.mjs public/demo --dry-run` y pre-auditoría ligera en `flash`.
