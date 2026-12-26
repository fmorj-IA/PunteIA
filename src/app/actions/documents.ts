"use server";

import { revalidatePath } from "next/cache";
import { computeSha256 } from "@/lib/files/hash";
import { extractDocumentWithAI } from "@/lib/ai/extractDocument";
import { resolveExtractionForUpload } from "@/lib/ai/uploadPolicy";
import { isGeminiConfigured } from "@/lib/supabase/client";
import {
  createDocumentFromExtraction,
  findDocumentByHash,
  updateDocumentLinesAndStatus,
} from "@/lib/demoStore";
import type {
  DocumentLine,
  DocumentStatus,
  ExtractedDocument,
} from "@/types/database";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export interface UploadActionResult {
  ok: boolean;
  documentId?: string;
  duplicateOf?: {
    id: string;
    docNumber: string | null;
    supplierName: string;
  };
  mode?: "ai" | "demo";
  error?: string;
}

function buildDemoExtraction(fileName: string): ExtractedDocument {
  const lower = fileName.toLowerCase();
  const isAlbaran = lower.includes("alb");
  const today = new Date().toISOString().slice(0, 10);
  const suffix = String(Date.now()).slice(-4);

  if (isAlbaran) {
    return {
      doc_type: "albaran",
      supplier_name: "Distribuciones López S.L.",
      supplier_tax_id: "B84512903",
      doc_number: `ALB-2026-${suffix}`,
      doc_date: today,
      total_amount: 171.0,
      is_credit_note: false,
      tax_breakdown: [],
      global_discount_amount: null,
      shipping_or_charges_amount: null,
      withholding_amount: null,
      has_handwritten_notes: true,
      handwritten_notes_summary: "Revisar 1 caja golpeada en recepción",
      lines: [
        {
          supplier_sku: "ACE-5L",
          description: "Aceite de Oliva Virgen Extra 5L",
          ordered_qty: 6,
          received_qty: 6,
          quantity: 6,
          unit: "caja",
          unit_price: 28.5,
          discount_pct: null,
          line_total: 171.0,
          referenced_albaran_number: null,
          is_ambiguous: false,
        },
      ],
    };
  }

  return {
    doc_type: "factura",
    supplier_name: "Distribuciones López S.L.",
    supplier_tax_id: "B84512903",
    doc_number: `FAC-2026-${suffix}`,
    doc_date: today,
    total_amount: 447.0,
    is_credit_note: false,
    tax_breakdown: [],
    global_discount_amount: null,
    shipping_or_charges_amount: null,
    withholding_amount: null,
    has_handwritten_notes: false,
    handwritten_notes_summary: null,
    lines: [
      {
        supplier_sku: "ACE-5L",
        description: "Aceite de Oliva Virgen Extra 5L",
        ordered_qty: null,
        received_qty: null,
        quantity: 10,
        unit: "caja",
        unit_price: 28.5,
        discount_pct: null,
        line_total: 285.0,
        referenced_albaran_number: "ALB-2026-101",
        is_ambiguous: false,
      },
      {
        supplier_sku: "HAR-25K",
        description: "Harina de Fuerza Panadera 25kg",
        ordered_qty: null,
        received_qty: null,
        quantity: 6,
        unit: "saco",
        unit_price: 27.0,
        discount_pct: null,
        line_total: 162.0,
        referenced_albaran_number: "ALB-2026-101",
        is_ambiguous: false,
      },
    ],
  };
}

export async function uploadDocumentAction(
  formData: FormData
): Promise<UploadActionResult> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Selecciona un archivo PDF o imagen válido." };
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      error: "Formato no soportado. Usa PDF, JPG, PNG o WEBP.",
    };
  }

  const buffer = await file.arrayBuffer();
  const fileHash = await computeSha256(buffer);

  // Capa 1 (pre-IA): bloqueo inmediato por hash SHA-256
  const existing = findDocumentByHash(fileHash);
  if (existing) {
    return {
      ok: false,
      duplicateOf: {
        id: existing.id,
        docNumber: existing.doc_number,
        supplierName: existing.supplier?.name ?? "Proveedor",
      },
      error: "Archivo duplicado detectado por SHA-256. No se han consumido tokens de IA.",
    };
  }

  const base64 = Buffer.from(buffer).toString("base64");
  const resolution = await resolveExtractionForUpload({
    aiConfigured: isGeminiConfigured(),
    fileName: file.name,
    runAi: () =>
      extractDocumentWithAI({
        base64Data: base64,
        mimeType: file.type,
      }),
    buildDemo: buildDemoExtraction,
  });

  if (!resolution.ok) {
    return { ok: false, error: resolution.error };
  }

  const previewUrl = file.type.startsWith("image/")
    ? `data:${file.type};base64,${base64}`
    : "/demo/factura-recapitulativa.svg";

  const created = createDocumentFromExtraction({
    extracted: resolution.extracted,
    fileHash,
    fileUrl: previewUrl,
  });

  revalidatePath("/dashboard");
  revalidatePath("/export");
  return { ok: true, documentId: created.id, mode: resolution.mode };
}

export async function saveDocumentLinesAction(
  id: string,
  lines: DocumentLine[],
  totalAmount?: number | null
): Promise<{ ok: boolean; error?: string }> {
  const updated = updateDocumentLinesAndStatus({ id, lines, totalAmount });
  if (!updated) {
    return { ok: false, error: "Documento no encontrado." };
  }
  revalidatePath("/dashboard");
  revalidatePath(`/review/${id}`);
  revalidatePath("/export");
  return { ok: true };
}

export async function updateDocumentStatusAction(
  id: string,
  status: DocumentStatus
): Promise<{ ok: boolean; error?: string }> {
  const updated = updateDocumentLinesAndStatus({ id, status });
  if (!updated) {
    return { ok: false, error: "Documento no encontrado." };
  }
  revalidatePath("/dashboard");
  revalidatePath(`/review/${id}`);
  revalidatePath("/export");
  return { ok: true };
}
