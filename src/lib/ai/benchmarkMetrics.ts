import type { DocType } from "../../types/database.ts";

export const GO_NO_GO_THRESHOLDS = {
  pdfArithmeticPassRate: 0.85,
  pdfFieldAccuracy: 0.95,
  photoFieldAccuracy: 0.85,
  handwrittenRecall: 0.95,
} as const;

export interface GroundTruthLine {
  quantity: number;
  unit_price: number | null;
}

export interface GroundTruthEntry {
  has_handwritten_notes?: boolean;
  lines?: GroundTruthLine[];
}

export interface BenchmarkFileOutcome {
  fileName: string;
  mimeType: string;
  ok: boolean;
  docType?: DocType;
  modelUsed?: string;
  retried?: boolean;
  mathBalanced?: boolean;
  latencyMs?: number;
  hasHandwrittenNotes?: boolean;
  lines?: GroundTruthLine[];
  error?: string;
}

export interface BenchmarkSummary {
  totalFiles: number;
  succeeded: number;
  failed: number;
  retriedCount: number;
  avgLatencyMs: number;
  pdfInvoicesCount: number;
  pdfArithmeticPassRate: number | null;
  pdfFieldAccuracy: number | null;
  photoFieldAccuracy: number | null;
  handwrittenRecall: number | null;
  failedCriteria: string[];
  goNoGo: "GO" | "NO_GO" | "INSUFFICIENT_GROUND_TRUTH";
}

function roundRatio(num: number, den: number): number | null {
  if (den <= 0) return null;
  return Math.round((num / den) * 10000) / 10000;
}

function numbersClose(a: number | null, b: number | null): boolean {
  if (a === null && b === null) return true;
  if (a === null || b === null) return false;
  return Math.abs(a - b) <= 0.01;
}

export function evaluateBenchmarkRun(
  items: BenchmarkFileOutcome[],
  groundTruth?: Record<string, GroundTruthEntry>
): BenchmarkSummary {
  const succeededItems = items.filter((i) => i.ok);
  const failed = items.length - succeededItems.length;
  const retriedCount = succeededItems.filter((i) => i.retried).length;
  const totalLatency = succeededItems.reduce((s, i) => s + (i.latencyMs ?? 0), 0);
  const avgLatencyMs =
    succeededItems.length > 0 ? Math.round(totalLatency / succeededItems.length) : 0;

  const pdfInvoices = succeededItems.filter(
    (i) => i.mimeType === "application/pdf" && i.docType === "factura"
  );
  const pdfBalanced = pdfInvoices.filter((i) => i.mathBalanced).length;
  const pdfArithmeticPassRate = roundRatio(pdfBalanced, pdfInvoices.length);

  let pdfFieldHits = 0;
  let pdfFieldTotal = 0;
  let photoFieldHits = 0;
  let photoFieldTotal = 0;
  let hwTp = 0;
  let hwFn = 0;

  if (groundTruth) {
    for (const item of succeededItems) {
      const truth = groundTruth[item.fileName];
      if (!truth) continue;

      if (truth.has_handwritten_notes === true) {
        if (item.hasHandwrittenNotes) hwTp += 1;
        else hwFn += 1;
      }

      if (truth.lines && truth.lines.length > 0) {
        const extractedLines = item.lines ?? [];
        for (let idx = 0; idx < truth.lines.length; idx += 1) {
          const expected = truth.lines[idx];
          const actual = extractedLines[idx];
          const qtyOk = Boolean(actual && numbersClose(actual.quantity, expected.quantity));
          const priceOk =
            expected.unit_price === null
              ? true
              : Boolean(actual && numbersClose(actual.unit_price, expected.unit_price));

          const checks = expected.unit_price === null ? 1 : 2;
          const hits = (qtyOk ? 1 : 0) + (expected.unit_price === null ? 0 : priceOk ? 1 : 0);

          if (item.mimeType === "application/pdf") {
            pdfFieldHits += hits;
            pdfFieldTotal += checks;
          } else {
            photoFieldHits += hits;
            photoFieldTotal += checks;
          }
        }
      }
    }
  }

  const pdfFieldAccuracy = roundRatio(pdfFieldHits, pdfFieldTotal);
  const photoFieldAccuracy = roundRatio(photoFieldHits, photoFieldTotal);
  const handwrittenRecall = roundRatio(hwTp, hwTp + hwFn);

  const failedCriteria: string[] = [];
  if (
    pdfArithmeticPassRate !== null &&
    pdfArithmeticPassRate < GO_NO_GO_THRESHOLDS.pdfArithmeticPassRate
  ) {
    failedCriteria.push(
      `pdfArithmeticPassRate (${(pdfArithmeticPassRate * 100).toFixed(1)}% < ${GO_NO_GO_THRESHOLDS.pdfArithmeticPassRate * 100}%)`
    );
  }
  if (
    pdfFieldAccuracy !== null &&
    pdfFieldAccuracy < GO_NO_GO_THRESHOLDS.pdfFieldAccuracy
  ) {
    failedCriteria.push(
      `pdfFieldAccuracy (${(pdfFieldAccuracy * 100).toFixed(1)}% < ${GO_NO_GO_THRESHOLDS.pdfFieldAccuracy * 100}%)`
    );
  }
  if (
    photoFieldAccuracy !== null &&
    photoFieldAccuracy < GO_NO_GO_THRESHOLDS.photoFieldAccuracy
  ) {
    failedCriteria.push(
      `photoFieldAccuracy (${(photoFieldAccuracy * 100).toFixed(1)}% < ${GO_NO_GO_THRESHOLDS.photoFieldAccuracy * 100}%)`
    );
  }
  if (
    handwrittenRecall !== null &&
    handwrittenRecall < GO_NO_GO_THRESHOLDS.handwrittenRecall
  ) {
    failedCriteria.push(
      `handwrittenRecall (${(handwrittenRecall * 100).toFixed(1)}% < ${GO_NO_GO_THRESHOLDS.handwrittenRecall * 100}%)`
    );
  }

  const hasAllGroundTruthMetrics =
    pdfFieldAccuracy !== null &&
    photoFieldAccuracy !== null &&
    handwrittenRecall !== null;

  let goNoGo: BenchmarkSummary["goNoGo"] = "INSUFFICIENT_GROUND_TRUTH";
  if (failedCriteria.length > 0) {
    goNoGo = "NO_GO";
  } else if (groundTruth && hasAllGroundTruthMetrics) {
    goNoGo = "GO";
  }

  return {
    totalFiles: items.length,
    succeeded: succeededItems.length,
    failed,
    retriedCount,
    avgLatencyMs,
    pdfInvoicesCount: pdfInvoices.length,
    pdfArithmeticPassRate,
    pdfFieldAccuracy,
    photoFieldAccuracy,
    handwrittenRecall,
    failedCriteria,
    goNoGo,
  };
}
