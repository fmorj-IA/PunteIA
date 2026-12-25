import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { listDocuments } from "@/lib/demoStore";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const statusFilter = searchParams.get("status") ?? "approved";
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";

  const docs = listDocuments().filter((doc) => {
    if (doc.doc_type !== "factura") return false;
    if (statusFilter !== "all" && doc.status !== statusFilter) return false;
    if (from && doc.doc_date && doc.doc_date < from) return false;
    if (to && doc.doc_date && doc.doc_date > to) return false;
    return true;
  });

  const rows = docs.map((doc) => ({
    Numero_Factura: doc.doc_number ?? doc.id,
    Fecha: doc.doc_date ?? "",
    Proveedor: doc.supplier?.name ?? "",
    NIF_CIF: doc.supplier?.tax_id ?? "",
    Estado: doc.status,
    Lineas: doc.lines.length,
    Alertas_Abiertas: doc.alerts.filter((a) => !a.resolved).length,
    Importe_Total_EUR: (doc.total_amount ?? 0).toFixed(2).replace(".", ","),
  }));

  const csvBody = Papa.unparse(rows, {
    delimiter: ";",
    header: true,
    newline: "\r\n",
  });

  // UTF-8 con BOM para compatibilidad directa con Excel en España
  const csvWithBom = `\uFEFF${csvBody}`;
  const fileName = `punteia-facturas-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csvWithBom, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
