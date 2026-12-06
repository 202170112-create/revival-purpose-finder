import { describe, expect, it } from "vitest";
import { safeAuthDestination } from "@/lib/auth-navigation";
import { saveCandidateInputSchema } from "@/lib/records.functions";

describe("account and candidate rules", () => {
  it("only allows same-origin relative post-login destinations", () => {
    expect(safeAuthDestination("/records")).toBe("/records");
    expect(safeAuthDestination("https://example.com")).toBe("/records");
    expect(safeAuthDestination("//example.com")).toBe("/records");
  });

  it("requires a candidate name before saving a screening record", () => {
    const input = {
      candidateName: " ",
      title: "محاسب",
      requirements: "خبرة محاسبية",
      cv: "سيرة المرشح",
      handbook: "",
      result: {
        match_score: 80,
        strengths: [],
        gaps: [],
        interview_questions: [],
        onboarding: { days_1_2: [], days_3_5: [] },
      },
    };
    expect(saveCandidateInputSchema.safeParse(input).success).toBe(false);
    expect(saveCandidateInputSchema.safeParse({ ...input, candidateName: "عمر حسن" }).success).toBe(
      true,
    );
  });
});
