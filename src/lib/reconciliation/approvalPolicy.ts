import type { DocumentLine, DocumentWithRelations } from "../../types/database.ts";
import { computeExpectedLineTotal, validateFiscalMath } from "./fiscal.ts";

export function canAutoApproveInvoice(
  doc: DocumentWithRelations,
  matchedAlbaranCount: number
): boolean {
  if (doc.doc_type !== "factura") return false;
  if (doc.alerts.length > 0) return false;
  if (matchedAlbaranCount <= 0) return false;
  if (doc.total_amount === null) return false;
  if (doc.handwritten_notes?.trim()) return false;

  const mathReport = validateFiscalMath({ ...doc, lines: doc.lines });
  return mathReport.isBalanced;
}

export function applyLinesPatch(
  doc: DocumentWithRelations,
  lines: DocumentLine[],
  totalAmount?: number | null
): { lines: DocumentLine[]; total_amount: number | null } {
  const nextLines = lines.map((line) => ({
    ...line,
    line_total: computeExpectedLineTotal(line) ?? line.line_total,
  }));

  // Nunca sobrescribe total_amount con la suma de líneas; solo actualiza si el usuario corrige cabecera explícitamente
  const nextTotal = totalAmount !== undefined ? totalAmount : doc.total_amount;
  return { lines: nextLines, total_amount: nextTotal };
}
