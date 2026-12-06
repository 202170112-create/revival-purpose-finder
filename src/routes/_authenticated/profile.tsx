import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { ArrowRight, Save, UserRound } from "lucide-react";
import { toast } from "sonner";
import { AccountControls } from "@/components/account-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getProfile, updateProfile } from "@/lib/profile.functions";

const profileQuery = queryOptions({ queryKey: ["profile"], queryFn: () => getProfile() });

export const Route = createFileRoute("/_authenticated/profile")({
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery),
  head: () => ({
    meta: [
      { title: "الملف الشخصي — نخبة" },
      { name: "description", content: "حدّث اسمك وصورتك ودورك الوظيفي في حساب نخبة الخاص." },
      { property: "og:title", content: "الملف الشخصي — نخبة" },
      { property: "og:description", content: "إدارة بيانات حسابك الشخصي في منصة نخبة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: ({ error }) => (
    <main className="overflow-x-hidden p-10 text-center text-destructive" role="alert">
      {error instanceof Error ? error.message : "تعذّر تحميل الملف الشخصي."}
    </main>
  ),
  notFoundComponent: () => (
    <main className="overflow-x-hidden p-10 text-center">الملف الشخصي غير موجود.</main>
  ),
  component: ProfilePage,
});

function ProfilePage() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const queryClient = useQueryClient();
  const update = useServerFn(updateProfile);
  const [fullName, setFullName] = useState(profile.fullName);
  const [jobTitle, setJobTitle] = useState(profile.jobTitle);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const saved = await update({ data: { fullName, jobTitle, avatarUrl } });
      queryClient.setQueryData(["profile"], saved);
      toast.success("تم حفظ الملف الشخصي");
    } catch {
      setError("تعذّر حفظ الملف الشخصي. تحقق من رابط الصورة وأعد المحاولة.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen overflow-x-hidden pb-16">
      <header className="bg-hero text-primary-foreground">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-5 px-5 py-8">
          <div>
            <h1 className="font-display text-3xl">الملف الشخصي</h1>
            <p className="mt-2 opacity-90">بيانات حسابك وظهورك داخل نخبة</p>
          </div>
          <AccountControls />
        </div>
      </header>
      <div className="mx-auto max-w-4xl px-5 -mt-5">
        <section className="rounded-2xl border bg-card p-6 shadow-soft sm:p-8">
          <div className="mb-7 flex flex-wrap items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="الصورة الشخصية"
                className="size-20 rounded-2xl border object-cover"
              />
            ) : (
              <span className="flex size-20 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                <UserRound className="size-8" />
              </span>
            )}
            <div>
              <h2 className="font-display text-xl">{fullName || "مستخدم نخبة"}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{jobTitle || "أضف دورك الوظيفي"}</p>
            </div>
          </div>
          <form onSubmit={submit} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="profile-name">الاسم الكامل</Label>
                <Input
                  id="profile-name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  required
                  maxLength={120}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-role">الدور الوظيفي</Label>
                <Input
                  id="profile-role"
                  value={jobTitle}
                  onChange={(event) => setJobTitle(event.target.value)}
                  maxLength={120}
                  placeholder="مسؤول موارد بشرية"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-avatar">رابط الصورة الشخصية</Label>
              <Input
                id="profile-avatar"
                type="url"
                dir="ltr"
                className="text-left"
                value={avatarUrl}
                onChange={(event) => setAvatarUrl(event.target.value)}
                maxLength={1000}
                placeholder="https://example.com/avatar.jpg"
              />
              <p className="text-xs text-muted-foreground">
                استخدم رابطاً مباشراً لصورة متاحة على الإنترنت.
              </p>
            </div>
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
              >
                {error}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button asChild variant="outline">
                <Link to="/">
                  <ArrowRight className="rtl:rotate-180" /> العودة إلى الرئيسية
                </Link>
              </Button>
              <Button type="submit" disabled={saving || !fullName.trim()}>
                <Save /> {saving ? "جارٍ الحفظ..." : "حفظ التغييرات"}
              </Button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
