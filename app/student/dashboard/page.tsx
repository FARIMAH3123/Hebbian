"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";

import { HebbianBrand } from "@/components/brand/HebbianBrand";
import { KnowledgeNetwork } from "@/components/brand/KnowledgeNetwork";

const studentTokenKey = "hebbianStudentSessionToken";

type StudentLearningProfile = {
  masteryByObjective: Record<string, number>;
  weakObjectives: string[];
  completedAssessments: number;
  averageScore: number;
  nextReviewItems: string[];
  neuralConnectionsStrengthened: number;
};

type StudentProfile = {
  id: string;
  classId: string;
  displayName: string;
  age?: number;
  englishLearningGoal?: string;
  joinedAt: string;
  status: "ACTIVE" | "ARCHIVED";
  learningProfile: StudentLearningProfile;
};

type StudentAttempt = {
  id: string;
  assignmentId: string;
  totalScore: number;
  maxScore: number;
  submittedAt: string;
  aiFeedback: string;
  objectivePerformance: Record<string, number>;
};

type AssignmentSection = {
  title: string;
  questionType:
    | "MULTIPLE_CHOICE"
    | "FILL_BLANK"
    | "SHORT_ANSWER"
    | "WRITING_ESSAY";
  skill: string;
  instructions: string;
  questions: Array<{
    id: string;
    prompt: string;
    points: number;
  }>;
};

type StudentAssignment = {
  id: string;
  title: string;
  objectives: string[];
  deliveryMode?: "LIVE_CLASS" | "HOMEWORK";
  dueDate?: string;
  status: "DRAFT" | "PUBLISHED" | "CLOSED";
  assessment: {
    id: string;
    title: string;
    durationMinutes: number;
    totalPoints: number;
    studentInstructions: string[];
    sections: AssignmentSection[];
  } | null;
  attempt: StudentAttempt | null;
};

type StudentDashboardData = {
  classInfo: {
    classId: string;
    className: string;
    teacherDisplayName: string;
    progress?: {
      curriculumCompletionPercent: number;
      currentUnit: string;
      currentChapter: string;
      currentTopic: string;
    };
  };
  student: StudentProfile;
  currentSessionMaterial: {
    sessionNumber: number;
    topic: string;
    learningObjectives: string[];
    successCriteria: string[];
    liveClass: {
      activities: Array<{
        name: string;
        timingMinutes: number;
        timelineSummary: string;
        studentTasks: string;
        activityType: string;
      }>;
      assessmentMethods: string[];
    };
    homework: {
      task: string;
      practiceTasks: string[];
      resources: string[];
    };
  } | null;
  assignments: StudentAssignment[];
};

type LookupClassInfo = {
  classId: string;
  className: string;
  teacherDisplayName: string;
  proficiencyLevel: string;
  activeStudents: number;
};

function percent(attempt: StudentAttempt) {
  return attempt.maxScore > 0
    ? Math.round((attempt.totalScore / attempt.maxScore) * 100)
    : 0;
}

function ProgressConnectionSignal() {
  return (
    <section className="neural-exercise" data-answer="correct">
      <div className="neural-exercise__visual" aria-live="polite">
        <svg viewBox="0 0 520 280" role="img" aria-label="Ø¯Ùˆ Ù†ÙˆØ±ÙˆÙ† Ùˆ Ø§ØªØµØ§Ù„ Ø³ÛŒÙ†Ø§Ù¾Ø³ÛŒ Ù…ÛŒØ§Ù† Ø¢Ù†â€ŒÙ‡Ø§">
          <g className="neuron neuron--source">
            <path d="M115 137 68 100M113 137 60 141M114 140 76 186M133 119 116 72M138 161 130 210" />
            <circle cx="126" cy="140" r="28" />
            <circle className="neuron__core" cx="126" cy="140" r="9" />
          </g>

          <g className="neuron neuron--target">
            <path d="M405 137 452 100M407 137 460 141M406 140 444 186M387 119 404 72M382 161 390 210" />
            <circle cx="394" cy="140" r="28" />
            <circle className="neuron__core" cx="394" cy="140" r="9" />
          </g>

          <path className="synapse synapse--base" d="M154 140 C220 140 300 140 366 140" />
          <path className="synapse synapse--active" d="M154 140 C220 140 300 140 366 140" />
          <circle className="synapse__signal" cx="154" cy="140" r="6" />
          <g className="synapse__spark">
            <path d="M256 113 245 136 259 139 249 166 277 132 263 130 272 113Z" />
          </g>
        </svg>
        <p className="neural-exercise__status">
          اتصال یادگیری بر اساس پیشرفت واقعی شما تقویت شد.
        </p>
      </div>
    </section>
  );
}

function EnrollmentPanel({
  onEnrolled,
}: {
  onEnrolled: (token: string) => Promise<void>;
}) {
  const [classJoinCode, setClassJoinCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [age, setAge] = useState("");
  const [englishLearningGoal, setEnglishLearningGoal] = useState("");
  const [classInfo, setClassInfo] = useState<LookupClassInfo | null>(null);
  const [message, setMessage] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  async function lookupClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsBusy(true);
    setMessage("");
    setClassInfo(null);

    try {
      if (!classJoinCode.trim()) {
        throw new Error("کد کلاس را وارد کن.");
      }

      const response = await fetch(
        `/api/student/classes/lookup?code=${encodeURIComponent(classJoinCode)}`,
      );
      const data = (await response.json()) as {
        message?: string;
        classInfo?: LookupClassInfo;
      };

      if (!response.ok || !data.classInfo) {
        throw new Error(data.message ?? "کلاسی با این کد پیدا نشد.");
      }

      setClassInfo(data.classInfo);
    } catch (error) {
      setClassInfo(null);
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsBusy(false);
    }
  }

  async function enrollStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/student/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classJoinCode,
          displayName,
          age: Number(age),
          englishLearningGoal,
        }),
      });
      const data = (await response.json()) as {
        message?: string;
        sessionToken?: string;
      };

      if (!response.ok || !data.sessionToken) {
        throw new Error(data.message ?? "ثبت‌نام انجام نشد.");
      }

      window.localStorage.setItem(studentTokenKey, data.sessionToken);
      await onEnrolled(data.sessionToken);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <section className="section-band">
      <header className="section-heading">
        <div>
          <div className="telemetry" dir="ltr">STUDENT ENROLLMENT</div>
          <h2>ورود به کلاس با کد معلم</h2>
          <p>
            کدی را که معلم در کلاس داده وارد کن. بعد از تأیید کلاس، نامت را ثبت کن تا پروفایلت برای همان معلم ساخته شود.
          </p>
        </div>
      </header>

      <div className="portal-grid">
        <form
          className={`${classInfo ? "hidden" : ""} portal-link`}
          onSubmit={lookupClass}
        >
          <span className="portal-link__index" dir="ltr">01 · CLASS CODE</span>
          <h3>یافتن کلاس</h3>
          <label className="mt-4 block text-sm font-semibold text-hebbian-ink">
            کد کلاس
            <input
              value={classJoinCode}
              onChange={(event) => setClassJoinCode(event.target.value)}
              dir="ltr"
              placeholder="HB-ABCD-1234"
              className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface px-3 py-3 text-center text-lg font-black tracking-[0.12em]"
              required
            />
          </label>
          <button
            type="submit"
            disabled={isBusy}
            className="mt-4 rounded-lg bg-hebbian-pink px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            بررسی کد
          </button>
        </form>

        <form
          className={`${classInfo ? "" : "hidden"} portal-link`}
          onSubmit={enrollStudent}
        >
          <span className="portal-link__index" dir="ltr">02 · CONFIRM</span>
          <h3>ثبت نام دانش‌آموز</h3>
          {classInfo ? (
            <div className="mt-4 rounded-lg border border-hebbian-cyan/40 bg-hebbian-surface p-3 text-sm leading-7 text-hebbian-dim">
              <p className="font-bold text-hebbian-cyan">{classInfo.className}</p>
              <p>معلم: {classInfo.teacherDisplayName}</p>
              <p>دانش‌آموزان ثبت‌شده: {classInfo.activeStudents}</p>
            </div>
          ) : (
            <p className="mt-4 text-sm leading-7 text-hebbian-dim">
              ابتدا کد کلاس را بررسی کن.
            </p>
          )}
          <label className="mt-4 block text-sm font-semibold text-hebbian-ink">
            نام دانش‌آموز
            <input
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface px-3 py-3"
              required
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-hebbian-ink">
            سن
            <input
              value={age}
              onChange={(event) => setAge(event.target.value)}
              type="number"
              min={5}
              max={100}
              className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface px-3 py-3"
              required
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-hebbian-ink">
            هدف تو از یادگیری انگلیسی
            <textarea
              value={englishLearningGoal}
              onChange={(event) => setEnglishLearningGoal(event.target.value)}
              rows={3}
              className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface px-3 py-3"
              placeholder="مثلا مکالمه بهتر، آمادگی آزمون، یا فهم فیلم و کتاب"
              required
            />
          </label>
          <button
            type="submit"
            disabled={isBusy}
            className="mt-4 rounded-lg bg-hebbian-cyan px-4 py-3 text-sm font-bold text-[#06233a] disabled:opacity-60"
          >
            ورود به کلاس
          </button>
          <button
            type="button"
            onClick={() => {
              setClassInfo(null);
              setMessage("");
            }}
            className="ms-3 mt-4 rounded-lg border border-hebbian-line px-4 py-3 text-sm font-bold text-hebbian-dim"
          >
            تغییر کد کلاس
          </button>
        </form>
      </div>

      {message ? (
        <p className="mt-4 rounded-lg border border-hebbian-yellow/40 bg-hebbian-surface px-4 py-3 text-sm text-hebbian-yellow">
          {message}
        </p>
      ) : null}
    </section>
  );
}

function AssignmentCard({
  assignment,
  token,
  onSubmitted,
}: {
  assignment: StudentAssignment;
  token: string;
  onSubmitted: () => Promise<void>;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submitAttempt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/student/assignments/${encodeURIComponent(assignment.id)}/attempt`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ answers }),
        },
      );
      const data = (await response.json()) as { message?: string };

      if (!response.ok) {
        throw new Error(data.message ?? "ارسال پاسخ‌ها انجام نشد.");
      }

      await onSubmitted();
      setMessage("پاسخ‌ها ثبت شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!assignment.assessment) {
    return (
      <article className="portal-link">
        <span className="portal-link__index">ASSIGNMENT</span>
        <h3>{assignment.title}</h3>
        <p>این ارزیابی هنوز آماده نمایش نیست.</p>
      </article>
    );
  }

  if (assignment.attempt) {
    return (
      <article className="portal-link">
        <span className="portal-link__index" dir="ltr">SUBMITTED</span>
        <h3>{assignment.title}</h3>
        <p>
          نتیجه: {percent(assignment.attempt)}% · {assignment.attempt.totalScore}/{assignment.attempt.maxScore}
        </p>
        <p>{assignment.attempt.aiFeedback}</p>
        <ProgressConnectionSignal />
      </article>
    );
  }

  return (
    <article className="portal-link">
      <span className="portal-link__index" dir="ltr">PUBLISHED ASSESSMENT</span>
      <h3>{assignment.title}</h3>
      <p>
        {assignment.assessment.durationMinutes} دقیقه · {assignment.assessment.totalPoints} امتیاز
      </p>
      <p className="mt-2 text-xs font-bold text-hebbian-cyan" dir="ltr">
        {assignment.deliveryMode === "LIVE_CLASS" ? "LIVE CLASS" : "HOMEWORK"}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {assignment.objectives.map((objective) => (
          <span key={objective} className="rounded-full border border-hebbian-line px-3 py-1 text-xs text-hebbian-dim">
            {objective}
          </span>
        ))}
      </div>
      <form className="mt-5 space-y-5" onSubmit={submitAttempt}>
        <div className="english-content rounded-lg border border-hebbian-line bg-hebbian-surface p-4" lang="en" dir="ltr">
          <h4 className="font-bold text-hebbian-ink">{assignment.assessment.title}</h4>
          <ul className="mt-3 space-y-2 text-sm text-hebbian-dim">
            {assignment.assessment.studentInstructions.map((instruction, index) => (
              <li key={`${instruction}-${index}`}>{instruction}</li>
            ))}
          </ul>
        </div>

        {assignment.assessment.sections.map((section) => (
          <section key={`${assignment.id}-${section.title}`} className="english-content rounded-lg border border-hebbian-line bg-hebbian-surface p-4" lang="en" dir="ltr">
            <p className="telemetry">{section.skill} · {section.questionType}</p>
            <h4 className="mt-2 font-bold text-hebbian-ink">{section.title}</h4>
            <p className="mt-2 text-sm text-hebbian-dim">{section.instructions}</p>
            <div className="mt-4 space-y-4">
              {section.questions.map((question) => (
                <label key={question.id} className="block text-sm font-semibold text-hebbian-ink">
                  <span>{question.id}. {question.prompt}</span>
                  <span className="ms-2 text-hebbian-cyan">({question.points} pts)</span>
                  <textarea
                    value={answers[question.id] ?? ""}
                    onChange={(event) =>
                      setAnswers((current) => ({
                        ...current,
                        [question.id]: event.target.value,
                      }))
                    }
                    rows={section.questionType === "WRITING_ESSAY" ? 5 : 2}
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-canvas px-3 py-3 text-hebbian-ink"
                    required
                  />
                </label>
              ))}
            </div>
          </section>
        ))}

        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-hebbian-pink px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
        >
          {isSubmitting ? "در حال ارسال..." : "ارسال پاسخ‌ها"}
        </button>
      </form>
      {message ? <p className="mt-3 text-sm text-hebbian-cyan">{message}</p> : null}
    </article>
  );
}

export default function StudentDashboard() {
  const [token, setToken] = useState("");
  const [dashboardData, setDashboardData] = useState<StudentDashboardData | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function loadProfile(nextToken: string) {
    setIsLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/student/profile", {
        headers: { Authorization: `Bearer ${nextToken}` },
        cache: "no-store",
      });
      const data = (await response.json()) as StudentDashboardData & {
        message?: string;
      };

      if (!response.ok || !data.student) {
        window.localStorage.removeItem(studentTokenKey);
        setToken("");
        setDashboardData(null);
        throw new Error(data.message ?? "نشست دانش‌آموز پیدا نشد.");
      }

      setToken(nextToken);
      setDashboardData(data);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    const storedToken = window.localStorage.getItem(studentTokenKey);

    if (storedToken) {
      const timer = window.setTimeout(() => {
        void loadProfile(storedToken);
      }, 0);

      return () => window.clearTimeout(timer);
    }
  }, []);

  function signOut() {
    window.localStorage.removeItem(studentTokenKey);
    setToken("");
    setDashboardData(null);
    setMessage("");
  }

  const completedAssignments =
    dashboardData?.assignments.filter((assignment) => assignment.attempt).length ?? 0;
  const pendingAssignments =
    dashboardData?.assignments.filter((assignment) => !assignment.attempt).length ?? 0;
  const masteryPercent = dashboardData?.student.learningProfile.averageScore ?? 0;
  const currentSessionMaterial = dashboardData?.currentSessionMaterial ?? null;
  const liveClassAssignments =
    dashboardData?.assignments.filter(
      (assignment) => assignment.deliveryMode === "LIVE_CLASS",
    ) ?? [];
  const homeworkAssignments =
    dashboardData?.assignments.filter(
      (assignment) => (assignment.deliveryMode ?? "HOMEWORK") !== "LIVE_CLASS",
    ) ?? [];

  return (
    <main className="dashboard-shell">
      <div className="content-frame">
        <nav className="top-nav" aria-label="ناوبری داشبورد دانش‌آموز">
          <HebbianBrand compact />
          <div className="top-nav__links">
            <Link href="/teacher/dashboard" className="nav-link">
              نمای معلم
            </Link>
            <Link href="/" className="nav-link nav-link--primary">
              صفحه اصلی
            </Link>
          </div>
        </nav>

        <header className="dashboard-heading">
          <div>
            <div className="telemetry" dir="ltr">LEARNER NETWORK · CONNECTED</div>
            <h1>
              {dashboardData
                ? `${dashboardData.student.displayName}، مسیر یادگیری تو فعال است`
                : "به کلاس معلمت وصل شو"}
            </h1>
            <p>
              با کد معلم وارد کلاس شو، ارزیابی‌ها را انجام بده و با هر پیشرفت واقعی، اتصال‌های یادگیری‌ات را قوی‌تر کن.
            </p>
          </div>
          <div className="dashboard-heading__metric">
            <strong dir="ltr">{masteryPercent}%</strong>
            <span>میانگین یادگیری</span>
          </div>
        </header>

        {isLoading ? (
          <section className="section-band">
            <p className="text-hebbian-dim">در حال بارگذاری داشبورد...</p>
          </section>
        ) : dashboardData ? (
          <>
            <KnowledgeNetwork
              mastered={dashboardData.student.learningProfile.neuralConnectionsStrengthened}
              growing={pendingAssignments}
              gaps={dashboardData.student.learningProfile.weakObjectives.length}
              percent={masteryPercent}
            />

            <section className="section-band">
              <header className="section-heading">
                <div>
                  <div className="telemetry" dir="ltr">CLASS CONNECTION</div>
                  <h2>{dashboardData.classInfo.className}</h2>
                  <p>
                    معلم: {dashboardData.classInfo.teacherDisplayName} · ارزیابی‌های تکمیل‌شده: {completedAssignments}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  className="rounded-lg border border-hebbian-line px-4 py-2 text-sm font-bold text-hebbian-dim"
                >
                  خروج از این پروفایل
                </button>
              </header>

              <div className="portal-grid portal-grid--three">
                <article className="portal-link">
                  <span className="portal-link__index" dir="ltr">ACTIVE</span>
                  <h3>{pendingAssignments}</h3>
                  <p>ارزیابی در انتظار پاسخ</p>
                </article>
                <article className="portal-link">
                  <span className="portal-link__index" dir="ltr">COMPLETED</span>
                  <h3>{completedAssignments}</h3>
                  <p>ارزیابی تکمیل‌شده</p>
                </article>
                <article className="portal-link">
                  <span className="portal-link__index" dir="ltr">REVIEW</span>
                  <h3>{dashboardData.student.learningProfile.nextReviewItems.length}</h3>
                  <p>موضوع برای مرور فاصله‌دار</p>
                </article>
              </div>
            </section>

            <section className="section-band">
              <header className="section-heading">
                <div>
                  <div className="telemetry" dir="ltr">CURRENT SESSION</div>
                  <h2>جلسه فعلی کلاس</h2>
                  <p>
                    محتوای جلسه زنده و تمرین‌های بعد از کلاس از برنامه‌ای می‌آید که معلم برای همین کلاس ساخته است.
                  </p>
                </div>
              </header>

              {currentSessionMaterial ? (
                <div className="portal-grid">
                  <article
                    className="portal-link english-content"
                    lang="en"
                    dir="ltr"
                  >
                    <span className="portal-link__index">LIVE CLASS</span>
                    <h3>
                      Session {currentSessionMaterial.sessionNumber}:{" "}
                      {currentSessionMaterial.topic}
                    </h3>
                    {currentSessionMaterial.learningObjectives.length > 0 ? (
                      <div className="mt-4">
                        <p className="font-bold text-hebbian-cyan">
                          Learning objectives
                        </p>
                        <ul className="mt-2 space-y-2 text-sm text-hebbian-dim">
                          {currentSessionMaterial.learningObjectives.map(
                            (objective, index) => (
                              <li key={`${objective}-${index}`}>{objective}</li>
                            ),
                          )}
                        </ul>
                      </div>
                    ) : null}
                    <div className="mt-5 space-y-4">
                      {currentSessionMaterial.liveClass.activities.length > 0 ? (
                        currentSessionMaterial.liveClass.activities.map(
                          (activity, index) => (
                            <section
                              key={`${activity.name}-${index}`}
                              className="rounded-lg border border-hebbian-line bg-hebbian-surface p-4"
                            >
                              <p className="telemetry">
                                {activity.timingMinutes} min ·{" "}
                                {activity.activityType}
                              </p>
                              <h4 className="mt-2 font-bold text-hebbian-ink">
                                {activity.name}
                              </h4>
                              <p className="mt-2 text-sm text-hebbian-dim">
                                {activity.timelineSummary ||
                                  "Live class activity."}
                              </p>
                              {activity.studentTasks ? (
                                <p className="mt-3 text-sm text-hebbian-cyan">
                                  Student task: {activity.studentTasks}
                                </p>
                              ) : null}
                            </section>
                          ),
                        )
                      ) : (
                        <p className="text-sm text-hebbian-dim">
                          The teacher has not added live class activities yet.
                        </p>
                      )}
                    </div>
                    {currentSessionMaterial.liveClass.assessmentMethods.length > 0 ? (
                      <div className="mt-5 rounded-lg border border-hebbian-yellow/40 bg-hebbian-surface p-4">
                        <p className="font-bold text-hebbian-yellow">
                          Live class checks
                        </p>
                        <ul className="mt-2 space-y-2 text-sm text-hebbian-dim">
                          {currentSessionMaterial.liveClass.assessmentMethods.map(
                            (method, index) => (
                              <li key={`${method}-${index}`}>{method}</li>
                            ),
                          )}
                        </ul>
                      </div>
                    ) : null}
                  </article>

                  <article
                    className="portal-link english-content"
                    lang="en"
                    dir="ltr"
                  >
                    <span className="portal-link__index">HOMEWORK</span>
                    <h3>Practice between live sessions</h3>
                    <p className="mt-3 text-sm text-hebbian-dim">
                      {currentSessionMaterial.homework.task ||
                        "No homework has been published for this session yet."}
                    </p>
                    {currentSessionMaterial.homework.practiceTasks.length > 0 ? (
                      <div className="mt-4">
                        <p className="font-bold text-hebbian-cyan">
                          Practice tasks
                        </p>
                        <ul className="mt-2 space-y-2 text-sm text-hebbian-dim">
                          {currentSessionMaterial.homework.practiceTasks.map(
                            (task, index) => (
                              <li key={`${task}-${index}`}>{task}</li>
                            ),
                          )}
                        </ul>
                      </div>
                    ) : null}
                    {currentSessionMaterial.successCriteria.length > 0 ? (
                      <div className="mt-4">
                        <p className="font-bold text-hebbian-cyan">
                          Success criteria
                        </p>
                        <ul className="mt-2 space-y-2 text-sm text-hebbian-dim">
                          {currentSessionMaterial.successCriteria.map(
                            (criterion, index) => (
                              <li key={`${criterion}-${index}`}>{criterion}</li>
                            ),
                          )}
                        </ul>
                      </div>
                    ) : null}
                    {currentSessionMaterial.homework.resources.length > 0 ? (
                      <div className="mt-4">
                        <p className="font-bold text-hebbian-cyan">Resources</p>
                        <ul className="mt-2 space-y-2 text-sm text-hebbian-dim">
                          {currentSessionMaterial.homework.resources.map(
                            (resource, index) => (
                              <li key={`${resource}-${index}`}>{resource}</li>
                            ),
                          )}
                        </ul>
                      </div>
                    ) : null}
                  </article>
                </div>
              ) : (
                <article className="portal-link">
                  <span className="portal-link__index" dir="ltr">WAITING</span>
                  <h3>هنوز جلسه‌ای برای این کلاس منتشر نشده است</h3>
                  <p>
                    وقتی معلم برنامه جلسه را بسازد، بخش کلاس زنده و تمرین خانه همین‌جا نمایش داده می‌شود.
                  </p>
                </article>
              )}
            </section>

            <section className="section-band">
              <header className="section-heading">
                <div>
                  <div className="telemetry" dir="ltr">ASSIGNMENTS</div>
                  <h2>ارزیابی‌های معلم</h2>
                  <p>پاسخ‌ها به پروفایل تو و داشبورد معلم وصل می‌شوند.</p>
                </div>
              </header>

              {dashboardData.assignments.length > 0 ? (
                <div className="space-y-6">
                  {liveClassAssignments.length > 0 ? (
                    <section>
                      <div className="telemetry" dir="ltr">
                        LIVE CLASS ASSESSMENTS
                      </div>
                      <div className="mt-3 space-y-5">
                        {liveClassAssignments.map((assignment) => (
                          <AssignmentCard
                            key={assignment.id}
                            assignment={assignment}
                            token={token}
                            onSubmitted={() => loadProfile(token)}
                          />
                        ))}
                      </div>
                    </section>
                  ) : null}

                  {homeworkAssignments.length > 0 ? (
                    <section>
                      <div className="telemetry" dir="ltr">
                        HOMEWORK ASSESSMENTS
                      </div>
                      <div className="mt-3 space-y-5">
                        {homeworkAssignments.map((assignment) => (
                          <AssignmentCard
                            key={assignment.id}
                            assignment={assignment}
                            token={token}
                            onSubmitted={() => loadProfile(token)}
                          />
                        ))}
                      </div>
                    </section>
                  ) : null}
                </div>
              ) : (
                <article className="portal-link">
                  <span className="portal-link__index" dir="ltr">NO ASSIGNMENT</span>
                  <h3>هنوز ارزیابی منتشر نشده است</h3>
                  <p>وقتی معلم ارزیابی را منتشر کند، همین‌جا ظاهر می‌شود.</p>
                </article>
              )}
            </section>
          </>
        ) : (
          <EnrollmentPanel onEnrolled={loadProfile} />
        )}

        {message ? (
          <p className="mt-4 rounded-lg border border-hebbian-yellow/40 bg-hebbian-surface px-4 py-3 text-sm text-hebbian-yellow">
            {message}
          </p>
        ) : null}
      </div>
    </main>
  );
}
