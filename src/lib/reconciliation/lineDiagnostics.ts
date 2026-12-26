import type { DocumentLine, DocumentWithRelations } from "../../types/database.ts";
import {
  PRICE_HIKE_THRESHOLD,
  type HistoricalPriceEntry,
} from "./engine.ts";
import { computeExpectedLineTotal, MATH_TOLERANCE_CENTS, toCents } from "./fiscal.ts";
import {
  compareInvoiceLinesAgainstAlbaranes,
  normalizeText,
} from "./matcher.ts";

export interface LineDiagnostic {
  lineId: string;
  expectedQty: number | null;
  expectedUnitPrice: number | null;
  hasQtyMismatch: boolean;
  hasPriceHike: boolean;
  hasMathMismatch: boolean;
  hasUnmatchedLine: boolean;
  hasUnitMismatch: boolean;
}

export function computeLineDiagnostics(params: {
  document: DocumentWithRelations;
  lines: DocumentLine[];
  matchedAlbaranes: DocumentWithRelations[];
  historicalPrices: HistoricalPriceEntry[];
}): Record<string, LineDiagnostic> {
  const { document: doc, lines, matchedAlbaranes, historicalPrices } = params;
  const result: Record<string, LineDiagnostic> = {};

  const outcomeByLineId = new Map<
    string,
    {
      expectedQty: number | null;
      hasQtyMismatch: boolean;
      hasUnmatchedLine: boolean;
      hasUnitMismatch: boolean;
    }
  >();

  if (doc.doc_type === "factura" && matchedAlbaranes.length > 0) {
    const groups = compareInvoiceLinesAgainstAlbaranes(
      { document: doc, lines },
      matchedAlbaranes.map((alb) => ({ document: alb, lines: alb.lines }))
    );
    for (const g of groups) {
      const hasQtyMismatch =
        !g.unmatched &&
        !g.unitMismatch &&
        Math.abs(g.invoicedQty - g.receivedQty) > 0.001;
      for (const invLine of g.invoiceLines) {
        outcomeByLineId.set(invLine.id, {
          expectedQty:
            !g.unmatched && !g.unitMismatch && g.invoiceLines.length === 1
              ? g.receivedQty
              : null,
          hasQtyMismatch,
          hasUnmatchedLine: g.unmatched,
          hasUnitMismatch: g.unitMismatch,
        });
      }
    }
  }

  for (const line of lines) {
    const sku = normalizeText(line.supplier_sku);
    const desc = normalizeText(line.description);
    const sortedHistory = historicalPrices
      .filter((h) => h.supplier_id === doc.supplier_id && h.unit_price > 0)
      .sort((a, b) => b.doc_date.localeCompare(a.doc_date));

    const latestHistory =
      (sku && sortedHistory.find((h) => normalizeText(h.supplier_sku) === sku)) ||
      (desc && sortedHistory.find((h) => normalizeText(h.description) === desc)) ||
      undefined;

    const expectedUnitPrice = latestHistory ? latestHistory.unit_price : null;
    const matchedOutcome = outcomeByLineId.get(line.id);

    const hasPriceHike =
      doc.doc_type === "factura" &&
      expectedUnitPrice !== null &&
      line.unit_price !== null &&
      (line.unit_price - expectedUnitPrice) / expectedUnitPrice >
        PRICE_HIKE_THRESHOLD;

    const expectedTotal = computeExpectedLineTotal(line);
    const hasMathMismatch =
      expectedTotal !== null &&
      line.line_total !== null &&
      Math.abs(toCents(expectedTotal) - toCents(line.line_total)) > MATH_TOLERANCE_CENTS;

    result[line.id] = {
      lineId: line.id,
      expectedQty: matchedOutcome?.expectedQty ?? null,
      expectedUnitPrice,
      hasQtyMismatch: matchedOutcome?.hasQtyMismatch ?? false,
      hasPriceHike,
      hasMathMismatch,
      hasUnmatchedLine: matchedOutcome?.hasUnmatchedLine ?? false,
      hasUnitMismatch: matchedOutcome?.hasUnitMismatch ?? false,
    };
  }

  return result;
}
