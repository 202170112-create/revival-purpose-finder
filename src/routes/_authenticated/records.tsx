import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Archive, ArrowRight, FilePlus2, RefreshCw, Search, X } from "lucide-react";
import { AccountControls } from "@/components/account-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { listCandidateRecords, type SavedAnalysis } from "@/lib/records.functions";

const recordsQuery = queryOptions({
  queryKey: ["candidate-records"],
  queryFn: () => listCandidateRecords(),
});

export const Route = createFileRoute("/_authenticated/records")({
  loader: ({ context }) => context.queryClient.ensureQueryData(recordsQuery),
  head: () => ({
    meta: [
      { title: "سجلات المرشحين والتهيئة — نخبة" },
      {
        name: "description",
        content:
          "راجع السير الذاتية ونتائج التطابق وأسئلة المقابلات وخطط تهيئة المرشحين المحفوظة في حسابك.",
      },
      { property: "og:title", content: "سجلات المرشحين والتهيئة — نخبة" },
      {
        property: "og:description",
        content: "أرشيف خاص يوثق تحليل كل مرشح وخطة تأهيله للأسبوع الأول.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "نخبة" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: ({ error }) => (
    <main className="flex min-h-screen overflow-x-hidden items-center justify-center p-5">
      <div
        role="alert"
        className="rounded-xl border border-destructive bg-destructive/10 p-5 text-destructive"
      >
        {error instanceof Error ? error.message : "تعذّر تحميل السجلات."}
      </div>
    </main>
  ),
  notFoundComponent: () => (
    <main className="overflow-x-hidden p-10 text-center">السجل المطلوب غير موجود.</main>
  ),
  component: RecordsPage,
});

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("ar", { dateStyle: "medium" }).format(new Date(date));

function normalizeArabicText(value: string): string {
  return value.trim().toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
}

function RecordsPage() {
  const { data: records, refetch, isRefetching } = useSuspenseQuery(recordsQuery);
  const [searchQuery, setSearchQuery] = useState("");

  const normalizedQuery = normalizeArabicText(searchQuery);
  const filteredRecords = useMemo(() => {
    if (!normalizedQuery) return records;
    return records.filter(
      (record) =>
        normalizeArabicText(record.fullName).includes(normalizedQuery) ||
        normalizeArabicText(record.jobTitle).includes(normalizedQuery),
    );
  }, [records, normalizedQuery]);

  return (
    <main className="min-h-screen overflow-x-hidden pb-16">
      <header className="bg-hero text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-5 py-8">
          <div>
            <h1 className="font-display text-3xl">سجلات المرشحين والتهيئة</h1>
            <p className="mt-2 opacity-90">أرشيفك الخاص للسير والتحليلات وخطط الأسبوع الأول</p>
          </div>
          <AccountControls />
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 -mt-5">
        <div className="mb-6 space-y-3 rounded-2xl border bg-card p-4 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground tabular-nums">
              {normalizedQuery
                ? `عرض ${filteredRecords.length.toLocaleString("ar")} من أصل ${records.length.toLocaleString("ar")} مرشح`
                : `${records.length.toLocaleString("ar")} مرشح محفوظ في حسابك`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
                disabled={isRefetching}
              >
                <RefreshCw className={isRefetching ? "animate-spin" : ""} /> تحديث
              </Button>
              <Button asChild size="sm">
                <Link to="/">
                  <FilePlus2 /> تحليل جديد
                </Link>
              </Button>
            </div>
          </div>
          {records.length > 0 && (
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Label htmlFor="cloud-records-search" className="sr-only">
                البحث عن مرشح بالاسم أو المسمى الوظيفي
              </Label>
              <Input
                id="cloud-records-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن مرشح بالاسم أو المسمى الوظيفي..."
                className="ps-9 pe-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="مسح البحث"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          )}
        </div>

        {records.length === 0 ? (
          <section className="rounded-2xl border bg-card px-6 py-16 text-center shadow-soft">
            <Archive className="mx-auto size-10 text-muted-foreground" />
            <h2 className="mt-4 font-display text-xl">لا توجد سجلات بعد</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              حلّل سيرة ذاتية ثم اضغط «حفظ نتيجة المرشح» لتظهر هنا مع خطة التهيئة.
            </p>
            <Button asChild className="mt-5">
              <Link to="/">
                بدء أول تحليل <ArrowRight className="rtl:rotate-180" />
              </Link>
            </Button>
          </section>
        ) : filteredRecords.length === 0 ? (
          <section className="rounded-2xl border bg-card px-6 py-12 text-center shadow-soft space-y-3">
            <p className="text-sm text-muted-foreground">
              لا توجد نتائج مطابقة للبحث «{searchQuery.trim()}».
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => setSearchQuery("")}>
              مسح البحث وعرض الكل
            </Button>
          </section>
        ) : (
          <div className="space-y-6">
            {filteredRecords.map((record) => (
              <article
                key={record.id}
                className="overflow-hidden rounded-2xl border bg-card shadow-soft"
              >
                <header className="flex flex-wrap items-center justify-between gap-4 border-b p-5 sm:p-6">
                  <div>
                    <h2 className="font-display text-2xl">{record.fullName}</h2>
                    <p className="mt-1 text-primary">{record.jobTitle}</p>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    أُضيف في {formatDate(record.createdAt)}
                  </div>
                </header>
                <div className="p-5 sm:p-6">
                  <details className="mb-5 rounded-xl bg-muted p-4">
                    <summary className="cursor-pointer font-medium">عرض نص السيرة الذاتية</summary>
                    <pre className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap font-sans text-sm leading-7">
                      {record.cvText}
                    </pre>
                  </details>
                  {record.analyses.map((analysis, index) => (
                    <AnalysisDocument key={analysis.id} analysis={analysis} latest={index === 0} />
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function AnalysisDocument({ analysis, latest }: { analysis: SavedAnalysis; latest: boolean }) {
  return (
    <section className="rounded-xl border p-4 sm:p-5 [&+&]:mt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg">{latest ? "أحدث تحليل" : "تحليل سابق"}</h3>
          <p className="text-xs text-muted-foreground">{formatDate(analysis.createdAt)}</p>
        </div>
        <div className="font-display text-3xl text-primary">{analysis.matchScore}%</div>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary" style={{ width: `${analysis.matchScore}%` }} />
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-primary">
          متطلبات الوظيفة ودليل العمل المستخدم
        </summary>
        <pre className="mt-3 whitespace-pre-wrap font-sans leading-7">{analysis.requirements}</pre>
        {analysis.handbook && (
          <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-muted p-3 font-sans leading-7">
            {analysis.handbook}
          </pre>
        )}
      </details>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <RecordList title="نقاط القوة" items={analysis.strengths} />
        <RecordList title="نقاط النقص والفجوات" items={analysis.gaps} />
      </div>
      <div className="mt-4">
        <RecordList title="أسئلة المقابلة الأولية" items={analysis.interviewQuestions} numbered />
      </div>
      <div className="mt-5 rounded-xl bg-muted p-4">
        <h4 className="font-display text-lg">خطة التهيئة للأسبوع الأول</h4>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <RecordList title="اليوم 1–2" items={analysis.onboarding.days_1_2} />
          <RecordList title="اليوم 3–5" items={analysis.onboarding.days_3_5} />
        </div>
      </div>
    </section>
  );
}

function RecordList({
  title,
  items,
  numbered = false,
}: {
  title: string;
  items: string[];
  numbered?: boolean;
}) {
  return (
    <div>
      <h4 className="mb-2 font-display">{title}</h4>
      <ul className="space-y-2 text-sm leading-6">
        {items.map((item, index) => (
          <li key={index} className="flex gap-2">
            <span className="font-bold text-primary">{numbered ? `${index + 1}.` : "•"}</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
