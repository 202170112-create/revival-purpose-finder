import { beforeEach, describe, expect, it } from "vitest";
import {
  formatCandidatesAsCsv,
  formatRecordsAsTextReport,
  formatSideBySideComparisonCsv,
} from "@/lib/records-export";
import {
  buildVaultCandidateRecord,
  ENCRYPTED_VAULT_STORAGE_KEY,
  getVaultStatusSummary,
  PREVIEW_DEFAULT_PASSCODE,
  saveEncryptedRecordsDelta,
  unlockEncryptedVault,
  updateVaultPasscode,
  type VaultSimulatorRecord,
} from "@/lib/records-vault";

describe("Encrypted records vault & export formatters", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("encrypts sealed records while locked and prevents plaintext leakage in localStorage", async () => {
    const candidate = buildVaultCandidateRecord({
      id: "cand-1",
      candidateName: "سارة الأحمد",
      jobTitle: "محاسب مالي أول",
      result: {
        match_score: 91,
        strengths: ["خبرة 6 سنوات في المحاسبة والتدقيق المالي"],
        gaps: ["لا توجد فجوات جوهرية"],
        interview_questions: ["صف تجربة إعداد القوائم المالية الختامية"],
        onboarding: {
          days_1_2: ["تفعيل حساب نظام ERP"],
          days_3_5: ["مراجعة القيود الختامية"],
        },
        policy_compliance: [
          {
            rule: "المؤهل العلمي: بكالوريوس محاسبة",
            status: "met",
            note: "حاصلة على بكالوريوس محاسبة",
          },
        ],
        criteria_breakdown: [],
      },
      hrDecision: "approved",
      hrNote: "مرشحة ممتازة للمقابلة النهائية",
    });

    const simulatorEval: VaultSimulatorRecord = {
      id: "sim-1",
      candidateName: "سارة الأحمد",
      jobTitle: "محاسب مالي أول",
      scenarioTitle: "موقف تسوية العهدة",
      scenarioQuestion: "كيف تتصرفين عند اكتشاف فرق في عهدة المصروفات؟",
      candidateAnswer: "توثيق الفاتورة وإبلاغ المدير المالي مباشرة.",
      score: 94,
      status: "مطابق للدليل",
      correctiveGuidance: "إجابة متوافقة مع السياسة المالية.",
      evaluatedAt: "2026-12-01T10:00:00.000Z",
    };

    const lockedResult = await saveEncryptedRecordsDelta(
      { candidates: [candidate], simulatorEvaluations: [simulatorEval] },
      null,
    );
    expect(lockedResult).toBeNull();

    const rawStored = window.localStorage.getItem(ENCRYPTED_VAULT_STORAGE_KEY);
    expect(rawStored).toBeTruthy();
    expect(rawStored).not.toContain("سارة الأحمد");
    expect(rawStored).not.toContain("محاسب مالي أول");
    expect(rawStored).not.toContain("مرشحة ممتازة");
    expect(rawStored).not.toContain("توثيق الفاتورة");

    const statusBeforeUnlock = getVaultStatusSummary();
    expect(statusBeforeUnlock.initialized).toBe(true);
    expect(statusBeforeUnlock.pendingCount).toBe(1);
    expect(statusBeforeUnlock.hasEncryptedData).toBe(true);

    const wrongUnlock = await unlockEncryptedVault("hr", "wrong-pass");
    expect(wrongUnlock.ok).toBe(false);

    const okUnlock = await unlockEncryptedVault("hr", PREVIEW_DEFAULT_PASSCODE);
    expect(okUnlock.ok).toBe(true);
    if (!okUnlock.ok) return;

    expect(okUnlock.session.role).toBe("hr");
    expect(okUnlock.session.payload.candidates).toHaveLength(1);
    expect(okUnlock.session.payload.candidates[0]?.candidateName).toBe("سارة الأحمد");
    expect(okUnlock.session.payload.simulatorEvaluations).toHaveLength(1);

    const rawAfterUnlock = window.localStorage.getItem(ENCRYPTED_VAULT_STORAGE_KEY);
    expect(rawAfterUnlock).not.toContain("سارة الأحمد");
    expect(getVaultStatusSummary().pendingCount).toBe(0);
  });

  it("updates role passcode securely and rejects the old passcode afterward", async () => {
    await unlockEncryptedVault("owner", PREVIEW_DEFAULT_PASSCODE);

    const updateRes = await updateVaultPasscode({
      role: "owner",
      currentPasscode: PREVIEW_DEFAULT_PASSCODE,
      newPasscode: "Nukhba#2027",
      applyToBothRoles: false,
    });
    expect(updateRes.ok).toBe(true);

    const status = getVaultStatusSummary();
    expect(status.roleDefaults.owner).toBe(false);
    expect(status.roleDefaults.hr).toBe(true);

    const oldAttempt = await unlockEncryptedVault("owner", PREVIEW_DEFAULT_PASSCODE);
    expect(oldAttempt.ok).toBe(false);

    const newAttempt = await unlockEncryptedVault("owner", "Nukhba#2027");
    expect(newAttempt.ok).toBe(true);

    const hrStillDefault = await unlockEncryptedVault("hr", PREVIEW_DEFAULT_PASSCODE);
    expect(hrStillDefault.ok).toBe(true);
  });

  it("formats Arabic TXT archive and UTF-8 BOM CSV with formula neutralization", () => {
    const c1 = buildVaultCandidateRecord({
      id: "cand-csv",
      candidateName: "=CMD('calc')",
      jobTitle: "مدير عمليات",
      result: {
        match_score: 78,
        strengths: ["قيادة فرق العمليات"],
        gaps: ["تطوير تقارير الأداء"],
        interview_questions: [],
        onboarding: { days_1_2: [], days_3_5: [] },
        policy_compliance: [],
        criteria_breakdown: [],
      },
      hrDecision: "review",
      hrNote: "+ملاحظة بحاجة لمراجعة",
      savedAt: "2026-12-01T12:00:00.000Z",
    });

    const txt = formatRecordsAsTextReport({
      role: "owner",
      exportedAt: "2026-12-01T14:00:00.000Z",
      candidates: [c1],
      simulatorEvaluations: [],
    });
    expect(txt).toContain("الدور المصرّح له بالتصدير: صاحب الشركة");
    expect(txt).toContain("مدير عمليات");
    expect(txt).toContain("نسبة التطابق: 78%");

    const csv = formatCandidatesAsCsv([c1]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("\"'=CMD('calc')\"");
    expect(csv).toContain('"\'+ملاحظة بحاجة لمراجعة"');
    expect(csv).toContain("اسم المرشح");

    const sideCsv = formatSideBySideComparisonCsv({
      jobTitle: "مدير عمليات",
      candidates: [
        {
          candidateName: "خالد",
          autoDecisionLabel: "مُوصى به للمقابلة",
          hrDecision: "approved",
          result: {
            match_score: 88,
            strengths: ["قيادة فرق العمليات"],
            gaps: ["لا يوجد"],
            interview_questions: ["كيف تقيس KPIs؟"],
            policy_compliance: [],
            criteria_breakdown: [
              {
                criterion: "قيادة العمليات",
                score: 90,
                status: "met",
                justification: "خبرة قيادية مباشرة",
                evidence_quote: "قاد فريقاً من 15 موظفاً",
              },
            ],
          },
        },
      ],
    });
    expect(sideCsv.startsWith("\uFEFF")).toBe(true);
    expect(sideCsv).toContain("معيار: قيادة العمليات");
    expect(sideCsv).toContain("خالد");
  });
});
