import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth/reset")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "تعيين كلمة مرور جديدة — نخبة" },
      { name: "description", content: "أعد تعيين كلمة المرور لحسابك في منصة نخبة." },
      { property: "og:title", content: "تعيين كلمة مرور جديدة — نخبة" },
      { property: "og:description", content: "تحديث كلمة المرور والعودة إلى لوحة التحكم." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthResetPasswordPage,
});

function AuthResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rawError, setRawError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || session) {
        setReady(true);
        setError(null);
      }
    });

    void (async () => {
      const params = new URLSearchParams(window.location.search);
      const hashRaw = window.location.hash.startsWith("#")
        ? window.location.hash.slice(1)
        : window.location.hash;
      const hashParams = new URLSearchParams(hashRaw);

      const urlError =
        params.get("error_description") ??
        params.get("error") ??
        hashParams.get("error_description") ??
        hashParams.get("error");
      if (urlError && active) {
        setError("رابط استعادة كلمة المرور غير صالح أو منتهي. اطلب رابطاً جديداً.");
        setRawError(decodeURIComponent(urlError));
        return;
      }

      const code = params.get("code");
      if (code) {
        const { error: codeErr } = await supabase.auth.exchangeCodeForSession(code);
        if (codeErr && active) {
          console.error("[Nukhba Password Reset Code Error]", codeErr);
          setError("رابط استعادة كلمة المرور غير صالح أو منتهي.");
          setRawError(codeErr.message);
          return;
        }
      }

      const tokenHash = params.get("token_hash");
      const recoveryType = params.get("type");
      if (tokenHash && recoveryType === "recovery") {
        const { error: otpErr } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: "recovery",
        });
        if (otpErr && active) {
          console.error("[Nukhba Password Reset OTP Error]", otpErr);
          setError("رابط استعادة كلمة المرور غير صالح أو منتهي.");
          setRawError(otpErr.message);
          return;
        }
        if (active) {
          setReady(true);
          return;
        }
      }

      if (window.location.hash.includes("type=recovery")) {
        if (active) setReady(true);
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (data.session) {
        setReady(true);
      } else {
        setError("رابط استعادة كلمة المرور غير صالح أو منتهي. اطلب رابطاً جديداً.");
      }
    })();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setRawError(null);

    if (password.length < 6) {
      setError("كلمة المرور يجب أن تتكوّن من 6 أحرف على الأقل.");
      return;
    }
    if (password !== confirmPassword) {
      setError("كلمتا المرور غير متطابقتين.");
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      toast.success("تم تحديث كلمة المرور بنجاح");
      router.history.replace("/");
    } catch (err) {
      console.error("[Nukhba Password Reset Update Error]", err);
      const raw = err instanceof Error ? err.message : String(err);
      setError("تعذّر تحديث كلمة المرور.");
      setRawError(raw);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="flex min-h-screen overflow-x-hidden items-center justify-center bg-background px-4 py-10"
      dir="rtl"
    >
      <section className="w-full max-w-md space-y-5 rounded-2xl border bg-card p-7 shadow-soft">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <KeyRound className="size-5" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-bold">تعيين كلمة مرور جديدة</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              أدخل كلمة المرور الجديدة لحسابك في منصة نخبة.
            </p>
          </div>
        </div>

        <form className="space-y-4" onSubmit={(e) => void submit(e)}>
          <div className="space-y-2">
            <Label htmlFor="reset-new-password">كلمة المرور الجديدة</Label>
            <Input
              id="reset-new-password"
              type="password"
              dir="ltr"
              className="text-left"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={6}
              required
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="reset-confirm-password">تأكيد كلمة المرور</Label>
            <Input
              id="reset-confirm-password"
              type="password"
              dir="ltr"
              className="text-left"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              minLength={6}
              required
              autoComplete="new-password"
            />
          </div>

          {(error || rawError) && (
            <div
              role="alert"
              className="space-y-1.5 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>{error ?? rawError}</span>
              </div>
              {rawError && rawError !== error && (
                <p
                  dir="ltr"
                  className="rounded border border-destructive/30 bg-background/70 px-2 py-1 text-left font-mono text-xs"
                >
                  {rawError}
                </p>
              )}
            </div>
          )}

          <Button className="w-full" type="submit" disabled={!ready || loading}>
            {loading ? "جارٍ حفظ كلمة المرور..." : "حفظ كلمة المرور"}
          </Button>
        </form>

        <Link to="/auth" className="inline-block text-sm text-primary hover:underline">
          العودة إلى صفحة تسجيل الدخول
        </Link>
      </section>
    </main>
  );
}
