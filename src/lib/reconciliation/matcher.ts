import type { DocumentLine, DocumentRecord } from "../../types/database.ts";
import { normalizeDocNumber, normalizeUnit } from "./fiscal.ts";

export interface ReconcilableDocument {
  document: DocumentRecord;
  lines: DocumentLine[];
}

export interface LineComparisonOutcome {
  scopeKey: string;
  canonicalKey: string;
  invoiceLines: DocumentLine[];
  invoicedQty: number;
  receivedQty: number;
  invoicedEur: number;
  avgUnitPrice: number;
  albaranId: string | null;
  invoiceUnit: string;
  albaranUnit: string | null;
  unitMismatch: boolean;
  unmatched: boolean;
}

const DATE_WINDOW_DAYS = 35;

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
  const referencedDocNums = new Set(
    invoice.lines
      .map((l) => normalizeDocNumber(l.referenced_albaran_number))
      .filter(Boolean)
  );
  const sameSupplier = candidateAlbaranes.filter(
    (a) =>
      a.document.doc_type === "albaran" &&
      a.document.supplier_id === invDoc.supplier_id
  );

  if (referencedDocNums.size > 0) {
    // Incluye albaranes ya facturados para que engine.ts pueda emitir albaran_already_billed
    const byRef = sameSupplier.filter((a) =>
      referencedDocNums.has(normalizeDocNumber(a.document.doc_number))
    );
    if (byRef.length > 0) return byRef;
  }

  return sameSupplier.filter((a) => {
    const alreadyBilledElsewhere =
      Boolean(a.document.matched_invoice_id) &&
      a.document.matched_invoice_id !== invDoc.id;
    if (alreadyBilledElsewhere) return false;
    const diff = daysBetween(invDoc.doc_date, a.document.doc_date);
    return diff !== null && diff <= DATE_WINDOW_DAYS;
  });
}

interface AlbaranBucket {
  bySku: Map<string, { qty: number; unit: string; albaranId: string }>;
  byDesc: Map<string, { qty: number; unit: string; albaranId: string }>;
}

function buildBucket(albaranes: ReconcilableDocument[]): AlbaranBucket {
  const bySku = new Map<string, { qty: number; unit: string; albaranId: string }>();
  const byDesc = new Map<string, { qty: number; unit: string; albaranId: string }>();

  for (const alb of albaranes) {
    for (const line of alb.lines) {
      const unit = normalizeUnit(line.unit);
      const sku = normalizeText(line.supplier_sku);
      if (sku) {
        const cur = bySku.get(sku);
        bySku.set(sku, {
          qty: (cur?.qty ?? 0) + line.quantity,
          unit: cur?.unit ?? unit,
          albaranId: alb.document.id,
        });
      }
      const desc = normalizeText(line.description);
      if (desc) {
        const cur = byDesc.get(desc);
        byDesc.set(desc, {
          qty: (cur?.qty ?? 0) + line.quantity,
          unit: cur?.unit ?? unit,
          albaranId: alb.document.id,
        });
      }
    }
  }
  return { bySku, byDesc };
}

function resolveLineMatch(
  line: DocumentLine,
  bucket: AlbaranBucket
): { canonicalKey: string; entry: { qty: number; unit: string; albaranId: string } | null } {
  const sku = normalizeText(line.supplier_sku);
  if (sku && bucket.bySku.has(sku)) {
    return { canonicalKey: `sku:${sku}`, entry: bucket.bySku.get(sku) ?? null };
  }
  const desc = normalizeText(line.description);
  if (desc && bucket.byDesc.has(desc)) {
    return { canonicalKey: `desc:${desc}`, entry: bucket.byDesc.get(desc) ?? null };
  }
  return { canonicalKey: lineMatchKey(line), entry: null };
}

export function compareInvoiceLinesAgainstAlbaranes(
  invoice: ReconcilableDocument,
  matchedAlbaranes: ReconcilableDocument[]
): LineComparisonOutcome[] {
  const albaranByNormNum = new Map<string, ReconcilableDocument>();
  for (const alb of matchedAlbaranes) {
    const key = normalizeDocNumber(alb.document.doc_number);
    if (key) albaranByNormNum.set(key, alb);
  }
  const combinedBucket = buildBucket(matchedAlbaranes);
  const scopedBuckets = new Map<string, AlbaranBucket>();

  const groups = new Map<
    string,
    {
      scopeKey: string;
      canonicalKey: string;
      invoiceLines: DocumentLine[];
      invoicedQty: number;
      invoicedEur: number;
      weightedPriceNum: number;
      entry: { qty: number; unit: string; albaranId: string } | null;
    }
  >();

  const emptyBucket: AlbaranBucket = { bySku: new Map(), byDesc: new Map() };

  for (const invLine of invoice.lines) {
    const refNorm = normalizeDocNumber(invLine.referenced_albaran_number);
    const refAlb = refNorm ? albaranByNormNum.get(refNorm) : undefined;
    const scopeKey = refAlb
      ? `alb:${refNorm}`
      : refNorm
      ? `missing:${refNorm}`
      : "pool:all";

    let bucket = refNorm && !refAlb ? emptyBucket : combinedBucket;
    if (refAlb) {
      let cached = scopedBuckets.get(scopeKey);
      if (!cached) {
        cached = buildBucket([refAlb]);
        scopedBuckets.set(scopeKey, cached);
      }
      bucket = cached;
    }

    const { canonicalKey, entry } = resolveLineMatch(invLine, bucket);
    const groupKey = `${scopeKey}|${canonicalKey}`;
    const lineEur =
      invLine.line_total ?? invLine.quantity * (invLine.unit_price ?? 0);

    const existing = groups.get(groupKey);
    if (existing) {
      existing.invoiceLines.push(invLine);
      existing.invoicedQty += invLine.quantity;
      existing.invoicedEur += lineEur;
      existing.weightedPriceNum += invLine.quantity * (invLine.unit_price ?? 0);
    } else {
      groups.set(groupKey, {
        scopeKey,
        canonicalKey,
        invoiceLines: [invLine],
        invoicedQty: invLine.quantity,
        invoicedEur: lineEur,
        weightedPriceNum: invLine.quantity * (invLine.unit_price ?? 0),
        entry,
      });
    }
  }

  return Array.from(groups.values()).map((g) => {
    const invoiceUnit = normalizeUnit(g.invoiceLines[0]?.unit);
    const albaranUnit = g.entry?.unit ?? null;
    const unmatched = g.entry === null && (g.invoicedQty > 0 || g.invoicedEur > 0);
    const unitMismatch = g.entry !== null && albaranUnit !== invoiceUnit;
    const avgUnitPrice =
      g.invoicedQty > 0
        ? g.weightedPriceNum / g.invoicedQty
        : (g.invoiceLines[0]?.unit_price ?? 0);

    return {
      scopeKey: g.scopeKey,
      canonicalKey: g.canonicalKey,
      invoiceLines: g.invoiceLines,
      invoicedQty: g.invoicedQty,
      receivedQty: g.entry?.qty ?? 0,
      invoicedEur: g.invoicedEur,
      avgUnitPrice,
      albaranId: g.entry?.albaranId ?? null,
      invoiceUnit,
      albaranUnit,
      unitMismatch,
      unmatched,
    };
  });
}
