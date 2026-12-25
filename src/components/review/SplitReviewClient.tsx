"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Mail,
  MessageCircle,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import type { DocumentLine, DocumentWithRelations } from "@/types/database";
import type { HistoricalPriceEntry } from "@/lib/reconciliation/engine";
import { computeLineDiagnostics } from "@/lib/reconciliation/lineDiagnostics";
import {
  saveDocumentLinesAction,
  updateDocumentStatusAction,
} from "@/app/actions/documents";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency, formatDate } from "@/lib/utils";
import { DocumentViewer, type ViewerSource } from "@/components/review/DocumentViewer";
import { ReviewAlerts } from "@/components/review/ReviewAlerts";
import { ReviewLinesTable } from "@/components/review/ReviewLinesTable";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";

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
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => setLines(doc.lines), [doc.lines]);

  const totalAmount = lines.reduce((sum, l) => sum + (l.line_total ?? 0), 0);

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

  function updateLineField(lineId: string, field: "quantity" | "unit_price", rawValue: string) {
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
      toast.success(t.review.toastLinesSaved);
      router.refresh();
    } else {
      toast.error(res.error ?? t.review.toastSaveError);
    }
  }

  async function handleStatus(status: "approved" | "disputed") {
    setBusy(true);
    await saveDocumentLinesAction(doc.id, lines);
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

  const statusMeta = {
    approved: { variant: "success" as const, label: t.status.approved },
    disputed: { variant: "destructive" as const, label: t.status.disputed },
    needs_review: { variant: "warning" as const, label: t.status.needs_review },
    processing: { variant: "secondary" as const, label: t.status.processing },
  }[doc.status];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3 sm:items-center">
          <Link href="/dashboard" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <ArrowLeft className="h-4 w-4" />
            {t.review.back}
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="whitespace-nowrap text-xl font-bold text-slate-900 dark:text-white">
                {doc.doc_number ?? doc.id}
              </h1>
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {doc.supplier?.name ?? t.review.supplierFallback} · {formatDate(doc.doc_date, locale)} ·{" "}
              {t.review.totalLabel}:{" "}
              <strong className="text-slate-900 dark:text-white">
                {formatCurrency(totalAmount, locale)}
              </strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleCopyClaim}>
            <Copy className="h-4 w-4" />
            {t.review.copyClaim}
          </Button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <MessageCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {t.review.whatsappClaim}
          </a>
          <a href={mailtoHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Mail className="h-4 w-4" />
            {t.review.emailClaim}
          </a>
          <Button variant="destructive" size="sm" disabled={busy} onClick={() => handleStatus("disputed")}>
            <ShieldAlert className="h-4 w-4" />
            {t.review.disputeBtn}
          </Button>
          <Button variant="success" size="sm" disabled={busy} onClick={() => handleStatus("approved")}>
            <CheckCircle2 className="h-4 w-4" />
            {t.review.approveBtn}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-5 lg:min-h-[640px]">
          <DocumentViewer sources={viewerSources} />
        </div>
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <ReviewAlerts alerts={doc.alerts} handwrittenNotes={doc.handwritten_notes} />
          <ReviewLinesTable
            lines={lines}
            diagnostics={diagnostics}
            documentTotal={doc.total_amount}
            busy={busy}
            onUpdateField={updateLineField}
            onSave={handleSaveLines}
          />
        </div>
      </div>
    </div>
  );
}
