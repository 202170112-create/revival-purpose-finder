import { useEffect, useRef, useState } from "react";
import type { ChatStatus } from "ai";
import { nanoid } from "nanoid";
import {
  BookOpen,
  BookOpenCheck,
  Building2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import assistantMark from "@/assets/nukhba-assistant.svg";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_COMPANY_GUIDE, QUICK_QUESTIONS, WELCOME_MESSAGE } from "@/lib/onboarding";
import { POLICY_EDIT_DENIED_MESSAGE } from "@/lib/workspace-auth";

type SectionCitation = {
  number: number;
  title: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  parts: [{ type: "text"; text: string }];
  citedSections?: SectionCitation[];
  notFoundInHandbook?: boolean;
  feedback?: "helpful" | "not_helpful";
  sourceQuestion?: string;
};

const welcomeMessage = (): ChatMessage => ({
  id: "welcome",
  role: "assistant",
  parts: [{ type: "text", text: WELCOME_MESSAGE }],
});

type OnboardingAssistantProps = {
  companyName?: string;
  companyHandbook?: string;
  canEditHandbook?: boolean;
  onHandbookUpdate?: (nextGuide: string) => Promise<void> | void;
  syncedHandbookTitle?: string;
  syncedHandbook?: string;
};

function parseSectionHeader(rawHeader: string | null): SectionCitation[] {
  if (!rawHeader) return [];
  try {
    const parsed = JSON.parse(decodeURIComponent(rawHeader)) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SectionCitation =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as { number?: unknown }).number === "number" &&
          typeof (item as { title?: unknown }).title === "string",
      )
      .slice(0, 3);
  } catch {
    return [];
  }
}

export function OnboardingAssistant({
  companyName,
  companyHandbook,
  canEditHandbook = true,
  onHandbookUpdate,
  syncedHandbookTitle,
  syncedHandbook,
}: OnboardingAssistantProps = {}) {
  const initialGuide = companyHandbook?.trim() || DEFAULT_COMPANY_GUIDE;
  const [draftGuide, setDraftGuide] = useState(initialGuide);
  const [activeGuide, setActiveGuide] = useState(initialGuide);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [welcomeMessage()]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [error, setError] = useState<string | null>(null);
  const [activeAssistantId, setActiveAssistantId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isGenerating = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (companyHandbook?.trim()) {
      setDraftGuide(companyHandbook);
      setActiveGuide(companyHandbook);
    }
  }, [companyHandbook]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const focusComposer = () => {
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const updateGuide = async () => {
    if (!canEditHandbook) {
      toast.error(POLICY_EDIT_DENIED_MESSAGE);
      return;
    }
    const guide = draftGuide.trim();
    if (!guide) {
      toast.error("لا يمكن تحديث الدليل وهو فارغ.");
      return;
    }
    try {
      await onHandbookUpdate?.(guide);
      setActiveGuide(guide);
      toast.success("تم تحديث دليل الشركة", {
        description: "سيستخدم المساعد هذه النسخة المحدّثة في الإجابات القادمة.",
      });
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : POLICY_EDIT_DENIED_MESSAGE);
    }
  };

  const mergeRoleHandbook = async () => {
    if (!canEditHandbook) {
      toast.error(POLICY_EDIT_DENIED_MESSAGE);
      return;
    }
    const snippet = syncedHandbook?.trim();
    if (!snippet) return;
    const baseWithoutRoleHeader = (companyHandbook?.trim() || DEFAULT_COMPANY_GUIDE).trim();
    const merged = `${baseWithoutRoleHeader}\n\nالقسم 6: مهام وتفاصيل الوظيفة الحالية (${syncedHandbookTitle?.trim() || "الوظيفة"}):\n${snippet}`;
    try {
      await onHandbookUpdate?.(merged);
      setDraftGuide(merged);
      setActiveGuide(merged);
      toast.success(
        syncedHandbookTitle
          ? `تمت مزامنة دليل الشركة مع متطلبات تهيئة «${syncedHandbookTitle}»`
          : "تمت مزامنة دليل الشركة مع مقتطف دليل العمل الحالي",
      );
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : POLICY_EDIT_DENIED_MESSAGE);
    }
  };

  const clearChat = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([welcomeMessage()]);
    setInput("");
    setError(null);
    setStatus("ready");
    setActiveAssistantId(null);
    focusComposer();
  };

  const executeAssistantRequest = async (params: {
    question: string;
    assistantId: string;
    history: Array<{ role: "user" | "assistant"; text: string }>;
  }) => {
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (accessToken) {
        headers["Authorization"] = `Bearer ${accessToken}`;
      }

      const response = await fetch("/api/onboarding-chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          guide: activeGuide,
          question: params.question,
          history: params.history,
        }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "تعذّر الاتصال بالمساعد الذكي.");
      }

      const headerSections = parseSectionHeader(response.headers.get("X-Handbook-Sections"));
      const headerFound = response.headers.get("X-Handbook-Found") === "1";

      setStatus("streaming");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        const partial = answer;
        setMessages((previous) =>
          previous.map((message) =>
            message.id === params.assistantId
              ? { ...message, parts: [{ type: "text", text: partial }] }
              : message,
          ),
        );
      }
      answer += decoder.decode();
      if (!answer.trim()) throw new Error("لم يصل نص للإجابة. أعد المحاولة.");

      const looksNotFound =
        !headerFound ||
        answer.includes("غير موجودة") ||
        answer.includes("غير مدرجة") ||
        answer.includes("hr@company.com");

      setMessages((previous) =>
        previous.map((message) =>
          message.id === params.assistantId
            ? {
                ...message,
                parts: [{ type: "text", text: answer }],
                citedSections: looksNotFound ? [] : headerSections,
                notFoundInHandbook: looksNotFound && headerSections.length === 0,
              }
            : message,
        ),
      );
      setStatus("ready");
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        setMessages((previous) =>
          previous.filter(
            (message) =>
              message.id !== params.assistantId || message.parts[0].text.trim().length > 0,
          ),
        );
        setStatus("ready");
      } else {
        setError(caught instanceof Error ? caught.message : "تعذّر توليد الإجابة حالياً.");
        setStatus("ready");
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setActiveAssistantId(null);
      focusComposer();
    }
  };

  const send = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || isGenerating) return;
    if (!activeGuide.trim()) {
      setError("حدّث دليل الشركة أولاً حتى يتمكن المساعد من الإجابة.");
      return;
    }

    const history = messages
      .filter((message) => message.id !== "welcome" && message.parts[0].text.trim())
      .slice(-10)
      .map((message) => ({ role: message.role, text: message.parts[0].text }));
    const assistantId = nanoid();
    const userMessage: ChatMessage = {
      id: nanoid(),
      role: "user",
      parts: [{ type: "text", text: question }],
    };
    const assistantMessage: ChatMessage = {
      id: assistantId,
      role: "assistant",
      parts: [{ type: "text", text: "" }],
      sourceQuestion: question,
    };

    setMessages((previous) => [...previous, userMessage, assistantMessage]);
    setInput("");
    setError(null);
    setStatus("submitted");
    setActiveAssistantId(assistantId);
    focusComposer();

    await executeAssistantRequest({ question, assistantId, history });
  };

  const regenerateAnswer = async (assistantMessageId: string) => {
    if (isGenerating) return;
    const idx = messages.findIndex((m) => m.id === assistantMessageId);
    if (idx < 0) return;

    const targetMsg = messages[idx]!;
    let question = targetMsg.sourceQuestion?.trim() ?? "";
    if (!question) {
      for (let i = idx - 1; i >= 0; i--) {
        if (messages[i]!.role === "user") {
          question = messages[i]!.parts[0].text.trim();
          break;
        }
      }
    }
    if (!question) return;

    const history = messages
      .slice(0, idx)
      .filter((m) => m.id !== "welcome" && m.parts[0].text.trim())
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.parts[0].text }));

    setMessages((prev) =>
      prev.map((m) =>
        m.id === assistantMessageId
          ? {
              ...m,
              parts: [{ type: "text", text: "" }],
              citedSections: [],
              notFoundInHandbook: false,
              sourceQuestion: question,
            }
          : m,
      ),
    );
    setError(null);
    setStatus("submitted");
    setActiveAssistantId(assistantMessageId);

    await executeAssistantRequest({
      question,
      assistantId: assistantMessageId,
      history,
    });
  };

  const setFeedback = (assistantMessageId: string, feedback: "helpful" | "not_helpful") => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === assistantMessageId
          ? m.feedback === feedback
            ? (() => {
                const { feedback: _removed, ...rest } = m;
                return rest;
              })()
            : { ...m, feedback }
          : m,
      ),
    );
    toast.success(
      feedback === "helpful"
        ? "شكراً لتقييمك الإيجابي؛ يساعدنا ذلك في تحسين دقة دليل التهيئة."
        : "تم تسجيل ملاحظتك؛ يُرجى مراجعة قسم الموارد البشرية لتحديث الدليل إذا لزم.",
    );
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <section
        className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6"
        aria-labelledby="guide-title"
      >
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              <BookOpenCheck className="size-5" />
            </span>
            <div>
              <h2 id="guide-title" className="font-display text-xl">
                دليل الشركة وسياسات العمل
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {companyName ? `${companyName} — ` : ""}المصدر الوحيد لإجابات المساعد
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canEditHandbook && syncedHandbook?.trim() && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void mergeRoleHandbook()}
                className="text-xs whitespace-nowrap"
              >
                دمج دليل الوظيفة الحالية
              </Button>
            )}
            <Badge variant="secondary" className="gap-1.5">
              <Building2 className="size-3.5" />
              {canEditHandbook ? "دليل قابل للتعديل" : "للقراءة فقط"}
            </Badge>
          </div>
        </div>

        {!canEditHandbook && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-foreground"
          >
            <ShieldAlert className="size-4 shrink-0 text-amber-600" />
            <span>{POLICY_EDIT_DENIED_MESSAGE}</span>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="company-guide">
            {canEditHandbook ? "عدّل السياسات أو الصق دليل شركتك" : "نسخة الدليل المعتمدة للشركة"}
          </Label>
          <Textarea
            id="company-guide"
            value={draftGuide}
            onChange={(event) => canEditHandbook && setDraftGuide(event.target.value)}
            readOnly={!canEditHandbook}
            className="min-h-[460px] resize-y leading-7"
            maxLength={20000}
            spellCheck={false}
          />
          <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>{draftGuide.length.toLocaleString("ar")} / 20,000 حرف</span>
            {canEditHandbook && draftGuide.trim() !== activeGuide.trim() && (
              <span className="text-accent-foreground">تعديلات لم تُحدّث بعد</span>
            )}
          </div>
        </div>
        {canEditHandbook && (
          <Button
            className="mt-4 w-full"
            onClick={() => void updateGuide()}
            disabled={!draftGuide.trim()}
          >
            <RefreshCw /> تحديث الدليل
          </Button>
        )}
      </section>

      <section
        className="flex h-[680px] min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-soft lg:h-[720px]"
        aria-labelledby="assistant-title"
      >
        <header className="flex items-center justify-between gap-3 border-b px-4 py-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <img src={assistantMark} alt="" className="size-10 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <h2 id="assistant-title" className="truncate font-display text-lg">
                مساعد نخبة الذكي
              </h2>
              <p className="truncate text-xs text-muted-foreground">
                إجابات موثقة بأرقام أقسام دليل {companyName || "الشركة"}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearChat}
            disabled={messages.length === 1 && !isGenerating}
          >
            <Trash2 /> مسح المحادثة
          </Button>
        </header>

        <Conversation className="min-h-0 flex-1" aria-live="polite">
          <ConversationContent className="gap-6 p-4 sm:p-5">
            {messages.map((message) => {
              const text = message.parts[0].text;
              const isWaiting = message.id === activeAssistantId && !text;
              const isWelcome = message.id === "welcome";

              return message.role === "user" ? (
                <Message key={message.id} from="user" className="max-w-[88%]">
                  <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:leading-7 group-[.is-user]:text-primary-foreground">
                    {message.parts.map((part, index) => (
                      <MessageResponse key={index}>{part.text}</MessageResponse>
                    ))}
                  </MessageContent>
                </Message>
              ) : (
                <div key={message.id} className="flex items-start gap-2.5">
                  <img
                    src={assistantMark}
                    alt="مساعد نخبة"
                    className="mt-1 size-8 shrink-0 rounded-lg"
                  />
                  <Message from="assistant" className="min-w-0 max-w-full flex-1">
                    <MessageContent className="w-full leading-7">
                      {isWaiting ? (
                        <Shimmer className="py-2">أراجع أقسام دليل الشركة وأكتب الإجابة...</Shimmer>
                      ) : (
                        message.parts.map((part, index) => (
                          <MessageResponse
                            key={index}
                            isAnimating={message.id === activeAssistantId && status === "streaming"}
                          >
                            {part.text}
                          </MessageResponse>
                        ))
                      )}
                      {text && !isWelcome && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                          <div className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">
                            <BookOpen className="size-3 shrink-0" />
                            {message.citedSections && message.citedSections.length > 0 ? (
                              <span>
                                المرجع:{" "}
                                {message.citedSections
                                  .map((s) => `القسم ${s.number.toLocaleString("ar")} (${s.title})`)
                                  .join(" · ")}
                              </span>
                            ) : message.notFoundInHandbook ? (
                              <span>غير مدرج في الدليل — يُنصح بالتواصل مع الموارد البشرية</span>
                            ) : (
                              <span>المصدر: دليل سياسات الشركة</span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={isGenerating}
                              onClick={() => void regenerateAnswer(message.id)}
                              className="h-7 px-2 text-[11px] whitespace-nowrap"
                            >
                              <RotateCcw className="size-3" /> إعادة توليد الإجابة
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant={message.feedback === "helpful" ? "default" : "outline"}
                              aria-pressed={message.feedback === "helpful"}
                              onClick={() => setFeedback(message.id, "helpful")}
                              className="h-7 px-2 text-[11px] whitespace-nowrap"
                              aria-label="تقييم الإجابة بأنها مفيدة"
                            >
                              <ThumbsUp className="size-3" /> مفيد
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant={
                                message.feedback === "not_helpful" ? "destructive" : "outline"
                              }
                              aria-pressed={message.feedback === "not_helpful"}
                              onClick={() => setFeedback(message.id, "not_helpful")}
                              className="h-7 px-2 text-[11px] whitespace-nowrap"
                              aria-label="تقييم الإجابة بأنها غير مفيدة"
                            >
                              <ThumbsDown className="size-3" /> غير مفيد
                            </Button>
                          </div>
                        </div>
                      )}
                    </MessageContent>
                  </Message>
                </div>
              );
            })}
          </ConversationContent>
          <ConversationScrollButton aria-label="الانتقال إلى أحدث رسالة" />
        </Conversation>

        <div className="border-t bg-background/60 p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap gap-2" aria-label="أسئلة مقترحة سريعة">
            {QUICK_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                className="rounded-full border bg-background px-3 py-1.5 text-right text-xs leading-5 text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  setInput(question);
                  void send(question);
                }}
                disabled={isGenerating}
              >
                {question}
              </button>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="mb-3 rounded-lg border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <PromptInput
            className="rounded-xl bg-card"
            onSubmit={(message) => {
              void send(message.text);
            }}
          >
            <Label htmlFor="onboarding-question" className="sr-only">
              اسأل عن سياسات الشركة
            </Label>
            <PromptInputTextarea
              id="onboarding-question"
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="اكتب سؤالك عن العمل في الشركة..."
              rows={2}
              maxLength={1000}
              autoFocus
              className="min-h-14"
            />
            <PromptInputFooter className="justify-end">
              <PromptInputSubmit
                status={status}
                disabled={!isGenerating && !input.trim()}
                onStop={() => abortRef.current?.abort()}
                aria-label={isGenerating ? "إيقاف الإجابة" : "إرسال السؤال"}
              />
            </PromptInputFooter>
          </PromptInput>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            يجيب المساعد من الدليل فقط مع رقم القسم المرجعي، ويوجّهك للموارد البشرية عند غياب
            المعلومة.
          </p>
        </div>
      </section>
    </div>
  );
}
