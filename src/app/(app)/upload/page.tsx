import { listDocuments } from "@/lib/demoStore";
import { UploadDropzone } from "@/components/upload/UploadDropzone";

export const dynamic = "force-dynamic";

export default function UploadPage() {
  const docs = listDocuments();
  const existingHashes: Record<string, { id: string; docNumber: string }> = {};
  for (const doc of docs) {
    existingHashes[doc.file_hash] = {
      id: doc.id,
      docNumber: doc.doc_number ?? doc.id,
    };
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Subir Documentos
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Sube fotos de albaranes del muelle o facturas en PDF para extraer sus líneas y
          detectar discrepancias en segundos.
        </p>
      </div>

      <UploadDropzone existingHashes={existingHashes} />
    </div>
  );
}
