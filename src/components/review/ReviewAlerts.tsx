import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { AlertRecord, AlertType } from "@/types/database";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  price_hike: "Subida de precio",
  qty_mismatch: "Discrepancia de cantidad",
  handwritten_issue: "Incidencia manuscrita",
  missing_albaran: "Falta albarán",
  duplicate_doc: "Documento duplicado",
};

interface ReviewAlertsProps {
  alerts: AlertRecord[];
  handwrittenNotes: string | null;
}

export function ReviewAlerts({ alerts, handwrittenNotes }: ReviewAlertsProps) {
  const openAlerts = alerts.filter((a) => !a.resolved);

  return (
    <div className="space-y-2.5">
      {openAlerts.length > 0 ? (
        openAlerts.map((alert) => (
          <div
            key={alert.id}
            className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3.5"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-red-800">
                  {ALERT_TYPE_LABELS[alert.alert_type]}
                </p>
                <p className="mt-0.5 text-sm text-red-900">{alert.message}</p>
              </div>
            </div>
            {alert.financial_impact ? (
              <Badge variant="destructive" className="shrink-0 font-mono">
                {formatCurrency(alert.financial_impact)}
              </Badge>
            ) : null}
          </div>
        ))
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Sin discrepancias abiertas en este documento.</span>
        </div>
      )}

      {handwrittenNotes ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          <strong>Anotación manuscrita detectada:</strong> {handwrittenNotes}
        </div>
      ) : null}
    </div>
  );
}
