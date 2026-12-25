import { listDocuments } from "@/lib/demoStore";
import { getServerI18n } from "@/lib/i18n/server";
import { ExportClient } from "@/components/export/ExportClient";

export const dynamic = "force-dynamic";

export default async function ExportPage() {
  const { t } = await getServerI18n();
  const invoices = listDocuments().filter((d) => d.doc_type === "factura");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.export.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.export.subtitle}
        </p>
      </div>

      <ExportClient invoices={invoices} />
    </div>
  );
}
