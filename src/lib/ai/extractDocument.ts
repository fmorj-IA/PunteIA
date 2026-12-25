import { GoogleGenAI } from "@google/genai";
import {
  ExtractedDocumentSchema,
  type ExtractedDocument,
} from "@/types/database";
import { isGeminiConfigured } from "@/lib/supabase/client";

// gemini-helium sustituye al modelo legacy gemini-2.5-flash en @google/genai >= 3.8
const DEFAULT_EXTRACTION_MODEL = "gemini-helium";

const EXTRACTION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "doc_type",
    "supplier_name",
    "supplier_tax_id",
    "doc_number",
    "doc_date",
    "total_amount",
    "has_handwritten_notes",
    "handwritten_notes_summary",
    "lines",
  ],
  properties: {
    doc_type: { type: "string", enum: ["albaran", "factura"] },
    supplier_name: { type: "string" },
    supplier_tax_id: { type: ["string", "null"] },
    doc_number: { type: "string" },
    doc_date: { type: "string", description: "YYYY-MM-DD" },
    total_amount: { type: "number" },
    has_handwritten_notes: { type: "boolean" },
    handwritten_notes_summary: { type: ["string", "null"] },
    lines: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "supplier_sku",
          "description",
          "quantity",
          "unit",
          "unit_price",
          "line_total",
          "referenced_albaran_number",
        ],
        properties: {
          supplier_sku: { type: ["string", "null"] },
          description: { type: "string" },
          quantity: { type: "number" },
          unit: { type: "string" },
          unit_price: { type: ["number", "null"] },
          line_total: { type: ["number", "null"] },
          referenced_albaran_number: { type: ["string", "null"] },
        },
      },
    },
  },
} as const;

const SYSTEM_PROMPT =
  "Extrae datos exactos de este albarán o factura española. " +
  "Detecta tachones o anotaciones manuscritas (faltas, roturas, cantidades corregidas). " +
  "Usa formato YYYY-MM-DD para doc_date y números decimales con punto. " +
  "Si una línea de factura referencia un número de albarán, inclúyelo en referenced_albaran_number.";

export interface ExtractDocumentInput {
  base64Data: string;
  mimeType: string;
}

export async function extractDocumentWithAI(
  input: ExtractDocumentInput
): Promise<ExtractedDocument> {
  if (!isGeminiConfigured()) {
    throw new Error(
      "GEMINI_API_KEY no configurada. Activa el Modo Demo o define la clave en .env.local."
    );
  }

  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = process.env.GEMINI_EXTRACTION_MODEL || DEFAULT_EXTRACTION_MODEL;
  const isPdf = input.mimeType === "application/pdf";

  const mediaBlock = isPdf
    ? { type: "document" as const, mime_type: input.mimeType, data: input.base64Data }
    : { type: "image" as const, mime_type: input.mimeType, data: input.base64Data };

  const interaction = await client.interactions.create({
    model,
    system_instruction: SYSTEM_PROMPT,
    input: [
      mediaBlock,
      { type: "text", text: "Extrae la cabecera, líneas y anotaciones manuscritas en JSON." },
    ],
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: EXTRACTION_JSON_SCHEMA,
    },
  });

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error("La IA no devolvió contenido estructurado para el documento.");
  }

  const parsedJson: unknown = JSON.parse(rawText);
  return ExtractedDocumentSchema.parse(parsedJson);
}
