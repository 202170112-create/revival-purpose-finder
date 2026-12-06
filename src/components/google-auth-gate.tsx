import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import assistantMark from "@/assets/nukhba-assistant.svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { rememberAuthDestination } from "@/lib/auth-navigation";
import { upsertUserProfileFromUser } from "@/lib/supabase-profile-sync";

function isSupabaseConfiguredInBrowser(): boolean {
  return Boolean(
    import.meta.env["VITE_SUPABASE_URL"] && import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
  );
}

function parseCooldownSeconds(message: string): number | null {
  const match = message.match(/after\s+(\d+)\s+second/i);
  if (!match?.[1]) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function extractRawErrorMessage(err: unknown): string {
  if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
    return err.message;
  }
  return String(err);
}

const EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmal.com": "gmail.com", "gamil.com": "gmail.com", "gmil.com": "gmail.com",
  "gmail.co": "gmail.com", "gmail.con": "gmail.com", "gmaill.com": "gmail.com", "gnail.com": "gmail.com",
  "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com", "yaho.com": "yahoo.com", "outlok.com": "outlook.com",
};

export function suggestEmailFix(email: string): string | null {
  const [local, domain] = email.trim().toLowerCase().split("@");
  if (!local || !domain) return null;
  const fixed = EMAIL_DOMAIN_TYPOS[domain];
  return fixed ? `${local}@${fixed}` : null;
}

function translateUnifiedEmailAuthError(raw: string): {
  message: string;
  cooldownSeconds?: number;
  hideRaw?: boolean;
} {
  const cooldown = parseCooldownSeconds(raw);
  if (cooldown !== null) {
    return {
      cooldownSeconds: cooldown,
      message: `لأسباب أمنية، يرجى الانتظار ${cooldown} ثانية قبل إرسال طلب جديد.`,
    };
  }

  if (/rate limit|too many requests|over_email_send_rate_limit/i.test(raw)) {
    return {
      cooldownSeconds: 60,
      message: "تم تجاوز الحد المسموح للطلبات المتتالية. يرجى الانتظار دقيقة ثم المحاولة مجدداً.",
    };
  }

  if (/user already registered|already been registered|already exists/i.test(raw)) {
    return {
      message: "كلمة المرور غير صحيحة لهذا البريد الإلكتروني.",
      hideRaw: true,
    };
  }

  if (/email not confirmed/i.test(raw)) {
    return {
      message:
        "يرجى تأكيد بريدك الإلكتروني أولاً عبر رابط التفعيل المرسل إليك، ثم أعد تسجيل الدخول.",
    };
  }

  if (/STAFF_GOOGLE_REQUIRED|database error saving new user/i.test(raw)) {
    return {
      message:
        "هذا البريد مخصص للإدارة أو الـ HR. ادخل عبر «تسجيل الدخول عبر Google»، أو اطلب من مدير الشركة تعيين كلمة مرور مبدئية لك.",
      hideRaw: true,
    };
  }

  if (/invalid login credentials/i.test(raw)) {
    return {
      message: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    };
  }

  if (/password.*at least|weak_password|password should be/i.test(raw)) {
    return {
      message: "كلمة المرور يجب أن تتكوّن من 6 أحرف على الأقل وتكون أكثر قوة.",
    };
  }

  return {
    message: "تعذّر إتمام الدخول بالبريد الإلكتروني وكلمة المرور.",
  };
}

function translateGoogleAuthError(rawMessage: string): string {
  if (/cancel|closed/i.test(rawMessage)) {
    return "تم إغلاق نافذة تسجيل الدخول عبر Google قبل إتمام العملية.";
  }
  if (/unsupported provider|provider is not enabled/i.test(rawMessage)) {
    return "موفّر Google غير مفعّل في إعدادات Supabase Auth.";
  }
  if (/popup|blocked/i.test(rawMessage)) {
    return "قام المتصفح بحظر نافذة تسجيل الدخول المنبثقة. استخدم زر الفتح المباشر أدناه.";
  }
  return "تعذّر إتمام تسجيل الدخول عبر Google.";
}

export function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  );
}

type GoogleAuthGateProps = {
  destination?: string;
  initialError?: string | null;
  initialRawError?: string | null;
  onAuthenticated?: () => void | Promise<void>;
};

export function GoogleAuthGate({
  destination = "/",
  initialError = null,
  initialRawError = null,
  onAuthenticated,
}: GoogleAuthGateProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [rawError, setRawError] = useState<string | null>(initialRawError);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);
  const supabaseConfigured = isSupabaseConfiguredInBrowser();

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const clearErrors = () => {
    setError(null);
    setRawError(null);
    setNotice(null);
  };

  const handleGoogleSignIn = async () => {
    clearErrors();
    setLoading("google");
    rememberAuthDestination(destination);
    try {
      if (!supabaseConfigured) throw new Error("خدمة المصادقة غير مهيأة حالياً.");
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/auth/callback`,
      });
      if (result.error) throw result.error;
      if (result.redirected) return;
      const { data } = await supabase.auth.getUser();
      await upsertUserProfileFromUser(data.user);
      await onAuthenticated?.();
    } catch (err) {
      setError(translateGoogleAuthError(extractRawErrorMessage(err)));
    } finally {
      setLoading(null);
    }
  };

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault();
    if (cooldownSeconds > 0) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError("يرجى إدخال البريد الإلكتروني.");
      return;
    }

    const suggestion = suggestEmailFix(cleanEmail);
    if (suggestion) {
      setError(`هل تقصد ${suggestion}؟ صحّح البريد ثم أعد المحاولة.`);
      setRawError(null);
      return;
    }

    clearErrors();
    setLoading("email");
    rememberAuthDestination(destination);
    try {
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (!signInError) {
        await upsertUserProfileFromUser(signInData.user ?? signInData.session?.user);
        await onAuthenticated?.();
        return;
      }

      const signInRaw = extractRawErrorMessage(signInError);
      if (/email not confirmed/i.test(signInRaw)) {
        throw signInError;
      }

      if (!/invalid login credentials|user not found/i.test(signInRaw)) {
        throw signInError;
      }

      const inferredName = cleanEmail.split("@")[0] || "متقدم نخبة";
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: inferredName },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (signUpError) {
        const signUpRaw = extractRawErrorMessage(signUpError);
        if (/user already registered|already been registered|already exists/i.test(signUpRaw)) {
          setError("كلمة المرور غير صحيحة لهذا البريد الإلكتروني.");
          setRawError(null);
          return;
        }
        throw signUpError;
      }

      const existingAccountObfuscated =
        Boolean(signUpData.user) &&
        Array.isArray(signUpData.user?.identities) &&
        signUpData.user.identities.length === 0 &&
        !signUpData.session;

      if (existingAccountObfuscated) {
        setError("كلمة المرور غير صحيحة لهذا البريد الإلكتروني.");
        setRawError(null);
        return;
      }

      if (signUpData.session) {
        await upsertUserProfileFromUser(signUpData.user ?? signUpData.session.user);
        toast.success("تم إنشاء حسابك وتسجيل الدخول بنجاح");
        await onAuthenticated?.();
      } else {
        setNotice(
          "تم إنشاء الحساب وإرسال رابط التفعيل إلى بريدك الإلكتروني. افتحه لإكمال تسجيل الدخول.",
        );
      }
    } catch (err) {
      console.error("[Nukhba Email Auth Error]", err);
      const raw = extractRawErrorMessage(err);
      const translated = translateUnifiedEmailAuthError(raw);
      if (translated.cooldownSeconds) {
        setCooldownSeconds(translated.cooldownSeconds);
      }
      setError(translated.message);
      setRawError(translated.hideRaw ? null : raw);
    } finally {
      setLoading(null);
    }
  };

  const handleForgotPassword = async () => {
    clearErrors();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError("أدخل بريدك الإلكتروني أولاً ثم اضغط «نسيت كلمة المرور».");
      return;
    }

    setLoading("reset");
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth/reset`,
      });
      if (resetError) throw resetError;
      setNotice("تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.");
      toast.success("تم إرسال رابط استعادة كلمة المرور");
    } catch (err) {
      console.error("[Nukhba Password Reset Error]", err);
      const raw = extractRawErrorMessage(err);
      const cooldown = parseCooldownSeconds(raw);
      if (cooldown !== null) {
        setCooldownSeconds(cooldown);
      }
      setError("تعذّر إرسال رابط استعادة كلمة المرور.");
      setRawError(raw);
    } finally {
      setLoading(null);
    }
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-background pb-16" dir="rtl">
      <header className="bg-hero text-primary-foreground">
        <div className="mx-auto max-w-4xl px-5 py-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-brand text-3xl sm:text-4xl font-extrabold leading-relaxed tracking-normal">
                نخبة
              </h1>
              <p className="mt-2 text-sm opacity-90">
                منصة التقديم الوظيفي وفرز السير الذاتية وتأهيل الموظفين الجدد
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl bg-primary-foreground/10 px-4 py-2 text-xs">
              <ShieldCheck className="size-4" />
              مصادقة موحّدة ومحمية
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto -mt-6 max-w-lg px-5">
        <section className="space-y-5 rounded-2xl border bg-card p-6 shadow-soft sm:p-8">
          <div className="flex items-start gap-3">
            <img src={assistantMark} alt="نخبة" className="size-12 shrink-0 rounded-2xl" />
            <div>
              <h2 className="font-brand text-xl sm:text-2xl font-bold leading-relaxed tracking-normal">
                الدخول إلى منصة نخبة
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                أدخل بريدك الإلكتروني وكلمة المرور للدخول مباشرة أو المتابعة كمتقدم جديد، أو سجّل
                الدخول عبر Google.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="google"
            size="lg"
            className="w-full"
            onClick={() => void handleGoogleSignIn()}
            disabled={loading !== null}
          >
            <GoogleMark />
            {loading === "google" ? "جارٍ تسجيل الدخول عبر Google..." : "تسجيل الدخول عبر Google"}
          </Button>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            أو عبر البريد الإلكتروني وكلمة المرور
            <span className="h-px flex-1 bg-border" />
          </div>

          <form className="space-y-4" onSubmit={(e) => void submitEmail(e)}>
            <div className="space-y-2">
              <Label htmlFor="gate-email">البريد الإلكتروني</Label>
              <div className="relative">
                <Mail className="absolute start-3 top-3 size-4 text-muted-foreground" />
                <Input
                  id="gate-email"
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  className="pe-9 text-left"
                  autoComplete="email"
                />
              </div>
              {suggestEmailFix(email) && (
                <button
                  type="button"
                  className="text-xs text-primary underline"
                  onClick={() => setEmail(suggestEmailFix(email) ?? email)}
                >
                  هل تقصد {suggestEmailFix(email)}؟
                </button>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="gate-password">كلمة المرور</Label>
                <Button variant="link" size="sm"
                  type="button"
                  onClick={() => void handleForgotPassword()}
                  disabled={loading !== null || cooldownSeconds > 0}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:opacity-50"
                >
                  <KeyRound className="size-3" />
                  نسيت كلمة المرور
                </Button>
              </div>
              <Input
                id="gate-password"
                type="password"
                dir="ltr"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={6}
                className="text-left"
                autoComplete="current-password"
              />
            </div>

            {(error || rawError) && (
              <div
                role="alert"
                className="space-y-1.5 rounded-lg border border-destructive bg-destructive/10 p-3.5 text-sm text-destructive"
              >
                <div className="flex items-start gap-2 font-medium">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>{error ?? rawError}</span>
                </div>
                {rawError && rawError !== error && (
                  <p
                    dir="ltr"
                    className="rounded border border-destructive/30 bg-background/70 px-2.5 py-1.5 text-left font-mono text-xs text-destructive"
                  >
                    {rawError}
                  </p>
                )}
              </div>
            )}
            {notice && (
              <div
                role="status"
                className="rounded-lg bg-secondary p-3 text-sm leading-6 text-secondary-foreground"
              >
                {notice}
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={loading !== null || cooldownSeconds > 0}
            >
              {loading === "email"
                ? "يرجى الانتظار..."
                : cooldownSeconds > 0
                  ? `يرجى الانتظار (${cooldownSeconds} ثانية)...`
                  : "متابعة / دخول"}
            </Button>
          </form>
        </section>
      </div>
    </main>
  );
}
