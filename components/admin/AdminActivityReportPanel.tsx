"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type ActivityEvent = {
  id: string;
  timestamp: string;
  actorRole: "Teacher" | "Student" | "System";
  actorDisplayName?: string;
  className?: string;
  eventType: string;
  eventLabel: string;
  summary: string;
};

type ObjectiveCount = {
  objective: string;
  count: number;
};

type ClassActivityReport = {
  classId: string;
  className: string;
  classJoinCode: string;
  activeStudents: number;
  sessionsCompleted: number;
  curriculumCompletionPercent: number;
  publishedAssignments: number;
  submittedAttempts: number;
  averageScore: number;
  weakObjectives: ObjectiveCount[];
  lastActivityAt?: string;
};

type AdminActivityReport = {
  generatedAt: string;
  scope: "admin" | "teacher";
  totals: {
    teacherCount: number;
    classCount: number;
    activeStudents: number;
    generatedLessonPlans: number;
    sessionReviews: number;
    publishedAssignments: number;
    submittedAttempts: number;
    averageScore: number;
    loggedEvents: number;
    teacherOperations: number;
    studentOperations: number;
  };
  weakObjectives: ObjectiveCount[];
  classReports: ClassActivityReport[];
  recentEvents: ActivityEvent[];
};

type ReportResponse = {
  success?: boolean;
  message?: string;
  report?: AdminActivityReport;
};

function formatDate(value?: string) {
  if (!value) {
    return "بدون رویداد";
  }

  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function MetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint: string;
}) {
  return (
    <article className="portal-link">
      <span className="portal-link__index" dir="ltr">
        ADMIN KPI
      </span>
      <h3 dir="ltr">{value}</h3>
      <p className="font-bold text-hebbian-ink">{label}</p>
      <p>{hint}</p>
    </article>
  );
}

export function AdminActivityReportPanel() {
  const router = useRouter();
  const [report, setReport] = useState<AdminActivityReport | null>(null);
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const loadReport = useCallback(async () => {
    setIsLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/admin/report", {
        cache: "no-store",
      });
      const data = (await response.json()) as ReportResponse;

      if (response.status === 401) {
        router.replace("/admin/login");
        return;
      }

      if (!response.ok || !data.report) {
        throw new Error(data.message ?? "گزارش مدیریت بارگذاری نشد.");
      }

      setReport(data.report);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReport();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadReport]);

  async function logout() {
    setIsLoggingOut(true);
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <section className="section-band">
      <header className="section-heading">
        <div>
          <div className="telemetry" dir="ltr">
            ADMIN ACTIVITY & PERFORMANCE LOG
          </div>
          <h2>گزارش عملیات و عملکرد کاربران</h2>
          <p>
            این پنل برای مدیر محصول است و فعالیت معلم‌ها، ثبت‌نام دانش‌آموزان،
            ارزیابی‌ها، تلاش‌ها و وضعیت عملکرد کلاس‌ها را در یک نگاه نشان می‌دهد.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadReport()}
            disabled={isLoading}
            className="rounded-lg border border-hebbian-line px-4 py-2 text-sm font-bold text-hebbian-dim disabled:opacity-60"
          >
            {isLoading ? "در حال به‌روزرسانی..." : "به‌روزرسانی گزارش"}
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            disabled={isLoggingOut}
            className="rounded-lg border border-hebbian-red/40 px-4 py-2 text-sm font-bold text-hebbian-red disabled:opacity-60"
          >
            خروج مدیر
          </button>
        </div>
      </header>

      {message ? (
        <p className="mt-4 rounded-lg border border-hebbian-yellow/40 bg-hebbian-surface-raised px-4 py-3 text-sm text-hebbian-yellow">
          {message}
        </p>
      ) : null}

      {report ? (
        <>
          <div className="portal-grid portal-grid--three mt-5">
            <MetricCard
              label="معلم‌ها"
              value={report.totals.teacherCount}
              hint="تعداد نشست‌های معلم با کلاس ثبت‌شده"
            />
            <MetricCard
              label="کلاس‌ها"
              value={report.totals.classCount}
              hint="کل کلاس‌های ساخته‌شده در پلتفرم"
            />
            <MetricCard
              label="دانش‌آموزان فعال"
              value={report.totals.activeStudents}
              hint="دانش‌آموزانی که با کد کلاس وارد شده‌اند"
            />
            <MetricCard
              label="برنامه‌های تولیدشده"
              value={report.totals.generatedLessonPlans}
              hint="کلاس‌هایی که برنامه جلسه یا مسیر یادگیری دارند"
            />
            <MetricCard
              label="میانگین عملکرد"
              value={`${report.totals.averageScore}%`}
              hint="میانگین پاسخ‌های ثبت‌شده دانش‌آموزان"
            />
            <MetricCard
              label="رویدادهای ثبت‌شده"
              value={report.totals.loggedEvents}
              hint={`آخرین تولید گزارش: ${formatDate(report.generatedAt)}`}
            />
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
            <article className="rounded-lg border border-hebbian-line bg-hebbian-surface p-4">
              <div className="telemetry" dir="ltr">
                CLASS PERFORMANCE
              </div>
              <h3 className="mt-2 font-black text-hebbian-ink">
                عملکرد کلاس‌ها
              </h3>
              <div className="mt-4 space-y-4">
                {report.classReports.length > 0 ? (
                  report.classReports.map((classReport) => (
                    <section
                      key={classReport.classId}
                      className="rounded-lg border border-hebbian-line bg-hebbian-canvas p-4"
                    >
                      <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                        <div>
                          <h4 className="font-black text-hebbian-ink">
                            {classReport.className}
                          </h4>
                          <p className="text-sm text-hebbian-dim">
                            آخرین فعالیت: {formatDate(classReport.lastActivityAt)}
                          </p>
                        </div>
                        <div className="text-left" dir="ltr">
                          <strong className="block text-xl text-hebbian-cyan">
                            {classReport.averageScore}%
                          </strong>
                          <code className="text-xs text-hebbian-dim">
                            {classReport.classJoinCode}
                          </code>
                        </div>
                      </div>
                      <div className="mt-3 grid gap-2 text-sm text-hebbian-dim sm:grid-cols-2">
                        <p>دانش‌آموز فعال: {classReport.activeStudents}</p>
                        <p>جلسه تکمیل‌شده: {classReport.sessionsCompleted}</p>
                        <p>ارزیابی منتشرشده: {classReport.publishedAssignments}</p>
                        <p>پاسخ ثبت‌شده: {classReport.submittedAttempts}</p>
                        <p>
                          پیشرفت برنامه:{" "}
                          {classReport.curriculumCompletionPercent}%
                        </p>
                      </div>
                    </section>
                  ))
                ) : (
                  <p className="text-sm text-hebbian-dim">
                    هنوز کلاسی در پلتفرم ثبت نشده است.
                  </p>
                )}
              </div>
            </article>

            <article className="rounded-lg border border-hebbian-line bg-hebbian-surface p-4">
              <div className="telemetry" dir="ltr">
                LEARNING WEAKNESSES
              </div>
              <h3 className="mt-2 font-black text-hebbian-ink">
                نقاط ضعف پرتکرار
              </h3>
              <div className="mt-4 space-y-2">
                {report.weakObjectives.length > 0 ? (
                  report.weakObjectives.map((item) => (
                    <div
                      key={item.objective}
                      className="rounded-lg border border-hebbian-line bg-hebbian-canvas px-3 py-2 text-sm"
                    >
                      <strong className="text-hebbian-yellow">{item.count}</strong>{" "}
                      <span className="text-hebbian-dim">{item.objective}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-hebbian-dim">
                    هنوز داده کافی برای تشخیص ضعف‌های پرتکرار وجود ندارد.
                  </p>
                )}
              </div>
            </article>
          </div>

          <article className="mt-5 rounded-lg border border-hebbian-line bg-hebbian-surface p-4">
            <div className="telemetry" dir="ltr">
              RECENT OPERATIONS
            </div>
            <h3 className="mt-2 font-black text-hebbian-ink">
              آخرین عملیات کاربران
            </h3>
            <div className="mt-4 space-y-3">
              {report.recentEvents.length > 0 ? (
                report.recentEvents.slice(0, 24).map((event) => (
                  <section
                    key={event.id}
                    className="rounded-lg border border-hebbian-line bg-hebbian-canvas p-3"
                  >
                    <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:justify-between">
                      <strong className="text-hebbian-ink">
                        {event.eventLabel}
                      </strong>
                      <span className="telemetry" dir="ltr">
                        {event.actorRole} · {event.eventType}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-hebbian-dim">
                      {event.summary}
                    </p>
                    <p className="mt-1 text-xs text-hebbian-cyan">
                      {formatDate(event.timestamp)}
                      {event.className ? ` · ${event.className}` : ""}
                    </p>
                  </section>
                ))
              ) : (
                <p className="text-sm text-hebbian-dim">
                  هنوز رویدادی ثبت نشده است. از این لحظه به بعد عملیات مهم
                  کاربران اینجا دیده می‌شود.
                </p>
              )}
            </div>
          </article>
        </>
      ) : null}
    </section>
  );
}
