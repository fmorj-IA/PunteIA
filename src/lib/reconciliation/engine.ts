import type {
  AlertSeverity,
  AlertType,
  DocumentLine,
  DocumentRecord,
} from "@/types/database";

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

const PRICE_HIKE_THRESHOLD = 0.02; // > 2% según PROJECT_SPEC.md
const DATE_WINDOW_DAYS = 35;

function roundEuro(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function lineMatchKey(line: Pick<DocumentLine, "supplier_sku" | "description">): string {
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

/**
 * Motor puro de cruce y detección de discrepancias entre facturas y albaranes.
 * Sin dependencias de UI ni base de datos para facilitar pruebas unitarias deterministas.
 */
export function reconcileInvoice(params: {
  invoice: ReconcilableDocument;
  existingDocuments: DocumentRecord[];
  candidateAlbaranes: ReconcilableDocument[];
  historicalPrices: HistoricalPriceEntry[];
}): ReconciliationResult {
  const { invoice, existingDocuments, candidateAlbaranes, historicalPrices } = params;
  const invDoc = invoice.document;
  const alerts: GeneratedAlert[] = [];

  // 1. Detección de duplicado lógico (supplier_id + doc_number + doc_date + total_amount)
  const logicalDuplicate = existingDocuments.find(
    (other) =>
      other.id !== invDoc.id &&
      other.doc_type === invDoc.doc_type &&
      other.supplier_id === invDoc.supplier_id &&
      normalizeText(other.doc_number) !== "" &&
      normalizeText(other.doc_number) === normalizeText(invDoc.doc_number) &&
      other.doc_date === invDoc.doc_date &&
      other.total_amount !== null &&
      invDoc.total_amount !== null &&
      Math.abs(other.total_amount - invDoc.total_amount) < 0.01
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

  // 2. Buscar albaranes del mismo proveedor (por nº referenciado en líneas o ventana de fechas)
  const referencedNumbers = new Set(
    invoice.lines
      .map((l) => normalizeText(l.referenced_albaran_number))
      .filter(Boolean)
  );

  const sameSupplierAlbaranes = candidateAlbaranes.filter(
    (a) => a.document.doc_type === "albaran" && a.document.supplier_id === invDoc.supplier_id
  );

  let matchedAlbaranes: ReconcilableDocument[] = [];
  if (referencedNumbers.size > 0) {
    matchedAlbaranes = sameSupplierAlbaranes.filter((a) =>
      referencedNumbers.has(normalizeText(a.document.doc_number))
    );
  }
  if (matchedAlbaranes.length === 0) {
    matchedAlbaranes = sameSupplierAlbaranes.filter((a) => {
      const diff = daysBetween(invDoc.doc_date, a.document.doc_date);
      return diff !== null && diff <= DATE_WINDOW_DAYS;
    });
  }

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

  // 3. Discrepancias de cantidad (factura.qty !== suma de albaranes.qty)
  if (matchedAlbaranes.length > 0) {
    const albaranQtyByKey = new Map<string, { qty: number; albaranId: string; unit: string }>();

    for (const alb of matchedAlbaranes) {
      for (const line of alb.lines) {
        const key = lineMatchKey(line);
        const current = albaranQtyByKey.get(key);
        albaranQtyByKey.set(key, {
          qty: (current?.qty ?? 0) + line.quantity,
          albaranId: alb.document.id,
          unit: line.unit,
        });
      }
    }

    for (const invLine of invoice.lines) {
      const key = lineMatchKey(invLine);
      const matched = albaranQtyByKey.get(key);
      if (!matched) continue;

      const qtyDiff = roundEuro(invLine.quantity - matched.qty);
      if (Math.abs(qtyDiff) > 0.001) {
        const unitPrice = invLine.unit_price ?? 0;
        const impact = roundEuro(Math.max(0, qtyDiff) * unitPrice);
        alerts.push({
          invoice_id: invDoc.id,
          albaran_id: matched.albaranId,
          alert_type: "qty_mismatch",
          severity: "high",
          message: `Discrepancia de cantidad en "${invLine.description}": facturadas ${invLine.quantity} ${invLine.unit} frente a ${matched.qty} ${matched.unit} recibidas en albarán.`,
          financial_impact: impact,
        });
      }
    }
  }

  // 4. Subidas de precio (> 2% respecto al último precio histórico del proveedor + SKU/descripción)
  for (const invLine of invoice.lines) {
    if (invLine.unit_price === null || invLine.unit_price <= 0) continue;
    const key = lineMatchKey(invLine);

    const history = historicalPrices
      .filter(
        (h) =>
          h.supplier_id === invDoc.supplier_id &&
          lineMatchKey(h) === key &&
          h.unit_price > 0
      )
      .sort((a, b) => b.doc_date.localeCompare(a.doc_date));

    const latest = history[0];
    if (!latest) continue;

    const pctIncrease = (invLine.unit_price - latest.unit_price) / latest.unit_price;
    if (pctIncrease > PRICE_HIKE_THRESHOLD) {
      const impact = roundEuro((invLine.unit_price - latest.unit_price) * invLine.quantity);
      const pctLabel = (pctIncrease * 100).toFixed(1);
      alerts.push({
        invoice_id: invDoc.id,
        albaran_id: matchedAlbaranIds[0] ?? null,
        alert_type: "price_hike",
        severity: "high",
        message: `Subida de precio (+${pctLabel}%) en "${invLine.description}": ${invLine.unit_price.toFixed(2)} € frente a ${latest.unit_price.toFixed(2)} € histórico.`,
        financial_impact: impact,
      });
    }
  }

  // 5. Incidencias manuscritas en factura o en albaranes cruzados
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

  const totalFinancialImpact = roundEuro(
    alerts.reduce((acc, alert) => acc + alert.financial_impact, 0)
  );

  return {
    matchedAlbaranIds,
    alerts,
    totalFinancialImpact,
  };
}
