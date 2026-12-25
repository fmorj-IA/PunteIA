import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Euro,
  PiggyBank,
  UploadCloud,
} from "lucide-react";
import { getDashboardStats, listDocuments } from "@/lib/demoStore";
import { getServerI18n } from "@/lib/i18n/server";
import { formatCurrency } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DocumentsTableClient } from "@/components/dashboard/DocumentsTableClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { locale, t } = await getServerI18n();
  const stats = getDashboardStats();
  const documents = listDocuments();

  const prioritized = [...documents].sort((a, b) => {
    const aOpen = a.alerts.filter((al) => !al.resolved).length;
    const bOpen = b.alerts.filter((al) => !al.resolved).length;
    if (bOpen !== aOpen) return bOpen - aOpen;
    return b.created_at.localeCompare(a.created_at);
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.dashboard.h1}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t.dashboard.subtitle}
          </p>
        </div>
        <Link href="/upload" className={buttonVariants()}>
          <UploadCloud className="h-4 w-4" />
          {t.dashboard.uploadCta}
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-red-200 bg-red-50/40 dark:border-red-900/60 dark:bg-red-950/30">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-red-900 dark:text-red-300">
              {t.dashboard.kpiRiskTitle}
            </CardTitle>
            <Euro className="h-4 w-4 text-red-600 dark:text-red-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-700 dark:text-red-300">
              {formatCurrency(stats.alertMoneyEur, locale)}
            </div>
            <p className="mt-1 text-xs text-red-700/80 dark:text-red-400/80">
              {t.dashboard.kpiRiskHint}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t.dashboard.kpiPendingTitle}
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats.pendingReviewCount}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.dashboard.kpiPendingHint}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t.dashboard.kpiApprovedTitle}
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats.approvedThisMonthCount}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.dashboard.kpiApprovedHint}
            </p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/30 dark:border-emerald-900/60 dark:bg-emerald-950/25">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-emerald-900 dark:text-emerald-300">
              {t.dashboard.kpiSavedTitle}
            </CardTitle>
            <PiggyBank className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
              {formatCurrency(stats.detectedSavingsEur, locale)}
            </div>
            <p className="mt-1 text-xs text-emerald-700/80 dark:text-emerald-400/80">
              {t.dashboard.kpiSavedHint}
            </p>
          </CardContent>
        </Card>
      </div>

      <DocumentsTableClient documents={prioritized} />
    </div>
  );
}
