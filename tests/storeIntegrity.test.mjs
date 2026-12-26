import test from "node:test";
import assert from "node:assert/strict";
import { resolveExtractionForUpload } from "../src/lib/ai/uploadPolicy.ts";
import {
  applyLinesPatch,
  canAutoApproveInvoice,
} from "../src/lib/reconciliation/approvalPolicy.ts";

function mkInvoice(overrides = {}) {
  return {
    id: "fac-1",
    user_id: "u1",
    supplier_id: "sup-1",
    doc_type: "factura",
    doc_number: "FAC-2026-1",
    doc_date: "2026-12-20",
    total_amount: 121,
    tax_breakdown: [
      {
        rate_pct: 21,
        taxable_base: 100,
        tax_amount: 21,
        recargo_rate_pct: null,
        recargo_amount: null,
      },
    ],
    file_url: "/demo/f.svg",
    file_hash: "h1",
    status: "needs_review",
    raw_ai_json: null,
    handwritten_notes: null,
    created_at: "2026-12-20T10:00:00Z",
    supplier: null,
    alerts: [],
    lines: [
      {
        id: "l1",
        document_id: "fac-1",
        supplier_sku: "ACE-5L",
        description: "Aceite 5L",
        quantity: 4,
        unit: "caja",
        unit_price: 25,
        discount_pct: null,
        line_total: 100,
        referenced_albaran_number: "ALB-1",
      },
    ],
    ...overrides,
  };
}

test("resolveExtractionForUpload nunca cae en demo si IA está configurada y falla", async () => {
  let demoCalled = false;
  const res = await resolveExtractionForUpload({
    aiConfigured: true,
    fileName: "factura-real.pdf",
    runAi: async () => {
      throw new Error("Quota exceeded");
    },
    buildDemo: () => {
      demoCalled = true;
      return { supplier_name: "FAKE" };
    },
  });

  assert.equal(demoCalled, false);
  assert.equal(res.ok, false);
  assert.match(res.error, /Quota exceeded/);
});

test("resolveExtractionForUpload usa demo únicamente cuando IA no está configurada", async () => {
  const res = await resolveExtractionForUpload({
    aiConfigured: false,
    fileName: "factura-demo.pdf",
    runAi: async () => {
      throw new Error("No debe llamarse");
    },
    buildDemo: (name) => ({ doc_type: "factura", supplier_name: name }),
  });

  assert.equal(res.ok, true);
  assert.equal(res.mode, "demo");
  assert.equal(res.extracted.supplier_name, "factura-demo.pdf");
});

test("canAutoApproveInvoice exige 0 alertas, albarán emparejado, total no nulo, sin manuscritos y cuadre fiscal", () => {
  const balanced = mkInvoice();
  assert.equal(canAutoApproveInvoice(balanced, 1), true);
  assert.equal(canAutoApproveInvoice(balanced, 0), false);
  assert.equal(
    canAutoApproveInvoice(mkInvoice({ total_amount: null }), 1),
    false
  );
  assert.equal(
    canAutoApproveInvoice(mkInvoice({ total_amount: 999 }), 1),
    false
  );
  assert.equal(
    canAutoApproveInvoice(mkInvoice({ handwritten_notes: "Revisar caja" }), 1),
    false
  );
  assert.equal(
    canAutoApproveInvoice(
      mkInvoice({
        alerts: [
          {
            id: "a1",
            user_id: "u1",
            invoice_id: "fac-1",
            albaran_id: null,
            alert_type: "price_hike",
            severity: "high",
            message: "Subida",
            financial_impact: 5,
            resolved: false,
            created_at: "2026-12-20T10:00:00Z",
          },
        ],
      }),
      1
    ),
    false
  );
});

test("applyLinesPatch preserva total_amount cabecera salvo corrección explícita", () => {
  const doc = mkInvoice({ total_amount: 121 });
  const patched = applyLinesPatch(doc, [
    {
      ...doc.lines[0],
      quantity: 2,
      unit_price: 20,
      discount_pct: 10,
      line_total: 40,
    },
  ]);
  assert.equal(patched.lines[0].line_total, 36);
  assert.equal(patched.total_amount, 121);

  const patchedExplicit = applyLinesPatch(doc, doc.lines, 610);
  assert.equal(patchedExplicit.total_amount, 610);
});
