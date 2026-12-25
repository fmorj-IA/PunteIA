"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Copy, Save, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import type { DocumentLine, DocumentWithRelations } from "@/types/database";
import {
  saveDocumentLinesAction,
  updateDocumentStatusAction,
} from "@/app/actions/documents";
import { formatCurrency, formatDateES } from "@/lib/utils";
import { DocumentViewer } from "@/components/review/DocumentViewer";
import { ReviewAlerts } from "@/components/review/ReviewAlerts";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
  return [
    `Hola ${doc.supplier?.name ?? "equipo"},`,
    `Revisando la ${doc.doc_type} ${doc.doc_number ?? doc.id} (${formatDateES(doc.doc_date)}), hemos detectado las siguientes incidencias:`,
    ...openAlerts.map((a, idx) => `${idx + 1}. ${a.message}`),
    totalImpact > 0
      ? `Importe total a regularizar / abonar: ${formatCurrency(totalImpact)}.`
      : "Por favor, confirmadnos la revisión antes de tramitar el pago.",
    "Gracias de antemano.",
  ].join("\n");
}

export function SplitReviewClient({ document: doc }: SplitReviewClientProps) {
  const router = useRouter();
  const [lines, setLines] = React.useState<DocumentLine[]>(doc.lines);
  const [busy, setBusy] = React.useState(false);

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
    try {
      await navigator.clipboard.writeText(buildClaimMessage(doc));
      toast.success("Mensaje de reclamación copiado (listo para WhatsApp/Email).");
    } catch {
      toast.error("No se pudo copiar automáticamente al portapapeles.");
    }
  }

  const STATUS_META = {
    approved: { variant: "success" as const, label: "Aprobada" },
    disputed: { variant: "destructive" as const, label: "En reclamación" },
    needs_review: { variant: "warning" as const, label: "Pendiente de revisar" },
    processing: { variant: "secondary" as const, label: "Procesando" },
  };
  const { variant: badgeVariant, label: badgeLabel } = STATUS_META[doc.status];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="h-4 w-4" />
            Volver
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="whitespace-nowrap text-xl font-bold text-slate-900">
                {doc.doc_number ?? doc.id}
              </h1>
              <Badge variant={badgeVariant}>{badgeLabel}</Badge>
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

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-5 lg:min-h-[620px]">
          <DocumentViewer fileUrl={doc.file_url} title={doc.doc_number ?? doc.id} />
        </div>

        <div className="min-w-0 space-y-4 lg:col-span-7">
          <ReviewAlerts
            alerts={doc.alerts}
            handwrittenNotes={doc.handwritten_notes}
          />

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Líneas extraídas (editable)</CardTitle>
              <Button size="sm" variant="outline" disabled={busy} onClick={handleSaveLines}>
                <Save className="h-3.5 w-3.5" />
                Guardar cambios
              </Button>
            </CardHeader>
            <CardContent>
              <Table className="min-w-[600px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Concepto</TableHead>
                    <TableHead className="whitespace-nowrap">Albarán</TableHead>
                    <TableHead className="w-24 whitespace-nowrap">Cant.</TableHead>
                    <TableHead className="w-28 whitespace-nowrap">P. Unit (€)</TableHead>
                    <TableHead className="whitespace-nowrap text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((line) => (
                    <TableRow key={line.id}>
                      <TableCell className="min-w-[190px]">
                        <div className="font-medium text-slate-900">{line.description}</div>
                        {line.supplier_sku ? (
                          <div className="font-mono text-[11px] text-slate-500">
                            SKU: {line.supplier_sku} · {line.unit}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs text-slate-600">
                        {line.referenced_albaran_number ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          value={line.quantity}
                          onChange={(e) => updateLineField(line.id, "quantity", e.target.value)}
                          className="h-8 min-w-[74px] font-mono text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          value={line.unit_price ?? 0}
                          onChange={(e) => updateLineField(line.id, "unit_price", e.target.value)}
                          className="h-8 min-w-[88px] font-mono text-xs"
                        />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-mono text-xs font-semibold">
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
