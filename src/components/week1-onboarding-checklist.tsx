import { useEffect, useState, type FormEvent } from "react";
import { CalendarCheck2, CheckCircle2, Clock3, ListTodo, Plus, RotateCcw } from "lucide-react";
import { nanoid } from "nanoid";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  buildChecklistKey,
  CHECKLIST_STATUS_LABELS,
  getChecklistProgress,
  loadWeek1Checklist,
  parseWeek1DaysFromHandbook,
  saveWeek1Checklist,
  WEEK1_DAY_LABELS,
  type ChecklistTaskStatus,
  type Week1DayNumber,
  type Week1Task,
} from "@/lib/onboarding-checklist";

type Week1OnboardingChecklistProps = {
  companyId: string;
  companyHandbook: string;
  jobHandbook?: string;
  employeeName?: string;
  aiOnboarding?: { days_1_2: string[]; days_3_5: string[] } | null;
  canManageTasks?: boolean;
};

const DAYS: Week1DayNumber[] = [1, 2, 3, 4, 5];

export function Week1OnboardingChecklist({
  companyId,
  companyHandbook,
  jobHandbook,
  employeeName,
  aiOnboarding,
  canManageTasks = true,
}: Week1OnboardingChecklistProps) {
  const storageKey = buildChecklistKey(companyId, employeeName);
  const [tasks, setTasks] = useState<Week1Task[]>(() =>
    loadWeek1Checklist({
      companyId,
      ...(employeeName ? { employeeName } : {}),
      companyHandbook,
      ...(jobHandbook ? { jobHandbook } : {}),
      aiOnboarding: aiOnboarding ?? null,
    }),
  );
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDay, setNewTaskDay] = useState<Week1DayNumber>(1);

  useEffect(() => {
    setTasks(
      loadWeek1Checklist({
        companyId,
        ...(employeeName ? { employeeName } : {}),
        companyHandbook,
        ...(jobHandbook ? { jobHandbook } : {}),
        aiOnboarding: aiOnboarding ?? null,
      }),
    );
  }, [companyId, employeeName, companyHandbook, jobHandbook, aiOnboarding]);

  const progress = getChecklistProgress(tasks);

  const handleStatusChange = (taskId: string, status: ChecklistTaskStatus) => {
    if (!canManageTasks) return;
    const next = tasks.map((t) => (t.id === taskId ? { ...t, status } : t));
    setTasks(next);
    saveWeek1Checklist(storageKey, next);
  };

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    if (!canManageTasks) return;
    const clean = newTaskTitle.trim();
    if (!clean) return;
    const created: Week1Task = {
      id: `w1-custom-${nanoid(6)}`,
      day: newTaskDay,
      title: clean,
      status: "pending",
    };
    const next = [...tasks, created];
    setTasks(next);
    saveWeek1Checklist(storageKey, next);
    setNewTaskTitle("");
    toast.success(`تمت إضافة مهمة جديدة إلى ${WEEK1_DAY_LABELS[newTaskDay]}`);
  };

  const handleResetFromHandbook = () => {
    if (!canManageTasks) return;
    const fresh = parseWeek1DaysFromHandbook(companyHandbook, jobHandbook, aiOnboarding ?? null);
    setTasks(fresh);
    saveWeek1Checklist(storageKey, fresh);
    toast.success("تمت إعادة توليد قائمة مهام الأسبوع الأول من دليل الشركة المعتمد");
  };

  return (
    <section
      className="rounded-2xl border bg-card p-6 shadow-soft space-y-5"
      aria-labelledby="week1-checklist-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <CalendarCheck2 className="size-5" />
          </span>
          <div>
            <h2 id="week1-checklist-heading" className="font-display text-xl text-foreground">
              قائمة مهام الأسبوع الأول (5 أيام عمل)
              {employeeName?.trim() ? ` — ${employeeName.trim()}` : ""}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              مكتمل {progress.done.toLocaleString("ar")} · قيد التنفيذ{" "}
              {progress.inProgress.toLocaleString("ar")} · قيد الانتظار{" "}
              {progress.pending.toLocaleString("ar")} من إجمالي{" "}
              {progress.total.toLocaleString("ar")} مهام
            </p>
          </div>
        </div>

        {canManageTasks && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetFromHandbook}
            className="whitespace-nowrap"
          >
            <RotateCcw className="size-3.5" /> مزامنة المهام من الدليل
          </Button>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-muted-foreground">نسبة إنجاز الأسبوع الأول</span>
          <span className="font-display font-bold text-primary tabular-nums">
            {progress.percent}%
          </span>
        </div>
        <Progress
          value={progress.percent}
          aria-label={`نسبة إنجاز مهام الأسبوع الأول ${progress.percent}%`}
          className="h-2.5"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {DAYS.map((day) => {
          const dayTasks = tasks.filter((t) => t.day === day);
          const dayDone = dayTasks.filter((t) => t.status === "done").length;

          return (
            <div
              key={day}
              className="flex flex-col rounded-xl border bg-muted/25 p-3.5 space-y-3"
              aria-label={WEEK1_DAY_LABELS[day]}
            >
              <div className="flex items-center justify-between border-b pb-2">
                <h3 className="font-display text-sm font-bold text-foreground">
                  {WEEK1_DAY_LABELS[day]}
                </h3>
                <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                  {dayDone.toLocaleString("ar")}/{dayTasks.length.toLocaleString("ar")}
                </span>
              </div>

              <ul className="flex-1 space-y-2.5">
                {dayTasks.map((task) => (
                  <li
                    key={task.id}
                    className={`rounded-lg border p-2.5 text-xs space-y-2 transition-colors ${
                      task.status === "done"
                        ? "border-success/35 bg-success/5"
                        : task.status === "in_progress"
                          ? "border-accent/50 bg-accent/10"
                          : "bg-card"
                    }`}
                  >
                    <p
                      className={`leading-5 font-medium ${
                        task.status === "done"
                          ? "line-through text-muted-foreground"
                          : "text-foreground"
                      }`}
                    >
                      {task.title}
                    </p>

                    <div
                      className="flex flex-wrap gap-1"
                      role="group"
                      aria-label={`حالة المهمة: ${task.title}`}
                    >
                      {(["pending", "in_progress", "done"] as const).map((status) => {
                        const active = task.status === status;
                        return (
                          <button
                            key={status}
                            type="button"
                            disabled={!canManageTasks}
                            onClick={() => handleStatusChange(task.id, status)}
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                              active
                                ? status === "done"
                                  ? "bg-success text-white"
                                  : status === "in_progress"
                                    ? "bg-accent text-accent-foreground"
                                    : "bg-primary text-primary-foreground"
                                : "border bg-background text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {status === "done" ? (
                              <CheckCircle2 className="size-2.5" />
                            ) : status === "in_progress" ? (
                              <Clock3 className="size-2.5" />
                            ) : (
                              <ListTodo className="size-2.5" />
                            )}
                            {CHECKLIST_STATUS_LABELS[status]}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {canManageTasks && (
        <form
          onSubmit={handleAddTask}
          className="flex flex-wrap items-end gap-2.5 rounded-xl border bg-muted/30 p-3.5"
        >
          <div className="space-y-1">
            <Label htmlFor="w1-day-select" className="text-xs">
              اليوم
            </Label>
            <select
              id="w1-day-select"
              value={newTaskDay}
              onChange={(e) => setNewTaskDay(Number(e.target.value) as Week1DayNumber)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              {DAYS.map((day) => (
                <option key={day} value={day}>
                  {WEEK1_DAY_LABELS[day]}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full min-w-0 sm:flex-1 sm:min-w-[220px] space-y-1">
            <Label htmlFor="w1-new-task" className="text-xs">
              إضافة مهمة جديدة إلى قائمة الأسبوع الأول
            </Label>
            <Input
              id="w1-new-task"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="مثال: تسليم نموذج البيانات البنكية لقسم الرواتب..."
              maxLength={300}
              className="h-9 bg-background text-xs"
            />
          </div>
          <Button type="submit" size="sm" disabled={!newTaskTitle.trim()} className="h-9">
            <Plus className="size-3.5" /> إضافة مهمة
          </Button>
        </form>
      )}
    </section>
  );
}
