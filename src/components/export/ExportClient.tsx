"use client";

import * as React from "react";
import { Download } from "lucide-react";
import type { DocumentWithRelations } from "@/types/database";
import { useI18n } from "@/lib/i18n/context";
import { getCurrentMonthDateRange } from "@/lib/files/csv";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ExportClientProps {
  invoices: DocumentWithRelations[];
}

export function ExportClient({ invoices }: ExportClientProps) {
  const { locale, t } = useI18n();
  const defaultRange = React.useMemo(() => getCurrentMonthDateRange(), []);
  const [status, setStatus] = React.useState("approved");
  const [fromDate, setFromDate] = React.useState(defaultRange.from);
  const [toDate, setToDate] = React.useState(defaultRange.to);

  const filtered = invoices.filter((doc) => {
    if (status !== "all" && doc.status !== status) return false;
    if (fromDate && doc.doc_date && doc.doc_date < fromDate) return false;
    if (toDate && doc.doc_date && doc.doc_date > toDate) return false;
    return true;
  });

  const downloadUrl = `/api/export?status=${encodeURIComponent(status)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}&lang=${locale}`;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.export.filtersTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.export.statusLabel}
              </span>
              <div>
                <Tabs
                  value={status}
                  onValueChange={setStatus}
                  items={[
                    {
                      value: "approved",
                      label: t.export.tabApproved,
                      count: invoices.filter((i) => i.status === "approved").length,
                    },
                    {
                      value: "needs_review",
                      label: t.export.tabPending,
                      count: invoices.filter((i) => i.status === "needs_review").length,
                    },
                    {
                      value: "disputed",
                      label: t.export.tabDisputed,
                      count: invoices.filter((i) => i.status === "disputed").length,
                    },
                    {
                      value: "all",
                      label: t.export.tabAll,
                      count: invoices.length,
                    },
                  ]}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="export-from"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  {t.export.fromLabel}
                </label>
                <Input
                  id="export-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-40"
                />
              </div>
              <div>
                <label
                  htmlFor="export-to"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  {t.export.toLabel}
                </label>
                <Input
                  id="export-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-40"
                />
              </div>
              <a
                href={filtered.length > 0 ? downloadUrl : undefined}
                download={filtered.length > 0 ? true : undefined}
                aria-disabled={filtered.length === 0}
                className={cn(
                  buttonVariants(),
                  filtered.length === 0 && "pointer-events-none opacity-50"
                )}
              >
                <Download className="h-4 w-4" />
                {t.export.downloadBtn} ({filtered.length})
              </a>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t.export.previewTitle} ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.export.emptyFiltered}
            </p>
          ) : (
            <Table regionLabel={t.export.previewTitle}>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.export.colInvoice}</TableHead>
                  <TableHead>{t.export.colSupplier}</TableHead>
                  <TableHead>{t.export.colDate}</TableHead>
                  <TableHead>{t.export.colStatus}</TableHead>
                  <TableHead className="text-right">{t.export.colAmount}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="whitespace-nowrap font-mono text-xs font-semibold">
                      {doc.doc_number ?? doc.id}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {doc.supplier?.name ?? "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      {formatDate(doc.doc_date, locale)}
                    </TableCell>
                    <TableCell>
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
                          ? t.status.approved
                          : doc.status === "disputed"
                          ? t.status.disputed
                          : t.status.needs_review_short}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono font-semibold">
                      {formatCurrency(doc.total_amount, locale)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
