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
  {
    supplier_id: DEMO_SUPPLIER.id,
    supplier_sku: "ACE-5L",
    description: "Aceite de Oliva Virgen Extra 5L",
    unit_price: 28.5,
    doc_date: "2026-11-12",
  },
  {
    supplier_id: DEMO_SUPPLIER.id,
    supplier_sku: "HAR-25K",
    description: "Harina de Fuerza Panadera 25kg",
    unit_price: 25.0,
    doc_date: "2026-11-12",
  },
  {
    supplier_id: DEMO_SUPPLIER.id,
    supplier_sku: "TOM-3K",
    description: "Tomate Triturado Natural Lata 3kg",
    unit_price: 4.2,
    doc_date: "2026-11-12",
  },
  {
    supplier_id: DEMO_SUPPLIER.id,
    supplier_sku: "LEC-6U",
    description: "Leche Entera UHT Pack 6x1L",
    unit_price: 5.8,
    doc_date: "2026-11-12",
  },
];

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
    {
      id: "line-a1-1",
      document_id: albaran1Doc.id,
      supplier_sku: "ACE-5L",
      description: "Aceite de Oliva Virgen Extra 5L",
      quantity: 8, // Se pidieron 10, faltan 2 cajas anotadas a mano
      unit: "caja",
      unit_price: 28.5,
      line_total: 228.0,
      referenced_albaran_number: null,
    },
    {
      id: "line-a1-2",
      document_id: albaran1Doc.id,
      supplier_sku: "HAR-25K",
      description: "Harina de Fuerza Panadera 25kg",
      quantity: 6,
      unit: "saco",
      unit_price: 25.0,
      line_total: 150.0,
      referenced_albaran_number: null,
    },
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
    {
      id: "line-a2-1",
      document_id: albaran2Doc.id,
      supplier_sku: "TOM-3K",
      description: "Tomate Triturado Natural Lata 3kg",
      quantity: 20,
      unit: "ud",
      unit_price: 4.2,
      line_total: 84.0,
      referenced_albaran_number: null,
    },
    {
      id: "line-a2-2",
      document_id: albaran2Doc.id,
      supplier_sku: "LEC-6U",
      description: "Leche Entera UHT Pack 6x1L",
      quantity: 10,
      unit: "caja",
      unit_price: 5.8,
      line_total: 58.0,
      referenced_albaran_number: null,
    },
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
    {
      id: "line-f1-1",
      document_id: facturaRecapDoc.id,
      supplier_sku: "ACE-5L",
      description: "Aceite de Oliva Virgen Extra 5L",
      quantity: 10, // Error: cobra 10 cajas cuando se recibieron 8
      unit: "caja",
      unit_price: 28.5,
      line_total: 285.0,
      referenced_albaran_number: "ALB-2026-101",
    },
    {
      id: "line-f1-2",
      document_id: facturaRecapDoc.id,
      supplier_sku: "HAR-25K",
      description: "Harina de Fuerza Panadera 25kg",
      quantity: 6,
      unit: "saco",
      unit_price: 27.0, // Subida oculta +8% respecto a 25.00 €
      line_total: 162.0,
      referenced_albaran_number: "ALB-2026-101",
    },
    {
      id: "line-f1-3",
      document_id: facturaRecapDoc.id,
      supplier_sku: "TOM-3K",
      description: "Tomate Triturado Natural Lata 3kg",
      quantity: 20,
      unit: "ud",
      unit_price: 4.2,
      line_total: 84.0,
      referenced_albaran_number: "ALB-2026-102",
    },
    {
      id: "line-f1-4",
      document_id: facturaRecapDoc.id,
      supplier_sku: "LEC-6U",
      description: "Leche Entera UHT Pack 6x1L",
      quantity: 10,
      unit: "caja",
      unit_price: 5.8,
      line_total: 58.0,
      referenced_albaran_number: "ALB-2026-102",
    },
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
    {
      id: "line-f2-1",
      document_id: facturaAprobadaDoc.id,
      supplier_sku: "TOM-3K",
      description: "Tomate Triturado Natural Lata 3kg",
      quantity: 20,
      unit: "ud",
      unit_price: 4.2,
      line_total: 84.0,
      referenced_albaran_number: "ALB-2026-098",
    },
    {
      id: "line-f2-2",
      document_id: facturaAprobadaDoc.id,
      supplier_sku: "LEC-6U",
      description: "Leche Entera UHT Pack 6x1L",
      quantity: 10,
      unit: "caja",
      unit_price: 5.8,
      line_total: 58.0,
      referenced_albaran_number: "ALB-2026-098",
    },
  ];

  // Ejecutar motor real de cruce para la factura recapitulativa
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

  const documents: DocumentWithRelations[] = [
    {
      ...facturaRecapDoc,
      supplier: DEMO_SUPPLIER,
      lines: facturaRecapLines,
      alerts: recapAlerts,
    },
    {
      ...facturaAprobadaDoc,
      supplier: DEMO_SUPPLIER,
      lines: facturaAprobadaLines,
      alerts: [],
    },
    {
      ...albaran1Doc,
      supplier: DEMO_SUPPLIER,
      lines: albaran1Lines,
      alerts: [],
    },
    {
      ...albaran2Doc,
      supplier: DEMO_SUPPLIER,
      lines: albaran2Lines,
      alerts: [],
    },
  ];

  return {
    suppliers: [DEMO_SUPPLIER],
    documents,
    historicalPrices: [...DEMO_HISTORICAL_PRICES],
  };
}
