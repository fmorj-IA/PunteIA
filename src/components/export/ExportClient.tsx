"use client";

import * as React from "react";
import { Download } from "lucide-react";
import type { DocumentWithRelations } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatCurrency, formatDateES } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ExportClientProps {
  invoices: DocumentWithRelations[];
}

export function ExportClient({ invoices }: ExportClientProps) {
  const [status, setStatus] = React.useState("approved");
  const [fromDate, setFromDate] = React.useState("2026-12-01");
  const [toDate, setToDate] = React.useState("2026-12-31");

  const filtered = invoices.filter((doc) => {
    if (status !== "all" && doc.status !== status) return false;
    if (fromDate && doc.doc_date && doc.doc_date < fromDate) return false;
    if (toDate && doc.doc_date && doc.doc_date > toDate) return false;
    return true;
  });

  const downloadUrl = `/api/export?status=${encodeURIComponent(status)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filtros de exportación (Excel España)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Estado</span>
              <div>
                <Tabs
                  value={status}
                  onValueChange={setStatus}
                  items={[
                    {
                      value: "approved",
                      label: "Aprobadas",
                      count: invoices.filter((i) => i.status === "approved").length,
                    },
                    {
                      value: "needs_review",
                      label: "Pendientes",
                      count: invoices.filter((i) => i.status === "needs_review").length,
                    },
                    {
                      value: "all",
                      label: "Todas",
                      count: invoices.length,
                    },
                  ]}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="export-from"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Desde
                </label>
                <Input
                  id="export-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-40"
                />
              </div>
              <div>
                <label
                  htmlFor="export-to"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Hasta
                </label>
                <Input
                  id="export-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-40"
                />
              </div>
              <a
                href={filtered.length > 0 ? downloadUrl : undefined}
                download={filtered.length > 0 ? true : undefined}
                aria-disabled={filtered.length === 0}
                className={cn(
                  buttonVariants(),
                  filtered.length === 0 && "pointer-events-none opacity-50"
                )}
              >
                <Download className="h-4 w-4" />
                Descargar CSV ({filtered.length})
              </a>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Vista previa ({filtered.length} factura{filtered.length === 1 ? "" : "s"})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No hay facturas que coincidan con el filtro seleccionado.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Factura</TableHead>
                  <TableHead>Proveedor</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Importe</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="whitespace-nowrap font-mono text-xs font-semibold">
                      {doc.doc_number ?? doc.id}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {doc.supplier?.name ?? "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      {formatDateES(doc.doc_date)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          doc.status === "approved"
                            ? "success"
                            : doc.status === "disputed"
                            ? "destructive"
                            : "warning"
                        }
                      >
                        {doc.status === "approved"
                          ? "Aprobada"
                          : doc.status === "disputed"
                          ? "En reclamación"
                          : "Pendiente"}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono font-semibold">
                      {formatCurrency(doc.total_amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
