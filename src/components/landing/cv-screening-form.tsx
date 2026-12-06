import type { ChangeEvent } from "react";
import {
  AlertTriangle,
  BriefcaseBusiness,
  ChevronDown,
  EyeOff,
  Loader2,
  Plus,
  Trash2,
  UserPlus,
} from "lucide-react";
import { HiringPolicyPanel } from "@/components/hiring-policy-panel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  MIN_CV_LENGTH,
  MIN_REQUIREMENTS_LENGTH,
  type ScreeningValidationResult,
} from "@/lib/cv-decision";
import { CV_FILE_ACCEPT } from "@/lib/cv-file";
import type { HiringPolicy } from "@/lib/hiring-policy";
import type { JobTemplate } from "@/lib/job-templates";
import type { QueuedCandidate, ScreeningFormState } from "./types";

type CvScreeningFormProps = {
  f: ScreeningFormState;
  candidateQueue: QueuedCandidate[];
  hasResults: boolean;
  companyName: string;
  templates: JobTemplate[];
  selectedTemplateId: string | null;
  hiringPolicy: HiringPolicy;
  policyActive: boolean;
  canAccessJobs: boolean;
  canEditPolicies: boolean;
  anonymousMode: boolean;
  redactedCategoriesPreview: string[];
  uploadConsentAccepted: boolean;
  handbookOpen: boolean;
  loading: boolean;
  extracting: boolean;
  extractStatus: string | null;
  fileError: string | null;
  fileNotice: string | null;
  validationError: Extract<ScreeningValidationResult, { ok: false }> | null;
  totalCandidatesToAnalyze: number;
  onFieldChange: (
    field: keyof ScreeningFormState,
  ) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onOpenJobs: () => void;
  onScreenAnotherCandidate: () => void;
  onFillSingleSample: () => void;
  onFillBatchSample: () => void;
  onToggleAnonymousMode: () => void;
  onTemplateSelect: (value: string) => void;
  onPolicyChange: (policy: HiringPolicy) => void;
  onSavePolicy: (policy: HiringPolicy) => Promise<void>;
  onResetPolicy: () => Promise<void>;
  onAddCurrentCandidateToQueue: () => void;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onUploadConsentChange: (accepted: boolean) => void;
  onClearQueue: () => void;
  onRemoveQueuedCandidate: (id: string) => void;
  onHandbookOpenChange: (open: boolean) => void;
  onRun: () => void;
};

export function CvScreeningForm({
  f,
  candidateQueue,
  hasResults,
  companyName,
  templates,
  selectedTemplateId,
  hiringPolicy,
  policyActive,
  canAccessJobs,
  canEditPolicies,
  anonymousMode,
  redactedCategoriesPreview,
  uploadConsentAccepted,
  handbookOpen,
  loading,
  extracting,
  extractStatus,
  fileError,
  fileNotice,
  validationError,
  totalCandidatesToAnalyze,
  onFieldChange,
  onOpenJobs,
  onScreenAnotherCandidate,
  onFillSingleSample,
  onFillBatchSample,
  onToggleAnonymousMode,
  onTemplateSelect,
  onPolicyChange,
  onSavePolicy,
  onResetPolicy,
  onAddCurrentCandidateToQueue,
  onFileChange,
  onUploadConsentChange,
  onClearQueue,
  onRemoveQueuedCandidate,
  onHandbookOpenChange,
  onRun,
}: CvScreeningFormProps) {
  return (
    <section className="rounded-2xl border bg-card p-6 shadow-soft space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl">بيانات التحليل</h2>
        <div className="flex flex-wrap items-center gap-2">
          {canAccessJobs && (
            <Button type="button" variant="ghost" size="sm" onClick={onOpenJobs}>
              <BriefcaseBusiness /> إدارة الوظائف
            </Button>
          )}
          {(f.cv.trim() || candidateQueue.length > 0 || hasResults) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onScreenAnotherCandidate}
              disabled={loading}
            >
              <UserPlus className="size-3.5" /> فحص مرشح آخر لنفس الوظيفة
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={onFillSingleSample}>
            تعبئة بيانات تجريبية
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={onFillBatchSample}>
            تعبئة 3 مرشحين للمقارنة
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/35 px-4 py-3">
        <div className="flex items-start gap-2.5">
          <EyeOff className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-foreground">
              وضع المراجعة المجهولة وحماية الخصوصية التلقائية
            </p>
            <p className="text-[11px] leading-5 text-muted-foreground">
              تتم إزالة الاسم، الصورة، الجنس، العمر، والحالة الاجتماعية من نص السيرة تلقائياً قبل
              الإرسال لنموذج التحليل لمنع التحيز.
              {redactedCategoriesPreview.length > 0
                ? ` (الحقول المكتشفة والمجرّدة: ${redactedCategoriesPreview.join("، ")})`
                : ""}
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant={anonymousMode ? "default" : "outline"}
          aria-pressed={anonymousMode}
          onClick={onToggleAnonymousMode}
          className="whitespace-nowrap shrink-0 text-xs"
        >
          <EyeOff className="size-3.5" />
          {anonymousMode ? "المراجعة المجهولة: مفعّلة" : "تفعيل المراجعة المجهولة"}
        </Button>
      </div>

      <div className="rounded-xl bg-muted/60 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="predefined-job-select" className="text-sm font-medium">
            اختيار مسمى وظيفي معرّف مسبقاً ({companyName})
          </Label>
          {canAccessJobs && (
            <button
              type="button"
              onClick={onOpenJobs}
              className="text-xs font-medium text-primary hover:underline"
            >
              + تعريف أو تعديل الوظائف
            </button>
          )}
        </div>
        <Select value={selectedTemplateId ?? "__custom__"} onValueChange={onTemplateSelect}>
          <SelectTrigger id="predefined-job-select" className="bg-background">
            <SelectValue placeholder="اختر وظيفة جاهزة لتعبئة المسمى والمتطلبات تلقائياً" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__custom__">إدخال يدوي مخصص</SelectItem>
            {templates.map((template) => (
              <SelectItem key={template.id} value={template.id}>
                {template.department
                  ? `${template.title} — ${template.department}`
                  : template.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedTemplateId && (
          <p className="text-xs text-muted-foreground">
            تمت تعبئة المسمى الوظيفي والمتطلبات تلقائياً من الوظيفة المحددة حالياً للتحليل.
          </p>
        )}
      </div>

      <HiringPolicyPanel
        policy={hiringPolicy}
        onChange={onPolicyChange}
        canEditPolicies={canEditPolicies}
        onSavePolicy={onSavePolicy}
        onResetPolicy={onResetPolicy}
      />

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="t">المسمى الوظيفي</Label>
          <Input
            id="t"
            value={f.title}
            onChange={onFieldChange("title")}
            placeholder="محاسب مالي أول"
            aria-invalid={Boolean(validationError?.fieldErrors.title)}
          />
          {validationError?.fieldErrors.title && (
            <p className="text-xs font-medium text-destructive">
              {validationError.fieldErrors.title}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="candidate-name">
            اسم المرشح <span className="text-xs text-muted-foreground">(مطلوب للحفظ)</span>
          </Label>
          <Input
            id="candidate-name"
            value={f.candidateName}
            onChange={onFieldChange("candidateName")}
            placeholder="عمر حسن"
            maxLength={200}
          />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="r">متطلبات الوظيفة (الوصف الوظيفي)</Label>
          <Textarea
            id="r"
            rows={8}
            value={f.requirements}
            onChange={onFieldChange("requirements")}
            aria-invalid={Boolean(validationError?.fieldErrors.requirements)}
            placeholder="اكتب متطلبات الوظيفة والمهام الأساسية بحد أدنى 30 حرفاً..."
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
            <span>
              {f.requirements.trim().length.toLocaleString("ar")} حرف (الحد الأدنى{" "}
              {MIN_REQUIREMENTS_LENGTH.toLocaleString("ar")} حرفاً)
            </span>
            {f.requirements.trim().length > 0 &&
              f.requirements.trim().length < MIN_REQUIREMENTS_LENGTH && (
                <span className="text-destructive">النص أقل من 30 حرفاً</span>
              )}
          </div>
          {validationError?.fieldErrors.requirements && (
            <p className="text-xs font-medium text-destructive">
              {validationError.fieldErrors.requirements}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="c">السيرة الذاتية</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onAddCurrentCandidateToQueue}
                disabled={!f.cv.trim() || extracting}
              >
                <Plus className="size-3.5" /> إضافة لقائمة الفرز
              </Button>
              <label className="inline-flex min-h-8 cursor-pointer items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground">
                {extracting ? "جارٍ المعالجة..." : "رفع PDF أو Word"}
                <input
                  type="file"
                  accept={CV_FILE_ACCEPT}
                  multiple
                  className="sr-only"
                  onChange={onFileChange}
                  disabled={extracting}
                  aria-label="رفع ملفات السير الذاتية PDF أو Word أو نصية"
                />
              </label>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border bg-muted/30 p-3">
            <Checkbox
              id="cv-upload-consent"
              checked={uploadConsentAccepted}
              onCheckedChange={(checked) => onUploadConsentChange(checked === true)}
            />
            <Label
              htmlFor="cv-upload-consent"
              className="text-xs font-normal leading-5 text-muted-foreground cursor-pointer"
            >
              أوافق على معالجة بيانات السيرة الذاتية وتحليلها حصرياً لأغراض التوظيف والتقييم الوظيفي
              وفق سياسة الخصوصية وحوكمة البيانات المعمول بها في المنصة (مع إمكانية الحذف وتحديد مدة
              الاحتفاظ).
            </Label>
          </div>

          <Textarea
            id="c"
            rows={7}
            value={f.cv}
            onChange={onFieldChange("cv")}
            placeholder="الصق نص السيرة هنا (30 حرفاً فأكثر) أو ارفع ملف PDF (نصي أو مصوّر OCR) أو DOCX"
            aria-describedby="cv-file-help"
            aria-invalid={Boolean(validationError?.fieldErrors.cv)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
            <span>
              {f.cv.trim().length.toLocaleString("ar")} حرف (الحد الأدنى{" "}
              {MIN_CV_LENGTH.toLocaleString("ar")} حرفاً)
            </span>
            {f.cv.trim().length > 0 && f.cv.trim().length < MIN_CV_LENGTH && (
              <span className="text-destructive">النص أقل من 30 حرفاً</span>
            )}
          </div>
          {validationError?.fieldErrors.cv && (
            <p className="text-xs font-medium text-destructive">{validationError.fieldErrors.cv}</p>
          )}
          <p id="cv-file-help" className="text-xs leading-5 text-muted-foreground">
            يدعم PDF النصي والمصوّر بتقنية التعرف الضوئي (OCR)، وWord (‎.docx‎)، والنص (‎.txt‎
            و‎.md‎) بحد أقصى 8 ميجابايت للملف.
          </p>
          {extractStatus && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-lg border bg-muted/50 p-3 text-xs font-medium text-foreground"
            >
              <Loader2 className="size-4 animate-spin text-primary shrink-0" />
              <span>{extractStatus}</span>
            </div>
          )}
          {fileError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-destructive bg-destructive/10 p-3.5 text-sm font-medium leading-6 text-destructive"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{fileError}</span>
            </div>
          )}
          {fileNotice && (
            <p
              role="status"
              className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground"
            >
              {fileNotice}
            </p>
          )}
        </div>
      </div>

      {candidateQueue.length > 0 && (
        <div className="rounded-xl border bg-muted/35 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold">
              قائمة المرشحين الجاهزين للفرز ({candidateQueue.length.toLocaleString("ar")})
            </h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearQueue}
              className="text-xs text-muted-foreground hover:text-destructive"
            >
              تفريغ القائمة
            </Button>
          </div>
          <ul className="divide-y rounded-lg border bg-card">
            {candidateQueue.map((item, idx) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="text-xs font-bold text-muted-foreground tabular-nums">
                    {(idx + 1).toLocaleString("ar")}.
                  </span>
                  <span className="font-medium truncate">
                    {anonymousMode
                      ? `مرشح مجهول #${(idx + 1).toLocaleString("ar")}`
                      : item.candidateName}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    · {item.cv.length.toLocaleString("ar")} حرف
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onRemoveQueuedCandidate(item.id)}
                  aria-label={`إزالة ${item.candidateName}`}
                  className="size-8 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Collapsible
        open={handbookOpen}
        onOpenChange={onHandbookOpenChange}
        className="rounded-xl border bg-muted/30"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <Label htmlFor="h" className="text-sm font-semibold">
              مقتطف دليل العمل الداخلي للتهيئة
            </Label>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {f.handbook.trim()
                ? `متصل بدليل «${f.title || "الوظيفة الحالية"}» ويُستخدم لبناء خطة الأسبوع الأول ومحاكي التأهيل`
                : "أضف بنود الأسبوع الأول لإنشاء خطة التهيئة ومواقف محاكي التأهيل"}
            </p>
          </div>
          <CollapsibleTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="whitespace-nowrap">
              {handbookOpen ? "إخفاء المقتطف" : "تعديل مقتطف الدليل"}
              <ChevronDown
                className={`size-4 transition-transform ${handbookOpen ? "rotate-180" : ""}`}
              />
            </Button>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent className="border-t px-4 pb-4 pt-3 space-y-2">
          <Textarea
            id="h"
            rows={4}
            value={f.handbook}
            onChange={onFieldChange("handbook")}
            placeholder="ألصق بنود دليل العمل وسياسات التهيئة للأسبوع الأول؛ سيعتمد التحليل ومحاكي التدريب عليها حصرياً..."
            className="bg-background"
          />
          <p className="text-xs text-muted-foreground">
            منسجم مع «دليل الشركة وسياسات العمل» الأساسي في الأنظمة وخطوات الأسبوع الأول.
          </p>
        </CollapsibleContent>
      </Collapsible>

      {validationError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive bg-destructive/10 p-3.5 text-sm font-medium text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{validationError.message}</span>
        </div>
      )}

      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-xl border bg-muted/50 p-4 text-sm font-medium text-foreground"
        >
          <Loader2 className="size-5 animate-spin text-primary shrink-0" />
          <span>
            جاري التحقق من المدخلات وتجريد البيانات الشخصية وتحليل المعايير وبناء خطة التهيئة...
          </span>
        </div>
      )}

      <Button size="lg" className="w-full" disabled={loading || extracting} onClick={onRun}>
        {extracting ? (
          <>
            <Loader2 className="size-4 animate-spin" /> جارٍ استخراج نص السيرة...
          </>
        ) : loading ? (
          <>
            <Loader2 className="size-4 animate-spin" /> جاري التحقق والتحليل وبناء خطة التهيئة...
          </>
        ) : totalCandidatesToAnalyze > 1 ? (
          `تحليل وترتيب ${totalCandidatesToAnalyze.toLocaleString("ar")} مرشحين${policyActive ? " وفق سياسة الشركة" : ""}`
        ) : (
          `تحليل السيرة وتوليد خطة التهيئة${policyActive ? " وفق سياسة الشركة" : ""}`
        )}
      </Button>
    </section>
  );
}
