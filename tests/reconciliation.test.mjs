import test from "node:test";
import assert from "node:assert/strict";
import { computeSha256 } from "../src/lib/files/hash.ts";
import { reconcileInvoice } from "../src/lib/reconciliation/engine.ts";
import { computeLineDiagnostics } from "../src/lib/reconciliation/lineDiagnostics.ts";

function mkDoc(overrides = {}) {
  return {
    id: "doc-1",
    user_id: "u1",
    supplier_id: "sup-1",
    supplier_tax_id: "B84512903",
    doc_type: "factura",
    doc_number: "FAC-2026-100",
    doc_date: "2026-12-20",
    total_amount: 100,
    is_credit_note: false,
    matched_invoice_id: null,
    file_url: "/demo/doc.svg",
    file_hash: "h-doc",
    status: "needs_review",
    raw_ai_json: null,
    handwritten_notes: null,
    created_at: "2026-12-20T10:00:00Z",
    ...overrides,
  };
}

function mkLine(overrides = {}) {
  return {
    id: "line-1",
    document_id: "doc-1",
    supplier_sku: "ACE-5L",
    description: "Aceite de Oliva Virgen Extra 5L",
    quantity: 1,
    unit: "caja",
    unit_price: 25,
    line_total: 25,
    referenced_albaran_number: null,
    ...overrides,
  };
}

test("computeSha256 devuelve hash determinista de 64 caracteres hex", async () => {
  const bytes = new TextEncoder().encode("PunteIA-factura-001");
  const hash1 = await computeSha256(bytes);
  const hash2 = await computeSha256(bytes);
  assert.equal(hash1.length, 64);
  assert.equal(hash1, hash2);
  assert.match(hash1, /^[a-f0-9]{64}$/);
});

test("reconcileInvoice detecta subida de precio (>2%), discrepancia de cantidad e incidencia manuscrita", () => {
  const albaran1 = {
    document: mkDoc({
      id: "alb-1",
      doc_type: "albaran",
      doc_number: "ALB-2026-101",
      doc_date: "2026-12-10",
      total_amount: 325,
      file_hash: "h1",
      status: "approved",
      handwritten_notes: "Faltan 2 cajas de Aceite 5L",
    }),
    lines: [
      mkLine({ id: "l-a1", document_id: "alb-1", quantity: 8, line_total: 200 }),
      mkLine({
        id: "l-a2",
        document_id: "alb-1",
        supplier_sku: "HAR-25K",
        description: "Harina de Fuerza 25kg",
        quantity: 5,
        unit: "saco",
        unit_price: 25,
        line_total: 125,
      }),
    ],
  };

  const invoice = {
    document: mkDoc({ id: "fac-1", doc_number: "FAC-2026-900", total_amount: 385, file_hash: "h2" }),
    lines: [
      mkLine({
        id: "l-f1",
        document_id: "fac-1",
        quantity: 10,
        line_total: 250,
        referenced_albaran_number: "ALB-2026-101",
      }),
      mkLine({
        id: "l-f2",
        document_id: "fac-1",
        supplier_sku: "HAR-25K",
        description: "Harina de Fuerza 25kg",
        quantity: 5,
        unit: "saco",
        unit_price: 27,
        line_total: 135,
        referenced_albaran_number: "ALB-2026-101",
      }),
    ],
  };

  const history = [
    {
      supplier_id: "sup-1",
      supplier_sku: "HAR-25K",
      description: "Harina de Fuerza 25kg",
      unit_price: 25,
      doc_date: "2026-11-15",
    },
  ];

  const result = reconcileInvoice({
    invoice,
    existingDocuments: [albaran1.document],
    candidateAlbaranes: [albaran1],
    historicalPrices: history,
  });

  assert.deepEqual(result.matchedAlbaranIds, ["alb-1"]);
  const types = result.alerts.map((a) => a.alert_type);
  assert.ok(types.includes("qty_mismatch"));
  assert.ok(types.includes("price_hike"));
  assert.ok(types.includes("handwritten_issue"));
  assert.equal(result.totalFinancialImpact, 60);

  const diags = computeLineDiagnostics({
    document: { ...invoice.document, supplier: null, lines: invoice.lines, alerts: [] },
    lines: invoice.lines,
    matchedAlbaranes: [
      { ...albaran1.document, supplier: null, lines: albaran1.lines, alerts: [] },
    ],
    historicalPrices: history,
  });

  assert.equal(diags["l-f1"].hasQtyMismatch, true);
  assert.equal(diags["l-f1"].expectedQty, 8);
  assert.equal(diags["l-f2"].hasPriceHike, true);
  assert.equal(diags["l-f2"].expectedUnitPrice, 25);
});

test("reconcileInvoice detecta descuadre aritmético (math_mismatch) y duplicado lógico", () => {
  const existing = mkDoc({
    id: "fac-old",
    doc_number: "FAC-2026-900",
    total_amount: 390,
    file_hash: "h-old",
    status: "approved",
  });

  const result = reconcileInvoice({
    invoice: {
      document: { ...existing, id: "fac-new", file_hash: "h-new" },
      lines: [
        mkLine({
          id: "l-ocr",
          document_id: "fac-new",
          supplier_sku: "MAN-1",
          description: "Caja Tomate Manuscrita",
          quantity: 4,
          unit_price: 10,
          line_total: 48,
        }),
      ],
    },
    existingDocuments: [existing],
    candidateAlbaranes: [],
    historicalPrices: [],
  });

  assert.ok(result.alerts.some((a) => a.alert_type === "duplicate_doc"));
  assert.ok(result.alerts.some((a) => a.alert_type === "math_mismatch"));
});

test("recapitulativa N:M con mismo SKU en 2 albaranes suma sobrecobro de +2 cajas (50€)", () => {
  const alb1 = {
    document: mkDoc({ id: "alb-101", doc_type: "albaran", doc_number: "ALB-101", total_amount: 125 }),
    lines: [mkLine({ id: "a1", document_id: "alb-101", quantity: 5, line_total: 125 })],
  };
  const alb2 = {
    document: mkDoc({ id: "alb-102", doc_type: "albaran", doc_number: "ALB-102", total_amount: 125 }),
    lines: [mkLine({ id: "a2", document_id: "alb-102", quantity: 5, line_total: 125 })],
  };
  const invoice = {
    document: mkDoc({ id: "fac-recap", doc_number: "FAC-RECAP-1", total_amount: 300 }),
    lines: [
      mkLine({ id: "f1", document_id: "fac-recap", quantity: 6, line_total: 150, referenced_albaran_number: "ALB-101" }),
      mkLine({ id: "f2", document_id: "fac-recap", quantity: 6, line_total: 150, referenced_albaran_number: "ALB-102" }),
    ],
  };

  const result = reconcileInvoice({
    invoice,
    existingDocuments: [alb1.document, alb2.document],
    candidateAlbaranes: [alb1, alb2],
    historicalPrices: [],
  });

  const qtyAlerts = result.alerts.filter((a) => a.alert_type === "qty_mismatch");
  assert.equal(qtyAlerts.length, 2);
  assert.equal(result.totalFinancialImpact, 50);
});

test("fallback SKU -> descripción cruza factura con SKU frente a albarán en papel sin SKU", () => {
  const alb = {
    document: mkDoc({ id: "alb-p", doc_type: "albaran", doc_number: "ALB-201", total_amount: 100 }),
    lines: [mkLine({ id: "ap1", document_id: "alb-p", supplier_sku: null, description: "Aceite Oliva 5L", quantity: 4, line_total: 100 })],
  };
  const invoice = {
    document: mkDoc({ id: "fac-p", doc_number: "FAC-201", total_amount: 125 }),
    lines: [mkLine({ id: "fp1", document_id: "fac-p", supplier_sku: "ACE-5L", description: "Aceite Oliva 5L", quantity: 5, line_total: 125, referenced_albaran_number: "ALB-201" })],
  };

  const result = reconcileInvoice({
    invoice,
    existingDocuments: [alb.document],
    candidateAlbaranes: [alb],
    historicalPrices: [],
  });

  assert.equal(result.alerts.some((a) => a.alert_type === "unmatched_line"), false);
  const qtyAlert = result.alerts.find((a) => a.alert_type === "qty_mismatch");
  assert.ok(qtyAlert);
  assert.equal(qtyAlert.financial_impact, 25);
});

test("alerta unmatched_line en conceptos facturados no presentes en albarán", () => {
  const alb = {
    document: mkDoc({ id: "alb-u", doc_type: "albaran", doc_number: "ALB-301", total_amount: 100 }),
    lines: [mkLine({ id: "au1", document_id: "alb-u", quantity: 4, line_total: 100 })],
  };
  const invoice = {
    document: mkDoc({ id: "fac-u", doc_number: "FAC-301", total_amount: 145 }),
    lines: [
      mkLine({ id: "fu1", document_id: "fac-u", quantity: 4, line_total: 100, referenced_albaran_number: "ALB-301" }),
      mkLine({ id: "fu2", document_id: "fac-u", supplier_sku: "PORTE", description: "Portes urgentes", quantity: 1, unit: "ud", unit_price: 45, line_total: 45, referenced_albaran_number: "ALB-301" }),
    ],
  };

  const result = reconcileInvoice({
    invoice,
    existingDocuments: [alb.document],
    candidateAlbaranes: [alb],
    historicalPrices: [],
  });

  const unmatched = result.alerts.find((a) => a.alert_type === "unmatched_line");
  assert.ok(unmatched);
  assert.equal(unmatched.severity, "high");
  assert.equal(unmatched.financial_impact, 45);
});

test("detecta unit_mismatch cuando difieren unidades y normaliza sinónimos (cjs == caja)", () => {
  const alb = {
    document: mkDoc({ id: "alb-un", doc_type: "albaran", doc_number: "ALB-401", total_amount: 150 }),
    lines: [
      mkLine({ id: "aun1", document_id: "alb-un", quantity: 6, unit: "botella", line_total: 150 }),
      mkLine({ id: "aun2", document_id: "alb-un", supplier_sku: "LEC-6U", description: "Leche 6x1L", quantity: 4, unit: "cjs", unit_price: 6, line_total: 24 }),
    ],
  };
  const invoice = {
    document: mkDoc({ id: "fac-un", doc_number: "FAC-401", total_amount: 174 }),
    lines: [
      mkLine({ id: "fun1", document_id: "fac-un", quantity: 6, unit: "caja", line_total: 150, referenced_albaran_number: "ALB-401" }),
      mkLine({ id: "fun2", document_id: "fac-un", supplier_sku: "LEC-6U", description: "Leche 6x1L", quantity: 4, unit: "caja", unit_price: 6, line_total: 24, referenced_albaran_number: "ALB-401" }),
    ],
  };

  const result = reconcileInvoice({
    invoice,
    existingDocuments: [alb.document],
    candidateAlbaranes: [alb],
    historicalPrices: [],
  });

  const unitAlerts = result.alerts.filter((a) => a.alert_type === "unit_mismatch");
  assert.equal(unitAlerts.length, 1);
  assert.equal(unitAlerts[0].severity, "high");
});

test("detecta duplicate_doc_modified y excluye facturas rectificativas (is_credit_note)", () => {
  const existing = mkDoc({
    id: "fac-orig",
    supplier_tax_id: "B-84.512.903",
    doc_number: "F-2026/010",
    doc_date: "2026-12-01",
    total_amount: 200,
    file_hash: "h-orig",
  });

  const modifiedRes = reconcileInvoice({
    invoice: {
      document: mkDoc({
        id: "fac-mod",
        supplier_tax_id: "B84512903",
        doc_number: "F2026010",
        doc_date: "2026-12-15",
        total_amount: 240,
        file_hash: "h-mod",
      }),
      lines: [],
    },
    existingDocuments: [existing],
    candidateAlbaranes: [],
    historicalPrices: [],
  });
  const modAlert = modifiedRes.alerts.find((a) => a.alert_type === "duplicate_doc_modified");
  assert.ok(modAlert);
  assert.equal(modAlert.financial_impact, 40);

  const creditRes = reconcileInvoice({
    invoice: {
      document: mkDoc({
        id: "fac-rect",
        supplier_tax_id: "B84512903",
        doc_number: "F-2026/010",
        doc_date: "2026-12-18",
        total_amount: -50,
        is_credit_note: true,
        file_hash: "h-rect",
      }),
      lines: [],
    },
    existingDocuments: [existing],
    candidateAlbaranes: [],
    historicalPrices: [],
  });
  assert.equal(creditRes.alerts.some((a) => a.alert_type === "duplicate_doc"), false);
  assert.equal(creditRes.alerts.some((a) => a.alert_type === "duplicate_doc_modified"), false);
});

test("detecta albaran_already_billed en referencia explícita y excluye consumidos en fallback", () => {
  const billedAlb = {
    document: mkDoc({
      id: "alb-billed",
      doc_type: "albaran",
      doc_number: "ALB-501",
      doc_date: "2026-12-10",
      total_amount: 120,
      matched_invoice_id: "fac-previa",
    }),
    lines: [mkLine({ id: "ab1", document_id: "alb-billed", quantity: 4, line_total: 100 })],
  };

  const explicitRes = reconcileInvoice({
    invoice: {
      document: mkDoc({ id: "fac-dup-alb", doc_number: "FAC-502", doc_date: "2026-12-18", total_amount: 100 }),
      lines: [mkLine({ id: "fd1", document_id: "fac-dup-alb", quantity: 4, line_total: 100, referenced_albaran_number: "ALB-501" })],
    },
    existingDocuments: [billedAlb.document],
    candidateAlbaranes: [billedAlb],
    historicalPrices: [],
  });
  assert.ok(explicitRes.alerts.some((a) => a.alert_type === "albaran_already_billed"));

  const fallbackRes = reconcileInvoice({
    invoice: {
      document: mkDoc({ id: "fac-fb", doc_number: "FAC-503", doc_date: "2026-12-18", total_amount: 100 }),
      lines: [mkLine({ id: "ff1", document_id: "fac-fb", quantity: 4, line_total: 100, referenced_albaran_number: null })],
    },
    existingDocuments: [billedAlb.document],
    candidateAlbaranes: [billedAlb],
    historicalPrices: [],
  });
  assert.deepEqual(fallbackRes.matchedAlbaranIds, []);
  assert.ok(fallbackRes.alerts.some((a) => a.alert_type === "missing_albaran"));
});

test("no cruza contra otro albarán si referenced_albaran_number apunta a un albarán ausente", () => {
  const alb101 = {
    document: mkDoc({ id: "alb-101", doc_type: "albaran", doc_number: "ALB-101", total_amount: 125 }),
    lines: [mkLine({ id: "a101", document_id: "alb-101", quantity: 5, line_total: 125 })],
  };
  const invoice = {
    document: mkDoc({ id: "fac-miss", doc_number: "FAC-MISS", total_amount: 250 }),
    lines: [
      mkLine({ id: "fm1", document_id: "fac-miss", quantity: 5, line_total: 125, referenced_albaran_number: "ALB-101" }),
      mkLine({ id: "fm2", document_id: "fac-miss", quantity: 5, line_total: 125, referenced_albaran_number: "ALB-999" }),
    ],
  };

  const result = reconcileInvoice({
    invoice,
    existingDocuments: [alb101.document],
    candidateAlbaranes: [alb101],
    historicalPrices: [],
  });

  const unmatched = result.alerts.filter((a) => a.alert_type === "unmatched_line");
  assert.equal(unmatched.length, 1);
  assert.equal(unmatched[0].financial_impact, 125);
});

test("si todas las referencias de albarán faltan no cae al fallback por ventana de fechas", () => {
  const unrelatedAlb = {
    document: mkDoc({
      id: "alb-unrelated",
      doc_type: "albaran",
      doc_number: "ALB-777",
      doc_date: "2026-12-19",
      total_amount: 125,
    }),
    lines: [mkLine({ id: "au-777", document_id: "alb-unrelated", quantity: 5, line_total: 125 })],
  };
  const invoice = {
    document: mkDoc({ id: "fac-only-miss", doc_number: "FAC-999", doc_date: "2026-12-20", total_amount: 125 }),
    lines: [
      mkLine({ id: "fm-only", document_id: "fac-only-miss", quantity: 5, line_total: 125, referenced_albaran_number: "ALB-999" }),
    ],
  };

  const result = reconcileInvoice({
    invoice,
    existingDocuments: [unrelatedAlb.document],
    candidateAlbaranes: [unrelatedAlb],
    historicalPrices: [],
  });

  assert.deepEqual(result.matchedAlbaranIds, []);
  assert.ok(result.alerts.some((a) => a.alert_type === "missing_albaran"));
});
