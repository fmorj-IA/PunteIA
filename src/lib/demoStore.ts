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
import {
  applyLinesPatch,
  canAutoApproveInvoice,
} from "@/lib/reconciliation/approvalPolicy";

interface DemoStoreState {
  suppliers: Supplier[];
  documents: DocumentWithRelations[];
  historicalPrices: HistoricalPriceEntry[];
}

const globalForDemo = globalThis as typeof globalThis & {
  __punteiaDemoStore?: DemoStoreState;
};

function getStore(): DemoStoreState {
  if (!globalForDemo.__punteiaDemoStore) globalForDemo.__punteiaDemoStore = buildInitialDemoState();
  return globalForDemo.__punteiaDemoStore;
}

function buildAlertsForInvoice(
  store: DemoStoreState,
  doc: DocumentWithRelations,
  resolved: boolean
): { alerts: AlertRecord[]; matchedAlbaranIds: string[] } {
  const candidateAlbaranes: ReconcilableDocument[] = store.documents
    .filter((d) => d.doc_type === "albaran")
    .map((d) => ({ document: d, lines: d.lines }));
  const result = reconcileInvoice({
    invoice: { document: doc, lines: doc.lines },
    existingDocuments: store.documents,
    candidateAlbaranes,
    historicalPrices: store.historicalPrices,
  });
  return {
    matchedAlbaranIds: result.matchedAlbaranIds,
    alerts: result.alerts.map((a, idx) => ({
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
    })),
  };
}

export function listDocuments(): DocumentWithRelations[] {
  return [...getStore().documents].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getDocumentById(id: string): DocumentWithRelations | null {
  return getStore().documents.find((d) => d.id === id) ?? null;
}

export function getReviewContext(id: string) {
  const store = getStore();
  const doc = store.documents.find((d) => d.id === id) ?? null;
  if (!doc || doc.doc_type !== "factura") {
    return { document: doc, matchedAlbaranes: [] as DocumentWithRelations[], historicalPrices: store.historicalPrices };
  }
  const candidates = store.documents.filter((d) => d.doc_type === "albaran").map((d) => ({ document: d, lines: d.lines }));
  const matchedIds = new Set(matchCandidateAlbaranes({ document: doc, lines: doc.lines }, candidates).map((m) => m.document.id));
  return { document: doc, matchedAlbaranes: store.documents.filter((d) => matchedIds.has(d.id)), historicalPrices: store.historicalPrices };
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
  const ext = params.extracted;
  const nowIso = new Date().toISOString();

  let supplier = store.suppliers.find(
    (s) =>
      (ext.supplier_tax_id && s.tax_id?.toUpperCase() === ext.supplier_tax_id.toUpperCase()) ||
      s.name.toLowerCase() === ext.supplier_name.toLowerCase()
  );
  if (!supplier) {
    supplier = { id: `sup-${Date.now()}`, user_id: DEMO_USER_ID, name: ext.supplier_name, tax_id: ext.supplier_tax_id, created_at: nowIso };
    store.suppliers.push(supplier);
  }

  const docId = `${ext.doc_type === "factura" ? "fac" : "alb"}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const lines: DocumentLine[] = ext.lines.map((l, i) => ({
    id: `line-${docId}-${i + 1}`,
    document_id: docId,
    supplier_sku: l.supplier_sku,
    description: l.description,
    ordered_qty: l.ordered_qty,
    received_qty: l.received_qty,
    quantity: ext.doc_type === "albaran" ? (l.received_qty ?? l.quantity) : l.quantity,
    unit: l.unit || "ud",
    unit_price: l.unit_price,
    discount_pct: l.discount_pct,
    line_total: l.line_total,
    referenced_albaran_number: l.referenced_albaran_number,
    is_ambiguous: l.is_ambiguous,
  }));

  const baseDoc: DocumentWithRelations = {
    id: docId,
    user_id: DEMO_USER_ID,
    supplier_id: supplier.id,
    supplier_tax_id: ext.supplier_tax_id,
    doc_type: ext.doc_type,
    doc_number: ext.doc_number,
    doc_date: ext.doc_date,
    total_amount: ext.total_amount,
    is_credit_note: ext.is_credit_note,
    tax_breakdown: ext.tax_breakdown,
    global_discount_amount: ext.global_discount_amount,
    shipping_or_charges_amount: ext.shipping_or_charges_amount,
    withholding_amount: ext.withholding_amount,
    file_url: params.fileUrl,
    file_hash: params.fileHash,
    status: "needs_review",
    raw_ai_json: ext,
    handwritten_notes: ext.has_handwritten_notes ? ext.handwritten_notes_summary : null,
    created_at: nowIso,
    supplier,
    lines,
    alerts: [],
  };

  if (baseDoc.doc_type === "factura") {
    const { alerts, matchedAlbaranIds } = buildAlertsForInvoice(store, baseDoc, false);
    baseDoc.alerts = alerts;
    baseDoc.status = canAutoApproveInvoice(baseDoc, matchedAlbaranIds.length) ? "approved" : "needs_review";
    for (const albId of matchedAlbaranIds) {
      const alb = store.documents.find((d) => d.id === albId);
      if (alb && !alb.matched_invoice_id) alb.matched_invoice_id = baseDoc.id;
    }
  }
  store.documents.unshift(baseDoc);
  return baseDoc;
}

export function updateDocumentLinesAndStatus(params: {
  id: string;
  lines?: DocumentLine[];
  totalAmount?: number | null;
  status?: DocumentStatus;
}): DocumentWithRelations | null {
  const store = getStore();
  const doc = store.documents.find((d) => d.id === params.id) ?? null;
  if (!doc) return null;

  if (params.lines) {
    const patched = applyLinesPatch(doc, params.lines, params.totalAmount);
    doc.lines = patched.lines;
    doc.total_amount = patched.total_amount;
    if (doc.doc_type === "factura") {
      doc.alerts = buildAlertsForInvoice(store, doc, doc.status === "approved").alerts;
    }
  } else if (params.totalAmount !== undefined) {
    doc.total_amount = params.totalAmount;
    if (doc.doc_type === "factura") {
      doc.alerts = buildAlertsForInvoice(store, doc, doc.status === "approved").alerts;
    }
  }

  if (params.status) {
    doc.status = params.status;
    if (params.status === "approved") doc.alerts = doc.alerts.map((a) => ({ ...a, resolved: true }));
  }
  return doc;
}
