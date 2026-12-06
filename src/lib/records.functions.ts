import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resultSchema } from "@/lib/analyze.functions";
import { isAdminOrHrRole } from "@/lib/workspace-auth";

const stringList = z.array(z.string());
const onboardingSchema = resultSchema.shape.onboarding;

export const saveCandidateInputSchema = z.object({
  candidateName: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(200),
  requirements: z.string().trim().min(1).max(8000),
  cv: z.string().trim().min(1).max(20000),
  handbook: z.string().trim().max(12000),
  result: resultSchema,
});

export const saveCandidateAnalysis = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => saveCandidateInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const claims = context.claims as unknown as Record<string, unknown>;
    const access = await store.ensureAuthenticatedProfile({
      userId: context.userId,
      email: typeof claims["email"] === "string" ? claims["email"] : "",
      fullName: typeof claims["full_name"] === "string" ? claims["full_name"] : "مستخدم نخبة",
      avatarUrl: null,
    });
    if (!isAdminOrHrRole(access.role)) {
      throw new Error("حفظ سجلات الفرز مقتصر على مدير الشركة ومسؤول الموارد البشرية فقط.");
    }

    const { data: candidate, error: candidateError } = await context.supabase
      .from("candidates")
      .insert({
        user_id: context.userId,
        company_id: access.membership?.companyId ?? "comp-nukhba",
        full_name: data.candidateName,
        job_title: data.title,
        cv_text: data.cv,
      })
      .select("id")
      .single();

    if (candidateError || !candidate) throw new Error("تعذّر حفظ بيانات المرشح.");

    const { data: analysis, error: analysisError } = await context.supabase
      .from("analyses")
      .insert({
        candidate_id: candidate.id,
        user_id: context.userId,
        requirements: data.requirements,
        handbook: data.handbook,
        match_score: data.result.match_score,
        strengths: data.result.strengths,
        gaps: data.result.gaps,
        interview_questions: data.result.interview_questions,
        onboarding: data.result.onboarding,
      })
      .select("id")
      .single();

    if (analysisError || !analysis) {
      await context.supabase
        .from("candidates")
        .delete()
        .eq("id", candidate.id)
        .eq("user_id", context.userId);
      throw new Error("تعذّر حفظ نتيجة التحليل.");
    }

    return { candidateId: candidate.id, analysisId: analysis.id };
  });

export type SavedAnalysis = {
  id: string;
  requirements: string;
  handbook: string;
  matchScore: number;
  strengths: string[];
  gaps: string[];
  interviewQuestions: string[];
  onboarding: { days_1_2: string[]; days_3_5: string[] };
  createdAt: string;
};

export type CandidateRecord = {
  id: string;
  fullName: string;
  jobTitle: string;
  cvText: string;
  createdAt: string;
  analyses: SavedAnalysis[];
};

export const listCandidateRecords = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CandidateRecord[]> => {
    const store = await import("@/lib/security-store.server");
    const claims = context.claims as unknown as Record<string, unknown>;
    const access = await store.ensureAuthenticatedProfile({
      userId: context.userId,
      email: typeof claims["email"] === "string" ? claims["email"] : "",
      fullName: typeof claims["full_name"] === "string" ? claims["full_name"] : "مستخدم نخبة",
      avatarUrl: null,
    });
    if (!isAdminOrHrRole(access.role)) {
      throw new Error("عرض سجلات المرشحين مقتصر على مدير الشركة ومسؤول الموارد البشرية فقط.");
    }

    const { data, error } = await context.supabase
      .from("candidates")
      .select(
        "id, full_name, job_title, cv_text, created_at, analyses(id, requirements, handbook, match_score, strengths, gaps, interview_questions, onboarding, created_at)",
      )
      .order("created_at", { ascending: false })
      .order("created_at", { foreignTable: "analyses", ascending: false })
      .limit(100);

    if (error) throw new Error("تعذّر تحميل سجلات المرشحين.");

    return data.map((candidate) => ({
      id: candidate.id,
      fullName: candidate.full_name,
      jobTitle: candidate.job_title,
      cvText: candidate.cv_text,
      createdAt: candidate.created_at,
      analyses: candidate.analyses.map((analysis) => {
        const onboarding = onboardingSchema.safeParse(analysis.onboarding);
        return {
          id: analysis.id,
          requirements: analysis.requirements,
          handbook: analysis.handbook,
          matchScore: analysis.match_score,
          strengths: stringList.catch([]).parse(analysis.strengths),
          gaps: stringList.catch([]).parse(analysis.gaps),
          interviewQuestions: stringList.catch([]).parse(analysis.interview_questions),
          onboarding: onboarding.success ? onboarding.data : { days_1_2: [], days_3_5: [] },
          createdAt: analysis.created_at,
        };
      }),
    }));
  });
