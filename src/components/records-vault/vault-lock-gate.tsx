import type { FormEvent } from "react";
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LockOpen,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PREVIEW_DEFAULT_PASSCODE,
  VAULT_ROLE_LABELS,
  type VaultRole,
  type VaultStatusSummary,
} from "@/lib/records-vault";

export function VaultRestrictedBanner() {
  return (
    <section
      className="mx-auto max-w-2xl rounded-2xl border bg-card p-6 shadow-soft sm:p-8 text-center space-y-3"
      aria-labelledby="records-restricted-heading"
    >
      <ShieldAlert className="mx-auto size-10 text-destructive" />
      <h2 id="records-restricted-heading" className="font-display text-xl font-bold">
        وصول مقيّد — هذه الصفحة غير متاحة لدورك الحالي
      </h2>
      <p className="text-sm text-muted-foreground">
        الاطلاع على السجلات المحفوظة، إعدادات الاحتفاظ بالبيانات، وسجل التدقيق مقتصر على مسؤول
        الموارد البشرية (HR Admin) أو مدير النظام فقط.
      </p>
    </section>
  );
}

type VaultPasscodeFormProps = {
  isDefaultForTarget: boolean;
  currentCodeInput: string;
  newCodeInput: string;
  confirmCodeInput: string;
  applyBothRoles: boolean;
  updatingCode: boolean;
  codeUpdateError: string | null;
  onCurrentCodeChange: (value: string) => void;
  onNewCodeChange: (value: string) => void;
  onConfirmCodeChange: (value: string) => void;
  onApplyBothRolesChange: (checked: boolean) => void;
  onSubmit: (e: FormEvent) => void;
  onClose?: () => void;
  variant: "gate" | "unlocked";
};

export function VaultPasscodeForm({
  isDefaultForTarget,
  currentCodeInput,
  newCodeInput,
  confirmCodeInput,
  applyBothRoles,
  updatingCode,
  codeUpdateError,
  onCurrentCodeChange,
  onNewCodeChange,
  onConfirmCodeChange,
  onApplyBothRolesChange,
  onSubmit,
  onClose,
  variant,
}: VaultPasscodeFormProps) {
  if (variant === "unlocked") {
    return (
      <form onSubmit={onSubmit} className="rounded-xl border bg-muted/35 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold">تحديث رمز الدخول وتشفير السجلات</h3>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              إغلاق
            </button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="vault-cur-pass">الرمز الحالي</Label>
            <Input
              id="vault-cur-pass"
              type="password"
              value={currentCodeInput}
              onChange={(e) => onCurrentCodeChange(e.target.value)}
              placeholder={
                isDefaultForTarget ? `الافتراضي (${PREVIEW_DEFAULT_PASSCODE})` : "أدخل الرمز الحالي"
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="vault-new-pass">الرمز الجديد</Label>
            <Input
              id="vault-new-pass"
              type="password"
              value={newCodeInput}
              onChange={(e) => onNewCodeChange(e.target.value)}
              placeholder="4 أحرف أو أرقام فأكثر"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="vault-conf-pass">تأكيد الرمز</Label>
            <Input
              id="vault-conf-pass"
              type="password"
              value={confirmCodeInput}
              onChange={(e) => onConfirmCodeChange(e.target.value)}
              placeholder="تأكيد الرمز الجديد"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={applyBothRoles}
              onChange={(e) => onApplyBothRolesChange(e.target.checked)}
              className="size-4 rounded border-input accent-primary"
            />
            <span>تطبيق الرمز الجديد على صاحب الشركة وموظف HR معاً</span>
          </label>
          <Button type="submit" size="sm" disabled={updatingCode}>
            {updatingCode ? "جارٍ التحديث..." : "حفظ الرمز الجديد"}
          </Button>
        </div>
        {codeUpdateError && (
          <p role="alert" className="text-xs font-medium text-destructive">
            {codeUpdateError}
          </p>
        )}
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {!isDefaultForTarget && (
        <div className="space-y-1.5">
          <Label htmlFor="gate-current-code">رمز الدخول الحالي</Label>
          <Input
            id="gate-current-code"
            type="password"
            value={currentCodeInput}
            onChange={(e) => onCurrentCodeChange(e.target.value)}
            placeholder="أدخل رمز الدخول الحالي"
          />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="gate-new-code">رمز الدخول الجديد</Label>
          <Input
            id="gate-new-code"
            type="password"
            value={newCodeInput}
            onChange={(e) => onNewCodeChange(e.target.value)}
            placeholder="4 أحرف أو أرقام على الأقل"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gate-confirm-code">تأكيد الرمز الجديد</Label>
          <Input
            id="gate-confirm-code"
            type="password"
            value={confirmCodeInput}
            onChange={(e) => onConfirmCodeChange(e.target.value)}
            placeholder="أعد كتابة الرمز الجديد"
          />
        </div>
      </div>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <input
          type="checkbox"
          checked={applyBothRoles}
          onChange={(e) => onApplyBothRolesChange(e.target.checked)}
          className="size-4 rounded border-input accent-primary"
        />
        <span>تطبيق الرمز الجديد على صلاحيتي صاحب الشركة وموظف HR معاً</span>
      </label>
      {codeUpdateError && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {codeUpdateError}
        </p>
      )}
      <Button type="submit" size="sm" variant="secondary" disabled={updatingCode}>
        {updatingCode ? "جارٍ التحديث..." : "حفظ رمز الدخول الجديد"}
      </Button>
    </form>
  );
}

type VaultLockGateProps = {
  vaultStatus: VaultStatusSummary;
  selectedRole: VaultRole;
  passcode: string;
  showPasscode: boolean;
  unlocking: boolean;
  authError: string | null;
  changeOpen: boolean;
  currentCodeInput: string;
  newCodeInput: string;
  confirmCodeInput: string;
  applyBothRoles: boolean;
  updatingCode: boolean;
  codeUpdateError: string | null;
  onSelectRole: (role: VaultRole) => void;
  onPasscodeChange: (value: string) => void;
  onToggleShowPasscode: () => void;
  onFillPreviewPasscode: () => void;
  onUnlockSubmit: (e: FormEvent) => void;
  onChangeOpenChange: (open: boolean) => void;
  onCurrentCodeChange: (value: string) => void;
  onNewCodeChange: (value: string) => void;
  onConfirmCodeChange: (value: string) => void;
  onApplyBothRolesChange: (checked: boolean) => void;
  onPasscodeUpdateSubmit: (e: FormEvent) => void;
};

export function VaultLockGate({
  vaultStatus,
  selectedRole,
  passcode,
  showPasscode,
  unlocking,
  authError,
  changeOpen,
  currentCodeInput,
  newCodeInput,
  confirmCodeInput,
  applyBothRoles,
  updatingCode,
  codeUpdateError,
  onSelectRole,
  onPasscodeChange,
  onToggleShowPasscode,
  onFillPreviewPasscode,
  onUnlockSubmit,
  onChangeOpenChange,
  onCurrentCodeChange,
  onNewCodeChange,
  onConfirmCodeChange,
  onApplyBothRolesChange,
  onPasscodeUpdateSubmit,
}: VaultLockGateProps) {
  const isSelectedRoleDefault = vaultStatus.roleDefaults[selectedRole];

  return (
    <section
      className="mx-auto max-w-2xl rounded-2xl border bg-card p-6 shadow-soft sm:p-8 space-y-6"
      aria-labelledby="vault-gate-title"
    >
      <div className="flex items-start gap-3.5 border-b pb-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
          <Lock className="size-5" />
        </span>
        <div className="space-y-1">
          <h2 id="vault-gate-title" className="font-display text-xl font-bold text-foreground">
            وصول مقيّد — خاص بصاحب الشركة ومسؤول الموارد البشرية (HR)
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            السجلات المحفوظة مشفرة محلياً ولا تُعرض بياناتها أو تُتاح للتصدير إلا بعد التحقق من الدور
            ورمز الدخول.
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            الحالة: السجلات مشفرة ومقفلة محلياً
            {vaultStatus.pendingCount > 0
              ? ` · ${vaultStatus.pendingCount.toLocaleString("ar")} سجل جديد مختوم بانتظار الفتح`
              : ""}
          </p>
        </div>
      </div>

      <form onSubmit={onUnlockSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label>اختيار الدور المصرّح له</Label>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/60 p-1.5" role="radiogroup">
            {(["owner", "hr"] as const).map((role) => {
              const active = selectedRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectRole(role)}
                  className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {role === "owner" ? (
                    <Building2 className="size-4 shrink-0" />
                  ) : (
                    <UserCheck className="size-4 shrink-0" />
                  )}
                  <span>{VAULT_ROLE_LABELS[role]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="vault-passcode-input">رمز الدخول / كلمة المرور الخاصة بالصلاحية</Label>
          <div className="relative flex items-center">
            <Input
              id="vault-passcode-input"
              type={showPasscode ? "text" : "password"}
              value={passcode}
              onChange={(e) => onPasscodeChange(e.target.value)}
              placeholder="أدخل رمز الدخول لفك تشفير السجلات..."
              autoComplete="current-password"
              className="pe-10"
            />
            <button
              type="button"
              onClick={onToggleShowPasscode}
              className="absolute end-2.5 text-muted-foreground hover:text-foreground"
              aria-label={showPasscode ? "إخفاء الرمز" : "إظهار الرمز"}
            >
              {showPasscode ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {isSelectedRoleDefault ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              <span>
                رمز المعاينة الافتراضي للاختبار:{" "}
                <strong className="font-mono text-foreground">{PREVIEW_DEFAULT_PASSCODE}</strong>
              </span>
              <button
                type="button"
                onClick={onFillPreviewPasscode}
                className="font-medium text-primary hover:underline whitespace-nowrap"
              >
                تعبئة رمز المعاينة
              </button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              هذا الدور محمي برمز دخول مخصص تم تعيينه مسبقاً.
            </p>
          )}
        </div>

        {authError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm font-medium text-destructive"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={unlocking}>
          <LockOpen className="size-4" />
          {unlocking ? "جارٍ فك تشفير السجلات..." : "فتح السجلات المحفوظة"}
        </Button>
      </form>

      <Collapsible open={changeOpen} onOpenChange={onChangeOpenChange} className="border-t pt-4">
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-between text-xs text-muted-foreground hover:text-foreground"
          >
            <span className="flex items-center gap-1.5">
              <KeyRound className="size-3.5" />
              {isSelectedRoleDefault
                ? "تعيين رمز دخول مخصص لأول مرة أو تغييره"
                : "تغيير رمز الدخول لهذا الدور"}
            </span>
            <ChevronDown
              className={`size-4 transition-transform ${changeOpen ? "rotate-180" : ""}`}
            />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-4">
          <VaultPasscodeForm
            variant="gate"
            isDefaultForTarget={isSelectedRoleDefault}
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
          />
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
