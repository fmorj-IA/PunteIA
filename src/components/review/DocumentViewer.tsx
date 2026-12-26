"use client";

import * as React from "react";
import { ExternalLink, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";

export interface ViewerSource {
  id: string;
  label: string;
  fileUrl: string;
  badge?: string;
}

interface DocumentViewerProps {
  sources: ViewerSource[];
}

export function DocumentViewer({ sources }: DocumentViewerProps) {
  const { t } = useI18n();
  const [activeId, setActiveId] = React.useState(sources[0]?.id ?? "");
  const [zoom, setZoom] = React.useState(100);

  const active = sources.find((s) => s.id === activeId) ?? sources[0];
  if (!active) return null;

  const isPdf =
    active.fileUrl.endsWith(".pdf") ||
    active.fileUrl.startsWith("data:application/pdf");

  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
      {sources.length > 1 ? (
        <div
          role="tablist"
          className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900"
        >
          {sources.map((src) => {
            const selected = src.id === active.id;
            return (
              <button
                key={src.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActiveId(src.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  selected
                    ? "bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 dark:font-semibold"
                    : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                )}
              >
                <span>{src.label}</span>
                {src.badge ? (
                  <span className="rounded bg-amber-400/20 px-1 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    {src.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <span className="min-w-0 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
          {t.review.viewerOriginal}: {active.label}
        </span>
        {isPdf ? (
          <a
            href={active.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t.review.openPdf}
          </a>
        ) : (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setZoom((z) => Math.max(60, z - 20))}
              aria-label={t.review.zoomOut}
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <span className="w-11 text-center font-mono text-xs text-slate-700 dark:text-slate-300">
              {zoom}%
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setZoom((z) => Math.min(200, z + 20))}
              aria-label={t.review.zoomIn}
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setZoom(100)}
              aria-label={t.review.zoomReset}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto p-3 sm:p-4">
        {isPdf ? (
          <iframe
            src={active.fileUrl}
            title={active.label}
            className="h-[540px] w-full rounded border border-slate-200 bg-white sm:h-[680px]"
          />
        ) : (
          <div className="w-full overflow-x-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.fileUrl}
              alt={active.label}
              style={{ width: `${zoom}%`, maxWidth: zoom <= 100 ? "100%" : "none" }}
              className="mx-auto block h-auto rounded border border-slate-200 bg-white shadow-sm transition-all"
            />
          </div>
        )}
      </div>
    </div>
  );
}
