"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { DocumentLine, DocumentWithRelations } from "@/types/database";
import type { HistoricalPriceEntry } from "@/lib/reconciliation/engine";
import { computeExpectedLineTotal } from "@/lib/reconciliation/fiscal";
import { computeLineDiagnostics } from "@/lib/reconciliation/lineDiagnostics";
import {
  saveDocumentLinesAction,
  updateDocumentStatusAction,
} from "@/app/actions/documents";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency, formatDate } from "@/lib/utils";
import { DocumentViewer, type ViewerSource } from "@/components/review/DocumentViewer";
import { ReviewAlerts } from "@/components/review/ReviewAlerts";
import { ReviewHeader } from "@/components/review/ReviewHeader";
import { ReviewLinesTable } from "@/components/review/ReviewLinesTable";

interface SplitReviewClientProps {
  document: DocumentWithRelations;
  matchedAlbaranes: DocumentWithRelations[];
  historicalPrices: HistoricalPriceEntry[];
}

export function SplitReviewClient({
  document: doc,
  matchedAlbaranes,
  historicalPrices,
}: SplitReviewClientProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [lines, setLines] = React.useState<DocumentLine[]>(doc.lines);
  const [headerTotal, setHeaderTotal] = React.useState<number | null>(doc.total_amount);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    setLines(doc.lines);
    setHeaderTotal(doc.total_amount);
  }, [doc.lines, doc.total_amount]);

  const linesSum = Math.round(lines.reduce((sum, l) => sum + (l.line_total ?? 0), 0) * 100) / 100;

  const diagnostics = React.useMemo(
    () =>
      computeLineDiagnostics({
        document: doc,
        lines,
        matchedAlbaranes,
        historicalPrices,
      }),
    [doc, lines, matchedAlbaranes, historicalPrices]
  );

  const viewerSources: ViewerSource[] = React.useMemo(() => {
    const typeLabel =
      doc.doc_type === "factura" ? t.review.viewerInvoiceTab : t.review.viewerAlbaranTab;
    return [
      { id: doc.id, label: `${typeLabel}: ${doc.doc_number ?? doc.id}`, fileUrl: doc.file_url },
      ...matchedAlbaranes.map((alb) => ({
        id: alb.id,
        label: `${t.review.viewerAlbaranTab}: ${alb.doc_number ?? alb.id}`,
        fileUrl: alb.file_url,
        badge: alb.handwritten_notes ? "✎" : undefined,
      })),
    ];
  }, [doc, matchedAlbaranes, t]);

  function buildClaimText(): string {
    const openAlerts = doc.alerts.filter((a) => !a.resolved);
    const totalImpact = openAlerts.reduce((s, a) => s + (a.financial_impact ?? 0), 0);
    return [
      `${t.review.claimGreeting} ${doc.supplier?.name ?? t.review.supplierFallback},`,
      `${t.review.claimIntro} ${doc.doc_number ?? doc.id} (${formatDate(doc.doc_date, locale)}), ${t.review.claimDetected}`,
      ...openAlerts.map((a, idx) => `${idx + 1}. [${t.alertTypes[a.alert_type]}] ${a.message}`),
      totalImpact > 0
        ? `${t.review.claimTotalImpact} ${formatCurrency(totalImpact, locale)}.`
        : t.review.claimConfirm,
      t.review.claimThanks,
    ].join("\n");
  }

  function handleHeaderTotalChange(rawValue: string) {
    if (!rawValue.trim()) {
      setHeaderTotal(null);
      return;
    }
    const parsed = Number(rawValue.replace(",", "."));
    if (!Number.isNaN(parsed)) setHeaderTotal(parsed);
  }

  function updateLineField(lineId: string, field: "quantity" | "unit_price", rawValue: string) {
    const parsed = Number(rawValue.replace(",", "."));
    if (Number.isNaN(parsed)) return;
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== lineId) return l;
        const nextQty = field === "quantity" ? parsed : l.quantity;
        const nextPrice = field === "unit_price" ? parsed : l.unit_price;
        return {
          ...l,
          quantity: nextQty,
          unit_price: nextPrice,
          line_total:
            computeExpectedLineTotal({
              quantity: nextQty,
              unit_price: nextPrice,
              discount_pct: l.discount_pct,
            }) ?? l.line_total,
        };
      })
    );
  }

  function updateLineText(lineId: string, field: "description" | "unit", value: string) {
    setLines((prev) => prev.map((l) => (l.id === lineId ? { ...l, [field]: value } : l)));
  }

  function addLine() {
    setLines((prev) => [
      ...prev,
      {
        id: `line-new-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        document_id: doc.id,
        supplier_sku: null,
        description: "",
        quantity: 1,
        unit: "ud",
        unit_price: 0,
        discount_pct: null,
        line_total: 0,
        referenced_albaran_number: null,
      },
    ]);
  }

  function removeLine(lineId: string) {
    setLines((prev) => prev.filter((l) => l.id !== lineId));
  }

  async function handleSaveLines() {
    setBusy(true);
    const res = await saveDocumentLinesAction(doc.id, lines, headerTotal);
    setBusy(false);
    if (res.ok) {
      toast.success(t.review.toastLinesSaved);
      router.refresh();
    } else {
      toast.error(res.error ?? t.review.toastSaveError);
    }
  }

  async function handleStatus(status: "approved" | "disputed") {
    setBusy(true);
    const saveRes = await saveDocumentLinesAction(doc.id, lines, headerTotal);
    if (!saveRes.ok) {
      setBusy(false);
      toast.error(saveRes.error ?? t.review.toastSaveError);
      return;
    }
    const res = await updateDocumentStatusAction(doc.id, status);
    setBusy(false);
    if (res.ok) {
      toast.success(status === "approved" ? t.review.toastApproved : t.review.toastDisputed);
      router.refresh();
    } else {
      toast.error(res.error ?? t.review.toastStatusError);
    }
  }

  async function handleCopyClaim() {
    try {
      await navigator.clipboard.writeText(buildClaimText());
      toast.success(t.review.toastClaimCopied);
    } catch {
      toast.error(t.review.toastCopyError);
    }
  }

  const claimText = buildClaimText();
  const claimSubject = `${t.review.claimSubjectPrefix} ${doc.doc_number ?? doc.id}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(claimText)}`;
  const mailtoHref = `mailto:?subject=${encodeURIComponent(claimSubject)}&body=${encodeURIComponent(claimText)}`;

  return (
    <div className="space-y-5">
      <ReviewHeader
        document={doc}
        headerTotal={headerTotal}
        linesSum={linesSum}
        busy={busy}
        whatsappHref={whatsappHref}
        mailtoHref={mailtoHref}
        onHeaderTotalChange={handleHeaderTotalChange}
        onCopyClaim={handleCopyClaim}
        onStatus={handleStatus}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-5 lg:min-h-[640px]">
          <DocumentViewer sources={viewerSources} />
        </div>
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <ReviewAlerts alerts={doc.alerts} handwrittenNotes={doc.handwritten_notes} />
          <ReviewLinesTable
            lines={lines}
            diagnostics={diagnostics}
            documentTotal={headerTotal}
            busy={busy}
            onUpdateField={updateLineField}
            onUpdateText={updateLineText}
            onAddLine={addLine}
            onRemoveLine={removeLine}
            onSave={handleSaveLines}
          />
        </div>
      </div>
    </div>
  );
}
