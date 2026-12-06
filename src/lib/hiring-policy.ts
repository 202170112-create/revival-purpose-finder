import { z } from "zod";

export const HIRING_POLICY_STORAGE_KEY = "nukhba_hiring_policy_v1";

export const hiringPolicySchema = z.object({
  education: z.string().trim().max(500).default(""),
  minYearsExperience: z.number().min(0).max(50).default(0),
  experienceField: z.string().trim().max(300).default(""),
  languages: z.array(z.string().trim().min(1).max(100)).max(15).default([]),
  mandatoryRules: z.array(z.string().trim().min(1).max(300)).max(15).default([]),
  customNotes: z.string().trim().max(3000).default(""),
  activePresetId: z.string().nullable().default(null),
});

export type HiringPolicy = z.infer<typeof hiringPolicySchema>;

export const DEFAULT_HIRING_POLICY: HiringPolicy = {
  education: "",
  minYearsExperience: 0,
  experienceField: "",
  languages: [],
  mandatoryRules: [],
  customNotes: "",
  activePresetId: null,
};

export type HiringPolicyPreset = {
  id: string;
  label: string;
  description: string;
  policy: Omit<HiringPolicy, "activePresetId">;
};

export const HIRING_POLICY_PRESETS: HiringPolicyPreset[] = [
  {
    id: "commercial-finance",
    label: "شركة تجارية / مالية",
    description: "بكالوريوس محاسبة أو مالية، خبرة سنتين فأكثر، إنجليزية جيدة، وإجادة Excel.",
    policy: {
      education: "بكالوريوس محاسبة أو مالية أو إدارة أعمال",
      minYearsExperience: 2,
      experienceField: "المحاسبة العامة والإقفال الشهري والتقارير المالية",
      languages: ["العربية بطلاقة", "الإنجليزية بمستوى جيد على الأقل"],
      mandatoryRules: [
        "إجادة برنامج Excel المتقدم وبرامج المحاسبة (SAP أو Oracle)",
        "استبعاد أو خفض التقييم بشدة إذا لم تتوفر اللغة الإنجليزية أو خبرة سنتين فأكثر",
      ],
      customNotes: "أولوية لمن عمل في شركات تجارية أو مكاتب مراجعة ولديه إلمام بمعايير IFRS.",
    },
  },
  {
    id: "tech-startup",
    label: "مؤسسة تقنية / ناشئة",
    description: "مهارات عملية ومشاريع فعلية، إنجليزية متقدمة، ومرونة وسرعة تعلم.",
    policy: {
      education: "مؤهل تقني أو ما يعادله من مشاريع عملية وشهادات تخصصية",
      minYearsExperience: 2,
      experienceField: "تطوير المنتجات الرقمية أو العمل في فرق تقنية متسارعة",
      languages: ["الإنجليزية بمستوى متقدم", "العربية للتواصل المهني"],
      mandatoryRules: [
        "توفر مهارات عملية ومشاريع فعلية منجزة",
        "استبعاد أو خفض التقييم بشدة إذا لم تتوفر اللغة الإنجليزية المتقدمة",
      ],
      customNotes: "نفضل المرشحين أصحاب المبادرة والمرونة وسرعة التعلم في بيئة الشركات الناشئة.",
    },
  },
  {
    id: "development-org",
    label: "منظمة / مؤسسة تنموية",
    description: "مؤهل جامعي مناسب، خبرة في التقارير والمتابعة، عربية قوية وإنجليزية مقبولة.",
    policy: {
      education: "مؤهل جامعي مناسب في الإدارة أو العلوم الاجتماعية أو التنمية",
      minYearsExperience: 3,
      experienceField: "إعداد التقارير الدورية والمتابعة والتقييم وإدارة البرامج",
      languages: ["العربية بمستوى قوي كتابة وتحدثاً", "الإنجليزية بمستوى مقبول على الأقل"],
      mandatoryRules: [
        "خبرة مثبتة في إعداد التقارير والمتابعة والتوثيق",
        "أولوية لمن عمل في مؤسسات كبرى أو منظمات تنموية",
      ],
      customNotes: "الالتزام بمعايير الحوكمة والتنسيق الفعّال مع الشركاء والفرق الميدانية.",
    },
  },
];

export function isCustomHiringPolicyActive(policy: HiringPolicy): boolean {
  return Boolean(
    policy.education.trim() ||
    policy.minYearsExperience > 0 ||
    policy.experienceField.trim() ||
    policy.languages.length > 0 ||
    policy.mandatoryRules.length > 0 ||
    policy.customNotes.trim(),
  );
}

export function countActivePolicyRules(policy: HiringPolicy): number {
  let count = 0;
  if (policy.education.trim()) count += 1;
  if (policy.minYearsExperience > 0 || policy.experienceField.trim()) count += 1;
  count += policy.languages.length;
  count += policy.mandatoryRules.length;
  if (policy.customNotes.trim()) count += 1;
  return count;
}

export function loadHiringPolicy(): HiringPolicy {
  if (typeof window === "undefined") {
    return DEFAULT_HIRING_POLICY;
  }
  try {
    const raw = window.localStorage.getItem(HIRING_POLICY_STORAGE_KEY);
    if (!raw) return DEFAULT_HIRING_POLICY;
    const parsed = hiringPolicySchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_HIRING_POLICY;
  } catch {
    return DEFAULT_HIRING_POLICY;
  }
}

export function saveHiringPolicy(policy: HiringPolicy): HiringPolicy {
  const valid = hiringPolicySchema.parse(policy);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(HIRING_POLICY_STORAGE_KEY, JSON.stringify(valid));
    } catch {
      // Ignore storage quota errors
    }
  }
  return valid;
}

export function resetHiringPolicy(): HiringPolicy {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(HIRING_POLICY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return DEFAULT_HIRING_POLICY;
}

export function formatHiringPolicyForPrompt(policy: HiringPolicy): string {
  if (!isCustomHiringPolicyActive(policy)) {
    return "(السياسة القياسية للوظيفة: لا توجد سياسة مخصصة للشركة؛ قيّم بناءً على متطلبات الوظيفة فقط.)";
  }

  const parts: string[] = [];
  if (policy.education.trim()) {
    parts.push(`- المؤهل العلمي / الشهادات المطلوبة: ${policy.education.trim()}`);
  }
  if (policy.minYearsExperience > 0 || policy.experienceField.trim()) {
    const years =
      policy.minYearsExperience > 0
        ? `الحد الأدنى ${policy.minYearsExperience} ${policy.minYearsExperience === 1 ? "سنة" : policy.minYearsExperience <= 10 ? "سنوات" : "سنة"}`
        : "خبرة عملية";
    const field = policy.experienceField.trim()
      ? ` في مجال (${policy.experienceField.trim()})`
      : "";
    parts.push(`- الخبرة المطلوبة: ${years}${field}`);
  }
  if (policy.languages.length > 0) {
    parts.push(`- اللغات المطلوبة ومستواها: ${policy.languages.join("، ")}`);
  }
  if (policy.mandatoryRules.length > 0) {
    parts.push(
      `- شروط إلزامية / خطوط حمراء:\n${policy.mandatoryRules.map((r) => `  * ${r}`).join("\n")}`,
    );
  }
  if (policy.customNotes.trim()) {
    parts.push(`- ملاحظات إضافية لسياسة الشركة: ${policy.customNotes.trim()}`);
  }
  return parts.join("\n");
}
