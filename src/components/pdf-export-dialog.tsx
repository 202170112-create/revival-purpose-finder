import { useEffect, useState } from "react";
import { Building2, CheckCircle2, CircleAlert, Download, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { BatchCandidateResult } from "@/lib/analyze.functions";
import { saveCompanyProfile, type CompanyProfile } from "@/lib/company-profile";
import {
  getAutoDecision,
  getHrDecisionLabel,
  HR_DECISION_OPTIONS,
  type HrDecisionStatus,
} from "@/lib/cv-decision";
import type { HiringPolicy } from "@/lib/hiring-policy";
import { exportCandidatesPdfReport } from "@/lib/pdf-report";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type PdfExportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  results: BatchCandidateResult[];
  initialCandidateId?: string | null;
  jobTitle: string;
  companyProfile: CompanyProfile;
  onCompanyProfileChange: (next: CompanyProfile) => void;
  hiringPolicy: HiringPolicy;
  hrDecisions: Record<string, HrDecisionStatus>;
  onHrDecisionChange: (
    candidateId: string,
    candidateName: string,
    status: HrDecisionStatus,
  ) => void;
  hrNotes: Record<string, string>;
  onHrNoteChange: (candidateId: string, note: string) => void;
  anonymousMode?: boolean;
  onExportAudit?: (details: string) => void;
};

export function PdfExportDialog({
  open,
  onOpenChange,
  results,
  initialCandidateId = null,
  jobTitle,
  companyProfile,
  onCompanyProfileChange,
  hiringPolicy,
  hrDecisions,
  onHrDecisionChange,
  hrNotes,
  onHrNoteChange,
  anonymousMode = false,
  onExportAudit,
}: PdfExportDialogProps) {
  const [draftCompany, setDraftCompany] = useState<CompanyProfile>(companyProfile);
  const [scope, setScope] = useState<"all" | string>("all");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraftCompany(companyProfile);
      setScope(
        initialCandidateId && results.some((r) => r.id === initialCandidateId)
          ? initialCandidateId
          : "all",
      );
      setExportError(null);
    }
  }, [open, companyProfile, initialCandidateId, results]);

  const targetResults = scope === "all" ? results : results.filter((item) => item.id === scope);

  const handleExport = async () => {
    if (exporting) return;
    if (targetResults.length === 0) {
      setExportError("لا توجد نتائج مرشحين متاحة للتصدير.");
      return;
    }

    setExportError(null);
    setExporting(true);

    try {
      const savedCompany = saveCompanyProfile(draftCompany);
      onCompanyProfileChange(savedCompany);

      const { pageCount } = await exportCandidatesPdfReport({
        results: targetResults,
        jobTitle,
        company: savedCompany,
        hiringPolicy,
        hrDecisions,
        hrNotes,
        anonymousMode,
      });

      onExportAudit?.(
        `تصدير تقرير PDF النهائي (${targetResults.length} ${targetResults.length === 1 ? "مرشح" : "مرشحين"})`,
      );
      toast.success(
        `تم تصدير تقرير PDF بنجاح (${pageCount.toLocaleString("ar")} ${pageCount === 1 ? "صفحة" : "صفحات"})`,
      );
      onOpenChange(false);
    } catch (err) {
      console.error("PDF export failed", err);
      setExportError(
        err instanceof Error && err.message
          ? err.message
          : "تعذّر إنشاء ملف PDF. يرجى إعادة المحاولة.",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[95vw] max-h-[90vh] sm:max-w-3xl overflow-y-auto p-4 sm:p-6 text-right"
        dir="rtl"
      >
        <DialogHeader className="text-right sm:text-right">
          <DialogTitle className="font-display text-xl flex items-center gap-2">
            <Building2 className="size-5 text-primary" />
            تصدير تقرير تحليل المرشحين النهائي (PDF)
          </DialogTitle>
          <DialogDescription>
            راجع بيانات الشركة والقرار النهائي وتوصيات التوظيف لكل مرشح قبل تنزيل ملف PDF المنسق.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {results.length > 1 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">نطاق التقرير</Label>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={scope === "all" ? "default" : "outline"}
                  onClick={() => setScope("all")}
                >
                  جميع المرشحين ({results.length.toLocaleString("ar")})
                </Button>
                {results.map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    size="sm"
                    variant={scope === item.id ? "default" : "outline"}
                    onClick={() => setScope(item.id)}
                  >
                    {item.candidateName} ({item.result.match_score}%)
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border bg-muted/35 p-4 space-y-4">
            <h3 className="font-display text-sm font-semibold text-foreground">
              بيانات الشركة وترويسة التقرير
            </h3>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pdf-company-name">اسم الشركة / الجهة</Label>
                <Input
                  id="pdf-company-name"
                  value={draftCompany.companyName}
                  onChange={(e) =>
                    setDraftCompany((prev) => ({ ...prev, companyName: e.target.value }))
                  }
                  placeholder="شركة نخبة للأعمال"
                  maxLength={200}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pdf-department">الإدارة / القسم الطالب</Label>
                <Input
                  id="pdf-department"
                  value={draftCompany.department}
                  onChange={(e) =>
                    setDraftCompany((prev) => ({ ...prev, department: e.target.value }))
                  }
                  placeholder="إدارة الموارد البشرية والمالية"
                  maxLength={150}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pdf-hiring-manager">مسؤول التوظيف / مُعِدّ التقرير</Label>
                <Input
                  id="pdf-hiring-manager"
                  value={draftCompany.hiringManager}
                  onChange={(e) =>
                    setDraftCompany((prev) => ({ ...prev, hiringManager: e.target.value }))
                  }
                  placeholder="أ. سارة العبدالله — مديرة الاستقطاب"
                  maxLength={150}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pdf-city-ref">المدينة / رقم المرجع</Label>
                <Input
                  id="pdf-city-ref"
                  value={draftCompany.cityOrRef}
                  onChange={(e) =>
                    setDraftCompany((prev) => ({ ...prev, cityOrRef: e.target.value }))
                  }
                  placeholder="الرياض · مرجع #HR-2026"
                  maxLength={150}
                  className="bg-background"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pdf-closing-notes">ملاحظات ختامية وتوصية عامة (اختياري)</Label>
              <Textarea
                id="pdf-closing-notes"
                rows={2}
                value={draftCompany.closingNotes}
                onChange={(e) =>
                  setDraftCompany((prev) => ({ ...prev, closingNotes: e.target.value }))
                }
                placeholder="مثال: يُوصى بجدولة المقابلات النهائية خلال الأسبوع القادم بحضور مدير الإدارة..."
                maxLength={1500}
                className="bg-background"
              />
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-foreground">
              القرار النهائي وملاحظة التوصية لكل مرشح ({targetResults.length.toLocaleString("ar")})
            </h3>
            <div className="space-y-3">
              {targetResults.map((item) => {
                const auto = getAutoDecision(item.result);
                const selectedDecision = hrDecisions[item.id];

                return (
                  <div key={item.id} className="rounded-xl border bg-card p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {auto.tier === "recommended" ? (
                          <CheckCircle2 className="size-4 text-success shrink-0" />
                        ) : auto.tier === "review" ? (
                          <CircleAlert className="size-4 text-accent-foreground shrink-0" />
                        ) : (
                          <XCircle className="size-4 text-destructive shrink-0" />
                        )}
                        <span className="font-semibold text-sm">{item.candidateName}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          · {item.result.match_score}% · {auto.label}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-primary">
                        {selectedDecision
                          ? `القرار النهائي: ${getHrDecisionLabel(selectedDecision)}`
                          : "تلقائي (لم يُحدد قرار يدوي)"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {HR_DECISION_OPTIONS.map((opt) => {
                        const active = selectedDecision === opt.value;
                        return (
                          <Button
                            key={opt.value}
                            type="button"
                            size="sm"
                            variant={
                              active
                                ? opt.value === "rejected"
                                  ? "destructive"
                                  : "default"
                                : "outline"
                            }
                            onClick={() =>
                              onHrDecisionChange(item.id, item.candidateName, opt.value)
                            }
                            className="h-7 px-2.5 text-xs"
                          >
                            {opt.label}
                          </Button>
                        );
                      })}
                    </div>

                    <Input
                      value={hrNotes[item.id] ?? ""}
                      onChange={(e) => onHrNoteChange(item.id, e.target.value)}
                      placeholder="إضافة ملاحظة توصية مخصصة لهذا المرشح في التقرير (اختياري)..."
                      maxLength={500}
                      className="text-xs"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {exportError && (
            <div
              role="alert"
              className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
            >
              {exportError}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={exporting}
          >
            إلغاء
          </Button>
          <Button type="button" onClick={() => void handleExport()} disabled={exporting}>
            {exporting ? (
              <>
                <Loader2 className="size-4 animate-spin" /> جاري إنشاء وتنزيل ملف PDF...
              </>
            ) : (
              <>
                <Download className="size-4" /> تنزيل ملف PDF المنسق
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
