import { describe, expect, it } from "vitest";
import { extractHandbookScenarios } from "@/lib/answer-simulator";

describe("handbook answer simulator", () => {
  it("warns clearly when handbook snippet is empty or too short", () => {
    const emptyRes = extractHandbookScenarios("   ");
    expect(emptyRes.ok).toBe(false);

    const shortRes = extractHandbookScenarios("ساعات العمل 8 ساعات");
    expect(shortRes.ok).toBe(false);
    if (!shortRes.ok) {
      expect(shortRes.reason).toContain("قصير");
    }
  });

  it("extracts grounded practical scenarios exclusively from handbook rules", () => {
    const handbook = `أسبوع التهيئة للموظفين الجدد:
- اليوم الأول: استلام البطاقة والجهاز من الموارد البشرية، جلسة تعريفية بقيم الشركة، لقاء المدير المباشر.
- اليوم الثاني: تفعيل حسابات الأنظمة (Oracle، البريد، بوابة الموظف)، قراءة سياسة الصلاحيات المالية.
- يُمنع اعتماد أي قيد مالي قبل إكمال تدريب الصلاحيات.`;

    const res = extractHandbookScenarios(handbook);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.scenarios.length).toBeGreaterThanOrEqual(2);
      const prohibitionScenario = res.scenarios.find((s) =>
        s.sourceExcerpt.includes("يُمنع اعتماد أي قيد مالي"),
      );
      expect(prohibitionScenario).toBeDefined();
      expect(prohibitionScenario?.question).toContain("اعتماد أي قيد مالي");
      expect(prohibitionScenario?.question).not.toContain("قبل إكمال تدريب الصلاحيات");
    }
  });
});
