import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { setStaffPasswordAction } from "@/lib/workspace-security.functions";
import { Building2, CheckCircle2, Plus, Save, ShieldCheck, Trash2, UserCog } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WORKSPACE_ROLE_META, type WorkspaceRole } from "@/lib/workspace-auth";
import type {
  CompanyDto,
  CompanyMemberDto,
  PendingCompanyMemberDto,
} from "@/lib/workspace-security.types";

type CompanyAdminPanelProps = {
  companies: CompanyDto[];
  activeCompanyId: string;
  actorRole: WorkspaceRole;
  members: CompanyMemberDto[];
  pendingMembers?: PendingCompanyMemberDto[];
  onSelectCompany: (companyId: string) => void;
  onCreateCompany: (input: {
    companyName: string;
    department: string;
    hiringManager: string;
    cityOrRef: string;
  }) => Promise<void> | void;
  onUpdateActiveCompanyProfile: (patch: {
    companyName: string;
    department: string;
    hiringManager: string;
    cityOrRef: string;
  }) => Promise<void> | void;
  onAssignMemberRole: (input: {
    targetEmail: string;
    targetRole: WorkspaceRole;
  }) => Promise<{ status: "assigned" | "pending" }>;
  onDeleteCompany?: (companyId: string) => void;
};

export function CompanyAdminPanel({
  companies,
  activeCompanyId,
  actorRole,
  members,
  pendingMembers = [],
  onSelectCompany,
  onCreateCompany,
  onUpdateActiveCompanyProfile,
  onAssignMemberRole,
  onDeleteCompany,
}: CompanyAdminPanelProps) {
  const activeCompany = companies.find((c) => c.id === activeCompanyId) ?? companies[0];

  const [newName, setNewName] = useState("");
  const [newDept, setNewDept] = useState("إدارة الموارد البشرية");
  const [newManager, setNewManager] = useState("");
  const [newCity, setNewCity] = useState("الرياض");
  const [creatingCompany, setCreatingCompany] = useState(false);

  const [editName, setEditName] = useState(activeCompany?.profile.companyName ?? "");
  const [editDept, setEditDept] = useState(activeCompany?.profile.department ?? "");
  const [editManager, setEditManager] = useState(activeCompany?.profile.hiringManager ?? "");
  const [editCity, setEditCity] = useState(activeCompany?.profile.cityOrRef ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [targetEmail, setTargetEmail] = useState("");
  const [targetRole, setTargetRole] = useState<WorkspaceRole>("hr_admin");
  const [assigningRole, setAssigningRole] = useState(false);
  const [initialPassword, setInitialPassword] = useState("");
  const setStaffPassword = useServerFn(setStaffPasswordAction);

  if (!activeCompany) return null;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (creatingCompany) return;
    if (!newName.trim() || newName.trim().length < 2) {
      toast.error("أدخل اسم الشركة الجديدة (حرفين على الأقل).");
      return;
    }
    setCreatingCompany(true);
    try {
      await onCreateCompany({
        companyName: newName.trim(),
        department: newDept.trim(),
        hiringManager: newManager.trim(),
        cityOrRef: newCity.trim(),
      });
      setNewName("");
      setNewManager("");
      toast.success("تم إنشاء ملف الشركة الجديدة بدليل بالريال السعودي وسياسات قياسية");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر إنشاء الشركة.");
    } finally {
      setCreatingCompany(false);
    }
  };

  const handleSaveActiveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    if (!editName.trim()) {
      toast.error("اسم الشركة مطلوب.");
      return;
    }
    setSavingProfile(true);
    try {
      await onUpdateActiveCompanyProfile({
        companyName: editName.trim(),
        department: editDept.trim(),
        hiringManager: editManager.trim(),
        cityOrRef: editCity.trim(),
      });
      toast.success("تم تحديث بيانات الشركة النشطة");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تحديث بيانات الشركة.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAssignRoleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (assigningRole) return;
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      toast.error("أدخل بريداً إلكترونياً صحيحاً للعضو.");
      return;
    }
    setAssigningRole(true);
    try {
      if (initialPassword && initialPassword.length < 8) {
        toast.error("كلمة المرور المبدئية يجب أن تكون 8 أحرف على الأقل.");
        return;
      }
      const res = await onAssignMemberRole({ targetEmail: cleanEmail, targetRole });
      if (initialPassword && targetRole !== "candidate") {
        await setStaffPassword({
          data: { companyId: activeCompanyId, targetEmail: cleanEmail, password: initialPassword },
        });
        toast.success(`تم تعيين كلمة مرور مبدئية للبريد ${cleanEmail}`);
      }
      setTargetEmail("");
      setInitialPassword("");
      toast.success(
        res.status === "assigned"
          ? `تم تعيين دور «${WORKSPACE_ROLE_META[targetRole].shortLabel}» للمستخدم ${cleanEmail}`
          : `تم حجز صلاحية «${WORKSPACE_ROLE_META[targetRole].shortLabel}» للبريد ${cleanEmail} عند تسجيل الدخول`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تحديث صلاحية العضو.");
    } finally {
      setAssigningRole(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          className="rounded-2xl border bg-card p-6 shadow-soft space-y-4"
          aria-labelledby="companies-list-heading"
        >
          <div className="flex items-center gap-3 border-b pb-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary">
              <Building2 className="size-5" />
            </span>
            <div>
              <h2 id="companies-list-heading" className="font-display text-xl">
                الشركات المملوكة والتابعة ({companies.length.toLocaleString("ar")})
              </h2>
              <p className="text-xs text-muted-foreground">
                لكل شركة دليلها المستقل بالريال السعودي، وظائفها، وسياسة التوظيف وبياناتها المعزولة.
              </p>
            </div>
          </div>

          <ul className="divide-y">
            {companies.map((comp) => {
              const isActive = comp.id === activeCompanyId;
              return (
                <li
                  key={comp.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold text-foreground">
                        {comp.profile.companyName}
                      </span>
                      {isActive && <Badge variant="default">الشركة النشطة</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {comp.profile.department} · {comp.profile.cityOrRef} ·{" "}
                      {comp.jobTemplates.length.toLocaleString("ar")} وظائف معرّفة
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!isActive ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          onSelectCompany(comp.id);
                          setEditName(comp.profile.companyName);
                          setEditDept(comp.profile.department);
                          setEditManager(comp.profile.hiringManager);
                          setEditCity(comp.profile.cityOrRef);
                        }}
                      >
                        تفعيل
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                        <CheckCircle2 className="size-3.5" /> قيد العرض
                      </span>
                    )}
                    {onDeleteCompany && companies.length > 1 && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => onDeleteCompany(comp.id)}
                        aria-label={`حذف ${comp.profile.companyName}`}
                        className="size-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          className="rounded-2xl border bg-card p-6 shadow-soft space-y-4"
          aria-labelledby="create-company-heading"
        >
          <div className="flex items-center gap-3 border-b pb-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary">
              <Plus className="size-5" />
            </span>
            <div>
              <h2 id="create-company-heading" className="font-display text-xl">
                إضافة شركة جديدة
              </h2>
              <p className="text-xs text-muted-foreground">
                تُهيأ الشركة الجديدة بدليل عمل معتمد بالريال السعودي وبصلاحية مالك الشركة الحالية.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleCreate(e)} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="new-comp-name">اسم الشركة</Label>
                <Input
                  id="new-comp-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثال: شركة رواد الحلول الرقمية"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-comp-dept">الإدارة المسؤولة</Label>
                <Input
                  id="new-comp-dept"
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-comp-manager">مسؤول التوظيف</Label>
                <Input
                  id="new-comp-manager"
                  value={newManager}
                  onChange={(e) => setNewManager(e.target.value)}
                  placeholder="مثال: أ. ريم الدوسري"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-comp-city">المدينة / المرجع</Label>
                <Input
                  id="new-comp-city"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={creatingCompany}>
              <Plus className="size-4" />{" "}
              {creatingCompany ? "جارٍ الإنشاء..." : "إنشاء الشركة وإضافتها للمحول"}
            </Button>
          </form>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section
          className="rounded-2xl border bg-card p-6 shadow-soft space-y-4"
          aria-labelledby="edit-active-company-heading"
        >
          <h3 id="edit-active-company-heading" className="font-display text-lg">
            تعديل بيانات الشركة النشطة: {activeCompany.profile.companyName}
          </h3>
          <form onSubmit={(e) => void handleSaveActiveProfile(e)} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-comp-name">اسم الشركة</Label>
                <Input
                  id="edit-comp-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-comp-dept">الإدارة / القسم</Label>
                <Input
                  id="edit-comp-dept"
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-comp-mgr">مسؤول التوظيف</Label>
                <Input
                  id="edit-comp-mgr"
                  value={editManager}
                  onChange={(e) => setEditManager(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-comp-city">المدينة / المرجع</Label>
                <Input
                  id="edit-comp-city"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" variant="outline" disabled={savingProfile}>
              <Save className="size-4" /> {savingProfile ? "جارٍ الحفظ..." : "حفظ بيانات الشركة"}
            </Button>
          </form>
        </section>

        <section
          className="rounded-2xl border bg-card p-6 shadow-soft space-y-4"
          aria-labelledby="member-roles-admin-heading"
        >
          <div className="flex items-center gap-2.5">
            <UserCog className="size-5 text-primary" />
            <div>
              <h3 id="member-roles-admin-heading" className="font-display text-lg">
                إدارة أعضاء الشركة وصلاحياتهم (خادمياً)
              </h3>
              <p className="text-xs text-muted-foreground">
                أضف بريد موظف الـ HR أو مدير الشركة هنا. يحصل على الصلاحية عند دخوله بهذا البريد (بكلمة المرور أو عبر Google)، وأي بريد آخر يُعامل كمتقدم. اختر «متقدم» لإلغاء صلاحية بريد.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleAssignRoleSubmit(e)} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="member-email-input">البريد الإلكتروني</Label>
                <Input
                  id="member-email-input"
                  type="email"
                  dir="ltr"
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  placeholder="hr@company.com"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-role-select">الدور الوظيفي</Label>
                <select
                  id="admin-role-select"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value as WorkspaceRole)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="hr_admin">{WORKSPACE_ROLE_META.hr_admin.shortLabel}</option>
                  <option value="system_admin">
                    {WORKSPACE_ROLE_META.system_admin.shortLabel}
                  </option>
                  <option value="candidate">{WORKSPACE_ROLE_META.candidate.shortLabel}</option>
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="member-initial-password">كلمة مرور مبدئية (اختياري)</Label>
                <Input
                  id="member-initial-password"
                  type="password"
                  dir="ltr"
                  value={initialPassword}
                  onChange={(e) => setInitialPassword(e.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                />
                <p className="text-xs text-muted-foreground">
                  تُنشئ حساب الموظف بهذه الكلمة (أو تستبدلها إن كان الحساب موجوداً) ليدخل بالبريد وكلمة المرور.
                </p>
              </div>
            </div>
            <Button type="submit" disabled={assigningRole || actorRole !== "system_admin"}>
              <ShieldCheck className="size-4" />
              {assigningRole ? "جارٍ التحديث..." : "حفظ صلاحية العضو"}
            </Button>
          </form>

          {members.length > 0 && (
            <div className="border-t pt-3 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">
                الأعضاء المصرّح لهم حالياً ({members.length.toLocaleString("ar")}):
              </p>
              <ul className="divide-y text-xs">
                {members.map((member) => (
                  <li
                    key={member.userId}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div className="min-w-0 flex-1 break-words">
                      <span className="font-semibold text-foreground">{member.fullName}</span>
                      <span className="ms-2 text-muted-foreground break-all" dir="ltr">
                        {member.email}
                      </span>
                    </div>
                    <Badge variant="outline">{WORKSPACE_ROLE_META[member.role].shortLabel}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {pendingMembers.length > 0 && (
            <div className="border-t pt-3 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">
                البريد الإلكتروني المعتمد للإدارة والـ HR ({pendingMembers.length.toLocaleString("ar")}):
              </p>
              <ul className="divide-y text-xs">
                {pendingMembers.map((pending) => (
                  <li
                    key={pending.email}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <span className="text-muted-foreground" dir="ltr">
                      {pending.email}
                    </span>
                    <Badge variant="secondary">
                      {WORKSPACE_ROLE_META[pending.role].shortLabel}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
