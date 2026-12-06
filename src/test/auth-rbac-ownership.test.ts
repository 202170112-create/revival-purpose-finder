import { beforeEach, describe, expect, it } from "vitest";
import { createMockJwt } from "@/integrations/supabase/mock";
import { DEFAULT_HIRING_POLICY } from "@/lib/hiring-policy";
import {
  assignMemberRoleServer,
  createPublicCaptchaChallenge,
  deleteApplicationServer,
  getAdminUsersAndStatusServer,
  getAppAdminBootstrapDone,
  getAuthenticatedWorkspaceSnapshot,
  getPublicJobPosting,
  markNotificationReadServer,
  resetSecurityDbForTests,
  revertPolicyVersionServer,
  submitCandidateCvServer,
  submitPublicApplicationServer,
  updateCompanyHandbookServer,
  updateCompanyHiringPolicyServer,
  updateUserRoleByIdServer,
  verifyAndReadPrivateResume,
  verifyBearerRequestUser,
  verifyPublicCaptchaChallenge,
  type AuthenticatedIdentity,
} from "@/test/helpers/security-store";
import { POLICY_EDIT_DENIED_MESSAGE } from "@/lib/workspace-auth";

const OWNER: AuthenticatedIdentity = {
  userId: "google-owner-1",
  email: "ebraheemadel@gmail.com",
  fullName: "إبراهيم عادل",
  avatarUrl: null,
};

const APPROVED_HR: AuthenticatedIdentity = {
  userId: "google-hr-approved",
  email: "mohammedf@gmail.com",
  fullName: "محمد الموارد البشرية",
  avatarUrl: null,
};

const VISITOR: AuthenticatedIdentity = {
  userId: "google-visitor-2",
  email: "visitor.outside@gmail.com",
  fullName: "زائر خارجي",
  avatarUrl: null,
};

const HIRING_MGR: AuthenticatedIdentity = {
  userId: "google-hm-3",
  email: "hm@nukhba.sa",
  fullName: "سلمان مدير التوظيف",
  avatarUrl: null,
};

const SECOND_CANDIDATE: AuthenticatedIdentity = {
  userId: "google-cand-2",
  email: "applicant2@gmail.com",
  fullName: "سارة المتقدمة",
  avatarUrl: null,
};

function solveArabicMathQuestion(question: string): string {
  const normalized = question
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  const match = normalized.match(/(\d+)\s*\+\s*(\d+)/);
  if (!match) throw new Error(`Unexpected captcha question: ${question}`);
  return String(Number(match[1]) + Number(match[2]));
}

describe("Nukhba authentication, email-based RBAC, candidate portal isolation, and company ownership", () => {
  beforeEach(() => {
    resetSecurityDbForTests();
  });

  it("grants system_admin and hr_admin exclusively to approved emails and classifies everyone else as candidate", async () => {
    // Even if an outside user logs in BEFORE the owner, they never bootstrap as admin
    const earlyVisitorSnap = await getAuthenticatedWorkspaceSnapshot(VISITOR);
    expect(earlyVisitorSnap.hasCompanyMembership).toBe(false);
    expect(earlyVisitorSnap.hasAssignedRole).toBe(false);
    expect(earlyVisitorSnap.roles).toEqual([]);
    expect(earlyVisitorSnap.role).toBe("candidate");
    expect(earlyVisitorSnap.activeCompany).toBeNull();
    expect(earlyVisitorSnap.companies).toHaveLength(0);
    expect(earlyVisitorSnap.applications).toHaveLength(0);
    expect(earlyVisitorSnap.notifications).toHaveLength(0);
    expect(earlyVisitorSnap.auditLogs).toHaveLength(0);

    // Approved Company Manager email receives system_admin
    const ownerSnap = await getAuthenticatedWorkspaceSnapshot(OWNER);
    expect(ownerSnap.hasCompanyMembership).toBe(true);
    expect(ownerSnap.hasAssignedRole).toBe(true);
    expect(ownerSnap.role).toBe("system_admin");
    expect(ownerSnap.activeCompany?.id).toBe("comp-nukhba");
    expect(ownerSnap.companies.length).toBeGreaterThanOrEqual(1);

    // Approved HR email receives hr_admin
    const hrSnap = await getAuthenticatedWorkspaceSnapshot(APPROVED_HR);
    expect(hrSnap.hasCompanyMembership).toBe(true);
    expect(hrSnap.hasAssignedRole).toBe(true);
    expect(hrSnap.role).toBe("hr_admin");
    expect(hrSnap.activeCompany?.id).toBe("comp-nukhba");

    // Candidate cannot edit company policies or handbook
    expect(() =>
      updateCompanyHandbookServer({
        identity: VISITOR,
        companyId: "comp-nukhba",
        handbook: "محاولة تعديل غير مصرح بها",
      }),
    ).toThrow();
  });

  it("restricts policy & handbook edits to hr_admin/system_admin and records/reverts policy_versions", async () => {
    await getAuthenticatedWorkspaceSnapshot(OWNER);
    assignMemberRoleServer({
      identity: OWNER,
      companyId: "comp-nukhba",
      targetEmail: HIRING_MGR.email,
      targetRole: "hiring_manager",
    });

    const hmSnap = await getAuthenticatedWorkspaceSnapshot(HIRING_MGR);
    expect(hmSnap.role).toBe("hiring_manager");
    expect(hmSnap.hasCompanyMembership).toBe(true);

    const hrSnap = await getAuthenticatedWorkspaceSnapshot(APPROVED_HR);
    expect(hrSnap.role).toBe("hr_admin");
    expect(hrSnap.hasCompanyMembership).toBe(true);

    // Hiring manager cannot edit handbook or hiring policies
    expect(() =>
      updateCompanyHandbookServer({
        identity: HIRING_MGR,
        companyId: "comp-nukhba",
        handbook: "تعديل مرفوض من مدير التوظيف",
      }),
    ).toThrow(POLICY_EDIT_DENIED_MESSAGE);

    expect(() =>
      updateCompanyHiringPolicyServer({
        identity: HIRING_MGR,
        companyId: "comp-nukhba",
        hiringPolicy: { ...DEFAULT_HIRING_POLICY, minYearsExperience: 10 },
      }),
    ).toThrow(POLICY_EDIT_DENIED_MESSAGE);

    // HR admin can edit handbook and create a tracked policy version
    const originalHandbook = hmSnap.activeCompany!.handbook;
    const edited = updateCompanyHandbookServer({
      identity: APPROVED_HR,
      companyId: "comp-nukhba",
      handbook: `${originalHandbook}\n\nالقسم 6: قاعدة إضافية من HR`,
      summary: "إضافة قاعدة الموارد البشرية",
    });
    expect(edited.version.changedByEmail).toBe(APPROVED_HR.email);
    expect(edited.version.previousContent).toBe(originalHandbook);

    // Hiring manager still cannot revert policy versions
    expect(() =>
      revertPolicyVersionServer({
        identity: HIRING_MGR,
        companyId: "comp-nukhba",
        versionId: edited.version.id,
      }),
    ).toThrow(POLICY_EDIT_DENIED_MESSAGE);

    // Owner/system_admin can revert back to previous content
    const reverted = revertPolicyVersionServer({
      identity: OWNER,
      companyId: "comp-nukhba",
      versionId: edited.version.id,
    });
    expect(reverted.handbook).toBe(originalHandbook);

    const ownerAfter = await getAuthenticatedWorkspaceSnapshot(OWNER);
    expect(ownerAfter.policyVersions.length).toBe(2);
    expect(ownerAfter.auditLogs.some((l) => l.action === "revert")).toBe(true);
  });

});
