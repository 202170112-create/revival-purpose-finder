import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Archive,
  BookOpenCheck,
  CheckCircle2,
  Columns3,
  Copy,
  FileDown,
  RotateCcw,
  Save,
  ShieldCheck,
  UserCheck,
  UserPlus,
  XCircle,
} from "lucide-react";
import { CandidateComparisonPanel } from "@/components/candidate-comparison-panel";
import { PdfExportDialog } from "@/components/pdf-export-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { BatchCandidateResult } from "@/lib/analyze.functions";
import type { CompanyProfile } from "@/lib/company-profile";
import {
  buildRecommendationSummary,
  getAutoDecision,
  getHrDecisionLabel,
  HR_DECISION_OPTIONS,
  type HrDecisionStatus,
} from "@/lib/cv-decision";
import type { HiringPolicy } from "@/lib/hiring-policy";
import type { AuditActionType } from "@/lib/privacy-governance";
import type { WorkspaceModuleId } from "@/lib/workspace-auth";
import { CvResultDetails, DecisionPill } from "./cv-result-details";

type CvScreeningResultsProps = {
  error: string | null;
  loading: boolean;
  jobTitle: string;
  companyProfile: CompanyProfile;
  hiringPolicy: HiringPolicy;
  policyActive: boolean;
  canAccessRecords: boolean;
  canSetHrDecision: boolean;
  anonymousMode: boolean;
  results: BatchCandidateResult[];
  filteredResults: BatchCandidateResult[];
  displayedDetailedResults: BatchCandidateResult[];
  comparedCandidates: BatchCandidateResult[];
  selectedResultId: string | null;
  selectedCompareIds: string[];
  showAllDetails: boolean;
  hrDecisions: Record<string, HrDecisionStatus>;
  hrNotes: Record<string, string>;
  hrFilter: "all" | HrDecisionStatus;
  savingMap: Record<string, boolean>;
  savedMap: Record<string, string>;
  saveErrorMap: Record<string, string>;
  pdfDialogOpen: boolean;
  pdfTargetCandidateId: string | null;
  getVisibleCandidateName: (item: BatchCandidateResult, rankIndex: number) => string;
  onRetryRun: () => void;
  onOpenPdfExport: (candidateId: string | null) => void;
  onPdfDialogOpenChange: (open: boolean) => void;
  onOpenModule: (moduleId: WorkspaceModuleId) => void;
  onScreenAnotherCandidate: () => void;
  onSelectTopCompare: () => void;
  onToggleCompareCandidate: (candidateId: string, checked: boolean) => void;
  onRemoveCompareCandidate: (candidateId: string) => void;
  onClearCompareSelection: () => void;
  onSetHrFilter: (filter: "all" | HrDecisionStatus) => void;
  onSelectResult: (candidateId: string) => void;
  onToggleShowAllDetails: () => void;
  onCopyReport: (item: BatchCandidateResult, rankIndex: number) => void;
  onSaveRecord: (item: BatchCandidateResult) => void;
  onAcceptCandidate: (item: BatchCandidateResult, rankIndex: number) => void;
  onResultNameEdit: (candidateId: string, nextName: string) => void;
  onSetHrDecision: (candidateId: string, candidateName: string, status: HrDecisionStatus) => void;
  onHrNoteChange: (candidateId: string, note: string) => void;
  onCompanyProfileChange: (nextProfile: CompanyProfile) => Promise<void>;
  onRecordAudit: (action: AuditActionType, targetLabel: string, details: string) => void;
};

export function CvScreeningResults({
  error,
  loading,
  jobTitle,
  companyProfile,
  hiringPolicy,
  policyActive,
  canAccessRecords,
  canSetHrDecision,
  anonymousMode,
  results,
  filteredResults,
  displayedDetailedResults,
  comparedCandidates,
  selectedResultId,
  selectedCompareIds,
  showAllDetails,
  hrDecisions,
  hrNotes,
  hrFilter,
  savingMap,
  savedMap,
  saveErrorMap,
  pdfDialogOpen,
  pdfTargetCandidateId,
  getVisibleCandidateName,
  onRetryRun,
  onOpenPdfExport,
  onPdfDialogOpenChange,
  onOpenModule,
  onScreenAnotherCandidate,
  onSelectTopCompare,
  onToggleCompareCandidate,
  onRemoveCompareCandidate,
  onClearCompareSelection,
  onSetHrFilter,
  onSelectResult,
  onToggleShowAllDetails,
  onCopyReport,
  onSaveRecord,
  onAcceptCandidate,
  onResultNameEdit,
  onSetHrDecision,
  onHrNoteChange,
  onCompanyProfileChange,
  onRecordAudit,
}: CvScreeningResultsProps) {
  return (
    <>
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive bg-destructive/10 p-4 text-destructive"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="size-5 shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
          <Button variant="destructive" onClick={onRetryRun} disabled={loading}>
            <RotateCcw className="size-4" /> إعادة المحاولة
          </Button>
        </div>
      )}

      {results.length > 0 && (
        <section className="space-y-6" aria-label="نتائج الفرز والترتيب">
          <div className="rounded-2xl border bg-card p-5 shadow-soft space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl">جدول المقارنة والترتيب</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  مرتب تلقائياً من أعلى نسبة تطابق إلى أدنى نسبة
                  {policyActive ? " مع إبراز مدى الالتزام بسياسة التوظيف الخاصة بالشركة" : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={policyActive ? "default" : "secondary"}>
                  {policyActive ? "تقييم مقيّد بسياسة الشركة" : "تقييم وفق السياسة القياسية للوظيفة"}
                </Badge>
                {results.length >= 2 && (
                  <Button type="button" size="sm" variant="outline" onClick={onSelectTopCompare}>
                    <Columns3 className="size-3.5" /> مقارنة أعلى{" "}
                    {Math.min(3, results.length).toLocaleString("ar")} مرشحين
                  </Button>
                )}
                <Button type="button" size="sm" onClick={() => onOpenPdfExport(null)}>
                  <FileDown className="size-3.5" /> تصدير التقرير النهائي PDF
                </Button>
                {canAccessRecords && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenModule("records")}
                  >
                    <Archive className="size-3.5" /> السجلات المحفوظة
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenModule("simulator")}
                >
                  <BookOpenCheck className="size-3.5" /> محاكي التأهيل
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onScreenAnotherCandidate}
                >
                  <UserPlus className="size-3.5" /> فحص مرشح آخر لنفس الوظيفة
                </Button>
              </div>
            </div>

            {results.length > 1 && (
              <div
                className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/60 p-1.5"
                role="group"
                aria-label="تصفية المرشحين حسب قرار مسؤول التوظيف"
              >
                <button
                  type="button"
                  onClick={() => onSetHrFilter("all")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    hrFilter === "all"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  الكل ({results.length.toLocaleString("ar")})
                </button>
                {HR_DECISION_OPTIONS.map((opt) => {
                  const count = results.filter((r) => hrDecisions[r.id] === opt.value).length;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onSetHrFilter(opt.value)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        hrFilter === opt.value
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.label} ({count.toLocaleString("ar")})
                    </button>
                  );
                })}
              </div>
            )}

            <div className="w-full overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {results.length >= 2 && (
                      <TableHead className="w-12 text-center">مقارنة</TableHead>
                    )}
                    <TableHead className="text-start">الترتيب</TableHead>
                    <TableHead className="text-start">المرشح</TableHead>
                    <TableHead className="text-start">نسبة التطابق</TableHead>
                    <TableHead className="text-start">القرار السريع</TableHead>
                    <TableHead className="text-start">توافق سياسة الشركة</TableHead>
                    <TableHead className="text-end">الإجراء</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((item, idx) => {
                    const compliance = item.result.policy_compliance;
                    const missingMandatory = compliance.filter(
                      (c) => c.status === "missing" && c.rule.startsWith("شرط إلزامي:"),
                    );
                    const missingAny = compliance.filter((c) => c.status === "missing");
                    const metCount = compliance.filter((c) => c.status === "met").length;
                    const hasMissedRequirement =
                      missingMandatory.length > 0 || missingAny.length > 0;
                    const auto = getAutoDecision(item.result);
                    const recordedHr = hrDecisions[item.id];
                    const visibleName = getVisibleCandidateName(item, idx);

                    const isSelectedRow =
                      !showAllDetails && (selectedResultId ?? filteredResults[0]?.id) === item.id;
                    const isCompared = selectedCompareIds.includes(item.id);

                    return (
                      <TableRow
                        key={item.id}
                        onClick={() => {
                          onSelectResult(item.id);
                          onRecordAudit("view", visibleName, "استعراض نتيجة تحليل المرشح");
                        }}
                        className={`cursor-pointer ${
                          isSelectedRow
                            ? "bg-primary/5 hover:bg-primary/10"
                            : hasMissedRequirement
                              ? "bg-destructive/5 hover:bg-destructive/10"
                              : ""
                        }`}
                      >
                        {results.length >= 2 && (
                          <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              checked={isCompared}
                              onCheckedChange={(val) =>
                                onToggleCompareCandidate(item.id, val === true)
                              }
                              aria-label={`تحديد ${visibleName} للمقارنة`}
                            />
                          </TableCell>
                        )}
                        <TableCell className="font-display font-bold tabular-nums">
                          #{(idx + 1).toLocaleString("ar")}
                        </TableCell>
                        <TableCell className="font-medium">
                          <div>{visibleName}</div>
                          {recordedHr && (
                            <span className="text-[11px] text-primary">
                              قرار HR: {getHrDecisionLabel(recordedHr)}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="font-display font-bold tabular-nums">
                          {item.result.match_score}%
                        </TableCell>
                        <TableCell>
                          <DecisionPill tier={auto.tier} label={auto.label} compact />
                        </TableCell>
                        <TableCell>
                          {compliance.length === 0 ? (
                            <span className="text-xs text-muted-foreground">
                              السياسة القياسية للوظيفة
                            </span>
                          ) : missingMandatory.length > 0 ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-destructive">
                              <AlertTriangle className="size-3.5 shrink-0" />
                              فشل شرطاً إلزامياً ({missingAny.length.toLocaleString("ar")} غير مستوفى)
                            </span>
                          ) : missingAny.length > 0 ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive">
                              <XCircle className="size-3.5 shrink-0" />
                              لم يستوفِ {missingAny.length.toLocaleString("ar")} من معايير الشركة
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                              <ShieldCheck className="size-3.5 shrink-0" />
                              مستوفٍ ({metCount.toLocaleString("ar")}/
                              {compliance.length.toLocaleString("ar")})
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-end" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => onCopyReport(item, idx)}
                            >
                              <Copy className="size-3.5" /> نسخ التقرير
                            </Button>
                            {savedMap[item.id] ? (
                              <Button asChild size="sm" variant="outline">
                                <Link to="/records">
                                  <CheckCircle2 /> محفوظ
                                </Link>
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => onSaveRecord(item)}
                                disabled={Boolean(savingMap[item.id])}
                              >
                                <Save /> حفظ
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => onAcceptCandidate(item, idx)}
                            >
                              <UserCheck /> قبول المرشح وبدء التهيئة
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>

          {comparedCandidates.length >= 2 && (
            <CandidateComparisonPanel
              candidates={comparedCandidates}
              jobTitle={jobTitle}
              companyProfile={companyProfile}
              hiringPolicy={hiringPolicy}
              hrDecisions={hrDecisions}
              hrNotes={hrNotes}
              anonymousMode={anonymousMode}
              onRemoveCandidate={onRemoveCompareCandidate}
              onClearSelection={onClearCompareSelection}
              onExportAudit={(details) =>
                onRecordAudit("export", jobTitle.trim() || "مقارنة المرشحين", details)
              }
            />
          )}

          {filteredResults.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3.5 shadow-soft">
              <div
                className="flex flex-wrap items-center gap-1.5"
                aria-label="اختيار المرشح لعرض التفاصيل"
              >
                {filteredResults.map((item) => {
                  const rankIndex = results.findIndex((r) => r.id === item.id);
                  const active =
                    !showAllDetails && (selectedResultId ?? filteredResults[0]?.id) === item.id;
                  return (
                    <Button
                      key={item.id}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      onClick={() => onSelectResult(item.id)}
                      className="max-w-full text-xs tabular-nums"
                    >
                      #{((rankIndex >= 0 ? rankIndex : 0) + 1).toLocaleString("ar")}{" "}
                      {getVisibleCandidateName(item, rankIndex >= 0 ? rankIndex : 0)} (
                      {item.result.match_score}%)
                    </Button>
                  );
                })}
              </div>
              <Button
                type="button"
                size="sm"
                variant={showAllDetails ? "secondary" : "ghost"}
                onClick={onToggleShowAllDetails}
                className="text-xs whitespace-nowrap"
              >
                {showAllDetails ? "التركيز على مرشح واحد" : "عرض جميع التقارير"}
              </Button>
            </div>
          )}

          {filteredResults.length === 0 ? (
            <div className="rounded-2xl border bg-card p-6 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                لا يوجد مرشحون مصنفون تحت هذا الفلتر حالياً.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSetHrFilter("all")}
              >
                عرض جميع المرشحين
              </Button>
            </div>
          ) : (
            displayedDetailedResults.map((item) => {
              const rankIndex = results.findIndex((r) => r.id === item.id);
              const selectedHr = hrDecisions[item.id];
              const summary = buildRecommendationSummary(item.result, selectedHr);
              const visibleName = getVisibleCandidateName(item, rankIndex >= 0 ? rankIndex : 0);

              return (
                <div key={item.id} className="space-y-4">
                  <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 shadow-soft">
                    <div className="space-y-2 w-full min-w-0 sm:flex-1 sm:min-w-[240px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-primary tabular-nums">
                          الترتيب #{((rankIndex >= 0 ? rankIndex : 0) + 1).toLocaleString("ar")}
                        </span>
                        <span aria-hidden="true" className="text-muted-foreground">
                          ·
                        </span>
                        <h3 className="font-display text-xl">{visibleName}</h3>
                      </div>
                      {!anonymousMode && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Label
                            htmlFor={`save-name-${item.id}`}
                            className="text-xs text-muted-foreground whitespace-nowrap"
                          >
                            اسم المرشح للحفظ:
                          </Label>
                          <Input
                            id={`save-name-${item.id}`}
                            value={item.candidateName === "مرشح بدون اسم" ? "" : item.candidateName}
                            onChange={(e) => onResultNameEdit(item.id, e.target.value)}
                            placeholder="أدخل اسم المرشح الكامل قبل الحفظ..."
                            className="h-8 max-w-xs text-xs"
                            aria-invalid={Boolean(saveErrorMap[item.id])}
                          />
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground">
                        احفظ النتيجة في سجلاتك أو انسخ التقرير كاملاً أو ابدأ التهيئة فوراً.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenPdfExport(item.id)}
                      >
                        <FileDown className="size-4" /> تصدير PDF
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => onCopyReport(item, rankIndex >= 0 ? rankIndex : 0)}
                      >
                        <Copy className="size-4" /> نسخ التقرير كاملاً
                      </Button>
                      {savedMap[item.id] ? (
                        <Button asChild variant="outline">
                          <Link to="/records">
                            <CheckCircle2 /> عرض السجل المحفوظ
                          </Link>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => onSaveRecord(item)}
                          disabled={Boolean(savingMap[item.id])}
                        >
                          <Save /> {savingMap[item.id] ? "جارٍ الحفظ..." : "حفظ نتيجة المرشح"}
                        </Button>
                      )}
                      <Button
                        type="button"
                        onClick={() => onAcceptCandidate(item, rankIndex >= 0 ? rankIndex : 0)}
                      >
                        <UserCheck /> قبول المرشح وبدء التهيئة
                      </Button>
                    </div>

                    {saveErrorMap[item.id] && (
                      <div
                        role="alert"
                        className="w-full rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
                      >
                        {saveErrorMap[item.id]}{" "}
                        {!saveErrorMap[item.id]?.includes("اسم المرشح") && (
                          <Link to="/auth" search={{ next: "/" }} className="font-bold underline">
                            تسجيل الدخول
                          </Link>
                        )}
                      </div>
                    )}
                  </section>

                  <CvResultDetails r={item.result} />

                  <section
                    className="rounded-2xl border bg-card p-6 space-y-4"
                    aria-label={`قرار التوظيف والتوصية للمرشح ${visibleName}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                      <div>
                        <h4 className="font-display text-lg">قرار وتوصية مسؤول التوظيف</h4>
                        <p className="text-xs text-muted-foreground">
                          سجّل قرارك بضغطة واحدة مع ملخص مبرر مستند إلى نتائج الفرز.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {HR_DECISION_OPTIONS.map((opt) => {
                          const active = selectedHr === opt.value;
                          return (
                            <Button
                              key={opt.value}
                              type="button"
                              size="sm"
                              disabled={!canSetHrDecision}
                              variant={
                                active
                                  ? opt.value === "rejected"
                                    ? "destructive"
                                    : "default"
                                  : "outline"
                              }
                              onClick={() => onSetHrDecision(item.id, visibleName, opt.value)}
                              aria-pressed={active}
                            >
                              {opt.label}
                            </Button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-3 text-sm">
                      <div className="rounded-xl border bg-muted/35 p-4 space-y-1.5">
                        <p className="font-display text-xs font-semibold text-success">
                          نقاط القوة الأساسية
                        </p>
                        <p className="leading-6 text-foreground">{summary.primaryStrength}</p>
                      </div>
                      <div className="rounded-xl border bg-muted/35 p-4 space-y-1.5">
                        <p className="font-display text-xs font-semibold text-destructive">
                          أبرز فجوة مرصودة
                        </p>
                        <p className="leading-6 text-foreground">{summary.topGap}</p>
                      </div>
                      <div className="rounded-xl border bg-muted/35 p-4 space-y-1.5">
                        <p className="font-display text-xs font-semibold text-primary">
                          خطوة المتابعة المقترحة
                        </p>
                        <p className="leading-6 text-foreground">{summary.nextStep}</p>
                      </div>
                    </div>
                  </section>
                </div>
              );
            })
          )}
        </section>
      )}

      <PdfExportDialog
        open={pdfDialogOpen}
        onOpenChange={onPdfDialogOpenChange}
        results={results}
        initialCandidateId={pdfTargetCandidateId}
        jobTitle={jobTitle}
        companyProfile={companyProfile}
        onCompanyProfileChange={onCompanyProfileChange}
        hiringPolicy={hiringPolicy}
        hrDecisions={hrDecisions}
        onHrDecisionChange={onSetHrDecision}
        hrNotes={hrNotes}
        onHrNoteChange={onHrNoteChange}
        anonymousMode={anonymousMode}
        onExportAudit={(details) =>
          onRecordAudit("export", jobTitle.trim() || "تقرير المرشحين", details)
        }
      />
    </>
  );
}
