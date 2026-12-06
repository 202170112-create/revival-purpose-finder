import { createFileRoute } from "@tanstack/react-router";
import type { ResponsesInputItem } from "@lovable.dev/ai-gateway";
import {
  findMatchingHandbookSections,
  NOT_FOUND_IN_HANDBOOK_REPLY,
  ONBOARDING_SYSTEM_PROMPT,
  onboardingChatInputSchema,
  type HandbookSection,
} from "@/lib/onboarding";

function answerFromGuide(
  guide: string,
  question: string,
): {
  reply: string;
  matchedSections: HandbookSection[];
  found: boolean;
} {
  const matchedSections = findMatchingHandbookSections(guide, question);
  if (matchedSections.length === 0) {
    return {
      reply: NOT_FOUND_IN_HANDBOOK_REPLY,
      matchedSections: [],
      found: false,
    };
  }

  const lines = matchedSections.flatMap((entry) =>
    entry.body
      .split(/\r?\n/)
      .map((line) => line.replace(/^[\s\-•*]+/, "").trim())
      .filter((line) => line && !line.endsWith(":")),
  );

  const sectionCitation = matchedSections.map((s) => `القسم ${s.number}: ${s.title}`).join("، ");

  if (lines.length === 0) {
    return {
      reply: `بناءً على دليل الشركة المعتمد (${sectionCitation}):\n\n${matchedSections[0]?.fullText ?? NOT_FOUND_IN_HANDBOOK_REPLY}`,
      matchedSections,
      found: true,
    };
  }

  return {
    reply: `بناءً على دليل الشركة المعتمد (${sectionCitation}):\n\n${lines.map((line) => `- ${line}`).join("\n")}`,
    matchedSections,
    found: true,
  };
}

function buildSectionHeaders(matchedSections: HandbookSection[], found: boolean): HeadersInit {
  const compact = matchedSections.map((s) => ({ number: s.number, title: s.title }));
  return {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Handbook-Sections": encodeURIComponent(JSON.stringify(compact)),
    "X-Handbook-Found": found ? "1" : "0",
  };
}

export const Route = createFileRoute("/api/onboarding-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { ensureAuthenticatedProfile, verifyBearerRequestUser } =
            await import("@/lib/security-store.server");
          const identity = await verifyBearerRequestUser(request);
          const { role } = await ensureAuthenticatedProfile(identity);
          if (role === "candidate" || role === "viewer") {
            return Response.json(
              { error: "هذا المساعد مخصص لمسؤولي التوظيف وإدارة الشركة فقط." },
              { status: 403 },
            );
          }
        } catch {
          return Response.json(
            { error: "يجب تسجيل الدخول أولاً لاستخدام المساعد الذكي." },
            { status: 401 },
          );
        }

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "تعذّرت قراءة الطلب." }, { status: 400 });
        }

        const parsed = onboardingChatInputSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json(
            { error: "أدخل سؤالاً واضحاً وتأكد من أن دليل الشركة غير فارغ." },
            { status: 400 },
          );
        }

        const matchedSections = findMatchingHandbookSections(
          parsed.data.guide,
          parsed.data.question,
        );

        try {
          const { streamResponse } = await import("@lovable.dev/ai-gateway");
          const history: ResponsesInputItem[] = parsed.data.history.map((message) =>
            message.role === "assistant"
              ? {
                  role: "assistant",
                  content: [{ type: "output_text", text: message.text }],
                }
              : { role: "user", content: message.text },
          );

          const sectionHint =
            matchedSections.length > 0
              ? `\n\nالأقسام الأقرب لسؤال الموظف: ${matchedSections.map((s) => `القسم ${s.number} (${s.title})`).join("، ")}. اذكر رقم القسم المرجعي المستخدم في إجابتك.`
              : `\n\nتنبيه: قد لا توجد إجابة صريحة لهذا السؤال في الدليل؛ إن لم تجدها نصاً، لا تخمّن ووجّه الموظف للتواصل مع الموارد البشرية (hr@company.com).`;

          const stream = await streamResponse(
            {
              model: "openai/gpt-6-astra",
              instructions: `${ONBOARDING_SYSTEM_PROMPT}${sectionHint}\n\nدليل الشركة المعتمد:\n${parsed.data.guide}`,
              input: [...history, { role: "user", content: parsed.data.question }],
            },
            { signal: request.signal },
          );

          const encoder = new TextEncoder();
          const output = new ReadableStream<Uint8Array>({
            async start(controller) {
              try {
                for await (const event of stream) {
                  if (event.type === "response.output_text.delta") {
                    controller.enqueue(encoder.encode(event.delta));
                  } else if (event.type === "response.refusal.delta") {
                    controller.enqueue(encoder.encode(event.delta));
                  }
                }
                controller.close();
              } catch (error) {
                console.error("Onboarding chat stream failed", error);
                controller.error(error);
              }
            },
          });

          return new Response(output, {
            headers: buildSectionHeaders(matchedSections, matchedSections.length > 0),
          });
        } catch (error) {
          console.error("Onboarding chat failed", error);
          return Response.json(
            { error: "تعذّر توليد الإجابة حالياً. أعد المحاولة بعد قليل." },
            { status: 500 },
          );
        }
      },
    },
  },
});
