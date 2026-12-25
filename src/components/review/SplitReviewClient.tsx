"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Save,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import type { DocumentLine, DocumentWithRelations } from "@/types/database";
import {
  saveDocumentLinesAction,
  updateDocumentStatusAction,
} from "@/app/actions/documents";
import { formatCurrency, formatDateES } from "@/lib/utils";
import { DocumentViewer } from "@/components/review/DocumentViewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface SplitReviewClientProps {
  document: DocumentWithRelations;
}

function buildClaimMessage(doc: DocumentWithRelations): string {
  const openAlerts = doc.alerts.filter((a) => !a.resolved);
  const totalImpact = openAlerts.reduce((s, a) => s + (a.financial_impact ?? 0), 0);
  const lines = [
    `Hola ${doc.supplier?.name ?? "equipo"},`,
    `Revisando la ${doc.doc_type} ${doc.doc_number ?? doc.id} (${formatDateES(doc.doc_date)}), hemos detectado las siguientes incidencias:`,
    ...openAlerts.map((a, idx) => `${idx + 1}. ${a.message}`),
    totalImpact > 0
      ? `Importe total a regularizar / abonar: ${formatCurrency(totalImpact)}.`
      : "Por favor, confirmadnos la revisión antes de tramitar el pago.",
    "Gracias de antemano.",
  ];
  return lines.join("\n");
}

export function SplitReviewClient({ document: doc }: SplitReviewClientProps) {
  const router = useRouter();
  const [lines, setLines] = React.useState<DocumentLine[]>(doc.lines);
  const [busy, setBusy] = React.useState(false);

  const openAlerts = doc.alerts.filter((a) => !a.resolved);
  const totalAmount = lines.reduce((sum, l) => sum + (l.line_total ?? 0), 0);

  function updateLineField(
    lineId: string,
    field: "quantity" | "unit_price",
    rawValue: string
  ) {
    const parsed = Number(rawValue.replace(",", "."));
    if (Number.isNaN(parsed)) return;
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== lineId) return l;
        const nextQty = field === "quantity" ? parsed : l.quantity;
        const nextPrice = field === "unit_price" ? parsed : (l.unit_price ?? 0);
        return {
          ...l,
          quantity: nextQty,
          unit_price: field === "unit_price" ? parsed : l.unit_price,
          line_total: Math.round(nextQty * nextPrice * 100) / 100,
        };
      })
    );
  }

  async function handleSaveLines() {
    setBusy(true);
    const res = await saveDocumentLinesAction(doc.id, lines);
    setBusy(false);
    if (res.ok) {
      toast.success("Líneas guardadas correctamente.");
      router.refresh();
    } else {
      toast.error(res.error ?? "No se pudieron guardar los cambios.");
    }
  }

  async function handleStatus(status: "approved" | "disputed") {
    setBusy(true);
    await saveDocumentLinesAction(doc.id, lines);
    const res = await updateDocumentStatusAction(doc.id, status);
    setBusy(false);
    if (res.ok) {
      toast.success(
        status === "approved"
          ? "Factura aprobada y lista para exportar."
          : "Factura marcada en reclamación."
      );
      router.refresh();
    } else {
      toast.error(res.error ?? "No se pudo actualizar el estado.");
    }
  }

  async function handleCopyClaim() {
    const text = buildClaimMessage(doc);
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Mensaje de reclamación copiado (listo para WhatsApp/Email).");
    } catch {
      toast.error("No se pudo copiar automáticamente al portapapeles.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/dashboard">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Volver
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">
                {doc.doc_number ?? doc.id}
              </h1>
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
                  : "Pendiente de revisar"}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              {doc.supplier?.name ?? "Proveedor"} · {formatDateES(doc.doc_date)} · Total:{" "}
              <strong className="text-slate-900">{formatCurrency(totalAmount)}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleCopyClaim}>
            <Copy className="h-4 w-4" />
            Copiar texto de reclamación
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={busy}
            onClick={() => handleStatus("disputed")}
          >
            <ShieldAlert className="h-4 w-4" />
            Reclamar
          </Button>
          <Button
            variant="success"
            size="sm"
            disabled={busy}
            onClick={() => handleStatus("approved")}
          >
            <CheckCircle2 className="h-4 w-4" />
            Aprobar Factura
          </Button>
        </div>
      </div>

      {/* Split-Screen: Visor izquierdo + Alertas y tabla editable derecha */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-h-[620px] lg:col-span-5">
          <DocumentViewer
            fileUrl={doc.file_url}
            title={doc.doc_number ?? doc.id}
          />
        </div>

        <div className="space-y-4 lg:col-span-7">
          {openAlerts.length > 0 ? (
            <div className="space-y-2.5">
              {openAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3.5"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-red-800">
                        {alert.alert_type.replace("_", " ")}
                      </p>
                      <p className="mt-0.5 text-sm text-red-900">{alert.message}</p>
                    </div>
                  </div>
                  {alert.financial_impact ? (
                    <Badge variant="destructive" className="shrink-0 font-mono">
                      {formatCurrency(alert.financial_impact)}
                    </Badge>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Sin discrepancias abiertas en este documento.</span>
            </div>
          )}

          {doc.handwritten_notes ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
              <strong>Anotación manuscrita detectada:</strong> {doc.handwritten_notes}
            </div>
          ) : null}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Líneas extraídas (editable)</CardTitle>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={handleSaveLines}
              >
                <Save className="h-3.5 w-3.5" />
                Guardar cambios
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Concepto</TableHead>
                    <TableHead>Albarán</TableHead>
                    <TableHead className="w-24">Cant.</TableHead>
                    <TableHead className="w-28">P. Unit (€)</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((line) => (
                    <TableRow key={line.id}>
                      <TableCell>
                        <div className="font-medium text-slate-900">
                          {line.description}
                        </div>
                        {line.supplier_sku ? (
                          <div className="font-mono text-[11px] text-slate-500">
                            SKU: {line.supplier_sku} · {line.unit}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {line.referenced_albaran_number ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          value={line.quantity}
                          onChange={(e) =>
                            updateLineField(line.id, "quantity", e.target.value)
                          }
                          className="h-8 font-mono text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          value={line.unit_price ?? 0}
                          onChange={(e) =>
                            updateLineField(line.id, "unit_price", e.target.value)
                          }
                          className="h-8 font-mono text-xs"
                        />
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold">
                        {formatCurrency(line.line_total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
