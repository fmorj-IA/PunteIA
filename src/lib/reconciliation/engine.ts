import type {
  AlertSeverity,
  AlertType,
  DocumentRecord,
} from "../../types/database.ts";
import {
  fromCents,
  normalizeDocNumber,
  normalizeTaxId,
  toCents,
  validateFiscalMath,
} from "./fiscal.ts";
import {
  compareInvoiceLinesAgainstAlbaranes,
  lineMatchKey,
  matchCandidateAlbaranes,
  normalizeText,
  type ReconcilableDocument,
} from "./matcher.ts";

export type { ReconcilableDocument };
export { lineMatchKey, matchCandidateAlbaranes, normalizeText };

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

export function roundEuro(value: number): number {
  return fromCents(toCents(value));
}

function findHistoricalPrice(
  historicalPrices: HistoricalPriceEntry[],
  supplierId: string | null,
  line: { supplier_sku: string | null; description: string }
): HistoricalPriceEntry | undefined {
  const sku = normalizeText(line.supplier_sku);
  const desc = normalizeText(line.description);
  const candidates = historicalPrices
    .filter((h) => h.supplier_id === supplierId && h.unit_price > 0)
    .sort((a, b) => b.doc_date.localeCompare(a.doc_date));

  if (sku) {
    const bySku = candidates.find((h) => normalizeText(h.supplier_sku) === sku);
    if (bySku) return bySku;
  }
  return desc
    ? candidates.find((h) => normalizeText(h.description) === desc)
    : undefined;
}

function checkLogicalDuplicate(
  invDoc: DocumentRecord,
  existingDocuments: DocumentRecord[]
): GeneratedAlert | null {
  const isCreditNote =
    Boolean(invDoc.is_credit_note) || (invDoc.total_amount !== null && invDoc.total_amount < 0);
  if (isCreditNote) return null;

  const invSupplierKey = normalizeTaxId(invDoc.supplier_tax_id) || invDoc.supplier_id || "";
  const invDocNum = normalizeDocNumber(invDoc.doc_number);
  const invYear = invDoc.doc_date?.slice(0, 4) ?? "";

  const dup = existingDocuments.find((o) => {
    if (o.id === invDoc.id || o.doc_type !== invDoc.doc_type) return false;
    if (o.is_credit_note || (o.total_amount !== null && o.total_amount < 0)) return false;
    const otherKey = normalizeTaxId(o.supplier_tax_id) || o.supplier_id || "";
    if (!invSupplierKey || otherKey !== invSupplierKey) return false;
    if (!invDocNum || normalizeDocNumber(o.doc_number) !== invDocNum) return false;
    return !invYear || !o.doc_date || o.doc_date.slice(0, 4) === invYear;
  });
  if (!dup) return null;

  const sameAmount =
    dup.total_amount !== null &&
    invDoc.total_amount !== null &&
    Math.abs(dup.total_amount - invDoc.total_amount) < 0.01;
  if (sameAmount) {
    return {
      invoice_id: invDoc.id,
      albaran_id: null,
      alert_type: "duplicate_doc",
      severity: "high",
      message: `Posible documento duplicado: coincide con ${dup.doc_number ?? dup.id} (${dup.doc_date ?? "sin fecha"}) por ${invDoc.total_amount?.toFixed(2)} €.`,
      financial_impact: roundEuro(invDoc.total_amount ?? 0),
    };
  }
  const diff = Math.abs((invDoc.total_amount ?? 0) - (dup.total_amount ?? 0));
  return {
    invoice_id: invDoc.id,
    albaran_id: null,
    alert_type: "duplicate_doc_modified",
    severity: "high",
    message: `Documento duplicado con importe modificado: ${dup.doc_number ?? dup.id} figura por ${(dup.total_amount ?? 0).toFixed(2)} € frente a ${(invDoc.total_amount ?? 0).toFixed(2)} €.`,
    financial_impact: roundEuro(diff),
  };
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
  const push = (
    alert_type: AlertType,
    severity: AlertSeverity,
    message: string,
    financial_impact: number,
    albaran_id: string | null = null
  ) => alerts.push({ invoice_id: invDoc.id, albaran_id, alert_type, severity, message, financial_impact });

  const dupAlert = checkLogicalDuplicate(invDoc, existingDocuments);
  if (dupAlert) alerts.push(dupAlert);

  const matchedAlbaranes = matchCandidateAlbaranes(invoice, candidateAlbaranes);
  const matchedAlbaranIds = matchedAlbaranes.map((a) => a.document.id);

  if (matchedAlbaranes.length === 0 && invDoc.doc_type === "factura") {
    push("missing_albaran", "medium", "No se han encontrado albaranes asociados del proveedor para cruzar esta factura.", 0);
  }

  for (const alb of matchedAlbaranes) {
    if (alb.document.matched_invoice_id && alb.document.matched_invoice_id !== invDoc.id) {
      push(
        "albaran_already_billed",
        "high",
        `Doble facturación detectada: el albarán ${alb.document.doc_number ?? alb.document.id} ya está asignado a la factura ${alb.document.matched_invoice_id}.`,
        roundEuro(alb.document.total_amount ?? 0),
        alb.document.id
      );
    }
  }

  if (matchedAlbaranes.length > 0) {
    for (const g of compareInvoiceLinesAgainstAlbaranes(invoice, matchedAlbaranes)) {
      const label = g.invoiceLines[0]?.description ?? "Línea";
      if (g.unmatched) {
        push(
          "unmatched_line",
          "high",
          `Línea facturada sin correspondencia en albarán: "${label}" (${roundEuro(g.invoicedEur).toFixed(2)} €).`,
          roundEuro(Math.max(0, g.invoicedEur)),
          matchedAlbaranIds[0] ?? null
        );
      } else if (g.unitMismatch) {
        push("unit_mismatch", "high", `Unidad distinta en "${label}": facturada en "${g.invoiceUnit}" frente a "${g.albaranUnit}" en albarán.`, 0, g.albaranId);
      } else {
        const qtyDiff = roundEuro(g.invoicedQty - g.receivedQty);
        if (Math.abs(qtyDiff) > 0.001) {
          push(
            "qty_mismatch",
            "high",
            `Discrepancia de cantidad en "${label}": facturadas ${g.invoicedQty} ${g.invoiceUnit} frente a ${g.receivedQty} ${g.albaranUnit ?? g.invoiceUnit} recibidas en albarán.`,
            roundEuro(Math.max(0, qtyDiff) * g.avgUnitPrice),
            g.albaranId
          );
        }
      }
    }
  }

  for (const invLine of invoice.lines) {
    if (invLine.unit_price === null || invLine.unit_price <= 0) continue;
    const latest = findHistoricalPrice(historicalPrices, invDoc.supplier_id, invLine);
    if (!latest) continue;
    const pctIncrease = (invLine.unit_price - latest.unit_price) / latest.unit_price;
    if (pctIncrease > PRICE_HIKE_THRESHOLD) {
      push(
        "price_hike",
        "high",
        `Subida de precio (+${(pctIncrease * 100).toFixed(1)}%) en "${invLine.description}": ${invLine.unit_price.toFixed(2)} € frente a ${latest.unit_price.toFixed(2)} € histórico.`,
        roundEuro((invLine.unit_price - latest.unit_price) * invLine.quantity),
        matchedAlbaranIds[0] ?? null
      );
    }
  }

  const mathReport = validateFiscalMath({ ...invDoc, lines: invoice.lines });
  for (const lm of mathReport.lineMismatches) {
    push(
      "math_mismatch",
      "medium",
      `Descuadre aritmético en "${lm.description}": esperado ${lm.expectedTotal.toFixed(2)} € (figura ${lm.actualTotal.toFixed(2)} €).`,
      Math.max(0, lm.delta)
    );
  }
  if (mathReport.headerMismatch) {
    push("math_mismatch", "medium", mathReport.headerMismatch.message, Math.max(0, mathReport.headerMismatch.delta));
  }

  if (invDoc.handwritten_notes?.trim()) {
    push("handwritten_issue", "medium", `Anotación manuscrita en factura: "${invDoc.handwritten_notes.trim()}".`, 0);
  }
  for (const alb of matchedAlbaranes) {
    if (alb.document.handwritten_notes?.trim()) {
      push("handwritten_issue", "high", `Incidencia manuscrita en albarán ${alb.document.doc_number ?? alb.document.id}: "${alb.document.handwritten_notes.trim()}".`, 0, alb.document.id);
    }
  }

  const totalFinancialImpact = fromCents(alerts.reduce((acc, a) => acc + toCents(a.financial_impact), 0));
  return { matchedAlbaranIds, alerts, totalFinancialImpact };
}
