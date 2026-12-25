"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, FileText, Search } from "lucide-react";
import type { DocumentStatus, DocumentWithRelations } from "@/types/database";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

interface DocumentsTableClientProps {
  documents: DocumentWithRelations[];
}

export function DocumentsTableClient({ documents }: DocumentsTableClientProps) {
  const { locale, t } = useI18n();
  const [filter, setFilter] = React.useState("all");
  const [query, setQuery] = React.useState("");

  function statusBadge(status: DocumentStatus) {
    switch (status) {
      case "approved":
        return <Badge variant="success">{t.status.approved}</Badge>;
      case "disputed":
        return <Badge variant="destructive">{t.status.disputed}</Badge>;
      case "needs_review":
        return <Badge variant="warning">{t.status.needs_review}</Badge>;
      default:
        return <Badge variant="secondary">{t.status.processing}</Badge>;
    }
  }

  const withAlertsCount = documents.filter((d) =>
    d.alerts.some((a) => !a.resolved)
  ).length;
  const handwrittenCount = documents.filter(
    (d) =>
      Boolean(d.handwritten_notes) ||
      d.alerts.some((a) => a.alert_type === "handwritten_issue")
  ).length;
  const approvedCount = documents.filter((d) => d.status === "approved").length;

  const filtered = documents.filter((doc) => {
    if (filter === "alerts" && !doc.alerts.some((a) => !a.resolved)) return false;
    if (
      filter === "handwritten" &&
      !doc.handwritten_notes &&
      !doc.alerts.some((a) => a.alert_type === "handwritten_issue")
    ) {
      return false;
    }
    if (filter === "approved" && doc.status !== "approved") return false;

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const hay = `${doc.doc_number ?? ""} ${doc.supplier?.name ?? ""} ${doc.supplier?.tax_id ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div>
          <CardTitle>{t.dashboard.tableTitle}</CardTitle>
          <CardDescription>{t.dashboard.tableSubtitle}</CardDescription>
        </div>

        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <Tabs
            value={filter}
            onValueChange={setFilter}
            items={[
              { value: "all", label: t.dashboard.filterAll, count: documents.length },
              { value: "alerts", label: t.dashboard.filterAlerts, count: withAlertsCount },
              { value: "handwritten", label: t.dashboard.filterHandwritten, count: handwrittenCount },
              { value: "approved", label: t.dashboard.filterApproved, count: approvedCount },
            ]}
          />

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.dashboard.searchPlaceholder}
              className="pl-9"
            />
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t.dashboard.emptySearch}
          </p>
        ) : (
          <Table regionLabel={t.dashboard.tableTitle}>
            <TableHeader>
              <TableRow>
                <TableHead>{t.dashboard.colDoc}</TableHead>
                <TableHead>{t.dashboard.colSupplier}</TableHead>
                <TableHead>{t.dashboard.colDate}</TableHead>
                <TableHead className="text-right">{t.dashboard.colAmount}</TableHead>
                <TableHead>{t.dashboard.colAlerts}</TableHead>
                <TableHead>{t.dashboard.colStatus}</TableHead>
                <TableHead className="text-right">{t.dashboard.colAction}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((doc) => {
                const openAlerts = doc.alerts.filter((a) => !a.resolved);
                const impact = openAlerts.reduce(
                  (sum, a) => sum + (a.financial_impact ?? 0),
                  0
                );
                return (
                  <TableRow
                    key={doc.id}
                    className={
                      openAlerts.length > 0
                        ? "bg-red-50/40 dark:bg-red-950/25"
                        : undefined
                    }
                  >
                    <TableCell className="whitespace-nowrap font-medium">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                        <div>
                          <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {doc.doc_number ?? doc.id}
                          </div>
                          <div className="text-[11px] uppercase text-slate-500 dark:text-slate-400">
                            {doc.doc_type === "albaran"
                              ? t.docType.albaran
                              : t.docType.factura}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {doc.supplier?.name ?? t.dashboard.noSupplier}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      {formatDate(doc.doc_date, locale)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono font-semibold">
                      {formatCurrency(doc.total_amount, locale)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {openAlerts.length > 0 ? (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {openAlerts.length}{" "}
                            {openAlerts.length === 1
                              ? t.dashboard.alertCountSingular
                              : t.dashboard.alertCountPlural}
                            {impact > 0
                              ? ` (${formatCurrency(impact, locale)})`
                              : ""}
                          </span>
                        </div>
                      ) : doc.handwritten_notes ? (
                        <Badge variant="warning">{t.dashboard.handwrittenBadge}</Badge>
                      ) : (
                        <span className="text-xs text-emerald-700 dark:text-emerald-400">
                          {t.dashboard.noIssues}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{statusBadge(doc.status)}</TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/review/${doc.id}`}
                        className={buttonVariants({
                          size: "sm",
                          variant: openAlerts.length > 0 ? "destructive" : "outline",
                        })}
                      >
                        {t.dashboard.reviewBtn}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
