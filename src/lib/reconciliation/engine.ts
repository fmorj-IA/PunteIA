import type {
  AlertSeverity,
  AlertType,
  DocumentLine,
  DocumentRecord,
} from "../../types/database.ts";

export interface ReconcilableDocument {
  document: DocumentRecord;
  lines: DocumentLine[];
}

export interface HistoricalPriceEntry {
  supplier_id: string;
  supplier_sku: string | null;
  description: string;
  unit_price: number;
  doc_date: string;
}

export interface GeneratedAlert {
  invoice_id: string;
  albaran_id: string | null;
  alert_type: AlertType;
  severity: AlertSeverity;
  message: string;
  financial_impact: number;
}

export interface ReconciliationResult {
  matchedAlbaranIds: string[];
  alerts: GeneratedAlert[];
  totalFinancialImpact: number;
}

export const PRICE_HIKE_THRESHOLD = 0.02;
const DATE_WINDOW_DAYS = 35;
const MATH_TOLERANCE_EUR = 0.05;

export function roundEuro(value: number): number {
  return Math.round(value * 100) / 100;
}

export function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function lineMatchKey(
  line: Pick<DocumentLine, "supplier_sku" | "description">
): string {
  const sku = normalizeText(line.supplier_sku);
  return sku ? `sku:${sku}` : `desc:${normalizeText(line.description)}`;
}

function daysBetween(dateA: string | null, dateB: string | null): number | null {
  if (!dateA || !dateB) return null;
  const a = Date.parse(dateA);
  const b = Date.parse(dateB);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.abs(a - b) / (1000 * 60 * 60 * 24);
}

export function matchCandidateAlbaranes(
  invoice: ReconcilableDocument,
  candidateAlbaranes: ReconcilableDocument[]
): ReconcilableDocument[] {
  const invDoc = invoice.document;
  const referencedNumbers = new Set(
    invoice.lines.map((l) => normalizeText(l.referenced_albaran_number)).filter(Boolean)
  );
  const sameSupplier = candidateAlbaranes.filter(
    (a) => a.document.doc_type === "albaran" && a.document.supplier_id === invDoc.supplier_id
  );
  if (referencedNumbers.size > 0) {
    const byRef = sameSupplier.filter((a) =>
      referencedNumbers.has(normalizeText(a.document.doc_number))
    );
    if (byRef.length > 0) return byRef;
  }
  return sameSupplier.filter((a) => {
    const diff = daysBetween(invDoc.doc_date, a.document.doc_date);
    return diff !== null && diff <= DATE_WINDOW_DAYS;
  });
}

export function reconcileInvoice(params: {
  invoice: ReconcilableDocument;
  existingDocuments: DocumentRecord[];
  candidateAlbaranes: ReconcilableDocument[];
  historicalPrices: HistoricalPriceEntry[];
}): ReconciliationResult {
  const { invoice, existingDocuments, candidateAlbaranes, historicalPrices } = params;
  const invDoc = invoice.document;
  const alerts: GeneratedAlert[] = [];

  const logicalDuplicate = existingDocuments.find(
    (o) =>
      o.id !== invDoc.id &&
      o.doc_type === invDoc.doc_type &&
      o.supplier_id === invDoc.supplier_id &&
      normalizeText(o.doc_number) !== "" &&
      normalizeText(o.doc_number) === normalizeText(invDoc.doc_number) &&
      o.doc_date === invDoc.doc_date &&
      o.total_amount !== null &&
      invDoc.total_amount !== null &&
      Math.abs(o.total_amount - invDoc.total_amount) < 0.01
  );
  if (logicalDuplicate) {
    alerts.push({
      invoice_id: invDoc.id,
      albaran_id: null,
      alert_type: "duplicate_doc",
      severity: "high",
      message: `Posible documento duplicado: coincide con ${logicalDuplicate.doc_number ?? logicalDuplicate.id} (${logicalDuplicate.doc_date ?? "sin fecha"}) por ${invDoc.total_amount?.toFixed(2)} €.`,
      financial_impact: roundEuro(invDoc.total_amount ?? 0),
    });
  }

  const matchedAlbaranes = matchCandidateAlbaranes(invoice, candidateAlbaranes);
  const matchedAlbaranIds = matchedAlbaranes.map((a) => a.document.id);

  if (matchedAlbaranes.length === 0 && invDoc.doc_type === "factura") {
    alerts.push({
      invoice_id: invDoc.id,
      albaran_id: null,
      alert_type: "missing_albaran",
      severity: "medium",
      message: "No se han encontrado albaranes asociados del proveedor para cruzar esta factura.",
      financial_impact: 0,
    });
  }

  if (matchedAlbaranes.length > 0) {
    const albaranQtyByKey = new Map<string, { qty: number; albaranId: string; unit: string }>();
    for (const alb of matchedAlbaranes) {
      for (const line of alb.lines) {
        const key = lineMatchKey(line);
        const cur = albaranQtyByKey.get(key);
        albaranQtyByKey.set(key, {
          qty: (cur?.qty ?? 0) + line.quantity,
          albaranId: alb.document.id,
          unit: line.unit,
        });
      }
    }
    for (const invLine of invoice.lines) {
      const matched = albaranQtyByKey.get(lineMatchKey(invLine));
      if (!matched) continue;
      const qtyDiff = roundEuro(invLine.quantity - matched.qty);
      if (Math.abs(qtyDiff) > 0.001) {
        alerts.push({
          invoice_id: invDoc.id,
          albaran_id: matched.albaranId,
          alert_type: "qty_mismatch",
          severity: "high",
          message: `Discrepancia de cantidad en "${invLine.description}": facturadas ${invLine.quantity} ${invLine.unit} frente a ${matched.qty} ${matched.unit} recibidas en albarán.`,
          financial_impact: roundEuro(Math.max(0, qtyDiff) * (invLine.unit_price ?? 0)),
        });
      }
    }
  }

  for (const invLine of invoice.lines) {
    if (invLine.unit_price === null || invLine.unit_price <= 0) continue;
    const key = lineMatchKey(invLine);
    const latest = historicalPrices
      .filter((h) => h.supplier_id === invDoc.supplier_id && lineMatchKey(h) === key && h.unit_price > 0)
      .sort((a, b) => b.doc_date.localeCompare(a.doc_date))[0];
    if (!latest) continue;
    const pctIncrease = (invLine.unit_price - latest.unit_price) / latest.unit_price;
    if (pctIncrease > PRICE_HIKE_THRESHOLD) {
      alerts.push({
        invoice_id: invDoc.id,
        albaran_id: matchedAlbaranIds[0] ?? null,
        alert_type: "price_hike",
        severity: "high",
        message: `Subida de precio (+${(pctIncrease * 100).toFixed(1)}%) en "${invLine.description}": ${invLine.unit_price.toFixed(2)} € frente a ${latest.unit_price.toFixed(2)} € histórico.`,
        financial_impact: roundEuro((invLine.unit_price - latest.unit_price) * invLine.quantity),
      });
    }
  }

  for (const invLine of invoice.lines) {
    if (invLine.unit_price !== null && invLine.line_total !== null) {
      const expected = roundEuro(invLine.quantity * invLine.unit_price);
      const diff = roundEuro(invLine.line_total - expected);
      if (Math.abs(diff) > MATH_TOLERANCE_EUR) {
        alerts.push({
          invoice_id: invDoc.id,
          albaran_id: null,
          alert_type: "math_mismatch",
          severity: "medium",
          message: `Descuadre aritmético en "${invLine.description}": ${invLine.quantity} × ${invLine.unit_price.toFixed(2)} € = ${expected.toFixed(2)} € (figura ${invLine.line_total.toFixed(2)} €).`,
          financial_impact: Math.max(0, diff),
        });
      }
    }
  }

  if (invDoc.handwritten_notes?.trim()) {
    alerts.push({
      invoice_id: invDoc.id,
      albaran_id: null,
      alert_type: "handwritten_issue",
      severity: "medium",
      message: `Anotación manuscrita en factura: "${invDoc.handwritten_notes.trim()}".`,
      financial_impact: 0,
    });
  }
  for (const alb of matchedAlbaranes) {
    if (alb.document.handwritten_notes?.trim()) {
      alerts.push({
        invoice_id: invDoc.id,
        albaran_id: alb.document.id,
        alert_type: "handwritten_issue",
        severity: "high",
        message: `Incidencia manuscrita en albarán ${alb.document.doc_number ?? alb.document.id}: "${alb.document.handwritten_notes.trim()}".`,
        financial_impact: 0,
      });
    }
  }

  const totalFinancialImpact = roundEuro(alerts.reduce((acc, a) => acc + a.financial_impact, 0));
  return { matchedAlbaranIds, alerts, totalFinancialImpact };
}
