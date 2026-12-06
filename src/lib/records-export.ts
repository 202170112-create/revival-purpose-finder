import { getHrDecisionLabel } from "@/lib/cv-decision";
import {
  VAULT_ROLE_LABELS,
  type VaultCandidateRecord,
  type VaultRole,
  type VaultSimulatorRecord,
} from "@/lib/records-vault";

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

export function formatRecordsAsTextReport(params: {
  role: VaultRole;
  exportedAt?: string;
  candidates: VaultCandidateRecord[];
  simulatorEvaluations: VaultSimulatorRecord[];
}): string {
  const roleLabel = VAULT_ROLE_LABELS[params.role];
  const exportedAt = params.exportedAt ?? new Date().toISOString();
  const lines: string[] = [
    "==================================================",
    "أرشيف السجلات المحفوظة — منصة نخبة",
    "==================================================",
    `الدور المصرّح له بالتصدير: ${roleLabel}`,
    `تاريخ ووقت التصدير: ${formatArabicDateTime(exportedAt)}`,
    `إجمالي سجل المرشحين: ${params.candidates.length}`,
    `إجمالي تقييمات محاكي التأهيل: ${params.simulatorEvaluations.length}`,
    "",
  ];

  lines.push("--------------------------------------------------");
  lines.push("أولاً: سجل المرشحين والمقارنة");
  lines.push("--------------------------------------------------");
  if (params.candidates.length === 0) {
    lines.push("لا توجد سجلات مرشحين محفوظة.");
  } else {
    params.candidates.forEach((c, index) => {
      lines.push(
        `${index + 1}. ${c.candidateName} — ${c.jobTitle}`,
        `   • نسبة التطابق: ${c.matchScore}%`,
        `   • القرار التلقائي: ${c.decisionLabel}`,
        `   • توافق سياسة الشركة: ${c.policySummary}`,
        `   • قرار HR: ${c.hrDecision ? getHrDecisionLabel(c.hrDecision) : "لم يُحدد بعد"}`,
      );
      if (c.hrNote) {
        lines.push(`   • ملاحظة مسؤول التوظيف: ${c.hrNote}`);
      }
      if (c.strengths.length > 0) {
        lines.push(`   • أبرز نقطة قوة: ${c.strengths[0]}`);
      }
      if (c.gaps.length > 0) {
        lines.push(`   • أبرز فجوة: ${c.gaps[0]}`);
      }
      lines.push(`   • تاريخ الحفظ: ${formatArabicDateTime(c.savedAt)}`, "");
    });
  }

  lines.push("--------------------------------------------------");
  lines.push("ثانياً: سجل تقييمات محاكي تأهيل الموظف الجديد");
  lines.push("--------------------------------------------------");
  if (params.simulatorEvaluations.length === 0) {
    lines.push("لا توجد تقييمات محاكاة محفوظة.");
  } else {
    params.simulatorEvaluations.forEach((s, index) => {
      lines.push(
        `${index + 1}. ${s.candidateName} (${s.jobTitle}) — ${s.scenarioTitle}`,
        `   • النتيجة: ${s.score}% (${s.status})`,
        `   • الموقف: ${s.scenarioQuestion}`,
        `   • إجابة المرشح: ${s.candidateAnswer}`,
        `   • التوجيه التصحيحي: ${s.correctiveGuidance}`,
        `   • تاريخ التقييم: ${formatArabicDateTime(s.evaluatedAt)}`,
        "",
      );
    });
  }

  return lines.join("\n");
}

function escapeCsvCell(rawValue: string): string {
  const safe = /^[=+\-@\t\r]/.test(rawValue) ? `'${rawValue}` : rawValue;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function formatCandidatesAsCsv(candidates: VaultCandidateRecord[]): string {
  const headers = [
    "الترتيب",
    "اسم المرشح",
    "المسمى الوظيفي",
    "نسبة التطابق (%)",
    "القرار التلقائي",
    "قرار HR",
    "ملاحظة HR",
    "توافق سياسة الشركة",
    "أبرز نقطة قوة",
    "أبرز فجوة",
    "تاريخ الحفظ",
  ];

  const rows = candidates.map((c, idx) => [
    String(idx + 1),
    c.candidateName,
    c.jobTitle,
    String(c.matchScore),
    c.decisionLabel,
    c.hrDecision ? getHrDecisionLabel(c.hrDecision) : "قيد المراجعة",
    c.hrNote ?? "",
    c.policySummary,
    c.strengths[0] ?? "",
    c.gaps[0] ?? "",
    formatArabicDateTime(c.savedAt),
  ]);

  const csvBody = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(","))
    .join("\r\n");

  // UTF-8 BOM for proper Arabic rendering in Microsoft Excel
  return `\uFEFF${csvBody}`;
}

export function formatSideBySideComparisonCsv(params: {
  jobTitle: string;
  candidates: Array<{
    candidateName: string;
    result: {
      match_score: number;
      strengths: string[];
      gaps: string[];
      interview_questions: string[];
      policy_compliance: Array<{ rule: string; status: "met" | "partial" | "missing" }>;
      criteria_breakdown: Array<{
        criterion: string;
        score: number;
        status: "met" | "partial" | "missing";
        justification: string;
        evidence_quote: string;
      }>;
    };
    autoDecisionLabel: string;
    hrDecision?: "approved" | "review" | "rejected";
    hrNote?: string;
  }>;
  anonymousMode?: boolean;
}): string {
  const limited = params.candidates.slice(0, 3);
  const candidateHeaders = limited.map((c, idx) =>
    params.anonymousMode ? `مرشح مجهول #${(idx + 1).toLocaleString("ar")}` : c.candidateName,
  );
  const headers = ["المعيار / البند", ...candidateHeaders];

  const rows: string[][] = [
    ["المسمى الوظيفي", ...limited.map(() => params.jobTitle)],
    ["نسبة التطابق الكلية", ...limited.map((c) => `${c.result.match_score}%`)],
    ["القرار التلقائي", ...limited.map((c) => c.autoDecisionLabel)],
    [
      "قرار مسؤول التوظيف",
      ...limited.map((c) => (c.hrDecision ? getHrDecisionLabel(c.hrDecision) : "قيد المراجعة")),
    ],
    [
      "التوافق مع سياسة الشركة",
      ...limited.map((c) => {
        const comp = c.result.policy_compliance;
        if (comp.length === 0) return "السياسة القياسية للوظيفة";
        const met = comp.filter((p) => p.status === "met").length;
        return `${met}/${comp.length} مستوفى`;
      }),
    ],
    ["أبرز نقطة قوة", ...limited.map((c) => c.result.strengths[0] ?? "—")],
    ["أبرز فجوة", ...limited.map((c) => c.result.gaps[0] ?? "—")],
    [
      "أسئلة المقابلة المستخلصة من الفجوات",
      ...limited.map((c) => c.result.interview_questions.slice(0, 3).join(" | ") || "—"),
    ],
    ["ملاحظة مسؤول التوظيف", ...limited.map((c) => c.hrNote?.trim() || "—")],
  ];

  const allCriteria = Array.from(
    new Set(limited.flatMap((c) => c.result.criteria_breakdown.map((b) => b.criterion))),
  );
  for (const criterion of allCriteria) {
    rows.push([
      `معيار: ${criterion}`,
      ...limited.map((c) => {
        const item = c.result.criteria_breakdown.find((b) => b.criterion === criterion);
        if (!item) return "غير مقيم";
        const statusLabel =
          item.status === "met" ? "مستوفى" : item.status === "partial" ? "جزئي" : "غير مستوفى";
        return `${item.score}% (${statusLabel}) — ${item.justification}`;
      }),
    ]);
  }

  const csvBody = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(","))
    .join("\r\n");

  return `\uFEFF${csvBody}`;
}

export function triggerFileDownload(params: {
  filename: string;
  content: string;
  mimeType: string;
}): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  try {
    const blob = new Blob([params.content], { type: params.mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = params.filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
