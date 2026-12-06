import type { BatchCandidateResult } from "@/lib/analyze.functions";
import { DEFAULT_COMPANY_PROFILE, type CompanyProfile } from "@/lib/company-profile";
import {
  buildRecommendationSummary,
  getAutoDecision,
  getHrDecisionLabel,
  type AutoDecisionTier,
  type HrDecisionStatus,
} from "@/lib/cv-decision";
import {
  DEFAULT_HIRING_POLICY,
  isCustomHiringPolicyActive,
  type HiringPolicy,
} from "@/lib/hiring-policy";

export type PdfCandidateEntry = {
  rank: number;
  id: string;
  candidateName: string;
  matchScore: number;
  autoDecisionLabel: string;
  autoDecisionTier: AutoDecisionTier;
  autoDecisionReason: string;
  finalDecisionLabel: string;
  hrDecisionStatus: HrDecisionStatus | null;
  hrNote: string;
  policySummaryLabel: string;
  recommendation: {
    primaryStrength: string;
    topGap: string;
    nextStep: string;
  };
  policyCompliance: BatchCandidateResult["result"]["policy_compliance"];
  criteriaBreakdown: BatchCandidateResult["result"]["criteria_breakdown"];
  strengths: string[];
  gaps: string[];
  interviewQuestions: string[];
  onboardingDays12: string[];
  onboardingDays35: string[];
};

export type PdfReportPayload = {
  generatedAtLabel: string;
  reportHeading: string;
  jobTitle: string;
  company: CompanyProfile;
  policyActive: boolean;
  policyLines: string[];
  stats: {
    total: number;
    recommendedCount: number;
    reviewCount: number;
    rejectedCount: number;
  };
  candidates: PdfCandidateEntry[];
};

export function buildPdfReportPayload(params: {
  results: BatchCandidateResult[];
  jobTitle: string;
  company: CompanyProfile;
  hiringPolicy?: HiringPolicy;
  hrDecisions?: Record<string, HrDecisionStatus>;
  hrNotes?: Record<string, string>;
  anonymousMode?: boolean;
  reportHeading?: string;
}): PdfReportPayload {
  const company: CompanyProfile = {
    companyName: params.company.companyName.trim() || DEFAULT_COMPANY_PROFILE.companyName,
    department: params.company.department.trim() || DEFAULT_COMPANY_PROFILE.department,
    hiringManager: params.company.hiringManager.trim() || DEFAULT_COMPANY_PROFILE.hiringManager,
    cityOrRef: params.company.cityOrRef.trim() || DEFAULT_COMPANY_PROFILE.cityOrRef,
    closingNotes: params.company.closingNotes.trim(),
  };

  const policy = params.hiringPolicy ?? DEFAULT_HIRING_POLICY;
  const policyActive = isCustomHiringPolicyActive(policy);
  const policyLines: string[] = [];
  if (policyActive) {
    if (policy.education.trim()) policyLines.push(`المؤهل المطلوب: ${policy.education.trim()}`);
    if (policy.minYearsExperience > 0 || policy.experienceField.trim()) {
      const yrs =
        policy.minYearsExperience > 0 ? `${policy.minYearsExperience} سنوات فأكثر` : "خبرة عملية";
      const fld = policy.experienceField.trim() ? ` (${policy.experienceField.trim()})` : "";
      policyLines.push(`الخبرة المطلوبة: ${yrs}${fld}`);
    }
    if (policy.languages.length > 0) policyLines.push(`اللغات: ${policy.languages.join("، ")}`);
    if (policy.mandatoryRules.length > 0) {
      policyLines.push(`شروط إلزامية: ${policy.mandatoryRules.join(" | ")}`);
    }
    if (policy.customNotes.trim())
      policyLines.push(`ملاحظات السياسة: ${policy.customNotes.trim()}`);
  }

  let recommendedCount = 0;
  let reviewCount = 0;
  let rejectedCount = 0;

  const candidates: PdfCandidateEntry[] = params.results.map((item, idx) => {
    const auto = getAutoDecision(item.result);
    const hrDecisionStatus = params.hrDecisions?.[item.id] ?? null;
    const hrNote = params.hrNotes?.[item.id]?.trim() ?? "";
    const recommendation = buildRecommendationSummary(item.result, hrDecisionStatus ?? undefined);

    if (hrDecisionStatus === "approved" || (!hrDecisionStatus && auto.tier === "recommended")) {
      recommendedCount += 1;
    } else if (hrDecisionStatus === "rejected" || (!hrDecisionStatus && auto.tier === "reject")) {
      rejectedCount += 1;
    } else {
      reviewCount += 1;
    }

    const compliance = item.result.policy_compliance;
    const missingMandatory = compliance.filter(
      (c) => c.status === "missing" && c.rule.startsWith("شرط إلزامي:"),
    ).length;
    const missingAny = compliance.filter((c) => c.status === "missing").length;
    const metCount = compliance.filter((c) => c.status === "met").length;

    const policySummaryLabel =
      compliance.length === 0
        ? "السياسة القياسية للوظيفة"
        : missingMandatory > 0
          ? `فشل شرطاً إلزامياً (${missingAny} غير مستوفى)`
          : missingAny > 0
            ? `مستوفٍ جزئياً (${metCount}/${compliance.length})`
            : `مستوفٍ بالكامل (${metCount}/${compliance.length})`;

    const finalDecisionLabel = hrDecisionStatus
      ? getHrDecisionLabel(hrDecisionStatus)
      : `توصية النظام: ${auto.label}`;

    const displayName = params.anonymousMode
      ? `مرشح مجهول الهوية #${(idx + 1).toLocaleString("ar")}`
      : item.candidateName;

    return {
      rank: idx + 1,
      id: item.id,
      candidateName: displayName,
      matchScore: item.result.match_score,
      autoDecisionLabel: auto.label,
      autoDecisionTier: auto.tier,
      autoDecisionReason: auto.reason,
      finalDecisionLabel,
      hrDecisionStatus,
      hrNote,
      policySummaryLabel,
      recommendation,
      policyCompliance: compliance,
      criteriaBreakdown: item.result.criteria_breakdown ?? [],
      strengths: item.result.strengths,
      gaps: item.result.gaps,
      interviewQuestions: item.result.interview_questions,
      onboardingDays12: item.result.onboarding.days_1_2,
      onboardingDays35: item.result.onboarding.days_3_5,
    };
  });

  const generatedAtLabel = new Intl.DateTimeFormat("ar", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

  return {
    generatedAtLabel,
    reportHeading: params.reportHeading?.trim() || "التقرير النهائي لتحليل وترتيب المرشحين",
    jobTitle: params.jobTitle.trim() || "الوظيفة المعلنة",
    company,
    policyActive,
    policyLines,
    stats: {
      total: candidates.length,
      recommendedCount,
      reviewCount,
      rejectedCount,
    },
    candidates,
  };
}

const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN_X = 68;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const MARGIN_TOP = 84;
const MARGIN_BOTTOM = 84;

const COLORS = {
  bg: "#ffffff",
  primary: "#1b5e57",
  primarySoft: "#edf5f3",
  surface: "#f6f8f7",
  border: "#d7e0dd",
  text: "#172624",
  muted: "#576865",
  green: "#15803d",
  greenBg: "#eaf7ee",
  amber: "#b45309",
  amberBg: "#fef5e7",
  red: "#b91c1c",
  redBg: "#fdecec",
  accent: "#b68222",
};

const FONT_BODY = '"IBM Plex Sans Arabic", "Tahoma", "Arial", sans-serif';
const FONT_DISPLAY = '"Reem Kufi", "IBM Plex Sans Arabic", "Tahoma", "Arial", sans-serif';

function fontSpec(weight: 400 | 600 | 700, sizePx: number, display = false): string {
  return `${weight} ${sizePx}px ${display ? FONT_DISPLAY : FONT_BODY}`;
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [""];

  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      current = "";
    }

    if (ctx.measureText(word).width <= maxWidth) {
      current = word;
    } else {
      let chunk = "";
      for (const ch of word) {
        if (ctx.measureText(chunk + ch).width <= maxWidth) {
          chunk += ch;
        } else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      current = chunk;
    }
  }

  if (current) lines.push(current);
  return lines.length > 0 ? lines : [clean];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

class PdfCanvasBuilder {
  private pages: HTMLCanvasElement[] = [];
  private ctx!: CanvasRenderingContext2D;
  private y = MARGIN_TOP;
  private payload: PdfReportPayload;

  constructor(payload: PdfReportPayload) {
    this.payload = payload;
    this.startPage(true);
  }

  private createCanvas(): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("تعذّر تهيئة محرك رسم ملف PDF في المتصفح.");
    }
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.direction = "rtl";
    ctx.textBaseline = "top";
    this.ctx = ctx;
    this.pages.push(canvas);
    return canvas;
  }

  private startPage(isFirst: boolean) {
    this.createCanvas();
    if (!isFirst) {
      this.ctx.font = fontSpec(600, 17);
      this.ctx.fillStyle = COLORS.muted;
      this.ctx.textAlign = "right";
      this.ctx.fillText(
        `${this.payload.company.companyName} — ${this.payload.jobTitle}`,
        PAGE_W - MARGIN_X,
        36,
      );
      this.ctx.textAlign = "left";
      this.ctx.fillText("تقرير تحليل المرشحين النهائي", MARGIN_X, 36);
      this.ctx.strokeStyle = COLORS.border;
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      this.ctx.moveTo(MARGIN_X, 66);
      this.ctx.lineTo(PAGE_W - MARGIN_X, 66);
      this.ctx.stroke();
      this.y = MARGIN_TOP;
    } else {
      this.y = 48;
    }
  }

  ensureSpace(neededHeight: number) {
    if (this.y + neededHeight > PAGE_H - MARGIN_BOTTOM) {
      this.startPage(false);
    }
  }

  addSpace(px: number) {
    this.y += px;
  }

  drawHeroAndCompanyCard() {
    const { company, jobTitle, generatedAtLabel, policyActive, policyLines, stats } = this.payload;

    // Top banner
    drawRoundedRect(this.ctx, MARGIN_X, this.y, CONTENT_W, 134, 16, COLORS.primary);
    this.ctx.fillStyle = "#ffffff";
    this.ctx.textAlign = "right";
    this.ctx.font = fontSpec(700, 34, true);
    this.ctx.fillText(this.payload.reportHeading, PAGE_W - MARGIN_X - 28, this.y + 24);
    this.ctx.font = fontSpec(400, 20);
    this.ctx.fillStyle = "#e2efec";
    this.ctx.fillText(
      `منصة نخبة للتوظيف وتهيئة الموظفين · المسمى الوظيفي: ${jobTitle}`,
      PAGE_W - MARGIN_X - 28,
      this.y + 78,
    );
    this.y += 154;

    // Company metadata card
    const cardH = 148;
    drawRoundedRect(
      this.ctx,
      MARGIN_X,
      this.y,
      CONTENT_W,
      cardH,
      14,
      COLORS.surface,
      COLORS.border,
    );
    this.ctx.fillStyle = COLORS.primary;
    this.ctx.font = fontSpec(700, 22, true);
    this.ctx.textAlign = "right";
    this.ctx.fillText("بيانات الشركة والتقرير", PAGE_W - MARGIN_X - 24, this.y + 18);

    const rightColX = PAGE_W - MARGIN_X - 24;
    const leftColX = MARGIN_X + CONTENT_W / 2 - 20;
    const drawPair = (x: number, yPos: number, label: string, val: string) => {
      this.ctx.font = fontSpec(600, 17);
      this.ctx.fillStyle = COLORS.muted;
      this.ctx.fillText(`${label}:`, x, yPos);
      this.ctx.font = fontSpec(700, 18);
      this.ctx.fillStyle = COLORS.text;
      const lines = wrapTextLines(this.ctx, val, CONTENT_W / 2 - 170);
      this.ctx.fillText(lines[0] ?? val, x - 140, yPos);
    };

    drawPair(rightColX, this.y + 58, "اسم الشركة", company.companyName);
    drawPair(rightColX, this.y + 98, "الإدارة / القسم", company.department);
    drawPair(leftColX, this.y + 58, "مسؤول التوظيف", company.hiringManager);
    drawPair(
      leftColX,
      this.y + 98,
      "المدينة / المرجع",
      `${company.cityOrRef} · ${generatedAtLabel}`,
    );
    this.y += cardH + 20;

    // 4-column executive summary KPIs
    const gap = 14;
    const boxW = (CONTENT_W - gap * 3) / 4;
    const kpis = [
      {
        label: "إجمالي المرشحين",
        value: String(stats.total),
        color: COLORS.primary,
        bg: COLORS.primarySoft,
      },
      {
        label: "مُوصى به / معتمد",
        value: String(stats.recommendedCount),
        color: COLORS.green,
        bg: COLORS.greenBg,
      },
      {
        label: "قيد التدقيق والمراجعة",
        value: String(stats.reviewCount),
        color: COLORS.amber,
        bg: COLORS.amberBg,
      },
      {
        label: "غير مطابق / مستبعد",
        value: String(stats.rejectedCount),
        color: COLORS.red,
        bg: COLORS.redBg,
      },
    ];
    kpis.forEach((kpi, i) => {
      const bx = PAGE_W - MARGIN_X - boxW * (i + 1) - gap * i;
      drawRoundedRect(this.ctx, bx, this.y, boxW, 86, 12, kpi.bg, COLORS.border);
      this.ctx.textAlign = "center";
      this.ctx.fillStyle = kpi.color;
      this.ctx.font = fontSpec(700, 30);
      this.ctx.fillText(kpi.value, bx + boxW / 2, this.y + 14);
      this.ctx.fillStyle = COLORS.text;
      this.ctx.font = fontSpec(600, 16);
      this.ctx.fillText(kpi.label, bx + boxW / 2, this.y + 54);
    });
    this.y += 106;

    // Company policy summary if active
    if (policyActive && policyLines.length > 0) {
      this.ctx.font = fontSpec(400, 17);
      const wrappedAll = policyLines.flatMap((l) =>
        wrapTextLines(this.ctx, `• ${l}`, CONTENT_W - 48),
      );
      const boxH = 54 + wrappedAll.length * 26;
      this.ensureSpace(boxH + 16);
      drawRoundedRect(
        this.ctx,
        MARGIN_X,
        this.y,
        CONTENT_W,
        boxH,
        12,
        COLORS.primarySoft,
        COLORS.border,
      );
      this.ctx.textAlign = "right";
      this.ctx.fillStyle = COLORS.primary;
      this.ctx.font = fontSpec(700, 19, true);
      this.ctx.fillText("ملخص سياسة التوظيف المطبّقة للشركة", PAGE_W - MARGIN_X - 22, this.y + 16);
      this.ctx.font = fontSpec(400, 16);
      this.ctx.fillStyle = COLORS.text;
      let py = this.y + 48;
      for (const line of wrappedAll) {
        this.ctx.fillText(line, PAGE_W - MARGIN_X - 22, py);
        py += 26;
      }
      this.y += boxH + 22;
    }
  }

  drawComparisonTable() {
    const candidates = this.payload.candidates;
    if (candidates.length === 0) return;

    this.ensureSpace(140);
    this.ctx.textAlign = "right";
    this.ctx.fillStyle = COLORS.primary;
    this.ctx.font = fontSpec(700, 24, true);
    this.ctx.fillText("ملخص ترتيب المرشحين والقرار النهائي", PAGE_W - MARGIN_X, this.y);
    this.y += 40;

    // Column definitions right-to-left
    const cols = [
      { label: "الترتيب", width: 80, align: "center" as const },
      { label: "المرشح", width: 220, align: "right" as const },
      { label: "التطابق", width: 105, align: "center" as const },
      { label: "سياسة الشركة", width: 215, align: "right" as const },
      { label: "القرار التلقائي", width: 245, align: "right" as const },
      { label: "القرار النهائي", width: 239, align: "right" as const },
    ];

    const drawHeader = () => {
      drawRoundedRect(this.ctx, MARGIN_X, this.y, CONTENT_W, 46, 8, COLORS.primary);
      this.ctx.fillStyle = "#ffffff";
      this.ctx.font = fontSpec(700, 16);
      let cursorX = PAGE_W - MARGIN_X;
      for (const col of cols) {
        this.ctx.textAlign = col.align;
        const textX = col.align === "center" ? cursorX - col.width / 2 : cursorX - 12;
        this.ctx.fillText(col.label, textX, this.y + 13);
        cursorX -= col.width;
      }
      this.y += 48;
    };

    drawHeader();

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i]!;
      const rowH = 56;
      if (this.y + rowH > PAGE_H - MARGIN_BOTTOM) {
        this.startPage(false);
        drawHeader();
      }

      const bg = i % 2 === 0 ? "#ffffff" : COLORS.surface;
      drawRoundedRect(this.ctx, MARGIN_X, this.y, CONTENT_W, rowH, 0, bg, COLORS.border);

      let cursorX = PAGE_W - MARGIN_X;
      const values = [
        `#${c.rank}`,
        c.candidateName,
        `${c.matchScore}%`,
        c.policySummaryLabel,
        c.autoDecisionLabel,
        c.finalDecisionLabel,
      ];

      cols.forEach((col, colIdx) => {
        const val = values[colIdx] ?? "";
        this.ctx.textAlign = col.align;
        this.ctx.font =
          colIdx === 0 || colIdx === 2 || colIdx === 5 ? fontSpec(700, 15) : fontSpec(400, 15);
        if (colIdx === 4) {
          this.ctx.fillStyle =
            c.autoDecisionTier === "recommended"
              ? COLORS.green
              : c.autoDecisionTier === "review"
                ? COLORS.amber
                : COLORS.red;
        } else if (colIdx === 5 && c.hrDecisionStatus) {
          this.ctx.fillStyle =
            c.hrDecisionStatus === "approved"
              ? COLORS.green
              : c.hrDecisionStatus === "review"
                ? COLORS.amber
                : COLORS.red;
        } else {
          this.ctx.fillStyle = COLORS.text;
        }
        const wrapped = wrapTextLines(this.ctx, val, col.width - 20);
        const textX = col.align === "center" ? cursorX - col.width / 2 : cursorX - 12;
        this.ctx.fillText(wrapped[0] ?? val, textX, this.y + 18);
        cursorX -= col.width;
      });

      this.y += rowH;
    }

    this.y += 28;
  }

  private drawBulletSection(title: string, items: string[], accentColor: string, numbered = false) {
    if (items.length === 0) return;

    this.ctx.font = fontSpec(400, 17);
    const formattedLines: string[][] = items.map((item, idx) =>
      wrapTextLines(this.ctx, `${numbered ? `${idx + 1}. ` : "• "}${item}`, CONTENT_W - 44),
    );
    const totalLines = formattedLines.reduce((acc, arr) => acc + arr.length, 0);
    const estHeader = 44;

    this.ensureSpace(estHeader + Math.min(totalLines, 3) * 26 + 20);
    this.ctx.textAlign = "right";
    this.ctx.fillStyle = accentColor;
    this.ctx.font = fontSpec(700, 19, true);
    this.ctx.fillText(title, PAGE_W - MARGIN_X, this.y);
    this.y += 32;

    this.ctx.font = fontSpec(400, 17);
    this.ctx.fillStyle = COLORS.text;
    for (const group of formattedLines) {
      this.ensureSpace(group.length * 26 + 6);
      for (const line of group) {
        this.ctx.fillText(line, PAGE_W - MARGIN_X - 16, this.y);
        this.y += 26;
      }
      this.y += 4;
    }
    this.y += 12;
  }

  drawCandidateDetails(c: PdfCandidateEntry) {
    // Keep candidate banner + recommendation summary together
    this.ensureSpace(310);

    // Candidate Header Banner
    const tierBg =
      c.autoDecisionTier === "recommended"
        ? COLORS.greenBg
        : c.autoDecisionTier === "review"
          ? COLORS.amberBg
          : COLORS.redBg;
    const tierColor =
      c.autoDecisionTier === "recommended"
        ? COLORS.green
        : c.autoDecisionTier === "review"
          ? COLORS.amber
          : COLORS.red;

    drawRoundedRect(this.ctx, MARGIN_X, this.y, CONTENT_W, 102, 14, COLORS.surface, COLORS.border);
    this.ctx.textAlign = "right";
    this.ctx.fillStyle = COLORS.primary;
    this.ctx.font = fontSpec(700, 17);
    this.ctx.fillText(`الترتيب #${c.rank}`, PAGE_W - MARGIN_X - 22, this.y + 16);
    this.ctx.fillStyle = COLORS.text;
    this.ctx.font = fontSpec(700, 26, true);
    this.ctx.fillText(c.candidateName, PAGE_W - MARGIN_X - 22, this.y + 44);

    // Score + Decision pills on left side
    drawRoundedRect(this.ctx, MARGIN_X + 20, this.y + 18, 120, 66, 12, COLORS.bg, COLORS.border);
    this.ctx.textAlign = "center";
    this.ctx.fillStyle = tierColor;
    this.ctx.font = fontSpec(700, 28);
    this.ctx.fillText(`${c.matchScore}%`, MARGIN_X + 80, this.y + 28);
    this.ctx.font = fontSpec(400, 13);
    this.ctx.fillStyle = COLORS.muted;
    this.ctx.fillText("نسبة التطابق", MARGIN_X + 80, this.y + 62);

    drawRoundedRect(this.ctx, MARGIN_X + 154, this.y + 18, 280, 30, 8, tierBg);
    this.ctx.fillStyle = tierColor;
    this.ctx.font = fontSpec(700, 15);
    this.ctx.fillText(c.autoDecisionLabel, MARGIN_X + 294, this.y + 24);

    const hrColor =
      c.hrDecisionStatus === "approved"
        ? COLORS.green
        : c.hrDecisionStatus === "rejected"
          ? COLORS.red
          : c.hrDecisionStatus === "review"
            ? COLORS.amber
            : COLORS.primary;
    drawRoundedRect(this.ctx, MARGIN_X + 154, this.y + 54, 280, 30, 8, COLORS.bg, COLORS.border);
    this.ctx.fillStyle = hrColor;
    this.ctx.font = fontSpec(700, 15);
    this.ctx.fillText(`القرار النهائي: ${c.finalDecisionLabel}`, MARGIN_X + 294, this.y + 60);

    this.y += 118;

    // Recommendation Summary Box
    this.ctx.font = fontSpec(400, 16);
    const recRows = [
      { label: "نقاط القوة الأساسية", value: c.recommendation.primaryStrength },
      { label: "أبرز فجوة مرصودة", value: c.recommendation.topGap },
      { label: "خطوة المتابعة المقترحة", value: c.recommendation.nextStep },
      ...(c.hrNote ? [{ label: "ملاحظة مسؤول التوظيف", value: c.hrNote }] : []),
    ];
    const wrappedRecRows = recRows.map((row) => ({
      label: row.label,
      lines: wrapTextLines(this.ctx, row.value, CONTENT_W - 230),
    }));
    const recHeight =
      52 + wrappedRecRows.reduce((sum, r) => sum + Math.max(1, r.lines.length) * 24 + 10, 0);

    this.ensureSpace(recHeight + 16);
    drawRoundedRect(
      this.ctx,
      MARGIN_X,
      this.y,
      CONTENT_W,
      recHeight,
      12,
      COLORS.primarySoft,
      COLORS.border,
    );
    this.ctx.textAlign = "right";
    this.ctx.fillStyle = COLORS.primary;
    this.ctx.font = fontSpec(700, 19, true);
    this.ctx.fillText("توصيات التوظيف والقرار المبرر", PAGE_W - MARGIN_X - 20, this.y + 14);
    let ry = this.y + 46;
    for (const row of wrappedRecRows) {
      this.ctx.font = fontSpec(700, 16);
      this.ctx.fillStyle = COLORS.text;
      this.ctx.fillText(`${row.label}:`, PAGE_W - MARGIN_X - 20, ry);
      this.ctx.font = fontSpec(400, 16);
      this.ctx.fillStyle = COLORS.muted;
      for (const line of row.lines) {
        this.ctx.fillText(line, PAGE_W - MARGIN_X - 200, ry);
        ry += 24;
      }
      ry += 10;
    }
    this.y += recHeight + 22;

    // Criteria Breakdown with Arabic Justification and Resume Evidence
    if (c.criteriaBreakdown.length > 0) {
      const breakdownLines = c.criteriaBreakdown.map((item) => {
        const badge =
          item.status === "met" ? "مستوفى" : item.status === "partial" ? "جزئي" : "غير مستوفى";
        return `${item.criterion} (${item.score}% - ${badge}) — المبرر: ${item.justification} | الدليل من السيرة: "${item.evidence_quote}"`;
      });
      this.drawBulletSection("تفصيل الدرجات حسب معايير الوظيفة", breakdownLines, COLORS.primary);
    }

    // Policy Compliance Checks
    if (c.policyCompliance.length > 0) {
      const items = c.policyCompliance.map((p) => {
        const badge =
          p.status === "met" ? "مستوفى" : p.status === "partial" ? "جزئي" : "غير مستوفى";
        return `[${badge}] ${p.rule} — ${p.note}`;
      });
      this.drawBulletSection("توافق مع سياسة الشركة", items, COLORS.primary);
    }

    this.drawBulletSection("نقاط القوة", c.strengths, COLORS.green);
    this.drawBulletSection("نقاط النقص والفجوات", c.gaps, COLORS.red);
    this.drawBulletSection("أسئلة المقابلة الأولية", c.interviewQuestions, COLORS.primary, true);

    // Week 1 Onboarding
    this.drawBulletSection(
      "خطة التهيئة للأسبوع الأول — الأيام 1-2",
      c.onboardingDays12,
      COLORS.accent,
    );
    this.drawBulletSection(
      "خطة التهيئة للأسبوع الأول — الأيام 3-5",
      c.onboardingDays35,
      COLORS.accent,
    );

    this.y += 12;
  }

  drawClosingSection() {
    const { company } = this.payload;
    const notesLines = company.closingNotes
      ? wrapTextLines(this.ctx, company.closingNotes, CONTENT_W - 44)
      : [];
    const boxH = 98 + (notesLines.length > 0 ? notesLines.length * 24 + 28 : 0);

    this.ensureSpace(boxH + 20);
    drawRoundedRect(this.ctx, MARGIN_X, this.y, CONTENT_W, boxH, 12, COLORS.surface, COLORS.border);
    this.ctx.textAlign = "right";
    this.ctx.fillStyle = COLORS.primary;
    this.ctx.font = fontSpec(700, 19, true);
    this.ctx.fillText("اعتماد التقرير النهائي", PAGE_W - MARGIN_X - 22, this.y + 16);

    let cy = this.y + 48;
    if (notesLines.length > 0) {
      this.ctx.font = fontSpec(400, 16);
      this.ctx.fillStyle = COLORS.text;
      for (const line of notesLines) {
        this.ctx.fillText(line, PAGE_W - MARGIN_X - 22, cy);
        cy += 24;
      }
      cy += 10;
    }

    this.ctx.font = fontSpec(600, 16);
    this.ctx.fillStyle = COLORS.muted;
    this.ctx.fillText(
      `مُعِدّ التقرير: ${company.hiringManager}   ·   ${company.companyName} (${company.department})`,
      PAGE_W - MARGIN_X - 22,
      cy,
    );
    this.y += boxH + 16;
  }

  finalizePages(): HTMLCanvasElement[] {
    const total = this.pages.length;
    this.pages.forEach((canvas, idx) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.direction = "rtl";
      ctx.strokeStyle = COLORS.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, PAGE_H - 60);
      ctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 60);
      ctx.stroke();

      ctx.font = fontSpec(400, 15);
      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = "right";
      ctx.fillText(
        `صادر عن منصة نخبة — ${this.payload.company.companyName}`,
        PAGE_W - MARGIN_X,
        PAGE_H - 46,
      );
      ctx.textAlign = "left";
      ctx.fillText(`صفحة ${idx + 1} من ${total}`, MARGIN_X, PAGE_H - 46);
    });
    return this.pages;
  }
}

export async function exportCandidatesPdfReport(params: {
  results: BatchCandidateResult[];
  jobTitle: string;
  company: CompanyProfile;
  hiringPolicy?: HiringPolicy;
  hrDecisions?: Record<string, HrDecisionStatus>;
  hrNotes?: Record<string, string>;
  anonymousMode?: boolean;
  reportHeading?: string;
}): Promise<{ fileName: string; pageCount: number }> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("تصدير PDF متاح داخل المتصفح فقط.");
  }

  if (params.results.length === 0) {
    throw new Error("لا توجد نتائج مرشحين لتصديرها.");
  }

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  const payload = buildPdfReportPayload(params);
  const builder = new PdfCanvasBuilder(payload);

  builder.drawHeroAndCompanyCard();
  builder.drawComparisonTable();

  for (let i = 0; i < payload.candidates.length; i++) {
    if (i > 0) {
      builder.ensureSpace(460);
    }
    builder.drawCandidateDetails(payload.candidates[i]!);
  }

  builder.drawClosingSection();
  const pages = builder.finalizePages();

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage("a4", "portrait");
    const imgData = canvas.toDataURL("image/jpeg", 0.92);
    pdf.addImage(imgData, "JPEG", 0, 0, 210, 297, undefined, "FAST");
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeTitle = (payload.jobTitle || "candidates").replace(/[^\w\u0600-\u06FF-]+/g, "_");
  const fileName = `nukhba_report_${safeTitle}_${dateStamp}.pdf`;

  const blob = pdf.output("blob");
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

  return { fileName, pageCount: pages.length };
}
