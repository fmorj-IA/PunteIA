import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
  ExtractedDocumentSchema,
  type ExtractedDocument,
} from "../../types/database.ts";
import { validateFiscalMath } from "../reconciliation/fiscal.ts";
import {
  EXTRACTION_JSON_SCHEMA,
  EXTRACTION_SYSTEM_PROMPT,
  EXTRACTION_USER_PROMPT,
} from "./extractionSchema.ts";

// gemini-helium sustituye a los modelos legacy gemini-2.5-* en @google/genai >= 3.8
export const DEFAULT_EXTRACTION_MODEL = "gemini-helium";
export const DEFAULT_FALLBACK_MODEL = "gemini-4-neon";

export interface AiRuntimeConfig {
  configured: boolean;
  provider: "vertex" | "gemini-api" | "none";
  model: string;
  fallbackModel: string;
  project?: string;
  location?: string;
  apiKey?: string;
}

export interface ExtractDocumentInput {
  base64Data: string;
  mimeType: string;
}

interface GenAiLikeClient {
  interactions: {
    create: (params: Record<string, unknown>) => Promise<{ output_text?: string | null }>;
  };
  models: {
    generateContent: (params: Record<string, unknown>) => Promise<{ text?: string | null }>;
  };
}

export interface ExtractDocumentOptions {
  env?: NodeJS.ProcessEnv;
  model?: string;
  allowFallbackRetry?: boolean;
  clientFactory?: (cfg: AiRuntimeConfig) => GenAiLikeClient;
}

export interface ExtractionDetailedResult {
  extracted: ExtractedDocument;
  modelUsed: string;
  provider: "vertex" | "gemini-api";
  retried: boolean;
  mathBalanced: boolean;
  latencyMs: number;
}

export function getAiRuntimeConfig(
  env: NodeJS.ProcessEnv = process.env
): AiRuntimeConfig {
  const model = env.GEMINI_EXTRACTION_MODEL?.trim() || DEFAULT_EXTRACTION_MODEL;
  const fallbackModel =
    env.GEMINI_FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL;

  const useVertex = env.GOOGLE_GENAI_USE_VERTEXAI?.trim().toLowerCase() === "true";
  const project = env.GOOGLE_CLOUD_PROJECT?.trim();
  if (useVertex && project && !project.includes("tu-proyecto")) {
    return {
      configured: true,
      provider: "vertex",
      project,
      location: env.GOOGLE_CLOUD_LOCATION?.trim() || "europe-west1",
      model,
      fallbackModel,
    };
  }

  const apiKey = env.GEMINI_API_KEY?.trim();
  if (apiKey && !apiKey.includes("tu-gemini")) {
    return {
      configured: true,
      provider: "gemini-api",
      apiKey,
      model,
      fallbackModel,
    };
  }

  return {
    configured: false,
    provider: "none",
    model,
    fallbackModel,
  };
}

export function isAiConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return getAiRuntimeConfig(env).configured;
}

function createDefaultClient(cfg: AiRuntimeConfig): GenAiLikeClient {
  if (cfg.provider === "vertex") {
    return new GoogleGenAI({
      vertexai: true,
      project: cfg.project,
      location: cfg.location,
    }) as unknown as GenAiLikeClient;
  }
  return new GoogleGenAI({ apiKey: cfg.apiKey }) as unknown as GenAiLikeClient;
}

async function runSingleExtraction(params: {
  client: GenAiLikeClient;
  provider: "vertex" | "gemini-api";
  model: string;
  input: ExtractDocumentInput;
}): Promise<ExtractedDocument> {
  const { client, provider, model, input } = params;
  let rawText: string | null | undefined;

  if (provider === "vertex") {
    const response = await client.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType: input.mimeType, data: input.base64Data } },
            { text: EXTRACTION_USER_PROMPT },
          ],
        },
      ],
      config: {
        systemInstruction: EXTRACTION_SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseJsonSchema: EXTRACTION_JSON_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    rawText = response.text;
  } else {
    const isPdf = input.mimeType === "application/pdf";
    const mediaBlock = isPdf
      ? { type: "document", mime_type: input.mimeType, data: input.base64Data }
      : { type: "image", mime_type: input.mimeType, data: input.base64Data };

    const interaction = await client.interactions.create({
      model,
      store: false,
      system_instruction: EXTRACTION_SYSTEM_PROMPT,
      input: [mediaBlock, { type: "text", text: EXTRACTION_USER_PROMPT }],
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: EXTRACTION_JSON_SCHEMA,
      },
    });
    rawText = interaction.output_text;
  }

  if (!rawText) {
    throw new Error("La IA no devolvió contenido estructurado para el documento.");
  }

  const parsedJson: unknown = JSON.parse(rawText);
  return ExtractedDocumentSchema.parse(parsedJson);
}

function mismatchCount(extracted: ExtractedDocument): number {
  const report = validateFiscalMath(extracted);
  return report.lineMismatches.length + (report.headerMismatch ? 1 : 0);
}

export async function extractDocumentDetailed(
  input: ExtractDocumentInput,
  options?: ExtractDocumentOptions
): Promise<ExtractionDetailedResult> {
  const cfg = getAiRuntimeConfig(options?.env);
  if (!cfg.configured || cfg.provider === "none") {
    throw new Error(
      "IA no configurada. Define GEMINI_API_KEY o GOOGLE_GENAI_USE_VERTEXAI=true con GOOGLE_CLOUD_PROJECT en .env.local."
    );
  }

  const client = (options?.clientFactory ?? createDefaultClient)(cfg);
  const primaryModel = options?.model || cfg.model;
  const startedAt = Date.now();

  let extracted = await runSingleExtraction({
    client,
    provider: cfg.provider,
    model: primaryModel,
    input,
  });
  let modelUsed = primaryModel;
  let retried = false;
  let mathReport = validateFiscalMath(extracted);

  const shouldRetry =
    options?.allowFallbackRetry !== false &&
    extracted.doc_type === "factura" &&
    !mathReport.isBalanced &&
    cfg.fallbackModel !== primaryModel;

  if (shouldRetry) {
    retried = true;
    try {
      const retryExtracted = await runSingleExtraction({
        client,
        provider: cfg.provider,
        model: cfg.fallbackModel,
        input,
      });
      const retryMath = validateFiscalMath(retryExtracted);
      const primaryIssues = mismatchCount(extracted);
      const retryIssues = mismatchCount(retryExtracted);

      if (retryMath.isBalanced || retryIssues < primaryIssues) {
        extracted = retryExtracted;
        mathReport = retryMath;
        modelUsed = cfg.fallbackModel;
      }
    } catch {
      // Mantiene la extracción primaria validada si el reintento puntual falla
    }
  }

  return {
    extracted,
    modelUsed,
    provider: cfg.provider,
    retried,
    mathBalanced: mathReport.isBalanced,
    latencyMs: Date.now() - startedAt,
  };
}

export async function extractDocumentWithAI(
  input: ExtractDocumentInput,
  options?: ExtractDocumentOptions
): Promise<ExtractedDocument> {
  const detailed = await extractDocumentDetailed(input, options);
  return detailed.extracted;
}
