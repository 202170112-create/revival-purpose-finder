import { Columns3, FileDown, FileSpreadsheet, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import type { BatchCandidateResult } from "@/lib/analyze.functions";
import type { CompanyProfile } from "@/lib/company-profile";
import { getAutoDecision, getHrDecisionLabel, type HrDecisionStatus } from "@/lib/cv-decision";
import type { HiringPolicy } from "@/lib/hiring-policy";
import { exportCandidatesPdfReport } from "@/lib/pdf-report";
import { formatSideBySideComparisonCsv, triggerFileDownload } from "@/lib/records-export";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type CandidateComparisonPanelProps = {
  candidates: BatchCandidateResult[];
  jobTitle: string;
  companyProfile: CompanyProfile;
  hiringPolicy: HiringPolicy;
  hrDecisions: Record<string, HrDecisionStatus>;
  hrNotes: Record<string, string>;
  anonymousMode: boolean;
  onRemoveCandidate: (id: string) => void;
  onClearSelection: () => void;
  onExportAudit?: (details: string) => void;
};

export function CandidateComparisonPanel({
  candidates,
  jobTitle,
  companyProfile,
  hiringPolicy,
  hrDecisions,
  hrNotes,
  anonymousMode,
  onRemoveCandidate,
  onClearSelection,
  onExportAudit,
}: CandidateComparisonPanelProps) {
  const limited = candidates.slice(0, 3);
  if (limited.length < 2) return null;

  const displayName = (item: BatchCandidateResult, index: number) =>
    anonymousMode ? `مرشح مجهول الهوية #${(index + 1).toLocaleString("ar")}` : item.candidateName;

  const allCriteria = Array.from(
    new Set(limited.flatMap((c) => c.result.criteria_breakdown.map((b) => b.criterion))),
  );

  const handleExportCsv = () => {
    const csv = formatSideBySideComparisonCsv({
      jobTitle: jobTitle.trim() || "الوظيفة المعلنة",
      anonymousMode,
      candidates: limited.map((c) => {
        const auto = getAutoDecision(c.result);
        const hrDecision = hrDecisions[c.id];
        const hrNote = hrNotes[c.id];
        return {
          candidateName: c.candidateName,
          result: c.result,
          autoDecisionLabel: auto.label,
          ...(hrDecision ? { hrDecision } : {}),
          ...(hrNote ? { hrNote } : {}),
        };
      }),
    });
    const stamp = new Date().toISOString().slice(0, 10);
    const ok = triggerFileDownload({
      filename: `nukhba-comparison-${stamp}.csv`,
      content: csv,
      mimeType: "text/csv;charset=utf-8",
    });
    if (ok) {
      onExportAudit?.(`تصدير مقارنة ${limited.length} مرشحين بصيغة Excel (.csv)`);
      toast.success("تم تصدير جدول المقارنة بصيغة Excel المتوافقة مع العربية (.csv)");
    } else {
      toast.error("تعذّر تصدير ملف المقارنة في هذا المتصفح.");
    }
  };

  const handleExportPdf = async () => {
    try {
      const { pageCount } = await exportCandidatesPdfReport({
        results: limited,
        jobTitle,
        company: companyProfile,
        hiringPolicy,
        hrDecisions,
        hrNotes,
        anonymousMode,
        reportHeading: `مقارنة مرشحين جنباً إلى جنب (${limited.length.toLocaleString("ar")} مرشحين)`,
      });
      onExportAudit?.(`تصدير مقارنة ${limited.length} مرشحين بصيغة PDF`);
      toast.success(`تم تصدير تقرير المقارنة بصيغة PDF (${pageCount.toLocaleString("ar")} صفحات)`);
    } catch {
      toast.error("تعذّر إنشاء ملف PDF للمقارنة.");
    }
  };

  return (
    <section
      className="rounded-2xl border bg-card p-6 shadow-soft space-y-5"
      aria-labelledby="side-by-side-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <Columns3 className="size-5" />
          </span>
          <div>
            <h2 id="side-by-side-heading" className="font-display text-xl text-foreground">
              مقارنة المرشحين جنباً إلى جنب ({limited.length.toLocaleString("ar")}/3)
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {anonymousMode
                ? "وضع المراجعة المجهولة مفعّل — يتم إخفاء أسماء وهوية المرشحين في المقارنة والتصدير."
                : "مقارنة تفصيلية لنسب التطابق، المعايير، الفجوات، وأسئلة المقابلة المستهدفة."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleExportCsv}>
            <FileSpreadsheet className="size-3.5" /> تصدير المقارنة Excel
          </Button>
          <Button type="button" size="sm" onClick={() => void handleExportPdf()}>
            <FileDown className="size-3.5" /> تصدير المقارنة PDF
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onClearSelection}>
            مسح التحديد
          </Button>
        </div>
      </div>

      <div className={`grid gap-4 ${limited.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
        {limited.map((item, idx) => {
          const auto = getAutoDecision(item.result);
          const hrDecision = hrDecisions[item.id];
          const compliance = item.result.policy_compliance;
          const metPolicy = compliance.filter((c) => c.status === "met").length;

          return (
            <article
              key={item.id}
              className="flex flex-col rounded-xl border bg-muted/25 p-4 space-y-4"
            >
              <div className="flex items-start justify-between gap-2 border-b pb-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="tabular-nums text-[11px]">
                      #{(idx + 1).toLocaleString("ar")}
                    </Badge>
                    <h3 className="font-display text-base font-bold text-foreground truncate">
                      {displayName(item, idx)}
                    </h3>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {hrDecision
                      ? `قرار HR: ${getHrDecisionLabel(hrDecision)}`
                      : `التوصية: ${auto.label}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveCandidate(item.id)}
                  aria-label={`إزالة ${displayName(item, idx)} من المقارنة`}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">نسبة التطابق الكلية</span>
                  <span className="font-display text-lg font-bold text-primary tabular-nums">
                    {item.result.match_score}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${item.result.match_score}%` }}
                  />
                </div>
              </div>

              <div className="rounded-lg border bg-background px-3 py-2 text-xs flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <ShieldCheck className="size-3.5 text-primary" /> سياسة الشركة:
                </span>
                <span className="font-medium tabular-nums">
                  {compliance.length === 0
                    ? "السياسة القياسية للوظيفة"
                    : `${metPolicy.toLocaleString("ar")}/${compliance.length.toLocaleString("ar")} مستوفى`}
                </span>
              </div>

              {allCriteria.length > 0 && (
                <div className="space-y-2 border-t pt-3">
                  <p className="font-display text-xs font-semibold text-foreground">
                    تقييم المعايير الفردية
                  </p>
                  <ul className="space-y-2">
                    {allCriteria.map((criterion) => {
                      const entry = item.result.criteria_breakdown.find(
                        (b) => b.criterion === criterion,
                      );
                      return (
                        <li
                          key={criterion}
                          className="rounded-lg border bg-background p-2 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium truncate">{criterion}</span>
                            <span className="font-bold tabular-nums text-primary shrink-0">
                              {entry ? `${entry.score}%` : "—"}
                            </span>
                          </div>
                          {entry && (
                            <p className="text-[11px] leading-4 text-muted-foreground line-clamp-2">
                              {entry.justification}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="space-y-2 border-t pt-3 text-xs">
                <div>
                  <span className="font-semibold text-success">أبرز نقطة قوة: </span>
                  <span className="text-muted-foreground">
                    {item.result.strengths[0] ?? "لا توجد بيانات"}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-destructive">أبرز فجوة: </span>
                  <span className="text-muted-foreground">
                    {item.result.gaps[0] ?? "لا توجد فجوات جوهرية"}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-primary">أهم سؤال للمقابلة: </span>
                  <span className="text-muted-foreground">
                    {item.result.interview_questions[0] ?? "—"}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
