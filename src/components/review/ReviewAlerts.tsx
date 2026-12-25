"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { AlertRecord } from "@/types/database";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface ReviewAlertsProps {
  alerts: AlertRecord[];
  handwrittenNotes: string | null;
}

export function ReviewAlerts({ alerts, handwrittenNotes }: ReviewAlertsProps) {
  const { locale, t } = useI18n();
  const openAlerts = alerts.filter((a) => !a.resolved);

  return (
    <div className="space-y-2.5">
      {openAlerts.length > 0 ? (
        openAlerts.map((alert) => (
          <div
            key={alert.id}
            className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3.5 dark:border-red-900/70 dark:bg-red-950/40"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-red-800 dark:text-red-300">
                  {t.alertTypes[alert.alert_type]}
                </p>
                <p className="mt-0.5 text-sm text-red-900 dark:text-red-100">
                  {alert.message}
                </p>
              </div>
            </div>
            {alert.financial_impact ? (
              <Badge variant="destructive" className="shrink-0 font-mono">
                {formatCurrency(alert.financial_impact, locale)}
              </Badge>
            ) : null}
          </div>
        ))
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{t.review.noOpenAlerts}</span>
        </div>
      )}

      {handwrittenNotes ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
          <strong>{t.review.handwrittenDetected}</strong> {handwrittenNotes}
        </div>
      ) : null}
    </div>
  );
}
