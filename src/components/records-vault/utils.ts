import { AUDIT_ACTION_LABELS } from "@/lib/privacy-governance";

export type VaultTabId = "candidates" | "simulator" | "audit";

export type MergedAuditEntry = {
  id: string;
  timestamp: string;
  actorName: string;
  actorRoleLabel: string;
  action: string;
  targetLabel: string;
  details: string;
};

export const EXTENDED_AUDIT_LABELS: Record<string, string> = {
  ...AUDIT_ACTION_LABELS,
  upload: "رفع سيرة ذاتية",
  create: "إضافة سجل",
  revert: "استرجاع إصدار سياسة",
};

export function normalizeArabicSearch(text: string): string {
  return text.trim().toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
}

export function formatArabicDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ar", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
