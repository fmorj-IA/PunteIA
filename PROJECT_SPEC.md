# PROJECT_SPEC.md — PunteIA (MVP de Cruce de Albaranes y Facturas)

## 1. Visión, Marca y Propuesta de Valor

**PunteIA** es un SaaS B2B sencillo dirigido inicialmente a **pequeños almacenes, distribuidores y pymes** (hostelería, alimentación, ferretería, materiales), con arquitectura escalable a cualquier sector.

* **Marca y SEO base (sujeto a cambios):**
  * **Nombre:** PunteIA
  * **Title:** `PunteIA | Cruza albaranes y facturas con IA en segundos`
  * **Meta description:** `Automatiza el punteo de albaranes y facturas de proveedores con IA. Detecta diferencias de precios, cantidades y duplicados sin picar datos a mano.`
  * **H1:** `Deja de puntear albaranes y facturas a mano.`
  * **Idioma principal:** Español (estructura preparada para i18n en el futuro).

**Problema que resuelve:** Las empresas pierden dinero y horas cada mes porque los albaranes llegan en papel al muelle de carga (a menudo con tachones o anotaciones a mano como *"faltan 2 cajas"*) y, a final de mes, las facturas de los proveedores llegan en PDF con subidas de precio silenciosas, cantidades que no coinciden, duplicados o portes indebidos.

**Solución (MVP):**
1. El usuario sube fotos de albaranes (móvil/PC) y PDFs de facturas.
2. El sistema bloquea archivos duplicados al instante mediante hash **SHA-256** antes de gastar tokens de IA.
3. La IA multimodal extrae los datos línea a línea (incluyendo anotaciones manuscritas).
4. El motor cruza automáticamente albaranes con facturas (1-a-1 y N-a-1), detecta duplicados lógicos y compara precios contra el histórico del proveedor.
5. Muestra una pantalla de **validación humana rápida (Split-Screen)** resaltando en rojo solo las discrepancias.
6. Exporta un archivo limpio (CSV/Excel) listo para importar en el ERP del cliente o enviar a la gestoría.

---

## 2. Alcance del MVP (Strict Scope)

### INCLUIDO en v1 (Construir esto)
* **Autenticación simple:** Email + contraseña (Supabase Auth).
* **Gestión básica de Proveedores:** Se crean automáticamente al detectar un NIF/Nombre nuevo en un documento.
* **Ingesta y Deduplicación en 2 capas:**
  * Subida múltiple (drag & drop / cámara móvil) de imágenes (JPG, PNG, WEBP) y PDFs.
  * **Capa 1 (pre-IA):** Hash `SHA-256` del archivo con índice único por usuario para rechazar archivos idénticos sin llamar a la IA.
  * **Capa 2 (post-IA):** Alerta de duplicado lógico (`proveedor + nº documento + fecha + importe total`) para detectar el mismo documento escaneado dos veces.
* **Extracción con IA (Structured Outputs):** Extracción de cabecera + líneas de producto + incidencias manuscritas.
* **Motor de Cruce y Alertas:**
  * Cruce por proveedor + número de albarán (o ventana de fechas/importe).
  * Alerta de **Discrepancia de Cantidad** (`facturado != recibido en albarán`).
  * Alerta de **Subida de Precio** (`precio actual > último precio histórico` del mismo proveedor/producto, umbral > 2%).
  * Alerta de **Incidencia Manuscrita** (roturas o faltas anotadas a boli).
  * Alerta de **Documento Duplicado** (duplicado lógico detectado tras extracción).
* **Vista de Revisión (Split-Screen):** Documento original a la izquierda, tabla editable con alertas a la derecha, botón de `Aprobar Factura` y `Copiar texto de reclamación` (WhatsApp/Email).
* **Exportación:** Descarga en CSV compatible con Excel en España (UTF-8 con BOM y separador `;`).

### EXCLUIDO de v1 (PROHIBIDO construir ahora)
* Integraciones directas con ERPs antiguos (Sage, FactuSOL, A3) ni automatizaciones CLI.
* Contabilidad fiscal completa (modelos IVA, VeriFactu, bancos).
* Gestión de inventario / stock en tiempo real.
* Multi-usuario complejo con roles y permisos granulares (en v1, 1 cuenta = 1 empresa).
* IA local (se usa API en la nube por precisión y velocidad).

---

## 3. Stack Tecnológico (Simplicidad Máxima)

* **Framework:** Next.js 15+ (App Router, TypeScript, Server Actions).
* **UI & Estilos:** Tailwind CSS + shadcn/ui.
* **Base de Datos, Auth y Storage:** Supabase (PostgreSQL con RLS activado + Storage privado para PDFs/fotos).
* **IA Multimodal:** Google Gemini API (`gemini-2.5-flash` con `responseSchema` estricto en JSON).
* **Validación y Exportación:** `zod` + `papaparse`.
* **Despliegue:** Vercel.

---

## 4. Modelo de Datos (PostgreSQL / Supabase)

Activar Row Level Security (RLS) en todas las tablas filtrando por `auth.uid() = user_id` (o vía relación con `documents` en `document_lines`).

```sql
-- 1. Proveedores
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  name text not null,
  tax_id text, -- NIF/CIF
  created_at timestamptz default now()
);

-- 2. Documentos (Albaranes y Facturas)
create table documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  supplier_id uuid references suppliers(id),
  doc_type text check (doc_type in ('albaran', 'factura')) not null,
  doc_number text,
  doc_date date,
  total_amount numeric(12,2),
  file_url text not null,
  file_hash text not null, -- SHA-256 del archivo (deduplicación pre-IA)
  status text check (status in ('processing', 'needs_review', 'approved', 'disputed')) default 'processing',
  raw_ai_json jsonb, -- Respaldo de la extracción original
  handwritten_notes text, -- Resumen de anotaciones a mano detectadas
  created_at timestamptz default now(),
  unique(user_id, file_hash)
);

-- 3. Líneas de Documento
create table document_lines (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade not null,
  supplier_sku text,
  description text not null,
  quantity numeric(10,3) not null,
  unit text default 'ud', -- ud, caja, kg, l, etc.
  unit_price numeric(12,4),
  line_total numeric(12,2),
  referenced_albaran_number text -- Útil en facturas recapitulativas
);

-- 4. Cruces y Alertas (Discrepancias)
create table alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  invoice_id uuid references documents(id) on delete cascade not null,
  albaran_id uuid references documents(id) on delete set null,
  alert_type text check (alert_type in ('price_hike', 'qty_mismatch', 'handwritten_issue', 'missing_albaran', 'duplicate_doc')) not null,
  severity text check (severity in ('high', 'medium', 'low')) default 'high',
  message text not null,
  financial_impact numeric(12,2), -- Dinero en juego (€)
  resolved boolean default false,
  created_at timestamptz default now()
);
```

---

## 5. Esquema JSON de Extracción IA (Structured Output)

La llamada a la IA debe devolver SIEMPRE este JSON estricto:

```json
{
  "doc_type": "albaran | factura",
  "supplier_name": "string",
  "supplier_tax_id": "string | null",
  "doc_number": "string",
  "doc_date": "YYYY-MM-DD",
  "total_amount": 0.00,
  "has_handwritten_notes": true,
  "handwritten_notes_summary": "string | null",
  "lines": [
    {
      "supplier_sku": "string | null",
      "description": "string",
      "quantity": 0.0,
      "unit": "ud | caja | kg | l",
      "unit_price": 0.00,
      "line_total": 0.00,
      "referenced_albaran_number": "string | null"
    }
  ]
}
```

---

## 6. Pantallas Clave (UI/UX)

1. **`/dashboard` (Centro de Control):**
   * 3 KPIs arriba: *Dinero en alertas (€)*, *Documentos pendientes de revisar*, *Facturas aprobadas este mes*.
   * Lista priorizada de facturas con alertas en rojo.
2. **`/upload` (Subida Rápida):**
   * Zona Dropzone grande optimizada para móvil y escritorio.
   * Aviso inmediato si el archivo ya fue subido (detección por SHA-256).
3. **`/review/[id]` (Split-Screen de Validación):**
   * **Izquierda:** Visor del PDF o imagen original (con zoom).
   * **Derecha:** Tarjetas de alertas en rojo arriba + tabla editable de líneas extraídas + botones `Aprobar Factura` y `Copiar texto de reclamación` (mensaje listo para WhatsApp/Email al proveedor).
4. **`/export` (Exportación):**
   * Filtro por rango de fechas y estado (`approved`) + botón `Descargar CSV`.
