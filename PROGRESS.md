# PROGRESS.md — Checkpoints de Ejecución (PunteIA)

- [x] **Setup:** Política Antigravity (`AGENTS.md`, `.agents/skills/model-routing/SKILL.md`, `config/models.toml`, `MAP.md`, `HANDOFF.md`, `scripts/verify.mjs`).
- [x] **Hito 1:** Scaffolding Next.js 15 + TypeScript + Tailwind v4 + componentes UI + SEO base + `.env.example` + `supabase/migrations/001_init.sql` (tablas + `unique(user_id, file_hash)` + RLS) + `src/types/database.ts`. Verificado con `npx tsc --noEmit` (0 errores) y `npm run lint`.
- [x] **Hito 2:** Hashing SHA-256 (`src/lib/files/hash.ts`), extracción IA (`src/lib/ai/extractDocument.ts`) y motor de cruce (`src/lib/reconciliation/engine.ts`) + tests unitarios (3/3 PASS, `tsc` 0 errores, `lint` OK).
- [x] **Hito 3:** Datos de prueba / Modo Demo (`src/lib/mockData.ts`, `src/lib/demoStore.ts`, `public/demo/*.svg`) usando el motor real de cruce (`tsc` 0 errores, `lint` OK, 3/3 tests PASS).
- [x] **Hito 4:** Interfaz de Usuario (`/dashboard`, `/upload`, `/review/[id]` Split-Screen, `/export` CSV Excel ES) y Server Actions (`tsc` 0 errores, `lint` OK, 3/3 tests PASS).
- [x] **Hito 5:** Verificación final completa (`npx tsc --noEmit` 0 errores, `npm run lint` OK, `npm test` 3/3 PASS, `npm run build` exit 0, `node scripts/verify.mjs` PASS sin avisos >250 líneas, 0 `console.log`, `MAP.md`/`HANDOFF.md` actualizados).
