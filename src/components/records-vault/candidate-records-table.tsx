import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getHrDecisionLabel } from "@/lib/cv-decision";
import type { VaultCandidateRecord } from "@/lib/records-vault";
import { CandidateRecordDetails } from "./candidate-record-details";
import { formatArabicDateTime } from "./utils";

type CandidateRecordsTableProps = {
  filteredCandidates: VaultCandidateRecord[];
  searchQuery: string;
  normalizedQuery: string;
  canDeleteRecords: boolean;
  selectedIds: string[];
  expandedCandidateId: string | null;
  maskName: (rawName: string, index: number) => string;
  onClearSearch: () => void;
  onToggleSelectAllFiltered: (checked: boolean) => void;
  onToggleSelectId: (id: string, checked: boolean) => void;
  onClearSelection: () => void;
  onBulkDeleteSelected: () => void;
  onToggleExpandCandidate: (id: string, visibleName: string, currentlyExpanded: boolean) => void;
  onCloseExpandedCandidate: () => void;
  onDeleteCandidate: (id: string, visibleName: string) => void;
};

export function CandidateRecordsTable({
  filteredCandidates,
  searchQuery,
  normalizedQuery,
  canDeleteRecords,
  selectedIds,
  expandedCandidateId,
  maskName,
  onClearSearch,
  onToggleSelectAllFiltered,
  onToggleSelectId,
  onClearSelection,
  onBulkDeleteSelected,
  onToggleExpandCandidate,
  onCloseExpandedCandidate,
  onDeleteCandidate,
}: CandidateRecordsTableProps) {
  if (filteredCandidates.length === 0) {
    return (
      <div className="rounded-2xl border bg-card px-6 py-10 text-center shadow-soft space-y-3">
        <p className="text-sm text-muted-foreground">
          {normalizedQuery
            ? `لا توجد نتائج مطابقة للبحث «${searchQuery.trim()}» في سجل المرشحين.`
            : "لا توجد سجلات مرشحين محفوظة بعد."}
        </p>
        {normalizedQuery && (
          <Button type="button" variant="outline" size="sm" onClick={onClearSearch}>
            مسح البحث وعرض الكل
          </Button>
        )}
      </div>
    );
  }

  const allFilteredSelected =
    filteredCandidates.length > 0 && filteredCandidates.every((c) => selectedIds.includes(c.id));
  const detailIdx = expandedCandidateId
    ? filteredCandidates.findIndex((c) => c.id === expandedCandidateId)
    : -1;
  const detail = detailIdx >= 0 ? filteredCandidates[detailIdx] : undefined;

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-soft space-y-4">
      {canDeleteRecords && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-2.5 text-xs">
          <span className="font-semibold text-foreground tabular-nums">
            تم تحديد {selectedIds.length.toLocaleString("ar")} سجل مرشح
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={onBulkDeleteSelected}
              className="h-7 text-xs"
            >
              <Trash2 className="size-3.5" /> حذف المحدد
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onClearSelection}
              className="h-7 text-xs"
            >
              إلغاء التحديد
            </Button>
          </div>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {canDeleteRecords && (
                <TableHead className="w-10 text-center">
                  <Checkbox
                    checked={allFilteredSelected}
                    onCheckedChange={(val) => onToggleSelectAllFiltered(val === true)}
                    aria-label="تحديد جميع سجلات المرشحين"
                  />
                </TableHead>
              )}
              <TableHead className="text-start">المرشح</TableHead>
              <TableHead className="text-start">المسمى الوظيفي</TableHead>
              <TableHead className="text-start">التطابق</TableHead>
              <TableHead className="text-start">القرار والتوافق</TableHead>
              <TableHead className="text-start">تاريخ الحفظ</TableHead>
              <TableHead className="text-end">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredCandidates.map((item, idx) => {
              const isExpanded = expandedCandidateId === item.id;
              const visibleName = maskName(item.candidateName, idx);
              const checked = selectedIds.includes(item.id);
              return (
                <TableRow key={item.id}>
                  {canDeleteRecords && (
                    <TableCell className="text-center">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(val) => onToggleSelectId(item.id, val === true)}
                        aria-label={`تحديد سجل ${visibleName}`}
                      />
                    </TableCell>
                  )}
                  <TableCell className="font-medium">
                    <div>{visibleName}</div>
                    {item.hrDecision && (
                      <span className="text-[11px] text-primary">
                        قرار HR: {getHrDecisionLabel(item.hrDecision)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.jobTitle}</TableCell>
                  <TableCell className="font-display font-bold tabular-nums">
                    {item.matchScore}%
                  </TableCell>
                  <TableCell className="text-xs">
                    <div className="font-medium text-foreground">{item.decisionLabel}</div>
                    <div className="text-muted-foreground">{item.policySummary}</div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums">
                    {formatArabicDateTime(item.savedAt)}
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={isExpanded ? "default" : "outline"}
                        onClick={() => onToggleExpandCandidate(item.id, visibleName, isExpanded)}
                        className="text-xs whitespace-nowrap"
                      >
                        {isExpanded ? "إخفاء التفاصيل" : "عرض التفاصيل"}
                      </Button>
                      {canDeleteRecords && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => onDeleteCandidate(item.id, visibleName)}
                          aria-label={`حذف سجل ${visibleName}`}
                          className="size-8 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {detail && (
        <CandidateRecordDetails
          detail={detail}
          visibleName={maskName(detail.candidateName, detailIdx)}
          onClose={onCloseExpandedCandidate}
        />
      )}
    </div>
  );
}
