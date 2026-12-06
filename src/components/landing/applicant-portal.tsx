import { useState, type ChangeEvent, type FormEvent } from "react";
import {
  Briefcase,
  CheckCircle2,
  FileText,
  FileUp,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import assistantMark from "@/assets/nukhba-assistant.svg";
import { Badge } from "@/components/ui/badge";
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
import { getCvFileExtension, MAX_CV_FILE_BYTES, readFileAsBase64 } from "@/lib/cv-file";
import { submitCandidateCvAction } from "@/lib/workspace-security.functions";
import type { WorkspaceSnapshotDto } from "@/lib/workspace-security.types";

type ApplicantPortalProps = {
  workspaceSnapshot: WorkspaceSnapshotDto;
  onSubmitted: () => Promise<void>;
  onSignOut: () => Promise<void>;
};

const APPLICATION_STATUS_LABELS: Record<"new" | "reviewed" | "shortlisted" | "rejected", string> = {
  new: "تم الاستلام",
  reviewed: "قيد المراجعة",
  shortlisted: "مرشح للمقابلة",
  rejected: "مغلق",
};

export function ApplicantPortal({
  workspaceSnapshot,
  onSubmitted,
  onSignOut,
}: ApplicantPortalProps) {
  const submitCandidateCvFn = useServerFn(submitCandidateCvAction);

  const jobs = workspaceSnapshot.candidatePortalJobs ?? [];
  const myApplications = workspaceSnapshot.myApplications ?? [];

  const [selectedJobId, setSelectedJobId] = useState<string>(jobs[0]?.jobId ?? "__general__");
  const [applicantName, setApplicantName] = useState(workspaceSnapshot.profile.fullName || "");
  const [applicantPhone, setApplicantPhone] = useState("");
  const [coverNote, setCoverNote] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    referenceNumber: string;
    jobTitle: string;
    companyName: string;
  } | null>(null);

  const selectedJob = jobs.find((j) => j.jobId === selectedJobId) ?? null;

  const handleFilePick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = "";
    setError(null);
    if (!file) return;

    const ext = getCvFileExtension(file.name);
    if (!ext) {
      setError("صيغة الملف غير مدعومة. اختر ملف PDF أو Word بصيغة DOCX أو ملفاً نصياً.");
      return;
    }
    if (file.size === 0) {
      setError("الملف المختار فارغ.");
      return;
    }
    if (file.size > MAX_CV_FILE_BYTES) {
      setError("حجم ملف السيرة الذاتية يتجاوز الحد الأقصى المسموح (8 ميجابايت).");
      return;
    }

    setSelectedFile(file);
  };

  const handleFillSampleCv = () => {
    const profile =
      CANDIDATE_SAMPLE_PROFILES[sampleIndex % CANDIDATE_SAMPLE_PROFILES.length] ??
      CANDIDATE_SAMPLE_PROFILES[0]!;
    setApplicantName(profile.fullName);
    setApplicantPhone(profile.phone);
    setCoverNote(formatSampleCoverNote(profile));
    setSelectedFile(createSampleCvFile(profile));
    setConsentAccepted(true);
    setError(null);
    setSubmittedReceipt(null);
    setSampleIndex((prev) => (prev + 1) % CANDIDATE_SAMPLE_PROFILES.length);
    toast.success(`تمت تعبئة نموذج السيرة التجريبية: ${profile.fullName} (${profile.tierLabel})`);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    if (applicantName.trim().length < 2) {
      setError("يرجى إدخال الاسم الكامل (حرفين على الأقل).");
      return;
    }
    if (!selectedFile) {
      setError("يرجى إرفاق ملف السيرة الذاتية قبل الإرسال.");
      return;
    }
    if (!consentAccepted) {
      setError("يرجى الموافقة على إقرار حفظ ومعالجة السيرة الذاتية قبل الإرسال.");
      return;
    }

    setSubmitting(true);
    try {
      const fileBase64 = await readFileAsBase64(selectedFile);
      const res = await submitCandidateCvFn({
        data: {
          ...(selectedJobId !== "__general__" ? { jobId: selectedJobId } : {}),
          applicantName: applicantName.trim(),
          applicantPhone: applicantPhone.trim(),
          coverNote: coverNote.trim(),
          fileName: selectedFile.name,
          mimeType: selectedFile.type,
          fileBase64,
          consent: true,
        },
      });

      setSubmittedReceipt({
        referenceNumber: res.referenceNumber,
        jobTitle: res.jobTitle,
        companyName: res.companyName,
      });
      setSelectedFile(null);
      setCoverNote("");
      setConsentAccepted(false);
      toast.success("تم رفع السيرة الذاتية وحفظها في قاعدة بيانات الشركة بنجاح");
      await onSubmitted();
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "تعذّر رفع السيرة الذاتية حالياً. يرجى المحاولة مجدداً.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-background pb-16" dir="rtl">
      <header className="bg-hero text-primary-foreground">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-9">
          <div className="flex items-center gap-3">
            <img src={assistantMark} alt="نخبة" className="size-11 shrink-0 rounded-2xl" />
            <div>
              <h1 className="font-brand text-2xl sm:text-3xl font-extrabold leading-relaxed tracking-normal">
                نخبة — بوابة المتقدمين
              </h1>
              <p className="mt-1 text-sm opacity-90">
                رفع السيرة الذاتية والتقديم المباشر على الوظائف المتاحة في الشركة
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl bg-primary-foreground/10 px-3 py-1.5 text-xs">
              <strong>{workspaceSnapshot.profile.fullName}</strong> (
              <span dir="ltr">{workspaceSnapshot.profile.email}</span>) · متقدم
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => void onSignOut()}>
              <LogOut className="size-3.5" /> تسجيل الخروج
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto -mt-6 max-w-4xl space-y-6 px-5">
        {submittedReceipt && (
          <section
            role="status"
            className="rounded-2xl border border-emerald-500/40 bg-card p-6 shadow-soft space-y-3"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-foreground">
                  تم استلام سيرتك الذاتية بنجاح
                </h2>
                <p className="text-sm text-muted-foreground">
                  حُفظ ملفك مباشرة في قاعدة بيانات التوظيف الخاصة بـ{" "}
                  <strong>{submittedReceipt.companyName}</strong> لوظيفة «
                  <strong>{submittedReceipt.jobTitle}</strong>» وسيظهر فوراً لمدير الشركة وفريق
                  الموارد البشرية.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3 text-sm">
              <span>
                الرقم المرجعي للطلب:{" "}
                <strong dir="ltr" className="font-mono text-primary">
                  {submittedReceipt.referenceNumber}
                </strong>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSubmittedReceipt(null)}
              >
                إرسال سيرة ذاتية لوظيفة أخرى
              </Button>
            </div>
          </section>
        )}

        <section
          className="rounded-2xl border bg-card p-6 shadow-soft sm:p-8 space-y-5"
          aria-labelledby="candidate-cv-upload-title"
        >
          <div className="flex items-start gap-3 border-b pb-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <FileUp className="size-5" />
            </span>
            <div>
              <h2 id="candidate-cv-upload-title" className="font-display text-xl font-bold">
                رفع السيرة الذاتية والتقديم
              </h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                تُرفع السيرة الذاتية مباشرةً وتُحفظ بأمان لدى إدارة الموارد البشرية في الشركة دون
                إمكانية اطلاع أي متقدمين آخرين عليها.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="candidate-job-select">الوظيفة المستهدفة</Label>
              <div className="relative">
                <select
                  id="candidate-job-select"
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {jobs.map((job) => (
                    <option key={job.jobId} value={job.jobId}>
                      {job.title} {job.department ? `— ${job.department}` : ""}
                    </option>
                  ))}
                  <option value="__general__">تقديم عام — قاعدة بيانات المرشحين</option>
                </select>
              </div>
              {selectedJob && (
                <div className="rounded-xl border bg-muted/30 p-3.5 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <Briefcase className="size-3.5 text-primary" />
                    <span>{selectedJob.title}</span>
                    {selectedJob.cityOrRef && (
                      <span className="text-muted-foreground">· {selectedJob.cityOrRef}</span>
                    )}
                  </div>
                  <p className="line-clamp-3 leading-5 text-muted-foreground">
                    {selectedJob.requirements}
                  </p>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="candidate-full-name">الاسم الكامل</Label>
                <div className="relative">
                  <UserRound className="absolute start-3 top-3 size-4 text-muted-foreground" />
                  <Input
                    id="candidate-full-name"
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={160}
                    className="ps-9"
                    placeholder="اكتب اسمك الكامل"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="candidate-email-readonly">البريد الإلكتروني المسجّل</Label>
                <div className="relative">
                  <Mail className="absolute start-3 top-3 size-4 text-muted-foreground" />
                  <Input
                    id="candidate-email-readonly"
                    type="email"
                    dir="ltr"
                    readOnly
                    value={workspaceSnapshot.profile.email}
                    className="bg-muted/40 pe-9 text-left text-muted-foreground"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="candidate-phone">رقم الجوال (اختياري)</Label>
              <div className="relative">
                <Phone className="absolute start-3 top-3 size-4 text-muted-foreground" />
                <Input
                  id="candidate-phone"
                  dir="ltr"
                  value={applicantPhone}
                  onChange={(e) => setApplicantPhone(e.target.value)}
                  maxLength={40}
                  className="pe-9 text-left"
                  placeholder="+966 5X XXX XXXX"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="candidate-cover-note">نبذة مختصرة عن خبرتك (اختياري)</Label>
              <Textarea
                id="candidate-cover-note"
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="اذكر أبرز خبراتك أو الدافع للتقديم على هذه الوظيفة..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="candidate-cv-file">ملف السيرة الذاتية (PDF, DOCX, TXT, MD)</Label>
              <label
                htmlFor="candidate-cv-file"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/20 px-4 py-6 text-center transition hover:border-primary/60 hover:bg-muted/40"
              >
                <FileText className="size-7 text-primary" />
                {selectedFile ? (
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-foreground">{selectedFile.name}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {(selectedFile.size / 1024).toFixed(1)} كيلوبايت — اضغط لتغيير الملف
                    </p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-foreground">
                      اضغط لاختيار ملف السيرة الذاتية
                    </p>
                    <p className="text-xs text-muted-foreground">
                      الحد الأقصى لحجم الملف 8 ميجابايت
                    </p>
                  </div>
                )}
              </label>
              <input
                id="candidate-cv-file"
                type="file"
                accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={handleFilePick}
                className="sr-only"
              />
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border bg-muted/30 p-3.5">
              <Checkbox
                id="candidate-consent"
                checked={consentAccepted}
                onCheckedChange={(checked) => setConsentAccepted(checked === true)}
                className="mt-0.5"
              />
              <Label
                htmlFor="candidate-consent"
                className="cursor-pointer text-xs leading-6 text-muted-foreground"
              >
                أوافق على حفظ ومعالجة بيانات سيرتي الذاتية في قاعدة بيانات الشركة حصرياً لأغراض
                التوظيف ومراجعتها من قِبل فريق الموارد البشرية.
              </Label>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
              >
                {error}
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
              <Button type="submit" size="lg" className="w-full sm:flex-1" disabled={submitting}>
                <FileUp className="size-4" />
                {submitting
                  ? "جارٍ رفع السيرة الذاتية وحفظها..."
                  : "رفع السيرة الذاتية وإرسال الطلب"}
              </Button>
            </div>
          </form>
        </section>

        <section
          className="rounded-2xl border bg-card p-6 shadow-soft space-y-4"
          aria-labelledby="candidate-own-apps-heading"
        >
          <div className="flex items-center justify-between gap-2 border-b pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary" />
              <h2 id="candidate-own-apps-heading" className="font-display text-lg font-bold">
                طلباتي المرسلة ({myApplications.length.toLocaleString("ar")})
              </h2>
            </div>
            <span className="text-xs text-muted-foreground">تظهر طلباتك الخاصة فقط</span>
          </div>

          {myApplications.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              لم تقم برفع أي سيرة ذاتية بعد. استخدم النموذج أعلاه لإرسال طلبك الأول.
            </p>
          ) : (
            <ul className="divide-y">
              {myApplications.map((app) => (
                <li
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{app.jobTitle}</span>
                      <Badge variant="outline">
                        {APPLICATION_STATUS_LABELS[app.status] ?? "تم الاستلام"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      الملف: <span dir="ltr">{app.resumeFileName}</span> · مرجع:{" "}
                      <span dir="ltr" className="font-mono">
                        {app.referenceNumber}
                      </span>
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat("ar", { dateStyle: "medium" }).format(
                      new Date(app.createdAt),
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
