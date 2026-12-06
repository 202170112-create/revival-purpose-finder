import type { AnalysisResult } from "@/lib/analyze.functions";

export const MIN_REQUIREMENTS_LENGTH = 30;
export const MIN_CV_LENGTH = 30;

export type ValidationCandidateInput = {
  id: string;
  candidateName: string;
  cv: string;
};

export type ScreeningValidationResult =
  | { ok: true }
  | {
      ok: false;
      message: string;
      fieldErrors: {
        title?: string;
        requirements?: string;
        cv?: string;
      };
    };

export function validateScreeningInputs(params: {
  title: string;
  requirements: string;
  candidates: ValidationCandidateInput[];
  activeCvDraft?: string;
}): ScreeningValidationResult {
  const title = params.title.trim();
  const requirements = params.requirements.trim();
  const fieldErrors: { title?: string; requirements?: string; cv?: string } = {};

  if (!title) {
    fieldErrors.title = "يرجى إدخال المسمى الوظيفي.";
  }

  if (!requirements) {
    fieldErrors.requirements = "يرجى إدخال متطلبات الوظيفة.";
  } else if (requirements.length < MIN_REQUIREMENTS_LENGTH) {
    fieldErrors.requirements = `نص متطلبات الوظيفة قصير جداً (${requirements.length.toLocaleString("ar")} حرف)؛ الحد الأدنى ${MIN_REQUIREMENTS_LENGTH.toLocaleString("ar")} حرفاً.`;
  }

  if (params.candidates.length === 0) {
    const draftLen = (params.activeCvDraft ?? "").trim().length;
    fieldErrors.cv =
      draftLen > 0 && draftLen < MIN_CV_LENGTH
        ? `نص السيرة الذاتية قصير جداً (${draftLen.toLocaleString("ar")} حرف)؛ الحد الأدنى ${MIN_CV_LENGTH.toLocaleString("ar")} حرفاً.`
        : "يرجى إدخال نص السيرة الذاتية أو رفع ملف سيرة واحدة على الأقل.";
  } else {
    const shortCandidate = params.candidates.find((c) => c.cv.trim().length < MIN_CV_LENGTH);
    if (shortCandidate) {
      fieldErrors.cv = `السيرة الذاتية للمرشح «${shortCandidate.candidateName}» قصيرة جداً (${shortCandidate.cv.trim().length.toLocaleString("ar")} حرف)؛ الحد الأدنى ${MIN_CV_LENGTH.toLocaleString("ar")} حرفاً.`;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      message:
        "يرجى إكمال الحقول الأساسية والتأكد من أن متطلبات الوظيفة والسيرة الذاتية لا تقل عن 30 حرفاً لكل منهما.",
      fieldErrors,
    };
  }

  return { ok: true };
}

export type AutoDecisionTier = "recommended" | "review" | "reject";

export type AutoDecision = {
  tier: AutoDecisionTier;
  label: string;
  reason: string;
};

export function getAutoDecision(result: AnalysisResult): AutoDecision {
  const missingMandatory = result.policy_compliance.filter(
    (item) => item.status === "missing" && item.rule.startsWith("شرط إلزامي:"),
  );

  if (missingMandatory.length > 0) {
    return {
      tier: "reject",
      label: "غير مطابق للمتطلبات الأساسية",
      reason: `غاب شرط إلزامي حاسم في سياسة الشركة (${missingMandatory[0]!.rule.replace("شرط إلزامي:", "").trim()}).`,
    };
  }

  if (result.match_score < 60) {
    return {
      tier: "reject",
      label: "غير مطابق للمتطلبات الأساسية",
      reason: "نسبة التطابق أقل من 60% وفق متطلبات الوظيفة والبيانات المرفقة.",
    };
  }

  if (result.match_score >= 80) {
    return {
      tier: "recommended",
      label: "مُوصى به للمقابلة",
      reason: "تطابق مرتفع (80% فأعلى) مع استيفاء المعايير الأساسية.",
    };
  }

  return {
    tier: "review",
    label: "مرشح محتمل - يحتاج تدقيق",
    reason: "تطابق متوسط (60% إلى 79%)؛ يُنصح بمراجعة الفجوات قبل القرار النهائي.",
  };
}

export type HrDecisionStatus = "approved" | "review" | "rejected";

export const HR_DECISION_OPTIONS: ReadonlyArray<{
  value: HrDecisionStatus;
  label: string;
}> = [
  { value: "approved", label: "اعتماد للمقابلة" },
  { value: "review", label: "وضع قيد المراجعة" },
  { value: "rejected", label: "استبعاد مؤقت" },
];

export function getHrDecisionLabel(status: HrDecisionStatus): string {
  const found = HR_DECISION_OPTIONS.find((opt) => opt.value === status);
  return found ? found.label : "";
}

export type RecommendationSummary = {
  primaryStrength: string;
  topGap: string;
  nextStep: string;
};

export function buildRecommendationSummary(
  result: AnalysisResult,
  hrDecision?: HrDecisionStatus,
): RecommendationSummary {
  const auto = getAutoDecision(result);
  const missingMandatory = result.policy_compliance.find(
    (item) => item.status === "missing" && item.rule.startsWith("شرط إلزامي:"),
  );

  const primaryStrength =
    result.strengths[0] ?? "لا توجد نقاط قوة موثقة بشكل كافٍ في البيانات المدخلة.";

  const topGap = missingMandatory
    ? `${missingMandatory.rule}: ${missingMandatory.note}`
    : (result.gaps[0] ?? "لا توجد فجوات جوهرية مسجلة بناءً على النصوص المدخلة.");

  let nextStep: string;
  if (hrDecision === "approved") {
    nextStep =
      "جدولة مقابلة أولية باستخدام الأسئلة المقترحة والتحقق من بنود الخبرة المذكورة في السيرة.";
  } else if (hrDecision === "review") {
    nextStep = "مراجعة الفجوة المذكورة وطلب توضيح أو مستندات إضافية من المرشح قبل اعتماد المقابلة.";
  } else if (hrDecision === "rejected") {
    nextStep = "حفظ الملف في الأرشيف مع إرسال اعتذار مهني أو تأجيل النظر لوظائف أخرى مناسبة.";
  } else if (auto.tier === "recommended") {
    nextStep =
      "يُوصى باعتماد المرشح للمقابلة الأولية وتجهيز أسئلة التحقق من الخبرة العملية المذكورة.";
  } else if (auto.tier === "review") {
    nextStep = "يُوصى بوضعه قيد المراجعة والتحقق من الفجوات الجوهرية قبل دعوة المقابلة.";
  } else {
    nextStep = "يُوصى بالاستبعاد المؤقت أو البحث عن مرشح أكثر مطابقة للمتطلبات الأساسية.";
  }

  return { primaryStrength, topGap, nextStep };
}

export function validateCandidateNameForSave(candidateName: string): string | null {
  const clean = candidateName.trim();
  if (!clean || /^مرشح(\s+[\d\u0660-\u0669]+)?$/.test(clean) || clean === "مرشح بدون اسم") {
    return "يرجى إدخال اسم المرشح بشكل واضح قبل حفظ السجل.";
  }
  if (clean.length < 2) {
    return "يجب أن يتكون اسم المرشح من حرفين على الأقل قبل الحفظ.";
  }
  return null;
}

export function formatCandidateReport(params: {
  candidateName: string;
  jobTitle: string;
  result: AnalysisResult;
  hrDecision?: HrDecisionStatus;
}): string {
  const { candidateName, jobTitle, result, hrDecision } = params;
  const auto = getAutoDecision(result);
  const summary = buildRecommendationSummary(result, hrDecision);

  const lines: string[] = [
    "=== تقرير تقييم مرشح — منصة نخبة ===",
    `المرشح: ${candidateName}`,
    `المسمى الوظيفي: ${jobTitle}`,
    `نسبة التطابق: ${result.match_score}%`,
    `القرار التلقائي: ${auto.label} (${auto.reason})`,
  ];

  if (hrDecision) {
    lines.push(`قرار مسؤول التوظيف: ${getHrDecisionLabel(hrDecision)}`);
  }

  lines.push(
    "",
    "--- ملخص التوصية المبرر ---",
    `• أبرز نقطة قوة: ${summary.primaryStrength}`,
    `• أبرز فجوة: ${summary.topGap}`,
    `• خطوة المتابعة المقترحة: ${summary.nextStep}`,
  );

  if (result.criteria_breakdown && result.criteria_breakdown.length > 0) {
    lines.push("", "--- تفصيل الدرجات حسب معايير الوظيفة ---");
    for (const item of result.criteria_breakdown) {
      const statusText =
        item.status === "met" ? "مستوفى" : item.status === "partial" ? "جزئي" : "غير مستوفى";
      lines.push(
        `• ${item.criterion} (${item.score}% - ${statusText})`,
        `  المبرر: ${item.justification}`,
        `  الدليل من السيرة: "${item.evidence_quote}"`,
      );
    }
  }

  if (result.policy_compliance.length > 0) {
    lines.push("", "--- توافق مع سياسة الشركة ---");
    for (const item of result.policy_compliance) {
      const statusText =
        item.status === "met" ? "مستوفى" : item.status === "partial" ? "جزئي" : "غير مستوفى";
      lines.push(`• [${statusText}] ${item.rule} — ${item.note}`);
    }
  } else {
    lines.push("", "--- توافق مع سياسة الشركة ---", "• السياسة القياسية للوظيفة");
  }

  lines.push("", "--- نقاط القوة ---");
  for (const s of result.strengths) {
    lines.push(`• ${s}`);
  }

  lines.push("", "--- نقاط النقص والفجوات ---");
  for (const g of result.gaps) {
    lines.push(`• ${g}`);
  }

  lines.push("", "--- أسئلة المقابلة الأولية ---");
  result.interview_questions.forEach((q, i) => {
    lines.push(`${i + 1}. ${q}`);
  });

  lines.push("", "--- خطة التهيئة للأسبوع الأول ---", "الأيام 1-2:");
  for (const d of result.onboarding.days_1_2) {
    lines.push(`• ${d}`);
  }
  lines.push("الأيام 3-5:");
  for (const d of result.onboarding.days_3_5) {
    lines.push(`• ${d}`);
  }

  return lines.join("\n");
}

export async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
