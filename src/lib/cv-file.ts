export const MAX_CV_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_CV_TEXT_LENGTH = 20000;
export const CV_FILE_ACCEPT =
  ".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown";

export type CvFileExtension = "pdf" | "docx" | "txt" | "md";

export function getCvFileExtension(fileName: string): CvFileExtension | null {
  const extension = fileName.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  return extension === "pdf" || extension === "docx" || extension === "txt" || extension === "md"
    ? extension
    : null;
}

export const MIN_READABLE_PDF_CHARS = 20;
export const SCANNED_PDF_ERROR_MESSAGE =
  "تعذّر استخراج نص قابل للقراءة من ملف PDF؛ يبدو أن الملف مصوّر (Scan) أو لا يحتوي على طبقة نصية. يمكنك تفعيل التعرف الضوئي (OCR) أو نسخ نص السيرة الذاتية ولصقه أو رفع ملف DOCX أو TXT.";

export const OCR_FAILED_ERROR_MESSAGE =
  "تعذّرت قراءة ملف PDF المصوّر حتى بعد تشغيل التعرف الضوئي (OCR). تأكد من أن الملف غير تالف أو محمي بكلمة مرور وأن النص واضح، أو الصق السيرة يدوياً.";

export function normalizeCvText(text: string): string {
  return text
    .replaceAll("\0", "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countReadableCharacters(text: string): number {
  return text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
}

export function isLikelyUnreadablePdfText(text: string): boolean {
  const normalized = normalizeCvText(text);
  if (!normalized) return true;
  const readableCount = countReadableCharacters(normalized);
  if (readableCount < MIN_READABLE_PDF_CHARS) return true;
  const replacementChars = normalized.match(/\uFFFD/g)?.length ?? 0;
  return replacementChars > readableCount * 0.25;
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string" || !result.includes(",")) {
        reject(new Error("تعذّرت قراءة الملف."));
        return;
      }
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("تعذّرت قراءة الملف."));
    reader.readAsDataURL(file);
  });
}
