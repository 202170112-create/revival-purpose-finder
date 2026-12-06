import { nanoid } from "nanoid";
import { z } from "zod";
import {
  companyProfileSchema,
  DEFAULT_COMPANY_PROFILE,
  type CompanyProfile,
} from "@/lib/company-profile";
import { DEFAULT_HIRING_POLICY, hiringPolicySchema, type HiringPolicy } from "@/lib/hiring-policy";
import { DEFAULT_JOB_TEMPLATES, type JobTemplate } from "@/lib/job-templates";
import { DEFAULT_COMPANY_GUIDE } from "@/lib/onboarding";

export const COMPANIES_STORAGE_KEY = "nukhba_companies_v1";
export const ACTIVE_COMPANY_ID_KEY = "nukhba_active_company_id_v1";

const jobTemplateSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  department: z.string().default(""),
  requirements: z.string().min(1),
  handbook: z.string().default(""),
  updatedAt: z.string().min(1),
});

export const companyWorkspaceSchema = z.object({
  id: z.string().min(1),
  profile: companyProfileSchema,
  handbook: z.string().min(1).max(20000),
  jobTemplates: z.array(jobTemplateSchema),
  hiringPolicy: hiringPolicySchema,
  updatedAt: z.string().min(1),
});

export type CompanyWorkspace = z.infer<typeof companyWorkspaceSchema>;

export const HORIZON_COMPANY_GUIDE = `القسم 1: ساعات العمل والحضور:
- أيام العمل من الأحد إلى الخميس، من 9:00 صباحاً حتى 5:00 مساءً.
- يُتاح العمل المرن والعمل عن بُعد يومي الإثنين والخميس بموافقة مدير الفريق.

القسم 2: الإجازات والغياب:
- الإجازة السنوية 24 يوماً مدفوعة الأجر بعد اجتياز فترة التجربة (3 أشهر).
- تُقدّم طلبات الإجازة عبر بوابة الموظفين قبل الموعد بـ 5 أيام عمل على الأقل.

القسم 3: الرواتب والمزايا بالريال السعودي:
- تُصرف الرواتب يوم 27 من كل شهر ميلادي بالريال السعودي.
- يشمل الراتب بدل سكن 25% وبدل مواصلات شهري 1,200 ريال سعودي.
- بدل التطوير التقني والشهادات المهنية 3,500 ريال سعودي سنوياً، بالإضافة إلى مكافأة أداء ربع سنوية تصل إلى 5,000 ريال سعودي.

القسم 4: الأدوات والأنظمة التقنية:
- البريد والتعاون عبر Microsoft 365، وإدارة المشاريع عبر Jira وLinear، والمستودعات عبر GitLab.
- نظام سلاسل الإمداد والعمليات اللوجستية عبر SAP S/4HANA.

القسم 5: خطوات الأسبوع الأول وضوابط الصلاحيات:
- اليوم الأول: استلام الحاسب المحمول وبطاقة الدخول، تفعيل البريد وJira وGitLab، ولقاء تعريفي مع مدير الإدارة.
- اليوم الثاني: ورشة سياسات الأمن السيبراني وحماية البيانات، واستعراض معمارية الأنظمة والخدمات السحابية.
- اليوم الثالث: مرافقة زميل من الفريق ومراجعة تذاكر العمل الفعلية وبيئة الاختبار.
- اليوم الرابع: تنفيذ مهمة تجريبية متكاملة في بيئة التطوير وإجراء مراجعة الكود أو خطة الإمداد.
- اليوم الخامس: جلسة تقييم الأسبوع الأول مع مدير التوظيف واعتماد أهداف الشهر الأول.
- ضابط الصلاحيات: يُمنع منح صلاحيات بيئة الإنتاج أو تعديل إعدادات العملاء قبل اجتياز اختبار الأمن الداخلي.`;

const HORIZON_JOB_TEMPLATES: JobTemplate[] = [
  {
    id: "tpl-horizon-backend",
    title: "مهندس برمجيات خلفية (Backend)",
    department: "الهندسة والمنصات السحابية",
    requirements: `- بكالوريوس علوم حاسب أو هندسة برمجيات
- خبرة لا تقل عن 4 سنوات في Node.js وTypeScript وPostgreSQL
- خبرة في تصميم واجهات REST وGraphQL وإدارة الأنظمة الموزعة
- إتقان اختبارات التكامل والعمل ضمن فرق Agile وGitLab CI/CD
- اللغة الإنجليزية بمستوى جيد جداً على الأقل`,
    handbook: `أسبوع التهيئة للموظفين الجدد — الهندسة والمنصات السحابية:
- اليوم الأول: استلام الحاسب المحمول وبطاقة الدخول، تفعيل البريد وJira وGitLab، ولقاء مدير الإدارة.
- اليوم الثاني: ورشة الأمن السيبراني وحماية البيانات ومراجعة معمارية الخدمات السحابية.
- اليوم الثالث: مرافقة مهندس أقدم واستعراض بيئة الاختبار وخطوط CI/CD.
- اليوم الرابع: تنفيذ أول طلب دمج (Merge Request) ومراجعته مع الفريق.
- اليوم الخامس: جلسة مراجعة الأسبوع الأول وتحديد أهداف السبرنت الأول.
- يُمنع النشر المباشر إلى بيئة الإنتاج قبل اجتياز اختبار الأمن الداخلي ومراجعة مهندس أقدم.`,
    updatedAt: "2026-11-28T11:00:00.000Z",
  },
  {
    id: "tpl-horizon-supply",
    title: "أخصائي سلاسل إمداد وعمليات",
    department: "العمليات واللوجستيات",
    requirements: `- بكالوريوس إدارة سلاسل إمداد أو هندسة صناعية أو إدارة أعمال
- خبرة 3 سنوات فأكثر في التخطيط اللوجستي وإدارة المخزون والموردين
- إجادة نظام SAP S/4HANA وتحليل البيانات عبر Excel المتقدم
- مهارات تفاوض وإعداد تقارير الأداء التشغيلية
- شهادة CSCP أو CPIM ميزة إضافية`,
    handbook: `أسبوع التهيئة للموظفين الجدد — العمليات واللوجستيات:
- اليوم الأول: استلام بطاقة الدخول والحاسب، تفعيل البريد وSAP، ولقاء مدير العمليات.
- اليوم الثاني: مراجعة سياسات العقود والموردين وضوابط اعتماد أوامر الشراء.
- اليوم الثالث: جولة في مركز التوزيع ومرافقة منسق العمليات في متابعة الشحنات.
- اليوم الرابع: إعداد تقرير مخزون تجريبي ومطابقته على نظام SAP S/4HANA.
- اليوم الخامس: اجتماع مراجعة أهداف الشهر الأول وفترة التجربة (3 أشهر).
- يُمنع اعتماد أي أمر شراء أو تعديل تعاقدي قبل إتمام تدريب ضوابط المشتريات.`,
    updatedAt: "2026-11-26T09:30:00.000Z",
  },
];

export const DEFAULT_COMPANIES: CompanyWorkspace[] = [
  {
    id: "comp-nukhba",
    profile: DEFAULT_COMPANY_PROFILE,
    handbook: DEFAULT_COMPANY_GUIDE,
    jobTemplates: DEFAULT_JOB_TEMPLATES,
    hiringPolicy: DEFAULT_HIRING_POLICY,
    updatedAt: "2026-12-01T09:00:00.000Z",
  },
  {
    id: "comp-horizon",
    profile: {
      companyName: "شركة آفاق التقنية واللوجستيات",
      department: "إدارة الاستقطاب والمواهب",
      hiringManager: "أ. فيصل القحطاني",
      cityOrRef: "جدة",
      closingNotes: "",
    },
    handbook: HORIZON_COMPANY_GUIDE,
    jobTemplates: HORIZON_JOB_TEMPLATES,
    hiringPolicy: DEFAULT_HIRING_POLICY,
    updatedAt: "2026-12-01T09:00:00.000Z",
  },
];

export function loadCompanies(): CompanyWorkspace[] {
  if (typeof window === "undefined") {
    return DEFAULT_COMPANIES;
  }
  try {
    const raw = window.localStorage.getItem(COMPANIES_STORAGE_KEY);
    if (!raw) {
      saveCompanies(DEFAULT_COMPANIES);
      return DEFAULT_COMPANIES;
    }
    const parsed = z.array(companyWorkspaceSchema).safeParse(JSON.parse(raw));
    if (!parsed.success || parsed.data.length === 0) {
      return DEFAULT_COMPANIES;
    }
    return parsed.data;
  } catch {
    return DEFAULT_COMPANIES;
  }
}

export function saveCompanies(companies: CompanyWorkspace[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COMPANIES_STORAGE_KEY, JSON.stringify(companies));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveCompanyId(companies: CompanyWorkspace[]): string {
  if (typeof window === "undefined") {
    return companies[0]?.id ?? DEFAULT_COMPANIES[0]!.id;
  }
  try {
    const stored = window.localStorage.getItem(ACTIVE_COMPANY_ID_KEY);
    if (stored && companies.some((c) => c.id === stored)) {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return companies[0]?.id ?? DEFAULT_COMPANIES[0]!.id;
}

export function saveActiveCompanyId(companyId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_COMPANY_ID_KEY, companyId);
  } catch {
    // Ignore storage errors
  }
}

export function createCompanyWorkspace(
  companies: CompanyWorkspace[],
  input: {
    companyName: string;
    department?: string;
    hiringManager?: string;
    cityOrRef?: string;
    handbook?: string;
  },
): { companies: CompanyWorkspace[]; created: CompanyWorkspace } {
  const cleanName = input.companyName.trim();
  if (!cleanName || cleanName.length < 2) {
    throw new Error("يرجى إدخال اسم الشركة (حرفين على الأقل).");
  }
  const now = new Date().toISOString();
  const profile: CompanyProfile = {
    companyName: cleanName,
    department: input.department?.trim() || "إدارة الموارد البشرية",
    hiringManager: input.hiringManager?.trim() || "مسؤول التوظيف",
    cityOrRef: input.cityOrRef?.trim() || "الرياض",
    closingNotes: "",
  };
  const created: CompanyWorkspace = {
    id: `comp-${nanoid(8)}`,
    profile,
    handbook: input.handbook?.trim() || DEFAULT_COMPANY_GUIDE,
    jobTemplates: [],
    hiringPolicy: DEFAULT_HIRING_POLICY,
    updatedAt: now,
  };
  const next = [...companies, created];
  saveCompanies(next);
  return { companies: next, created };
}

export function updateCompanyWorkspace(
  companies: CompanyWorkspace[],
  companyId: string,
  patch: {
    profile?: CompanyProfile;
    handbook?: string;
    jobTemplates?: JobTemplate[];
    hiringPolicy?: HiringPolicy;
  },
): CompanyWorkspace[] {
  const now = new Date().toISOString();
  const next = companies.map((company) => {
    if (company.id !== companyId) return company;
    return {
      ...company,
      ...(patch.profile ? { profile: patch.profile } : {}),
      ...(patch.handbook !== undefined ? { handbook: patch.handbook } : {}),
      ...(patch.jobTemplates !== undefined ? { jobTemplates: patch.jobTemplates } : {}),
      ...(patch.hiringPolicy !== undefined ? { hiringPolicy: patch.hiringPolicy } : {}),
      updatedAt: now,
    };
  });
  saveCompanies(next);
  return next;
}

export function deleteCompanyWorkspace(
  companies: CompanyWorkspace[],
  companyId: string,
): { companies: CompanyWorkspace[]; nextActiveId: string } {
  if (companies.length <= 1) {
    throw new Error("يجب الإبقاء على شركة واحدة على الأقل داخل المنصة.");
  }
  const next = companies.filter((c) => c.id !== companyId);
  saveCompanies(next);
  return {
    companies: next,
    nextActiveId: next[0]!.id,
  };
}
