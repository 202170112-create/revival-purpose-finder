import { nanoid } from "nanoid";
import { z } from "zod";
import { DEFAULT_COMPANY_GUIDE } from "@/lib/onboarding";

export const WEEK1_CHECKLIST_STORAGE_KEY = "nukhba_week1_checklist_v1";

export type Week1DayNumber = 1 | 2 | 3 | 4 | 5;
export type ChecklistTaskStatus = "pending" | "in_progress" | "done";

export const WEEK1_DAY_LABELS: Record<Week1DayNumber, string> = {
  1: "اليوم الأول",
  2: "اليوم الثاني",
  3: "اليوم الثالث",
  4: "اليوم الرابع",
  5: "اليوم الخامس",
};

export const CHECKLIST_STATUS_LABELS: Record<ChecklistTaskStatus, string> = {
  pending: "قيد الانتظار",
  in_progress: "قيد التنفيذ",
  done: "مكتمل",
};

export const week1TaskSchema = z.object({
  id: z.string().min(1),
  day: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  title: z.string().min(1).max(400),
  status: z.enum(["pending", "in_progress", "done"]),
});

export type Week1Task = z.infer<typeof week1TaskSchema>;

const checklistStoreSchema = z.record(z.string(), z.array(week1TaskSchema));

function splitActionClauses(rawText: string): string[] {
  return rawText
    .split(/[،,]|\s+و(?=تفعيل|استلام|لقاء|جلسة|الانضمام|تحديد|مراجعة|مرافقة)/)
    .map((part) => part.replace(/^[-•*\s]+/, "").trim())
    .filter((part) => part.length >= 6);
}

const DEFAULT_FALLBACK_DAY_TASKS: Record<Week1DayNumber, string[]> = {
  1: [
    "استلام بطاقة العمل وجهاز الحاسب من الموارد البشرية",
    "تفعيل البريد الرسمي والانضمام إلى قنوات التواصل الداخلية",
    "لقاء تعريفي مع المدير المباشر وخطة الأسبوع الأول",
  ],
  2: [
    "حضور الجلسة التعريفية بسياسات الحضور والإجازات وقيم الشركة",
    "تفعيل صلاحيات الأنظمة التخصصية للقسم وإرشادات الأمان",
  ],
  3: [
    "التدريب العملي ومرافقة زميل من القسم للتعرف على إجراءات العمل",
    "مراجعة دليل الحسابات أو معمارية المشروع والمهام الجارية",
  ],
  4: [
    "تطبيق المهام التشغيلية الأولى تحت إشراف الزميل المرافق",
    "مراجعة المخرجات الأولية وتصحيح أي ملاحظات إجرائية",
  ],
  5: [
    "اجتماع مراجعة نهاية الأسبوع الأول مع المدير المباشر",
    "تحديد أهداف الشهر الأول ومؤشرات فترة التجربة (3 أشهر)",
  ],
};

function makeTasksForDay(day: Week1DayNumber, lineBody: string): Week1Task[] {
  const clauses = splitActionClauses(lineBody);
  const titles = clauses.length > 0 ? clauses : [lineBody.trim()];
  return titles.map((title, idx) => ({
    id: `w1-d${day}-${idx + 1}-${nanoid(5)}`,
    day,
    title,
    status: "pending" as const,
  }));
}

export function parseWeek1DaysFromHandbook(
  companyHandbook: string,
  jobHandbook?: string,
  aiOnboarding?: { days_1_2: string[]; days_3_5: string[] } | null,
): Week1Task[] {
  const combinedSource = `${jobHandbook?.trim() ?? ""}\n${companyHandbook?.trim() || DEFAULT_COMPANY_GUIDE}`;
  const lines = combinedSource
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-•*\s]+/, "").trim())
    .filter(Boolean);

  const dayMap: Record<Week1DayNumber, Week1Task[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
  };

  const matchDay = (line: string, pattern: RegExp): string | null => {
    const m = line.match(pattern);
    return m
      ? line
          .slice(m[0].length)
          .replace(/^[:\-\s]+/, "")
          .trim()
      : null;
  };

  for (const line of lines) {
    const d1 = matchDay(line, /^(?:اليوم\s*الأول|يوم\s*1)\s*:/);
    if (d1 && dayMap[1].length === 0) {
      dayMap[1].push(...makeTasksForDay(1, d1));
      continue;
    }
    const d2 = matchDay(line, /^(?:اليوم\s*الثاني|يوم\s*2)\s*:/);
    if (d2 && dayMap[2].length === 0) {
      dayMap[2].push(...makeTasksForDay(2, d2));
      continue;
    }
    const d34 = matchDay(line, /^(?:اليوم\s*الثالث\s*والرابع)\s*:/);
    if (d34 && dayMap[3].length === 0 && dayMap[4].length === 0) {
      dayMap[3].push(...makeTasksForDay(3, d34));
      dayMap[4].push(
        ...makeTasksForDay(4, "استكمال التطبيق العملي للمهام ومراجعة المخرجات مع الزميل المرافق"),
      );
      continue;
    }
    const d3 = matchDay(line, /^(?:اليوم\s*الثالث|يوم\s*3)\s*:/);
    if (d3 && dayMap[3].length === 0) {
      dayMap[3].push(...makeTasksForDay(3, d3));
      continue;
    }
    const d4 = matchDay(line, /^(?:اليوم\s*الرابع|يوم\s*4)\s*:/);
    if (d4 && dayMap[4].length === 0) {
      dayMap[4].push(...makeTasksForDay(4, d4));
      continue;
    }
    const d5 = matchDay(line, /^(?:اليوم\s*الخامس|يوم\s*5)\s*:/);
    if (d5 && dayMap[5].length === 0) {
      dayMap[5].push(...makeTasksForDay(5, d5));
    }
  }

  if (aiOnboarding) {
    if (aiOnboarding.days_1_2.length > 0) {
      const half = Math.ceil(aiOnboarding.days_1_2.length / 2);
      dayMap[1] = aiOnboarding.days_1_2.slice(0, half).map((t, i) => ({
        id: `w1-d1-ai-${i}-${nanoid(4)}`,
        day: 1,
        title: t,
        status: "pending",
      }));
      dayMap[2] = aiOnboarding.days_1_2.slice(half).map((t, i) => ({
        id: `w1-d2-ai-${i}-${nanoid(4)}`,
        day: 2,
        title: t,
        status: "pending",
      }));
    }
    if (aiOnboarding.days_3_5.length > 0) {
      dayMap[3] = [
        {
          id: `w1-d3-ai-${nanoid(4)}`,
          day: 3,
          title: aiOnboarding.days_3_5[0]!,
          status: "pending",
        },
      ];
      dayMap[4] = [
        {
          id: `w1-d4-ai-${nanoid(4)}`,
          day: 4,
          title:
            aiOnboarding.days_3_5[1] ?? "تنفيذ المهام التشغيلية الأولى ومراجعتها مع الزميل المرافق",
          status: "pending",
        },
      ];
      dayMap[5] = [
        {
          id: `w1-d5-ai-${nanoid(4)}`,
          day: 5,
          title:
            aiOnboarding.days_3_5.slice(2).join(" — ") ||
            "مراجعة نتائج الأسبوع الأول وتحديد أهداف الشهر الأول وفترة التجربة",
          status: "pending",
        },
      ];
    }
  }

  for (const day of [1, 2, 3, 4, 5] as const) {
    if (dayMap[day].length === 0) {
      dayMap[day] = DEFAULT_FALLBACK_DAY_TASKS[day].map((title, idx) => ({
        id: `w1-d${day}-fb-${idx + 1}-${nanoid(4)}`,
        day,
        title,
        status: "pending",
      }));
    }
  }

  return [...dayMap[1], ...dayMap[2], ...dayMap[3], ...dayMap[4], ...dayMap[5]];
}

export function buildChecklistKey(companyId: string, employeeName?: string): string {
  const emp = employeeName?.trim() || "default";
  return `${companyId}::${emp}`;
}

function readChecklistStore(): Record<string, Week1Task[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(WEEK1_CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = checklistStoreSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

export function loadWeek1Checklist(params: {
  companyId: string;
  employeeName?: string;
  companyHandbook: string;
  jobHandbook?: string;
  aiOnboarding?: { days_1_2: string[]; days_3_5: string[] } | null;
}): Week1Task[] {
  const key = buildChecklistKey(params.companyId, params.employeeName);
  const store = readChecklistStore();
  if (store[key] && store[key].length > 0) {
    return store[key];
  }
  const initial = parseWeek1DaysFromHandbook(
    params.companyHandbook,
    params.jobHandbook,
    params.aiOnboarding,
  );
  saveWeek1Checklist(key, initial);
  return initial;
}

export function saveWeek1Checklist(key: string, tasks: Week1Task[]): void {
  if (typeof window === "undefined") return;
  try {
    const store = readChecklistStore();
    store[key] = tasks;
    window.localStorage.setItem(WEEK1_CHECKLIST_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function getChecklistProgress(tasks: Week1Task[]): {
  total: number;
  done: number;
  inProgress: number;
  pending: number;
  percent: number;
} {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "done").length;
  const inProgress = tasks.filter((t) => t.status === "in_progress").length;
  const pending = total - done - inProgress;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return { total, done, inProgress, pending, percent };
}
