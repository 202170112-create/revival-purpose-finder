export type PiiRedactionResult = {
  sanitizedText: string;
  removedCategories: string[];
  redactionCount: number;
};

const CATEGORY_LABELS = {
  name: "الاسم",
  photo: "الصورة الشخصية",
  gender: "الجنس",
  age: "العمر / تاريخ الميلاد",
  marital: "الحالة الاجتماعية",
} as const;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Strips candidate name, photos/data URLs, gender, age/DOB, and marital status
 * from resume text before sending it to the evaluation model.
 */
export function redactCandidatePiiForModel(params: {
  cvText: string;
  candidateName?: string;
}): PiiRedactionResult {
  let text = params.cvText;
  const removedSet = new Set<string>();
  let redactionCount = 0;

  const replaceWith = (pattern: RegExp, replacement: string, category: string) => {
    let matched = false;
    text = text.replace(pattern, () => {
      matched = true;
      redactionCount += 1;
      return replacement;
    });
    if (matched) {
      removedSet.add(category);
    }
  };

  // 1. Remove embedded photos, data-URI images, markdown images, and photo labels
  replaceWith(
    /data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi,
    "[تم إخفاء الصورة]",
    CATEGORY_LABELS.photo,
  );
  replaceWith(/!\[[^\]]*\]\([^)]+\)/g, "[تم إخفاء الصورة]", CATEGORY_LABELS.photo);
  replaceWith(
    /^(?:[-•*]\s*)?(?:الصورة(?:\s+الشخصية)?|صورة\s+شخصية|Photo|Profile\s*Photo|Avatar)\s*[:-].*$/gim,
    "[تم إخفاء الصورة الشخصية]",
    CATEGORY_LABELS.photo,
  );
  replaceWith(
    /\[\s*(?:صورة(?:\s+شخصية)?|photo|portrait)\s*\]/gi,
    "[تم إخفاء الصورة]",
    CATEGORY_LABELS.photo,
  );

  // 2. Remove explicit candidate name lines and exact candidate name tokens
  replaceWith(
    /^(?:[-•*]\s*)?(?:الاسم(?:\s+الكامل)?|اسم\s+المرشح|Full\s*Name|Candidate\s*Name|Name)\s*[:-]\s*[^\n]+$/gim,
    "الاسم: [مرشح مخفي الهوية]",
    CATEGORY_LABELS.name,
  );

  const rawName = (params.candidateName ?? "").trim();
  if (rawName.length >= 2) {
    const cleanName = rawName.replace(/^(?:أ\.|د\.|م\.|السيد|السيدة)\s+/u, "").trim();
    if (cleanName.length >= 2) {
      replaceWith(
        new RegExp(escapeRegExp(cleanName), "gi"),
        "[مرشح مخفي الهوية]",
        CATEGORY_LABELS.name,
      );
    }
    const parts = cleanName
      .split(/\s+/)
      .map((part) => part.trim())
      .filter((part) => part.length >= 3);
    if (parts.length >= 2) {
      // Mask first-line name appearances if candidateName words appear together or on header lines
      const lines = text.split(/\r?\n/);
      const updatedLines = lines.map((line, index) => {
        if (index > 4) return line;
        const hits = parts.filter((part) => line.includes(part));
        if (hits.length >= 1 && line.trim().length <= 80 && !/خبرة|مهارات|تعليم|شهادة/.test(line)) {
          removedSet.add(CATEGORY_LABELS.name);
          redactionCount += 1;
          return "[مرشح مخفي الهوية]";
        }
        return line;
      });
      text = updatedLines.join("\n");
    }
  }

  // Also strip standalone 2-3 word personal name on line 1 if it precedes "| مدينة" or job title header
  const firstLines = text.split(/\r?\n/);
  if (
    firstLines[0] &&
    firstLines[1] &&
    /\|/.test(firstLines[1]) &&
    firstLines[0].trim().split(/\s+/).length <= 4
  ) {
    const firstTrim = firstLines[0].trim();
    if (
      firstTrim !== "[مرشح مخفي الهوية]" &&
      !/محاسب|مهندس|مطور|مدير|أخصائي|خبرة|تعليم|cv|resume/i.test(firstTrim)
    ) {
      firstLines[0] = "[مرشح مخفي الهوية]";
      text = firstLines.join("\n");
      removedSet.add(CATEGORY_LABELS.name);
      redactionCount += 1;
    }
  }

  // 3. Remove gender / sex
  replaceWith(
    /(?:[-•*]\s*)?(?:الجنس|النوع|Gender|Sex)\s*[:-]\s*(?:ذكر|أنثى|انثى|Male|Female|M|F)\b/gi,
    "الجنس: [مخفي]",
    CATEGORY_LABELS.gender,
  );
  replaceWith(
    /(?:^|\s|\|)(?:ذكر|أنثى|انثى|Male|Female)(?=\s*$|\s*\||\s*،|\s*,)/gim,
    " [مخفي]",
    CATEGORY_LABELS.gender,
  );

  // 4. Remove age & date of birth (without touching years of work experience!)
  replaceWith(
    /(?:[-•*]\s*)?(?:العمر|السن|تاريخ\s+الميلاد|سنة\s+الميلاد|المواليد|Age|Date\s*of\s*Birth|DOB|Birth\s*Date)\s*[:-]\s*[^\n|,،]+/gi,
    "العمر: [مخفي]",
    CATEGORY_LABELS.age,
  );
  replaceWith(
    /(?:مواليد|وُلد\s+في|تاريخ\s+الولادة)\s*(?:عام\s*)?(?:19\d{2}|20[0-2]\d)(?:[-/]\d{1,2}[-/]\d{1,2})?/gi,
    "[تاريخ ميلاد مخفي]",
    CATEGORY_LABELS.age,
  );
  replaceWith(
    /(?:يبلغ\s+من\s+العمر|عمره|عمرها)\s*\d+\s*(?:عاماً|عام|سنة|سنوات)?/gi,
    "[عمر مخفي]",
    CATEGORY_LABELS.age,
  );

  // 5. Remove marital status
  replaceWith(
    /(?:[-•*]\s*)?(?:الحالة\s+الاجتماعية|الوضع\s+العائلي|الحالة\s+العائلية|Marital\s*Status)\s*[:-]\s*[^\n|,،]+/gi,
    "الحالة الاجتماعية: [مخفي]",
    CATEGORY_LABELS.marital,
  );
  replaceWith(
    /(?:^|\s|\|)(?:أعزب|اعزب|عزباء|متزوج|متزوجة|مطلق|مطلقة|أرمل|أرملة|Single|Married|Divorced|Widowed)(?=\s*$|\s*\||\s*،|\s*,)/gim,
    " [حالة اجتماعية مخفية]",
    CATEGORY_LABELS.marital,
  );

  const cleaned = text.replace(/\n{3,}/g, "\n\n").trim();
  return {
    sanitizedText: cleaned,
    removedCategories: Array.from(removedSet),
    redactionCount,
  };
}
