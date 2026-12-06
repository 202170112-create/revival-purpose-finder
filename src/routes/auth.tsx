import { createFileRoute, useRouter } from "@tanstack/react-router";
import { GoogleAuthGate } from "@/components/google-auth-gate";
import { safeAuthDestination } from "@/lib/auth-navigation";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (search): { next?: string } =>
    typeof search["next"] === "string" ? { next: search["next"] } : {},
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — نخبة" },
      {
        name: "description",
        content: "سجّل الدخول إلى نخبة بالبريد الإلكتروني أو عبر Google للمتابعة حسب صلاحياتك.",
      },
      { property: "og:title", content: "تسجيل الدخول — نخبة" },
      {
        property: "og:description",
        content: "بوابة موحدة للدخول إلى مساحة الشركة أو تقديم السيرة الذاتية في نخبة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const router = useRouter();
  const search = Route.useSearch();
  const destination = safeAuthDestination(search.next);

  return (
    <GoogleAuthGate
      destination={destination}
      onAuthenticated={() => {
        router.history.push(destination);
      }}
    />
  );
}
