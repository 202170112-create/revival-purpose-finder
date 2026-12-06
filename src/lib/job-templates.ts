import { nanoid } from "nanoid";
import { z } from "zod";

export const JOB_TEMPLATES_STORAGE_KEY = "nukhba_job_templates_v1";

export const jobTemplateInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "أدخل مسمى وظيفياً واضحاً (حرفين على الأقل).")
    .max(200, "المسمى الوظيفي طويل جداً."),
  department: z.string().trim().max(120, "اسم القسم طويل جداً.").default(""),
  requirements: z
    .string()
    .trim()
    .min(10, "أدخل متطلبات الوظيفة (10 أحرف على الأقل).")
    .max(8000, "متطلبات الوظيفة تتجاوز الحد المسموح."),
  handbook: z.string().trim().max(12000, "مقتطف الدليل يتجاوز الحد المسموح.").default(""),
});

export type JobTemplateInput = z.infer<typeof jobTemplateInputSchema>;

export type JobTemplate = {
  id: string;
  title: string;
  department: string;
  requirements: string;
  handbook: string;
  updatedAt: string;
};

const storedTemplatesSchema = z.array(
  z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    department: z.string().default(""),
    requirements: z.string().min(1),
    handbook: z.string().default(""),
    updatedAt: z.string().min(1),
  }),
);

const LEGACY_STATIC_TIMESTAMP = "2026-11-01T09:00:00.000Z";

export const DEFAULT_JOB_TEMPLATES: JobTemplate[] = [
  {
    id: "tpl-senior-accountant",
    title: "محاسب مالي أول",
    department: "المالية والمحاسبة",
    requirements: `- بكالوريوس محاسبة أو مالية
- خبرة لا تقل عن 5 سنوات في المحاسبة العامة والإقفال الشهري
- إتقان برنامج SAP أو Oracle وExcel المتقدم
- معرفة بمعايير IFRS وضريبة القيمة المضافة
- شهادة SOCPA أو CMA ميزة إضافية
- مهارات تواصل وإعداد تقارير للإدارة`,
    handbook: `أسبوع التهيئة للموظفين الجدد — المالية والمحاسبة:
- اليوم الأول: استلام بطاقة العمل والجهاز من الموارد البشرية، تفعيل البريد الرسمي عبر Google Workspace والانضمام إلى Slack وNotion، ولقاء المدير المباشر.
- اليوم الثاني: جلسة تعريفية بسياسات الحضور والإجازات وقيم الشركة مع الموارد البشرية، وتفعيل حسابات Oracle Financials وبوابة الصلاحيات المالية.
- اليوم الثالث والرابع: التدريب العملي ومرافقة زميل من القسم في دورة الإقفال الشهري والتعرف على دليل الحسابات.
- اليوم الخامس: اجتماع مراجعة مع المدير المباشر لتحديد أهداف الشهر الأول وفترة التجربة (3 أشهر).
- يُمنع اعتماد أي قيد مالي قبل إكمال تدريب الصلاحيات المالية.`,
    updatedAt: "2026-11-29T09:15:00.000Z",
  },
  {
    id: "tpl-frontend-engineer",
    title: "مطور واجهات أمامية أول",
    department: "الهندسة والتقنية",
    requirements: `- بكالوريوس علوم حاسب أو خبرة عملية مكافئة
- خبرة لا تقل عن 4 سنوات في تطوير تطبيقات React وTypeScript
- إتقان Tailwind CSS وبناء واجهات متجاوبة تدعم RTL وإتاحة الوصول
- خبرة في إدارة الحالة وتكامل واجهات APIs والاختبارات الآلية
- مهارات مراجعة الشيفرة والعمل ضمن فرق متعددة التخصصات`,
    handbook: `أسبوع التهيئة للموظفين الجدد — الهندسة والتقنية:
- اليوم الأول: استلام بطاقة العمل والجهاز من الموارد البشرية، تفعيل البريد الرسمي عبر Google Workspace، والانضمام إلى GitHub وقنوات Slack وNotion ولقاء المدير المباشر.
- اليوم الثاني: جلسة تعريفية بسياسات الحضور والإجازات مع الموارد البشرية، ومراجعة دليل معمارية الواجهات ومعايير الجودة والاختبار.
- اليوم الثالث والرابع: التدريب العملي وتنفيذ مهمة برمجية أولى بمرافقة زميل من الفريق.
- اليوم الخامس: اجتماع مراجعة مع المدير المباشر لتحديد أهداف الشهر الأول وفترة التجربة (3 أشهر) وخطة السبرنت الأول.
- يُمنع نشر أي تعديل برمجي إلى بيئة الإنتاج قبل إكمال مراجعة الشيفرة وتدريب الصلاحيات.`,
    updatedAt: "2026-11-27T13:40:00.000Z",
  },
  {
    id: "tpl-hr-specialist",
    title: "أخصائي موارد بشرية وتوظيف",
    department: "الموارد البشرية",
    requirements: `- بكالوريوس موارد بشرية أو إدارة أعمال
- خبرة من 3 إلى 5 سنوات في الاستقطاب وإجراء المقابلات الأولية
- إلمام بأنظمة العمل المحلية وإعداد عقود التوظيف وبرامج التهيئة
- إتقان إدارة ملفات المرشحين والتنسيق مع مديري الإدارات
- مهارات تواصل عالية باللغتين العربية والإنجليزية`,
    handbook: `أسبوع التهيئة للموظفين الجدد — الموارد البشرية:
- اليوم الأول: استلام بطاقة العمل والجهاز، تفعيل البريد الرسمي عبر Google Workspace، والانضمام إلى Slack وNotion وبوابة التوظيف ولقاء المدير المباشر.
- اليوم الثاني: جلسة تعريفية بسياسات الحضور والإجازات وهيكلة الإدارات، ومراجعة سياسات الاستقطاب ونماذج تقييم المقابلات.
- اليوم الثالث والرابع: التدريب العملي وحضور جلسات فرز ومقابلات فعلية بمرافقة الفريق.
- اليوم الخامس: اجتماع مراجعة مع مدير الموارد البشرية لتحديد أهداف الشهر الأول وفترة التجربة (3 أشهر).
- يُمنع مشاركة بيانات المرشحين خارج الأنظمة المعتمدة أو قبل إكمال تدريب الخصوصية.`,
    updatedAt: "2026-11-24T10:20:00.000Z",
  },
];

export function loadJobTemplates(): JobTemplate[] {
  if (typeof window === "undefined") {
    return DEFAULT_JOB_TEMPLATES;
  }
  try {
    const raw = window.localStorage.getItem(JOB_TEMPLATES_STORAGE_KEY);
    if (raw === null) {
      return DEFAULT_JOB_TEMPLATES;
    }
    const parsed = storedTemplatesSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return DEFAULT_JOB_TEMPLATES;
    }
    const defaultById = new Map(DEFAULT_JOB_TEMPLATES.map((tpl) => [tpl.id, tpl]));
    let migrated = false;
    const upgraded = parsed.data.map((tpl) => {
      const latestDefault = defaultById.get(tpl.id);
      if (latestDefault && tpl.updatedAt === LEGACY_STATIC_TIMESTAMP) {
        migrated = true;
        return latestDefault;
      }
      return tpl;
    });
    if (migrated) {
      saveJobTemplates(upgraded);
    }
    return upgraded;
  } catch {
    return DEFAULT_JOB_TEMPLATES;
  }
}

export function saveJobTemplates(templates: JobTemplate[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(JOB_TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertJobTemplate(
  templates: JobTemplate[],
  input: JobTemplateInput,
  editingId?: string,
): { templates: JobTemplate[]; saved: JobTemplate } {
  const valid = jobTemplateInputSchema.parse(input);
  const now = new Date().toISOString();

  if (editingId) {
    const existing = templates.find((item) => item.id === editingId);
    if (existing) {
      const updated: JobTemplate = {
        ...existing,
        title: valid.title,
        department: valid.department,
        requirements: valid.requirements,
        handbook: valid.handbook,
        updatedAt: now,
      };
      const next = templates.map((item) => (item.id === editingId ? updated : item));
      saveJobTemplates(next);
      return { templates: next, saved: updated };
    }
  }

  const created: JobTemplate = {
    id: `tpl-${nanoid(8)}`,
    title: valid.title,
    department: valid.department,
    requirements: valid.requirements,
    handbook: valid.handbook,
    updatedAt: now,
  };
  const next = [created, ...templates];
  saveJobTemplates(next);
  return { templates: next, saved: created };
}

export function deleteJobTemplate(templates: JobTemplate[], id: string): JobTemplate[] {
  const next = templates.filter((item) => item.id !== id);
  saveJobTemplates(next);
  return next;
}

export function resetJobTemplates(): JobTemplate[] {
  saveJobTemplates(DEFAULT_JOB_TEMPLATES);
  return DEFAULT_JOB_TEMPLATES;
}
