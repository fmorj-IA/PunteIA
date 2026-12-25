import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Euro,
  FileText,
  UploadCloud,
} from "lucide-react";
import { getDashboardStats, listDocuments } from "@/lib/demoStore";
import { formatCurrency, formatDateES } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DocumentStatus } from "@/types/database";

export const dynamic = "force-dynamic";

function statusBadge(status: DocumentStatus) {
  switch (status) {
    case "approved":
      return <Badge variant="success">Aprobada</Badge>;
    case "disputed":
      return <Badge variant="destructive">En reclamación</Badge>;
    case "needs_review":
      return <Badge variant="warning">Pendiente de revisar</Badge>;
    default:
      return <Badge variant="secondary">Procesando</Badge>;
  }
}

export default function DashboardPage() {
  const stats = getDashboardStats();
  const documents = listDocuments();

  // Priorizar documentos con alertas abiertas arriba
  const prioritized = [...documents].sort((a, b) => {
    const aOpen = a.alerts.filter((al) => !al.resolved).length;
    const bOpen = b.alerts.filter((al) => !al.resolved).length;
    if (bOpen !== aOpen) return bOpen - aOpen;
    return b.created_at.localeCompare(a.created_at);
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Deja de puntear albaranes y facturas a mano.
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Centro de control de discrepancias de precios, cantidades y duplicados.
          </p>
        </div>
        <Link href="/upload" className={buttonVariants()}>
          <UploadCloud className="h-4 w-4" />
          Subir documentos
        </Link>
      </div>

      {/* 3 KPIs principales según PROJECT_SPEC.md */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-red-200 bg-red-50/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-red-900">
              Dinero en alertas
            </CardTitle>
            <Euro className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-700">
              {formatCurrency(stats.alertMoneyEur)}
            </div>
            <p className="mt-1 text-xs text-red-700/80">
              Sobrecostes y diferencias detectadas pendientes
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Documentos pendientes de revisar
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {stats.pendingReviewCount}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Requieren validación humana en Split-Screen
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Facturas aprobadas este mes
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {stats.approvedThisMonthCount}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Listas para exportar a gestoría o ERP
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Lista priorizada de documentos */}
      <Card>
        <CardHeader>
          <CardTitle>Documentos y alertas priorizadas</CardTitle>
          <CardDescription>
            Las facturas con incidencias abiertas aparecen primero para revisión rápida.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Documento</TableHead>
                <TableHead>Proveedor</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead className="text-right">Importe</TableHead>
                <TableHead>Alertas</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {prioritized.map((doc) => {
                const openAlerts = doc.alerts.filter((a) => !a.resolved);
                const impact = openAlerts.reduce(
                  (sum, a) => sum + (a.financial_impact ?? 0),
                  0
                );
                return (
                  <TableRow
                    key={doc.id}
                    className={openAlerts.length > 0 ? "bg-red-50/30" : undefined}
                  >
                    <TableCell className="whitespace-nowrap font-medium">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                        <div>
                          <div className="font-mono text-xs font-semibold text-slate-900">
                            {doc.doc_number ?? doc.id}
                          </div>
                          <div className="text-[11px] uppercase text-slate-500">
                            {doc.doc_type === "albaran" ? "ALBARÁN" : "FACTURA"}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {doc.supplier?.name ?? "Sin proveedor"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      {formatDateES(doc.doc_date)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono font-semibold">
                      {formatCurrency(doc.total_amount)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {openAlerts.length > 0 ? (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {openAlerts.length} alerta{openAlerts.length > 1 ? "s" : ""}
                            {impact > 0 ? ` (${formatCurrency(impact)})` : ""}
                          </span>
                        </div>
                      ) : doc.handwritten_notes ? (
                        <Badge variant="warning">Nota manuscrita</Badge>
                      ) : (
                        <span className="text-xs text-emerald-700">Sin incidencias</span>
                      )}
                    </TableCell>
                    <TableCell>{statusBadge(doc.status)}</TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/review/${doc.id}`}
                        className={buttonVariants({
                          size: "sm",
                          variant: openAlerts.length > 0 ? "destructive" : "outline",
                        })}
                      >
                        Revisar
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
