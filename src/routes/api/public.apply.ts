import { createFileRoute } from "@tanstack/react-router";
import {
  getCvFileExtension,
  MAX_CV_FILE_BYTES,
  MAX_CV_TEXT_LENGTH,
  normalizeCvText,
} from "@/lib/cv-file";

function getClientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const ua = request.headers.get("user-agent")?.slice(0, 80) ?? "ua";
  return `${forwarded || realIp || "local"}::${ua}`;
}

async function extractBestEffortCvText(
  bytes: Uint8Array,
  extension: "pdf" | "docx" | "txt" | "md",
): Promise<string> {
  try {
    if (extension === "txt" || extension === "md") {
      return normalizeCvText(new TextDecoder().decode(bytes)).slice(0, MAX_CV_TEXT_LENGTH);
    }
    if (extension === "docx") {
      const mammoth = await import("mammoth");
      const arrayBuffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      const res = await mammoth.extractRawText({ arrayBuffer });
      return normalizeCvText(res.value ?? "").slice(0, MAX_CV_TEXT_LENGTH);
    }
    if (extension === "pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const raw = (await extractText(pdf, { mergePages: true })).text ?? "";
      return normalizeCvText(raw).slice(0, MAX_CV_TEXT_LENGTH);
    }
  } catch {
    // Allow binary resume upload even if text extraction fails on scanned PDFs
  }
  return "";
}

export const Route = createFileRoute("/api/public/apply")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const jobId = url.searchParams.get("jobId")?.trim() ?? "";
        if (!jobId) {
          return Response.json({ error: "معرّف الوظيفة مطلوب." }, { status: 400 });
        }
        const { getPublicJobPosting } = await import("@/lib/security-store.server");
        const job = await getPublicJobPosting(jobId);
        if (!job) {
          return Response.json(
            { error: "الوظيفة المطلوبة غير متاحة أو تم إغلاقها." },
            { status: 404 },
          );
        }
        return Response.json(
          { job },
          { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
        );
      },
      POST: async ({ request }) => {
        try {
          const formData = await request.formData();
          const jobId = String(formData.get("jobId") ?? "").trim();
          const applicantName = String(formData.get("applicantName") ?? "").trim();
          const applicantEmail = String(formData.get("applicantEmail") ?? "").trim();
          const applicantPhone = String(formData.get("applicantPhone") ?? "").trim();
          const coverNote = String(formData.get("coverNote") ?? "").trim();
          const consent = String(formData.get("consent") ?? "") === "true";
          const captchaToken = String(formData.get("captchaToken") ?? "").trim();
          const captchaAnswer = String(formData.get("captchaAnswer") ?? "").trim();
          const fileEntry = formData.get("file");

          if (!jobId) {
            return Response.json({ error: "رابط الوظيفة غير صالح." }, { status: 400 });
          }
          if (applicantName.length < 2) {
            return Response.json({ error: "يرجى إدخال الاسم الكامل بشكل صحيح." }, { status: 400 });
          }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)) {
            return Response.json({ error: "يرجى إدخال بريد إلكتروني صحيح." }, { status: 400 });
          }
          if (!consent) {
            return Response.json(
              { error: "يجب الموافقة على إقرار الخصوصية قبل رفع السيرة الذاتية." },
              { status: 400 },
            );
          }
          if (!(fileEntry instanceof File) || fileEntry.size === 0) {
            return Response.json(
              { error: "يرجى إرفاق ملف السيرة الذاتية قبل الإرسال." },
              { status: 400 },
            );
          }
          if (fileEntry.size > MAX_CV_FILE_BYTES) {
            return Response.json(
              { error: "حجم ملف السيرة الذاتية يتجاوز الحد الأقصى (8 ميجابايت)." },
              { status: 400 },
            );
          }

          const extension = getCvFileExtension(fileEntry.name);
          if (!extension) {
            return Response.json(
              { error: "صيغة الملف غير مدعومة. الصيغ المقبولة: PDF أو DOCX أو TXT أو MD." },
              { status: 400 },
            );
          }

          const bytes = new Uint8Array(await fileEntry.arrayBuffer());
          const extractedText = await extractBestEffortCvText(bytes, extension);
          const mimeType =
            fileEntry.type ||
            (extension === "pdf"
              ? "application/pdf"
              : extension === "docx"
                ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                : "text/plain; charset=utf-8");

          const { submitPublicApplicationServer } = await import("@/lib/security-store.server");
          const saved = await submitPublicApplicationServer({
            jobId,
            applicantName,
            applicantEmail,
            applicantPhone,
            coverNote,
            cvText: extractedText || `ملف مرفق: ${fileEntry.name}`,
            fileName: fileEntry.name,
            mimeType,
            fileBytes: bytes,
            clientKey: getClientKey(request),
            captchaToken,
            captchaAnswer,
          });

          return Response.json(
            {
              ok: true,
              ...saved,
            },
            {
              status: 201,
              headers: {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
              },
            },
          );
        } catch (err) {
          console.error("[Nukhba Public Apply Error]", err);
          const msg =
            err instanceof Error && err.message
              ? err.message
              : "تعذّر حفظ طلب التقديم وملف السيرة الذاتية. يرجى المحاولة مرة أخرى.";
          const status = msg.includes("تم تجاوز الحد المسموح") ? 429 : 400;
          return Response.json({ error: msg }, { status });
        }
      },
    },
  },
});
