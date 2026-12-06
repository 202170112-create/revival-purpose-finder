import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  LogOut,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { GoogleAuthGate } from "@/components/google-auth-gate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { WORKSPACE_ROLE_META, type WorkspaceRole } from "@/lib/workspace-auth";
import {
  getAdminUsersAndStatus,
  getAuthenticatedWorkspace,
  setAdminUserRoleAction,
} from "@/lib/workspace-security.functions";
import type { AdminUsersAndStatusDto, WorkspaceSnapshotDto } from "@/lib/workspace-security.types";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "لوحة الإدارة وحالة النظام — نخبة" },
      {
        name: "description",
        content: "إدارة أدوار المستخدمين وفحص حالة المصادقة لمسؤول النظام في نخبة.",
      },
    ],
  }),
  component: AdminRoutePage,
});

const ROLE_OPTIONS: WorkspaceRole[] = ["system_admin", "hr_admin", "hiring_manager", "candidate"];

function AdminRoutePage() {
  const fetchWorkspaceFn = useServerFn(getAuthenticatedWorkspace);
  const fetchAdminDataFn = useServerFn(getAdminUsersAndStatus);
  const updateRoleFn = useServerFn(setAdminUserRoleAction);

  const [authChecked, setAuthChecked] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [loading, setLoading] = useState(false);
  const [workspaceSnapshot, setWorkspaceSnapshot] = useState<WorkspaceSnapshotDto | null>(null);
  const [adminData, setAdminData] = useState<AdminUsersAndStatusDto | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [draftRoles, setDraftRoles] = useState<Record<string, WorkspaceRole>>({});
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [googleProbeStatus, setGoogleProbeStatus] = useState<{
    checked: boolean;
    ok: boolean | null;
    detail: string;
  }>({ checked: false, ok: null, detail: "" });

  const loadAdminPage = useCallback(async () => {
    setLoading(true);
    setAdminError(null);
    try {
      const snap = await fetchWorkspaceFn({ data: {} });
      setWorkspaceSnapshot(snap);

      if (!snap.roles.includes("system_admin")) {
        setAdminData(null);
        return;
      }

      const data = await fetchAdminDataFn();
      setAdminData(data);
      const initialDrafts: Record<string, WorkspaceRole> = {};
      for (const u of data.users) {
        initialDrafts[u.userId] = u.primaryRole ?? "candidate";
      }
      setDraftRoles(initialDrafts);
    } catch (err) {
      console.error("[Nukhba Admin Load Error]", err);
      setAdminError(err instanceof Error ? err.message : "تعذّر تحميل بيانات لوحة الإدارة.");
    } finally {
      setLoading(false);
    }
  }, [fetchAdminDataFn, fetchWorkspaceFn]);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const loggedIn = Boolean(data.session);
      setHasSession(loggedIn);
      setAuthChecked(true);
      if (loggedIn) {
        void loadAdminPage();
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const loggedIn = Boolean(session);
      setHasSession(loggedIn);
      setAuthChecked(true);
      if (loggedIn) {
        void loadAdminPage();
      } else {
        setWorkspaceSnapshot(null);
        setAdminData(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAdminPage]);

  const runLiveGoogleProviderTest = async () => {
    const clientUrl = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
    const clientKey = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
    if (!clientUrl || !clientKey) {
      setGoogleProbeStatus({
        checked: true,
        ok: null,
        detail: "المتغيرات السحابية غير مضبوطة في المتصفح (يعمل في وضع المعاينة المحلي).",
      });
      return;
    }

    try {
      const settingsResp = await fetch(`${clientUrl.replace(/\/+$/, "")}/auth/v1/settings`, {
        headers: { apikey: clientKey },
      });
      const settingsJson = (await settingsResp.json().catch(() => ({}))) as {
        external?: { google?: boolean };
      };
      const settingsEnabled = Boolean(settingsJson?.external?.google);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          skipBrowserRedirect: true,
        },
      });

      if (error || !data?.url) {
        setGoogleProbeStatus({
          checked: true,
          ok: false,
          detail: error?.message ?? "لم يُرجع Supabase رابط تفويض Google.",
        });
        return;
      }

      setGoogleProbeStatus({
        checked: true,
        ok: settingsEnabled,
        detail: settingsEnabled
          ? `موفّر Google مفعّل وعنوان العودة جاهز (${window.location.origin}/auth/callback).`
          : "Supabase Auth أرجع رابطاً لكن إعداد external.google غير مفعّل في اللوحة.",
      });
    } catch (err) {
      setGoogleProbeStatus({
        checked: true,
        ok: false,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleSaveUserRole = async (targetUserId: string) => {
    const chosenRole = draftRoles[targetUserId];
    if (!chosenRole) return;
    setSavingUserId(targetUserId);
    try {
      await updateRoleFn({
        data: {
          targetUserId,
          targetRole: chosenRole,
          companyId: workspaceSnapshot?.activeCompany?.id ?? "comp-nukhba",
        },
      });
      toast.success("تم تحديث صلاحية المستخدم بنجاح");
      await loadAdminPage();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تحديث صلاحية المستخدم.");
    } finally {
      setSavingUserId(null);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setWorkspaceSnapshot(null);
    setAdminData(null);
  };

  if (!authChecked) {
    return (
      <main
        className="flex min-h-screen overflow-x-hidden items-center justify-center bg-background p-6"
        dir="rtl"
      >
        <p className="text-sm text-muted-foreground">جارٍ التحقق من الجلسة...</p>
      </main>
    );
  }

  if (!hasSession) {
    return <GoogleAuthGate destination="/admin" onAuthenticated={() => void loadAdminPage()} />;
  }

  if (loading && !workspaceSnapshot) {
    return (
      <main
        className="flex min-h-screen overflow-x-hidden items-center justify-center bg-background p-6"
        dir="rtl"
      >
        <p className="text-sm text-muted-foreground">جارٍ التحقق من صلاحيات مسؤول النظام...</p>
      </main>
    );
  }

  const isSystemAdmin = Boolean(workspaceSnapshot?.roles.includes("system_admin"));

  if (!isSystemAdmin) {
    return (
      <main className="min-h-screen overflow-x-hidden bg-background pb-16" dir="rtl">
        <header className="bg-hero text-primary-foreground">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-9">
            <div>
              <h1 className="font-brand text-2xl sm:text-3xl font-extrabold leading-relaxed tracking-normal">
                نخبة — لوحة الإدارة
              </h1>
              <p className="mt-1 text-sm opacity-90">صفحة مخصصة لمسؤول النظام فقط</p>
            </div>
            <div className="flex items-center gap-2">
              <Button asChild variant="secondary" size="sm">
                <Link to="/">
                  <ArrowRight className="size-4 rtl:rotate-180" /> الرئيسية
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
                onClick={() => void handleSignOut()}
              >
                <LogOut className="size-4" /> تسجيل الخروج
              </Button>
            </div>
          </div>
        </header>

        <div className="mx-auto -mt-6 max-w-3xl px-5">
          <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-soft sm:p-8">
            <div className="flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
                <ShieldAlert className="size-6" />
              </span>
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold">
                  وصول مقيّد — هذه الصفحة متاحة لمسؤول النظام (System Admin) فقط
                </h2>
                <p className="text-sm leading-6 text-muted-foreground">
                  لا يملك حسابك الحالي (<span dir="ltr">{workspaceSnapshot?.profile.email}</span>)
                  صلاحية مسؤول النظام لفتح لوحة الإدارة أو تعديل أدوار المستخدمين.
                </p>
              </div>
            </div>

            {workspaceSnapshot && !workspaceSnapshot.hasAssignedRole && (
              <div
                role="status"
                className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm font-medium text-foreground"
              >
                حسابك بانتظار تفعيل الصلاحيات من مسؤول النظام
              </div>
            )}
          </section>
        </div>
      </main>
    );
  }

  const clientUrlSet = Boolean(import.meta.env["VITE_SUPABASE_URL"]);
  const clientAnonSet = Boolean(import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]);
  const currentOrigin = typeof window !== "undefined" ? window.location.origin : "";
  const sys = adminData?.systemStatus;

  return (
    <main className="min-h-screen overflow-x-hidden bg-background pb-16" dir="rtl">
      <header className="bg-hero text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-9">
          <div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="size-6" />
              <h1 className="font-display text-3xl font-bold">لوحة الإدارة (/admin)</h1>
            </div>
            <p className="mt-2 text-sm opacity-90">
              إدارة جميع المستخدمين والأدوار وفحص حالة النظام والمصادقة
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link to="/">
                <ArrowRight className="size-4 rtl:rotate-180" /> العودة للوحة التحكم
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
              onClick={() => void handleSignOut()}
            >
              <LogOut className="size-4" /> تسجيل الخروج
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto -mt-6 max-w-6xl space-y-6 px-5">
        {adminError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive bg-destructive/10 p-4 text-sm text-destructive"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>{adminError}</span>
          </div>
        )}

        {/* Users & Roles Management */}
        <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Users className="size-5 text-primary" />
              <div>
                <h2 className="font-display text-xl font-bold">جميع المستخدمين والأدوار</h2>
                <p className="text-xs text-muted-foreground">
                  تُفرض الصلاحيات في قاعدة البيانات عبر دالة has_role وسياسات الأمان (RLS).
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadAdminPage()}
              disabled={loading}
            >
              <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> تحديث القائمة
            </Button>
          </div>

          <div className="w-full overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">المستخدم</TableHead>
                  <TableHead className="text-right">البريد الإلكتروني</TableHead>
                  <TableHead className="text-right">المعرّف (ID)</TableHead>
                  <TableHead className="text-right">الدور الحالي</TableHead>
                  <TableHead className="text-right">تغيير الدور</TableHead>
                  <TableHead className="text-right">حفظ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(adminData?.users ?? []).map((userRow) => {
                  const selectedRole = draftRoles[userRow.userId] ?? "candidate";
                  const currentRoleLabel = userRow.primaryRole
                    ? WORKSPACE_ROLE_META[userRow.primaryRole].shortLabel
                    : "بدون دور (بانتظار التفعيل)";
                  return (
                    <TableRow key={userRow.userId}>
                      <TableCell className="font-medium">{userRow.fullName}</TableCell>
                      <TableCell dir="ltr" className="text-left text-xs text-muted-foreground">
                        {userRow.email || "—"}
                      </TableCell>
                      <TableCell dir="ltr" className="text-left font-mono text-[11px]">
                        {userRow.userId}
                      </TableCell>
                      <TableCell>
                        <Badge variant={userRow.primaryRole ? "secondary" : "outline"}>
                          {currentRoleLabel}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={selectedRole}
                          onValueChange={(val) =>
                            setDraftRoles((prev) => ({
                              ...prev,
                              [userRow.userId]: val as WorkspaceRole,
                            }))
                          }
                        >
                          <SelectTrigger className="w-full min-w-[160px] sm:w-[190px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ROLE_OPTIONS.map((r) => (
                              <SelectItem key={r} value={r}>
                                {WORKSPACE_ROLE_META[r].shortLabel} ({r})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          size="sm"
                          disabled={savingUserId === userRow.userId}
                          onClick={() => void handleSaveUserRole(userRow.userId)}
                        >
                          <Save className="size-3.5" />
                          {savingUserId === userRow.userId ? "جارٍ الحفظ..." : "تطبيق"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {(adminData?.users.length ?? 0) === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-6 text-center text-sm text-muted-foreground"
                    >
                      لا يوجد مستخدمون مسجّلون بعد.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </section>

        {/* System Status Panel */}
        <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Activity className="size-5 text-primary" />
              <div>
                <h2 className="font-display text-xl font-bold">حالة النظام</h2>
                <p className="text-xs text-muted-foreground">
                  معلومات تشخيصية سريعة لبيئة المصادقة وموفّر Google والصلاحيات الحالية.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void runLiveGoogleProviderTest()}
            >
              <RefreshCw className="size-4" /> اختبار موفّر Google الآن
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">النطاق الحالي (Origin)</p>
              <p dir="ltr" className="truncate font-mono text-xs text-foreground">
                {currentOrigin || "—"}
              </p>
            </div>

            <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">رابط Supabase (URL)</p>
              <div className="flex items-center gap-1.5 text-xs font-medium">
                {clientUrlSet && sys?.supabaseUrlSet ? (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                ) : (
                  <XCircle className="size-4 text-amber-600" />
                )}
                <span>
                  المتصفح: {clientUrlSet ? "مضبوط" : "غير مضبوط"} · الخادم:{" "}
                  {sys?.supabaseUrlSet ? "مضبوط" : "غير مضبوط"}
                </span>
              </div>
            </div>

            <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">
                مفتاح Anon / Publishable
              </p>
              <div className="flex items-center gap-1.5 text-xs font-medium">
                {clientAnonSet && sys?.supabaseAnonKeySet ? (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                ) : (
                  <XCircle className="size-4 text-amber-600" />
                )}
                <span>
                  المتصفح: {clientAnonSet ? "مضبوط" : "غير مضبوط"} · الخادم:{" "}
                  {sys?.supabaseAnonKeySet ? "مضبوط" : "غير مضبوط"}
                </span>
              </div>
            </div>

            <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">موفّر Google OAuth</p>
              <div className="flex items-center gap-1.5 text-xs font-medium">
                {(googleProbeStatus.checked ? googleProbeStatus.ok : sys?.googleProviderEnabled) ===
                true ? (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="size-4 text-amber-600" />
                )}
                <span>
                  {(googleProbeStatus.checked
                    ? googleProbeStatus.ok
                    : sys?.googleProviderEnabled) === true
                    ? "مفعّل"
                    : (googleProbeStatus.checked
                          ? googleProbeStatus.ok
                          : sys?.googleProviderEnabled) === false
                      ? "غير مفعّل"
                      : "وضع محلي / غير محدد"}
                </span>
              </div>
              <p className="text-[11px] leading-5 text-muted-foreground">
                {googleProbeStatus.checked ? googleProbeStatus.detail : sys?.googleProviderMessage}
              </p>
            </div>

            <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">
                معرّف المستخدم الحالي (ID)
              </p>
              <p dir="ltr" className="truncate font-mono text-xs text-foreground">
                {sys?.userId ?? workspaceSnapshot?.profile.id}
              </p>
              <p dir="ltr" className="truncate text-[11px] text-muted-foreground">
                {sys?.userEmail ?? workspaceSnapshot?.profile.email}
              </p>
            </div>

            <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">الأدوار وتهيئة النظام</p>
              <div className="flex flex-wrap items-center gap-1.5">
                {(sys?.roles ?? workspaceSnapshot?.roles ?? []).map((r) => (
                  <Badge key={r} variant="secondary" className="text-[11px]">
                    {r}
                  </Badge>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                admin_bootstrap_done:{" "}
                {String(sys?.adminBootstrapDone ?? workspaceSnapshot?.adminBootstrapDone)}
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
