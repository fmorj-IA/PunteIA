---
name: model-routing
description: Política de subagentes, enrutado de modelos, cuotas y /swarm para PunteIA (plan Google AI Pro, coste cero en desarrollo). Activar al planificar hitos, delegar tareas, lanzar /swarm o ejecutar revisiones de código y seguridad.
---

# Model Routing y Política de Cuota — PunteIA

Política obligatoria para todo el desarrollo asistido en Antigravity (**plan Google AI Pro, coste cero**):
- **Solo modelos incluidos en la suscripción** para los agentes de desarrollo.
- **Prohibido** usar API keys externas, Fast mode o créditos extra para los agentes.
- *(Aclaración runtime)*: `GEMINI_API_KEY` solo pertenece al runtime de la app PunteIA (`.env.local` desde `.env.example`) y en desarrollo se prioriza `src/lib/mockData.ts` antes de consumir llamadas reales.

---

## 1. Tabla de roles y modelos

| Rol | Cuándo usarlo | Modelo / Subagente |
| :--- | :--- | :--- |
| **Lector / Explorador** | Lecturas, búsquedas, resúmenes ≤30 líneas, pre-auditoría rápida | Subagente `research` con `Model: "flash_lite"` (búsquedas) o `"flash"` (resúmenes multi-archivo); en `/swarm`, `gemini-helium`. |
| **Constructor** | Tareas pequeñas (`S`), ediciones rutinarias, implementar planes ya aprobados | `gemini-helium`. Para tareas `S`, ejecutar directamente **sin levantar `/swarm`**. |
| **Arquitecto / Planificador** | Planes, arquitectura, tareas `M`/`L`, escalado tras 2 fallos | `gemini-4-neon-high` (alternativa: `gemini-4-carbon-high`). |
| **Validador por defecto** | Tareas `M`, primeras pasadas de revisión y **todos** los bucles de corrección/re-revisión | `gemini-4-neon-high` (alternativa: `gemini-4-carbon-high`) como worker en `/swarm` con **contexto limpio** (nunca `fork`). |
| **Validador final Opus** | Validación cruzada de otro proveedor en tareas `L`, seguridad (`sec`) o planes importantes | `claude-opus-5-5-medium` (**NO** `high` salvo petición explícita del usuario) en `/swarm` con **contexto limpio** (nunca `fork`). |

### Criterios de tamaño y seguridad (`sec`) en PunteIA
- **`S`**: cambios acotados (UI menor, utilidades, docs, fixes simples) → ejecución directa.
- **`M`**: pantallas completas (`/dashboard`, `/upload`, `/review/[id]`, `/export`), Server Actions, seed/mock.
- **`L` / `sec`** *(candidatas a 1 pasada final de Opus)*:
  - Migraciones SQL y políticas **RLS** de Supabase (`supabase/migrations/*`).
  - **Auth** y control de acceso / deduplicación **SHA-256** (`src/lib/files/hash.ts`).
  - **Motor de cruce financiero** (`src/lib/reconciliation/engine.ts`) y extracción estructurada con Zod (`src/lib/ai/extractDocument.ts`).

---

## 2. Reglas estrictas de Opus, escalado y cuota

1. **Límite estricto de Opus**: máximo **1 sola pasada final** por tarea `L`, `sec` o plan importante. **Nunca** hacer bucles de corrección y re-revisión en Opus (si devuelve `FAIL`, se corrige en `helium`/`neon` y se re-valida en `gemini-4-neon-high`).
2. **Pre-requisitos antes de invocar Opus**:
   - (a) `node scripts/verify.mjs` (tests, `tsc`, lint/build) en verde.
   - (b) Pre-auditoría rápida ejecutada en `gemini-helium` / `flash`.
3. **Escalado tras 2 `FAIL`**: `gemini-helium` → `gemini-4-neon-high` → `gemini-4-carbon-high`.
4. **Cortafuegos de cuota**: si Opus está bajo o agotado, cerrar la revisión en `gemini-4-neon-high` o `claude-sonnet-5-5-medium`, avisar al usuario y esperar al reinicio semanal.
5. **Topes operativos** (reflejados en `config/models.toml`):
   - `attempts_per_story = 4`
   - `calls_per_hour = 12`
   - `calls_per_day = 40`
   - `max_opus_passes_per_story = 1`

---

## 3. Reglas de `/swarm` y contexto

- Si la conversación no tiene `/swarm` activo y toca una revisión con worker limpio, **avisar al usuario para que escriba `/swarm`**.
- Mensajes del tablón de `/swarm` de **máximo 8 líneas**, citando `#seq` en lugar de pegar código o logs extensos.
- Validadores siempre con **contexto limpio** (nunca `fork`).
- Cerrar (`kill`) cada worker de `/swarm` en cuanto termine su tarea.
- Al cerrar cada bloque o hito grande, avisar al usuario si conviene compactar el contexto o abrir un chat nuevo (actualizando antes `HANDOFF.md` y `MAP.md`).

---

## 4. Ficha de revisión opcional (`docs/reviews/<ID>.md`)

Solo crear bajo demanda al revisar hitos `M`/`L` o `sec` (máximo **15 líneas**, terminando siempre en `PASS` o `FAIL`):

```markdown
# Review <ID> — <título breve>
- Modelo: <modelo> | Verify: OK | Fecha: YYYY-MM-DD
- Hallazgos:
  - [bloqueante/menor] archivo:línea — descripción breve
- Veredicto: PASS | FAIL
```
