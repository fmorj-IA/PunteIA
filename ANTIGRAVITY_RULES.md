# ANTIGRAVITY_RULES.md — Guía de Desarrollo Autónomo y Optimización (PunteIA)

Este documento define las reglas estrictas que el agente (Antigravity) debe seguir para construir **PunteIA** de forma autónoma, limpia, barata en tokens y libre de sobreingeniería.

---

## 1. Principios de Ingeniería (NO NEGOCIABLES)

* **KISS & YAGNI:** Construye solo lo que está en `PROJECT_SPEC.md`. No añadas capas de abstracción innecesarias (ni Redux, ni repositorios complejos, ni microservicios, ni Docker).
* **Código Modular y Pequeño:** Ningún archivo debe superar las ~250 líneas. Si crece más, divídelo en componentes o utilidades claras.
* **TypeScript Estricto:** Usa tipos compartidos en `/src/types/database.ts` y `zod` para validar entradas y salidas de la IA.
* **Seguridad Base:**
  * Usa **SHA-256** exclusivamente para integridad y deduplicación de archivos (nunca para contraseñas; la auth la gestiona Supabase Auth).
  * No hardcodear credenciales ni API keys (usar `.env.example`).
* **Zero Hallucination en UI:** Usa componentes estándar de `shadcn/ui` y Tailwind. Diseño limpio, alto contraste, orientado a productividad (tabla densa, alertas claras en rojo/ámbar/verde).
* **Server Actions primero:** Usa Next.js Server Actions para mutaciones y llamadas a la IA; evita endpoints REST en `/api/*` salvo que sea estrictamente necesario (ej. descarga de CSV).

---

## 2. Optimización de Consumo de Tokens (Context Hygiene)

1. **No leas archivos innecesarios:** Ignora siempre `node_modules`, `.next`, `package-lock.json` y carpetas de assets.
2. **Ediciones quirúrgicas:** Modifica solo las funciones o bloques necesarios; no reescribas archivos completos si solo cambia una función.
3. **Prompts de IA compactos:** El prompt del sistema para extraer facturas/albaranes debe ser conciso y apoyarse en `responseSchema` (Structured Outputs) en lugar de ejemplos largos (few-shot).
4. **Progreso por hitos:** Completa, compila (`npx tsc --noEmit` y `npm run build`) y verifica un hito antes de pasar al siguiente.

---

## 3. Herramientas y Verificación

* **TypeScript & Linter:** Ejecuta `npx tsc --noEmit` tras cada bloque importante de código.
* **Browser / Playwright (si está disponible):** Verifica visualmente que `/dashboard`, `/upload` y `/review/[id]` renderizan sin errores de consola.
* **Evita:** Instalar plugins, MCPs o librerías pesadas que no resuelvan un problema inmediato del MVP.

---

## 4. Plan de Ejecución Autónomo (Paso a Paso)

Ejecuta estos hitos en orden estricto. Al terminar cada hito, verifica que el proyecto compila sin errores.

### Hito 1: Scaffolding, SEO Base y Migración SQL
* Inicializar Next.js (App Router, TypeScript, Tailwind CSS) y configurar `metadata` en `layout.tsx` con el Title y Meta description de **PunteIA** definidos en `PROJECT_SPEC.md`.
* Instalar `shadcn/ui` (`button`, `card`, `table`, `badge`, `input`, `dialog`, `tabs`, `sonner` o `toast`).
* Instalar `@supabase/supabase-js`, `@supabase/ssr`, `@google/genai`, `zod`, `lucide-react`, `papaparse`, `@types/papaparse`.
* Crear `.env.example` con:
  * `NEXT_PUBLIC_SUPABASE_URL`
  * `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  * `GEMINI_API_KEY`
* Crear `/supabase/migrations/001_init.sql` con las tablas, índice `unique(user_id, file_hash)` y políticas RLS de `PROJECT_SPEC.md`.

### Hito 2: Hashing SHA-256, Extracción IA y Motor de Cruce (Core Logic)
* Crear `/src/lib/files/hash.ts`:
  * Calcula el hash **SHA-256** del `Buffer`/`ArrayBuffer` del archivo antes de subirlo o llamar a la IA.
* Crear `/src/lib/ai/extractDocument.ts`:
  * Recibe archivo (imagen/PDF en base64 o buffer).
  * Llama a `gemini-2.5-flash` con el `responseSchema` de `PROJECT_SPEC.md`.
  * Valida la respuesta con Zod.
* Crear `/src/lib/reconciliation/engine.ts` (lógica pura sin dependencias de UI):
  1. Detectar duplicado lógico (`supplier_id + doc_number + doc_date + total_amount`) y generar alerta `duplicate_doc` si ya existe.
  2. Buscar albaranes del mismo proveedor sin cruzar (por `referenced_albaran_number` o ventana de fechas).
  3. Detectar discrepancias de cantidad (`factura.qty !== albaran.qty`).
  4. Detectar subidas de precio comparando con el último `unit_price` histórico del mismo proveedor + descripción/SKU (umbral > 2%).
  5. Detectar `has_handwritten_notes === true` y generar alerta.
  6. Calcular `financial_impact` en euros.

### Hito 3: Datos de Prueba (Seed / Mock Mode)
* Crear un modo demo o script de seed (`/src/lib/mockData.ts`) con:
  * 1 proveedor ("Distribuciones López S.L.").
  * 2 albaranes (uno con anotación manuscrita: *"Faltan 2 cajas de Aceite 5L"*).
  * 1 factura recapitulativa con:
    * 1 subida de precio oculta (+8% en un producto).
    * 1 error de cantidad (cobra las 2 cajas que faltaban).
* Permite probar toda la UI y el motor de cruce al instante sin depender de subir PDFs reales durante el desarrollo.

### Hito 4: Interfaz de Usuario (Las 4 Pantallas)
* Layout con barra lateral limpia (`PunteIA`: `Dashboard`, `Subir Documentos`, `Exportar`).
* `/dashboard`: KPIs reales y lista priorizada de alertas.
* `/upload`: subida drag & drop con validación SHA-256 previa (aviso claro si el archivo es duplicado), estado de carga y redirección automática a `/review/[id]`.
* `/review/[id]`: **Split-Screen** (visor izquierdo + alertas y tabla editable derecha + botón de copiar mensaje de reclamación para WhatsApp/Email).
* `/export`: descarga real de CSV compatible con Excel en España (UTF-8 con BOM y separador `;`).

### Hito 5: Verificación Final (Definition of Done)
* [ ] `npx tsc --noEmit` pasa con 0 errores.
* [ ] `npm run build` compila correctamente.
* [ ] El flujo completo (Subir -> Hash SHA-256 -> Extraer -> Cruzar -> Revisar -> Aprobar -> Exportar CSV) funciona de principio a fin.
* [ ] Código limpio, sin `console.log` olvidados ni archivos huérfanos.
