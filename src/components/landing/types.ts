import type { AnalysisResult } from "@/lib/analyze.functions";

export type QueuedCandidate = {
  id: string;
  candidateName: string;
  cv: string;
};

export type AcceptedCandidate = {
  candidateName: string;
  jobTitle: string;
  matchScore: number;
  onboarding: AnalysisResult["onboarding"];
};

export type ScreeningFormState = {
  candidateName: string;
  title: string;
  requirements: string;
  cv: string;
  handbook: string;
};
