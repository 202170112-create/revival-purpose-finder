import { describe, expect, it } from "vitest";
import {
  buildRecommendationSummary,
  formatCandidateReport,
  getAutoDecision,
  validateCandidateNameForSave,
  validateScreeningInputs,
} from "@/lib/cv-decision";
import type { AnalysisResult } from "@/lib/analyze.functions";

const baseResult: AnalysisResult = {
  match_score: 85,
  strengths: ["بكالوريوس محاسبة وخبرة 6 سنوات في الإقفال الشهري"],
  gaps: ["لم يظهر ذكر صريح لشهادة CMA"],
  interview_questions: ["صف تجربة الإقفال الشهري لديك؟"],
  onboarding: {
    days_1_2: ["اليوم الأول: استلام البطاقة والجهاز من الموارد البشرية"],
    days_3_5: ["غير مذكور في دليل العمل المرفق"],
  },
  policy_compliance: [],
  criteria_breakdown: [
    {
      criterion: "الخبرة في الإقفال الشهري",
      score: 90,
      status: "met",
      justification: "يمتلك خبرة 6 سنوات متصلة في الإقفال الشهري وإعداد التقارير.",
      evidence_quote: "خبرة 6 سنوات في الإقفال الشهري",
    },
  ],
};

describe("cv-decision helpers", () => {
  it("enforces non-empty fields and minimum 30-char length for requirements and CV", () => {
    const shortRes = validateScreeningInputs({
      title: "محاسب",
      requirements: "خبرة محاسبة",
      candidates: [{ id: "1", candidateName: "سالم", cv: "سيرة قصيرة" }],
      activeCvDraft: "سيرة قصيرة",
    });

    expect(shortRes.ok).toBe(false);
    if (!shortRes.ok) {
      expect(shortRes.fieldErrors.requirements).toContain("30");
      expect(shortRes.fieldErrors.cv).toContain("30");
    }

    const validRes = validateScreeningInputs({
      title: "محاسب مالي أول",
      requirements: "بكالوريوس محاسبة وخبرة لا تقل عن 5 سنوات في الإقفال الشهري وإعداد التقارير",
      candidates: [
        {
          id: "1",
          candidateName: "عمر حسن",
          cv: "بكالوريوس محاسبة جامعة الملك سعود وخبرة 6 سنوات في الإقفال الشهري",
        },
      ],
    });
    expect(validRes.ok).toBe(true);
  });

  it("validates candidate name before saving", () => {
    expect(validateCandidateNameForSave("")).toContain("اسم المرشح");
    expect(validateCandidateNameForSave("مرشح 1")).toContain("اسم المرشح");
    expect(validateCandidateNameForSave("أ")).toContain("حرفين");
    expect(validateCandidateNameForSave("عمر حسن")).toBeNull();
  });

  it("computes auto decision tiers accurately including critical mandatory policy failure", () => {
    expect(getAutoDecision(baseResult).tier).toBe("recommended");
    expect(getAutoDecision(baseResult).label).toBe("مُوصى به للمقابلة");

    expect(getAutoDecision({ ...baseResult, match_score: 68 }).tier).toBe("review");
    expect(getAutoDecision({ ...baseResult, match_score: 68 }).label).toBe(
      "مرشح محتمل - يحتاج تدقيق",
    );

    expect(getAutoDecision({ ...baseResult, match_score: 52 }).tier).toBe("reject");
    expect(getAutoDecision({ ...baseResult, match_score: 52 }).label).toBe(
      "غير مطابق للمتطلبات الأساسية",
    );

    const missingMandatory = getAutoDecision({
      ...baseResult,
      match_score: 88,
      policy_compliance: [
        {
          rule: "شرط إلزامي: إجادة اللغة الإنجليزية بمستوى متقدم",
          status: "missing",
          note: "لم يُذكر مستوى اللغة الإنجليزية في السيرة.",
        },
      ],
    });
    expect(missingMandatory.tier).toBe("reject");
    expect(missingMandatory.label).toBe("غير مطابق للمتطلبات الأساسية");
  });

  it("builds justified recommendation summary and formatted full report with criteria breakdown", () => {
    const summary = buildRecommendationSummary(baseResult, "approved");
    expect(summary.primaryStrength).toContain("بكالوريوس محاسبة");
    expect(summary.topGap).toContain("CMA");
    expect(summary.nextStep).toContain("مقابلة");

    const report = formatCandidateReport({
      candidateName: "عمر حسن",
      jobTitle: "محاسب مالي أول",
      result: baseResult,
      hrDecision: "approved",
    });

    expect(report).toContain("عمر حسن");
    expect(report).toContain("85%");
    expect(report).toContain("مُوصى به للمقابلة");
    expect(report).toContain("اعتماد للمقابلة");
    expect(report).toContain("تفصيل الدرجات حسب معايير الوظيفة");
    expect(report).toContain("غير مذكور في دليل العمل المرفق");
  });
});
