import { useState } from "react";
import { History, RotateCcw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { POLICY_EDIT_DENIED_MESSAGE } from "@/lib/workspace-auth";
import type { PolicyVersionDto } from "@/lib/workspace-security.types";

type PolicyVersionsPanelProps = {
  versions: PolicyVersionDto[];
  canRevertPolicies: boolean;
  onRevertVersion: (versionId: string) => Promise<void>;
  filterType?: "all" | "handbook" | "hiring_policy";
};

function formatArabicDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ar", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function PolicyVersionsPanel({
  versions,
  canRevertPolicies,
  onRevertVersion,
  filterType = "all",
}: PolicyVersionsPanelProps) {
  const [revertingId, setRevertingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const visibleVersions =
    filterType === "all" ? versions : versions.filter((v) => v.policyType === filterType);

  const handleRevert = async (versionId: string) => {
    if (!canRevertPolicies) {
      toast.error(POLICY_EDIT_DENIED_MESSAGE);
      return;
    }
    setRevertingId(versionId);
    try {
      await onRevertVersion(versionId);
      toast.success("تم استرجاع النسخة السابقة وحفظ إصدار جديد في السجل");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : POLICY_EDIT_DENIED_MESSAGE);
    } finally {
      setRevertingId(null);
    }
  };

  return (
    <section
      className="rounded-2xl border bg-card p-5 shadow-soft space-y-4"
      aria-labelledby="policy-versions-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-primary">
            <History className="size-4" />
          </span>
          <div>
            <h3 id="policy-versions-heading" className="font-display text-lg">
              سجل إصدارات وتعديلات السياسات ({visibleVersions.length.toLocaleString("ar")})
            </h3>
            <p className="text-xs text-muted-foreground">
              يوثق كل تعديل على دليل الشركة أو سياسة التوظيف مع اسم المعدِّل والمحتوى السابق وإمكانية
              الاسترجاع.
            </p>
          </div>
        </div>
        {!canRevertPolicies && (
          <Badge variant="outline" className="gap-1.5 text-destructive">
            <ShieldAlert className="size-3.5" />
            {POLICY_EDIT_DENIED_MESSAGE}
          </Badge>
        )}
      </div>

      {visibleVersions.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          لا توجد تعديلات مسجلة على السياسات حتى الآن. سيظهر هنا كل تحديث جديد تلقائياً.
        </p>
      ) : (
        <ul className="divide-y">
          {visibleVersions.map((ver) => {
            const isExpanded = expandedId === ver.id;
            const policyLabel = ver.policyType === "handbook" ? "دليل الشركة" : "سياسة التوظيف";

            return (
              <li key={ver.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{policyLabel}</Badge>
                      <span className="text-xs font-semibold text-foreground tabular-nums">
                        الإصدار #{ver.versionNumber.toLocaleString("ar")}
                      </span>
                      <span className="text-xs text-muted-foreground">· {ver.changeSummary}</span>
                    </div>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      عدّله: <strong className="text-foreground">{ver.changedByName}</strong> (
                      {ver.changedByEmail}) · {formatArabicDateTime(ver.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setExpandedId(isExpanded ? null : ver.id)}
                      className="text-xs"
                    >
                      {isExpanded ? "إخفاء الفروقات" : "مقارنة المحتوى"}
                    </Button>
                    {canRevertPolicies && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={revertingId === ver.id}
                        onClick={() => void handleRevert(ver.id)}
                        className="text-xs"
                      >
                        <RotateCcw className="size-3.5" />
                        {revertingId === ver.id ? "جارٍ الاسترجاع..." : "استرجاع ما قبل التعديل"}
                      </Button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="grid gap-3 rounded-xl border bg-muted/30 p-3 md:grid-cols-2 text-xs">
                    <div className="space-y-1">
                      <p className="font-semibold text-muted-foreground">المحتوى السابق:</p>
                      <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border bg-background p-2.5 leading-5 text-foreground/85">
                        {ver.previousContent}
                      </pre>
                    </div>
                    <div className="space-y-1">
                      <p className="font-semibold text-primary">المحتوى المحدّث:</p>
                      <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border bg-background p-2.5 leading-5 text-foreground">
                        {ver.newContent}
                      </pre>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
