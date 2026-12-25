import { z } from "zod";

export const DocTypeSchema = z.enum(["albaran", "factura"]);
export type DocType = z.infer<typeof DocTypeSchema>;

export const DocumentStatusSchema = z.enum([
  "processing",
  "needs_review",
  "approved",
  "disputed",
]);
export type DocumentStatus = z.infer<typeof DocumentStatusSchema>;

export const AlertTypeSchema = z.enum([
  "price_hike",
  "qty_mismatch",
  "handwritten_issue",
  "missing_albaran",
  "duplicate_doc",
  "math_mismatch",
]);
export type AlertType = z.infer<typeof AlertTypeSchema>;

export const AlertSeveritySchema = z.enum(["high", "medium", "low"]);
export type AlertSeverity = z.infer<typeof AlertSeveritySchema>;

export const ExtractedLineSchema = z.object({
  supplier_sku: z.string().nullable(),
  description: z.string().min(1),
  quantity: z.number(),
  unit: z.string().default("ud"),
  unit_price: z.number().nullable(),
  line_total: z.number().nullable(),
  referenced_albaran_number: z.string().nullable(),
});
export type ExtractedLine = z.infer<typeof ExtractedLineSchema>;

export const ExtractedDocumentSchema = z.object({
  doc_type: DocTypeSchema,
  supplier_name: z.string().min(1),
  supplier_tax_id: z.string().nullable(),
  doc_number: z.string().min(1),
  doc_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato esperado YYYY-MM-DD"),
  total_amount: z.number(),
  has_handwritten_notes: z.boolean(),
  handwritten_notes_summary: z.string().nullable(),
  lines: z.array(ExtractedLineSchema),
});
export type ExtractedDocument = z.infer<typeof ExtractedDocumentSchema>;

export interface Supplier {
  id: string;
  user_id: string;
  name: string;
  tax_id: string | null;
  created_at: string;
}

export interface DocumentRecord {
  id: string;
  user_id: string;
  supplier_id: string | null;
  doc_type: DocType;
  doc_number: string | null;
  doc_date: string | null;
  total_amount: number | null;
  file_url: string;
  file_hash: string;
  status: DocumentStatus;
  raw_ai_json: ExtractedDocument | null;
  handwritten_notes: string | null;
  created_at: string;
}

export interface DocumentLine {
  id: string;
  document_id: string;
  supplier_sku: string | null;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number | null;
  line_total: number | null;
  referenced_albaran_number: string | null;
}

export interface AlertRecord {
  id: string;
  user_id: string;
  invoice_id: string;
  albaran_id: string | null;
  alert_type: AlertType;
  severity: AlertSeverity;
  message: string;
  financial_impact: number | null;
  resolved: boolean;
  created_at: string;
}

export interface DocumentWithRelations extends DocumentRecord {
  supplier: Supplier | null;
  lines: DocumentLine[];
  alerts: AlertRecord[];
}
