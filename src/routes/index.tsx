import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type ChangeEvent } from "react";
import { nanoid } from "nanoid";
import { toast } from "sonner";
import { GoogleAuthGate } from "@/components/google-auth-gate";
import { StaffPasswordCard } from "@/components/staff-password-card";
import { CvScreeningForm } from "@/components/landing/cv-screening-form";
import { CvScreeningResults } from "@/components/landing/cv-screening-results";
import { LandingHeader } from "@/components/landing/landing-header";
import { OnboardingModule } from "@/components/landing/onboarding-module";
import { inferCandidateName, SAMPLE, SAMPLE_BATCH_CANDIDATES } from "@/components/landing/samples";
import { SimulatorModule } from "@/components/landing/simulator-module";
import type {
  AcceptedCandidate,
  QueuedCandidate,
  ScreeningFormState,
} from "@/components/landing/types";
import { ApplicantPortal } from "@/components/landing/applicant-portal";
import {
  AuthCheckingScreen,
  ScreeningErrorBoundary,
  WorkspaceErrorScreen,
  WorkspaceLoadingScreen,
} from "@/components/landing/workspace-gate-screens";
import {
  CompaniesModule,
  JobsModule,
  NotificationsModule,
  RecordsModule,
} from "@/components/landing/workspace-modules";
import { supabase } from "@/integrations/supabase/client";
import { analyzeCvBatch, type BatchCandidateResult } from "@/lib/analyze.functions";
import { saveCompanyProfile, type CompanyProfile } from "@/lib/company-profile";
import {
  copyTextSafely,
  formatCandidateReport,
  getHrDecisionLabel,
  MIN_CV_LENGTH,
  validateCandidateNameForSave,
  validateScreeningInputs,
  type HrDecisionStatus,
  type ScreeningValidationResult,
} from "@/lib/cv-decision";
import {
  getCvFileExtension,
  isLikelyUnreadablePdfText,
  MAX_CV_FILE_BYTES,
  MAX_CV_TEXT_LENGTH,
  normalizeCvText,
  readFileAsBase64,
  SCANNED_PDF_ERROR_MESSAGE,
} from "@/lib/cv-file";
import { extractCvText, ocrPdfPageImages } from "@/lib/cv-file.functions";
import {
  DEFAULT_HIRING_POLICY,
  isCustomHiringPolicyActive,
  saveHiringPolicy,
  type HiringPolicy,
} from "@/lib/hiring-policy";
import {
  DEFAULT_JOB_TEMPLATES,
  type JobTemplate,
  type JobTemplateInput,
} from "@/lib/job-templates";
import { extractScannedPdfWithOcr } from "@/lib/pdf-ocr";
import { redactCandidatePiiForModel } from "@/lib/pii-redaction";
import {
  appendAuditLog,
  DEFAULT_PRIVACY_SETTINGS,
  loadAuditLogs,
  loadPrivacySettings,
  savePrivacySettings,
  type AuditActionType,
  type AuditLogEntry,
  type PrivacySettings,
} from "@/lib/privacy-governance";
import {
  buildVaultCandidateRecord,
  getVaultStatusSummary,
  saveEncryptedRecordsDelta,
  type UnlockedVaultSession,
  type VaultSimulatorRecord,
  type VaultStatusSummary,
} from "@/lib/records-vault";
import { saveCandidateAnalysis } from "@/lib/records.functions";
import { upsertUserProfileFromUser } from "@/lib/supabase-profile-sync";
import {
  canAccessModule,
  canPerformAction,
  POLICY_EDIT_DENIED_MESSAGE,
  WORKSPACE_ROLE_META,
  type WorkspaceModuleId,
} from "@/lib/workspace-auth";
import {
  assignCompanyMemberRoleAction,
  createCompanyWorkspaceAction,
  deleteCompanyApplicationAction,
  deleteCompanyJobTemplateAction,
  getAuthenticatedWorkspace,
  logCompanyAuditAction,
  markNotificationReadAction,
  revertPolicyVersion,
  saveCompanyProfileAction,
  updateCompanyHandbook,
  updateCompanyHiringPolicy,
  upsertCompanyJobTemplateAction,
} from "@/lib/workspace-security.functions";
import type { ApplicationDto, WorkspaceSnapshotDto } from "@/lib/workspace-security.types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "نخبة — منصة فرز السير الذاتية وتأهيل الموظفين" },
      {
        name: "description",
        content:
          "حلّل السير الذاتية وفق معايير الوظيفة وسياسة التوظيف للشركة، قارن المرشحين واحفظ النتائج بأمان، وأدر تأهيل الموظفين الجدد باللغة العربية.",
      },
      { property: "og:title", content: "نخبة — فرز السير الذاتية وتأهيل الموظفين" },
      {
        property: "og:description",
        content:
          "منصة عربية متكاملة لفرز السير الذاتية، المقارنة المجهولة، إدارة الشركات المتعددة، وتهيئة الموظفين الجدد.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IndexWithBoundary,
});

function IndexWithBoundary() {
  return (
    <ScreeningErrorBoundary>
      <Index />
    </ScreeningErrorBoundary>
  );
}

function Index() {
  const [authChecked, setAuthChecked] = useState(false);
  const [hasAuthSession, setHasAuthSession] = useState(false);
  const [workspaceSnapshot, setWorkspaceSnapshot] = useState<WorkspaceSnapshotDto | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<WorkspaceModuleId>("cv");
  const [requestedCompanyId, setRequestedCompanyId] = useState<string | undefined>(undefined);
  const [draftHiringPolicy, setDraftHiringPolicy] = useState<HiringPolicy>(DEFAULT_HIRING_POLICY);

  const analyzeBatch = useServerFn(analyzeCvBatch);
  const extractText = useServerFn(extractCvText);
  const runServerPdfOcr = useServerFn(ocrPdfPageImages);
  const saveAnalysis = useServerFn(saveCandidateAnalysis);

  const fetchWorkspaceFn = useServerFn(getAuthenticatedWorkspace);
  const updateHandbookFn = useServerFn(updateCompanyHandbook);
  const updateHiringPolicyFn = useServerFn(updateCompanyHiringPolicy);
  const revertPolicyFn = useServerFn(revertPolicyVersion);
  const saveCompanyProfileFn = useServerFn(saveCompanyProfileAction);
  const upsertJobFn = useServerFn(upsertCompanyJobTemplateAction);
  const deleteJobFn = useServerFn(deleteCompanyJobTemplateAction);
  const createCompanyFn = useServerFn(createCompanyWorkspaceAction);
  const assignMemberRoleFn = useServerFn(assignCompanyMemberRoleAction);
  const markNotifReadFn = useServerFn(markNotificationReadAction);
  const deleteApplicationFn = useServerFn(deleteCompanyApplicationAction);
  const logAuditFn = useServerFn(logCompanyAuditAction);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    DEFAULT_JOB_TEMPLATES[0]?.id ?? null,
  );
  const [handbookOpen, setHandbookOpen] = useState(false);

  const [vaultSession, setVaultSession] = useState<UnlockedVaultSession | null>(null);
  const [vaultStatus, setVaultStatus] = useState<VaultStatusSummary>({
    initialized: false,
    roleDefaults: { owner: true, hr: true },
    pendingCount: 0,
    hasEncryptedData: false,
  });
  const [vaultRecordIdMap, setVaultRecordIdMap] = useState<Record<string, string>>({});

  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(DEFAULT_PRIVACY_SETTINGS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [anonymousMode, setAnonymousMode] = useState(false);
  const [uploadConsentAccepted, setUploadConsentAccepted] = useState(false);

  const [f, setF] = useState<ScreeningFormState>(() => {
    const initial = DEFAULT_JOB_TEMPLATES[0];
    return {
      candidateName: "",
      title: initial?.title ?? "محاسب مالي أول",
      requirements: initial?.requirements ?? "",
      cv: "",
      handbook: initial?.handbook ?? "",
    };
  });

  const [candidateQueue, setCandidateQueue] = useState<QueuedCandidate[]>([]);
  const [validationError, setValidationError] = useState<Extract<
    ScreeningValidationResult,
    { ok: false }
  > | null>(null);
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<BatchCandidateResult[]>([]);
  const [selectedResultId, setSelectedResultId] = useState<string | null>(null);
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);
  const [showAllDetails, setShowAllDetails] = useState(false);
  const [simulatorCandidateId, setSimulatorCandidateId] = useState<string | null>(null);
  const [hrDecisions, setHrDecisions] = useState<Record<string, HrDecisionStatus>>({});
  const [hrNotes, setHrNotes] = useState<Record<string, string>>({});
  const [hrFilter, setHrFilter] = useState<"all" | HrDecisionStatus>("all");
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
  const [pdfTargetCandidateId, setPdfTargetCandidateId] = useState<string | null>(null);
  const [savingMap, setSavingMap] = useState<Record<string, boolean>>({});
  const [savedMap, setSavedMap] = useState<Record<string, string>>({});
  const [saveErrorMap, setSaveErrorMap] = useState<Record<string, string>>({});
  const [acceptedCandidate, setAcceptedCandidate] = useState<AcceptedCandidate | null>(null);

  const activeCompany = workspaceSnapshot?.activeCompany ?? null;
  const companies = workspaceSnapshot?.companies ?? [];
  const templates: JobTemplate[] = activeCompany?.jobTemplates ?? [];
  const hiringPolicy = draftHiringPolicy;
  const companyProfile: CompanyProfile = activeCompany?.profile ?? {
    companyName: "نخبة",
    department: "إدارة الموارد البشرية",
    hiringManager: "مسؤول التوظيف",
    cityOrRef: "الرياض",
    closingNotes: "",
  };

  const refreshVaultStatus = () => {
    setVaultStatus(getVaultStatusSummary());
  };

  const refreshWorkspace = async (companyIdOverride?: string) => {
    const targetCompanyId = companyIdOverride ?? requestedCompanyId;
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const snapshot = await fetchWorkspaceFn({
        data: targetCompanyId ? { companyId: targetCompanyId } : undefined,
      });
      setWorkspaceSnapshot(snapshot);
      if (snapshot.activeCompany) {
        setDraftHiringPolicy(snapshot.activeCompany.hiringPolicy);
        const firstTpl = snapshot.activeCompany.jobTemplates[0];
        setSelectedTemplateId((prev) => {
          const stillExists =
            prev && snapshot.activeCompany?.jobTemplates.some((item) => item.id === prev);
          return stillExists ? prev : (firstTpl?.id ?? null);
        });
        if (firstTpl) {
          setF((prev) =>
            prev.requirements.trim()
              ? prev
              : {
                  ...prev,
                  title: firstTpl.title,
                  requirements: firstTpl.requirements,
                  handbook: firstTpl.handbook,
                },
          );
        }
      }
      if (!canAccessModule(snapshot.role, activeModule)) {
        setActiveModule(canAccessModule(snapshot.role, "cv") ? "cv" : "onboarding");
      }
    } catch (err) {
      console.error("[Nukhba Workspace Sync Error]", err);
      setWorkspaceError(
        err instanceof Error ? err.message : "تعذّر تحميل مساحة العمل والتحقق من الصلاحيات.",
      );
    } finally {
      setWorkspaceLoading(false);
    }
  };

  const recordAudit = (action: AuditActionType, targetLabel: string, details: string) => {
    if (!workspaceSnapshot || !activeCompany) return;
    const actorName = workspaceSnapshot.profile.fullName || "مستخدم النظام";
    const actorRoleLabel = WORKSPACE_ROLE_META[workspaceSnapshot.role].shortLabel;
    const updated = appendAuditLog({
      actorName,
      actorRoleLabel,
      companyId: activeCompany.id,
      action,
      targetLabel,
      details,
    });
    setAuditLogs(updated);
    void logAuditFn({
      data: {
        companyId: activeCompany.id,
        action,
        targetLabel,
        details,
      },
    })
      .then((serverEntry) => {
        setWorkspaceSnapshot((prev) =>
          prev
            ? {
                ...prev,
                auditLogs: [serverEntry, ...prev.auditLogs].slice(0, 200),
              }
            : prev,
        );
      })
      .catch(() => {
        // Ignore transient audit log sync errors
      });
  };

  useEffect(() => {
    try {
      const loadedPrivacy = loadPrivacySettings();
      setPrivacySettings(loadedPrivacy);
      setAnonymousMode(loadedPrivacy.anonymousReviewDefault);
      setAuditLogs(loadAuditLogs());
      setVaultStatus(getVaultStatusSummary());
    } catch {
      // Safe fallback to defaults if browser storage is restricted
    }

    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const loggedIn = Boolean(data.session);
      setHasAuthSession(loggedIn);
      setAuthChecked(true);
      if (loggedIn && data.session) {
        void upsertUserProfileFromUser(data.session.user).then(() => refreshWorkspace());
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const loggedIn = Boolean(session);
      setHasAuthSession(loggedIn);
      setAuthChecked(true);
      if (loggedIn && session) {
        void upsertUserProfileFromUser(session.user).then(() => refreshWorkspace());
      } else {
        setWorkspaceSnapshot(null);
        setVaultSession(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchActiveCompany = (companyId: string) => {
    const target = companies.find((c) => c.id === companyId);
    if (!target) return;
    setRequestedCompanyId(companyId);
    saveCompanyProfile(target.profile);
    saveHiringPolicy(target.hiringPolicy);
    setDraftHiringPolicy(target.hiringPolicy);

    const firstTpl = target.jobTemplates[0];
    setSelectedTemplateId(firstTpl?.id ?? null);
    setF({
      candidateName: "",
      title: firstTpl?.title ?? "",
      requirements: firstTpl?.requirements ?? "",
      cv: "",
      handbook: firstTpl?.handbook ?? "",
    });
    setCandidateQueue([]);
    setResults([]);
    setSelectedCompareIds([]);
    setAcceptedCandidate(null);
    void refreshWorkspace(companyId);
    toast.success(`تم التبديل إلى شركة «${target.profile.companyName}»`);
  };

  const applyTemplate = (template: JobTemplate) => {
    setSelectedTemplateId(template.id);
    setF((prev) => ({
      ...prev,
      title: template.title,
      requirements: template.requirements,
      handbook: template.handbook || prev.handbook,
    }));
    setValidationError(null);
  };

  const handleTemplateSelect = (value: string) => {
    if (value === "__custom__") {
      setSelectedTemplateId(null);
      return;
    }
    const found = templates.find((item) => item.id === value);
    if (found) {
      applyTemplate(found);
    }
  };

  const handleSaveTemplate = async (
    input: JobTemplateInput,
    editingId?: string,
  ): Promise<JobTemplate> => {
    if (!activeCompany) {
      throw new Error("لا توجد شركة نشطة لحفظ الوظيفة.");
    }
    const saved = await upsertJobFn({
      data: {
        companyId: activeCompany.id,
        ...(editingId ? { editingId } : {}),
        input,
      },
    });
    await refreshWorkspace(activeCompany.id);
    if (selectedTemplateId === saved.id) {
      setF((prev) => ({
        ...prev,
        title: saved.title,
        requirements: saved.requirements,
        handbook: saved.handbook || prev.handbook,
      }));
    }
    return saved;
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!activeCompany) return;
    await deleteJobFn({ data: { companyId: activeCompany.id, jobId: id } });
    if (selectedTemplateId === id) {
      setSelectedTemplateId(null);
    }
    await refreshWorkspace(activeCompany.id);
  };

  const handleResetTemplates = async () => {
    if (!activeCompany) return;
    for (const tpl of DEFAULT_JOB_TEMPLATES) {
      await upsertJobFn({
        data: {
          companyId: activeCompany.id,
          editingId: tpl.id,
          input: {
            title: tpl.title,
            department: tpl.department,
            requirements: tpl.requirements,
            handbook: tpl.handbook,
          },
        },
      });
    }
    await refreshWorkspace(activeCompany.id);
    if (DEFAULT_JOB_TEMPLATES[0]) {
      applyTemplate(DEFAULT_JOB_TEMPLATES[0]);
    }
  };

  const handleSaveCompanyPolicy = async (nextPolicy: HiringPolicy) => {
    if (!activeCompany) throw new Error(POLICY_EDIT_DENIED_MESSAGE);
    const res = await updateHiringPolicyFn({
      data: {
        companyId: activeCompany.id,
        hiringPolicy: nextPolicy,
      },
    });
    setDraftHiringPolicy(res.hiringPolicy);
    saveHiringPolicy(res.hiringPolicy);
    await refreshWorkspace(activeCompany.id);
  };

  const handleResetCompanyPolicy = async () => {
    await handleSaveCompanyPolicy({ ...DEFAULT_HIRING_POLICY });
  };

  const handleCompanyProfileChange = async (nextProfile: CompanyProfile) => {
    if (!activeCompany) return;
    await saveCompanyProfileFn({
      data: {
        companyId: activeCompany.id,
        profile: nextProfile,
      },
    });
    saveCompanyProfile(nextProfile);
    await refreshWorkspace(activeCompany.id);
  };

  const handleCompanyHandbookChange = async (nextGuide: string) => {
    if (!activeCompany) throw new Error(POLICY_EDIT_DENIED_MESSAGE);
    await updateHandbookFn({
      data: {
        companyId: activeCompany.id,
        handbook: nextGuide,
      },
    });
    await refreshWorkspace(activeCompany.id);
  };

  const handleRevertPolicyVersion = async (versionId: string) => {
    if (!activeCompany) throw new Error(POLICY_EDIT_DENIED_MESSAGE);
    const res = await revertPolicyFn({
      data: {
        companyId: activeCompany.id,
        versionId,
      },
    });
    setDraftHiringPolicy(res.hiringPolicy);
    await refreshWorkspace(activeCompany.id);
  };

  const handleCreateCompany = async (input: {
    companyName: string;
    department: string;
    hiringManager: string;
    cityOrRef: string;
  }) => {
    const created = await createCompanyFn({ data: input });
    setRequestedCompanyId(created.id);
    setSelectedTemplateId(null);
    setF({ candidateName: "", title: "", requirements: "", cv: "", handbook: "" });
    await refreshWorkspace(created.id);
  };

  const handleAssignMemberRole = async (input: {
    targetEmail: string;
    targetRole: WorkspaceSnapshotDto["role"];
  }) => {
    if (!activeCompany) {
      throw new Error("لا توجد شركة نشطة لتعيين الدور.");
    }
    const res = await assignMemberRoleFn({
      data: {
        companyId: activeCompany.id,
        targetEmail: input.targetEmail,
        targetRole: input.targetRole,
      },
    });
    await refreshWorkspace(activeCompany.id);
    return { status: res.status };
  };

  const handleMarkNotificationRead = async (notificationId?: string) => {
    if (!activeCompany) return;
    await markNotifReadFn({
      data: {
        companyId: activeCompany.id,
        ...(notificationId ? { notificationId } : {}),
      },
    });
    await refreshWorkspace(activeCompany.id);
  };

  const handleDeleteApplication = async (applicationId: string) => {
    if (!activeCompany) return;
    await deleteApplicationFn({
      data: {
        companyId: activeCompany.id,
        applicationId,
      },
    });
    await refreshWorkspace(activeCompany.id);
  };

  const handleScreenApplication = (app: ApplicationDto) => {
    const matchedTemplate = templates.find((t) => t.id === app.jobId);
    if (matchedTemplate) {
      setSelectedTemplateId(matchedTemplate.id);
    }
    setF({
      candidateName: app.applicantName,
      title: matchedTemplate?.title || app.jobTitle,
      requirements: matchedTemplate?.requirements || f.requirements,
      cv: app.cvText,
      handbook: matchedTemplate?.handbook || f.handbook,
    });
    setCandidateQueue([]);
    setActiveModule("cv");
    toast.success(`تم تحميل بيانات المتقدم «${app.applicantName}» في شاشة الفرز`);
  };

  const handlePrivacySettingsChange = (next: PrivacySettings) => {
    const saved = savePrivacySettings(next);
    setPrivacySettings(saved);
  };

  const set =
    (k: keyof ScreeningFormState) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (k === "title" || k === "requirements") {
        setSelectedTemplateId(null);
      }
      setF({ ...f, [k]: e.target.value });
      if (validationError) setValidationError(null);
    };

  const addCurrentCandidateToQueue = () => {
    const cvText = f.cv.trim();
    if (!cvText) {
      setFileError("أدخل نص السيرة الذاتية أو ارفع ملفاً قبل الإضافة للقائمة.");
      return;
    }
    if (cvText.length < MIN_CV_LENGTH) {
      setFileError(
        `نص السيرة الذاتية قصير جداً (${cvText.length.toLocaleString("ar")} حرف)؛ الحد الأدنى ${MIN_CV_LENGTH.toLocaleString("ar")} حرفاً قبل الإضافة لقائمة الفرز.`,
      );
      return;
    }
    const name = f.candidateName.trim() || inferCandidateName(cvText, candidateQueue.length + 1);
    setCandidateQueue((prev) => [...prev, { id: nanoid(8), candidateName: name, cv: cvText }]);
    setF((prev) => ({ ...prev, candidateName: "", cv: "" }));
    setFileError(null);
    setValidationError(null);
    setFileNotice(`تمت إضافة «${name}» إلى قائمة الفرز.`);
  };

  const removeQueuedCandidate = (id: string) => {
    setCandidateQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (files.length === 0) return;

    if (!uploadConsentAccepted) {
      setFileError(
        "يرجى تحديد مربع الموافقة على إقرار الخصوصية ومعالجة البيانات قبل رفع ملفات السير الذاتية.",
      );
      return;
    }

    setFileError(null);
    setFileNotice(null);
    setExtractStatus(null);
    setExtracting(true);

    try {
      const extractedItems: QueuedCandidate[] = [];
      let ocrUsedCount = 0;

      for (const file of files) {
        const extension = getCvFileExtension(file.name);
        if (!extension) {
          setFileError("صيغة غير مدعومة. اختر ملف PDF أو Word بصيغة DOCX أو ملفاً نصياً.");
          return;
        }
        if (file.size === 0) {
          setFileError(`الملف «${file.name}» فارغ.`);
          return;
        }
        if (file.size > MAX_CV_FILE_BYTES) {
          setFileError(`حجم الملف «${file.name}» يتجاوز 8 ميجابايت.`);
          return;
        }

        let text = "";
        if (extension === "txt" || extension === "md") {
          setExtractStatus(`جارٍ قراءة الملف النصي «${file.name}»...`);
          text = normalizeCvText(await file.text());
        } else if (extension === "docx") {
          setExtractStatus(`جارٍ استخراج النص من ملف Word «${file.name}»...`);
          const { extractDocxText } = await import("@/lib/docx-text");
          text = await extractDocxText(file);
        } else {
          setExtractStatus(`جارٍ فحص واستخراج النص من ملف PDF «${file.name}»...`);
          const base64 = await readFileAsBase64(file);
          const response = await extractText({ data: { fileName: file.name, base64 } });
          if (response.ok) {
            text = response.text;
          } else if (response.code === "SCANNED_PDF") {
            const ocrRes = await extractScannedPdfWithOcr({
              file,
              serverOcr: runServerPdfOcr,
              onProgress: (msg) => setExtractStatus(msg),
            });
            if (!ocrRes.ok) {
              setFileError(ocrRes.error);
              return;
            }
            text = ocrRes.text;
            ocrUsedCount += 1;
          } else {
            setFileError(response.error);
            return;
          }
        }

        if (!text) {
          setFileError(
            extension === "pdf"
              ? SCANNED_PDF_ERROR_MESSAGE
              : `لم نعثر على نص داخل «${file.name}». الصق نص السيرة في الحقل بدلاً منه.`,
          );
          return;
        }
        if (extension === "pdf" && isLikelyUnreadablePdfText(text)) {
          setFileError(SCANNED_PDF_ERROR_MESSAGE);
          return;
        }
        if (text.length < MIN_CV_LENGTH) {
          setFileError(
            `النص المستخرج من «${file.name}» قصير جداً (${text.length.toLocaleString("ar")} حرف)؛ الحد الأدنى ${MIN_CV_LENGTH.toLocaleString("ar")} حرفاً.`,
          );
          return;
        }
        if (text.length > MAX_CV_TEXT_LENGTH) {
          setFileError(`نص «${file.name}» أطول من 20,000 حرف. اختصره ثم أعد المحاولة.`);
          return;
        }

        const baseName = file.name.replace(/\.[^.]+$/, "").trim();
        extractedItems.push({
          id: nanoid(8),
          candidateName: baseName || inferCandidateName(text, candidateQueue.length + 1),
          cv: text,
        });
      }

      if (files.length === 1 && candidateQueue.length === 0 && extractedItems[0]) {
        const single = extractedItems[0];
        setF((previous) => ({
          ...previous,
          cv: single.cv,
          candidateName: previous.candidateName.trim() || single.candidateName,
        }));
        setValidationError(null);
        setFileNotice(
          ocrUsedCount > 0
            ? `تمت قراءة ملف PDF المصوّر «${files[0]!.name}» بنجاح عبر التعرف الضوئي (OCR).`
            : `تم استخراج النص من «${files[0]!.name}». يمكنك مراجعته أو بدء التحليل مباشرة.`,
        );
      } else {
        setCandidateQueue((prev) => [...prev, ...extractedItems]);
        setValidationError(null);
        setFileNotice(
          ocrUsedCount > 0
            ? `تمت إضافة ${extractedItems.length.toLocaleString("ar")} سيرة ذاتية إلى قائمة الفرز (شملت معالجة ${ocrUsedCount.toLocaleString("ar")} ملف مصوّر عبر OCR).`
            : `تمت إضافة ${extractedItems.length.toLocaleString("ar")} سيرة ذاتية إلى قائمة الفرز.`,
        );
      }
    } catch {
      setFileError("تعذّرت قراءة الملف. تأكد أنه صالح ثم أعد المحاولة.");
    } finally {
      setExtracting(false);
      setExtractStatus(null);
    }
  };

  const run = async () => {
    if (extracting || loading) return;

    const candidatesToEvaluate: QueuedCandidate[] = [...candidateQueue];
    if (f.cv.trim()) {
      candidatesToEvaluate.push({
        id: "active-cv",
        candidateName: f.candidateName.trim() || "مرشح بدون اسم",
        cv: f.cv.trim(),
      });
    }

    const validation = validateScreeningInputs({
      title: f.title,
      requirements: f.requirements,
      candidates: candidatesToEvaluate,
      activeCvDraft: f.cv,
    });

    if (!validation.ok) {
      setValidationError(validation);
      setError(null);
      return;
    }

    setValidationError(null);
    setError(null);
    setLoading(true);
    setResults([]);
    setSelectedResultId(null);
    setSelectedCompareIds([]);
    setShowAllDetails(false);
    setHrDecisions({});
    setHrNotes({});
    setHrFilter("all");
    setSavedMap({});
    setSaveErrorMap({});

    try {
      const sanitizedForModel = candidatesToEvaluate.map((c) => {
        const redacted = redactCandidatePiiForModel({
          cvText: c.cv,
          candidateName: c.candidateName,
        });
        return {
          id: c.id,
          candidateName: c.candidateName,
          cv: redacted.sanitizedText.trim() || c.cv.trim(),
        };
      });

      const response = await analyzeBatch({
        data: {
          title: f.title.trim(),
          requirements: f.requirements.trim(),
          handbook: f.handbook.trim(),
          hiringPolicy,
          candidates: sanitizedForModel,
        },
      });
      if (response && response.ok) {
        setResults(response.results);
        setSelectedResultId(response.results[0]?.id ?? null);
        setSimulatorCandidateId(response.results[0]?.id ?? null);
        if (response.results.length >= 2) {
          setSelectedCompareIds(response.results.slice(0, 3).map((r) => r.id));
        }

        const nextIdMap: Record<string, string> = {};
        const batchRunId = nanoid(6);
        const vaultCandidates = response.results.map((item) => {
          const vaultId = `cand-${batchRunId}-${item.id}`;
          nextIdMap[item.id] = vaultId;
          return buildVaultCandidateRecord({
            id: vaultId,
            candidateName: item.candidateName,
            jobTitle: f.title.trim(),
            result: item.result,
          });
        });
        setVaultRecordIdMap(nextIdMap);
        recordAudit(
          "create",
          f.title.trim(),
          `تحليل وحفظ ${response.results.length} مرشحاً مع تجريد البيانات الشخصية الحساسة`,
        );

        try {
          const nextPayload = await saveEncryptedRecordsDelta(
            { candidates: vaultCandidates },
            vaultSession,
          );
          if (nextPayload) {
            setVaultSession((prev) => (prev ? { ...prev, payload: nextPayload } : null));
          }
          refreshVaultStatus();
        } catch (vaultErr) {
          console.error("saveEncryptedRecordsDelta failed", vaultErr);
        }
      } else {
        setError(response?.error ?? "تعذّر إكمال التحليل حالياً. يمكنك إعادة المحاولة.");
      }
    } catch {
      setError("تعذّر الاتصال بخدمة التحليل أو حدث خطأ غير متوقع. يرجى إعادة المحاولة.");
    } finally {
      setLoading(false);
    }
  };

  const openPdfExport = (candidateId: string | null = null) => {
    setPdfTargetCandidateId(candidateId);
    setPdfDialogOpen(true);
  };

  const screenAnotherCandidate = () => {
    setF((prev) => ({
      ...prev,
      candidateName: "",
      cv: "",
    }));
    setCandidateQueue([]);
    setResults([]);
    setSelectedCompareIds([]);
    setHrDecisions({});
    setHrNotes({});
    setHrFilter("all");
    setSavedMap({});
    setSaveErrorMap({});
    setError(null);
    setFileError(null);
    setFileNotice(null);
    setValidationError(null);
    toast.success("تم تفريغ السيرة الذاتية والنتائج مع الإبقاء على الوظيفة والدليل");
  };

  const fillSingleSample = () => {
    setF({ ...SAMPLE });
    setCandidateQueue([]);
    setSelectedTemplateId(null);
    setValidationError(null);
    setError(null);
    setFileError(null);
    setFileNotice("تمت تعبئة بيانات تجريبية كاملة وجاهزة للتحليل مباشرة.");
  };

  const fillBatchSample = () => {
    setF({ ...SAMPLE, candidateName: "", cv: "" });
    setCandidateQueue(SAMPLE_BATCH_CANDIDATES);
    setSelectedTemplateId(null);
    setValidationError(null);
    setError(null);
    setFileError(null);
    setFileNotice("تمت تعبئة الوظيفة و3 سير ذاتية تجريبية جاهزة للفرز والترتيب.");
  };

  const getVisibleCandidateName = (item: BatchCandidateResult, rankIndex: number) =>
    anonymousMode
      ? `مرشح مجهول الهوية #${(rankIndex + 1).toLocaleString("ar")}`
      : item.candidateName;

  const handleCopyReport = async (item: BatchCandidateResult, rankIndex: number) => {
    try {
      const displayName = getVisibleCandidateName(item, rankIndex);
      const report = formatCandidateReport({
        candidateName: displayName,
        jobTitle: f.title.trim() || "الوظيفة المحددة",
        result: item.result,
        ...(hrDecisions[item.id] ? { hrDecision: hrDecisions[item.id]! } : {}),
      });
      const copied = await copyTextSafely(report);
      if (copied) {
        recordAudit("export", displayName, "نسخ تقرير المرشح التفصيلي");
        toast.success("تم نسخ التقرير");
      } else {
        toast.error("تعذّر النسخ التلقائي إلى الحافظة. جرّب تحديد النص ونسخه يدوياً.");
      }
    } catch {
      toast.error("حدث خطأ أثناء تحضير التقرير للنسخ.");
    }
  };

  const syncCandidateVaultMetadata = async (
    candidateId: string,
    overrideDecision?: HrDecisionStatus,
    overrideNote?: string,
  ) => {
    const item = results.find((r) => r.id === candidateId);
    const vaultId = vaultRecordIdMap[candidateId];
    if (!item || !vaultId) return;
    const hrDecision = overrideDecision ?? hrDecisions[candidateId];
    const hrNote = overrideNote !== undefined ? overrideNote : hrNotes[candidateId];
    const record = buildVaultCandidateRecord({
      id: vaultId,
      candidateName: item.candidateName,
      jobTitle: f.title.trim(),
      result: item.result,
      ...(hrDecision ? { hrDecision } : {}),
      ...(hrNote ? { hrNote } : {}),
    });
    try {
      const nextPayload = await saveEncryptedRecordsDelta({ candidates: [record] }, vaultSession);
      if (nextPayload) {
        setVaultSession((prev) => (prev ? { ...prev, payload: nextPayload } : null));
      }
      refreshVaultStatus();
    } catch {
      // Ignore vault metadata update failures silently
    }
  };

  const handleSetHrDecision = (
    candidateId: string,
    candidateName: string,
    status: HrDecisionStatus,
  ) => {
    if (!canPerformAction(workspaceSnapshot?.role ?? null, "set_hr_decision")) {
      toast.error("دورك الحالي لا يملك صلاحية تسجيل قرار التوظيف.");
      return;
    }
    setHrDecisions((prev) => ({
      ...prev,
      [candidateId]: status,
    }));
    void syncCandidateVaultMetadata(candidateId, status);
    recordAudit("edit", candidateName, `تسجيل قرار مسؤول التوظيف: ${getHrDecisionLabel(status)}`);
    toast.success(`تم تسجيل قرار «${getHrDecisionLabel(status)}» للمرشح ${candidateName}`);
  };

  const handleResultNameEdit = (candidateId: string, nextName: string) => {
    setResults((prev) =>
      prev.map((item) => (item.id === candidateId ? { ...item, candidateName: nextName } : item)),
    );
    setSaveErrorMap((prev) => {
      if (!prev[candidateId]) return prev;
      const next = { ...prev };
      delete next[candidateId];
      return next;
    });
  };

  const handleSimulatorEvaluationSaved = (simRecord: VaultSimulatorRecord) => {
    void saveEncryptedRecordsDelta({ simulatorEvaluations: [simRecord] }, vaultSession)
      .then((nextPayload) => {
        if (nextPayload) {
          setVaultSession((prev) => (prev ? { ...prev, payload: nextPayload } : null));
        }
        refreshVaultStatus();
      })
      .catch(() => {
        // Ignore vault storage errors
      });
  };

  const saveRecord = async (item: BatchCandidateResult) => {
    const nameError = validateCandidateNameForSave(item.candidateName);
    if (nameError) {
      setSaveErrorMap((prev) => ({
        ...prev,
        [item.id]: nameError,
      }));
      return;
    }

    const candidateName = item.candidateName.trim();
    setSavingMap((prev) => ({ ...prev, [item.id]: true }));
    setSaveErrorMap((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    try {
      const saved = await saveAnalysis({
        data: {
          candidateName,
          title: f.title,
          requirements: f.requirements,
          cv: item.cv,
          handbook: f.handbook,
          result: item.result,
        },
      });
      setSavedMap((prev) => ({ ...prev, [item.id]: saved.candidateId }));
      recordAudit("create", candidateName, `حفظ ملف المرشح للوظيفة «${f.title.trim()}»`);
      toast.success(`تم حفظ سجل «${candidateName}» وخطة تهيئته`);
    } catch {
      setSaveErrorMap((prev) => ({
        ...prev,
        [item.id]:
          "تعذّر الحفظ في الحساب. سجّل الدخول أولاً، أو استخدم زر نسخ التقرير دون تسجيل دخول.",
      }));
    } finally {
      setSavingMap((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  const acceptCandidateForOnboarding = (item: BatchCandidateResult, rankIndex: number) => {
    const displayName = getVisibleCandidateName(item, rankIndex);
    setAcceptedCandidate({
      candidateName: displayName,
      jobTitle: f.title,
      matchScore: item.result.match_score,
      onboarding: item.result.onboarding,
    });
    setActiveModule("onboarding");
    toast.success(`تم قبول «${displayName}» والانتقال إلى خطة التهيئة`);
  };

  const toggleCompareCandidate = (candidateId: string, checked: boolean) => {
    if (checked) {
      if (selectedCompareIds.includes(candidateId)) return;
      if (selectedCompareIds.length >= 3) {
        toast.warning("يمكن مقارنة 3 مرشحين كحد أقصى جنباً إلى جنب.");
        return;
      }
      setSelectedCompareIds((prev) => [...prev, candidateId]);
    } else {
      setSelectedCompareIds((prev) => prev.filter((id) => id !== candidateId));
    }
  };

  const handleWorkspaceSignOut = async () => {
    await supabase.auth.signOut();
    setWorkspaceSnapshot(null);
    setVaultSession(null);
    setHasAuthSession(false);
    setActiveModule("cv");
    toast.success("تم تسجيل الخروج بنجاح");
  };

  if (!authChecked) {
    return <AuthCheckingScreen />;
  }

  if (!hasAuthSession) {
    return <GoogleAuthGate destination="/" onAuthenticated={() => refreshWorkspace()} />;
  }

  if (workspaceLoading && !workspaceSnapshot) {
    return <WorkspaceLoadingScreen />;
  }

  if (workspaceError && !workspaceSnapshot) {
    return (
      <WorkspaceErrorScreen
        errorMessage={workspaceError}
        onRetry={() => void refreshWorkspace()}
        onSignOut={() => void handleWorkspaceSignOut()}
      />
    );
  }

  if (!workspaceSnapshot) {
    return <WorkspaceLoadingScreen />;
  }

  if (
    (!workspaceSnapshot.hasCompanyMembership ||
      workspaceSnapshot.role === "candidate" ||
      workspaceSnapshot.role === "viewer" ||
      !activeCompany)
  ) {
    return (
      <ApplicantPortal
        workspaceSnapshot={workspaceSnapshot}
        onSubmitted={() => refreshWorkspace()}
        onSignOut={() => handleWorkspaceSignOut()}
      />
    );
  }

  const currentRole = workspaceSnapshot?.role ?? null;
  const canAccessRecords = canAccessModule(currentRole, "records");
  const canAccessJobs = canAccessModule(currentRole, "jobs");
  const canAccessNotifications = canAccessModule(currentRole, "notifications");
  const canAccessCompanies = canAccessModule(currentRole, "companies");
  const canEditHandbook = canPerformAction(currentRole, "edit_handbook");
  const canEditPolicies = canPerformAction(currentRole, "edit_policies");
  const canRevertPolicies = canPerformAction(currentRole, "revert_policies");
  const canDeleteRecords = canPerformAction(currentRole, "delete_records");
  const canManageRetention = canPerformAction(currentRole, "manage_retention");
  const canViewAuditLog = canPerformAction(currentRole, "view_audit_log");
  const canManageJobs = canPerformAction(currentRole, "manage_jobs");
  const canDeleteJobs = canPerformAction(currentRole, "delete_jobs");
  const canSetHrDecision = canPerformAction(currentRole, "set_hr_decision");
  const canManageOnboardingTasks = canPerformAction(currentRole, "manage_onboarding_tasks");
  const unreadNotificationsCount = workspaceSnapshot?.unreadCount ?? 0;

  const policyActive = isCustomHiringPolicyActive(hiringPolicy);
  const totalCandidatesToAnalyze = candidateQueue.length + (f.cv.trim() ? 1 : 0);
  const filteredResults =
    hrFilter === "all" ? results : results.filter((item) => hrDecisions[item.id] === hrFilter);
  const activeDetailedResults = showAllDetails
    ? filteredResults
    : filteredResults.filter((item) => item.id === (selectedResultId ?? filteredResults[0]?.id));
  const displayedDetailedResults =
    activeDetailedResults.length > 0 ? activeDetailedResults : filteredResults.slice(0, 1);

  const comparedCandidates = selectedCompareIds
    .map((id) => results.find((r) => r.id === id))
    .filter((item): item is BatchCandidateResult => Boolean(item));

  const primaryCandidateName =
    results.find((item) => item.id === simulatorCandidateId)?.candidateName ||
    results[0]?.candidateName ||
    f.candidateName;

  const redactedCategoriesPreview = f.cv.trim()
    ? redactCandidatePiiForModel({ cvText: f.cv, candidateName: f.candidateName }).removedCategories
    : [];

  return (
    <main className="min-h-screen overflow-x-hidden pb-16">
      <LandingHeader
        companyName={companyProfile.companyName}
        companies={companies}
        activeCompany={activeCompany}
        workspaceSnapshot={workspaceSnapshot}
        activeModule={activeModule}
        unreadNotificationsCount={unreadNotificationsCount}
        vaultSession={vaultSession}
        canAccessNotifications={canAccessNotifications}
        canAccessRecords={canAccessRecords}
        canAccessJobs={canAccessJobs}
        canAccessCompanies={canAccessCompanies}
        onSwitchCompany={switchActiveCompany}
        onSelectModule={setActiveModule}
        onSignOut={() => void handleWorkspaceSignOut()}
      />

      <StaffPasswordCard />

      <div className="mx-auto max-w-5xl space-y-8 px-5 -mt-6" hidden={activeModule !== "cv"}>
        <CvScreeningForm
          f={f}
          candidateQueue={candidateQueue}
          hasResults={results.length > 0}
          companyName={companyProfile.companyName}
          templates={templates}
          selectedTemplateId={selectedTemplateId}
          hiringPolicy={hiringPolicy}
          policyActive={policyActive}
          canAccessJobs={canAccessJobs}
          canEditPolicies={canEditPolicies}
          anonymousMode={anonymousMode}
          redactedCategoriesPreview={redactedCategoriesPreview}
          uploadConsentAccepted={uploadConsentAccepted}
          handbookOpen={handbookOpen}
          loading={loading}
          extracting={extracting}
          extractStatus={extractStatus}
          fileError={fileError}
          fileNotice={fileNotice}
          validationError={validationError}
          totalCandidatesToAnalyze={totalCandidatesToAnalyze}
          onFieldChange={set}
          onOpenJobs={() => setActiveModule("jobs")}
          onScreenAnotherCandidate={screenAnotherCandidate}
          onFillSingleSample={fillSingleSample}
          onFillBatchSample={fillBatchSample}
          onToggleAnonymousMode={() => {
            const nextVal = !anonymousMode;
            setAnonymousMode(nextVal);
            handlePrivacySettingsChange({
              ...privacySettings,
              anonymousReviewDefault: nextVal,
            });
            toast.success(
              nextVal
                ? "تم تفعيل وضع المراجعة المجهولة (إخفاء أسماء المرشحين في العرض والتصدير)"
                : "تم إيقاف إخفاء أسماء المرشحين في العرض المحلي",
            );
          }}
          onTemplateSelect={handleTemplateSelect}
          onPolicyChange={setDraftHiringPolicy}
          onSavePolicy={handleSaveCompanyPolicy}
          onResetPolicy={handleResetCompanyPolicy}
          onAddCurrentCandidateToQueue={addCurrentCandidateToQueue}
          onFileChange={onFile}
          onUploadConsentChange={(ok) => {
            setUploadConsentAccepted(ok);
            if (ok && fileError?.includes("الموافقة على إقرار الخصوصية")) {
              setFileError(null);
            }
          }}
          onClearQueue={() => setCandidateQueue([])}
          onRemoveQueuedCandidate={removeQueuedCandidate}
          onHandbookOpenChange={setHandbookOpen}
          onRun={run}
        />

        <CvScreeningResults
          error={error}
          loading={loading}
          jobTitle={f.title}
          companyProfile={companyProfile}
          hiringPolicy={hiringPolicy}
          policyActive={policyActive}
          canAccessRecords={canAccessRecords}
          canSetHrDecision={canSetHrDecision}
          anonymousMode={anonymousMode}
          results={results}
          filteredResults={filteredResults}
          displayedDetailedResults={displayedDetailedResults}
          comparedCandidates={comparedCandidates}
          selectedResultId={selectedResultId}
          selectedCompareIds={selectedCompareIds}
          showAllDetails={showAllDetails}
          hrDecisions={hrDecisions}
          hrNotes={hrNotes}
          hrFilter={hrFilter}
          savingMap={savingMap}
          savedMap={savedMap}
          saveErrorMap={saveErrorMap}
          pdfDialogOpen={pdfDialogOpen}
          pdfTargetCandidateId={pdfTargetCandidateId}
          getVisibleCandidateName={getVisibleCandidateName}
          onRetryRun={run}
          onOpenPdfExport={openPdfExport}
          onPdfDialogOpenChange={setPdfDialogOpen}
          onOpenModule={setActiveModule}
          onScreenAnotherCandidate={screenAnotherCandidate}
          onSelectTopCompare={() => setSelectedCompareIds(results.slice(0, 3).map((r) => r.id))}
          onToggleCompareCandidate={toggleCompareCandidate}
          onRemoveCompareCandidate={(id) =>
            setSelectedCompareIds((prev) => prev.filter((item) => item !== id))
          }
          onClearCompareSelection={() => setSelectedCompareIds([])}
          onSetHrFilter={setHrFilter}
          onSelectResult={(id) => {
            setSelectedResultId(id);
            setShowAllDetails(false);
          }}
          onToggleShowAllDetails={() => setShowAllDetails((prev) => !prev)}
          onCopyReport={(item, idx) => void handleCopyReport(item, idx)}
          onSaveRecord={(item) => void saveRecord(item)}
          onAcceptCandidate={acceptCandidateForOnboarding}
          onResultNameEdit={handleResultNameEdit}
          onSetHrDecision={handleSetHrDecision}
          onHrNoteChange={(candidateId, note) => {
            setHrNotes((prev) => ({ ...prev, [candidateId]: note }));
            void syncCandidateVaultMetadata(candidateId, undefined, note);
          }}
          onCompanyProfileChange={handleCompanyProfileChange}
          onRecordAudit={recordAudit}
        />
      </div>

      <SimulatorModule
        hidden={activeModule !== "simulator"}
        jobTitle={f.title}
        companyName={companyProfile.companyName}
        handbookDraft={f.handbook}
        activeCompany={activeCompany}
        primaryCandidateName={primaryCandidateName}
        results={results}
        simulatorCandidateId={simulatorCandidateId}
        getVisibleCandidateName={getVisibleCandidateName}
        onSelectSimulatorCandidate={setSimulatorCandidateId}
        onHandbookChange={set("handbook")}
        onEvaluationSaved={handleSimulatorEvaluationSaved}
      />

      <NotificationsModule
        hidden={activeModule !== "notifications"}
        canAccessNotifications={canAccessNotifications}
        workspaceSnapshot={workspaceSnapshot}
        canDeleteRecords={canDeleteRecords}
        onMarkRead={handleMarkNotificationRead}
        onDeleteApplication={handleDeleteApplication}
        onSendToScreening={handleScreenApplication}
      />

      <RecordsModule
        hidden={activeModule !== "records"}
        vaultSession={vaultSession}
        vaultStatus={vaultStatus}
        onUnlock={(nextSession) => setVaultSession(nextSession)}
        onLock={() => setVaultSession(null)}
        onPayloadChange={(nextPayload) =>
          setVaultSession((prev) => (prev ? { ...prev, payload: nextPayload } : null))
        }
        onStatusRefresh={refreshVaultStatus}
        canAccessRecords={canAccessRecords}
        canDeleteRecords={canDeleteRecords}
        canManageRetention={canManageRetention}
        canViewAuditLog={canViewAuditLog}
        privacySettings={privacySettings}
        onPrivacySettingsChange={handlePrivacySettingsChange}
        auditLogs={auditLogs}
        serverAuditLogs={workspaceSnapshot?.auditLogs ?? []}
        onRecordAudit={recordAudit}
        anonymousMode={anonymousMode}
        companyApplications={workspaceSnapshot?.applications ?? []}
        onSendApplicationToScreening={handleScreenApplication}
        onDeleteCompanyApplication={handleDeleteApplication}
      />

      <OnboardingModule
        hidden={activeModule !== "onboarding"}
        acceptedCandidate={acceptedCandidate}
        activeCompany={activeCompany}
        companyName={companyProfile.companyName}
        handbookDraft={f.handbook}
        jobTitle={f.title}
        primaryCandidateName={primaryCandidateName}
        policyVersions={workspaceSnapshot?.policyVersions ?? []}
        canEditHandbook={canEditHandbook}
        canRevertPolicies={canRevertPolicies}
        canManageOnboardingTasks={canManageOnboardingTasks}
        onDismissAcceptedCandidate={() => setAcceptedCandidate(null)}
        onHandbookUpdate={handleCompanyHandbookChange}
        onRevertPolicyVersion={handleRevertPolicyVersion}
      />

      <JobsModule
        hidden={activeModule !== "jobs"}
        templates={templates}
        selectedTemplateId={selectedTemplateId}
        canManageJobs={canManageJobs}
        canDeleteJobs={canDeleteJobs}
        onSaveTemplate={handleSaveTemplate}
        onDeleteTemplate={handleDeleteTemplate}
        onResetTemplates={handleResetTemplates}
        onUseTemplate={(template) => {
          applyTemplate(template);
          setActiveModule("cv");
          toast.success(`تم تطبيق متطلبات «${template.title}» في نموذج التحليل`);
        }}
      />

      <CompaniesModule
        hidden={activeModule !== "companies"}
        canAccessCompanies={canAccessCompanies}
        currentRole={currentRole}
        activeCompany={activeCompany}
        companies={companies}
        members={workspaceSnapshot?.members ?? []}
        pendingMembers={workspaceSnapshot?.pendingMembers ?? []}
        onSelectCompany={switchActiveCompany}
        onCreateCompany={handleCreateCompany}
        onUpdateActiveCompanyProfile={(patch) =>
          handleCompanyProfileChange({
            ...activeCompany!.profile,
            ...patch,
          })
        }
        onAssignMemberRole={handleAssignMemberRole}
      />
    </main>
  );
}
