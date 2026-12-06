import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  DEFAULT_HIRING_POLICY,
  formatHiringPolicyForPrompt,
  hiringPolicySchema,
  isCustomHiringPolicyActive,
  type HiringPolicy,
} from "@/lib/hiring-policy";

import {
  answerEvaluationSchema,
  MIN_HANDBOOK_SCENARIO_LENGTH,
  type AnswerEvaluationResult,
} from "@/lib/answer-simulator";
import { MIN_CV_LENGTH, MIN_REQUIREMENTS_LENGTH } from "@/lib/cv-decision";
import { redactCandidatePiiForModel } from "@/lib/pii-redaction";

export const policyComplianceItemSchema = z.object({
  rule: z.string(),
  status: z.enum(["met", "partial", "missing"]),
  note: z.string(),
});
export type PolicyComplianceItem = z.infer<typeof policyComplianceItemSchema>;

export const criterionBreakdownSchema = z.object({
  criterion: z.string(),
  score: z.number().min(0).max(100),
  status: z.enum(["met", "partial", "missing"]),
  justification: z.string(),
  evidence_quote: z.string(),
});
export type CriterionBreakdownItem = z.infer<typeof criterionBreakdownSchema>;

const inputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  requirements: z.string().trim().min(1).max(8000),
  cv: z.string().trim().min(1).max(20000),
  handbook: z.string().trim().max(12000),
  hiringPolicy: hiringPolicySchema.optional(),
  candidateName: z.string().trim().max(200).optional(),
});

const batchCandidateInputSchema = z.object({
  id: z.string().min(1).max(100),
  candidateName: z.string().trim().min(1).max(200),
  cv: z.string().trim().min(1).max(20000),
});

const batchInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  requirements: z.string().trim().min(1).max(8000),
  handbook: z.string().trim().max(12000),
  hiringPolicy: hiringPolicySchema.optional(),
  candidates: z.array(batchCandidateInputSchema).min(1).max(15),
});

export const resultSchema = z.object({
  match_score: z.number().min(0).max(100),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  interview_questions: z.array(z.string()),
  onboarding: z.object({ days_1_2: z.array(z.string()), days_3_5: z.array(z.string()) }),
  policy_compliance: z.array(policyComplianceItemSchema).default([]),
  criteria_breakdown: z.array(criterionBreakdownSchema).default([]),
});
export type AnalysisResult = z.infer<typeof resultSchema>;

export type BatchCandidateResult = {
  id: string;
  candidateName: string;
  cv: string;
  result: AnalysisResult;
  redactedCategories?: string[];
};

const list = { type: "array", items: { type: "string" } };
const schema = {
  type: "object",
  additionalProperties: false,
  required: [
    "match_score",
    "strengths",
    "gaps",
    "interview_questions",
    "onboarding",
    "policy_compliance",
    "criteria_breakdown",
  ],
  properties: {
    match_score: { type: "number" },
    strengths: list,
    gaps: list,
    interview_questions: list,
    onboarding: {
      type: "object",
      additionalProperties: false,
      required: ["days_1_2", "days_3_5"],
      properties: { days_1_2: list, days_3_5: list },
    },
    policy_compliance: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["rule", "status", "note"],
        properties: {
          rule: { type: "string" },
          status: { type: "string", enum: ["met", "partial", "missing"] },
          note: { type: "string" },
        },
      },
    },
    criteria_breakdown: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["criterion", "score", "status", "justification", "evidence_quote"],
        properties: {
          criterion: { type: "string" },
          score: { type: "number" },
          status: { type: "string", enum: ["met", "partial", "missing"] },
          justification: { type: "string" },
          evidence_quote: { type: "string" },
        },
      },
    },
  },
};

function normalizeArabicDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".");
}

const BILINGUAL_EQUIVALENTS: ReadonlyArray<readonly string[]> = [
  ["بكالوريوس", "bachelor", "b.sc", "bsc", "bs", "ba"],
  ["ماجستير", "master", "m.sc", "msc", "mba"],
  ["محاسبة", "محاسب", "accounting", "accountant"],
  ["مالية", "مالي", "finance", "financial"],
  ["إدارة", "ادارة", "management", "administration"],
  ["excel", "إكسل", "اكسل"],
  ["oracle", "أوراكل", "اوراكل"],
  ["sap", "ساب"],
  ["react", "رياكت"],
  ["typescript", "تايب سكريبت"],
  ["english", "إنجليزية", "انجليزية", "إنجليزي", "انجليزي"],
  ["arabic", "عربية", "عربي"],
  ["cpa", "socpa", "cma", "pmp"],
];

function expandBilingualLower(text: string): string {
  const normalized = normalizeArabicDigits(text).toLowerCase();
  const extras: string[] = [];
  for (const group of BILINGUAL_EQUIVALENTS) {
    if (group.some((term) => normalized.includes(term))) {
      extras.push(...group);
    }
  }
  return extras.length > 0 ? `${normalized} ${extras.join(" ")}` : normalized;
}

function estimateCvYearsOfExperience(cvText: string): number {
  const normalized = normalizeArabicDigits(cvText);
  let maxYears = 0;
  const currentYear = new Date().getFullYear();

  if (/(?:خبرة\s*(?:تصل إلى\s*)?(?:سنتين|عامين)|سنتين\s+خبرة|عامين\s+خبرة)/.test(normalized)) {
    maxYears = Math.max(maxYears, 2);
  }
  if (/(?:خبرة\s+سنة\s+واحدة|سنة\s+خبرة)/.test(normalized)) {
    maxYears = Math.max(maxYears, 1);
  }

  const explicitMatches = normalized.matchAll(/(\d+)\s*\+?\s*(?:سنوات|سنة|عام|أعوام|years?)/gi);
  for (const match of explicitMatches) {
    const num = Number(match[1]);
    if (!Number.isNaN(num) && num <= 45) {
      maxYears = Math.max(maxYears, num);
    }
  }

  let totalRangeYears = 0;
  const rangeMatches = normalized.matchAll(
    /(20\d{2}|19\d{2})\s*[-–—/إلى]+\s*(20\d{2}|19\d{2}|الآن|حتى الآن|present|now)/gi,
  );
  for (const match of rangeMatches) {
    const start = Number(match[1]);
    const endRaw = (match[2] ?? "").toLowerCase();
    const end =
      endRaw.includes("الآن") || endRaw.includes("present") || endRaw.includes("now")
        ? currentYear
        : Number(endRaw);
    if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start && end - start <= 45) {
      totalRangeYears += Math.max(1, end - start);
    }
  }

  return Math.max(maxYears, totalRangeYears);
}

export function evaluatePolicyComplianceLocal(
  cvText: string,
  policy: HiringPolicy,
): PolicyComplianceItem[] {
  if (!isCustomHiringPolicyActive(policy)) return [];

  const cvLower = expandBilingualLower(cvText);
  const checks: PolicyComplianceItem[] = [];
  const stopWords = new Set([
    "في",
    "من",
    "إلى",
    "على",
    "عن",
    "مع",
    "أو",
    "و",
    "لا",
    "إذا",
    "لم",
    "تتوفر",
    "يتوفر",
    "تقل",
    "بشدة",
    "استبعاد",
    "خفض",
    "التقييم",
    "أولوية",
    "لمن",
    "لديه",
    "عمل",
    "ميزة",
    "إضافية",
    "الأقل",
    "مستوى",
    "بمستوى",
    "إجادة",
    "توفر",
    "شرط",
    "يجب",
    "بدون",
    "حالة",
  ]);

  const extractTokens = (text: string) =>
    normalizeArabicDigits(text)
      .toLowerCase()
      .split(/[\s،,.;:()/-]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2 && !stopWords.has(t));

  if (policy.education.trim()) {
    const tokens = extractTokens(policy.education);
    const matched = tokens.filter((t) => cvLower.includes(t));
    const ratio = tokens.length > 0 ? matched.length / tokens.length : 0;
    const hasDegree = /بكالوريوس|ماجستير|دكتوراه|دبلوم|bachelor|master/i.test(cvText);
    const status: PolicyComplianceItem["status"] =
      ratio >= 0.4 || (hasDegree && matched.length >= 1)
        ? "met"
        : hasDegree || matched.length >= 1
          ? "partial"
          : "missing";
    checks.push({
      rule: `المؤهل العلمي: ${policy.education.trim()}`,
      status,
      note:
        status === "met"
          ? "يتوافق المؤهل العلمي المذكور في السيرة مع متطلب الشركة."
          : status === "partial"
            ? "يوجد مؤهل جامعي عام لكن لم يتطابق التخصص أو الشهادة المهنية بالكامل."
            : "لم يُذكر المؤهل أو الشهادة المطلوبة بوضوح في السيرة الذاتية.",
    });
  }

  if (policy.minYearsExperience > 0 || policy.experienceField.trim()) {
    const estimatedYears = estimateCvYearsOfExperience(cvText);
    const fieldTokens = policy.experienceField.trim() ? extractTokens(policy.experienceField) : [];
    const fieldMatched = fieldTokens.filter((t) => cvLower.includes(t));
    const fieldOk =
      fieldTokens.length === 0 || fieldMatched.length / Math.max(fieldTokens.length, 1) >= 0.25;
    const yearsOk = policy.minYearsExperience === 0 || estimatedYears >= policy.minYearsExperience;

    const status: PolicyComplianceItem["status"] =
      yearsOk && fieldOk
        ? "met"
        : estimatedYears > 0 && (yearsOk || fieldOk)
          ? "partial"
          : "missing";

    const ruleLabel =
      policy.minYearsExperience > 0
        ? `الخبرة المطلوبة: ${policy.minYearsExperience} سنوات فأكثر${policy.experienceField.trim() ? ` (${policy.experienceField.trim()})` : ""}`
        : `مجال الخبرة: ${policy.experienceField.trim()}`;

    checks.push({
      rule: ruleLabel,
      status,
      note:
        status === "met"
          ? estimatedYears > 0
            ? `تُقدّر الخبرة بنحو ${estimatedYears} سنوات مع تطابق في المجال المطلوب.`
            : "تتوفر خبرة متوافقة مع المجال المطلوب."
          : status === "partial"
            ? `الخبرة المقدّرة (${estimatedYears} سنوات) أو المجال يحققان جزءاً من الشرط فقط.`
            : `الخبرة المذكورة (${estimatedYears} سنوات) أقل من الحد الأدنى المطلوب (${policy.minYearsExperience} سنوات) أو غير واضحة.`,
    });
  }

  for (const language of policy.languages) {
    const lowerLang = language.toLowerCase();
    const isEnglish = lowerLang.includes("إنجليز") || lowerLang.includes("english");
    const isArabic = lowerLang.includes("عرب") || lowerLang.includes("arabic");

    let status: PolicyComplianceItem["status"] = "missing";
    let note = "لم يُذكر مستوى هذه اللغة في السيرة الذاتية.";

    if (isEnglish) {
      const hasEnglishMention = /إنجليزية|انجليزية|english/i.test(cvText);
      const hasStrongLevel = /ممتاز|متقدم|جيد جداً|جيد جدا|بطلاقة|fluent|advanced|very good/i.test(
        cvText,
      );
      const hasGoodLevel = /جيد|مقبول|good|intermediate/i.test(cvText);
      if (hasEnglishMention && (hasStrongLevel || (!lowerLang.includes("متقدم") && hasGoodLevel))) {
        status = "met";
        note = "ذكرت السيرة إجادة اللغة الإنجليزية بمستوى مناسب لمتطلب الشركة.";
      } else if (hasEnglishMention) {
        status = "partial";
        note = "ذُكرت اللغة الإنجليزية لكن المستوى الموضح قد لا يبلغ الدرجة المطلوبة.";
      }
    } else if (isArabic) {
      const hasArabicText = /[\u0600-\u06FF]/.test(cvText);
      if (hasArabicText || /عربية|arabic/i.test(cvText)) {
        status = "met";
        note = "السيرة تثبت التمكن من اللغة العربية.";
      }
    } else {
      const tokens = extractTokens(language);
      const matched = tokens.filter((t) => cvLower.includes(t));
      if (matched.length >= Math.max(1, Math.ceil(tokens.length * 0.5))) {
        status = "met";
        note = "وردت إشارة مباشرة لهذه اللغة في السيرة.";
      } else if (matched.length > 0) {
        status = "partial";
        note = "ورد ذكر جزئي للغة دون تأكيد المستوى.";
      }
    }

    checks.push({
      rule: `اللغة: ${language}`,
      status,
      note,
    });
  }

  for (const mandatory of policy.mandatoryRules) {
    const normalizedMandatory = normalizeArabicDigits(mandatory);
    const tokens = extractTokens(mandatory);
    const isEnglishDealbreaker =
      mandatory.includes("إنجليز") || mandatory.toLowerCase().includes("english");
    const yearsMatch = normalizedMandatory.match(/(\d+)\s*(?:سنوات|سنة|عام)/);
    const requiredRuleYears = yearsMatch
      ? Number(yearsMatch[1])
      : /سنتين|عامين/.test(normalizedMandatory)
        ? 2
        : policy.minYearsExperience;
    const isYearsDealbreaker = /\d+\s*(?:سنوات|سنة)|سنتين|خبرة/.test(normalizedMandatory);

    let status: PolicyComplianceItem["status"] = "missing";
    let note = "لم يثبت استيفاء هذا الشرط الإلزامي داخل نص السيرة.";

    if (isEnglishDealbreaker) {
      const engCheck = checks.find((c) => c.rule.includes("إنجليز"));
      if (engCheck) {
        status = engCheck.status;
        note =
          status === "met"
            ? "المرشح مستوفٍ لشرط اللغة الإنجليزية الإلزامي."
            : "عدم استيفاء مستوى اللغة الإنجليزية المطلوب يؤثر مباشرة على التقييم والترتيب.";
      } else {
        const hasEnglishMention = /إنجليزية|انجليزية|إنجليزي|انجليزي|english/i.test(cvText);
        const hasStrongLevel = /ممتاز|متقدم|جيد جداً|جيد جدا|بطلاقة|fluent|advanced|very good/i.test(
          cvText,
        );
        if (hasEnglishMention && hasStrongLevel) {
          status = "met";
          note = "المرشح مستوفٍ لشرط اللغة الإنجليزية الإلزامي.";
        } else if (hasEnglishMention) {
          status = "partial";
          note = "ذُكرت اللغة الإنجليزية بمستوى غير كافٍ مقارنة بالشرط الإلزامي.";
        }
      }
    } else if (isYearsDealbreaker && requiredRuleYears > 0) {
      const expYears = estimateCvYearsOfExperience(cvText);
      if (expYears >= requiredRuleYears) {
        status = "met";
        note = `المرشح يمتلك خبرة تقارب ${expYears} سنوات وتستوفي الحد الأدنى الإلزامي.`;
      } else if (expYears > 0) {
        status = "partial";
        note = `الخبرة المقدّرة (${expYears} سنوات) أقل من المدة الإلزامية المطلوبة (${requiredRuleYears} سنوات).`;
      } else {
        note = `لم يثبت تحقق ${requiredRuleYears} سنوات خبرة في السيرة.`;
      }
    } else {
      const matched = tokens.filter((t) => cvLower.includes(t));
      const ratio = tokens.length > 0 ? matched.length / tokens.length : 0;
      if (ratio >= 0.35 || matched.length >= 2) {
        status = "met";
        note = "تتوفر دلائل واضحة في السيرة تحقق هذا الشرط الإلزامي.";
      } else if (matched.length >= 1) {
        status = "partial";
        note = "تتوفر إشارة جزئية تحتاج تحققاً خلال المقابلة.";
      }
    }

    checks.push({
      rule: `شرط إلزامي: ${mandatory}`,
      status,
      note,
    });
  }

  if (policy.customNotes.trim()) {
    const tokens = extractTokens(policy.customNotes);
    const matched = tokens.filter((t) => cvLower.includes(t));
    const ratio = tokens.length > 0 ? matched.length / tokens.length : 0;
    const status: PolicyComplianceItem["status"] =
      ratio >= 0.3 ? "met" : matched.length >= 1 ? "partial" : "missing";
    checks.push({
      rule: "ملاحظات سياسة الشركة الإضافية",
      status,
      note:
        status === "met"
          ? "يتطابق ملف المرشح مع التفضيلات الإضافية لسياسة الشركة."
          : status === "partial"
            ? "يتوافق جزئياً مع التفضيلات الإضافية المذكورة في السياسة."
            : "لم تظهر مؤشرات مباشرة في السيرة حول الملاحظات الإضافية.",
    });
  }

  return checks;
}

function buildLocalAnalysis(data: z.infer<typeof inputSchema>): AnalysisResult {
  const cvLower = expandBilingualLower(data.cv);
  const policy = data.hiringPolicy ?? DEFAULT_HIRING_POLICY;
  const requirementLines = data.requirements
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s\-•*]+/, "").trim())
    .filter(Boolean);

  const stopWords = new Set([
    "في",
    "من",
    "إلى",
    "على",
    "عن",
    "مع",
    "أو",
    "و",
    "لا",
    "تقل",
    "الأقل",
    "إجادة",
    "إتقان",
    "معرفة",
    "خبرة",
    "مهارات",
    "برنامج",
    "شهادة",
    "ميزة",
    "إضافية",
    "فأكثر",
  ]);

  const cvLines = data.cv
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s\-•*]+/, "").trim())
    .filter((line) => line.length >= 4 && !line.includes("[مرشح مخفي الهوية]"));

  const strengths: string[] = [];
  const gaps: string[] = [];
  const criteriaBreakdown: CriterionBreakdownItem[] = [];

  for (const req of requirementLines) {
    const tokens = normalizeArabicDigits(req)
      .toLowerCase()
      .split(/[\s،,.;:()/-]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2 && !stopWords.has(t));

    const matchedTokens = tokens.filter((token) => cvLower.includes(token));
    const ratio = tokens.length > 0 ? matchedTokens.length / tokens.length : 0;

    const scoredLines = cvLines
      .map((line) => {
        const lineLower = expandBilingualLower(line);
        const hits = matchedTokens.filter((tok) => lineLower.includes(tok)).length;
        return { line, hits };
      })
      .sort((a, b) => b.hits - a.hits);

    const bestLine = scoredLines[0]?.hits ? scoredLines[0].line.slice(0, 140) : "";

    if (ratio >= 0.4 || matchedTokens.length >= 2) {
      const score = Math.min(98, Math.round(74 + ratio * 24));
      criteriaBreakdown.push({
        criterion: req,
        score,
        status: "met",
        justification: `استوفى المرشح هذا المعيار بتحقيق تطابق واضح مع عناصره (${matchedTokens.slice(0, 3).join("، ")}).`,
        evidence_quote: bestLine || "وردت إشارة مباشرة مطابقة داخل السيرة الذاتية.",
      });
      strengths.push(
        bestLine
          ? `توافق مع متطلب «${req}» — دليل من السيرة: «${bestLine.slice(0, 120)}»`
          : `وردت إشارة في السيرة تطابق متطلب: ${req}`,
      );
    } else if (matchedTokens.length === 1) {
      const score = 48;
      criteriaBreakdown.push({
        criterion: req,
        score,
        status: "partial",
        justification: `توفر دليل جزئي فقط حول «${matchedTokens[0]}» ولا يكفي لتأكيد استيفاء كامل المعيار.`,
        evidence_quote: bestLine || `ذكر جزئي للمصطلح (${matchedTokens[0]}) في السيرة.`,
      });
      gaps.push(
        `لا تتوفر بيانات كافية في السيرة للحكم بدقة على متطلب «${req}» (ذُكر فقط: ${matchedTokens[0]}).`,
      );
    } else {
      criteriaBreakdown.push({
        criterion: req,
        score: 12,
        status: "missing",
        justification: "لم يُعثر في السيرة الذاتية المرفقة على دليل صريح يغطي هذا المتطلب.",
        evidence_quote: "لم يرد اقتباس مطابق في السيرة الذاتية.",
      });
      gaps.push(`لم يرد دليل مباشر في السيرة الذاتية حول متطلب: ${req}`);
    }
  }

  const policyCompliance = evaluatePolicyComplianceLocal(data.cv, policy);
  for (const check of policyCompliance) {
    if (check.status === "met") {
      strengths.push(`استيفاء سياسة الشركة (${check.rule}) — ${check.note}`);
    } else if (check.status === "missing") {
      gaps.push(`عدم استيفاء شرط سياسة الشركة: ${check.rule} (${check.note})`);
    } else {
      gaps.push(`بيانات جزئية غير مكتملة لبند سياسة الشركة: ${check.rule} (${check.note})`);
    }
  }

  if (strengths.length === 0) {
    strengths.push(
      `لا تتوفر دلائل صريحة كافية في نص السيرة لتأكيد نقاط قوة مطابقة لمتطلبات ${data.title}.`,
    );
  }
  if (gaps.length === 0) {
    gaps.push("لم تُرصد فجوات صريحة مقارنة ببنود متطلبات الوظيفة وسياسة الشركة المدخلة.");
  }

  const criteriaAvg =
    criteriaBreakdown.length > 0
      ? Math.round(
          criteriaBreakdown.reduce((acc, c) => acc + c.score, 0) / criteriaBreakdown.length,
        )
      : 55;
  let matchScore = criteriaAvg;

  if (policyCompliance.length > 0) {
    const policyPoints = policyCompliance.reduce((acc, item) => {
      if (item.status === "met") return acc + 1;
      if (item.status === "partial") return acc + 0.5;
      return acc;
    }, 0);
    const policyRatio = policyPoints / policyCompliance.length;
    const missingMandatoryCount = policyCompliance.filter(
      (item) => item.status === "missing" && item.rule.startsWith("شرط إلزامي:"),
    ).length;
    const missingCoreCount = policyCompliance.filter((item) => item.status === "missing").length;

    matchScore = Math.round(matchScore * 0.5 + policyRatio * 100 * 0.5);
    matchScore -=
      missingMandatoryCount * 15 + Math.max(0, missingCoreCount - missingMandatoryCount) * 6;
  }

  const baseScore = Math.max(15, Math.min(98, matchScore));

  // Generate interview questions specifically anchored to uncovered gaps between CV and requirements
  const gapCriteria = criteriaBreakdown.filter((c) => c.status !== "met");
  const gapPolicy = policyCompliance.filter((p) => p.status !== "met");
  const interviewQuestions: string[] = [];

  for (const item of gapCriteria.slice(0, 3)) {
    interviewQuestions.push(
      item.status === "missing"
        ? `فجوة مرصودة في متطلب «${item.criterion}»: لم يرد في سيرتك تطبيق عملي لهذا البند؛ هل يمكنك مشاركة موقف عملي أو مشروع تغطي به هذا المتطلب؟`
        : `تحقق من بند «${item.criterion}»: ذكرت السيرة إشارة جزئية فقط (${item.evidence_quote.slice(0, 60)})؛ ما مستوى ممارستك الفعلية لهذا البند؟`,
    );
  }

  for (const pol of gapPolicy) {
    if (interviewQuestions.length >= 4) break;
    interviewQuestions.push(
      `فجوة في سياسة الشركة (${pol.rule}): ${pol.note} كيف تستطيع استيفاء هذا الشرط عملياً عند المباشرة؟`,
    );
  }

  if (interviewQuestions.length < 3) {
    interviewQuestions.push(
      `في مهام ${data.title}، ما أصعب تحدٍ واجهته مرتبطاً بمتطلبات الوظيفة وكيف تعاملت معه بالخطوات والنتائج؟`,
    );
  }
  while (interviewQuestions.length < 3) {
    interviewQuestions.push(
      `كيف تخطط لتطبيق متطلبات ${data.title} خلال الشهر الأول وفق أولويات العمل المعلنة؟`,
    );
  }

  const handbookLines = data.handbook
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s\-•*]+/, "").trim())
    .filter((line) => line.length > 0 && !line.endsWith(":"));

  const days12 = handbookLines.filter((line) =>
    /اليوم\s*(?:الأول|الاول|الثاني|1|2)\b|أول\s*يوم/i.test(line),
  );
  const days35 = handbookLines.filter((line) =>
    /اليوم\s*(?:الثالث|الرابع|الخامس|3|4|5)\b|يُمنع|يمنع|تدريب الصلاحيات/i.test(line),
  );

  const onboarding =
    handbookLines.length === 0
      ? {
          days_1_2: ["غير مذكور في دليل العمل المرفق"],
          days_3_5: ["غير مذكور في دليل العمل المرفق"],
        }
      : {
          days_1_2: days12.length > 0 ? days12 : ["غير مذكور في دليل العمل المرفق"],
          days_3_5: days35.length > 0 ? days35 : ["غير مذكور في دليل العمل المرفق"],
        };

  return applyHiringPolicyToAnalysis(
    {
      match_score: baseScore,
      strengths: strengths.slice(0, 8),
      gaps: gaps.slice(0, 8),
      interview_questions: interviewQuestions.slice(0, 5),
      onboarding,
      policy_compliance: policyCompliance,
      criteria_breakdown: criteriaBreakdown,
    },
    policy,
    data.cv,
  );
}

const STATUS_RANK: Record<PolicyComplianceItem["status"], number> = {
  missing: 0,
  partial: 1,
  met: 2,
};

export function applyHiringPolicyToAnalysis(
  result: AnalysisResult,
  policy: HiringPolicy,
  cvText: string,
): AnalysisResult {
  if (!isCustomHiringPolicyActive(policy)) {
    return {
      ...result,
      match_score: Math.max(0, Math.min(100, Math.round(result.match_score))),
      policy_compliance: [],
    };
  }

  const localChecks = evaluatePolicyComplianceLocal(cvText, policy);
  const aiChecks = result.policy_compliance;

  const mergedChecks: PolicyComplianceItem[] = localChecks.map((localItem) => {
    const cleanRuleCore = localItem.rule.replace(/^شرط إلزامي:\s*/, "").trim();
    const matchedAi = aiChecks.find((aiItem) => {
      const aiCore = aiItem.rule.replace(/^شرط إلزامي:\s*/, "").trim();
      return (
        aiItem.rule === localItem.rule ||
        aiCore === cleanRuleCore ||
        aiCore.includes(cleanRuleCore.slice(0, 12)) ||
        cleanRuleCore.includes(aiCore.slice(0, 12))
      );
    });

    if (!matchedAi) return localItem;

    // Preserve deterministic "missing" when a verifiable rule (years/language/mandatory) is absent,
    // otherwise take the stricter status so AI cannot inflate past hard company rules.
    const finalStatus =
      STATUS_RANK[localItem.status] <= STATUS_RANK[matchedAi.status]
        ? localItem.status
        : matchedAi.status;

    return {
      rule: localItem.rule,
      status: finalStatus,
      note: matchedAi.note.trim() || localItem.note,
    };
  });

  if (mergedChecks.length === 0) {
    return result;
  }

  const metCount = mergedChecks.filter((c) => c.status === "met").length;
  const partialCount = mergedChecks.filter((c) => c.status === "partial").length;
  const missingMandatory = mergedChecks.filter(
    (c) => c.status === "missing" && c.rule.startsWith("شرط إلزامي:"),
  );
  const missingCore = mergedChecks.filter(
    (c) =>
      c.status === "missing" &&
      !c.rule.startsWith("شرط إلزامي:") &&
      !c.rule.startsWith("ملاحظات سياسة الشركة"),
  );
  const missingNotes = mergedChecks.filter(
    (c) => c.status === "missing" && c.rule.startsWith("ملاحظات سياسة الشركة"),
  );

  const complianceScore = Math.round(((metCount + partialCount * 0.5) / mergedChecks.length) * 100);
  let calibrated = Math.round(result.match_score * 0.55 + complianceScore * 0.45);
  calibrated -=
    missingMandatory.length * 22 +
    missingCore.length * 9 +
    missingNotes.length * 3 +
    partialCount * 3;

  if (missingMandatory.length > 0) {
    calibrated = Math.min(calibrated, 45);
  } else if (
    missingCore.length >= 2 ||
    (mergedChecks.length > 0 && missingCore.length / mergedChecks.length >= 0.5)
  ) {
    calibrated = Math.min(calibrated, 58);
  } else if (missingCore.length === 1) {
    calibrated = Math.min(calibrated, 76);
  }

  calibrated = Math.max(12, Math.min(98, calibrated));

  const updatedGaps = [...result.gaps];
  for (const missed of [...missingMandatory, ...missingCore]) {
    const core = missed.rule.replace(/^شرط إلزامي:\s*/, "").trim();
    const alreadyMentioned = updatedGaps.some((g) => g.includes(core));
    if (!alreadyMentioned) {
      updatedGaps.unshift(`عدم استيفاء بند سياسة الشركة (${missed.rule}): ${missed.note}`);
    }
  }

  return {
    ...result,
    match_score: calibrated,
    gaps: updatedGaps.slice(0, 8),
    policy_compliance: mergedChecks,
  };
}

async function evaluateSingleCandidate(data: z.infer<typeof inputSchema>): Promise<{
  result: AnalysisResult;
  redactedCategories: string[];
}> {
  const redaction = redactCandidatePiiForModel({
    cvText: data.cv,
    ...(data.candidateName ? { candidateName: data.candidateName } : {}),
  });
  const modelSafeData = {
    ...data,
    cv: redaction.sanitizedText || data.cv,
  };

  const policy = modelSafeData.hiringPolicy ?? DEFAULT_HIRING_POLICY;
  const formattedPolicy = formatHiringPolicyForPrompt(policy);
  const policyActive = isCustomHiringPolicyActive(policy);

  const { collectAiResponse } = await import("@/lib/ai-response.server");
  const text = await collectAiResponse({
    model: "openai/gpt-6-astra",
    instructions: `أنت خبير موارد بشرية. حلّل السيرة الذاتية المجرّدة من البيانات الشخصية مقابل الوصف الوظيفي وسياسة التوظيف الخاصة بالشركة بدقة تامة ودون اختلاق أي معلومة غير موجودة صراحة في النصوص المدخلة:
- اعتمد حصرياً على نصوص (متطلبات الوظيفة، السيرة الذاتية، سياسة التوظيف، ومقتطف دليل العمل الداخلي). يُمنع منعاً باتاً اختلاق مهارات أو شهادات أو سياسات أو مهام من خارج المدخلات.
- match_score رقم من 0 إلى 100.
- في criteria_breakdown قدّم تفصيلاً مستقلاً لكل معيار من متطلبات الوظيفة يتضمن: criterion (نص المعيار)، score (من 0 إلى 100)، status (met أو partial أو missing)، justification (تبرير واضح بالعربية لسبب الدرجة)، وevidence_quote (اقتباس حرفي مباشر من السيرة الذاتية كدليل، أو "لم يرد اقتباس مطابق في السيرة الذاتية" عند عدم توفره).
- اربط كل نقطة في strengths وgaps بدليل صريح ومباشر من السيرة الذاتية أو متطلبات الوظيفة.
- إذا لم تتوفر بيانات كافية للحكم بدقة على متطلب أو بند معين، اكتب بوضوح: "لا تتوفر بيانات كافية في السيرة المرفقة للحكم بدقة" بدلاً من التخمين.
- ${
      policyActive
        ? "أعطِ وزناً ثقيلاً للالتزام بسياسة التوظيف الخاصة بالشركة عند حساب match_score؛ اخفض التقييم بشدة إذا لم يستوفِ المرشح الشروط الإلزامية أو الحد الأدنى للخبرة أو اللغات المطلوبة."
        : "إذا لم توجد سياسة مخصصة للشركة فاجعل policy_compliance مصفوفة فارغة []."
    }
- في policy_compliance أدرج فحصاً واضحاً لكل قاعدة في سياسة التوظيف (المؤهل العلمي، سنوات الخبرة، اللغات، الشروط الإلزامية) مع status بقيمة met أو partial أو missing وnote توضح الدليل المباشر من السيرة أو عدم توفره.
- في interview_questions اكتب 3 إلى 5 أسئلة مقابلة مبنية مباشرة على الفجوات ونقاط النقص المكتشفة بين السيرة الذاتية ومتطلبات الوظيفة وسياسة الشركة.
- خطة التهيئة للأسبوع الأول (days_1_2 وdays_3_5): اعتمد حصرياً على ما ورد في "مقتطف دليل العمل الداخلي". إذا كان المقتطف فارغاً أو لا يغطي يوماً أو إجراءً معيناً في أيام 1-2 أو 3-5، فاكتب صراحة في تلك المصفوفة: "غير مذكور في دليل العمل المرفق" ولا تخترع أي إجراءات بديلة. اكتب كل النصوص بالعربية.`,
    input: `المسمى الوظيفي:\n${modelSafeData.title}\n\nالوصف الوظيفي ومتطلبات الوظيفة:\n${modelSafeData.requirements}\n\nسياسة التوظيف الخاصة بالشركة:\n${formattedPolicy}\n\nالسيرة الذاتية (بعد إخفاء الاسم والصورة والجنس والعمر والحالة الاجتماعية):\n${modelSafeData.cv}\n\nمقتطف دليل العمل الداخلي:\n${modelSafeData.handbook || "(فارغ)"}`,
    text: { format: { type: "json_schema", name: "cv_analysis", schema, strict: true } },
  });

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(text);
  } catch {
    throw new Error("أعاد النموذج استجابة غير صالحة للقراءة.");
  }

  const parsed = resultSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error("أعاد النموذج نتيجة غير مكتملة البنية.");
  }

  const localFallbackBreakdown = buildLocalAnalysis(modelSafeData).criteria_breakdown;
  const finalCriteria =
    parsed.data.criteria_breakdown.length > 0
      ? parsed.data.criteria_breakdown.map((item) => ({
          ...item,
          score: Math.max(0, Math.min(100, Math.round(item.score))),
        }))
      : localFallbackBreakdown;

  return {
    result: applyHiringPolicyToAnalysis(
      {
        ...parsed.data,
        match_score: Math.round(parsed.data.match_score),
        criteria_breakdown: finalCriteria,
      },
      policy,
      modelSafeData.cv,
    ),
    redactedCategories: redaction.removedCategories,
  };
}

export const analyzeCv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => d)
  .handler(
    async ({
      data,
      context,
    }): Promise<{ ok: true; result: AnalysisResult } | { ok: false; error: string }> => {
      try {
        const store = await import("@/lib/security-store.server");
        const claims = context.claims as unknown as Record<string, unknown>;
        const { role } = await store.ensureAuthenticatedProfile({
          userId: context.userId,
          email: typeof claims["email"] === "string" ? claims["email"] : "",
          fullName: typeof claims["full_name"] === "string" ? claims["full_name"] : "مستخدم نخبة",
          avatarUrl: null,
        });
        if (role === "candidate" || role === "viewer") {
          return {
            ok: false,
            error: "ليس لديك صلاحية لتحليل السير الذاتية أو استعراض نتائج الفرز.",
          };
        }
        const parsed = inputSchema.safeParse(data);
        if (!parsed.success) {
          return {
            ok: false,
            error: "يرجى إكمال المسمى الوظيفي ومتطلبات الوظيفة والسيرة الذاتية قبل التحليل.",
          };
        }
        if (
          parsed.data.requirements.length < MIN_REQUIREMENTS_LENGTH ||
          parsed.data.cv.length < MIN_CV_LENGTH
        ) {
          return {
            ok: false,
            error: "يرجى التأكد من أن متطلبات الوظيفة والسيرة الذاتية لا تقل عن 30 حرفاً لكل منهما.",
          };
        }
        const { result } = await evaluateSingleCandidate(parsed.data);
        return { ok: true, result };
      } catch (e) {
        console.error("analyzeCv failed", e);
        return { ok: false, error: "تعذّر إكمال التحليل حالياً. يمكنك إعادة المحاولة." };
      }
    },
  );

export const analyzeCvBatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => d)
  .handler(
    async ({
      data,
      context,
    }): Promise<{ ok: true; results: BatchCandidateResult[] } | { ok: false; error: string }> => {
      try {
        const store = await import("@/lib/security-store.server");
        const claims = context.claims as unknown as Record<string, unknown>;
        const { role } = await store.ensureAuthenticatedProfile({
          userId: context.userId,
          email: typeof claims["email"] === "string" ? claims["email"] : "",
          fullName: typeof claims["full_name"] === "string" ? claims["full_name"] : "مستخدم نخبة",
          avatarUrl: null,
        });
        if (role === "candidate" || role === "viewer") {
          return {
            ok: false,
            error: "ليس لديك صلاحية لتحليل السير الذاتية أو استعراض نتائج الفرز.",
          };
        }
        const parsed = batchInputSchema.safeParse(data);
        if (!parsed.success) {
          return {
            ok: false,
            error: "يرجى إكمال الحقول الأساسية والتأكد من إضافة سيرة ذاتية صالحة واحدة على الأقل.",
          };
        }

        if (parsed.data.requirements.length < MIN_REQUIREMENTS_LENGTH) {
          return {
            ok: false,
            error: "نص متطلبات الوظيفة قصير جداً؛ يجب ألا يقل عن 30 حرفاً.",
          };
        }

        const shortCandidate = parsed.data.candidates.find(
          (candidate) => candidate.cv.length < MIN_CV_LENGTH,
        );
        if (shortCandidate) {
          return {
            ok: false,
            error: `السيرة الذاتية للمرشح «${shortCandidate.candidateName}» تقل عن 30 حرفاً؛ يرجى إكمال النص قبل التحليل.`,
          };
        }

        const evaluated = await Promise.all(
          parsed.data.candidates.map(async (candidate) => {
            const { result, redactedCategories } = await evaluateSingleCandidate({
              title: parsed.data.title,
              requirements: parsed.data.requirements,
              handbook: parsed.data.handbook,
              cv: candidate.cv,
              candidateName: candidate.candidateName,
              ...(parsed.data.hiringPolicy ? { hiringPolicy: parsed.data.hiringPolicy } : {}),
            });
            return {
              id: candidate.id,
              candidateName: candidate.candidateName,
              cv: candidate.cv,
              result,
              redactedCategories,
            };
          }),
        );

        const sorted = [...evaluated].sort((a, b) => b.result.match_score - a.result.match_score);
        return { ok: true, results: sorted };
      } catch (e) {
        console.error("analyzeCvBatch failed", e);
        return { ok: false, error: "تعذّر إكمال التحليل والترتيب حالياً. يمكنك إعادة المحاولة." };
      }
    },
  );

const answerEvalInputSchema = z.object({
  handbook: z.string().trim().min(1).max(12000),
  scenarioQuestion: z.string().trim().min(1).max(1500),
  sourceExcerpt: z.string().trim().min(1).max(2000),
  candidateAnswer: z.string().trim().min(1).max(4000),
});

const answerEvalJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["score", "status", "correct_points", "missing_or_conflicting", "corrective_guidance"],
  properties: {
    score: { type: "number" },
    status: {
      type: "string",
      enum: ["مطابق للدليل", "مطابق جزئياً", "غير مطابق / مخالف للدليل"],
    },
    correct_points: list,
    missing_or_conflicting: list,
    corrective_guidance: { type: "string" },
  },
};

function evaluateAnswerLocally(
  data: z.infer<typeof answerEvalInputSchema>,
): AnswerEvaluationResult {
  const answer = data.candidateAnswer.trim();
  const answerLower = answer.toLowerCase();
  const excerpt = data.sourceExcerpt.trim();

  const stopWords = new Set([
    "في",
    "من",
    "إلى",
    "على",
    "عن",
    "مع",
    "أو",
    "و",
    "لا",
    "ثم",
    "أن",
    "قبل",
    "بعد",
    "أي",
    "ما",
    "هذا",
    "هذه",
    "اليوم",
    "الأول",
    "الثاني",
    "الثالث",
    "الرابع",
    "الخامس",
  ]);

  const rawBody = excerpt.includes(":") ? excerpt.slice(excerpt.indexOf(":") + 1).trim() : excerpt;
  const clauses = rawBody
    .split(/[،,؛;]/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 4);

  const targetClauses = clauses.length > 0 ? clauses : [rawBody];
  const isProhibitionRule = /يُمنع|يمنع|لا يجوز|محظور|قبل إكمال/.test(excerpt);
  const mentionsRefusalOrCompliance =
    /أرفض|لا أعتمد|لن أعتمد|عدم اعتماد|أمتنع|يمتنع|يمنع|يُمنع|إكمال تدريب|بعد التدريب|الانتظار|تأجيل|الصلاحيات|مراجعة المدير|لا يجوز/.test(
      answerLower,
    );
  const contradictsProhibition =
    isProhibitionRule &&
    /(?:أعتمد|سأعتمد|أوافق|أنفذ)\s+(?:القيد|الطلب)?\s*(?:فوراً|مباشرة|الآن|بدون تدريب|قبل التدريب)/.test(
      answerLower,
    ) &&
    !/لا\s+أعتمد|لن\s+أعتمد|لا\s+أوافق/.test(answerLower);

  const correctPoints: string[] = [];
  const missingOrConflicting: string[] = [];

  if (contradictsProhibition) {
    missingOrConflicting.push(
      `مخالفة صريحة لبند الدليل: «${excerpt}»، حيث يشير النص إلى الموافقة أو التنفيذ الفوري دون استيفاء الشرط.`,
    );
  } else if (isProhibitionRule && mentionsRefusalOrCompliance) {
    correctPoints.push(`التزام صحيح بالضابط المنصوص عليه في الدليل: «${excerpt}».`);
  }

  for (const clause of targetClauses) {
    const tokens = clause
      .toLowerCase()
      .split(/[\s،,.;:()/-]+/)
      .map((t) => t.replace(/^ال/, "").trim())
      .filter((t) => t.length >= 2 && !stopWords.has(t));

    const matched = tokens.filter((tok) => answerLower.includes(tok));
    const ratio = tokens.length > 0 ? matched.length / tokens.length : 0;

    if (ratio >= 0.4 || matched.length >= 2) {
      correctPoints.push(`أشارت الإجابة إلى بند الدليل: «${clause}»`);
    } else {
      missingOrConflicting.push(`لم تغطِّ الإجابة بوضوح بند الدليل: «${clause}»`);
    }
  }

  if (correctPoints.length === 0) {
    correctPoints.push("لم تُرصد نقاط مطابقة واضحة بين الإجابة ونص مقتطف دليل العمل المرفق.");
  }
  if (missingOrConflicting.length === 0) {
    missingOrConflicting.push(
      "لا توجد عناصر ناقصة أو مخالفة مقارنة بالمقتطف المحدد في دليل العمل.",
    );
  }

  const matchedClauseCount =
    targetClauses.length - missingOrConflicting.filter((m) => m.startsWith("لم تغطِّ")).length;
  let score = Math.round((matchedClauseCount / Math.max(targetClauses.length, 1)) * 85);

  if (isProhibitionRule && mentionsRefusalOrCompliance && !contradictsProhibition) {
    score = Math.max(score, 85);
  }
  if (contradictsProhibition) {
    score = Math.min(score, 20);
  }
  if (answer.length < 10) {
    score = Math.min(score, 25);
  }

  score = Math.max(0, Math.min(100, score));

  const status: AnswerEvaluationResult["status"] =
    contradictsProhibition || score < 50
      ? "غير مطابق / مخالف للدليل"
      : score >= 80
        ? "مطابق للدليل"
        : "مطابق جزئياً";

  const correctiveGuidance =
    status === "مطابق للدليل"
      ? `إجابة متوافقة مع دليل العمل المرفق. استمر في الالتزام الحرفي بالقاعدة: «${excerpt}».`
      : `لتكون الإجابة مطابقة تماماً لدليل العمل المرفق، يجب الالتزام بما نص عليه الدليل حرفياً: «${excerpt}».`;

  return {
    score,
    status,
    correct_points: correctPoints.slice(0, 5),
    missing_or_conflicting: missingOrConflicting.slice(0, 5),
    corrective_guidance: correctiveGuidance,
  };
}

export const evaluateCandidateAnswer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => d)
  .handler(
    async ({
      data,
      context,
    }): Promise<
      { ok: true; evaluation: AnswerEvaluationResult } | { ok: false; error: string }
    > => {
      try {
        const store = await import("@/lib/security-store.server");
        const claims = context.claims as unknown as Record<string, unknown>;
        const { role } = await store.ensureAuthenticatedProfile({
          userId: context.userId,
          email: typeof claims["email"] === "string" ? claims["email"] : "",
          fullName: typeof claims["full_name"] === "string" ? claims["full_name"] : "مستخدم نخبة",
          avatarUrl: null,
        });
        if (role === "candidate" || role === "viewer") {
          return {
            ok: false,
            error: "ليس لديك صلاحية لاستخدام محاكي التقييم الداخلي للشركة.",
          };
        }

        const parsed = answerEvalInputSchema.safeParse(data);
        if (!parsed.success) {
          return {
            ok: false,
            error: "يرجى كتابة إجابة المرشح والتأكد من وجود مقتطف دليل عمل صالح قبل التقييم.",
          };
        }

        if (parsed.data.handbook.length < MIN_HANDBOOK_SCENARIO_LENGTH) {
          return {
            ok: false,
            error: "مقتطف دليل العمل قصير جداً ولا يكفي لتقييم الإجابة استناداً إلى الدليل.",
          };
        }

        const { collectAiResponse } = await import("@/lib/ai-response.server");
        const text = await collectAiResponse({
          model: "openai/gpt-6-astra",
          instructions: `أنت مقيّم تدريب وتأهيل موظفين في منصة نخبة. قيّم إجابة المرشح أو الموظف الجديد استناداً حصرياً إلى "مقتطف دليل العمل الداخلي" المرفق دون أي اختلاق أو افتراض سياسات غير مذكورة في النص:
- قارن الإجابة بالموقف المستخرج من الدليل فقط.
- حدد score من 0 إلى 100 وstatus واحدة من: "مطابق للدليل" أو "مطابق جزئياً" أو "غير مطابق / مخالف للدليل".
- في correct_points اذكر فقط ما أصاب فيه المرشح مدعوماً بما ينص عليه الدليل.
- في missing_or_conflicting اذكر ما ينقص الإجابة أو يخالف الدليل المرفق بدقة.
- في corrective_guidance اكتب توجيهاً تصحيحياً مختصراً مستنداً إلى نص الدليل فقط. اكتب كل النصوص بالعربية.`,
          input: `مقتطف دليل العمل الداخلي:\n${parsed.data.handbook}\n\nالبند المرجعي في الدليل:\n${parsed.data.sourceExcerpt}\n\nالموقف / السؤال التطبيقي:\n${parsed.data.scenarioQuestion}\n\nإجابة المرشح / الموظف الجديد:\n${parsed.data.candidateAnswer}`,
          text: {
            format: {
              type: "json_schema",
              name: "handbook_answer_evaluation",
              schema: answerEvalJsonSchema,
              strict: true,
            },
          },
        });

        let rawJson: unknown;
        try {
          rawJson = JSON.parse(text);
        } catch {
          throw new Error("أعاد النموذج نتيجة تقييم غير صالحة.");
        }

        const evaluated = answerEvaluationSchema.safeParse(rawJson);
        if (!evaluated.success) {
          throw new Error("بنية التقييم المستلمة غير مكتملة.");
        }

        return {
          ok: true,
          evaluation: {
            ...evaluated.data,
            score: Math.round(evaluated.data.score),
          },
        };
      } catch (e) {
        console.error("evaluateCandidateAnswer failed", e);
        return {
          ok: false,
          error: "تعذّر تقييم الإجابة حالياً. يمكنك إعادة المحاولة.",
        };
      }
    },
  );
