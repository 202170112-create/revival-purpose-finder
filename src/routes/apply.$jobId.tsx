import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertTriangle,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  FileUp,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CANDIDATE_SAMPLE_PROFILES,
  createSampleCvFile,
  formatSampleCoverNote,
} from "@/lib/candidate-sample-profiles";
import { CV_FILE_ACCEPT, getCvFileExtension, MAX_CV_FILE_BYTES } from "@/lib/cv-file";

type PublicJobInfo = {
  jobId: string;
  title: string;
  department: string;
  requirements: string;
  companyName: string;
  cityOrRef: string;
};

export const Route = createFileRoute("/apply/$jobId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "التقديم على وظيفة — نخبة" },
      { name: "description", content: "نموذج تقديم إلكتروني آمن لرفع السيرة الذاتية للوظيفة." },
    ],
  }),
  component: PublicJobApplicationPage,
});

function PublicJobApplicationPage() {
  const { jobId } = Route.useParams();
  const [job, setJob] = useState<PublicJobInfo | null>(null);
  const [loadingJob, setLoadingJob] = useState(true);
  const [jobError, setJobError] = useState<string | null>(null);

  const [applicantName, setApplicantName] = useState("");
  const [applicantEmail, setApplicantEmail] = useState("");
  const [applicantPhone, setApplicantPhone] = useState("");
  const [coverNote, setCoverNote] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);

  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaQuestion, setCaptchaQuestion] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [submittedRef, setSubmittedRef] = useState<{
    referenceNumber: string;
    jobTitle: string;
    companyName: string;
  } | null>(null);

  const fetchCaptcha = useCallback(async () => {
    setLoadingCaptcha(true);
    try {
      const res = await fetch("/api/public/captcha", { cache: "no-store" });
      if (!res.ok) throw new Error("captcha fetch failed");
      const data = (await res.json()) as { token: string; question: string };
      setCaptchaToken(data.token);
      setCaptchaQuestion(data.question);
      setCaptchaAnswer("");
    } catch {
      setCaptchaQuestion("تعذّر تحميل التحقق الأمني. اضغط تحديث للمحاولة.");
    } finally {
      setLoadingCaptcha(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingJob(true);
    setJobError(null);
    void (async () => {
      try {
        const res = await fetch(`/api/public/apply?jobId=${encodeURIComponent(jobId)}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as { job?: PublicJobInfo; error?: string };
        if (!active) return;
        if (!res.ok || !data.job) {
          setJobError(data.error ?? "الوظيفة المطلوبة غير متاحة للتقديم حالياً.");
          return;
        }
        setJob(data.job);
      } catch {
        if (active) setJobError("تعذّر تحميل تفاصيل الوظيفة.");
      } finally {
        if (active) setLoadingJob(false);
      }
    })();
    void fetchCaptcha();
    return () => {
      active = false;
    };
  }, [fetchCaptcha, jobId]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = getCvFileExtension(file.name);
    if (!ext) {
      setSubmitError("صيغة الملف غير مدعومة. اختر ملف PDF أو DOCX أو TXT أو MD.");
      return;
    }
    if (file.size > MAX_CV_FILE_BYTES) {
      setSubmitError("حجم الملف يتجاوز 8 ميجابايت.");
      return;
    }
    setSubmitError(null);
    setSelectedFile(file);
  };

  const handleFillSampleCv = () => {
    const profile =
      CANDIDATE_SAMPLE_PROFILES[sampleIndex % CANDIDATE_SAMPLE_PROFILES.length] ??
      CANDIDATE_SAMPLE_PROFILES[0]!;
    setApplicantName(profile.fullName);
    setApplicantEmail(profile.email);
    setApplicantPhone(profile.phone);
    setCoverNote(formatSampleCoverNote(profile));
    setSelectedFile(createSampleCvFile(profile));
    setConsentChecked(true);
    setSubmitError(null);
    setSampleIndex((prev) => (prev + 1) % CANDIDATE_SAMPLE_PROFILES.length);
    toast.success(`تمت تعبئة نموذج السيرة التجريبية: ${profile.fullName} (${profile.tierLabel})`);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || !job) return;
    setSubmitError(null);

    if (!applicantName.trim() || applicantName.trim().length < 2) {
      setSubmitError("يرجى إدخال الاسم الكامل.");
      return;
    }
    if (!applicantEmail.trim()) {
      setSubmitError("يرجى إدخال البريد الإلكتروني.");
      return;
    }
    if (!selectedFile) {
      setSubmitError("يرجى إرفاق ملف السيرة الذاتية قبل الإرسال.");
      return;
    }
    if (!consentChecked) {
      setSubmitError("يجب الموافقة على إقرار الخصوصية قبل رفع السيرة الذاتية.");
      return;
    }
    if (!captchaToken || !captchaAnswer.trim()) {
      setSubmitError("يرجى الإجابة على سؤال التحقق الأمني لمنع الإرسال العشوائي.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("jobId", job.jobId);
      formData.append("applicantName", applicantName.trim());
      formData.append("applicantEmail", applicantEmail.trim());
      formData.append("applicantPhone", applicantPhone.trim());
      formData.append("coverNote", coverNote.trim());
      formData.append("consent", consentChecked ? "true" : "false");
      formData.append("captchaToken", captchaToken);
      formData.append("captchaAnswer", captchaAnswer.trim());
      formData.append("file", selectedFile);

      const res = await fetch("/api/public/apply", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        referenceNumber?: string;
        jobTitle?: string;
        companyName?: string;
        error?: string;
      } | null;

      if (!res.ok || !payload?.ok || !payload.referenceNumber) {
        // Never discard selectedFile on failure — refresh CAPTCHA only so user can retry immediately
        void fetchCaptcha();
        setSubmitError(payload?.error ?? "تعذّر إرسال الطلب حالياً. لم يتم حذف ملفك، أعد المحاولة.");
        return;
      }

      setSubmittedRef({
        referenceNumber: payload.referenceNumber,
        jobTitle: payload.jobTitle ?? job.title,
        companyName: payload.companyName ?? job.companyName,
      });
      toast.success(`تم إرسال طلبك بنجاح — رقم المرجع: ${payload.referenceNumber}`);
    } catch {
      // Preserve selectedFile so user does not lose their attached CV
      void fetchCaptcha();
      setSubmitError(
        "حدث خطأ في الاتصال أثناء حفظ الطلب. ما زال ملفك مرفقاً، يمكنك إعادة المحاولة.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-background pb-16" dir="rtl">
      <header className="bg-hero text-primary-foreground">
        <div className="mx-auto max-w-3xl px-5 py-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-brand text-2xl sm:text-3xl font-extrabold leading-relaxed tracking-normal">
                نخبة — بوابة التقديم الوظيفي
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                نموذج تقديم مباشر ومشفر يصل حصرياً إلى فريق التوظيف المصرّح له في الشركة
              </p>
            </div>
            <Link
              to="/"
              className="rounded-lg bg-primary-foreground/15 px-3 py-1.5 text-xs hover:bg-primary-foreground/25"
            >
              دخول فريق الشركة
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto -mt-5 max-w-3xl px-5">
        {loadingJob ? (
          <section className="rounded-2xl border bg-card p-10 text-center shadow-soft space-y-3">
            <Loader2 className="mx-auto size-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">جارٍ تحميل بيانات الوظيفة...</p>
          </section>
        ) : jobError || !job ? (
          <section className="rounded-2xl border border-destructive/40 bg-card p-8 text-center shadow-soft space-y-3">
            <AlertTriangle className="mx-auto size-10 text-destructive" />
            <h2 className="font-display text-xl">{jobError ?? "الوظيفة غير موجودة"}</h2>
            <p className="text-sm text-muted-foreground">
              تحقق من صحة رابط التقديم المرسل لك من مسؤول التوظيف.
            </p>
          </section>
        ) : submittedRef ? (
          <section className="rounded-2xl border border-primary/30 bg-card p-8 text-center shadow-soft space-y-4">
            <CheckCircle2 className="mx-auto size-12 text-primary" />
            <h2 className="font-display text-2xl text-foreground">
              تم استلام طلبك وسيرتك الذاتية بنجاح
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">
              تم إرسال طلبك لوظيفة <strong>{submittedRef.jobTitle}</strong> لدى{" "}
              <strong>{submittedRef.companyName}</strong> وحفظه في وحدة التخزين الآمنة الخاصة
              بالشركة.
            </p>
            <div className="mx-auto max-w-sm rounded-xl border bg-muted/40 p-4">
              <div className="text-xs text-muted-foreground">رقم المرجع للمتابعة</div>
              <div className="mt-1 font-mono text-xl font-bold text-primary" dir="ltr">
                {submittedRef.referenceNumber}
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSubmittedRef(null);
                setApplicantName("");
                setApplicantEmail("");
                setApplicantPhone("");
                setCoverNote("");
                setSelectedFile(null);
                setConsentChecked(false);
                void fetchCaptcha();
              }}
            >
              تقديم طلب آخر
            </Button>
          </section>
        ) : (
          <div className="space-y-6">
            <section className="rounded-2xl border bg-card p-6 shadow-soft space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-primary">
                  <BriefcaseBusiness className="size-5" />
                  <h2 className="font-display text-2xl font-bold text-foreground">{job.title}</h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                  <Building2 className="size-3.5" />
                  {job.companyName} · {job.cityOrRef}
                </span>
              </div>
              {job.department && (
                <p className="text-xs text-muted-foreground">القسم: {job.department}</p>
              )}
              <div className="rounded-xl bg-muted/40 p-4">
                <h3 className="mb-2 text-xs font-semibold text-foreground">متطلبات الوظيفة:</h3>
                <pre className="whitespace-pre-wrap font-sans text-sm leading-6 text-muted-foreground">
                  {job.requirements}
                </pre>
              </div>
            </section>

            <section className="rounded-2xl border bg-card p-6 shadow-soft">
              <h3 className="mb-4 font-display text-xl">بيانات المتقدم ورفع السيرة الذاتية</h3>
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="apply-name">الاسم الكامل *</Label>
                    <Input
                      id="apply-name"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      placeholder="مثال: سارة المنصور"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="apply-email">البريد الإلكتروني *</Label>
                    <Input
                      id="apply-email"
                      type="email"
                      dir="ltr"
                      className="text-left"
                      value={applicantEmail}
                      onChange={(e) => setApplicantEmail(e.target.value)}
                      placeholder="name@example.com"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="apply-phone">رقم الجوال (اختياري)</Label>
                  <Input
                    id="apply-phone"
                    dir="ltr"
                    className="text-left"
                    value={applicantPhone}
                    onChange={(e) => setApplicantPhone(e.target.value)}
                    placeholder="+966 5X XXX XXXX"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="apply-cv-file">
                    ملف السيرة الذاتية (PDF / DOCX / TXT / MD) *
                  </Label>
                  <div className="rounded-xl border border-dashed bg-muted/20 p-4 space-y-2">
                    <label
                      htmlFor="apply-cv-file"
                      className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border bg-background px-4 py-3 text-sm font-medium hover:bg-muted/50"
                    >
                      <FileUp className="size-4 text-primary" />
                      <span>
                        {selectedFile ? "تغيير ملف السيرة الذاتية" : "اختر ملف السيرة الذاتية"}
                      </span>
                      <input
                        id="apply-cv-file"
                        type="file"
                        accept={CV_FILE_ACCEPT}
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                    </label>
                    {selectedFile && (
                      <p className="text-xs text-primary font-medium text-center">
                        الملف المرفق: {selectedFile.name} (
                        {Math.max(1, Math.round(selectedFile.size / 1024)).toLocaleString("ar")}{" "}
                        ك.ب)
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="apply-cover">رسالة تعريفية مختصرة (اختياري)</Label>
                  <Textarea
                    id="apply-cover"
                    rows={3}
                    value={coverNote}
                    onChange={(e) => setCoverNote(e.target.value)}
                    placeholder="ملخص سريع عن خبرتك وسبب ملاءمتك لهذه الوظيفة..."
                  />
                </div>

                <div className="rounded-xl border bg-muted/30 p-3.5 flex items-start gap-3">
                  <Checkbox
                    id="apply-consent"
                    checked={consentChecked}
                    onCheckedChange={(checked) => setConsentChecked(checked === true)}
                    className="mt-0.5"
                  />
                  <Label htmlFor="apply-consent" className="text-xs leading-5 cursor-pointer">
                    أوافق على حفظ سيرتي الذاتية وبياناتي في نظام الشركة الآمن لاستخدامها حصرياً في
                    تقييم هذا الطلب والتواصل معي بخصوص هذه الوظيفة.
                  </Label>
                </div>

                <div className="rounded-xl border bg-muted/30 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label
                      htmlFor="apply-captcha"
                      className="flex items-center gap-1.5 text-xs font-semibold"
                    >
                      <ShieldCheck className="size-4 text-primary" />
                      {captchaQuestion || "تحقق أمني"}
                    </Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={loadingCaptcha}
                      onClick={() => void fetchCaptcha()}
                      className="h-7 text-xs"
                    >
                      <RefreshCw className={`size-3.5 ${loadingCaptcha ? "animate-spin" : ""}`} />{" "}
                      تغيير السؤال
                    </Button>
                  </div>
                  <Input
                    id="apply-captcha"
                    value={captchaAnswer}
                    onChange={(e) => setCaptchaAnswer(e.target.value)}
                    placeholder="أدخل الناتج بالأرقام..."
                    required
                  />
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={handleFillSampleCv}
                    disabled={submitting}
                    className="sm:w-auto"
                  >
                    <Sparkles className="size-4" />
                    تعبئة تجريبية للسيرة الذاتية
                  </Button>
                  <Button
                    type="submit"
                    size="lg"
                    className="w-full sm:flex-1"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="size-4 animate-spin" /> جارٍ حفظ السيرة الذاتية وإرسال
                        الطلب...
                      </>
                    ) : (
                      "إرسال طلب التوظيف"
                    )}
                  </Button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
