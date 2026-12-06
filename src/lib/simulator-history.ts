import { nanoid } from "nanoid";
import { z } from "zod";
import type { AnswerEvaluationResult } from "@/lib/answer-simulator";

export const SIMULATOR_HISTORY_STORAGE_KEY = "nukhba_simulator_history_v1";

const simulatorHistoryEntrySchema = z.object({
  id: z.string().min(1),
  companyId: z.string().min(1),
  employeeName: z.string().min(1),
  jobTitle: z.string().default("غير محدد"),
  scenarioTitle: z.string().min(1),
  scenarioQuestion: z.string().default(""),
  score: z.number().min(0).max(100),
  status: z.enum(["مطابق للدليل", "مطابق جزئياً", "غير مطابق / مخالف للدليل"]),
  correctiveGuidance: z.string().default(""),
  evaluatedAt: z.string().min(1),
});

export type SimulatorHistoryEntry = z.infer<typeof simulatorHistoryEntrySchema>;

export function loadSimulatorHistory(companyId?: string): SimulatorHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SIMULATOR_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = z.array(simulatorHistoryEntrySchema).safeParse(JSON.parse(raw));
    if (!parsed.success) return [];
    return companyId ? parsed.data.filter((item) => item.companyId === companyId) : parsed.data;
  } catch {
    return [];
  }
}

export function appendSimulatorHistory(params: {
  companyId: string;
  employeeName: string;
  jobTitle: string;
  scenarioTitle: string;
  scenarioQuestion: string;
  evaluation: AnswerEvaluationResult;
}): SimulatorHistoryEntry[] {
  const entry: SimulatorHistoryEntry = {
    id: `simh-${nanoid(8)}`,
    companyId: params.companyId,
    employeeName: params.employeeName.trim() || "موظف جديد",
    jobTitle: params.jobTitle.trim() || "غير محدد",
    scenarioTitle: params.scenarioTitle,
    scenarioQuestion: params.scenarioQuestion,
    score: Math.round(params.evaluation.score),
    status: params.evaluation.status,
    correctiveGuidance: params.evaluation.corrective_guidance,
    evaluatedAt: new Date().toISOString(),
  };
  const all = loadSimulatorHistory();
  const nextAll = [entry, ...all].slice(0, 300);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SIMULATOR_HISTORY_STORAGE_KEY, JSON.stringify(nextAll));
    } catch {
      // Ignore quota errors
    }
  }
  return nextAll.filter((item) => item.companyId === params.companyId);
}

export function getEmployeeScoreSummary(entries: SimulatorHistoryEntry[]): {
  attempts: number;
  averageScore: number;
  latestScore: number | null;
  deltaFromPrevious: number | null;
  chronological: SimulatorHistoryEntry[];
} {
  if (entries.length === 0) {
    return {
      attempts: 0,
      averageScore: 0,
      latestScore: null,
      deltaFromPrevious: null,
      chronological: [],
    };
  }
  const chronological = [...entries]
    .reverse()
    .sort((a, b) => a.evaluatedAt.localeCompare(b.evaluatedAt));
  const sum = chronological.reduce((acc, item) => acc + item.score, 0);
  const latest = chronological[chronological.length - 1]!;
  const previous = chronological.length >= 2 ? chronological[chronological.length - 2]! : null;

  return {
    attempts: chronological.length,
    averageScore: Math.round(sum / chronological.length),
    latestScore: latest.score,
    deltaFromPrevious: previous ? latest.score - previous.score : null,
    chronological,
  };
}
