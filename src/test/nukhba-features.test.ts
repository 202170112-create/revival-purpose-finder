import { beforeEach, describe, expect, it } from "vitest";
import { redactCandidatePiiForModel } from "@/lib/pii-redaction";
import {
  canAccessModule,
  canPerformAction,
  POLICY_EDIT_DENIED_MESSAGE,
} from "@/lib/workspace-auth";
import {
  createCompanyWorkspace,
  DEFAULT_COMPANIES,
  deleteCompanyWorkspace,
  loadCompanies,
} from "@/lib/companies";
import {
  appendAuditLog,
  loadAuditLogs,
  partitionExpiredCandidates,
} from "@/lib/privacy-governance";
import {
  getChecklistProgress,
  parseWeek1DaysFromHandbook,
  type Week1Task,
} from "@/lib/onboarding-checklist";
import { appendSimulatorHistory, getEmployeeScoreSummary } from "@/lib/simulator-history";
import { buildVaultCandidateRecord } from "@/lib/records-vault";

describe("Nukhba upgraded platform modules", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("strips candidate name, photos, gender, age, and marital status from CV text before model call", () => {
    const rawCv = `الاسم: سارة المنصور
الصورة الشخصية: https://example.com/photo.jpg
![avatar](data:image/png;base64,AAAABBBBCCCC)
الجنس: أنثى
العمر: 29 سنة
الحالة الاجتماعية: متزوجة
الخبرة: 6 سنوات في المحاسبة المالية وإعداد القوائم المالية عبر Oracle Financials.`;

    const res = redactCandidatePiiForModel({
      cvText: rawCv,
      candidateName: "سارة المنصور",
    });

    expect(res.sanitizedText).not.toContain("سارة المنصور");
    expect(res.sanitizedText).not.toContain("AAAABBBBCCCC");
    expect(res.sanitizedText).not.toContain("أنثى");
    expect(res.sanitizedText).not.toContain("29 سنة");
    expect(res.sanitizedText).not.toContain("متزوجة");
    expect(res.sanitizedText).toContain("6 سنوات في المحاسبة المالية");
    expect(res.removedCategories.length).toBeGreaterThanOrEqual(4);
  });

  it("enforces role-based access control across system_admin, hr_admin, hiring_manager, and viewer", () => {
    expect(POLICY_EDIT_DENIED_MESSAGE).toBe("ليس لديك صلاحية لتعديل السياسات");

    expect(canAccessModule("viewer", "cv")).toBe(false);
    expect(canAccessModule("viewer", "records")).toBe(false);
    expect(canAccessModule("viewer", "jobs")).toBe(false);
    expect(canAccessModule("viewer", "notifications")).toBe(false);
    expect(canAccessModule("viewer", "companies")).toBe(false);

    expect(canAccessModule("hiring_manager", "records")).toBe(false);
    expect(canAccessModule("hiring_manager", "companies")).toBe(false);
    expect(canAccessModule("hiring_manager", "cv")).toBe(true);
    expect(canAccessModule("hiring_manager", "notifications")).toBe(true);
    expect(canAccessModule("hr_admin", "records")).toBe(true);
    expect(canAccessModule("hr_admin", "notifications")).toBe(true);
    expect(canAccessModule("hr_admin", "companies")).toBe(false);
    expect(canAccessModule("system_admin", "companies")).toBe(true);

    expect(canPerformAction("viewer", "edit_policies")).toBe(false);
    expect(canPerformAction("hiring_manager", "edit_policies")).toBe(false);
    expect(canPerformAction("hiring_manager", "edit_handbook")).toBe(false);
    expect(canPerformAction("hiring_manager", "delete_records")).toBe(false);
    expect(canPerformAction("hiring_manager", "view_applications")).toBe(true);

    expect(canPerformAction("hr_admin", "edit_policies")).toBe(true);
    expect(canPerformAction("hr_admin", "edit_handbook")).toBe(true);
    expect(canPerformAction("hr_admin", "revert_policies")).toBe(true);
    expect(canPerformAction("hr_admin", "delete_records")).toBe(true);
    expect(canPerformAction("hr_admin", "manage_companies")).toBe(false);

    expect(canPerformAction("system_admin", "manage_companies")).toBe(true);
    expect(canPerformAction("system_admin", "manage_members")).toBe(true);
  });

  it("supports multiple companies with independent SAR handbooks and safe create/delete", () => {
    const companies = loadCompanies();
    expect(companies.length).toBeGreaterThanOrEqual(DEFAULT_COMPANIES.length);
    for (const company of companies) {
      expect(company.handbook).toContain("ريال سعودي");
      expect(company.handbook).not.toContain("دولار");
    }

    const { companies: afterCreate, created } = createCompanyWorkspace(companies, {
      companyName: "شركة المدار الذكي",
      department: "التقنية",
      cityOrRef: "الدمام",
    });
    expect(afterCreate.some((c) => c.id === created.id)).toBe(true);

    const { companies: afterDelete } = deleteCompanyWorkspace(afterCreate, created.id);
    expect(afterDelete.some((c) => c.id === created.id)).toBe(false);
  });

  it("partitions expired candidate records by retentionDays and records audit log entries", () => {
    const oldCandidate = buildVaultCandidateRecord({
      id: "old-1",
      candidateName: "مرشح قديم",
      jobTitle: "محاسب",
      savedAt: "2026-01-01T00:00:00.000Z",
      result: {
        match_score: 70,
        strengths: [],
        gaps: [],
        interview_questions: [],
        onboarding: { days_1_2: [], days_3_5: [] },
        policy_compliance: [],
        criteria_breakdown: [],
      },
    });
    const freshCandidate = buildVaultCandidateRecord({
      id: "new-1",
      candidateName: "مرشح حديث",
      jobTitle: "محاسب",
      savedAt: "2026-11-25T00:00:00.000Z",
      result: {
        match_score: 85,
        strengths: [],
        gaps: [],
        interview_questions: [],
        onboarding: { days_1_2: [], days_3_5: [] },
        policy_compliance: [],
        criteria_breakdown: [],
      },
    });

    const nowMs = new Date("2026-12-03T00:00:00.000Z").getTime();
    const { active, expiredCount } = partitionExpiredCandidates(
      [oldCandidate, freshCandidate],
      90,
      nowMs,
    );
    expect(expiredCount).toBe(1);
    expect(active).toHaveLength(1);
    expect(active[0]?.id).toBe("new-1");

    appendAuditLog({
      actorName: "سارة العبدالله",
      actorRoleLabel: "مسؤول HR",
      companyId: "comp-nukhba",
      action: "delete",
      targetLabel: "مرشح قديم",
      details: "حذف سجل منتهي الصلاحية",
    });
    const logs = loadAuditLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0]?.action).toBe("delete");
  });

  it("builds a 5-day Week 1 onboarding checklist and computes progress accurately", () => {
    const tasks = parseWeek1DaysFromHandbook("");
    const days = new Set(tasks.map((t) => t.day));
    expect(days).toEqual(new Set([1, 2, 3, 4, 5]));

    const updated: Week1Task[] = tasks.map((task, idx) => ({
      ...task,
      status: idx < 2 ? "done" : idx === 2 ? "in_progress" : "pending",
    }));
    const progress = getChecklistProgress(updated);
    expect(progress.done).toBe(2);
    expect(progress.inProgress).toBe(1);
    expect(progress.pending).toBe(tasks.length - 3);
    expect(progress.percent).toBe(Math.round((2 / tasks.length) * 100));
  });

  it("tracks per-employee onboarding simulator history and score progression", () => {
    appendSimulatorHistory({
      companyId: "comp-nukhba",
      employeeName: "عمر حسن",
      jobTitle: "محاسب مالي أول",
      scenarioTitle: "تسوية العهدة",
      scenarioQuestion: "كيف تتصرف عند فرق في العهدة؟",
      evaluation: {
        score: 70,
        status: "مطابق جزئياً",
        correct_points: ["توثيق الفاتورة"],
        missing_or_conflicting: ["إبلاغ المدير المالي"],
        corrective_guidance: "أبلغ المدير المالي مباشرة.",
      },
    });
    const entries = appendSimulatorHistory({
      companyId: "comp-nukhba",
      employeeName: "عمر حسن",
      jobTitle: "محاسب مالي أول",
      scenarioTitle: "ضوابط الصلاحيات",
      scenarioQuestion: "هل تعتمد القيد قبل التدريب؟",
      evaluation: {
        score: 95,
        status: "مطابق للدليل",
        correct_points: ["الانتظار حتى إكمال التدريب"],
        missing_or_conflicting: [],
        corrective_guidance: "إجابة دقيقة ومطابقة.",
      },
    });

    const summary = getEmployeeScoreSummary(entries);
    expect(summary.attempts).toBe(2);
    expect(summary.averageScore).toBe(83);
    expect(summary.latestScore).toBe(95);
    expect(summary.deltaFromPrevious).toBe(25);
  });
});
