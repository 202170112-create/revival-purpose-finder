import { Button } from "@/components/ui/button";
import type { VaultCandidateRecord } from "@/lib/records-vault";

type CandidateRecordDetailsProps = {
  detail: VaultCandidateRecord;
  visibleName: string;
  onClose: () => void;
};

export function CandidateRecordDetails({
  detail,
  visibleName,
  onClose,
}: CandidateRecordDetailsProps) {
  return (
    <div className="border-t pt-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-semibold">
            {visibleName} — {detail.jobTitle}
          </h3>
          <p className="text-xs text-muted-foreground tabular-nums">
            نسبة التطابق {detail.matchScore}% · {detail.decisionLabel}
            {detail.hrNote ? ` · ملاحظة HR: ${detail.hrNote}` : ""}
          </p>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          إغلاق التفاصيل
        </Button>
      </div>

      {detail.criteriaBreakdown && detail.criteriaBreakdown.length > 0 && (
        <div className="space-y-2 border-t pt-3">
          <p className="font-semibold text-sm text-primary">تفصيل الدرجات حسب معايير الوظيفة</p>
          <ul className="grid gap-2 md:grid-cols-2 text-xs">
            {detail.criteriaBreakdown.map((item, idx) => (
              <li key={idx} className="rounded-lg border bg-muted/25 p-3 space-y-1">
                <div className="flex items-center justify-between font-semibold">
                  <span>{item.criterion}</span>
                  <span className="tabular-nums text-primary">{item.score}%</span>
                </div>
                <p className="text-muted-foreground">{item.justification}</p>
                <p className="italic text-foreground/80">
                  دليل السيرة: &quot;{item.evidence_quote}&quot;
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 text-sm">
        <div className="space-y-1.5">
          <p className="font-semibold text-success">نقاط القوة</p>
          <ul className="list-disc space-y-1 ps-5 text-muted-foreground">
            {detail.strengths.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
        </div>
        <div className="space-y-1.5">
          <p className="font-semibold text-destructive">نقاط النقص والفجوات</p>
          <ul className="list-disc space-y-1 ps-5 text-muted-foreground">
            {detail.gaps.map((g, idx) => (
              <li key={idx}>{g}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid gap-4 border-t pt-3 md:grid-cols-2 text-sm">
        <div className="space-y-1.5">
          <p className="font-semibold text-foreground">خطة التهيئة (الأيام 1–2)</p>
          <ul className="list-disc space-y-1 ps-5 text-muted-foreground">
            {detail.onboarding.days_1_2.map((d, idx) => (
              <li key={idx}>{d}</li>
            ))}
          </ul>
        </div>
        <div className="space-y-1.5">
          <p className="font-semibold text-foreground">خطة التهيئة (الأيام 3–5)</p>
          <ul className="list-disc space-y-1 ps-5 text-muted-foreground">
            {detail.onboarding.days_3_5.map((d, idx) => (
              <li key={idx}>{d}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
