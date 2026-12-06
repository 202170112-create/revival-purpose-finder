import { useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  jobTemplateInputSchema,
  type JobTemplate,
  type JobTemplateInput,
} from "@/lib/job-templates";

type JobTemplatesAdminProps = {
  templates: JobTemplate[];
  selectedTemplateId: string | null;
  onSaveTemplate: (
    input: JobTemplateInput,
    editingId?: string,
  ) => Promise<JobTemplate> | JobTemplate;
  onDeleteTemplate: (id: string) => Promise<void> | void;
  onResetTemplates: () => void;
  onUseTemplate: (template: JobTemplate) => void;
  canManageJobs?: boolean;
  canDeleteJobs?: boolean;
};

const EMPTY_FORM: JobTemplateInput = {
  title: "",
  department: "",
  requirements: "",
  handbook: "",
};

const formatDate = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ar", { dateStyle: "medium" }).format(date);
};

export function JobTemplatesAdmin({
  templates,
  selectedTemplateId,
  onSaveTemplate,
  onDeleteTemplate,
  onResetTemplates,
  onUseTemplate,
  canManageJobs = true,
  canDeleteJobs = true,
}: JobTemplatesAdminProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<JobTemplateInput>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return templates;
    return templates.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        item.department.toLowerCase().includes(query) ||
        item.requirements.toLowerCase().includes(query),
    );
  }, [templates, searchQuery]);

  const startEdit = (template: JobTemplate) => {
    if (!canManageJobs) return;
    setEditingId(template.id);
    setForm({
      title: template.title,
      department: template.department,
      requirements: template.requirements,
      handbook: template.handbook,
    });
    setFormError(null);
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canManageJobs || submitting) return;
    const parsed = jobTemplateInputSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "تحقق من الحقول المطلوبة.");
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const saved = await onSaveTemplate(parsed.data, editingId ?? undefined);
      toast.success(
        editingId ? `تم تحديث وظيفة «${saved.title}»` : `تمت إضافة وظيفة «${saved.title}»`,
      );
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "تعذّر حفظ المسمى الوظيفي.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (template: JobTemplate) => {
    if (!canDeleteJobs) return;
    try {
      await onDeleteTemplate(template.id);
      if (editingId === template.id) {
        resetForm();
      }
      toast.success(`تم حذف وظيفة «${template.title}»`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر حذف الوظيفة.");
    }
  };

  const copyPublicApplyLink = async (template: JobTemplate) => {
    const path = `/apply/${template.id}`;
    const fullUrl = typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(fullUrl);
      }
      toast.success(`تم نسخ رابط التقديم العام لوظيفة «${template.title}»`, {
        description: fullUrl,
      });
    } catch {
      toast.info(`رابط التقديم العام: ${fullUrl}`);
    }
  };

  const handleResetDefaults = () => {
    if (!canManageJobs) return;
    onResetTemplates();
    resetForm();
    setSearchQuery("");
    toast.success("تمت استعادة الوظائف الافتراضية");
  };

  return (
    <TooltipProvider delayDuration={200}>
      <div
        className={`grid items-start gap-6 ${canManageJobs ? "lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]" : ""}`}
      >
        {canManageJobs && (
          <section
            className="rounded-2xl border bg-card p-6 shadow-soft"
            aria-labelledby="job-form-heading"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  {editingId ? <Pencil className="size-4" /> : <Plus className="size-4" />}
                </span>
                <div>
                  <h2 id="job-form-heading" className="font-display text-xl">
                    {editingId ? "تعديل المسمى الوظيفي" : "تعريف مسمى وظيفي جديد"}
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    احفظ المسمى والمتطلبات ليُختار مباشرة في فرز السير الذاتية
                  </p>
                </div>
              </div>
              {editingId && (
                <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
                  <X /> إلغاء التعديل
                </Button>
              )}
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="admin-job-title">المسمى الوظيفي</Label>
                  <Input
                    id="admin-job-title"
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="مثال: مدير مشاريع تقنية"
                    maxLength={200}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-job-department">القسم أو التخصص</Label>
                  <Input
                    id="admin-job-department"
                    value={form.department}
                    onChange={(e) => setForm((prev) => ({ ...prev, department: e.target.value }))}
                    placeholder="مثال: الهندسة والتقنية"
                    maxLength={120}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="admin-job-requirements">متطلبات الوظيفة ومعايير التقييم</Label>
                <Textarea
                  id="admin-job-requirements"
                  rows={7}
                  value={form.requirements}
                  onChange={(e) => setForm((prev) => ({ ...prev, requirements: e.target.value }))}
                  placeholder="- المؤهل العلمي المطلوب&#10;- سنوات الخبرة والتخصص&#10;- المهارات التقنية والشهادات المهنية"
                  maxLength={8000}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="admin-job-handbook">
                  مقتطف دليل العمل للتهيئة{" "}
                  <span className="text-xs text-muted-foreground">(اختياري)</span>
                </Label>
                <Textarea
                  id="admin-job-handbook"
                  rows={4}
                  value={form.handbook}
                  onChange={(e) => setForm((prev) => ({ ...prev, handbook: e.target.value }))}
                  placeholder="مهام الأسبوع الأول الخاصة بهذه الوظيفة عند توليد خطة التهيئة..."
                  maxLength={12000}
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm font-medium text-destructive"
                >
                  {formError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button type="submit" className="flex-1 whitespace-nowrap" disabled={submitting}>
                  <Save />{" "}
                  {submitting ? "جارٍ الحفظ..." : editingId ? "حفظ التعديلات" : "حفظ المسمى الوظيفي"}
                </Button>
                {editingId && (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    إلغاء
                  </Button>
                )}
              </div>
            </form>
          </section>
        )}

        <section
          className="rounded-2xl border bg-card p-6 shadow-soft"
          aria-labelledby="job-directory-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                <BriefcaseBusiness className="size-4" />
              </span>
              <div>
                <h2 id="job-directory-heading" className="font-display text-xl">
                  الوظائف المعرّفة مسبقاً
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                  {templates.length.toLocaleString("ar")} مسمى وظيفي جاهز للتحليل المباشر
                </p>
              </div>
            </div>
            {canManageJobs && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetDefaults}
                className="whitespace-nowrap text-muted-foreground hover:text-foreground"
              >
                <RotateCcw /> استعادة الافتراضي
              </Button>
            )}
          </div>

          <div className="relative mt-4">
            <Search className="pointer-events-none absolute start-3 top-2.5 size-4 text-muted-foreground" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالمسمى الوظيفي أو القسم أو المتطلبات..."
              className="ps-9"
              aria-label="البحث في الوظائف المعرفة مسبقا"
            />
          </div>

          {templates.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed p-8 text-center">
              <BriefcaseBusiness className="mx-auto size-8 text-muted-foreground" />
              <h3 className="mt-3 font-display text-lg">لا توجد وظائف معرّفة حالياً</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                أضف أول مسمى وظيفي من النموذج المجاور أو استعد القوالب الافتراضية.
              </p>
              {canManageJobs && (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={handleResetDefaults}
                >
                  <RotateCcw /> استعادة القوالب الافتراضية
                </Button>
              )}
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed p-8 text-center">
              <p className="text-sm text-muted-foreground">
                لا توجد وظائف مطابقة لعبارة «{searchQuery}».
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={() => setSearchQuery("")}
              >
                مسح البحث
              </Button>
            </div>
          ) : (
            <ul className="mt-4 divide-y">
              {filteredTemplates.map((template) => {
                const isSelected = selectedTemplateId === template.id;
                const isEditing = editingId === template.id;
                const requirementLines = template.requirements
                  .split(/\r?\n/)
                  .map((l) => l.trim())
                  .filter(Boolean);

                return (
                  <li key={template.id} className="py-4 first:pt-2 last:pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-lg text-foreground">{template.title}</h3>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button type="button" className="focus:outline-none">
                                <Badge
                                  variant={isSelected ? "default" : "outline"}
                                  className="cursor-help text-[11px] whitespace-nowrap"
                                >
                                  {isSelected ? "محددة حالياً للتحليل" : "متاحة للتحليل"}
                                </Badge>
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="max-w-xs text-right">
                              {isSelected
                                ? "هذه الوظيفة مُختارة ومحمّلة حالياً في نموذج فرز السير الذاتية."
                                : "وظيفة معرّفة مسبقاً وجاهزة لتطبيقها مباشرة في نموذج فرز السير الذاتية."}
                            </TooltipContent>
                          </Tooltip>
                        </div>

                        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground tabular-nums">
                          {template.department && <span>{template.department}</span>}
                          {template.department && <span aria-hidden="true">·</span>}
                          <span>{requirementLines.length.toLocaleString("ar")} متطلب</span>
                          {template.handbook && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>يشمل دليل تهيئة</span>
                            </>
                          )}
                          {formatDate(template.updatedAt) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>تحديث {formatDate(template.updatedAt)}</span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex max-w-full flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant={isSelected ? "secondary" : "default"}
                          onClick={() => onUseTemplate(template)}
                          className="whitespace-nowrap"
                        >
                          {isSelected ? "محددة حالياً للتحليل" : "تطبيق في التحليل"}
                          <ArrowLeft className="size-3.5 rtl:rotate-0" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void copyPublicApplyLink(template)}
                          className="whitespace-nowrap text-xs"
                          title="نسخ رابط التقديم العام"
                        >
                          <Copy className="size-3.5" />
                          نسخ رابط التقديم العام
                        </Button>
                        <Button
                          asChild
                          type="button"
                          size="icon"
                          variant="ghost"
                          title="فتح نموذج التقديم العام"
                        >
                          <Link
                            to="/apply/$jobId"
                            params={{ jobId: template.id }}
                            aria-label={`فتح نموذج التقديم لوظيفة ${template.title}`}
                          >
                            <ExternalLink className="size-4" />
                          </Link>
                        </Button>
                        {canManageJobs && (
                          <Button
                            type="button"
                            size="icon"
                            variant={isEditing ? "secondary" : "ghost"}
                            onClick={() => startEdit(template)}
                            aria-label={`تعديل ${template.title}`}
                            title="تعديل"
                          >
                            <Pencil className="size-4" />
                          </Button>
                        )}
                        {canDeleteJobs && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => void handleDelete(template)}
                            aria-label={`حذف ${template.title}`}
                            title="حذف"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2.5 line-clamp-2 text-sm leading-6 text-muted-foreground whitespace-pre-line">
                      {template.requirements}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </TooltipProvider>
  );
}
