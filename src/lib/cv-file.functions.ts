import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  getCvFileExtension,
  isLikelyUnreadablePdfText,
  MAX_CV_FILE_BYTES,
  MAX_CV_TEXT_LENGTH,
  normalizeCvText,
  SCANNED_PDF_ERROR_MESSAGE,
} from "@/lib/cv-file";

const inputSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  base64: z.string().min(1).max(12_000_000),
});

const ocrImagesSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  pageImages: z
    .array(
      z
        .string()
        .min(30)
        .max(4_000_000)
        .refine((val) => /^data:image\/(?:png|jpeg|webp);base64,/.test(val)),
    )
    .min(1)
    .max(5),
});

export type ExtractionResult =
  { ok: true; text: string } | { ok: false; error: string; code?: "SCANNED_PDF" | "UNREADABLE" };

export const extractCvText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data }): Promise<ExtractionResult> => {
    try {
      const extension = getCvFileExtension(data.fileName);
      if (extension !== "pdf") {
        return {
          ok: false,
          error: "صيغة الملف غير مدعومة. اختر ملف PDF صالحاً.",
          code: "UNREADABLE",
        };
      }

      const binary = atob(data.base64);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      if (bytes.byteLength > MAX_CV_FILE_BYTES) {
        return { ok: false, error: "حجم الملف يتجاوز 8 ميجابايت.", code: "UNREADABLE" };
      }
      if (!hasExpectedSignature(bytes, extension)) {
        return {
          ok: false,
          error: "محتوى الملف لا يطابق صيغته. اختر ملف PDF أو DOCX صالحاً.",
          code: "UNREADABLE",
        };
      }

      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const text = (await extractText(pdf, { mergePages: true })).text ?? "";

      const normalized = normalizeCvText(text);
      if (isLikelyUnreadablePdfText(normalized)) {
        return {
          ok: false,
          code: "SCANNED_PDF",
          error: SCANNED_PDF_ERROR_MESSAGE,
        };
      }
      if (normalized.length > MAX_CV_TEXT_LENGTH) {
        return {
          ok: false,
          code: "UNREADABLE",
          error: "النص المستخرج أطول من 20,000 حرف. اختصر السيرة ثم أعد المحاولة.",
        };
      }

      return { ok: true, text: normalized };
    } catch (error) {
      console.error("extractCvText failed", error);
      return {
        ok: false,
        code: "UNREADABLE",
        error: "تعذّر استخراج النص من الملف. تأكد أنه غير تالف أو محمي بكلمة مرور.",
      };
    }
  });

export const ocrPdfPageImages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => ocrImagesSchema.parse(data))
  .handler(
    async ({
      data,
    }): Promise<
      { ok: true; text: string } | { ok: false; error: string; unavailable?: boolean }
    > => {
      try {
        const { collectAiResponse } = await import("@/lib/ai-response.server");

        const content = [
          {
            type: "input_text" as const,
            text: "استخرج النص الكامل من صور صفحات هذه السيرة الذاتية بدقة باللغتين العربية والإنجليزية دون أي تلخيص أو تعديل أو تعليق إضافي. أعد النص المستخرج فقط.",
          },
          ...data.pageImages.map((imageUrl) => ({
            type: "input_image" as const,
            image_url: imageUrl,
            detail: "auto" as const,
          })),
        ];

        const rawText = await collectAiResponse({
          model: "openai/gpt-6-astra",
          input: [{ role: "user", content }],
        });

        const normalized = normalizeCvText(rawText);
        if (isLikelyUnreadablePdfText(normalized)) {
          return {
            ok: false,
            error: "لم ينجح التعرف الضوئي (OCR) في استخراج نص مقروء من صفحات الملف.",
          };
        }
        return { ok: true, text: normalized.slice(0, MAX_CV_TEXT_LENGTH) };
      } catch (error) {
        console.error("ocrPdfPageImages failed", error);
        return {
          ok: false,
          error: "تعذّر إكمال التعرف الضوئي (OCR) على ملف PDF المصوّر.",
        };
      }
    },
  );

function hasExpectedSignature(bytes: Uint8Array, extension: "pdf"): boolean {
  return (
    extension === "pdf" &&
    bytes.length >= 5 &&
    String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-"
  );
}
