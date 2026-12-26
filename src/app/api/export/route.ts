import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { listDocuments } from "@/lib/demoStore";
import { sanitizeCsvCell } from "@/lib/files/csv";
import { normalizeLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const statusFilter = searchParams.get("status") ?? "approved";
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  const lang = normalizeLocale(searchParams.get("lang"));

  const docs = listDocuments().filter((doc) => {
    if (doc.doc_type !== "factura") return false;
    if (statusFilter !== "all" && doc.status !== statusFilter) return false;
    if (from && doc.doc_date && doc.doc_date < from) return false;
    if (to && doc.doc_date && doc.doc_date > to) return false;
    return true;
  });

  const rows = docs.map((doc) =>
    lang === "en"
      ? {
          Invoice_Number: sanitizeCsvCell(doc.doc_number ?? doc.id),
          Date: doc.doc_date ?? "",
          Supplier: sanitizeCsvCell(doc.supplier?.name ?? ""),
          Tax_ID: sanitizeCsvCell(doc.supplier?.tax_id ?? ""),
          Status: sanitizeCsvCell(doc.status),
          Lines: doc.lines.length,
          Open_Alerts: doc.alerts.filter((a) => !a.resolved).length,
          Total_Amount_EUR: (doc.total_amount ?? 0).toFixed(2),
        }
      : {
          Numero_Factura: sanitizeCsvCell(doc.doc_number ?? doc.id),
          Fecha: doc.doc_date ?? "",
          Proveedor: sanitizeCsvCell(doc.supplier?.name ?? ""),
          NIF_CIF: sanitizeCsvCell(doc.supplier?.tax_id ?? ""),
          Estado: sanitizeCsvCell(doc.status),
          Lineas: doc.lines.length,
          Alertas_Abiertas: doc.alerts.filter((a) => !a.resolved).length,
          Importe_Total_EUR: (doc.total_amount ?? 0).toFixed(2).replace(".", ","),
        }
  );

  const csvBody = Papa.unparse(rows, {
    delimiter: ";",
    header: true,
    newline: "\r\n",
  });

  const csvWithBom = `\uFEFF${csvBody}`;
  const prefix = lang === "en" ? "punteia-invoices" : "punteia-facturas";
  const fileName = `${prefix}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csvWithBom, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
