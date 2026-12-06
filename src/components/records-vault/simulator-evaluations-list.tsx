import { BookOpenCheck, CheckCircle2, CircleAlert, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { VaultSimulatorRecord } from "@/lib/records-vault";
import { formatArabicDateTime } from "./utils";

type SimulatorEvaluationsListProps = {
  filteredSimulations: VaultSimulatorRecord[];
  searchQuery: string;
  normalizedQuery: string;
  canDeleteRecords: boolean;
  onClearSearch: () => void;
  onDeleteSimulation: (id: string, candidateName: string) => void;
};

export function SimulatorEvaluationsList({
  filteredSimulations,
  searchQuery,
  normalizedQuery,
  canDeleteRecords,
  onClearSearch,
  onDeleteSimulation,
}: SimulatorEvaluationsListProps) {
  if (filteredSimulations.length === 0) {
    return (
      <div className="rounded-2xl border bg-card px-6 py-10 text-center shadow-soft space-y-3">
        <BookOpenCheck className="mx-auto size-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          {normalizedQuery
            ? `لا توجد تقييمات محاكاة مطابقة للبحث «${searchQuery.trim()}».`
            : "لا توجد تقييمات محاكي تأهيل الموظف الجديد محفوظة بعد."}
        </p>
        {normalizedQuery && (
          <Button type="button" variant="outline" size="sm" onClick={onClearSearch}>
            مسح البحث وعرض الكل
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="divide-y rounded-2xl border bg-card shadow-soft">
      {filteredSimulations.map((sim) => (
        <article key={sim.id} className="p-5 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                <span>{sim.candidateName}</span>
                <span aria-hidden="true" className="text-muted-foreground">
                  ·
                </span>
                <span className="text-primary">{sim.jobTitle}</span>
                <span aria-hidden="true" className="text-muted-foreground">
                  ·
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  {sim.scenarioTitle}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {formatArabicDateTime(sim.evaluatedAt)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                  sim.status === "مطابق للدليل"
                    ? "text-success"
                    : sim.status === "مطابق جزئياً"
                      ? "text-accent-foreground"
                      : "text-destructive"
                }`}
              >
                {sim.status === "مطابق للدليل" ? (
                  <CheckCircle2 className="size-3.5" />
                ) : sim.status === "مطابق جزئياً" ? (
                  <CircleAlert className="size-3.5" />
                ) : (
                  <XCircle className="size-3.5" />
                )}
                {sim.status} ({sim.score}%)
              </span>
              {canDeleteRecords && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => onDeleteSimulation(sim.id, sim.candidateName)}
                  aria-label={`حذف تقييم ${sim.candidateName}`}
                  className="size-8 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          </div>
          <p className="text-sm text-foreground">{sim.scenarioQuestion}</p>
          <p className="text-xs leading-5 text-muted-foreground">
            <strong className="text-foreground">إجابة المرشح: </strong>
            {sim.candidateAnswer}
          </p>
          <p className="text-xs leading-5 text-muted-foreground">
            <strong className="text-foreground">التوجيه التصحيحي: </strong>
            {sim.correctiveGuidance}
          </p>
        </article>
      ))}
    </div>
  );
}
