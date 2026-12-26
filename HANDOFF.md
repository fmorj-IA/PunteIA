# HANDOFF.md — Estado y Relevo (PunteIA)

- **Fecha:** 2026-12-26
- **Fase:** Plan 1 (`B0 + Hito 0` y hardening de integridad) completado y en verde.
- **Hecho:**
  - **Esquema fiscal y SQL:** `src/types/database.ts`, `fiscal.ts` (céntimos, multi-IVA/RE/IRPF/promo `0 €`, normalizadores NIF/doc/unidad) y `001_init.sql` (FKs compuestas multi-tenant PG15+, `matched_invoice_id`, `is_credit_note`, 10 tipos de alerta).
  - **Adaptador IA + CLI `B0`:** `extractDocument.ts` soporta Vertex AI UE (`models.generateContent` + `ThinkingLevel.LOW`) y Gemini API (`interactions.create` + `store: false` + `thinking_level: "low"`), reintento único `gemini-4-neon` y `scripts/benchmark.mjs` con umbrales Go/No-Go.
  - **Motor e integridad:** `matcher.ts` + `engine.ts` corrigen recapitulativas N:M, fallback SKU→desc, referencias ausentes, `unmatched_line`, `unit_mismatch`, `duplicate_doc_modified`, rectificativas y `albaran_already_billed`; sin fallback silencioso a demo ni sobrescritura de `total_amount`.
  - **UI y exportación:** `ReviewHeader.tsx` (total legal editable), añadir/borrar/editar líneas, guard `saveRes.ok` al aprobar/reclamar, ocultar zoom PDF roto, badge honesto en `SidebarShell`, fechas dinámicas y `sanitizeCsvCell`.
- **Verificación:** `node scripts/verify.mjs` (`PASS`, 0 avisos `>250 líneas`, 6 suites de test en verde) + `--dry-run` OK.
- **Bloqueos:** Ninguno.
- **Siguiente paso:** Ejecutar `npm run benchmark -- <carpeta-docs-reales> --out /tmp/b0-report.json` sobre 25–30 PDFs/fotos reales antes de iniciar Plan 2 (Hito C: Supabase UE Auth/Storage/RLS).
