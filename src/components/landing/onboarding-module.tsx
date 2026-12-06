import { OnboardingAssistant } from "@/components/onboarding-assistant";
import { PolicyVersionsPanel } from "@/components/policy-versions-panel";
import { Button } from "@/components/ui/button";
import { Week1OnboardingChecklist } from "@/components/week1-onboarding-checklist";
import type { CompanyDto, PolicyVersionDto } from "@/lib/workspace-security.types";
import { OnboardingPhaseCard } from "./cv-result-details";
import type { AcceptedCandidate } from "./types";

type OnboardingModuleProps = {
  hidden: boolean;
  acceptedCandidate: AcceptedCandidate | null;
  activeCompany: CompanyDto | null;
  companyName: string;
  handbookDraft: string;
  jobTitle: string;
  primaryCandidateName: string;
  policyVersions: PolicyVersionDto[];
  canEditHandbook: boolean;
  canRevertPolicies: boolean;
  canManageOnboardingTasks: boolean;
  onDismissAcceptedCandidate: () => void;
  onHandbookUpdate: (nextGuide: string) => Promise<void>;
  onRevertPolicyVersion: (versionId: string) => Promise<void>;
};

export function OnboardingModule({
  hidden,
  acceptedCandidate,
  activeCompany,
  companyName,
  handbookDraft,
  jobTitle,
  primaryCandidateName,
  policyVersions,
  canEditHandbook,
  canRevertPolicies,
  canManageOnboardingTasks,
  onDismissAcceptedCandidate,
  onHandbookUpdate,
  onRevertPolicyVersion,
}: OnboardingModuleProps) {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 -mt-6" hidden={hidden}>
      {acceptedCandidate && (
        <section
          className="rounded-2xl border bg-card p-5 shadow-soft"
          aria-label="خطة تهيئة المرشح المقبول"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div>
              <h2 className="font-display text-xl">
                تهيئة المرشح المقبول: {acceptedCandidate.candidateName}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {acceptedCandidate.jobTitle} · نسبة التطابق {acceptedCandidate.matchScore}%
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={onDismissAcceptedCandidate}>
              إغلاق الملخص
            </Button>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <OnboardingPhaseCard title="اليوم 1-2" items={acceptedCandidate.onboarding.days_1_2} />
            <OnboardingPhaseCard title="اليوم 3-5" items={acceptedCandidate.onboarding.days_3_5} />
          </div>
        </section>
      )}

      {activeCompany && (
        <>
          <Week1OnboardingChecklist
            companyId={activeCompany.id}
            companyHandbook={activeCompany.handbook}
            {...(handbookDraft.trim() ? { jobHandbook: handbookDraft.trim() } : {})}
            {...(acceptedCandidate?.candidateName || primaryCandidateName.trim()
              ? {
                  employeeName: acceptedCandidate?.candidateName || primaryCandidateName.trim(),
                }
              : {})}
            aiOnboarding={acceptedCandidate?.onboarding ?? null}
            canManageTasks={canManageOnboardingTasks}
          />

          <OnboardingAssistant
            companyName={companyName}
            companyHandbook={activeCompany.handbook}
            canEditHandbook={canEditHandbook}
            onHandbookUpdate={onHandbookUpdate}
            {...(jobTitle.trim() ? { syncedHandbookTitle: jobTitle.trim() } : {})}
            {...(handbookDraft.trim() ? { syncedHandbook: handbookDraft.trim() } : {})}
          />

          <PolicyVersionsPanel
            versions={policyVersions}
            canRevertPolicies={canRevertPolicies}
            onRevertVersion={onRevertPolicyVersion}
          />
        </>
      )}
    </div>
  );
}
