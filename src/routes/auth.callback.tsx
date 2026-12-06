import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { GoogleAuthGate } from "@/components/google-auth-gate";
import { supabase } from "@/integrations/supabase/client";
import { consumeAuthDestination } from "@/lib/auth-navigation";
import { upsertUserProfileFromUser } from "@/lib/supabase-profile-sync";
import { getAuthenticatedWorkspace } from "@/lib/workspace-security.functions";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "إكمال الدخول — نخبة" },
      { name: "description", content: "إكمال تسجيل الدخول الآمن إلى حساب نخبة." },
      { property: "og:title", content: "إكمال الدخول — نخبة" },
      { property: "og:description", content: "جارٍ تأكيد حسابك وفتح مساحة العمل الخاصة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthCallback,
});

function readCallbackUrlParams(): {
  code: string | null;
  oauthError: string | null;
} {
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const code = searchParams.get("code");
  const errCode = searchParams.get("error") ?? hashParams.get("error");
  const errDesc =
    searchParams.get("error_description") ?? hashParams.get("error_description") ?? errCode;

  return {
    code,
    oauthError: errDesc ? decodeURIComponent(errDesc) : null,
  };
}

function notifyOpenerAndBroadcast(payload: Record<string, unknown>) {
  try {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(payload, window.location.origin);
    }
  } catch {
    // Ignore cross-origin opener errors
  }
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel("nukhba-auth");
      channel.postMessage(payload);
      channel.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }
}

function AuthCallback() {
  const router = useRouter();
  const ensureWorkspace = useServerFn(getAuthenticatedWorkspace);
  const [failedError, setFailedError] = useState<{
    message: string;
    raw: string;
  } | null>(null);
  const [popupCompleted, setPopupCompleted] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { code, oauthError } = readCallbackUrlParams();
        if (oauthError) {
          console.error("[Nukhba Auth Callback Error]", oauthError);
          notifyOpenerAndBroadcast({ type: "nukhba-oauth-error", error: oauthError });
          if (active) {
            setFailedError({
              message: "تعذّر إكمال تسجيل الدخول بحساب Google.",
              raw: oauthError,
            });
          }
          return;
        }

        let { data, error } = await supabase.auth.getSession();
        if (!data.session && code) {
          const exchanged = await supabase.auth.exchangeCodeForSession(code);
          if (exchanged.error) {
            error = exchanged.error;
          } else if (exchanged.data.session) {
            data = { session: exchanged.data.session };
            error = null;
          }
        }

        if (!active) return;
        if (error || !data.session) {
          const raw =
            error?.message ?? "لم يتم العثور على جلسة دخول صالحة بعد العودة من موفّر المصادقة.";
          console.error("[Nukhba Auth Callback Error]", error ?? raw);
          notifyOpenerAndBroadcast({
            type: "nukhba-oauth-error",
            error: raw,
          });
          setFailedError({
            message: "تعذّر إكمال تسجيل الدخول. لم يتم إنشاء جلسة دخول نشطة.",
            raw,
          });
          return;
        }

        await upsertUserProfileFromUser(data.session.user);
        await ensureWorkspace({});
        if (!active) return;

        const isPopup = Boolean(window.opener && !window.opener.closed);
        notifyOpenerAndBroadcast({
          type: "nukhba-oauth-complete",
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });

        if (isPopup || window.name === "nukhba_google_oauth") {
          setPopupCompleted(true);
          window.setTimeout(() => {
            window.close();
          }, 250);
          return;
        }

        router.history.replace(consumeAuthDestination());
      } catch (err) {
        console.error("[Nukhba Auth Callback Setup Error]", err);
        const raw = err instanceof Error ? err.message : String(err);
        if (active) {
          setFailedError({
            message: "حدث خطأ أثناء تهيئة ملفك الشخصي بعد تسجيل الدخول.",
            raw,
          });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [ensureWorkspace, router]);

  if (failedError) {
    return (
      <GoogleAuthGate
        initialError={failedError.message}
        initialRawError={failedError.raw}
        onAuthenticated={() => {
          router.history.replace("/");
        }}
      />
    );
  }

  return (
    <main
      className="flex min-h-screen overflow-x-hidden items-center justify-center px-4"
      dir="rtl"
    >
      <div className="max-w-sm text-center">
        <h1 className="font-display text-2xl">
          {popupCompleted ? "تم تسجيل الدخول بنجاح" : "جارٍ تأكيد حسابك وتهيئة الصلاحيات..."}
        </h1>
        <p className="mt-3 text-muted-foreground">
          {popupCompleted
            ? "يمكنك إغلاق هذه النافذة والعودة إلى تطبيق نخبة."
            : "ستنتقل تلقائياً إلى لوحة التحكم الخاصة بك."}
        </p>
        {popupCompleted && (
          <Link
            to="/"
            className="mt-5 inline-flex rounded-md bg-primary px-5 py-2.5 text-primary-foreground"
          >
            الفتح في هذه النافذة
          </Link>
        )}
      </div>
    </main>
  );
}
