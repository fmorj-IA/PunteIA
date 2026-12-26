import type { ExtractedDocument } from "../../types/database.ts";

export type ResolveExtractionResult =
  | { ok: true; extracted: ExtractedDocument; mode: "ai" | "demo" }
  | { ok: false; error: string };

export async function resolveExtractionForUpload(params: {
  aiConfigured: boolean;
  fileName: string;
  runAi: () => Promise<ExtractedDocument>;
  buildDemo: (fileName: string) => ExtractedDocument;
}): Promise<ResolveExtractionResult> {
  if (!params.aiConfigured) {
    return {
      ok: true,
      extracted: params.buildDemo(params.fileName),
      mode: "demo",
    };
  }

  try {
    const extracted = await params.runAi();
    return { ok: true, extracted, mode: "ai" };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: `Error al extraer el documento con IA: ${message}`,
    };
  }
}
