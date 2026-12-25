import { listDocuments } from "@/lib/demoStore";
import { ExportClient } from "@/components/export/ExportClient";

export const dynamic = "force-dynamic";

export default function ExportPage() {
  const invoices = listDocuments().filter((d) => d.doc_type === "factura");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Exportar a Gestoría / ERP
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Descarga tus facturas en CSV compatible con Excel en España (UTF-8 con BOM y
          separador punto y coma).
        </p>
      </div>

      <ExportClient invoices={invoices} />
    </div>
  );
}
