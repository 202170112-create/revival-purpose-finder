import { useMemo, useState, type FormEvent } from "react";
import { Archive, Download, ExternalLink, FileText, Search, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { AuditLogTable } from "@/components/records-vault/audit-log-table";
import { CandidateRecordsTable } from "@/components/records-vault/candidate-records-table";
import { SimulatorEvaluationsList } from "@/components/records-vault/simulator-evaluations-list";
import {
  normalizeArabicSearch,
  type MergedAuditEntry,
  type VaultTabId,
} from "@/components/records-vault/utils";
import { VaultLockGate, VaultRestrictedBanner } from "@/components/records-vault/vault-lock-gate";
import { VaultToolbar } from "@/components/records-vault/vault-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  partitionExpiredCandidates,
  type AuditActionType,
  type AuditLogEntry,
  type PrivacySettings,
} from "@/lib/privacy-governance";
import {
  formatCandidatesAsCsv,
  formatRecordsAsTextReport,
  triggerFileDownload,
} from "@/lib/records-export";
import {
  bulkDeleteVaultCandidates,
  clearUnlockedVaultRecords,
  deleteVaultRecord,
  MIN_VAULT_PASSCODE_LENGTH,
  PREVIEW_DEFAULT_PASSCODE,
  replaceVaultCandidates,
  unlockEncryptedVault,
  updateVaultPasscode,
  VAULT_ROLE_LABELS,
  type UnlockedVaultSession,
  type VaultPayload,
  type VaultRole,
  type VaultStatusSummary,
} from "@/lib/records-vault";
import type { ApplicationDto, ServerAuditLogDto } from "@/lib/workspace-security.types";

type ProtectedRecordsVaultProps = {
  session: UnlockedVaultSession | null;
  vaultStatus: VaultStatusSummary;
  onUnlock: (session: UnlockedVaultSession) => void;
  onLock: () => void;
  onPayloadChange: (nextPayload: VaultPayload) => void;
  onStatusRefresh: () => void;
  canAccessRecords?: boolean;
  canDeleteRecords?: boolean;
  canManageRetention?: boolean;
  canViewAuditLog?: boolean;
  privacySettings?: PrivacySettings;
  onPrivacySettingsChange?: (next: PrivacySettings) => void;
  auditLogs?: AuditLogEntry[];
  serverAuditLogs?: ServerAuditLogDto[];
  onRecordAudit?: (action: AuditActionType, targetLabel: string, details: string) => void;
  anonymousMode?: boolean;
  companyApplications?: ApplicationDto[];
  onSendApplicationToScreening?: (app: ApplicationDto) => void;
  onDeleteCompanyApplication?: (applicationId: string) => Promise<void>;
};

export function ProtectedRecordsVault({
  session,
  vaultStatus,
  onUnlock,
  onLock,
  onPayloadChange,
  onStatusRefresh,
  canAccessRecords = true,
  canDeleteRecords = true,
  canManageRetention = true,
  canViewAuditLog = true,
  privacySettings = { retentionDays: 90, anonymousReviewDefault: false },
  onPrivacySettingsChange,
  auditLogs = [],
  serverAuditLogs = [],
  onRecordAudit,
  anonymousMode = false,
  companyApplications,
  onSendApplicationToScreening,
  onDeleteCompanyApplication,
}: ProtectedRecordsVaultProps) {
  const [selectedRole, setSelectedRole] = useState<VaultRole>("owner");
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [changeOpen, setChangeOpen] = useState(false);
  const [currentCodeInput, setCurrentCodeInput] = useState("");
  const [newCodeInput, setNewCodeInput] = useState("");
  const [confirmCodeInput, setConfirmCodeInput] = useState("");
  const [applyBothRoles, setApplyBothRoles] = useState(true);
  const [updatingCode, setUpdatingCode] = useState(false);
  const [codeUpdateError, setCodeUpdateError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<VaultTabId>("candidates");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCandidateId, setExpandedCandidateId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [dbSearchQuery, setDbSearchQuery] = useState("");
  const [deletingAppId, setDeletingAppId] = useState<string | null>(null);

  const normalizedQuery = normalizeArabicSearch(searchQuery);
  const normalizedDbQuery = normalizeArabicSearch(dbSearchQuery);

  const filteredCompanyApplications = useMemo(() => {
    if (!companyApplications) return [];
    if (!normalizedDbQuery) return companyApplications;
    return companyApplications.filter(
      (app) =>
        normalizeArabicSearch(app.applicantName).includes(normalizedDbQuery) ||
        normalizeArabicSearch(app.jobTitle).includes(normalizedDbQuery) ||
        normalizeArabicSearch(app.applicantEmail).includes(normalizedDbQuery) ||
        normalizeArabicSearch(app.referenceNumber).includes(normalizedDbQuery),
    );
  }, [companyApplications, normalizedDbQuery]);

  const filteredCandidates = useMemo(() => {
    if (!session) return [];
    if (!normalizedQuery) return session.payload.candidates;
    return session.payload.candidates.filter(
      (c) =>
        normalizeArabicSearch(c.candidateName).includes(normalizedQuery) ||
        normalizeArabicSearch(c.jobTitle).includes(normalizedQuery),
    );
  }, [session, normalizedQuery]);

  const filteredSimulations = useMemo(() => {
    if (!session) return [];
    if (!normalizedQuery) return session.payload.simulatorEvaluations;
    return session.payload.simulatorEvaluations.filter(
      (s) =>
        normalizeArabicSearch(s.candidateName).includes(normalizedQuery) ||
        normalizeArabicSearch(s.jobTitle).includes(normalizedQuery),
    );
  }, [session, normalizedQuery]);

  const mergedAuditLogs = useMemo<MergedAuditEntry[]>(() => {
    const serverEntries: MergedAuditEntry[] = serverAuditLogs.map((s) => ({
      id: s.id,
      timestamp: s.createdAt,
      actorName: s.actorName,
      actorRoleLabel: s.actorRole,
      action: s.action,
      targetLabel: s.targetLabel,
      details: s.details,
    }));
    const localEntries: MergedAuditEntry[] = auditLogs.map((l) => ({
      id: l.id,
      timestamp: l.timestamp,
      actorName: l.actorName,
      actorRoleLabel: l.actorRoleLabel,
      action: l.action,
      targetLabel: l.targetLabel,
      details: l.details,
    }));
    return [...serverEntries, ...localEntries].sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp),
    );
  }, [serverAuditLogs, auditLogs]);

  const expiredSummary = useMemo(() => {
    if (!session) return { active: [], expiredCount: 0 };
    return partitionExpiredCandidates(session.payload.candidates, privacySettings.retentionDays);
  }, [session, privacySettings.retentionDays]);

  if (!canAccessRecords) {
    return <VaultRestrictedBanner />;
  }

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (unlocking) return;
    setAuthError(null);
    setUnlocking(true);
    try {
      const res = await unlockEncryptedVault(selectedRole, passcode);
      if (res.ok) {
        setPasscode("");
        setAuthError(null);
        setChangeOpen(false);
        onUnlock(res.session);
        onStatusRefresh();
        onRecordAudit?.(
          "view",
          "السجلات المحفوظة",
          `فتح الأرشيف المشفر بصلاحية ${VAULT_ROLE_LABELS[selectedRole]}`,
        );
        toast.success(`تم فتح السجلات المحفوظة بصلاحية «${VAULT_ROLE_LABELS[selectedRole]}»`);
      } else {
        setAuthError(res.error);
      }
    } catch {
      setAuthError("تعذّر التحقق من رمز الدخول حالياً. حاول مجدداً.");
    } finally {
      setUnlocking(false);
    }
  };

  const handlePasscodeUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (updatingCode) return;
    setCodeUpdateError(null);

    const newCode = newCodeInput.trim();
    if (newCode.length < MIN_VAULT_PASSCODE_LENGTH) {
      setCodeUpdateError(
        `يجب ألا يقل رمز الدخول الجديد عن ${MIN_VAULT_PASSCODE_LENGTH.toLocaleString("ar")} أحرف أو أرقام.`,
      );
      return;
    }
    if (newCode !== confirmCodeInput.trim()) {
      setCodeUpdateError("تأكيد رمز الدخول الجديد غير متطابق.");
      return;
    }

    const targetRole = session ? session.role : selectedRole;
    const isDefaultForTarget = vaultStatus.roleDefaults[targetRole];
    const currentToVerify =
      currentCodeInput.trim() || (isDefaultForTarget ? PREVIEW_DEFAULT_PASSCODE : "");

    if (!currentToVerify) {
      setCodeUpdateError("يرجى إدخال رمز الدخول الحالي للتحقق.");
      return;
    }

    setUpdatingCode(true);
    try {
      const res = await updateVaultPasscode({
        role: targetRole,
        currentPasscode: currentToVerify,
        newPasscode: newCode,
        applyToBothRoles: applyBothRoles,
      });
      if (!res.ok) {
        setCodeUpdateError(res.error);
        return;
      }

      setCurrentCodeInput("");
      setNewCodeInput("");
      setConfirmCodeInput("");
      setChangeOpen(false);
      onStatusRefresh();
      toast.success(
        applyBothRoles
          ? "تم تحديث رمز الدخول وتشفير الصلاحيات لصاحب الشركة وموظف HR"
          : `تم تحديث رمز الدخول لصلاحية «${VAULT_ROLE_LABELS[targetRole]}»`,
      );
    } catch {
      setCodeUpdateError("حدث خطأ أثناء تحديث رمز الدخول.");
    } finally {
      setUpdatingCode(false);
    }
  };

  const handleLock = () => {
    setSearchQuery("");
    setExpandedCandidateId(null);
    setSelectedIds([]);
    setConfirmClearAll(false);
    setChangeOpen(false);
    onLock();
    onStatusRefresh();
    toast.success("تم قفل السجلات وإخفاء البيانات المشفرة");
  };

  const maskName = (rawName: string, index: number) =>
    anonymousMode ? `مرشح مجهول #${(index + 1).toLocaleString("ar")}` : rawName;

  const handleExportTxt = () => {
    if (!session) return;
    const { candidates, simulatorEvaluations } = session.payload;
    if (candidates.length === 0 && simulatorEvaluations.length === 0) {
      toast.warning("لا توجد سجلات محفوظة للتصدير بعد.");
      return;
    }

    const preparedCandidates = anonymousMode
      ? candidates.map((c, idx) => ({ ...c, candidateName: maskName(c.candidateName, idx) }))
      : candidates;

    const content = formatRecordsAsTextReport({
      role: session.role,
      candidates: preparedCandidates,
      simulatorEvaluations,
    });
    const stamp = new Date().toISOString().slice(0, 10);
    const ok = triggerFileDownload({
      filename: `nukhba-records-${stamp}.txt`,
      content,
      mimeType: "text/plain;charset=utf-8",
    });
    if (ok) {
      onRecordAudit?.(
        "export",
        "أرشيف السجلات (.txt)",
        `تصدير ${candidates.length} سجل مرشح و${simulatorEvaluations.length} تقييم محاكاة`,
      );
      toast.success("تم تنزيل أرشيف السجلات بصيغة ملف نصي (.txt)");
    } else {
      toast.error("تعذّر تنزيل الملف النصي في هذا المتصفح.");
    }
  };

  const handleExportCsv = () => {
    if (!session) return;
    const { candidates } = session.payload;
    if (candidates.length === 0) {
      toast.warning("لا توجد سجلات مرشحين محفوظة لتصدير جدول Excel بعد.");
      return;
    }

    const preparedCandidates = anonymousMode
      ? candidates.map((c, idx) => ({ ...c, candidateName: maskName(c.candidateName, idx) }))
      : candidates;

    const content = formatCandidatesAsCsv(preparedCandidates);
    const stamp = new Date().toISOString().slice(0, 10);
    const ok = triggerFileDownload({
      filename: `nukhba-candidates-${stamp}.csv`,
      content,
      mimeType: "text/csv;charset=utf-8",
    });
    if (ok) {
      onRecordAudit?.("export", "جدول المرشحين (.csv)", `تصدير ${candidates.length} سجل مرشح`);
      toast.success("تم تصدير جدول المرشحين بصيغة Excel المتوافقة مع العربية (.csv)");
    } else {
      toast.error("تعذّر تصدير ملف CSV في هذا المتصفح.");
    }
  };

  const handleDeleteRecord = async (type: "candidate" | "simulator", id: string, label: string) => {
    if (!session || !canDeleteRecords) return;
    try {
      const next = await deleteVaultRecord({ session, type, id });
      onPayloadChange(next);
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      if (expandedCandidateId === id) {
        setExpandedCandidateId(null);
      }
      onStatusRefresh();
      onRecordAudit?.(
        "delete",
        label,
        type === "candidate" ? "حذف سجل مرشح فردي" : "حذف تقييم محاكي تأهيل",
      );
      toast.success("تم حذف السجل من الأرشيف المشفر");
    } catch {
      toast.error("تعذّر حذف السجل.");
    }
  };

  const handleBulkDeleteSelected = async () => {
    if (!session || !canDeleteRecords || selectedIds.length === 0) return;
    try {
      const count = selectedIds.length;
      const next = await bulkDeleteVaultCandidates({ session, ids: selectedIds });
      onPayloadChange(next);
      if (expandedCandidateId && selectedIds.includes(expandedCandidateId)) {
        setExpandedCandidateId(null);
      }
      setSelectedIds([]);
      onStatusRefresh();
      onRecordAudit?.(
        "bulk_delete",
        `${count.toLocaleString("ar")} مرشح محدد`,
        `حذف جماعي لعدد ${count} سجلات مرشحين`,
      );
      toast.success(`تم حذف ${count.toLocaleString("ar")} سجلات محددة بنجاح`);
    } catch {
      toast.error("تعذّر تنفيذ الحذف الجماعي.");
    }
  };

  const handlePurgeExpired = async () => {
    if (!session || !canManageRetention || expiredSummary.expiredCount === 0) return;
    try {
      const next = await replaceVaultCandidates({
        session,
        candidates: expiredSummary.active,
      });
      onPayloadChange(next);
      setSelectedIds([]);
      onStatusRefresh();
      onRecordAudit?.(
        "purge_expired",
        "تطبيق سياسة الاحتفاظ بالبيانات",
        `حذف ${expiredSummary.expiredCount} سجل منتهي المدة (أكثر من ${privacySettings.retentionDays} يوماً)`,
      );
      toast.success(
        `تم حذف ${expiredSummary.expiredCount.toLocaleString("ar")} سجلات انتهت مدة الاحتفاظ بها`,
      );
    } catch {
      toast.error("تعذّر تنظيف السجلات المنتهية.");
    }
  };

  const handleClearAll = async () => {
    if (!session || !canDeleteRecords) return;
    try {
      const count = session.payload.candidates.length + session.payload.simulatorEvaluations.length;
      const next = await clearUnlockedVaultRecords(session);
      onPayloadChange(next);
      setConfirmClearAll(false);
      setExpandedCandidateId(null);
      setSelectedIds([]);
      onStatusRefresh();
      onRecordAudit?.("bulk_delete", "جميع السجلات", `مسح شامل لعدد ${count} سجل`);
      toast.success("تم مسح جميع السجلات المحفوظة");
    } catch {
      toast.error("تعذّر مسح السجلات.");
    }
  };

  const toggleSelectId = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((x) => x !== id),
    );
  };

  const toggleSelectAllFiltered = (checked: boolean) => {
    if (checked) {
      setSelectedIds(filteredCandidates.map((c) => c.id));
    } else {
      setSelectedIds([]);
    }
  };

  const companyResumesSection =
    companyApplications !== undefined ? (
      <section
        className="rounded-2xl border bg-card p-6 shadow-soft space-y-4"
        aria-labelledby="company-db-resumes-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <FileText className="size-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="company-db-resumes-heading" className="font-display text-xl font-bold">
                  السير الذاتية المحفوظة في قاعدة بيانات الشركة
                </h2>
                <Badge variant="secondary">
                  {companyApplications.length.toLocaleString("ar")} سيرة
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                جميع السير الذاتية التي يرفعها المتقدمون تُحفظ هنا وتظهر فوراً لمدير الشركة وموظفي
                الموارد البشرية (HR).
              </p>
            </div>
          </div>

          {companyApplications.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={dbSearchQuery}
                onChange={(e) => setDbSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم أو البريد أو الوظيفة..."
                className="ps-9 pe-9 h-9 text-sm"
              />
              {dbSearchQuery && (
                <button
                  type="button"
                  onClick={() => setDbSearchQuery("")}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="مسح بحث السير الذاتية"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          )}
        </div>

        {companyApplications.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            لا توجد سير ذاتية مرفوعة في قاعدة بيانات الشركة بعد.
          </p>
        ) : filteredCompanyApplications.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            لا توجد نتائج مطابقة للبحث «{dbSearchQuery.trim()}».
          </p>
        ) : (
          <div className="divide-y">
            {filteredCompanyApplications.map((app) => (
              <article key={app.id} className="space-y-2.5 py-4 first:pt-1 last:pb-1">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-foreground">
                        {app.applicantName}
                      </h3>
                      <Badge variant="outline">{app.jobTitle}</Badge>
                      <span dir="ltr" className="font-mono text-xs text-muted-foreground break-all">
                        {app.referenceNumber}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground break-words">
                      البريد:{" "}
                      <span dir="ltr" className="break-all">
                        {app.applicantEmail || "—"}
                      </span>
                      {app.applicantPhone ? (
                        <>
                          {" "}
                          · الجوال: <span dir="ltr">{app.applicantPhone}</span>
                        </>
                      ) : null}{" "}
                      ·{" "}
                      {new Intl.DateTimeFormat("ar", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(app.createdAt))}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onSendApplicationToScreening && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onSendApplicationToScreening(app)}
                      >
                        <Send className="size-3.5" /> فرز السيرة
                      </Button>
                    )}
                    {app.signedResumeUrl && (
                      <Button asChild type="button" size="sm" variant="outline">
                        <a href={app.signedResumeUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="size-3.5" /> تنزيل ({app.resumeFileName})
                        </a>
                      </Button>
                    )}
                    {canDeleteRecords && onDeleteCompanyApplication && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={deletingAppId === app.id}
                        onClick={() => {
                          setDeletingAppId(app.id);
                          void onDeleteCompanyApplication(app.id)
                            .then(() => toast.success("تم حذف ملف المتقدم من قاعدة البيانات"))
                            .catch(() => toast.error("تعذّر حذف ملف المتقدم."))
                            .finally(() => setDeletingAppId(null));
                        }}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {app.coverNote && (
                  <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs leading-6 text-foreground">
                    <strong>نبذة المتقدم:</strong> {app.coverNote}
                  </p>
                )}

                <details className="rounded-lg border bg-muted/20 px-3 py-2 text-xs">
                  <summary className="cursor-pointer font-medium text-primary">
                    معاينة نص السيرة الذاتية المستخرج
                  </summary>
                  <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap font-sans leading-6 text-foreground">
                    {app.cvText}
                  </pre>
                </details>
              </article>
            ))}
          </div>
        )}
      </section>
    ) : null;

  if (!session) {
    return (
      <div className="space-y-6">
        {companyResumesSection}
        <VaultLockGate
          vaultStatus={vaultStatus}
          selectedRole={selectedRole}
          passcode={passcode}
          showPasscode={showPasscode}
          unlocking={unlocking}
          authError={authError}
          changeOpen={changeOpen}
          currentCodeInput={currentCodeInput}
          newCodeInput={newCodeInput}
          confirmCodeInput={confirmCodeInput}
          applyBothRoles={applyBothRoles}
          updatingCode={updatingCode}
          codeUpdateError={codeUpdateError}
          onSelectRole={(role) => {
            setSelectedRole(role);
            setAuthError(null);
          }}
          onPasscodeChange={(val) => {
            setPasscode(val);
            if (authError) setAuthError(null);
          }}
          onToggleShowPasscode={() => setShowPasscode((prev) => !prev)}
          onFillPreviewPasscode={() => {
            setPasscode(PREVIEW_DEFAULT_PASSCODE);
            setAuthError(null);
          }}
          onUnlockSubmit={(e) => void handleUnlockSubmit(e)}
          onChangeOpenChange={setChangeOpen}
          onCurrentCodeChange={setCurrentCodeInput}
          onNewCodeChange={setNewCodeInput}
          onConfirmCodeChange={setConfirmCodeInput}
          onApplyBothRolesChange={setApplyBothRoles}
          onPasscodeUpdateSubmit={(e) => void handlePasscodeUpdate(e)}
        />
      </div>
    );
  }

  const totalCandidates = session.payload.candidates.length;
  const totalSimulations = session.payload.simulatorEvaluations.length;
  const totalRecords = totalCandidates + totalSimulations;

  return (
    <section className="space-y-5" aria-labelledby="unlocked-vault-title">
      {companyResumesSection}
      <VaultToolbar
        role={session.role}
        isDefaultForRole={vaultStatus.roleDefaults[session.role]}
        totalCandidates={totalCandidates}
        totalSimulations={totalSimulations}
        canManageRetention={canManageRetention}
        privacySettings={privacySettings}
        expiredCount={expiredSummary.expiredCount}
        changeOpen={changeOpen}
        currentCodeInput={currentCodeInput}
        newCodeInput={newCodeInput}
        confirmCodeInput={confirmCodeInput}
        applyBothRoles={applyBothRoles}
        updatingCode={updatingCode}
        codeUpdateError={codeUpdateError}
        searchQuery={searchQuery}
        normalizedQuery={normalizedQuery}
        activeTab={activeTab}
        filteredCandidatesCount={filteredCandidates.length}
        filteredSimulationsCount={filteredSimulations.length}
        auditLogsCount={mergedAuditLogs.length}
        canViewAuditLog={canViewAuditLog}
        onExportTxt={handleExportTxt}
        onExportCsv={handleExportCsv}
        onToggleChangePasscode={() => setChangeOpen((prev) => !prev)}
        onCloseChangePasscode={() => setChangeOpen(false)}
        onLock={handleLock}
        {...(onPrivacySettingsChange ? { onPrivacySettingsChange } : {})}
        onPurgeExpired={() => void handlePurgeExpired()}
        onCurrentCodeChange={setCurrentCodeInput}
        onNewCodeChange={setNewCodeInput}
        onConfirmCodeChange={setConfirmCodeInput}
        onApplyBothRolesChange={setApplyBothRoles}
        onPasscodeUpdateSubmit={(e) => void handlePasscodeUpdate(e)}
        onSearchChange={setSearchQuery}
        onTabChange={setActiveTab}
      />

      {activeTab === "audit" && canViewAuditLog ? (
        <AuditLogTable entries={mergedAuditLogs} />
      ) : totalRecords === 0 ? (
        <div className="rounded-2xl border bg-card px-6 py-14 text-center shadow-soft space-y-2">
          <Archive className="mx-auto size-9 text-muted-foreground" />
          <h3 className="font-display text-lg text-foreground">لا توجد سجلات محفوظة بعد</h3>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            عند إجراء فرز للسير الذاتية أو تقييم إجابة في محاكي التأهيل، تُحفظ النتائج وتُشفّر تلقائياً
            هنا لتكون متاحة لصاحب الشركة وموظف HR فقط.
          </p>
        </div>
      ) : activeTab === "candidates" ? (
        <CandidateRecordsTable
          filteredCandidates={filteredCandidates}
          searchQuery={searchQuery}
          normalizedQuery={normalizedQuery}
          canDeleteRecords={canDeleteRecords}
          selectedIds={selectedIds}
          expandedCandidateId={expandedCandidateId}
          maskName={maskName}
          onClearSearch={() => setSearchQuery("")}
          onToggleSelectAllFiltered={toggleSelectAllFiltered}
          onToggleSelectId={toggleSelectId}
          onClearSelection={() => setSelectedIds([])}
          onBulkDeleteSelected={() => void handleBulkDeleteSelected()}
          onToggleExpandCandidate={(id, visibleName, isExpanded) => {
            const nextOpen = isExpanded ? null : id;
            setExpandedCandidateId(nextOpen);
            if (nextOpen) {
              onRecordAudit?.("view", visibleName, `عرض تفاصيل ملف المرشح`);
            }
          }}
          onCloseExpandedCandidate={() => setExpandedCandidateId(null)}
          onDeleteCandidate={(id, visibleName) =>
            void handleDeleteRecord("candidate", id, visibleName)
          }
        />
      ) : (
        <SimulatorEvaluationsList
          filteredSimulations={filteredSimulations}
          searchQuery={searchQuery}
          normalizedQuery={normalizedQuery}
          canDeleteRecords={canDeleteRecords}
          onClearSearch={() => setSearchQuery("")}
          onDeleteSimulation={(id, candidateName) =>
            void handleDeleteRecord("simulator", id, candidateName)
          }
        />
      )}

      {totalRecords > 0 && canDeleteRecords && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Download className="size-3.5" />
            تُحفظ السجلات مشفرة في المتصفح وتُنزّل عبر أزرار التصدير أعلاه فقط بعد فتح الصلاحية.
          </span>
          {!confirmClearAll ? (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="font-medium text-destructive hover:underline whitespace-nowrap"
            >
              مسح جميع السجلات
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span>تأكيد حذف كل السجلات؟</span>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => void handleClearAll()}
                className="h-7 text-xs"
              >
                نعم، احذف الكل
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setConfirmClearAll(false)}
                className="h-7 text-xs"
              >
                إلغاء
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
