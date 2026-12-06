import { beforeEach, describe, expect, it } from "vitest";
import {
  COMPANY_PROFILE_STORAGE_KEY,
  DEFAULT_COMPANY_PROFILE,
  loadCompanyProfile,
  resetCompanyProfile,
  saveCompanyProfile,
} from "@/lib/company-profile";
import { buildPdfReportPayload } from "@/lib/pdf-report";
import { HIRING_POLICY_PRESETS } from "@/lib/hiring-policy";
import type { BatchCandidateResult } from "@/lib/analyze.functions";

const mockResults: BatchCandidateResult[] = [
  {
    id: "cand-1",
    candidateName: "عمر حسن",
    cv: "سيرة ذاتية تجريبية طويلة للمحاسب الأول عمر حسن تتجاوز ثلاثين حرفاً.",
    result: {
      match_score: 88,
      strengths: ["خبرة 6 سنوات في الإقفال الشهري"],
      gaps: ["لا توجد شهادة SOCPA"],
      interview_questions: ["كيف تدير الإقفال الشهري؟"],
      onboarding: {
        days_1_2: ["استلام الجهاز وتفعيل Oracle"],
        days_3_5: ["مرافقة زميل في الإقفال الشهري"],
      },
      policy_compliance: [
        {
          rule: "المؤهل العلمي: بكالوريوس محاسبة",
          status: "met",
          note: "يتوافق مع السيرة.",
        },
      ],
      criteria_breakdown: [],
    },
  },
  {
    id: "cand-2",
    candidateName: "سارة المنصور",
    cv: "سيرة ذاتية تجريبية للمرشحة سارة المنصور تتجاوز ثلاثين حرفاً.",
    result: {
      match_score: 54,
      strengths: ["إلمام بأساسيات Excel"],
      gaps: ["خبرة أقل من المطلوب"],
      interview_questions: ["ما خبرتك في المعايير المحاسبية؟"],
      onboarding: {
        days_1_2: ["غير مذكور في دليل العمل المرفق"],
        days_3_5: ["غير مذكور في دليل العمل المرفق"],
      },
      policy_compliance: [
        {
          rule: "شرط إلزامي: إجادة اللغة الإنجليزية",
          status: "missing",
          note: "المستوى مبتدئ.",
        },
      ],
      criteria_breakdown: [],
    },
  },
];

describe("company profile & PDF report payload", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("loads default company profile and persists updates in localStorage", () => {
    expect(loadCompanyProfile()).toEqual(DEFAULT_COMPANY_PROFILE);

    const saved = saveCompanyProfile({
      companyName: "شركة الأفق المالية",
      department: "الإدارة المالية",
      hiringManager: "أ. خالد الحربي",
      cityOrRef: "الرياض · #FIN-09",
      closingNotes: "اعتماد المرشح الأول للمقابلة النهائية.",
    });

    expect(window.localStorage.getItem(COMPANY_PROFILE_STORAGE_KEY)).not.toBeNull();
    expect(loadCompanyProfile()).toEqual(saved);

    expect(resetCompanyProfile()).toEqual(DEFAULT_COMPANY_PROFILE);
  });

  it("builds PDF payload with company details, hiring recommendations, and final candidate decisions", () => {
    const preset = HIRING_POLICY_PRESETS[0]!;
    const payload = buildPdfReportPayload({
      results: mockResults,
      jobTitle: "محاسب مالي أول",
      company: {
        companyName: "شركة الأفق المالية",
        department: "المالية والمحاسبة",
        hiringManager: "نورة السالم",
        cityOrRef: "الرياض",
        closingNotes: "يرجى استكمال المقابلات قبل نهاية الأسبوع.",
      },
      hiringPolicy: { ...preset.policy, activePresetId: preset.id },
      hrDecisions: {
        "cand-1": "approved",
        "cand-2": "rejected",
      },
      hrNotes: {
        "cand-1": "مرشح قوي ومطابق لسياسة الشركة.",
      },
    });

    expect(payload.company.companyName).toBe("شركة الأفق المالية");
    expect(payload.policyActive).toBe(true);
    expect(payload.stats).toEqual({
      total: 2,
      recommendedCount: 1,
      reviewCount: 0,
      rejectedCount: 1,
    });

    expect(payload.candidates[0]?.finalDecisionLabel).toBe("اعتماد للمقابلة");
    expect(payload.candidates[0]?.hrNote).toBe("مرشح قوي ومطابق لسياسة الشركة.");
    expect(payload.candidates[0]?.recommendation.primaryStrength).toContain("الإقفال الشهري");

    expect(payload.candidates[1]?.finalDecisionLabel).toBe("استبعاد مؤقت");
    expect(payload.candidates[1]?.autoDecisionTier).toBe("reject");
  });
});
