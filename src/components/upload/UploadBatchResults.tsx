"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export interface BatchItemResult {
  fileName: string;
  outcome: "processed" | "duplicate" | "error";
  documentId?: string;
  docNumber?: string;
  hash?: string;
  error?: string;
}

export function UploadBatchResults({ items }: { items: BatchItemResult[] }) {
  const { t } = useI18n();
  if (items.length === 0) return null;

  return (
    <Card>
      <CardContent className="divide-y divide-slate-200 p-4 dark:divide-slate-800">
        {items.map((item, idx) => (
          <div
            key={`${item.fileName}-${idx}`}
            className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {item.fileName}
                </p>
                {item.hash ? (
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    SHA-256: {item.hash.slice(0, 20)}...
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  item.outcome === "processed"
                    ? "success"
                    : item.outcome === "duplicate"
                    ? "warning"
                    : "destructive"
                }
              >
                {item.outcome === "processed"
                  ? t.upload.statusProcessed
                  : item.outcome === "duplicate"
                  ? `${t.upload.statusDuplicate} (${item.docNumber ?? ""})`
                  : t.upload.statusError}
              </Badge>
              {item.documentId ? (
                <Link
                  href={`/review/${item.documentId}`}
                  className={buttonVariants({ size: "sm", variant: "outline" })}
                >
                  {item.outcome === "duplicate"
                    ? t.upload.openExisting
                    : t.upload.openReview}
                </Link>
              ) : null}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
