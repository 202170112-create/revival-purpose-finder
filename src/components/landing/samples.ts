import { DEFAULT_JOB_TEMPLATES } from "@/lib/job-templates";
import type { QueuedCandidate, ScreeningFormState } from "./types";

export const SAMPLE: ScreeningFormState = {
  candidateName: "عمر حسن",
  title: DEFAULT_JOB_TEMPLATES[0]?.title ?? "محاسب مالي أول",
  requirements:
    DEFAULT_JOB_TEMPLATES[0]?.requirements ??
    `- بكالوريوس محاسبة أو مالية\n- خبرة لا تقل عن 5 سنوات في المحاسبة العامة والإقفال الشهري\n- إتقان برنامج SAP أو Oracle وExcel المتقدم\n- معرفة بمعايير IFRS وضريبة القيمة المضافة\n- شهادة SOCPA أو CMA ميزة إضافية\n- مهارات تواصل وإعداد تقارير للإدارة`,
  cv: `عمر حسن\nمحاسب | الرياض\n\nالخبرات:\n- محاسب عام، شركة الأفق التجارية (2019 - الآن): إعداد القيود اليومية، الإقفال الشهري، تسويات البنوك، إعداد إقرارات ضريبة القيمة المضافة.\n- محاسب مبتدئ، مكتب الدقة للمراجعة (2017 - 2019): المساعدة في أعمال المراجعة الخارجية للعملاء.\n\nالتعليم:\n- بكالوريوس محاسبة، جامعة الملك سعود، 2017\n\nالمهارات:\n- Oracle Financials، Excel متقدم (Pivot, Power Query)\n- معرفة جيدة بمعايير IFRS\n- اللغة الإنجليزية: جيد جداً`,
  handbook: DEFAULT_JOB_TEMPLATES[0]?.handbook ?? "",
};

export const SAMPLE_BATCH_CANDIDATES: QueuedCandidate[] = [
  {
    id: "sample-1",
    candidateName: "عمر حسن",
    cv: SAMPLE.cv,
  },
  {
    id: "sample-2",
    candidateName: "سارة المنصور",
    cv: `سارة المنصور\nأخصائية محاسبة | جدة\n\nالخبرات:\n- محاسبة مالية، مؤسسة النماء للتجارة (2022 - الآن): إدخال الفواتير، متابعة الموردين، إعداد تقارير المصروفات.\n\nالتعليم:\n- بكالوريوس إدارة أعمال، 2021\n\nالمهارات:\n- Excel، برامج محاسبية محلية\n- اللغة العربية: اللغة الأم\n- اللغة الإنجليزية: مبتدئ`,
  },
  {
    id: "sample-3",
    candidateName: "خالد العتيبي",
    cv: `خالد العتيبي\nمحاسب إداري | الدمام\n\nالخبرات:\n- محاسب تكاليف، شركة المدار الصناعية (2020 - الآن): إعداد قيود الإقفال الشهري، مطابقة الحسابات البنكية، تقارير ضريبة القيمة المضافة.\n\nالتعليم:\n- بكالوريوس مالية، 2019\n- شهادة CMA (الجزء الأول)\n\nالمهارات:\n- SAP، Excel المتقدم، معايير IFRS\n- اللغة الإنجليزية: جيد`,
  },
];

export function inferCandidateName(cvText: string, fallbackIndex: number): string {
  const firstLine = cvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length >= 2 && line.length <= 60);
  return firstLine || `مرشح ${fallbackIndex}`;
}
