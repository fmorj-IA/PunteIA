import type {
  AlertRecord,
  DocumentLine,
  DocumentStatus,
  DocumentWithRelations,
  ExtractedDocument,
  Supplier,
} from "@/types/database";
import { buildInitialDemoState, DEMO_USER_ID } from "@/lib/mockData";
import {
  matchCandidateAlbaranes,
  reconcileInvoice,
  type HistoricalPriceEntry,
  type ReconcilableDocument,
} from "@/lib/reconciliation/engine";

interface DemoStoreState {
  suppliers: Supplier[];
  documents: DocumentWithRelations[];
  historicalPrices: HistoricalPriceEntry[];
}

const globalForDemo = globalThis as typeof globalThis & {
  __punteiaDemoStore?: DemoStoreState;
};

function getStore(): DemoStoreState {
  if (!globalForDemo.__punteiaDemoStore) {
    globalForDemo.__punteiaDemoStore = buildInitialDemoState();
  }
  return globalForDemo.__punteiaDemoStore;
}

function buildAlertsForInvoice(
  store: DemoStoreState,
  doc: DocumentWithRelations,
  resolved: boolean
): AlertRecord[] {
  const candidateAlbaranes: ReconcilableDocument[] = store.documents
    .filter((d) => d.doc_type === "albaran")
    .map((d) => ({ document: d, lines: d.lines }));

  const result = reconcileInvoice({
    invoice: { document: doc, lines: doc.lines },
    existingDocuments: store.documents,
    candidateAlbaranes,
    historicalPrices: store.historicalPrices,
  });

  return result.alerts.map((a, idx) => ({
    id: `alert-${doc.id}-${idx + 1}`,
    user_id: doc.user_id,
    invoice_id: doc.id,
    albaran_id: a.albaran_id,
    alert_type: a.alert_type,
    severity: a.severity,
    message: a.message,
    financial_impact: a.financial_impact,
    resolved,
    created_at: doc.created_at,
  }));
}

export function listDocuments(): DocumentWithRelations[] {
  return [...getStore().documents].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
}

export function getDocumentById(id: string): DocumentWithRelations | null {
  return getStore().documents.find((d) => d.id === id) ?? null;
}

export function getReviewContext(id: string) {
  const store = getStore();
  const doc = store.documents.find((d) => d.id === id) ?? null;
  if (!doc || doc.doc_type !== "factura") {
    return {
      document: doc,
      matchedAlbaranes: [] as DocumentWithRelations[],
      historicalPrices: store.historicalPrices,
    };
  }
  const candidates = store.documents
    .filter((d) => d.doc_type === "albaran")
    .map((d) => ({ document: d, lines: d.lines }));
  const matchedIds = new Set(
    matchCandidateAlbaranes({ document: doc, lines: doc.lines }, candidates).map(
      (m) => m.document.id
    )
  );
  return {
    document: doc,
    matchedAlbaranes: store.documents.filter((d) => matchedIds.has(d.id)),
    historicalPrices: store.historicalPrices,
  };
}

export function findDocumentByHash(fileHash: string): DocumentWithRelations | null {
  return getStore().documents.find((d) => d.file_hash === fileHash) ?? null;
}

export function getDashboardStats() {
  const docs = listDocuments();
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  let alertMoneyEur = 0;
  let detectedSavingsEur = 0;
  let pendingReviewCount = 0;
  let approvedThisMonthCount = 0;

  for (const doc of docs) {
    if (doc.status === "needs_review" || doc.status === "disputed") {
      pendingReviewCount += 1;
    }
    if (
      doc.doc_type === "factura" &&
      doc.status === "approved" &&
      (doc.doc_date?.startsWith(currentMonth) || doc.created_at.startsWith(currentMonth))
    ) {
      approvedThisMonthCount += 1;
    }
    for (const alert of doc.alerts) {
      if (alert.financial_impact) {
        detectedSavingsEur += alert.financial_impact;
        if (!alert.resolved) alertMoneyEur += alert.financial_impact;
      }
    }
  }

  return {
    alertMoneyEur: Math.round(alertMoneyEur * 100) / 100,
    detectedSavingsEur: Math.round(detectedSavingsEur * 100) / 100,
    pendingReviewCount,
    approvedThisMonthCount,
  };
}

export function createDocumentFromExtraction(params: {
  extracted: ExtractedDocument;
  fileHash: string;
  fileUrl: string;
}): DocumentWithRelations {
  const store = getStore();
  const nowIso = new Date().toISOString();

  let supplier = store.suppliers.find(
    (s) =>
      (params.extracted.supplier_tax_id &&
        s.tax_id?.toUpperCase() === params.extracted.supplier_tax_id.toUpperCase()) ||
      s.name.toLowerCase() === params.extracted.supplier_name.toLowerCase()
  );
  if (!supplier) {
    supplier = {
      id: `sup-${Date.now()}`,
      user_id: DEMO_USER_ID,
      name: params.extracted.supplier_name,
      tax_id: params.extracted.supplier_tax_id,
      created_at: nowIso,
    };
    store.suppliers.push(supplier);
  }

  const docId = `${params.extracted.doc_type === "factura" ? "fac" : "alb"}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const lines: DocumentLine[] = params.extracted.lines.map((line, index) => ({
    id: `line-${docId}-${index + 1}`,
    document_id: docId,
    supplier_sku: line.supplier_sku,
    description: line.description,
    quantity: line.quantity,
    unit: line.unit || "ud",
    unit_price: line.unit_price,
    line_total: line.line_total,
    referenced_albaran_number: line.referenced_albaran_number,
  }));

  const baseDoc: DocumentWithRelations = {
    id: docId,
    user_id: DEMO_USER_ID,
    supplier_id: supplier.id,
    doc_type: params.extracted.doc_type,
    doc_number: params.extracted.doc_number,
    doc_date: params.extracted.doc_date,
    total_amount: params.extracted.total_amount,
    file_url: params.fileUrl,
    file_hash: params.fileHash,
    status: "needs_review",
    raw_ai_json: params.extracted,
    handwritten_notes: params.extracted.has_handwritten_notes
      ? params.extracted.handwritten_notes_summary
      : null,
    created_at: nowIso,
    supplier,
    lines,
    alerts: [],
  };

  if (baseDoc.doc_type === "factura") {
    baseDoc.alerts = buildAlertsForInvoice(store, baseDoc, false);
    baseDoc.status = baseDoc.alerts.length > 0 ? "needs_review" : "approved";
  }

  store.documents.unshift(baseDoc);
  return baseDoc;
}

export function updateDocumentLinesAndStatus(params: {
  id: string;
  lines?: DocumentLine[];
  status?: DocumentStatus;
}): DocumentWithRelations | null {
  const store = getStore();
  const doc = store.documents.find((d) => d.id === params.id) ?? null;
  if (!doc) return null;

  if (params.lines) {
    doc.lines = params.lines.map((l) => ({
      ...l,
      line_total:
        l.unit_price !== null
          ? Math.round(l.quantity * l.unit_price * 100) / 100
          : l.line_total,
    }));
    doc.total_amount =
      Math.round(doc.lines.reduce((sum, l) => sum + (l.line_total ?? 0), 0) * 100) / 100;
    if (doc.doc_type === "factura") {
      doc.alerts = buildAlertsForInvoice(store, doc, doc.status === "approved");
    }
  }

  if (params.status) {
    doc.status = params.status;
    if (params.status === "approved") {
      doc.alerts = doc.alerts.map((a) => ({ ...a, resolved: true }));
    }
  }

  return doc;
}
