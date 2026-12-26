import test from "node:test";
import assert from "node:assert/strict";
import {
  extractDocumentDetailed,
  getAiRuntimeConfig,
  isAiConfigured,
} from "../src/lib/ai/extractDocument.ts";

function buildBalancedInvoiceJson(overrides = {}) {
  return JSON.stringify({
    doc_type: "factura",
    supplier_name: "Distribuciones López S.L.",
    supplier_tax_id: "B84512903",
    doc_number: "FAC-2026-001",
    doc_date: "2026-12-20",
    total_amount: 121,
    is_credit_note: false,
    tax_breakdown: [
      {
        rate_pct: 21,
        taxable_base: 100,
        tax_amount: 21,
        recargo_rate_pct: null,
        recargo_amount: null,
      },
    ],
    global_discount_amount: null,
    shipping_or_charges_amount: null,
    withholding_amount: null,
    has_handwritten_notes: false,
    handwritten_notes_summary: null,
    lines: [
      {
        supplier_sku: "ACE-5L",
        description: "Aceite 5L",
        ordered_qty: null,
        received_qty: null,
        quantity: 4,
        unit: "caja",
        unit_price: 25,
        discount_pct: null,
        line_total: 100,
        referenced_albaran_number: "ALB-101",
        is_ambiguous: false,
      },
    ],
    ...overrides,
  });
}

test("getAiRuntimeConfig detecta Gemini API, Vertex AI UE y estado no configurado", () => {
  assert.equal(isAiConfigured({}), false);
  assert.equal(isAiConfigured({ GEMINI_API_KEY: "tu-gemini-api-key" }), false);

  const apiCfg = getAiRuntimeConfig({ GEMINI_API_KEY: "real-key-placeholder" });
  assert.equal(apiCfg.configured, true);
  assert.equal(apiCfg.provider, "gemini-api");
  assert.equal(apiCfg.model, "gemini-helium");
  assert.equal(apiCfg.fallbackModel, "gemini-4-neon");

  const vertexCfg = getAiRuntimeConfig({
    GOOGLE_GENAI_USE_VERTEXAI: "true",
    GOOGLE_CLOUD_PROJECT: "punteia-prod",
  });
  assert.equal(vertexCfg.configured, true);
  assert.equal(vertexCfg.provider, "vertex");
  assert.equal(vertexCfg.project, "punteia-prod");
  assert.equal(vertexCfg.location, "europe-west1");
});

test("Developer API usa interactions.create con store: false y thinking_level: low", async () => {
  const calls = [];
  const res = await extractDocumentDetailed(
    { base64Data: "ZmFrZQ==", mimeType: "application/pdf" },
    {
      env: { GEMINI_API_KEY: "test-key" },
      clientFactory: () => ({
        interactions: {
          create: async (args) => {
            calls.push(args);
            return { output_text: buildBalancedInvoiceJson() };
          },
        },
        models: {
          generateContent: async () => {
            throw new Error("No debe llamarse generateContent en Developer API");
          },
        },
      }),
    }
  );

  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, "gemini-helium");
  assert.equal(calls[0].store, false);
  assert.equal(calls[0].generation_config.thinking_level, "low");
  assert.notEqual(calls[0].generation_config.thinking_level, "minimal");
  assert.ok(calls[0].response_format.schema);
  assert.equal(res.provider, "gemini-api");
  assert.equal(res.retried, false);
  assert.equal(res.mathBalanced, true);
});

test("Vertex AI UE usa models.generateContent con ThinkingLevel.LOW y responseJsonSchema", async () => {
  const calls = [];
  const res = await extractDocumentDetailed(
    { base64Data: "aW1n", mimeType: "image/jpeg" },
    {
      env: {
        GOOGLE_GENAI_USE_VERTEXAI: "true",
        GOOGLE_CLOUD_PROJECT: "punteia-eu",
        GOOGLE_CLOUD_LOCATION: "europe-west1",
      },
      clientFactory: () => ({
        interactions: {
          create: async () => {
            throw new Error("interactions.create no funciona en Vertex AI");
          },
        },
        models: {
          generateContent: async (args) => {
            calls.push(args);
            return { text: buildBalancedInvoiceJson() };
          },
        },
      }),
    }
  );

  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, "gemini-helium");
  assert.equal(calls[0].config.thinkingConfig.thinkingLevel, "LOW");
  assert.equal(calls[0].config.responseMimeType, "application/json");
  assert.ok(calls[0].config.responseJsonSchema);
  assert.equal(calls[0].contents[0].parts[0].inlineData.mimeType, "image/jpeg");
  assert.equal(res.provider, "vertex");
  assert.equal(res.retried, false);
});

test("reintenta exactamente 1 vez con gemini-4-neon cuando la factura no cuadra aritméticamente", async () => {
  const modelsCalled = [];
  const res = await extractDocumentDetailed(
    { base64Data: "ZmFrZQ==", mimeType: "application/pdf" },
    {
      env: { GEMINI_API_KEY: "test-key" },
      clientFactory: () => ({
        interactions: {
          create: async (args) => {
            modelsCalled.push(args.model);
            if (modelsCalled.length === 1) {
              return { output_text: buildBalancedInvoiceJson({ total_amount: 199 }) };
            }
            return { output_text: buildBalancedInvoiceJson({ total_amount: 121 }) };
          },
        },
        models: { generateContent: async () => ({ text: "" }) },
      }),
    }
  );

  assert.deepEqual(modelsCalled, ["gemini-helium", "gemini-4-neon"]);
  assert.equal(res.retried, true);
  assert.equal(res.modelUsed, "gemini-4-neon");
  assert.equal(res.mathBalanced, true);
});

test("lanza Error cuando no hay credenciales o la respuesta está vacía / JSON inválido", async () => {
  await assert.rejects(
    () =>
      extractDocumentDetailed(
        { base64Data: "ZmFrZQ==", mimeType: "application/pdf" },
        { env: {} }
      ),
    /configurada/i
  );

  await assert.rejects(
    () =>
      extractDocumentDetailed(
        { base64Data: "ZmFrZQ==", mimeType: "application/pdf" },
        {
          env: { GEMINI_API_KEY: "test-key" },
          clientFactory: () => ({
            interactions: { create: async () => ({ output_text: "" }) },
            models: { generateContent: async () => ({ text: "" }) },
          }),
        }
      ),
    /estructurado|vac/i
  );

  await assert.rejects(
    () =>
      extractDocumentDetailed(
        { base64Data: "ZmFrZQ==", mimeType: "application/pdf" },
        {
          env: { GEMINI_API_KEY: "test-key" },
          clientFactory: () => ({
            interactions: { create: async () => ({ output_text: "{no-json" }) },
            models: { generateContent: async () => ({ text: "" }) },
          }),
        }
      )
  );
});
