import { beforeEach, describe, expect, it } from "vitest";
import { applyHiringPolicyToAnalysis, type AnalysisResult } from "@/lib/analyze.functions";
import { getAutoDecision } from "@/lib/cv-decision";
import {
  DEFAULT_HIRING_POLICY,
  HIRING_POLICY_PRESETS,
  HIRING_POLICY_STORAGE_KEY,
  countActivePolicyRules,
  formatHiringPolicyForPrompt,
  isCustomHiringPolicyActive,
  loadHiringPolicy,
  resetHiringPolicy,
  saveHiringPolicy,
} from "@/lib/hiring-policy";

describe("hiring policy module", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to inactive policy when storage is empty", () => {
    const policy = loadHiringPolicy();
    expect(policy).toEqual(DEFAULT_HIRING_POLICY);
    expect(isCustomHiringPolicyActive(policy)).toBe(false);
    expect(countActivePolicyRules(policy)).toBe(0);
  });

  it("saves, loads, formats, and resets custom hiring policy", () => {
    const preset = HIRING_POLICY_PRESETS[0]!;
    const saved = saveHiringPolicy({
      ...preset.policy,
      activePresetId: preset.id,
    });

    expect(isCustomHiringPolicyActive(saved)).toBe(true);
    expect(countActivePolicyRules(saved)).toBeGreaterThan(2);
    expect(window.localStorage.getItem(HIRING_POLICY_STORAGE_KEY)).not.toBeNull();
    expect(loadHiringPolicy()).toEqual(saved);

    const promptText = formatHiringPolicyForPrompt(saved);
    expect(promptText).toContain(preset.policy.education);
    expect(promptText).toContain("شروط إلزامية");

    const afterReset = resetHiringPolicy();
    expect(afterReset).toEqual(DEFAULT_HIRING_POLICY);
    expect(loadHiringPolicy()).toEqual(DEFAULT_HIRING_POLICY);
  });

  it("enforces mandatory red lines and lowers match score and recommendation decision", () => {
    const strictPolicy = {
      ...HIRING_POLICY_PRESETS[0]!.policy,
      activePresetId: HIRING_POLICY_PRESETS[0]!.id,
    };
    const optimisticResult: AnalysisResult = {
      match_score: 88,
      strengths: ["خبرة محاسبية في الفواتير"],
      gaps: [],
      interview_questions: ["سؤال 1", "سؤال 2", "سؤال 3"],
      onboarding: { days_1_2: ["بند"], days_3_5: ["بند"] },
      policy_compliance: [],
      criteria_breakdown: [],
    };

    const weakCv = "سارة المنصور\nبكالوريوس إدارة أعمال\nخبرة سنة واحدة في إدخال الفواتير.";
    const calibratedFail = applyHiringPolicyToAnalysis(optimisticResult, strictPolicy, weakCv);

    expect(calibratedFail.match_score).toBeLessThanOrEqual(45);
    expect(getAutoDecision(calibratedFail).tier).toBe("reject");

    const strongCv =
      "عمر حسن\nبكالوريوس محاسبة\nخبرة ٥ سنوات في المحاسبة والإقفال الشهري، إتقان Excel المتقدم وOracle.\nاللغة الإنجليزية: ممتاز";
    const calibratedPass = applyHiringPolicyToAnalysis(optimisticResult, strictPolicy, strongCv);

    expect(calibratedPass.match_score).toBeGreaterThanOrEqual(80);
    expect(getAutoDecision(calibratedPass).tier).toBe("recommended");
  });
});
