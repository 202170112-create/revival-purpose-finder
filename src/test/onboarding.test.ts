import { describe, expect, it } from "vitest";
import {
  DEFAULT_COMPANY_GUIDE,
  ONBOARDING_SYSTEM_PROMPT,
  findMatchingHandbookSections,
  onboardingChatInputSchema,
  parseHandbookSections,
} from "@/lib/onboarding";

describe("onboarding knowledge base", () => {
  it("includes the required company policies in SAR with zero USD references", () => {
    expect(DEFAULT_COMPANY_GUIDE).toContain("من الأحد إلى الخميس");
    expect(DEFAULT_COMPANY_GUIDE).toContain("8:30 صباحاً حتى 4:30 مساءً");
    expect(DEFAULT_COMPANY_GUIDE).toContain("21 يوماً");
    expect(DEFAULT_COMPANY_GUIDE).toContain("يوم 28");
    expect(DEFAULT_COMPANY_GUIDE).toContain("ريال سعودي");
    expect(DEFAULT_COMPANY_GUIDE).not.toContain("دولار");
    expect(DEFAULT_COMPANY_GUIDE).not.toContain("USD");
    expect(DEFAULT_COMPANY_GUIDE).toContain("Google Workspace");
  });

  it("parses numbered handbook sections and matches relevant sections for questions", () => {
    const sections = parseHandbookSections(DEFAULT_COMPANY_GUIDE);
    expect(sections.length).toBeGreaterThanOrEqual(5);
    expect(sections[0]?.number).toBe(1);
    expect(sections[2]?.number).toBe(3);

    const matched = findMatchingHandbookSections(
      DEFAULT_COMPANY_GUIDE,
      "متى موعد صرف الرواتب وما بدل التدريب؟",
    );
    expect(matched.length).toBeGreaterThanOrEqual(1);
    expect(matched[0]?.number).toBe(3);

    const missing = findMatchingHandbookSections(
      DEFAULT_COMPANY_GUIDE,
      "ما سياسة مواقف الطائرات الخاصة؟",
    );
    expect(missing).toHaveLength(0);
  });

  it("requires a polite HR fallback instead of invented answers", () => {
    expect(ONBOARDING_SYSTEM_PROMPT).toContain("اعتمد حصرياً");
    expect(ONBOARDING_SYSTEM_PROMPT).toContain("لا تخترع ولا تخمّن أي إجابة");
    expect(ONBOARDING_SYSTEM_PROMPT).toContain("hr@company.com");
  });

  it("rejects an empty company guide", () => {
    const result = onboardingChatInputSchema.safeParse({
      guide: " ",
      question: "ما ساعات العمل؟",
      history: [],
    });
    expect(result.success).toBe(false);
  });
});
