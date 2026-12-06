import { History } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EXTENDED_AUDIT_LABELS, formatArabicDateTime, type MergedAuditEntry } from "./utils";

type AuditLogTableProps = {
  entries: MergedAuditEntry[];
};

export function AuditLogTable({ entries }: AuditLogTableProps) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-soft space-y-4">
      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        <History className="size-4 text-primary" />
        <h3 className="font-display text-base font-bold">
          سجل التدقيق والوصول إلى بيانات المرشحين والسياسات
        </h3>
      </div>
      {entries.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          لا توجد عمليات مسجلة في سجل المراجعة حتى الآن.
        </p>
      ) : (
        <div className="w-full overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-start">العملية</TableHead>
                <TableHead className="text-start">المستخدم / الصلاحية</TableHead>
                <TableHead className="text-start">السجل المعني</TableHead>
                <TableHead className="text-start">التفاصيل</TableHead>
                <TableHead className="text-end">التاريخ والوقت</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.slice(0, 80).map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="text-xs font-semibold text-primary whitespace-nowrap">
                    {EXTENDED_AUDIT_LABELS[entry.action] ?? entry.action}
                  </TableCell>
                  <TableCell className="text-xs">
                    <span className="font-medium text-foreground">{entry.actorName}</span>
                    <span className="block text-[11px] text-muted-foreground">
                      {entry.actorRoleLabel}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs font-medium">{entry.targetLabel}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{entry.details}</TableCell>
                  <TableCell className="text-end text-[11px] text-muted-foreground tabular-nums">
                    {formatArabicDateTime(entry.timestamp)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
