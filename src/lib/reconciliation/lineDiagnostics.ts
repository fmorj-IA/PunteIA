import type { DocumentLine, DocumentWithRelations } from "../../types/database.ts";
import {
  lineMatchKey,
  PRICE_HIKE_THRESHOLD,
  roundEuro,
  type HistoricalPriceEntry,
} from "./engine.ts";

export interface LineDiagnostic {
  lineId: string;
  expectedQty: number | null;
  expectedUnitPrice: number | null;
  hasQtyMismatch: boolean;
  hasPriceHike: boolean;
  hasMathMismatch: boolean;
}

export function computeLineDiagnostics(params: {
  document: DocumentWithRelations;
  lines: DocumentLine[];
  matchedAlbaranes: DocumentWithRelations[];
  historicalPrices: HistoricalPriceEntry[];
}): Record<string, LineDiagnostic> {
  const { document: doc, lines, matchedAlbaranes, historicalPrices } = params;
  const result: Record<string, LineDiagnostic> = {};

  const albaranQtyByKey = new Map<string, number>();
  for (const alb of matchedAlbaranes) {
    for (const line of alb.lines) {
      const key = lineMatchKey(line);
      albaranQtyByKey.set(key, (albaranQtyByKey.get(key) ?? 0) + line.quantity);
    }
  }

  for (const line of lines) {
    const key = lineMatchKey(line);
    const expectedQty =
      doc.doc_type === "factura" && albaranQtyByKey.has(key)
        ? (albaranQtyByKey.get(key) ?? null)
        : null;

    const latestHistory = historicalPrices
      .filter(
        (h) =>
          h.supplier_id === doc.supplier_id &&
          lineMatchKey(h) === key &&
          h.unit_price > 0
      )
      .sort((a, b) => b.doc_date.localeCompare(a.doc_date))[0];

    const expectedUnitPrice = latestHistory ? latestHistory.unit_price : null;

    const hasQtyMismatch =
      expectedQty !== null && Math.abs(line.quantity - expectedQty) > 0.001;

    const hasPriceHike =
      doc.doc_type === "factura" &&
      expectedUnitPrice !== null &&
      line.unit_price !== null &&
      (line.unit_price - expectedUnitPrice) / expectedUnitPrice >
        PRICE_HIKE_THRESHOLD;

    const hasMathMismatch =
      line.unit_price !== null &&
      line.line_total !== null &&
      Math.abs(roundEuro(line.quantity * line.unit_price) - line.line_total) > 0.05;

    result[line.id] = {
      lineId: line.id,
      expectedQty,
      expectedUnitPrice,
      hasQtyMismatch,
      hasPriceHike,
      hasMathMismatch,
    };
  }

  return result;
}
