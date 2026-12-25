# HANDOFF.md — Estado y Relevo (PunteIA)

- **Fecha:** 2026-12-25
- **Fase:** Pre-Hito 1 (documentación y política de agentes completadas; sin scaffolding aún).
- **Hecho:**
  - Especificación (`PROJECT_SPEC.md`) y hoja de ruta (`ANTIGRAVITY_RULES.md`) listas.
  - Política de modelos, cuotas y `/swarm` configurada en `.agents/skills/model-routing/SKILL.md`, `config/models.toml` y `AGENTS.md`.
  - Creados `MAP.md` y `scripts/verify.mjs` (verificación en verde).
- **Bloqueos:** Ninguno.
- **Siguiente paso:** Ejecutar **Hito 1** de `ANTIGRAVITY_RULES.md`:
  1. Scaffolding Next.js (App Router, TS, Tailwind), SEO base en `layout.tsx`, `shadcn/ui` y dependencias (`@supabase/supabase-js`, `@supabase/ssr`, `@google/genai`, `zod`, `lucide-react`, `papaparse`).
  2. Crear `.env.example` y `supabase/migrations/001_init.sql` (tablas + `unique(user_id, file_hash)` + RLS).
  3. Validar con `node scripts/verify.mjs` (y revisión de RLS en `/swarm` como tarea `sec`).
