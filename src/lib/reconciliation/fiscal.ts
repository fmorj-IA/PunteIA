import type { DocType, TaxBreakdownRow } from "../../types/database.ts";

export const MATH_TOLERANCE_CENTS = 5;

export interface LineMathMismatch {
  lineId: string | null;
  description: string;
  expectedTotal: number;
  actualTotal: number;
  delta: number;
}

export interface HeaderMathMismatch {
  expectedTotal: number;
  actualTotal: number;
  delta: number;
  reason: "base_mismatch" | "grand_total_mismatch";
  message: string;
}

export interface FiscalMathLineInput {
  id?: string;
  description: string;
  quantity: number;
  unit_price: number | null;
  discount_pct?: number | null;
  line_total: number | null;
}

export interface FiscalMathInput {
  doc_type: DocType;
  total_amount: number | null;
  tax_breakdown?: TaxBreakdownRow[];
  global_discount_amount?: number | null;
  shipping_or_charges_amount?: number | null;
  withholding_amount?: number | null;
  lines: FiscalMathLineInput[];
}

export interface FiscalMathReport {
  isBalanced: boolean;
  lineMismatches: LineMathMismatch[];
  headerMismatch: HeaderMathMismatch | null;
  computedNetBase: number;
  computedGrandTotal: number;
}

const UNIT_SYNONYMS: Record<string, string> = {
  ud: "ud",
  uds: "ud",
  u: "ud",
  un: "ud",
  unid: "ud",
  unidad: "ud",
  unidades: "ud",
  pza: "ud",
  pzas: "ud",
  pieza: "ud",
  piezas: "ud",
  ea: "ud",
  unit: "ud",
  units: "ud",
  cj: "caja",
  cjs: "caja",
  caja: "caja",
  cajas: "caja",
  box: "caja",
  boxes: "caja",
  kg: "kg",
  kgs: "kg",
  kilo: "kg",
  kilos: "kg",
  kilogramo: "kg",
  kilogramos: "kg",
  g: "g",
  gr: "g",
  grs: "g",
  gramo: "g",
  gramos: "g",
  l: "l",
  lt: "l",
  lts: "l",
  litro: "l",
  litros: "l",
  ml: "ml",
  mililitro: "ml",
  mililitros: "ml",
  saco: "saco",
  sacos: "saco",
  bot: "botella",
  botella: "botella",
  botellas: "botella",
  pk: "pack",
  pks: "pack",
  pack: "pack",
  packs: "pack",
  paquete: "pack",
  paquetes: "pack",
  palet: "palet",
  palets: "palet",
  pallet: "palet",
  pallets: "palet",
  bandeja: "bandeja",
  bandejas: "bandeja",
  lata: "lata",
  latas: "lata",
};

export function toCents(value: number): number {
  return Math.round(value * 100);
}

export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function normalizeTaxId(value: string | null | undefined): string {
  return (value ?? "").replace(/[^a-zA-Z0-9]+/g, "").toUpperCase();
}

export function normalizeDocNumber(value: string | null | undefined): string {
  return (value ?? "").replace(/[^a-zA-Z0-9]+/g, "").toUpperCase();
}

export function normalizeUnit(value: string | null | undefined): string {
  const cleaned = (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
  if (!cleaned) return "ud";
  return UNIT_SYNONYMS[cleaned] ?? cleaned;
}

export function computeExpectedLineTotal(line: {
  quantity: number;
  unit_price: number | null;
  discount_pct?: number | null;
}): number | null {
  if (line.unit_price === null || !Number.isFinite(line.unit_price)) return null;
  const discount = line.discount_pct ?? 0;
  const factor = Number.isFinite(discount) ? 1 - discount / 100 : 1;
  return fromCents(toCents(line.quantity * line.unit_price * factor));
}

export function validateFiscalMath(input: FiscalMathInput): FiscalMathReport {
  const lineMismatches: LineMathMismatch[] = [];

  for (const line of input.lines) {
    if (line.unit_price === null || line.line_total === null) continue;
    const expected = computeExpectedLineTotal(line);
    if (expected === null) continue;
    const diffCents = toCents(line.line_total) - toCents(expected);
    if (Math.abs(diffCents) > MATH_TOLERANCE_CENTS) {
      lineMismatches.push({
        lineId: line.id ?? null,
        description: line.description,
        expectedTotal: expected,
        actualTotal: fromCents(toCents(line.line_total)),
        delta: fromCents(diffCents),
      });
    }
  }

  const linesSumCents = input.lines.reduce(
    (sum, l) => sum + toCents(l.line_total ?? 0),
    0
  );
  const globalDiscountCents = toCents(Math.abs(input.global_discount_amount ?? 0));
  const chargesCents = toCents(input.shipping_or_charges_amount ?? 0);
  const withholdingCents = toCents(Math.abs(input.withholding_amount ?? 0));
  const computedNetBaseCents = linesSumCents - globalDiscountCents + chargesCents;

  const hasTaxBreakdown = Boolean(input.tax_breakdown && input.tax_breakdown.length > 0);
  let computedGrandTotalCents = computedNetBaseCents - withholdingCents;
  let headerMismatch: HeaderMathMismatch | null = null;

  const canCheckHeader =
    input.doc_type === "factura" &&
    input.total_amount !== null &&
    input.lines.length > 0 &&
    input.lines.some((l) => l.line_total !== null);

  if (canCheckHeader && input.total_amount !== null) {
    const actualTotalCents = toCents(input.total_amount);

    if (hasTaxBreakdown && input.tax_breakdown) {
      const breakdownBaseCents = input.tax_breakdown.reduce(
        (sum, r) => sum + toCents(r.taxable_base),
        0
      );
      const taxSumCents = input.tax_breakdown.reduce(
        (sum, r) => sum + toCents(r.tax_amount),
        0
      );
      const recargoSumCents = input.tax_breakdown.reduce(
        (sum, r) => sum + toCents(r.recargo_amount ?? 0),
        0
      );
      computedGrandTotalCents =
        breakdownBaseCents + taxSumCents + recargoSumCents - withholdingCents;

      const baseDiffCents = breakdownBaseCents - computedNetBaseCents;
      const grandDiffCents = actualTotalCents - computedGrandTotalCents;

      if (Math.abs(grandDiffCents) > MATH_TOLERANCE_CENTS) {
        headerMismatch = {
          expectedTotal: fromCents(computedGrandTotalCents),
          actualTotal: fromCents(actualTotalCents),
          delta: fromCents(grandDiffCents),
          reason: "grand_total_mismatch",
          message: `Descuadre total factura: bases+impuestos-IRPF suman ${fromCents(computedGrandTotalCents).toFixed(2)} € frente a ${fromCents(actualTotalCents).toFixed(2)} € en cabecera.`,
        };
      } else if (Math.abs(baseDiffCents) > MATH_TOLERANCE_CENTS) {
        headerMismatch = {
          expectedTotal: fromCents(computedNetBaseCents),
          actualTotal: fromCents(breakdownBaseCents),
          delta: fromCents(baseDiffCents),
          reason: "base_mismatch",
          message: `Descuadre de base imponible: líneas netas suman ${fromCents(computedNetBaseCents).toFixed(2)} € frente a ${fromCents(breakdownBaseCents).toFixed(2)} € en cuadro de IVA.`,
        };
      }
    } else {
      const grandDiffCents = actualTotalCents - computedGrandTotalCents;
      if (Math.abs(grandDiffCents) > MATH_TOLERANCE_CENTS) {
        headerMismatch = {
          expectedTotal: fromCents(computedGrandTotalCents),
          actualTotal: fromCents(actualTotalCents),
          delta: fromCents(grandDiffCents),
          reason: "grand_total_mismatch",
          message: `Descuadre cabecera factura: líneas netas suman ${fromCents(computedGrandTotalCents).toFixed(2)} € frente a ${fromCents(actualTotalCents).toFixed(2)} € en total.`,
        };
      }
    }
  }

  return {
    isBalanced: lineMismatches.length === 0 && headerMismatch === null,
    lineMismatches,
    headerMismatch,
    computedNetBase: fromCents(computedNetBaseCents),
    computedGrandTotal: fromCents(computedGrandTotalCents),
  };
}
