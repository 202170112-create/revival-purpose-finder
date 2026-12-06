import { useMemo, useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  Download,
  FileText,
  Mail,
  Phone,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ApplicationDto, NotificationDto } from "@/lib/workspace-security.types";

type NotificationsPanelProps = {
  notifications: NotificationDto[];
  applications: ApplicationDto[];
  unreadCount: number;
  canDeleteApplications: boolean;
  onMarkRead: (notificationId?: string) => Promise<void>;
  onDeleteApplication: (applicationId: string) => Promise<void>;
  onSendToScreening?: (application: ApplicationDto) => void;
};

function formatArabicDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ar", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function NotificationsPanel({
  notifications,
  applications,
  unreadCount,
  canDeleteApplications,
  onMarkRead,
  onDeleteApplication,
  onSendToScreening,
}: NotificationsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "unread">("all");

  const applicationsById = useMemo(() => {
    const map = new Map<string, ApplicationDto>();
    for (const app of applications) {
      map.set(app.id, app);
    }
    return map;
  }, [applications]);

  const notificationsByAppId = useMemo(() => {
    const map = new Map<string, NotificationDto>();
    for (const notif of notifications) {
      map.set(notif.applicationId, notif);
    }
    return map;
  }, [notifications]);

  const filteredApplications = useMemo(() => {
    if (filterMode === "all") return applications;
    return applications.filter((app) => {
      const notif = notificationsByAppId.get(app.id);
      return notif ? !notif.isRead : app.status === "new";
    });
  }, [applications, filterMode, notificationsByAppId]);

  const handleMarkOne = async (notificationId: string) => {
    setBusyId(notificationId);
    try {
      await onMarkRead(notificationId);
      toast.success("تم تعليم الإشعار كمقروء");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تحديث حالة الإشعار.");
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAll = async () => {
    setBusyId("all");
    try {
      await onMarkRead(undefined);
      toast.success("تم تعليم جميع الإشعارات كمقروءة");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تحديث الإشعارات.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (applicationId: string, candidateName: string) => {
    setBusyId(applicationId);
    try {
      await onDeleteApplication(applicationId);
      toast.success(`تم حذف طلب المتقدم «${candidateName}» وملف السيرة الذاتية المرفق`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر حذف طلب التوظيف.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section
        className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6"
        aria-labelledby="notifications-inbox-heading"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <Bell className="size-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="notifications-inbox-heading" className="font-display text-xl">
                  صندوق إشعارات وطلبات التقديم الواردة
                </h2>
                <Badge variant={unreadCount > 0 ? "default" : "secondary"} className="tabular-nums">
                  {unreadCount > 0
                    ? `${unreadCount.toLocaleString("ar")} إشعار غير مقروء`
                    : "لا توجد إشعارات جديدة"}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                تصل هنا جميع السير الذاتية المرسلة عبر روابط التقديم العامة الخاصة بوظائف الشركة،
                وتُحفظ في حاوية خاصة تُفتح بروابط موقّعة مؤقتة لصاحب الشركة والمصرّح لهم فقط.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-muted/60 p-1 text-xs">
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  filterMode === "all"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                الكل ({applications.length.toLocaleString("ar")})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("unread")}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  filterMode === "unread"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                غير مقروء ({unreadCount.toLocaleString("ar")})
              </button>
            </div>

            {unreadCount > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busyId === "all"}
                onClick={() => void handleMarkAll()}
              >
                <CheckCheck className="size-4" />
                تعليم الكل كمقروء
              </Button>
            )}
          </div>
        </div>

        {filteredApplications.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed p-10 text-center space-y-2">
            <Bell className="mx-auto size-9 text-muted-foreground" />
            <h3 className="font-display text-lg text-foreground">
              {filterMode === "unread"
                ? "تمت مراجعة جميع الإشعارات الجديدة"
                : "لا توجد طلبات توظيف واردة حالياً"}
            </h3>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              شارك رابط التقديم العام لأي وظيفة من تبويب «إدارة الوظائف» ليتمكن المرشحون من إرسال
              سيرهم الذاتية وتظهر لك إشعاراتهم هنا مباشرة.
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y">
            {filteredApplications.map((app) => {
              const notif = notificationsByAppId.get(app.id);
              const isUnread = notif ? !notif.isRead : false;
              const matchedApp = applicationsById.get(app.id) ?? app;

              return (
                <li
                  key={matchedApp.id}
                  className={`py-4 transition-colors first:pt-2 last:pb-1 ${
                    isUnread ? "rounded-xl bg-primary/5 px-3" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-lg font-semibold text-foreground">
                          {matchedApp.applicantName}
                        </h3>
                        <Badge variant="outline" className="text-[11px]">
                          {matchedApp.jobTitle}
                        </Badge>
                        <Badge variant="secondary" className="font-mono text-[11px]">
                          {matchedApp.referenceNumber}
                        </Badge>
                        {isUnread && <Badge variant="default">جديد</Badge>}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Mail className="size-3.5" />
                          {matchedApp.applicantEmail}
                        </span>
                        {matchedApp.applicantPhone && (
                          <span className="inline-flex items-center gap-1" dir="ltr">
                            <Phone className="size-3.5" />
                            {matchedApp.applicantPhone}
                          </span>
                        )}
                        <span>تاريخ التقديم: {formatArabicDateTime(matchedApp.createdAt)}</span>
                      </div>

                      {matchedApp.coverNote && (
                        <p className="text-xs leading-5 text-muted-foreground">
                          <strong className="text-foreground">ملاحظة المتقدم: </strong>
                          {matchedApp.coverNote}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button asChild size="sm" variant="outline">
                        <a
                          href={matchedApp.signedResumeUrl}
                          download={matchedApp.resumeFileName}
                          onClick={() => {
                            if (notif && isUnread) {
                              void onMarkRead(notif.id);
                            }
                          }}
                        >
                          <Download className="size-3.5" />
                          تحميل السيرة (رابط موقّع)
                        </a>
                      </Button>

                      {onSendToScreening && (
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          onClick={() => {
                            onSendToScreening(matchedApp);
                            if (notif && isUnread) {
                              void onMarkRead(notif.id);
                            }
                          }}
                        >
                          <Sparkles className="size-3.5" />
                          فحص في فرز السير
                        </Button>
                      )}

                      {notif && isUnread && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={busyId === notif.id}
                          onClick={() => void handleMarkOne(notif.id)}
                        >
                          <Check className="size-3.5" />
                          مقروء
                        </Button>
                      )}

                      {canDeleteApplications && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={busyId === matchedApp.id}
                          onClick={() => void handleDelete(matchedApp.id, matchedApp.applicantName)}
                          aria-label={`حذف طلب ${matchedApp.applicantName}`}
                          className="size-8 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <FileText className="size-3.5 shrink-0" />
                    <span>الملف المحفوظ في الحاوية الخاصة: {matchedApp.resumeFileName}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
