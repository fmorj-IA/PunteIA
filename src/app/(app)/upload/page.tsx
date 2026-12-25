import { listDocuments } from "@/lib/demoStore";
import { getServerI18n } from "@/lib/i18n/server";
import { UploadDropzone } from "@/components/upload/UploadDropzone";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const { t } = await getServerI18n();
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
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.upload.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.upload.subtitle}
        </p>
      </div>

      <UploadDropzone existingHashes={existingHashes} />
    </div>
  );
}
