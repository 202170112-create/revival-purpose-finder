import {
  isLikelyUnreadablePdfText,
  MAX_CV_TEXT_LENGTH,
  normalizeCvText,
  OCR_FAILED_ERROR_MESSAGE,
} from "@/lib/cv-file";

export type PdfOcrResult =
  | { ok: true; text: string; method: "vision" | "tesseract"; pagesProcessed: number }
  | { ok: false; error: string };

const MAX_OCR_PAGES = 4;

/**
 * Renders PDF pages onto an HTML canvas in the browser using unpdf's pdf.js runtime
 * so scanned/image-only PDFs can be processed via Vision OCR or Tesseract.js fallback.
 */
export async function renderPdfPagesToImages(file: File): Promise<string[]> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("تحويل صفحات PDF غير متاح خارج المتصفح.");
  }

  const buffer = await file.arrayBuffer();
  const { getResolvedPDFJS } = await import("unpdf");
  const pdfjs = await getResolvedPDFJS();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdfDoc = await loadingTask.promise;

  const pageCount = Math.min(pdfDoc.numPages, MAX_OCR_PAGES);
  const images: string[] = [];

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
    const page = await pdfDoc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1.8 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("تعذّر تهيئة لوحة الرسم لقراءة صفحات الملف.");
    }

    await page.render({ canvasContext: context, viewport, canvas }).promise;
    images.push(canvas.toDataURL("image/png"));
    page.cleanup();
  }

  if (
    "destroy" in pdfDoc &&
    typeof (pdfDoc as { destroy?: () => Promise<void> | void }).destroy === "function"
  ) {
    await (pdfDoc as { destroy: () => Promise<void> | void }).destroy();
  }
  return images;
}

export async function runBrowserTesseractOcr(pageImages: string[]): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["ara", "eng"]);
  try {
    const pageTexts: string[] = [];
    for (const img of pageImages) {
      const result = await worker.recognize(img);
      const text = normalizeCvText(result.data.text ?? "");
      if (text) pageTexts.push(text);
    }
    return normalizeCvText(pageTexts.join("\n\n"));
  } finally {
    await worker.terminate();
  }
}

export async function extractScannedPdfWithOcr(params: {
  file: File;
  serverOcr?: (input: {
    data: { fileName: string; pageImages: string[] };
  }) => Promise<{ ok: true; text: string } | { ok: false; error: string; unavailable?: boolean }>;
  onProgress?: (statusText: string) => void;
}): Promise<PdfOcrResult> {
  try {
    params.onProgress?.("جارٍ تحويل صفحات ملف PDF المصوّر لقراءتها بتقنية التعرف الضوئي (OCR)...");
    const pageImages = await renderPdfPagesToImages(params.file);
    if (pageImages.length === 0) {
      return { ok: false, error: OCR_FAILED_ERROR_MESSAGE };
    }

    if (params.serverOcr) {
      try {
        params.onProgress?.("جارٍ استخراج النص العربي والإنجليزي من الصفحات عبر OCR...");
        const serverRes = await params.serverOcr({
          data: { fileName: params.file.name, pageImages },
        });
        if (serverRes.ok) {
          const normalized = normalizeCvText(serverRes.text);
          if (!isLikelyUnreadablePdfText(normalized)) {
            return {
              ok: true,
              text: normalized.slice(0, MAX_CV_TEXT_LENGTH),
              method: "vision",
              pagesProcessed: pageImages.length,
            };
          }
        }
      } catch {
        // Fall back to local Tesseract OCR below
      }
    }

    params.onProgress?.("جارٍ تشغيل محرك التعرف الضوئي المحلي (OCR) على الصفحات...");
    const tesseractText = await runBrowserTesseractOcr(pageImages);
    if (isLikelyUnreadablePdfText(tesseractText)) {
      return { ok: false, error: OCR_FAILED_ERROR_MESSAGE };
    }

    return {
      ok: true,
      text: tesseractText.slice(0, MAX_CV_TEXT_LENGTH),
      method: "tesseract",
      pagesProcessed: pageImages.length,
    };
  } catch (error) {
    console.error("extractScannedPdfWithOcr failed", error);
    return {
      ok: false,
      error: OCR_FAILED_ERROR_MESSAGE,
    };
  }
}
