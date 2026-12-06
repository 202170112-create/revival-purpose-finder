import { Component, type ReactNode } from "react";
import { AlertTriangle, Loader2, LogOut, RotateCcw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { POLICY_EDIT_DENIED_MESSAGE, WORKSPACE_ROLE_META } from "@/lib/workspace-auth";
import type { WorkspaceSnapshotDto } from "@/lib/workspace-security.types";

export class ScreeningErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error && error.message
          ? error.message
          : "حدث عطل غير متوقع أثناء عرض الواجهة.",
    };
  }

  override componentDidCatch(error: unknown) {
    console.error("ScreeningErrorBoundary caught error", error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen overflow-x-hidden bg-background px-5 py-16">
          <div className="mx-auto max-w-xl rounded-2xl border bg-card p-6 shadow-soft text-center space-y-4">
            <AlertTriangle className="mx-auto size-10 text-destructive" />
            <h1 className="font-display text-2xl text-foreground">تعذّر عرض جزء من الصفحة</h1>
            <p className="text-sm text-muted-foreground">{this.state.errorMessage}</p>
            <Button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: "" })}
            >
              <RotateCcw className="size-4" /> إعادة المحاولة
            </Button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

export function AuthCheckingScreen() {
  return (
    <main
      className="flex min-h-screen overflow-x-hidden items-center justify-center bg-background p-6"
      dir="rtl"
    >
      <div className="flex items-center gap-3 rounded-2xl border bg-card px-6 py-4 shadow-soft text-sm font-medium">
        <Loader2 className="size-5 animate-spin text-primary" />
        <span>جارٍ التحقق من الجلسة والصلاحيات...</span>
      </div>
    </main>
  );
}

export function WorkspaceLoadingScreen() {
  return (
    <main
      className="flex min-h-screen overflow-x-hidden items-center justify-center bg-background p-6"
      dir="rtl"
    >
      <div className="flex items-center gap-3 rounded-2xl border bg-card px-6 py-4 shadow-soft text-sm font-medium">
        <Loader2 className="size-5 animate-spin text-primary" />
        <span>جارٍ تحميل مساحة عمل الشركة...</span>
      </div>
    </main>
  );
}

export function WorkspaceErrorScreen({
  errorMessage,
  onRetry,
  onSignOut,
}: {
  errorMessage: string;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  return (
    <main
      className="flex min-h-screen overflow-x-hidden items-center justify-center bg-background p-6"
      dir="rtl"
    >
      <div className="mx-auto max-w-md rounded-2xl border bg-card p-6 text-center shadow-soft space-y-4">
        <AlertTriangle className="mx-auto size-9 text-destructive" />
        <h1 className="font-display text-xl font-bold">تعذّر تحميل بيانات الحساب</h1>
        <p className="text-sm text-muted-foreground">{errorMessage}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={onRetry}>
            <RotateCcw className="size-4" /> إعادة المحاولة
          </Button>
          <Button type="button" variant="outline" onClick={onSignOut}>
            <LogOut className="size-4" /> تسجيل الخروج
          </Button>
        </div>
      </div>
    </main>
  );
}

export function UnassignedWorkspaceScreen({
  workspaceSnapshot,
  onSignOut,
}: {
  workspaceSnapshot: WorkspaceSnapshotDto;
  onSignOut: () => void;
}) {
  return (
    <main className="min-h-screen overflow-x-hidden bg-background pb-16" dir="rtl">
      <header className="bg-hero text-primary-foreground">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-9">
          <div>
            <h1 className="font-brand text-3xl sm:text-4xl font-extrabold leading-relaxed tracking-normal">
              نخبة
            </h1>
            <p className="mt-2 text-sm opacity-90">منصة فرز السير الذاتية وتأهيل الموظفين الجدد</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl bg-primary-foreground/10 px-3 py-1.5 text-xs">
              <strong>{workspaceSnapshot.profile.fullName}</strong> (
              <span dir="ltr">{workspaceSnapshot.profile.email}</span>) ·{" "}
              {WORKSPACE_ROLE_META[workspaceSnapshot.role].shortLabel}
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={onSignOut}>
              <LogOut className="size-3.5" /> تسجيل الخروج
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto -mt-6 max-w-3xl px-5">
        <section className="rounded-2xl border bg-card p-6 shadow-soft sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
              <ShieldAlert className="size-6" />
            </span>
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-bold text-foreground">
                حسابك مسجّل بدون عضوية شركة مفعّلة حالياً
              </h2>
              <p className="text-sm leading-6 text-muted-foreground">
                بيانات الشركات، السير الذاتية، الإشعارات، وإدارة السياسات محمية ومقيّدة بأعضاء كل
                شركة فقط. لا يمكن للزوار الخارجيين أو الحسابات غير المرتبطة بشركة الوصول إلى ملفات
                المتقدمين أو رفع السير الذاتية داخل لوحة الإدارة.
              </p>
            </div>
          </div>

          {!workspaceSnapshot.hasAssignedRole && (
            <div
              role="status"
              className="rounded-xl border border-amber-500/50 bg-amber-500/15 p-4 text-sm font-semibold text-foreground"
            >
              حسابك بانتظار تفعيل الصلاحيات من مسؤول النظام
            </div>
          )}

          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs font-medium text-foreground">
            {POLICY_EDIT_DENIED_MESSAGE} — اطلب من مالك الشركة إضافتك عبر بريدك الإلكتروني{" "}
            <strong dir="ltr">{workspaceSnapshot.profile.email}</strong> أو استخدم رابط التقديم
            العام المخصص للوظيفة إن كنت مرشحاً.
          </div>
        </section>
      </div>
    </main>
  );
}
