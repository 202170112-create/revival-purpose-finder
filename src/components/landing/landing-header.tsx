import { Link } from "@tanstack/react-router";
import {
  Bell,
  BookOpenCheck,
  BriefcaseBusiness,
  Building2,
  FileSearch,
  Lock,
  LogOut,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import { AccountControls } from "@/components/account-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { UnlockedVaultSession } from "@/lib/records-vault";
import { WORKSPACE_ROLE_META, type WorkspaceModuleId } from "@/lib/workspace-auth";
import type { CompanyDto, WorkspaceSnapshotDto } from "@/lib/workspace-security.types";

type LandingHeaderProps = {
  companyName: string;
  companies: CompanyDto[];
  activeCompany: CompanyDto | null;
  workspaceSnapshot: WorkspaceSnapshotDto | null;
  activeModule: WorkspaceModuleId;
  unreadNotificationsCount: number;
  vaultSession: UnlockedVaultSession | null;
  canAccessNotifications: boolean;
  canAccessRecords: boolean;
  canAccessJobs: boolean;
  canAccessCompanies: boolean;
  onSwitchCompany: (companyId: string) => void;
  onSelectModule: (moduleId: WorkspaceModuleId) => void;
  onSignOut: () => void;
};

export function LandingHeader({
  companyName,
  companies,
  activeCompany,
  workspaceSnapshot,
  activeModule,
  unreadNotificationsCount,
  vaultSession,
  canAccessNotifications,
  canAccessRecords,
  canAccessJobs,
  canAccessCompanies,
  onSwitchCompany,
  onSelectModule,
  onSignOut,
}: LandingHeaderProps) {
  return (
    <header className="bg-hero text-primary-foreground">
      <div className="mx-auto max-w-6xl px-5 py-9">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-brand text-3xl sm:text-4xl font-extrabold leading-relaxed tracking-normal">
                نخبة
              </h1>
              <span className="rounded-lg bg-primary-foreground/15 px-3 py-1 text-xs font-medium">
                {companyName}
              </span>
            </div>
            <p className="mt-2 opacity-90">
              فرز السير الذاتية وتأهيل الموظفين الجدد بالذكاء الاصطناعي
            </p>
          </div>

          <div className="flex max-w-full flex-wrap items-center gap-2.5">
            {companies.length > 0 && activeCompany && (
              <div className="flex w-full sm:w-auto items-center gap-2 rounded-xl bg-primary-foreground/10 px-3 py-1.5">
                <Building2 className="size-4 shrink-0 opacity-85" />
                <Label htmlFor="header-company-switcher" className="sr-only">
                  تبديل الشركة النشطة
                </Label>
                <Select value={activeCompany.id} onValueChange={onSwitchCompany}>
                  <SelectTrigger
                    id="header-company-switcher"
                    className="h-8 w-full sm:w-auto sm:min-w-[180px] border-primary-foreground/25 bg-background/95 text-xs text-foreground"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {companies.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.profile.companyName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {workspaceSnapshot && (
              <div className="flex max-w-full flex-wrap items-center gap-2 rounded-xl bg-primary-foreground/10 px-3 py-1.5 text-xs">
                <span className="min-w-0 break-words">
                  <strong>{workspaceSnapshot.profile.fullName}</strong> ·{" "}
                  {WORKSPACE_ROLE_META[workspaceSnapshot.role].shortLabel}
                </span>
                {workspaceSnapshot.roles.includes("system_admin") && (
                  <Button asChild size="sm" variant="secondary" className="h-7 px-2.5 text-xs">
                    <Link to="/admin">
                      <ShieldCheck className="size-3.5" /> لوحة الإدارة
                    </Link>
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onSignOut}
                  className="h-7 px-2 text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
                  title="تسجيل الخروج"
                >
                  <LogOut className="size-3.5" /> خروج
                </Button>
              </div>
            )}

            <AccountControls />
          </div>
        </div>

        <nav className="mt-7 flex flex-wrap gap-2" aria-label="أقسام نخبة">
          <Button
            type="button"
            variant="ghost"
            className={`max-w-full ${
              activeModule === "cv"
                ? "bg-background text-foreground shadow-soft hover:bg-background"
                : "text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground"
            }`}
            aria-pressed={activeModule === "cv"}
            onClick={() => onSelectModule("cv")}
          >
            <FileSearch /> فرز السير الذاتية
          </Button>
          <Button
            type="button"
            variant="ghost"
            className={`max-w-full ${
              activeModule === "simulator"
                ? "bg-background text-foreground shadow-soft hover:bg-background"
                : "text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground"
            }`}
            aria-pressed={activeModule === "simulator"}
            onClick={() => onSelectModule("simulator")}
          >
            <BookOpenCheck /> محاكي تأهيل الموظف الجديد
          </Button>
          {canAccessNotifications && (
            <Button
              type="button"
              variant="ghost"
              className={`max-w-full ${
                activeModule === "notifications"
                  ? "bg-background text-foreground shadow-soft hover:bg-background"
                  : "text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground"
              }`}
              aria-pressed={activeModule === "notifications"}
              onClick={() => onSelectModule("notifications")}
            >
              <Bell /> الإشعارات
              {unreadNotificationsCount > 0 && (
                <Badge variant="destructive" className="ms-1 px-1.5 py-0 text-[10px] tabular-nums">
                  {unreadNotificationsCount.toLocaleString("ar")}
                </Badge>
              )}
            </Button>
          )}
          {canAccessRecords && (
            <Button
              type="button"
              variant="ghost"
              className={`max-w-full ${
                activeModule === "records"
                  ? "bg-background text-foreground shadow-soft hover:bg-background"
                  : "text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground"
              }`}
              aria-pressed={activeModule === "records"}
              onClick={() => onSelectModule("records")}
            >
              {vaultSession ? <ShieldCheck /> : <Lock />} السجلات المحفوظة والخصوصية
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            className={`max-w-full ${
              activeModule === "onboarding"
                ? "bg-background text-foreground shadow-soft hover:bg-background"
                : "text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground"
            }`}
            aria-pressed={activeModule === "onboarding"}
            onClick={() => onSelectModule("onboarding")}
          >
            <UserRoundCheck /> التهيئة ودليل الشركة
          </Button>
          {canAccessJobs && (
            <Button
              type="button"
              variant="ghost"
              className={`max-w-full ${
                activeModule === "jobs"
                  ? "bg-background text-foreground shadow-soft hover:bg-background"
                  : "text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground"
              }`}
              aria-pressed={activeModule === "jobs"}
              onClick={() => onSelectModule("jobs")}
            >
              <BriefcaseBusiness /> إدارة الوظائف
            </Button>
          )}
          {canAccessCompanies && (
            <Button
              type="button"
              variant="ghost"
              className={`max-w-full ${
                activeModule === "companies"
                  ? "bg-background text-foreground shadow-soft hover:bg-background"
                  : "text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground"
              }`}
              aria-pressed={activeModule === "companies"}
              onClick={() => onSelectModule("companies")}
            >
              <Building2 /> إدارة الشركات والأدوار
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
