import test from "node:test";
import assert from "node:assert/strict";
import { computeSha256 } from "../src/lib/files/hash.ts";
import { reconcileInvoice } from "../src/lib/reconciliation/engine.ts";
import { computeLineDiagnostics } from "../src/lib/reconciliation/lineDiagnostics.ts";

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
    document: {
      id: "alb-1",
      user_id: "u1",
      supplier_id: "sup-1",
      doc_type: "albaran",
      doc_number: "ALB-2026-101",
      doc_date: "2026-12-10",
      total_amount: 210,
      file_url: "/demo/alb-1.svg",
      file_hash: "h1",
      status: "approved",
      raw_ai_json: null,
      handwritten_notes: "Faltan 2 cajas de Aceite 5L",
      created_at: "2026-12-10T09:00:00Z",
    },
    lines: [
      {
        id: "l-a1",
        document_id: "alb-1",
        supplier_sku: "ACE-5L",
        description: "Aceite de Oliva Virgen Extra 5L",
        quantity: 8,
        unit: "caja",
        unit_price: 25,
        line_total: 200,
        referenced_albaran_number: null,
      },
    ],
  };

  const invoice = {
    document: {
      id: "fac-1",
      user_id: "u1",
      supplier_id: "sup-1",
      doc_type: "factura",
      doc_number: "FAC-2026-900",
      doc_date: "2026-12-20",
      total_amount: 385,
      file_url: "/demo/fac-1.svg",
      file_hash: "h2",
      status: "needs_review",
      raw_ai_json: null,
      handwritten_notes: null,
      created_at: "2026-12-20T10:00:00Z",
    },
    lines: [
      {
        id: "l-f1",
        document_id: "fac-1",
        supplier_sku: "ACE-5L",
        description: "Aceite de Oliva Virgen Extra 5L",
        quantity: 10,
        unit: "caja",
        unit_price: 25,
        line_total: 250,
        referenced_albaran_number: "ALB-2026-101",
      },
      {
        id: "l-f2",
        document_id: "fac-1",
        supplier_sku: "HAR-25K",
        description: "Harina de Fuerza 25kg",
        quantity: 5,
        unit: "saco",
        unit_price: 27,
        line_total: 135,
        referenced_albaran_number: "ALB-2026-101",
      },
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

test("reconcileInvoice detecta descuadre aritmético manuscrito/OCR (math_mismatch) y duplicado lógico", () => {
  const existing = {
    id: "fac-old",
    user_id: "u1",
    supplier_id: "sup-1",
    doc_type: "factura",
    doc_number: "FAC-2026-900",
    doc_date: "2026-12-20",
    total_amount: 390,
    file_url: "/demo/fac-old.svg",
    file_hash: "h-old",
    status: "approved",
    raw_ai_json: null,
    handwritten_notes: null,
    created_at: "2026-12-20T09:00:00Z",
  };

  const result = reconcileInvoice({
    invoice: {
      document: { ...existing, id: "fac-new", file_hash: "h-new" },
      lines: [
        {
          id: "l-ocr",
          document_id: "fac-new",
          supplier_sku: "MAN-1",
          description: "Caja Tomate Manuscrita",
          quantity: 4,
          unit: "caja",
          unit_price: 10,
          line_total: 48, // 4 * 10 = 40 != 48
          referenced_albaran_number: null,
        },
      ],
    },
    existingDocuments: [existing],
    candidateAlbaranes: [],
    historicalPrices: [],
  });

  assert.ok(result.alerts.some((a) => a.alert_type === "duplicate_doc"));
  assert.ok(result.alerts.some((a) => a.alert_type === "math_mismatch"));
});
