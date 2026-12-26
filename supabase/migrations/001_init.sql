-- PunteIA — Migración inicial (esquema MVP + RLS)
-- Fuente: PROJECT_SPEC.md

-- 1. Proveedores
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  tax_id text, -- NIF/CIF/NIE/VAT UE
  created_at timestamptz default now() not null,
  unique (id, user_id)
);

create index if not exists idx_suppliers_user_id on public.suppliers(user_id);

-- 2. Documentos (Albaranes y Facturas)
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  supplier_id uuid,
  doc_type text check (doc_type in ('albaran', 'factura')) not null,
  doc_number text,
  doc_date date,
  total_amount numeric(12,2),
  is_credit_note boolean default false not null,
  matched_invoice_id uuid,
  file_url text not null,
  file_hash text not null, -- SHA-256 del archivo (deduplicación pre-IA)
  status text check (status in ('processing', 'needs_review', 'approved', 'disputed')) default 'processing' not null,
  raw_ai_json jsonb, -- Respaldo de la extracción original
  handwritten_notes text, -- Resumen de anotaciones a mano detectadas
  created_at timestamptz default now() not null,
  unique (user_id, file_hash),
  unique (id, user_id),
  foreign key (supplier_id, user_id) references public.suppliers(id, user_id) on delete set null (supplier_id),
  foreign key (matched_invoice_id, user_id) references public.documents(id, user_id) on delete set null (matched_invoice_id)
);

create index if not exists idx_documents_user_id on public.documents(user_id);
create index if not exists idx_documents_supplier_id on public.documents(supplier_id);
create index if not exists idx_documents_matched_invoice_id on public.documents(matched_invoice_id);
create index if not exists idx_documents_status on public.documents(status);

-- 3. Líneas de Documento
create table if not exists public.document_lines (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references public.documents(id) on delete cascade not null,
  supplier_sku text,
  description text not null,
  quantity numeric(10,3) not null,
  unit text default 'ud' not null, -- ud, caja, kg, l, etc.
  unit_price numeric(12,4),
  line_total numeric(12,2),
  referenced_albaran_number text -- Útil en facturas recapitulativas
);

create index if not exists idx_document_lines_document_id on public.document_lines(document_id);

-- 4. Cruces y Alertas (Discrepancias)
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  invoice_id uuid not null,
  albaran_id uuid,
  alert_type text check (
    alert_type in (
      'price_hike',
      'qty_mismatch',
      'handwritten_issue',
      'missing_albaran',
      'duplicate_doc',
      'duplicate_doc_modified',
      'math_mismatch',
      'unmatched_line',
      'unit_mismatch',
      'albaran_already_billed'
    )
  ) not null,
  severity text check (severity in ('high', 'medium', 'low')) default 'high' not null,
  message text not null,
  financial_impact numeric(12,2), -- Dinero en juego (€)
  resolved boolean default false not null,
  created_at timestamptz default now() not null,
  foreign key (invoice_id, user_id) references public.documents(id, user_id) on delete cascade,
  foreign key (albaran_id, user_id) references public.documents(id, user_id) on delete set null (albaran_id)
);

create index if not exists idx_alerts_user_id on public.alerts(user_id);
create index if not exists idx_alerts_invoice_id on public.alerts(invoice_id);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.suppliers enable row level security;
alter table public.documents enable row level security;
alter table public.document_lines enable row level security;
alter table public.alerts enable row level security;

-- Suppliers: acceso exclusivo del propietario
create policy "suppliers_select_own" on public.suppliers
  for select using (auth.uid() = user_id);
create policy "suppliers_insert_own" on public.suppliers
  for insert with check (auth.uid() = user_id);
create policy "suppliers_update_own" on public.suppliers
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "suppliers_delete_own" on public.suppliers
  for delete using (auth.uid() = user_id);

-- Documents: acceso exclusivo del propietario
create policy "documents_select_own" on public.documents
  for select using (auth.uid() = user_id);
create policy "documents_insert_own" on public.documents
  for insert with check (auth.uid() = user_id);
create policy "documents_update_own" on public.documents
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "documents_delete_own" on public.documents
  for delete using (auth.uid() = user_id);

-- Document lines: acceso vía propiedad del documento padre
create policy "document_lines_select_own" on public.document_lines
  for select using (
    exists (
      select 1 from public.documents d
      where d.id = document_lines.document_id and d.user_id = auth.uid()
    )
  );
create policy "document_lines_insert_own" on public.document_lines
  for insert with check (
    exists (
      select 1 from public.documents d
      where d.id = document_lines.document_id and d.user_id = auth.uid()
    )
  );
create policy "document_lines_update_own" on public.document_lines
  for update using (
    exists (
      select 1 from public.documents d
      where d.id = document_lines.document_id and d.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.documents d
      where d.id = document_lines.document_id and d.user_id = auth.uid()
    )
  );
create policy "document_lines_delete_own" on public.document_lines
  for delete using (
    exists (
      select 1 from public.documents d
      where d.id = document_lines.document_id and d.user_id = auth.uid()
    )
  );

-- Alerts: acceso exclusivo del propietario
create policy "alerts_select_own" on public.alerts
  for select using (auth.uid() = user_id);
create policy "alerts_insert_own" on public.alerts
  for insert with check (auth.uid() = user_id);
create policy "alerts_update_own" on public.alerts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "alerts_delete_own" on public.alerts
  for delete using (auth.uid() = user_id);
