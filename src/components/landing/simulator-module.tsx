import type { ChangeEvent } from "react";
import { ChevronDown } from "lucide-react";
import { CandidateAnswerSimulator } from "@/components/candidate-answer-simulator";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Textarea } from "@/components/ui/textarea";
import type { BatchCandidateResult } from "@/lib/analyze.functions";
import type { VaultSimulatorRecord } from "@/lib/records-vault";
import type { CompanyDto } from "@/lib/workspace-security.types";

type SimulatorModuleProps = {
  hidden: boolean;
  jobTitle: string;
  companyName: string;
  handbookDraft: string;
  activeCompany: CompanyDto | null;
  primaryCandidateName: string;
  results: BatchCandidateResult[];
  simulatorCandidateId: string | null;
  getVisibleCandidateName: (item: BatchCandidateResult, rankIndex: number) => string;
  onSelectSimulatorCandidate: (candidateId: string) => void;
  onHandbookChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  onEvaluationSaved: (simRecord: VaultSimulatorRecord) => void;
};

export function SimulatorModule({
  hidden,
  jobTitle,
  companyName,
  handbookDraft,
  activeCompany,
  primaryCandidateName,
  results,
  simulatorCandidateId,
  getVisibleCandidateName,
  onSelectSimulatorCandidate,
  onHandbookChange,
  onEvaluationSaved,
}: SimulatorModuleProps) {
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-5 -mt-6" hidden={hidden}>
      <section className="rounded-2xl border bg-card px-5 py-4 shadow-soft flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-semibold text-foreground">
            الوظيفة المرتبطة: {jobTitle.trim() || "غير محددة"} ({companyName})
          </h2>
          <p className="text-xs text-muted-foreground">
            يُختبر المرشح أو الموظف الجديد وفق مقتطف دليل العمل الموحد دون عرض النص المرجعي مسبقاً.
          </p>
        </div>
        {results.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {results.map((item, idx) => (
              <Button
                key={item.id}
                type="button"
                size="sm"
                variant={
                  (simulatorCandidateId ?? results[0]?.id) === item.id ? "default" : "outline"
                }
                onClick={() => onSelectSimulatorCandidate(item.id)}
                className="text-xs whitespace-nowrap"
              >
                {getVisibleCandidateName(item, idx)}
              </Button>
            ))}
          </div>
        )}
      </section>

      {activeCompany && (
        <CandidateAnswerSimulator
          companyId={activeCompany.id}
          handbook={handbookDraft || activeCompany.handbook}
          candidateName={primaryCandidateName}
          jobTitle={jobTitle.trim()}
          onEvaluationSaved={onEvaluationSaved}
        />
      )}

      <Collapsible className="rounded-2xl border bg-card shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <span className="text-sm font-medium text-foreground">
            مقتطف دليل العمل المستخدم في محاكي تأهيل الموظف الجديد
          </span>
          <CollapsibleTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="text-xs whitespace-nowrap">
              عرض أو تعديل مقتطف الدليل
              <ChevronDown className="size-4" />
            </Button>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent className="border-t px-5 pb-4 pt-3">
          <Textarea
            rows={5}
            value={handbookDraft}
            onChange={onHandbookChange}
            placeholder="ألصق بنود دليل العمل وسياسات التهيئة للأسبوع الأول..."
          />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
