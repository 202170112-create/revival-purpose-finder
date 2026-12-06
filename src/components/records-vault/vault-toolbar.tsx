import type { FormEvent } from "react";
import {
  Clock,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Lock,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RETENTION_PERIOD_OPTIONS, type PrivacySettings } from "@/lib/privacy-governance";
import { VAULT_ROLE_LABELS, type VaultRole } from "@/lib/records-vault";
import type { VaultTabId } from "./utils";
import { VaultPasscodeForm } from "./vault-lock-gate";

type VaultExportButtonsProps = {
  onExportTxt: () => void;
  onExportCsv: () => void;
  onToggleChangePasscode: () => void;
  onLock: () => void;
};

export function VaultExportButtons({
  onExportTxt,
  onExportCsv,
  onToggleChangePasscode,
  onLock,
}: VaultExportButtonsProps) {
  return (
    <div className="flex max-w-full flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={onExportTxt} className="shrink-0">
        <FileText className="size-3.5" /> حفظ كملف نصي (.txt)
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={onExportCsv} className="shrink-0">
        <FileSpreadsheet className="size-3.5" /> تصدير جدول Excel (.csv)
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onToggleChangePasscode}
        className="shrink-0"
      >
        <KeyRound className="size-3.5" /> تغيير رمز الدخول
      </Button>
      <Button type="button" variant="destructive" size="sm" onClick={onLock} className="shrink-0">
        <Lock className="size-3.5" /> قفل السجلات / تسجيل خروج
      </Button>
    </div>
  );
}

type VaultSearchFilterBarProps = {
  searchQuery: string;
  normalizedQuery: string;
  activeTab: VaultTabId;
  candidatesCount: number;
  simulationsCount: number;
  auditCount: number;
  canViewAuditLog: boolean;
  onSearchChange: (value: string) => void;
  onTabChange: (tab: VaultTabId) => void;
};

export function VaultSearchFilterBar({
  searchQuery,
  normalizedQuery,
  activeTab,
  candidatesCount,
  simulationsCount,
  auditCount,
  canViewAuditLog,
  onSearchChange,
  onTabChange,
}: VaultSearchFilterBarProps) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full min-w-0 sm:flex-1 sm:min-w-[240px]">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Label htmlFor="vault-search-input" className="sr-only">
            البحث في السجلات المحفوظة بالاسم أو المسمى الوظيفي
          </Label>
          <Input
            id="vault-search-input"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ابحث عن مرشح بالاسم أو المسمى الوظيفي..."
            className="ps-9 pe-9"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="مسح البحث"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div
          className="flex max-w-full flex-wrap items-center gap-1 rounded-xl bg-muted/60 p-1"
          role="tablist"
          aria-label="تصنيف السجلات المحفوظة"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "candidates"}
            onClick={() => onTabChange("candidates")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium leading-normal transition-colors tabular-nums ${
              activeTab === "candidates"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            سجل المرشحين والمقارنة ({candidatesCount.toLocaleString("ar")})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "simulator"}
            onClick={() => onTabChange("simulator")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium leading-normal transition-colors tabular-nums ${
              activeTab === "simulator"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            محاكي تأهيل الموظف الجديد ({simulationsCount.toLocaleString("ar")})
          </button>
          {canViewAuditLog && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "audit"}
              onClick={() => onTabChange("audit")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium leading-normal transition-colors tabular-nums ${
                activeTab === "audit"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              سجل المراجعة والتدقيق ({auditCount.toLocaleString("ar")})
            </button>
          )}
        </div>
      </div>

      {normalizedQuery && activeTab !== "audit" && (
        <p className="text-xs text-muted-foreground tabular-nums">
          نتائج البحث عن «{searchQuery.trim()}»: {candidatesCount.toLocaleString("ar")} مرشح ·{" "}
          {simulationsCount.toLocaleString("ar")} تقييم محاكاة
        </p>
      )}
    </>
  );
}

type VaultToolbarProps = {
  role: VaultRole;
  isDefaultForRole: boolean;
  totalCandidates: number;
  totalSimulations: number;
  canManageRetention: boolean;
  privacySettings: PrivacySettings;
  expiredCount: number;
  changeOpen: boolean;
  currentCodeInput: string;
  newCodeInput: string;
  confirmCodeInput: string;
  applyBothRoles: boolean;
  updatingCode: boolean;
  codeUpdateError: string | null;
  searchQuery: string;
  normalizedQuery: string;
  activeTab: VaultTabId;
  filteredCandidatesCount: number;
  filteredSimulationsCount: number;
  auditLogsCount: number;
  canViewAuditLog: boolean;
  onExportTxt: () => void;
  onExportCsv: () => void;
  onToggleChangePasscode: () => void;
  onCloseChangePasscode: () => void;
  onLock: () => void;
  onPrivacySettingsChange?: (next: PrivacySettings) => void;
  onPurgeExpired: () => void;
  onCurrentCodeChange: (value: string) => void;
  onNewCodeChange: (value: string) => void;
  onConfirmCodeChange: (value: string) => void;
  onApplyBothRolesChange: (checked: boolean) => void;
  onPasscodeUpdateSubmit: (e: FormEvent) => void;
  onSearchChange: (value: string) => void;
  onTabChange: (tab: VaultTabId) => void;
};

export function VaultToolbar({
  role,
  isDefaultForRole,
  totalCandidates,
  totalSimulations,
  canManageRetention,
  privacySettings,
  expiredCount,
  changeOpen,
  currentCodeInput,
  newCodeInput,
  confirmCodeInput,
  applyBothRoles,
  updatingCode,
  codeUpdateError,
  searchQuery,
  normalizedQuery,
  activeTab,
  filteredCandidatesCount,
  filteredSimulationsCount,
  auditLogsCount,
  canViewAuditLog,
  onExportTxt,
  onExportCsv,
  onToggleChangePasscode,
  onCloseChangePasscode,
  onLock,
  onPrivacySettingsChange,
  onPurgeExpired,
  onCurrentCodeChange,
  onNewCodeChange,
  onConfirmCodeChange,
  onApplyBothRolesChange,
  onPasscodeUpdateSubmit,
  onSearchChange,
  onTabChange,
}: VaultToolbarProps) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-soft space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <h2 id="unlocked-vault-title" className="font-display text-xl text-foreground">
              السجلات المحفوظة وحوكمة الخصوصية
            </h2>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              الصلاحية النشطة:{" "}
              <strong className="text-foreground">{VAULT_ROLE_LABELS[role]}</strong>
              <span aria-hidden="true"> · </span>
              <span>{totalCandidates.toLocaleString("ar")} مرشح</span>
              <span aria-hidden="true"> · </span>
              <span>{totalSimulations.toLocaleString("ar")} تقييم محاكاة</span>
            </p>
          </div>
        </div>

        <VaultExportButtons
          onExportTxt={onExportTxt}
          onExportCsv={onExportCsv}
          onToggleChangePasscode={onToggleChangePasscode}
          onLock={onLock}
        />
      </div>

      {canManageRetention && onPrivacySettingsChange && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <Clock className="size-4 text-primary shrink-0" />
            <Label htmlFor="retention-period-select" className="font-semibold">
              مدة الاحتفاظ بسجلات المرشحين:
            </Label>
            <select
              id="retention-period-select"
              value={privacySettings.retentionDays}
              onChange={(e) => {
                const days = Number(e.target.value);
                onPrivacySettingsChange({ ...privacySettings, retentionDays: days });
                toast.success("تم تحديث سياسة مدة الاحتفاظ بالبيانات");
              }}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              {RETENTION_PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {expiredCount > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={onPurgeExpired}
              className="min-h-8 text-xs"
            >
              <Trash2 className="size-3.5" /> حذف {expiredCount.toLocaleString("ar")} سجلات منتهية
              الصلاحية
            </Button>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              جميع السجلات ضمن مدة الاحتفاظ المعتمدة
            </span>
          )}
        </div>
      )}

      {changeOpen && (
        <VaultPasscodeForm
          variant="unlocked"
          isDefaultForTarget={isDefaultForRole}
          currentCodeInput={currentCodeInput}
          newCodeInput={newCodeInput}
          confirmCodeInput={confirmCodeInput}
          applyBothRoles={applyBothRoles}
          updatingCode={updatingCode}
          codeUpdateError={codeUpdateError}
          onCurrentCodeChange={onCurrentCodeChange}
          onNewCodeChange={onNewCodeChange}
          onConfirmCodeChange={onConfirmCodeChange}
          onApplyBothRolesChange={onApplyBothRolesChange}
          onSubmit={onPasscodeUpdateSubmit}
          onClose={onCloseChangePasscode}
        />
      )}

      <VaultSearchFilterBar
        searchQuery={searchQuery}
        normalizedQuery={normalizedQuery}
        activeTab={activeTab}
        candidatesCount={filteredCandidatesCount}
        simulationsCount={filteredSimulationsCount}
        auditCount={auditLogsCount}
        canViewAuditLog={canViewAuditLog}
        onSearchChange={onSearchChange}
        onTabChange={onTabChange}
      />
    </div>
  );
}
