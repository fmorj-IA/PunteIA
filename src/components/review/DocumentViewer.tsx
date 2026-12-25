"use client";

import * as React from "react";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DocumentViewerProps {
  fileUrl: string;
  title: string;
}

export function DocumentViewer({ fileUrl, title }: DocumentViewerProps) {
  const [zoom, setZoom] = React.useState(100);
  const isPdf = fileUrl.endsWith(".pdf") || fileUrl.startsWith("data:application/pdf");

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2">
        <span className="truncate text-xs font-semibold text-slate-700">
          Original: {title}
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setZoom((z) => Math.max(60, z - 20))}
            aria-label="Alejar"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <span className="w-12 text-center font-mono text-xs text-slate-700">
            {zoom}%
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setZoom((z) => Math.min(200, z + 20))}
            aria-label="Acercar"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setZoom(100)}
            aria-label="Restablecer zoom"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {isPdf ? (
          <iframe
            src={fileUrl}
            title={title}
            className="h-[680px] w-full rounded border border-slate-200 bg-white"
          />
        ) : (
          <div className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fileUrl}
              alt={title}
              style={{ width: `${zoom}%` }}
              className="max-w-none rounded border border-slate-200 bg-white shadow-sm transition-all"
            />
          </div>
        )}
      </div>
    </div>
  );
}
