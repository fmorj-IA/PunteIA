import test from "node:test";
import assert from "node:assert/strict";
import { ExtractedDocumentSchema } from "../src/types/database.ts";
import {
  computeExpectedLineTotal,
  normalizeDocNumber,
  normalizeTaxId,
  normalizeUnit,
  validateFiscalMath,
} from "../src/lib/reconciliation/fiscal.ts";

test("normalizadores fiscal.ts limpian NIF/CIF/VAT, serie de documento y sinónimos de unidad", () => {
  assert.equal(normalizeTaxId("B-12.345.678"), "B12345678");
  assert.equal(normalizeTaxId("ES-X1234567L"), "ESX1234567L");
  assert.equal(normalizeTaxId("PT 501234567"), "PT501234567");
  assert.equal(normalizeTaxId(null), "");

  assert.equal(normalizeDocNumber("R-2026/004"), "R2026004");
  assert.equal(normalizeDocNumber("F-2026/004"), "F2026004");
  assert.notEqual(
    normalizeDocNumber("R-2026/004"),
    normalizeDocNumber("F-2026/004")
  );

  assert.equal(normalizeUnit("uds."), "ud");
  assert.equal(normalizeUnit("Unidades"), "ud");
  assert.equal(normalizeUnit("cjs"), "caja");
  assert.equal(normalizeUnit("Cajas"), "caja");
  assert.equal(normalizeUnit("kilos"), "kg");
  assert.equal(normalizeUnit("KGS"), "kg");
  assert.equal(normalizeUnit("litros"), "l");
  assert.equal(normalizeUnit("botellas"), "botella");
  assert.equal(normalizeUnit("sacos"), "saco");
});

test("validateFiscalMath cuadra promo 0€, descuento por línea, multi-IVA, RE, IRPF y portes", () => {
  // Línea 1: 10 * 20 € con 10% dto = 180.00 € (IVA 21%)
  // Línea 2: 6+1 sin cargo = 0.00 €
  // Portes: +15.00 €; Dto global pronto pago: -5.00 €
  // Base neta líneas = 180 + 0 - 5 + 15 = 190.00 €
  // Tax breakdown: 100 € @ 21% (IVA 21 + RE 5.2) + 90 € @ 10% (IVA 9) => Bases 190.00 €, IVA 30.00 €, RE 5.20 €
  // IRPF: -10.00 € => Total legal = 190 + 30 + 5.20 - 10 = 215.20 €
  assert.equal(
    computeExpectedLineTotal({ quantity: 10, unit_price: 20, discount_pct: 10 }),
    180
  );
  assert.equal(
    computeExpectedLineTotal({ quantity: 1, unit_price: 0, discount_pct: null }),
    0
  );

  const report = validateFiscalMath({
    doc_type: "factura",
    total_amount: 215.2,
    global_discount_amount: 5,
    shipping_or_charges_amount: 15,
    withholding_amount: 10,
    tax_breakdown: [
      {
        rate_pct: 21,
        taxable_base: 100,
        tax_amount: 21,
        recargo_rate_pct: 5.2,
        recargo_amount: 5.2,
      },
      {
        rate_pct: 10,
        taxable_base: 90,
        tax_amount: 9,
        recargo_rate_pct: null,
        recargo_amount: null,
      },
    ],
    lines: [
      {
        id: "l1",
        description: "Aceite Gourmet",
        quantity: 10,
        unit_price: 20,
        discount_pct: 10,
        line_total: 180,
      },
      {
        id: "l2",
        description: "Aceite Gourmet (6+1 sin cargo)",
        quantity: 1,
        unit_price: 0,
        discount_pct: null,
        line_total: 0,
      },
    ],
  });

  assert.equal(report.isBalanced, true);
  assert.equal(report.lineMismatches.length, 0);
  assert.equal(report.headerMismatch, null);
  assert.equal(report.computedNetBase, 190);
  assert.equal(report.computedGrandTotal, 215.2);
});

test("validateFiscalMath detecta descuadre de línea y descuadre de cabecera", () => {
  const report = validateFiscalMath({
    doc_type: "factura",
    total_amount: 135,
    tax_breakdown: [
      {
        rate_pct: 21,
        taxable_base: 100,
        tax_amount: 21,
        recargo_rate_pct: null,
        recargo_amount: null,
      },
    ],
    lines: [
      {
        id: "l-bad",
        description: "Caja Tomate Manuscrita",
        quantity: 4,
        unit_price: 10,
        line_total: 48,
      },
      {
        id: "l-ok",
        description: "Harina",
        quantity: 2,
        unit_price: 26,
        line_total: 52,
      },
    ],
  });

  assert.equal(report.isBalanced, false);
  assert.equal(report.lineMismatches.length, 1);
  assert.equal(report.lineMismatches[0].lineId, "l-bad");
  assert.ok(report.headerMismatch !== null);
  assert.equal(report.headerMismatch.delta, 14);
});

test("ExtractedDocumentSchema acepta albarán con campos nulos y aplica defaults fiscales", () => {
  const parsed = ExtractedDocumentSchema.parse({
    doc_type: "albaran",
    supplier_name: "Proveedor Papel S.L.",
    supplier_tax_id: null,
    doc_number: null,
    doc_date: null,
    total_amount: null,
    has_handwritten_notes: true,
    handwritten_notes_summary: "10 tachado, recibidas 8",
    lines: [
      {
        supplier_sku: null,
        description: "Aceite 5L",
        quantity: 8,
        unit: "caja",
        unit_price: null,
        line_total: null,
        referenced_albaran_number: null,
      },
    ],
  });

  assert.equal(parsed.is_credit_note, false);
  assert.deepEqual(parsed.tax_breakdown, []);
  assert.equal(parsed.global_discount_amount, null);
  assert.equal(parsed.shipping_or_charges_amount, null);
  assert.equal(parsed.withholding_amount, null);
  assert.equal(parsed.lines[0].ordered_qty, null);
  assert.equal(parsed.lines[0].received_qty, null);
  assert.equal(parsed.lines[0].discount_pct, null);
  assert.equal(parsed.lines[0].is_ambiguous, false);
});
