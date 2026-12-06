import { nanoid } from "nanoid";
import { z } from "zod";
import type { VaultCandidateRecord } from "@/lib/records-vault";

export const PRIVACY_SETTINGS_STORAGE_KEY = "nukhba_privacy_settings_v1";
export const AUDIT_LOG_STORAGE_KEY = "nukhba_audit_log_v1";

export const RETENTION_PERIOD_OPTIONS = [
  { value: 30, label: "30 يوماً" },
  { value: 90, label: "90 يوماً (موصى به)" },
  { value: 180, label: "180 يوماً (6 أشهر)" },
  { value: 365, label: "365 يوماً (سنة كاملة)" },
  { value: 0, label: "احتفاظ يدوي دون حذف تلقائي" },
] as const;

export const privacySettingsSchema = z.object({
  retentionDays: z.number().int().min(0).max(3650).default(90),
  anonymousReviewDefault: z.boolean().default(false),
});

export type PrivacySettings = z.infer<typeof privacySettingsSchema>;

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  retentionDays: 90,
  anonymousReviewDefault: false,
};

export function loadPrivacySettings(): PrivacySettings {
  if (typeof window === "undefined") return DEFAULT_PRIVACY_SETTINGS;
  try {
    const raw = window.localStorage.getItem(PRIVACY_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_PRIVACY_SETTINGS;
    const parsed = privacySettingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_PRIVACY_SETTINGS;
  } catch {
    return DEFAULT_PRIVACY_SETTINGS;
  }
}

export function savePrivacySettings(next: PrivacySettings): PrivacySettings {
  const valid = privacySettingsSchema.parse(next);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PRIVACY_SETTINGS_STORAGE_KEY, JSON.stringify(valid));
    } catch {
      // Ignore storage quota errors
    }
  }
  return valid;
}

export function isRecordExpired(
  savedAtIso: string,
  retentionDays: number,
  nowMs = Date.now(),
): boolean {
  if (retentionDays <= 0) return false;
  const savedMs = new Date(savedAtIso).getTime();
  if (Number.isNaN(savedMs)) return false;
  const maxAgeMs = retentionDays * 24 * 60 * 60 * 1000;
  return nowMs - savedMs > maxAgeMs;
}

export function partitionExpiredCandidates(
  candidates: VaultCandidateRecord[],
  retentionDays: number,
  nowMs = Date.now(),
): {
  active: VaultCandidateRecord[];
  expiredCount: number;
} {
  if (retentionDays <= 0) {
    return { active: candidates, expiredCount: 0 };
  }
  const active: VaultCandidateRecord[] = [];
  let expiredCount = 0;
  for (const item of candidates) {
    if (isRecordExpired(item.savedAt, retentionDays, nowMs)) {
      expiredCount += 1;
    } else {
      active.push(item);
    }
  }
  return { active, expiredCount };
}

export type AuditActionType =
  "view" | "create" | "edit" | "delete" | "bulk_delete" | "export" | "purge_expired";

export const AUDIT_ACTION_LABELS: Record<AuditActionType, string> = {
  view: "عرض السجل",
  create: "إضافة سجل",
  edit: "تعديل قرار / ملاحظة",
  delete: "حذف سجل",
  bulk_delete: "حذف جماعي",
  export: "تصدير ملف",
  purge_expired: "حذف تلقائي بانتهاء مدة الاحتفاظ",
};

const auditLogEntrySchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  actorName: z.string(),
  actorRoleLabel: z.string(),
  companyId: z.string(),
  action: z.enum(["view", "create", "edit", "delete", "bulk_delete", "export", "purge_expired"]),
  targetLabel: z.string(),
  details: z.string(),
});

export type AuditLogEntry = z.infer<typeof auditLogEntrySchema>;

export function loadAuditLogs(): AuditLogEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(AUDIT_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = z.array(auditLogEntrySchema).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function appendAuditLog(params: {
  actorName: string;
  actorRoleLabel: string;
  companyId: string;
  action: AuditActionType;
  targetLabel: string;
  details: string;
}): AuditLogEntry[] {
  const entry: AuditLogEntry = {
    id: `aud-${nanoid(8)}`,
    timestamp: new Date().toISOString(),
    actorName: params.actorName.trim() || "مستخدم مصرح له",
    actorRoleLabel: params.actorRoleLabel.trim() || "صلاحية",
    companyId: params.companyId,
    action: params.action,
    targetLabel: params.targetLabel,
    details: params.details,
  };
  const next = [entry, ...loadAuditLogs()].slice(0, 300);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(AUDIT_LOG_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}
