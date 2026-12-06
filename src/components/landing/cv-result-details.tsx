import { CheckCircle2, CircleAlert, Quote, ShieldCheck, XCircle } from "lucide-react";
import type {
  AnalysisResult,
  CriterionBreakdownItem,
  PolicyComplianceItem,
} from "@/lib/analyze.functions";
import { getAutoDecision } from "@/lib/cv-decision";

export function DecisionPill({
  tier,
  label,
  compact = false,
}: {
  tier: "recommended" | "review" | "reject";
  label: string;
  compact?: boolean;
}) {
  const styles =
    tier === "recommended"
      ? "border-success/35 bg-success/12 text-success"
      : tier === "review"
        ? "border-accent/55 bg-accent/20 text-accent-foreground"
        : "border-destructive/35 bg-destructive/12 text-destructive";

  const Icon = tier === "recommended" ? CheckCircle2 : tier === "review" ? CircleAlert : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${
        compact ? "px-2.5 py-0.5 text-xs" : "px-3.5 py-1 text-sm"
      } ${styles}`}
    >
      <Icon className={compact ? "size-3.5 shrink-0" : "size-4 shrink-0"} />
      <span>{label}</span>
    </span>
  );
}

export function CvResultDetails({ r }: { r: AnalysisResult }) {
  const autoDecision = getAutoDecision(r);
  const tone =
    autoDecision.tier === "recommended"
      ? "text-success"
      : autoDecision.tier === "review"
        ? "text-accent-foreground"
        : "text-destructive";

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center gap-6 rounded-2xl border bg-card p-6 shadow-soft">
        <div className={`font-display text-6xl font-bold tabular-nums ${tone}`}>
          {r.match_score}%
        </div>
        <div className="w-full min-w-0 sm:flex-1 sm:min-w-[220px] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-lg">نسبة التطابق</p>
            <DecisionPill tier={autoDecision.tier} label={autoDecision.label} />
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary" style={{ width: `${r.match_score}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">{autoDecision.reason}</p>
        </div>
      </div>

      {r.criteria_breakdown && r.criteria_breakdown.length > 0 && (
        <CriteriaBreakdownCard items={r.criteria_breakdown} />
      )}

      {r.policy_compliance.length > 0 && <PolicyComplianceCard items={r.policy_compliance} />}

      <div className="grid gap-5 md:grid-cols-2">
        <ResultListCard title="نقاط القوة" items={r.strengths} marker="✓" />
        <ResultListCard title="نقاط النقص والفجوات" items={r.gaps} marker="!" />
      </div>
      <ResultListCard
        title="أسئلة المقابلة الأولية (المستهدفة للفجوات)"
        items={r.interview_questions}
        numbered
      />
      <div className="rounded-2xl border bg-card p-6">
        <h3 className="font-display text-lg mb-4">خطة التهيئة للأسبوع الأول</h3>
        <div className="grid gap-5 md:grid-cols-2">
          <OnboardingPhaseCard title="اليوم 1-2" items={r.onboarding.days_1_2} />
          <OnboardingPhaseCard title="اليوم 3-5" items={r.onboarding.days_3_5} />
        </div>
      </div>
    </section>
  );
}

function CriteriaBreakdownCard({ items }: { items: CriterionBreakdownItem[] }) {
  return (
    <div className="rounded-2xl border bg-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <h3 className="font-display text-lg">تفصيل الدرجات حسب معايير الوظيفة</h3>
          <p className="text-xs text-muted-foreground">
            تقييم مستقل لكل بند من متطلبات الوظيفة مع المبرر العربي والاقتباس الدال من السيرة.
          </p>
        </div>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {items.length.toLocaleString("ar")} معايير مقيمة
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {items.map((item, idx) => {
          const isMet = item.status === "met";
          const isPartial = item.status === "partial";
          const barColor = isMet ? "bg-success" : isPartial ? "bg-accent" : "bg-destructive";
          const statusLabel = isMet ? "مستوفى" : isPartial ? "جزئي" : "غير مستوفى";
          const statusTone = isMet
            ? "text-success"
            : isPartial
              ? "text-accent-foreground"
              : "text-destructive";

          return (
            <article key={idx} className="rounded-xl border bg-muted/25 p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-foreground leading-5">
                  {item.criterion}
                </h4>
                <span className={`shrink-0 text-xs font-bold tabular-nums ${statusTone}`}>
                  {item.score}% · {statusLabel}
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className={`h-full ${barColor}`} style={{ width: `${item.score}%` }} />
              </div>

              <p className="text-xs leading-5 text-foreground">{item.justification}</p>

              <blockquote className="flex items-start gap-1.5 rounded-lg border bg-background px-2.5 py-2 text-[11px] leading-5 text-muted-foreground">
                <Quote className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <span>{item.evidence_quote}</span>
              </blockquote>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function PolicyComplianceCard({ items }: { items: PolicyComplianceItem[] }) {
  const metCount = items.filter((item) => item.status === "met").length;
  const missingCount = items.filter((item) => item.status === "missing").length;

  return (
    <div className="rounded-2xl border bg-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-primary" />
          <h3 className="font-display text-lg">توافق مع سياسة الشركة</h3>
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">
          مستوفى {metCount.toLocaleString("ar")} من {items.length.toLocaleString("ar")}
          {missingCount > 0 ? ` · ${missingCount.toLocaleString("ar")} غير مستوفى` : ""}
        </p>
      </div>

      <ul className="divide-y">
        {items.map((item, idx) => {
          const isMet = item.status === "met";
          const isPartial = item.status === "partial";

          return (
            <li
              key={idx}
              className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {isMet ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                ) : isPartial ? (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-accent-foreground" />
                ) : (
                  <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{item.rule}</p>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{item.note}</p>
                </div>
              </div>
              <span
                className={`shrink-0 text-xs font-semibold ${
                  isMet ? "text-success" : isPartial ? "text-accent-foreground" : "text-destructive"
                }`}
              >
                {isMet ? "مستوفى" : isPartial ? "جزئي" : "غير مستوفى"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ResultListCard({
  title,
  items,
  marker,
  numbered,
}: {
  title: string;
  items: string[];
  marker?: string;
  numbered?: boolean;
}) {
  return (
    <div className="rounded-2xl border bg-card p-6">
      <h3 className="font-display text-lg mb-3">{title}</h3>
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground">
              {numbered ? i + 1 : marker}
            </span>
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OnboardingPhaseCard({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl bg-muted p-4">
      <p className="mb-2 inline-block rounded-full bg-accent px-3 py-0.5 text-sm font-bold text-accent-foreground">
        {title.split(" ")[0]} <bdi dir="ltr">{title.split(" ")[1]}</bdi>
      </p>
      <ul className="list-disc space-y-1 ps-5">
        {items.map((it, i) => (
          <li key={i}>{it}</li>
        ))}
      </ul>
    </div>
  );
}
