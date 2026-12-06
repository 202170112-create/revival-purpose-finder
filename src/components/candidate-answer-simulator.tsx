import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { nanoid } from "nanoid";
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  CircleAlert,
  Eye,
  EyeOff,
  History,
  Loader2,
  RefreshCw,
  Send,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { evaluateCandidateAnswer } from "@/lib/analyze.functions";
import { extractHandbookScenarios, type AnswerEvaluationResult } from "@/lib/answer-simulator";
import type { VaultSimulatorRecord } from "@/lib/records-vault";
import {
  appendSimulatorHistory,
  getEmployeeScoreSummary,
  loadSimulatorHistory,
  type SimulatorHistoryEntry,
} from "@/lib/simulator-history";

type CandidateAnswerSimulatorProps = {
  companyId?: string;
  handbook: string;
  candidateName?: string;
  jobTitle?: string;
  onEvaluationSaved?: (record: VaultSimulatorRecord) => void;
};

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ar", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function CandidateAnswerSimulator({
  companyId = "comp-nukhba",
  handbook,
  candidateName,
  jobTitle,
  onEvaluationSaved,
}: CandidateAnswerSimulatorProps) {
  const runEvaluation = useServerFn(evaluateCandidateAnswer);

  const extraction = useMemo(() => extractHandbookScenarios(handbook), [handbook]);
  const scenarios = extraction.ok ? extraction.scenarios : [];

  const [employeeNameInput, setEmployeeNameInput] = useState(
    () => candidateName?.trim() || "موظف جديد",
  );
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [showReference, setShowReference] = useState(false);
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<AnswerEvaluationResult | null>(null);
  const [historyEntries, setHistoryEntries] = useState<SimulatorHistoryEntry[]>(() =>
    loadSimulatorHistory(companyId),
  );
  const [historyFilterEmployee, setHistoryFilterEmployee] = useState<string>("all");

  useEffect(() => {
    if (candidateName?.trim()) {
      setEmployeeNameInput(candidateName.trim());
    }
  }, [candidateName]);

  useEffect(() => {
    setHistoryEntries(loadSimulatorHistory(companyId));
    setHistoryFilterEmployee("all");
  }, [companyId]);

  useEffect(() => {
    setSelectedIndex(0);
    setShowReference(false);
    setEvaluation(null);
    setEvalError(null);
    setValidationError(null);
  }, [handbook]);

  const activeScenario = scenarios[selectedIndex] ?? scenarios[0];

  const distinctEmployees = useMemo(() => {
    return Array.from(new Set(historyEntries.map((item) => item.employeeName)));
  }, [historyEntries]);

  const scopedHistory = useMemo(() => {
    if (historyFilterEmployee === "all") return historyEntries;
    return historyEntries.filter((item) => item.employeeName === historyFilterEmployee);
  }, [historyEntries, historyFilterEmployee]);

  const scoreSummary = useMemo(() => getEmployeeScoreSummary(scopedHistory), [scopedHistory]);

  const handleSelectScenario = (index: number) => {
    setSelectedIndex(index);
    setShowReference(false);
    setEvaluation(null);
    setEvalError(null);
    setValidationError(null);
  };

  const handleEvaluate = async () => {
    if (loading) return;
    if (!extraction.ok || !activeScenario) {
      setValidationError(
        extraction.ok ? "لا يوجد موقف تطبيقي مستخرج من دليل العمل." : extraction.reason,
      );
      return;
    }

    const trimmedAnswer = answer.trim();
    if (!trimmedAnswer) {
      setValidationError("يرجى كتابة إجابة المرشح أو الموظف الجديد قبل التقييم.");
      return;
    }

    const resolvedEmployeeName = employeeNameInput.trim() || "موظف جديد";
    const resolvedJobTitle = jobTitle?.trim() || "غير محدد";

    setValidationError(null);
    setEvalError(null);
    setLoading(true);

    try {
      const response = await runEvaluation({
        data: {
          handbook,
          scenarioQuestion: activeScenario.question,
          sourceExcerpt: activeScenario.sourceExcerpt,
          candidateAnswer: trimmedAnswer,
        },
      });
      if (response.ok) {
        setEvaluation(response.evaluation);
        setShowReference(true);
        const updatedHistory = appendSimulatorHistory({
          companyId,
          employeeName: resolvedEmployeeName,
          jobTitle: resolvedJobTitle,
          scenarioTitle: activeScenario.title,
          scenarioQuestion: activeScenario.question,
          evaluation: response.evaluation,
        });
        setHistoryEntries(updatedHistory);
        onEvaluationSaved?.({
          id: `sim-${nanoid(8)}`,
          candidateName: resolvedEmployeeName,
          jobTitle: resolvedJobTitle,
          scenarioTitle: activeScenario.title,
          scenarioQuestion: activeScenario.question,
          candidateAnswer: trimmedAnswer,
          score: response.evaluation.score,
          status: response.evaluation.status,
          correctiveGuidance: response.evaluation.corrective_guidance,
          evaluatedAt: new Date().toISOString(),
        });
      } else {
        setEvalError(response.error);
      }
    } catch {
      setEvalError("تعذّر الاتصال بخدمة التقييم. يرجى إعادة المحاولة.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section
        className="rounded-2xl border bg-card p-6 shadow-soft space-y-5"
        aria-labelledby="simulator-heading"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              <BookOpenCheck className="size-5 text-primary" />
            </span>
            <div>
              <h2 id="simulator-heading" className="font-display text-xl text-foreground">
                محاكي تأهيل الموظف الجديد — تقييم الإجابة
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                موقف تدريبي مستخرج حصرياً من «دليل العمل الداخلي» لقياس التزام
                {employeeNameInput.trim()
                  ? ` «${employeeNameInput.trim()}»`
                  : " الموظف الجديد"}{" "}
                بسياسات الشركة الفعلية.
              </p>
            </div>
          </div>
          <Badge variant="secondary">محاكي تأهيل الموظف الجديد</Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sim-employee-name">اسم الموظف الجديد / المرشح المُختبر</Label>
            <Input
              id="sim-employee-name"
              value={employeeNameInput}
              onChange={(e) => setEmployeeNameInput(e.target.value)}
              placeholder="مثال: عمر حسن"
              maxLength={120}
            />
          </div>
          <div className="flex items-end text-xs text-muted-foreground pb-2">
            تُحفظ كل محاولة تقييم تلقائياً باسم الموظف لمتابعة تطور درجاته عبر الوقت.
          </div>
        </div>

        {!extraction.ok ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-accent bg-accent/15 p-4 text-sm text-accent-foreground"
          >
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <div className="space-y-1">
              <p className="font-semibold">مقتطف دليل العمل غير كافٍ لتوليد موقف تطبيقي</p>
              <p className="text-xs leading-5">{extraction.reason}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {scenarios.length > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="tablist"
                  aria-label="المواقف المستخرجة من الدليل"
                >
                  {scenarios.map((sc, index) => (
                    <Button
                      key={sc.id}
                      type="button"
                      size="sm"
                      variant={selectedIndex === index ? "default" : "outline"}
                      onClick={() => handleSelectScenario(index)}
                      className="text-xs whitespace-nowrap"
                    >
                      موقف {(index + 1).toLocaleString("ar")}
                    </Button>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleSelectScenario((selectedIndex + 1) % scenarios.length)}
                  className="text-xs"
                >
                  <RefreshCw className="size-3.5" /> موقف آخر من الدليل
                </Button>
              </div>
            )}

            {activeScenario && (
              <div className="rounded-xl border bg-muted/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-primary">{activeScenario.title}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowReference((prev) => !prev)}
                    className="h-7 gap-1.5 text-xs whitespace-nowrap"
                  >
                    {showReference || evaluation !== null ? (
                      <>
                        <EyeOff className="size-3.5" /> إخفاء المرجع
                      </>
                    ) : (
                      <>
                        <Eye className="size-3.5" /> عرض المرجع من الدليل
                      </>
                    )}
                  </Button>
                </div>
                <p className="text-sm font-medium leading-6 text-foreground">
                  {activeScenario.question}
                </p>
                {showReference || evaluation !== null ? (
                  <div className="rounded-lg border bg-background px-3 py-2.5 text-xs leading-5 text-muted-foreground">
                    <span className="font-semibold text-foreground">النص المرجعي في الدليل: </span>
                    {activeScenario.sourceExcerpt}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    النص المرجعي في الدليل مخفي افتراضياً ليكون التقييم حقيقياً؛ سيظهر تلقائياً بعد
                    الضغط على «تقييم الإجابة» أو عند طلب عرضه.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="candidate-simulator-answer">إجابة المرشح أو الموظف الجديد</Label>
              <Textarea
                id="candidate-simulator-answer"
                rows={4}
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="اكتب إجابة المرشح حول كيفية التصرف أو تطبيق الإجراء المذكور في الدليل..."
                maxLength={4000}
                disabled={loading}
              />
            </div>

            {validationError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm font-medium text-destructive"
              >
                {validationError}
              </div>
            )}

            {loading && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2.5 rounded-xl border bg-muted/50 p-3 text-sm text-foreground"
              >
                <Loader2 className="size-4 animate-spin text-primary shrink-0" />
                <span>جاري مطابقة إجابة المرشح مع مقتطف دليل العمل الداخلي...</span>
              </div>
            )}

            {evalError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive bg-destructive/10 p-3.5 text-sm text-destructive"
              >
                <span className="font-medium">{evalError}</span>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => void handleEvaluate()}
                  disabled={loading}
                >
                  إعادة المحاولة
                </Button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                يتم التقييم استناداً إلى نص الدليل المرفق فقط دون افتراض أي سياسات إضافية.
              </p>
              <Button
                type="button"
                onClick={() => void handleEvaluate()}
                disabled={loading}
                className="whitespace-nowrap"
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> جاري التقييم...
                  </>
                ) : (
                  <>
                    <Send className="size-4" /> تقييم الإجابة
                  </>
                )}
              </Button>
            </div>

            {evaluation && (
              <div
                className="rounded-xl border bg-background p-5 space-y-4"
                aria-live="polite"
                aria-label="نتيجة تقييم الإجابة"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                  <div className="flex items-center gap-2.5">
                    {evaluation.status === "مطابق للدليل" ? (
                      <CheckCircle2 className="size-5 text-success shrink-0" />
                    ) : evaluation.status === "مطابق جزئياً" ? (
                      <CircleAlert className="size-5 text-accent-foreground shrink-0" />
                    ) : (
                      <XCircle className="size-5 text-destructive shrink-0" />
                    )}
                    <span
                      className={`font-display text-base font-bold ${
                        evaluation.status === "مطابق للدليل"
                          ? "text-success"
                          : evaluation.status === "مطابق جزئياً"
                            ? "text-accent-foreground"
                            : "text-destructive"
                      }`}
                    >
                      {evaluation.status}
                    </span>
                  </div>
                  <span className="font-display text-xl font-bold tabular-nums text-foreground">
                    التطابق مع الدليل: {evaluation.score}%
                  </span>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border bg-card p-4 space-y-2">
                    <h3 className="font-display text-sm font-semibold text-success">
                      ما الذي أصاب فيه المرشح
                    </h3>
                    <ul className="space-y-1.5 text-sm leading-6">
                      {evaluation.correct_points.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-1 size-3.5 shrink-0 text-success" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border bg-card p-4 space-y-2">
                    <h3 className="font-display text-sm font-semibold text-destructive">
                      ما الذي ينقصه أو يخالف الدليل
                    </h3>
                    <ul className="space-y-1.5 text-sm leading-6">
                      {evaluation.missing_or_conflicting.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CircleAlert className="mt-1 size-3.5 shrink-0 text-destructive" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-xl border bg-muted/40 p-4 space-y-1">
                  <h3 className="font-display text-sm font-semibold text-foreground">
                    توجيه تصحيحي مختصر
                  </h3>
                  <p className="text-sm leading-6 text-muted-foreground">
                    {evaluation.corrective_guidance}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section
        className="rounded-2xl border bg-card p-6 shadow-soft space-y-4"
        aria-labelledby="sim-history-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
          <div className="flex items-center gap-2.5">
            <History className="size-5 text-primary" />
            <div>
              <h3 id="sim-history-heading" className="font-display text-lg">
                سجل التقييمات وتطور الدرجات عبر الوقت
              </h3>
              <p className="text-xs text-muted-foreground">
                متابعة نتائج محاكي تأهيل الموظف الجديد لكل موظف عبر المحاولات المتتالية.
              </p>
            </div>
          </div>

          {distinctEmployees.length > 0 && (
            <select
              value={historyFilterEmployee}
              onChange={(e) => setHistoryFilterEmployee(e.target.value)}
              aria-label="تصفية سجل التقييمات حسب الموظف"
              className="h-9 rounded-md border border-input bg-background px-3 text-xs"
            >
              <option value="all">
                جميع الموظفين ({historyEntries.length.toLocaleString("ar")})
              </option>
              {distinctEmployees.map((emp) => (
                <option key={emp} value={emp}>
                  {emp}
                </option>
              ))}
            </select>
          )}
        </div>

        {scoreSummary.attempts === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            لم تُسجّل تقييمات بعد لهذه الشركة. عند تقييم أول إجابة سيظهر هنا منحنى تطور الدرجات.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border bg-muted/30 p-3.5">
                <p className="text-xs text-muted-foreground">عدد المحاولات المسجلة</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                  {scoreSummary.attempts.toLocaleString("ar")}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3.5">
                <p className="text-xs text-muted-foreground">متوسط الدرجات</p>
                <p className="mt-1 font-display text-2xl font-bold text-primary tabular-nums">
                  {scoreSummary.averageScore}%
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3.5">
                <p className="text-xs text-muted-foreground">أحدث درجة وتطور الأداء</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-display text-2xl font-bold tabular-nums">
                    {scoreSummary.latestScore ?? 0}%
                  </span>
                  {scoreSummary.deltaFromPrevious !== null && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                        scoreSummary.deltaFromPrevious >= 0 ? "text-success" : "text-destructive"
                      }`}
                    >
                      <TrendingUp className="size-3.5" />
                      {scoreSummary.deltaFromPrevious >= 0
                        ? `+${scoreSummary.deltaFromPrevious}%`
                        : `${scoreSummary.deltaFromPrevious}%`}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border bg-muted/20 p-4">
              <p className="text-xs font-semibold text-foreground">المخطط الزمني للدرجات</p>
              <div className="flex items-end gap-2 h-24 pt-2">
                {scoreSummary.chronological.slice(-12).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-1 flex-col items-center justify-end gap-1 min-w-[26px]"
                    title={`${item.employeeName}: ${item.score}%`}
                  >
                    <span className="text-[10px] font-bold tabular-nums text-foreground">
                      {item.score}%
                    </span>
                    <div
                      className={`w-full rounded-t transition-all ${
                        item.score >= 80
                          ? "bg-success"
                          : item.score >= 55
                            ? "bg-accent"
                            : "bg-destructive"
                      }`}
                      style={{ height: `${Math.max(10, Math.round(item.score * 0.6))}px` }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <ul className="divide-y rounded-xl border">
              {scopedHistory.slice(0, 8).map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-foreground">{entry.employeeName}</span>
                    <span className="mx-1.5 text-muted-foreground">·</span>
                    <span className="text-muted-foreground">{entry.scenarioTitle}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="text-muted-foreground">
                      {formatShortDate(entry.evaluatedAt)}
                    </span>
                    <span className="font-display font-bold text-primary">{entry.score}%</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
