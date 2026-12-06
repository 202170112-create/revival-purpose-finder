export type WorkspaceRole = "system_admin" | "hr_admin" | "hiring_manager" | "candidate" | "viewer";

export type WorkspaceModuleId =
  "cv" | "simulator" | "records" | "onboarding" | "jobs" | "notifications" | "companies";

export type WorkspaceAction =
  | "run_analysis"
  | "compare_candidates"
  | "set_hr_decision"
  | "export_report"
  | "view_records"
  | "delete_records"
  | "manage_retention"
  | "view_audit_log"
  | "edit_handbook"
  | "edit_policies"
  | "revert_policies"
  | "manage_jobs"
  | "delete_jobs"
  | "view_applications"
  | "manage_onboarding_tasks"
  | "manage_companies"
  | "manage_members";

export const WORKSPACE_ROLE_META: Record<
  WorkspaceRole,
  {
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  system_admin: {
    label: "مدير الشركة / مدير النظام (System Admin)",
    shortLabel: "مدير الشركة",
    description:
      "صلاحيات كاملة لإدارة الشركة، السياسات، قوالب الوظائف، الإشعارات، الأعضاء، وخزنة السجلات.",
  },
  hr_admin: {
    label: "مسؤول الموارد البشرية (HR Admin)",
    shortLabel: "موظف HR",
    description:
      "فرز السير، تعديل السياسات ودليل الشركة، إدارة قوالب الوظائف، واستعراض السير الذاتية في خزنة السجلات.",
  },
  hiring_manager: {
    label: "مدير التوظيف (Hiring Manager)",
    shortLabel: "مدير التوظيف",
    description: "مراجعة المتقدمين والسير، فرز ومقارنة المرشحين، ومتابعة تأهيل الأسبوع الأول.",
  },
  candidate: {
    label: "متقدم لوظيفة (Candidate)",
    shortLabel: "متقدم",
    description:
      "واجهة رفع السيرة الذاتية والتقديم على وظائف الشركة فقط دون الوصول إلى لوحة التحكم أو السجلات.",
  },
  viewer: {
    label: "متقدم / وصول محدود (Viewer)",
    shortLabel: "متقدم",
    description: "وصول مقتصر على رفع السيرة الذاتية دون صلاحية للوصول إلى لوحة الإدارة أو السجلات.",
  },
};

const ROLE_MODULES: Record<WorkspaceRole, ReadonlySet<WorkspaceModuleId>> = {
  system_admin: new Set([
    "cv",
    "simulator",
    "records",
    "onboarding",
    "jobs",
    "notifications",
    "companies",
  ]),
  hr_admin: new Set(["cv", "simulator", "records", "onboarding", "jobs", "notifications"]),
  hiring_manager: new Set(["cv", "simulator", "onboarding", "notifications"]),
  candidate: new Set([]),
  viewer: new Set([]),
};

const ROLE_ACTIONS: Record<WorkspaceRole, ReadonlySet<WorkspaceAction>> = {
  system_admin: new Set([
    "run_analysis",
    "compare_candidates",
    "set_hr_decision",
    "export_report",
    "view_records",
    "delete_records",
    "manage_retention",
    "view_audit_log",
    "edit_handbook",
    "edit_policies",
    "revert_policies",
    "manage_jobs",
    "delete_jobs",
    "view_applications",
    "manage_onboarding_tasks",
    "manage_companies",
    "manage_members",
  ]),
  hr_admin: new Set([
    "run_analysis",
    "compare_candidates",
    "set_hr_decision",
    "export_report",
    "view_records",
    "delete_records",
    "manage_retention",
    "view_audit_log",
    "edit_handbook",
    "edit_policies",
    "revert_policies",
    "manage_jobs",
    "delete_jobs",
    "view_applications",
    "manage_onboarding_tasks",
  ]),
  hiring_manager: new Set([
    "run_analysis",
    "compare_candidates",
    "set_hr_decision",
    "export_report",
    "view_applications",
    "manage_onboarding_tasks",
  ]),
  candidate: new Set([]),
  viewer: new Set([]),
};

export const POLICY_EDIT_DENIED_MESSAGE = "ليس لديك صلاحية لتعديل السياسات";

export function isAdminOrHrRole(role: WorkspaceRole | null | undefined): boolean {
  return role === "system_admin" || role === "hr_admin";
}

export function isStaffRole(role: WorkspaceRole | null | undefined): boolean {
  return role === "system_admin" || role === "hr_admin" || role === "hiring_manager";
}

export function canAccessModule(role: WorkspaceRole | null, moduleId: WorkspaceModuleId): boolean {
  if (!role) return false;
  return ROLE_MODULES[role].has(moduleId);
}

export function canPerformAction(role: WorkspaceRole | null, action: WorkspaceAction): boolean {
  if (!role) return false;
  return ROLE_ACTIONS[role].has(action);
}

export function getPermittedModules(role: WorkspaceRole): WorkspaceModuleId[] {
  return Array.from(ROLE_MODULES[role]);
}
