import type {
  AlertRecord,
  DocumentLine,
  DocumentRecord,
  DocumentWithRelations,
  Supplier,
} from "@/types/database";
import {
  reconcileInvoice,
  type HistoricalPriceEntry,
  type ReconcilableDocument,
} from "@/lib/reconciliation/engine";

export const DEMO_USER_ID = "demo-user-0001";

export const DEMO_SUPPLIER: Supplier = {
  id: "sup-lopez-001",
  user_id: DEMO_USER_ID,
  name: "Distribuciones López S.L.",
  tax_id: "B84512903",
  created_at: "2026-10-01T08:00:00Z",
};

export const DEMO_HISTORICAL_PRICES: HistoricalPriceEntry[] = [
  { supplier_id: DEMO_SUPPLIER.id, supplier_sku: "ACE-5L", description: "Aceite de Oliva Virgen Extra 5L", unit_price: 28.5, doc_date: "2026-11-12" },
  { supplier_id: DEMO_SUPPLIER.id, supplier_sku: "HAR-25K", description: "Harina de Fuerza Panadera 25kg", unit_price: 25.0, doc_date: "2026-11-12" },
  { supplier_id: DEMO_SUPPLIER.id, supplier_sku: "TOM-3K", description: "Tomate Triturado Natural Lata 3kg", unit_price: 4.2, doc_date: "2026-11-12" },
  { supplier_id: DEMO_SUPPLIER.id, supplier_sku: "LEC-6U", description: "Leche Entera UHT Pack 6x1L", unit_price: 5.8, doc_date: "2026-11-12" },
];

function mkLine(
  id: string,
  document_id: string,
  supplier_sku: string,
  description: string,
  quantity: number,
  unit: string,
  unit_price: number,
  referenced_albaran_number: string | null = null
): DocumentLine {
  return {
    id,
    document_id,
    supplier_sku,
    description,
    quantity,
    unit,
    unit_price,
    line_total: Math.round(quantity * unit_price * 100) / 100,
    referenced_albaran_number,
  };
}

export function buildInitialDemoState(): {
  suppliers: Supplier[];
  documents: DocumentWithRelations[];
  historicalPrices: HistoricalPriceEntry[];
} {
  const albaran1Doc: DocumentRecord = {
    id: "alb-2026-101",
    user_id: DEMO_USER_ID,
    supplier_id: DEMO_SUPPLIER.id,
    doc_type: "albaran",
    doc_number: "ALB-2026-101",
    doc_date: "2026-12-08",
    total_amount: 378.0,
    file_url: "/demo/albaran-101.svg",
    file_hash: "a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef1",
    status: "approved",
    raw_ai_json: null,
    handwritten_notes: "Faltan 2 cajas de Aceite 5L",
    created_at: "2026-12-08T09:15:00Z",
  };
  const albaran1Lines: DocumentLine[] = [
    mkLine("line-a1-1", albaran1Doc.id, "ACE-5L", "Aceite de Oliva Virgen Extra 5L", 8, "caja", 28.5),
    mkLine("line-a1-2", albaran1Doc.id, "HAR-25K", "Harina de Fuerza Panadera 25kg", 6, "saco", 25.0),
  ];

  const albaran2Doc: DocumentRecord = {
    id: "alb-2026-102",
    user_id: DEMO_USER_ID,
    supplier_id: DEMO_SUPPLIER.id,
    doc_type: "albaran",
    doc_number: "ALB-2026-102",
    doc_date: "2026-12-15",
    total_amount: 142.0,
    file_url: "/demo/albaran-102.svg",
    file_hash: "b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef002",
    status: "approved",
    raw_ai_json: null,
    handwritten_notes: null,
    created_at: "2026-12-15T10:30:00Z",
  };
  const albaran2Lines: DocumentLine[] = [
    mkLine("line-a2-1", albaran2Doc.id, "TOM-3K", "Tomate Triturado Natural Lata 3kg", 20, "ud", 4.2),
    mkLine("line-a2-2", albaran2Doc.id, "LEC-6U", "Leche Entera UHT Pack 6x1L", 10, "caja", 5.8),
  ];

  const facturaRecapDoc: DocumentRecord = {
    id: "fac-2026-0842",
    user_id: DEMO_USER_ID,
    supplier_id: DEMO_SUPPLIER.id,
    doc_type: "factura",
    doc_number: "FAC-2026-0842",
    doc_date: "2026-12-22",
    total_amount: 589.0,
    file_url: "/demo/factura-recapitulativa.svg",
    file_hash: "c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef00003",
    status: "needs_review",
    raw_ai_json: null,
    handwritten_notes: null,
    created_at: "2026-12-22T14:20:00Z",
  };
  const facturaRecapLines: DocumentLine[] = [
    mkLine("line-f1-1", facturaRecapDoc.id, "ACE-5L", "Aceite de Oliva Virgen Extra 5L", 10, "caja", 28.5, "ALB-2026-101"),
    mkLine("line-f1-2", facturaRecapDoc.id, "HAR-25K", "Harina de Fuerza Panadera 25kg", 6, "saco", 27.0, "ALB-2026-101"),
    mkLine("line-f1-3", facturaRecapDoc.id, "TOM-3K", "Tomate Triturado Natural Lata 3kg", 20, "ud", 4.2, "ALB-2026-102"),
    mkLine("line-f1-4", facturaRecapDoc.id, "LEC-6U", "Leche Entera UHT Pack 6x1L", 10, "caja", 5.8, "ALB-2026-102"),
  ];

  const facturaAprobadaDoc: DocumentRecord = {
    id: "fac-2026-0798",
    user_id: DEMO_USER_ID,
    supplier_id: DEMO_SUPPLIER.id,
    doc_type: "factura",
    doc_number: "FAC-2026-0798",
    doc_date: "2026-12-05",
    total_amount: 142.0,
    file_url: "/demo/factura-aprobada.svg",
    file_hash: "d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0000004",
    status: "approved",
    raw_ai_json: null,
    handwritten_notes: null,
    created_at: "2026-12-05T11:00:00Z",
  };
  const facturaAprobadaLines: DocumentLine[] = [
    mkLine("line-f2-1", facturaAprobadaDoc.id, "TOM-3K", "Tomate Triturado Natural Lata 3kg", 20, "ud", 4.2, "ALB-2026-098"),
    mkLine("line-f2-2", facturaAprobadaDoc.id, "LEC-6U", "Leche Entera UHT Pack 6x1L", 10, "caja", 5.8, "ALB-2026-098"),
  ];

  const candidates: ReconcilableDocument[] = [
    { document: albaran1Doc, lines: albaran1Lines },
    { document: albaran2Doc, lines: albaran2Lines },
  ];

  const reconciliation = reconcileInvoice({
    invoice: { document: facturaRecapDoc, lines: facturaRecapLines },
    existingDocuments: [albaran1Doc, albaran2Doc, facturaAprobadaDoc],
    candidateAlbaranes: candidates,
    historicalPrices: DEMO_HISTORICAL_PRICES,
  });

  const recapAlerts: AlertRecord[] = reconciliation.alerts.map((alert, idx) => ({
    id: `alert-demo-${idx + 1}`,
    user_id: DEMO_USER_ID,
    invoice_id: alert.invoice_id,
    albaran_id: alert.albaran_id,
    alert_type: alert.alert_type,
    severity: alert.severity,
    message: alert.message,
    financial_impact: alert.financial_impact,
    resolved: false,
    created_at: "2026-12-22T14:20:05Z",
  }));

  return {
    suppliers: [DEMO_SUPPLIER],
    historicalPrices: [...DEMO_HISTORICAL_PRICES],
    documents: [
      { ...facturaRecapDoc, supplier: DEMO_SUPPLIER, lines: facturaRecapLines, alerts: recapAlerts },
      { ...facturaAprobadaDoc, supplier: DEMO_SUPPLIER, lines: facturaAprobadaLines, alerts: [] },
      { ...albaran1Doc, supplier: DEMO_SUPPLIER, lines: albaran1Lines, alerts: [] },
      { ...albaran2Doc, supplier: DEMO_SUPPLIER, lines: albaran2Lines, alerts: [] },
    ],
  };
}
