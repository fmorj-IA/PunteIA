"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Mail,
  MessageCircle,
  ShieldAlert,
} from "lucide-react";
import type { DocumentWithRelations } from "@/types/database";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ReviewHeaderProps {
  document: DocumentWithRelations;
  headerTotal: number | null;
  linesSum: number;
  busy: boolean;
  whatsappHref: string;
  mailtoHref: string;
  onHeaderTotalChange: (rawValue: string) => void;
  onCopyClaim: () => void;
  onStatus: (status: "approved" | "disputed") => void;
}

export function ReviewHeader({
  document: doc,
  headerTotal,
  linesSum,
  busy,
  whatsappHref,
  mailtoHref,
  onHeaderTotalChange,
  onCopyClaim,
  onStatus,
}: ReviewHeaderProps) {
  const { locale, t } = useI18n();

  const statusMeta = {
    approved: { variant: "success" as const, label: t.status.approved },
    disputed: { variant: "destructive" as const, label: t.status.disputed },
    needs_review: { variant: "warning" as const, label: t.status.needs_review },
    processing: { variant: "secondary" as const, label: t.status.processing },
  }[doc.status];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-start gap-3 sm:items-center">
        <Link href="/dashboard" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <ArrowLeft className="h-4 w-4" />
          {t.review.back}
        </Link>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="whitespace-nowrap text-xl font-bold text-slate-900 dark:text-white">
              {doc.doc_number ?? doc.id}
            </h1>
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {doc.supplier?.name ?? t.review.supplierFallback} · {formatDate(doc.doc_date, locale)}
            </span>
            <span>·</span>
            <label htmlFor="review-header-total" className="font-medium">
              {t.review.headerTotalLabel}:
            </label>
            <Input
              id="review-header-total"
              type="number"
              step="0.01"
              value={headerTotal ?? ""}
              onChange={(e) => onHeaderTotalChange(e.target.value)}
              className="h-7 w-28 font-mono text-xs font-semibold text-slate-900 dark:text-white"
            />
            <span>
              · {t.review.linesSumLabel}:{" "}
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {formatCurrency(linesSum, locale)}
              </strong>
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={onCopyClaim}>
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
        <Button variant="destructive" size="sm" disabled={busy} onClick={() => onStatus("disputed")}>
          <ShieldAlert className="h-4 w-4" />
          {t.review.disputeBtn}
        </Button>
        <Button variant="success" size="sm" disabled={busy} onClick={() => onStatus("approved")}>
          <CheckCircle2 className="h-4 w-4" />
          {t.review.approveBtn}
        </Button>
      </div>
    </div>
  );
}
