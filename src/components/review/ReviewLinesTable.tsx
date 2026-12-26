"use client";

import { AlertCircle, Plus, Save, Trash2, Wand2 } from "lucide-react";
import type { DocumentLine } from "@/types/database";
import type { LineDiagnostic } from "@/lib/reconciliation/lineDiagnostics";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency } from "@/lib/utils";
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

interface ReviewLinesTableProps {
  lines: DocumentLine[];
  diagnostics: Record<string, LineDiagnostic>;
  documentTotal: number | null;
  busy: boolean;
  onUpdateField: (
    lineId: string,
    field: "quantity" | "unit_price",
    rawValue: string
  ) => void;
  onUpdateText: (
    lineId: string,
    field: "description" | "unit",
    value: string
  ) => void;
  onAddLine: () => void;
  onRemoveLine: (lineId: string) => void;
  onSave: () => void;
}

export function ReviewLinesTable({
  lines,
  diagnostics,
  documentTotal,
  busy,
  onUpdateField,
  onUpdateText,
  onAddLine,
  onRemoveLine,
  onSave,
}: ReviewLinesTableProps) {
  const { locale, t } = useI18n();
  const sumLines = Math.round(lines.reduce((acc, l) => acc + (l.line_total ?? 0), 0) * 100) / 100;
  const headerMismatch = documentTotal !== null && Math.abs(sumLines - documentTotal) > 0.05;

  function renderStatusBadge(diag: LineDiagnostic | undefined) {
    if (diag?.hasUnmatchedLine) return <Badge variant="destructive">{t.review.lineUnmatched}</Badge>;
    if (diag?.hasUnitMismatch) return <Badge variant="destructive">{t.review.lineUnitIssue}</Badge>;
    if (diag?.hasQtyMismatch) return <Badge variant="destructive">{t.review.lineQtyIssue}</Badge>;
    if (diag?.hasPriceHike) return <Badge variant="warning">{t.review.linePriceIssue}</Badge>;
    if (diag?.hasMathMismatch) return <Badge variant="warning">{t.review.lineMathIssue}</Badge>;
    return <Badge variant="success">{t.review.lineOk}</Badge>;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-sm">{t.review.linesTitle}</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" type="button" disabled={busy} onClick={onAddLine}>
            <Plus className="h-3.5 w-3.5" />
            {t.review.addLine}
          </Button>
          <Button size="sm" variant="outline" type="button" disabled={busy} onClick={onSave}>
            <Save className="h-3.5 w-3.5" />
            {t.review.saveChanges}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {headerMismatch ? (
          <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              {t.review.mathBannerWarn} ({formatCurrency(sumLines, locale)} vs{" "}
              {formatCurrency(documentTotal, locale)})
            </span>
          </div>
        ) : null}

        <Table className="min-w-[700px]" regionLabel={t.review.linesTitle}>
          <TableHeader>
            <TableRow>
              <TableHead>{t.review.colConcept}</TableHead>
              <TableHead className="whitespace-nowrap">{t.review.colAlbaran}</TableHead>
              <TableHead className="whitespace-nowrap">{t.review.colStatus}</TableHead>
              <TableHead className="w-24 whitespace-nowrap">{t.review.colQty}</TableHead>
              <TableHead className="w-20 whitespace-nowrap">{t.review.colUnit}</TableHead>
              <TableHead className="w-28 whitespace-nowrap">{t.review.colUnitPrice}</TableHead>
              <TableHead className="whitespace-nowrap text-right">{t.review.colTotal}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line) => {
              const diag = diagnostics[line.id];
              const hasIssue =
                diag?.hasQtyMismatch ||
                diag?.hasPriceHike ||
                diag?.hasMathMismatch ||
                diag?.hasUnmatchedLine ||
                diag?.hasUnitMismatch;

              return (
                <TableRow
                  key={line.id}
                  className={hasIssue ? "bg-red-50/35 dark:bg-red-950/20" : undefined}
                >
                  <TableCell className="min-w-[170px] space-y-1">
                    <Input
                      type="text"
                      value={line.description}
                      placeholder={t.review.newLinePlaceholder}
                      onChange={(e) => onUpdateText(line.id, "description", e.target.value)}
                      className="h-8 text-xs font-medium"
                    />
                    {line.supplier_sku ? (
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        SKU: {line.supplier_sku}
                      </div>
                    ) : null}
                  </TableCell>

                  <TableCell className="whitespace-nowrap font-mono text-xs text-slate-600 dark:text-slate-400">
                    {line.referenced_albaran_number ?? "—"}
                  </TableCell>

                  <TableCell className="whitespace-nowrap">{renderStatusBadge(diag)}</TableCell>

                  <TableCell>
                    <div className="space-y-1">
                      <Input
                        type="number"
                        step="0.01"
                        value={line.quantity}
                        onChange={(e) => onUpdateField(line.id, "quantity", e.target.value)}
                        className="h-8 min-w-[70px] font-mono text-xs"
                      />
                      {diag?.hasQtyMismatch && diag.expectedQty !== null ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => onUpdateField(line.id, "quantity", String(diag.expectedQty))}
                          className="w-full justify-center"
                        >
                          <Wand2 className="h-3 w-3" />
                          {t.review.fixToAlbaran} {diag.expectedQty}
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>

                  <TableCell>
                    <Input
                      type="text"
                      value={line.unit}
                      onChange={(e) => onUpdateText(line.id, "unit", e.target.value)}
                      className="h-8 min-w-[60px] text-xs"
                    />
                  </TableCell>

                  <TableCell>
                    <div className="space-y-1">
                      <Input
                        type="number"
                        step="0.01"
                        value={line.unit_price ?? 0}
                        onChange={(e) => onUpdateField(line.id, "unit_price", e.target.value)}
                        className="h-8 min-w-[82px] font-mono text-xs"
                      />
                      {diag?.hasPriceHike && diag.expectedUnitPrice !== null ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() =>
                            onUpdateField(line.id, "unit_price", String(diag.expectedUnitPrice))
                          }
                          className="w-full justify-center"
                        >
                          <Wand2 className="h-3 w-3" />
                          {t.review.fixPrice} {diag.expectedUnitPrice.toFixed(2)}
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>

                  <TableCell className="whitespace-nowrap text-right font-mono text-xs font-semibold">
                    {formatCurrency(line.line_total, locale)}
                  </TableCell>

                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => onRemoveLine(line.id)}
                      aria-label={t.review.removeLine}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-slate-500 hover:text-red-600" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
