"use client";

import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";

import {
  AssessmentConfigurationPanel,
  AssessmentDecisionSummary,
  AssessmentWorkspace,
  SessionOverviewTimeline,
} from "@/components/teacher/AssessmentExperience";
import {
  DEFAULT_ASSESSMENT_PREFERENCES,
  type ActivityType,
  type AssessmentCoachState,
  type AssessmentDecision,
  type AssessmentPreferences,
  type StoredGeneratedAssessment,
} from "@/lib/teacher/assessment";
import {
  ACTIVE_TEACHER_SUBJECT,
  DEFAULT_TEACHER_METHODOLOGY_ID,
  SUBJECT_COMING_SOON_MESSAGE,
  TEACHER_METHODOLOGIES,
  TEACHER_SUBJECTS,
  type TeacherMethodologyId,
  type TeacherSubject,
} from "@/lib/teacher/pedagogy";

const proficiencyLevels = [
  { value: "starter", label: "Starter / مقدماتی" },
  { value: "elementary", label: "Elementary / پایه" },
  { value: "pre-intermediate", label: "Pre-Intermediate / پیش‌متوسط" },
  { value: "intermediate", label: "Intermediate / متوسط" },
  { value: "upper-intermediate", label: "Upper-Intermediate / بالاتر از متوسط" },
  { value: "advanced", label: "Advanced / پیشرفته" },
];

const sessionDurations = [45, 60, 75, 90, 120];

type ClassForm = {
  id: string;
  classStorageId?: string;
  className: string;
  classJoinCode: string;
  students: string;
  proficiencyLevel: string;
  sessionLengthMinutes: string;
  totalSessions: string;
  chapterTimeline: string;
  currentUnit: string;
  currentChapter: string;
  currentTopic: string;
  assessmentPreferences: AssessmentPreferences;
};

type WorkspaceClassSeed = {
  classId: string;
  className: string;
  classJoinCode: string;
  teacherDisplayName?: string;
  teacherAffiliation?: string;
  teacherOrganizationName?: string;
  teacherSessionId?: string;
};

type SessionStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "NEEDS_REVIEW"
  | "COMPLETED"
  | "REGENERATED";

type CourseRoadmapItem = {
  sessionNumber: number;
  unit: string;
  chapter: string;
  topic: string;
  summary: string;
};

type RoadmapSessionState = CourseRoadmapItem & {
  status: SessionStatus;
  locked: boolean;
  isCurrent: boolean;
};

type ClassProgress = {
  currentUnit: string;
  currentChapter: string;
  currentTopic: string;
  activeSessionNumber: number;
  activeSessionStatus: SessionStatus;
  sessionsCompleted: number;
  sessionsRemaining: number;
  curriculumCompletionPercent: number;
  learningObjectivesCompleted: string[];
  updatedAt: string;
};

type SessionActivity = {
  name: string;
  timingMinutes: number;
  teacherInstructions: string;
  studentTasks: string;
  neuroscienceRationale: string;
  pdfDocumentIndex: number;
  pdfPageReference: number;
  activityType: ActivityType;
  timelineSummary: string;
};

type TimingBlock = {
  label: string;
  minutes: number;
  purpose: string;
};

type DetailedSessionPlan = {
  sessionNumber: number;
  topic: string;
  learningObjectives: string[];
  successCriteria: string[];
  activities: SessionActivity[];
  teacherInstructions: string[];
  studentTasks: string[];
  timingBreakdown: TimingBlock[];
  assessmentMethods: string[];
  homework: string;
  resources: string[];
  assessmentDecision: AssessmentDecision;
};

export type GeneratedClassPlan = {
  classId: string;
  className: string;
  classJoinCode: string;
  classPublicName: string;
  subject: TeacherSubject;
  methodologyId: TeacherMethodologyId;
  methodologyLabel: string;
  storagePath: string;
  progress?: ClassProgress;
  roadmapSessions?: RoadmapSessionState[];
  assessmentPreferences: AssessmentPreferences;
  assessmentHistory: StoredGeneratedAssessment[];
  assessmentCoach: AssessmentCoachState;
  studentProfiles: StudentProfile[];
  publishedAssignments: PublishedAssignment[];
  studentAttempts: StudentAttempt[];
  classPerformanceSummary: ClassPerformanceSummary;
  courseOverview: {
    remainingJourneySummary: string;
    startingPoint: {
      unit: string;
      chapter: string;
      topic: string;
    };
  };
  roadmap: CourseRoadmapItem[];
  currentSession: DetailedSessionPlan;
  adaptationProtocol: string;
};

type OnboardingResponse = {
  message?: string;
  generatedClasses?: GeneratedClassPlan[];
};

type ReviewResponse = {
  message?: string;
  classPlan?: GeneratedClassPlan;
};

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
  joinedAt: string;
  status: "ACTIVE" | "ARCHIVED";
  learningProfile: StudentLearningProfile;
};

type PublishedAssignment = {
  id: string;
  classId: string;
  sourceAssessmentId: string;
  title: string;
  objectives: string[];
  questionObjectiveMap: Record<string, string>;
  targetStudentIds: string[];
  dueDate?: string;
  status: "DRAFT" | "PUBLISHED" | "CLOSED";
  createdAt: string;
};

type StudentAttempt = {
  id: string;
  assignmentId: string;
  classId: string;
  studentId: string;
  totalScore: number;
  maxScore: number;
  submittedAt: string;
  aiFeedback: string;
  answers: Array<{
    questionId: string;
    response: string;
    awardedPoints: number;
    maxPoints: number;
    objectiveId: string;
    needsTeacherReview: boolean;
  }>;
  objectivePerformance: Record<string, number>;
};

type ClassPerformanceSummary = {
  activeStudents: number;
  completedAttempts: number;
  averageScore: number;
  weakObjectives: string[];
  pendingTeacherReviews: number;
  neuralConnectionsStrengthened: number;
};

type ClassConnectionResponse = {
  success?: boolean;
  message?: string;
  studentProfiles?: StudentProfile[];
  publishedAssignments?: PublishedAssignment[];
  studentAttempts?: StudentAttempt[];
  classPerformanceSummary?: ClassPerformanceSummary;
};

type SubmitState =
  | { type: "idle"; message: "" }
  | { type: "success"; message: string }
  | { type: "error"; message: string };

function createSuggestedClassJoinCode(index: number) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const timestampSeed = Date.now().toString(36).toUpperCase();
  const randomSeed = Array.from({ length: 4 }, () =>
    alphabet[Math.floor(Math.random() * alphabet.length)],
  ).join("");

  return `HB-${timestampSeed.slice(-3)}${index + 1}-${randomSeed}`;
}

function normalizeClassJoinCodeInput(value: string) {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/-+/g, "-")
    .slice(0, 18);
}

function createClassForm(index: number): ClassForm {
  return {
    id: `${Date.now()}-${index}`,
    className: "",
    classJoinCode: createSuggestedClassJoinCode(index),
    students: "",
    proficiencyLevel: "",
    sessionLengthMinutes: "",
    totalSessions: "",
    chapterTimeline: "",
    currentUnit: "",
    currentChapter: "",
    currentTopic: "",
    assessmentPreferences: { ...DEFAULT_ASSESSMENT_PREFERENCES },
  };
}

function createWorkspaceClassForm(
  workspaceClass: WorkspaceClassSeed,
): ClassForm {
  return {
    ...createClassForm(0),
    id: `workspace-${workspaceClass.classId}`,
    classStorageId: workspaceClass.classId,
    className: workspaceClass.className,
    classJoinCode: workspaceClass.classJoinCode,
  };
}

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-semibold text-hebbian-ink">
      {children}
    </label>
  );
}

function PlanningControlPlane({
  subject,
  methodologyId,
  disabled,
  onSubjectChange,
  onMethodologyChange,
}: {
  subject: TeacherSubject;
  methodologyId: TeacherMethodologyId;
  disabled: boolean;
  onSubjectChange: (subject: TeacherSubject) => void;
  onMethodologyChange: (methodologyId: TeacherMethodologyId) => void;
}) {
  const selectedMethodology = TEACHER_METHODOLOGIES.find(
    (methodology) => methodology.id === methodologyId,
  );

  return (
    <section className="mt-6 border-b border-hebbian-line pb-6" aria-label="تنظیمات روش تدریس">
      <fieldset disabled={disabled}>
        <legend className="text-sm font-bold text-hebbian-ink">انتخاب درس</legend>
        <p className="mt-1 text-sm leading-6 text-hebbian-dim">
          پیش از تولید برنامه، اکوسیستم آموزشی را مشخص کنید.
        </p>
        <div className="mt-3 grid gap-2 md:grid-cols-3" dir="ltr" lang="en">
          {TEACHER_SUBJECTS.map((option) => {
            const selected = subject === option;

            return (
              <label
                key={option}
                className={`flex min-h-12 cursor-pointer items-center justify-center border px-3 py-3 text-center text-sm font-semibold transition ${
                  selected
                    ? "border-hebbian-cyan bg-hebbian-surface-raised text-hebbian-cyan"
                    : "border-hebbian-line bg-hebbian-surface text-hebbian-dim hover:border-hebbian-cyan/50"
                } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
              >
                <input
                  type="radio"
                  name="subjectSelector"
                  value={option}
                  checked={selected}
                  onChange={() => onSubjectChange(option)}
                  className="sr-only"
                />
                {option}
              </label>
            );
          })}
        </div>
      </fieldset>

      {subject !== ACTIVE_TEACHER_SUBJECT ? (
        <div
          className="mt-5 border border-hebbian-yellow/50 bg-hebbian-surface-raised px-4 py-4 text-sm leading-7 text-hebbian-yellow"
          role="status"
          dir="ltr"
          lang="en"
        >
          {SUBJECT_COMING_SOON_MESSAGE}
        </div>
      ) : (
        <fieldset className="mt-6" disabled={disabled}>
          <legend className="text-sm font-bold text-hebbian-ink">روش تدریس</legend>
          <p className="mt-1 text-sm leading-6 text-hebbian-dim">
            هبیان ساختار جلسه و فعالیت‌ها را بر اساس این انتخاب تنظیم می‌کند.
          </p>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {TEACHER_METHODOLOGIES.map((methodology) => {
              const selected = methodology.id === methodologyId;

              return (
                <label
                  key={methodology.id}
                  className={`cursor-pointer border p-4 transition ${
                    selected
                      ? "border-hebbian-pink bg-hebbian-surface-raised"
                      : "border-hebbian-line bg-hebbian-surface hover:border-hebbian-pink/50"
                  } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
                >
                  <span className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="methodologySelector"
                      value={methodology.id}
                      checked={selected}
                      onChange={() => onMethodologyChange(methodology.id)}
                      className="mt-1 h-4 w-4 accent-hebbian-pink"
                    />
                    <span>
                      <strong className="block text-sm text-hebbian-ink" dir="ltr" lang="en">
                        {methodology.label}
                      </strong>
                      <span className="mt-2 block text-sm leading-6 text-hebbian-dim">
                        {methodology.descriptionFa}
                      </span>
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {selectedMethodology ? (
            <p className="mt-3 border-s-2 border-hebbian-cyan ps-3 text-xs leading-6 text-hebbian-dim">
              مبنای سند روش‌شناسی: {selectedMethodology.sourceGrounding}
            </p>
          ) : null}
        </fieldset>
      )}
    </section>
  );
}

function LessonListBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h5 className="text-sm font-bold text-[#1f2937]">{title}</h5>
      <ul className="mt-2 space-y-2 text-sm leading-6 text-[#4b5563]">
        {items.map((item, index) => (
          <li key={`${item}-${index}`}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function statusLabel(status: SessionStatus) {
  const labels: Record<SessionStatus, string> = {
    NOT_STARTED: "Not Started",
    IN_PROGRESS: "In Progress",
    NEEDS_REVIEW: "Needs Review",
    COMPLETED: "Completed",
    REGENERATED: "Regenerated",
  };

  return labels[status];
}

function statusClass(status: SessionStatus, locked: boolean) {
  if (locked) {
    return "border-hebbian-line bg-hebbian-surface text-hebbian-dim";
  }

  const classes: Record<SessionStatus, string> = {
    NOT_STARTED: "border-hebbian-line bg-hebbian-surface-raised text-hebbian-dim",
    IN_PROGRESS: "border-hebbian-cyan/40 bg-hebbian-surface text-hebbian-pink",
    NEEDS_REVIEW: "border-hebbian-yellow/40 bg-hebbian-surface text-hebbian-yellow",
    COMPLETED: "border-hebbian-green/40 bg-hebbian-surface text-hebbian-green",
    REGENERATED: "border-hebbian-violet/40 bg-hebbian-surface text-hebbian-cyan",
  };

  return classes[status];
}

function roadmapWithState(classPlan: GeneratedClassPlan): RoadmapSessionState[] {
  if (classPlan.roadmapSessions?.length) {
    return classPlan.roadmapSessions;
  }

  return classPlan.roadmap.map((session, index) => ({
    ...session,
    status: index === 0 ? "IN_PROGRESS" : "NOT_STARTED",
    locked: index !== 0,
    isCurrent: index === 0,
  }));
}

function ProgressPanel({ classPlan }: { classPlan: GeneratedClassPlan }) {
  const progress = classPlan.progress;

  if (!progress) {
    return null;
  }

  return (
    <section className="mt-5 rounded-lg border border-hebbian-line bg-hebbian-surface p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-hebbian-pink">Progress source of truth</p>
          <p className="mt-1 text-sm text-hebbian-dim">
            {progress.currentUnit} · {progress.currentChapter} · {progress.currentTopic}
          </p>
        </div>
        <div className="text-sm font-bold text-hebbian-ink">
          {progress.curriculumCompletionPercent}% complete
        </div>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-hebbian-surface-raised">
        <div
          className="h-full rounded-full bg-hebbian-cyan"
          style={{ width: `${progress.curriculumCompletionPercent}%` }}
        />
      </div>
      <div className="mt-3 grid gap-3 text-sm text-hebbian-dim sm:grid-cols-3">
        <p>Completed: {progress.sessionsCompleted}</p>
        <p>Remaining: {progress.sessionsRemaining}</p>
        <p>Active session: {progress.activeSessionNumber}</p>
      </div>
    </section>
  );
}

function scorePercent(attempt: StudentAttempt) {
  return attempt.maxScore > 0
    ? Math.round((attempt.totalScore / attempt.maxScore) * 100)
    : 0;
}

function ClassConnectionPanel({
  classPlan,
  onRefresh,
  onConnectionUpdate,
}: {
  classPlan: GeneratedClassPlan;
  onRefresh: (classId: string) => Promise<void>;
  onConnectionUpdate: (
    classId: string,
    update: Partial<
      Pick<
        GeneratedClassPlan,
        | "studentProfiles"
        | "publishedAssignments"
        | "studentAttempts"
        | "classPerformanceSummary"
      >
    >,
  ) => void;
}) {
  const activeStudents = (classPlan.studentProfiles ?? []).filter(
    (student) => student.status === "ACTIVE",
  );
  const latestAssessment = classPlan.assessmentHistory[0];
  const [message, setMessage] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(
    latestAssessment?.id ?? "",
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [objectivesText, setObjectivesText] = useState(
    classPlan.currentSession.learningObjectives.join("\n"),
  );

  function toggleSelectedStudent(studentId: string) {
    setSelectedStudentIds((current) =>
      current.includes(studentId)
        ? current.filter((item) => item !== studentId)
        : [...current, studentId],
    );
  }

  async function copyJoinCode() {
    try {
      await navigator.clipboard.writeText(classPlan.classJoinCode);
      setMessage("کد کلاس کپی شد.");
    } catch {
      setMessage("کد آماده است؛ اگر کپی خودکار انجام نشد، آن را دستی کپی کنید.");
    }
  }

  async function updateStudentStatus(studentId: string, status: "ACTIVE" | "ARCHIVED") {
    setMessage("");
    const response = await fetch(
      `/api/teacher/classes/${encodeURIComponent(classPlan.classId)}/students`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, status }),
      },
    );
    const data = (await response.json()) as ClassConnectionResponse;

    if (!response.ok) {
      setMessage(data.message ?? "به‌روزرسانی دانش‌آموز انجام نشد.");
      return;
    }

    onConnectionUpdate(classPlan.classId, {
      studentProfiles: data.studentProfiles ?? classPlan.studentProfiles,
      classPerformanceSummary:
        data.classPerformanceSummary ?? classPlan.classPerformanceSummary,
    });
    setMessage(status === "ARCHIVED" ? "دانش‌آموز بایگانی شد." : "دانش‌آموز فعال شد.");
  }

  async function publishAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPublishing(true);
    setMessage("");
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/teacher/assignments/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: classPlan.classId,
          sourceAssessmentId:
            selectedAssessmentId || classPlan.assessmentHistory[0]?.id,
          title: formData.get("assignmentTitle"),
          objectives: objectivesText,
          dueDate: formData.get("dueDate"),
          targetStudentIds: selectedStudentIds,
        }),
      });
      const data = (await response.json()) as ClassConnectionResponse;

      if (!response.ok) {
        throw new Error(data.message ?? "انتشار ارزیابی انجام نشد.");
      }

      onConnectionUpdate(classPlan.classId, {
        publishedAssignments:
          data.publishedAssignments ?? classPlan.publishedAssignments,
      });
      setSelectedStudentIds([]);
      setMessage("ارزیابی برای دانش‌آموزان منتشر شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsPublishing(false);
    }
  }

  const summary = classPlan.classPerformanceSummary ?? {
    activeStudents: activeStudents.length,
    completedAttempts: 0,
    averageScore: 0,
    weakObjectives: [],
    pendingTeacherReviews: 0,
    neuralConnectionsStrengthened: 0,
  };

  return (
    <section className="mt-5 rounded-lg border border-hebbian-cyan/30 bg-hebbian-surface p-4" dir="rtl" lang="fa">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.7fr)]">
        <div>
          <p className="telemetry" dir="ltr">TEACHER-STUDENT SYNC</p>
          <h4 className="mt-2 text-lg font-bold text-hebbian-ink">اتصال دانش‌آموزان به این کلاس</h4>
          <p className="mt-2 text-sm leading-7 text-hebbian-dim">
            این کد را در کلاس به دانش‌آموزان بدهید. هر دانش‌آموز با نام خودش وارد می‌شود و پروفایل او خودکار در همین کلاس دیده می‌شود.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <code className="rounded-lg border border-hebbian-cyan/40 bg-hebbian-canvas px-4 py-3 text-center text-2xl font-black tracking-[0.18em] text-hebbian-cyan" dir="ltr">
              {classPlan.classJoinCode}
            </code>
            <button
              type="button"
              onClick={copyJoinCode}
              className="rounded-lg border border-hebbian-cyan px-4 py-3 text-sm font-bold text-hebbian-cyan"
            >
              کپی کد
            </button>
            <button
              type="button"
              onClick={() => onRefresh(classPlan.classId)}
              className="rounded-lg border border-hebbian-line px-4 py-3 text-sm font-bold text-hebbian-ink"
            >
              تازه‌سازی فهرست
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-hebbian-line bg-hebbian-surface-raised p-4">
          <p className="text-sm font-bold text-hebbian-ink">تحلیل سریع کلاس</p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm text-hebbian-dim">
            <span>دانش‌آموز فعال: {summary.activeStudents}</span>
            <span>تلاش ثبت‌شده: {summary.completedAttempts}</span>
            <span>میانگین: {summary.averageScore}%</span>
            <span>نیازمند بررسی: {summary.pendingTeacherReviews}</span>
          </div>
          {summary.weakObjectives.length > 0 ? (
            <p className="mt-3 text-xs leading-6 text-hebbian-yellow">
              نقاط ضعف کلاس: {summary.weakObjectives.join("، ")}
            </p>
          ) : (
            <p className="mt-3 text-xs leading-6 text-hebbian-dim">
              پس از ثبت اولین ارزیابی، نقاط ضعف یادگیری اینجا ظاهر می‌شود.
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-hebbian-line bg-hebbian-surface-raised p-4">
          <h5 className="font-bold text-hebbian-ink">دانش‌آموزان ثبت‌نام‌شده</h5>
          {classPlan.studentProfiles?.length ? (
            <div className="mt-3 space-y-2">
              {classPlan.studentProfiles.map((student) => {
                const attempts = classPlan.studentAttempts.filter(
                  (attempt) => attempt.studentId === student.id,
                );
                const latestAttempt = attempts[attempts.length - 1];

                return (
                  <article
                    key={student.id}
                    className="rounded-lg border border-hebbian-line bg-hebbian-surface p-3"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-bold text-hebbian-ink">{student.displayName}</p>
                        <p className="mt-1 text-xs text-hebbian-dim">
                          {student.status === "ACTIVE" ? "فعال" : "بایگانی‌شده"} · {student.learningProfile.averageScore}% میانگین
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateStudentStatus(
                            student.id,
                            student.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE",
                          )
                        }
                        className="rounded-lg border border-hebbian-line px-3 py-2 text-xs font-bold text-hebbian-dim"
                      >
                        {student.status === "ACTIVE" ? "بایگانی" : "فعال‌سازی"}
                      </button>
                    </div>
                    {latestAttempt ? (
                      <p className="mt-2 text-xs text-hebbian-cyan">
                        آخرین ارزیابی: {scorePercent(latestAttempt)}%
                      </p>
                    ) : null}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm leading-7 text-hebbian-dim">
              هنوز دانش‌آموزی با کد این کلاس ثبت‌نام نکرده است.
            </p>
          )}
        </div>

        <div className="rounded-lg border border-hebbian-line bg-hebbian-surface-raised p-4">
          <h5 className="font-bold text-hebbian-ink">انتشار ارزیابی برای دانش‌آموزان</h5>
          {classPlan.assessmentHistory.length === 0 ? (
            <p className="mt-3 text-sm leading-7 text-hebbian-dim">
              ابتدا یک ارزیابی پایانی یا بسته آزمون بسازید، سپس آن را برای دانش‌آموزان منتشر کنید.
            </p>
          ) : activeStudents.length === 0 ? (
            <p className="mt-3 text-sm leading-7 text-hebbian-dim">
              پس از ثبت‌نام دانش‌آموزان، امکان انتشار ارزیابی فعال می‌شود.
            </p>
          ) : (
            <form className="mt-3 space-y-3" onSubmit={publishAssignment}>
              <label className="block text-sm font-semibold text-hebbian-ink">
                بسته ارزیابی
                <select
                  value={selectedAssessmentId || classPlan.assessmentHistory[0]?.id}
                  onChange={(event) => setSelectedAssessmentId(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface px-3 py-2"
                >
                  {classPlan.assessmentHistory.map((assessment) => (
                    <option key={assessment.id} value={assessment.id}>
                      {assessment.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-hebbian-ink">
                عنوان قابل نمایش برای دانش‌آموز
                <input
                  name="assignmentTitle"
                  type="text"
                  placeholder="مثلاً آزمون Unit 3"
                  className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface px-3 py-2"
                />
              </label>
              <label className="block text-sm font-semibold text-hebbian-ink">
                اهداف ارزیابی
                <textarea
                  value={objectivesText}
                  onChange={(event) => setObjectivesText(event.target.value)}
                  rows={3}
                  className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface px-3 py-2"
                />
              </label>
              <label className="block text-sm font-semibold text-hebbian-ink">
                مهلت اختیاری
                <input
                  name="dueDate"
                  type="date"
                  className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface px-3 py-2"
                />
              </label>
              <div>
                <p className="text-sm font-semibold text-hebbian-ink">
                  دانش‌آموزان هدف
                </p>
                <p className="mt-1 text-xs text-hebbian-dim">
                  اگر هیچ موردی انتخاب نشود، ارزیابی برای همه دانش‌آموزان فعال منتشر می‌شود.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {activeStudents.map((student) => (
                    <label key={student.id} className="rounded-full border border-hebbian-line px-3 py-2 text-xs text-hebbian-dim">
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(student.id)}
                        onChange={() => toggleSelectedStudent(student.id)}
                        className="ms-2 accent-hebbian-cyan"
                      />
                      {student.displayName}
                    </label>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={isPublishing}
                className="rounded-lg bg-hebbian-pink px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
              >
                {isPublishing ? "در حال انتشار..." : "انتشار برای دانش‌آموزان"}
              </button>
            </form>
          )}

          {classPlan.publishedAssignments?.length ? (
            <div className="mt-4 space-y-2">
              {classPlan.publishedAssignments.map((assignment) => (
                <p key={assignment.id} className="rounded-lg border border-hebbian-line bg-hebbian-surface px-3 py-2 text-xs text-hebbian-dim">
                  {assignment.title} · {assignment.targetStudentIds.length} دانش‌آموز · {assignment.status}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {message ? <p className="mt-3 text-sm text-hebbian-cyan" role="status">{message}</p> : null}
    </section>
  );
}

function SessionReviewForm({
  classPlan,
  isSubmitting,
  onSubmit,
}: {
  classPlan: GeneratedClassPlan;
  isSubmitting: boolean;
  onSubmit: (
    classId: string,
    event: FormEvent<HTMLFormElement>,
  ) => Promise<void>;
}) {
  const activeStatus = classPlan.progress?.activeSessionStatus ?? "IN_PROGRESS";

  if (activeStatus === "COMPLETED" && classPlan.progress?.sessionsRemaining === 0) {
    return (
      <div className="mt-5 rounded-lg border border-hebbian-green/40 bg-hebbian-surface p-4 text-sm font-semibold text-hebbian-green">
        ✓ این مسیر آموزشی کامل شده است.
      </div>
    );
  }

  return (
    <form
      className="mt-5 rounded-lg border border-hebbian-line bg-hebbian-surface p-4"
      dir="rtl"
      lang="fa"
      onSubmit={(event) => onSubmit(classPlan.classId, event)}
    >
      <input name="classId" type="hidden" value={classPlan.classId} />
      <input
        name="sessionNumber"
        type="hidden"
        value={classPlan.currentSession.sessionNumber}
      />

      <div className="flex flex-col gap-3 border-b border-hebbian-line pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="telemetry" dir="ltr">VIEW B · POST-CLASS FEEDBACK</p>
          <h4 className="mt-1 text-lg font-bold text-hebbian-ink">
            برگه بازخورد و ارزیابی پس از کلاس
          </h4>
          <p className="mt-2 text-sm leading-6 text-hebbian-dim">
            آنچه واقعاً رخ داد را ثبت کنید؛ این داده منبع حقیقت جلسه بعد است.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 rounded-lg border border-hebbian-green/40 bg-hebbian-surface px-4 py-2 text-sm font-bold text-hebbian-green">
          <input
            name="wasCompleted"
            type="checkbox"
            className="h-4 w-4 rounded border-green-300"
            defaultChecked
          />
          تکمیل شد ✓
        </label>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <FieldLabel htmlFor={`${classPlan.classId}_covered`}>
            چه مباحثی پوشش داده شد؟
          </FieldLabel>
          <textarea
            id={`${classPlan.classId}_covered`}
            name="coveredText"
            rows={3}
            className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
            required
          />
        </div>
        <div>
          <FieldLabel htmlFor={`${classPlan.classId}_not_completed`}>
            چه مباحثی باقی ماند؟
          </FieldLabel>
          <textarea
            id={`${classPlan.classId}_not_completed`}
            name="notCompletedText"
            rows={3}
            className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
          />
        </div>
        <div>
          <FieldLabel htmlFor={`${classPlan.classId}_progress`}>
            درصد پیشرفت واقعی
          </FieldLabel>
          <input
            id={`${classPlan.classId}_progress`}
            name="progressPercent"
            type="number"
            min={0}
            max={100}
            defaultValue={100}
            className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
          />
        </div>
        <div>
          <FieldLabel htmlFor={`${classPlan.classId}_pacing`}>
            زمان‌بندی جلسه
          </FieldLabel>
          <select
            id={`${classPlan.classId}_pacing`}
            name="pacing"
            defaultValue="EXPECTED"
            className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
          >
            <option value="SHORTER">کوتاه‌تر از انتظار</option>
            <option value="EXPECTED">مطابق انتظار</option>
            <option value="LONGER">طولانی‌تر از انتظار</option>
          </select>
        </div>
        <div>
          <FieldLabel htmlFor={`${classPlan.classId}_struggles`}>
            دانش‌آموزان با چه مفاهیمی مشکل داشتند؟
          </FieldLabel>
          <textarea
            id={`${classPlan.classId}_struggles`}
            name="struggledConcepts"
            rows={3}
            className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
          />
        </div>
        <div>
          <FieldLabel htmlFor={`${classPlan.classId}_skipped`}>
            آیا فعالیتی حذف شد؟
          </FieldLabel>
          <textarea
            id={`${classPlan.classId}_skipped`}
            name="skippedActivities"
            rows={3}
            className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
          />
        </div>
        <div className="lg:col-span-2">
          <FieldLabel htmlFor={`${classPlan.classId}_notes`}>
            یادداشت معلم
          </FieldLabel>
          <textarea
            id={`${classPlan.classId}_notes`}
            name="teacherNotes"
            rows={3}
            className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
          />
        </div>
      </div>

      <label className="spaced-review-bridge mt-5">
        <input
          name="startNextWithSpacedReview"
          type="checkbox"
          className="h-4 w-4 accent-hebbian-cyan"
        />
        <span>
          <strong>
            آیا جلسه بعد با یک ارزیابی سبک مرور فاصله‌دار آغاز شود؟
          </strong>
          <small>
            هبیان بر اساس مدت کلاس، ۱۰ یا ۱۵ دقیقه نخست را دقیقاً به ضعف‌های ثبت‌شده امروز اختصاص می‌دهد.
          </small>
        </span>
      </label>

      <section className="mt-5 border-t border-hebbian-line pt-5" aria-label="اقدام بعدی">
        <p className="telemetry" dir="ltr">VIEW C · NEXT ACTION GATEWAY</p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-6 text-hebbian-dim">
            جلسه بعد فقط پس از ثبت این بازبینی باز می‌شود و از بازخورد شما تطبیق می‌گیرد.
          </p>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-lg bg-hebbian-pink px-5 py-3 text-sm font-bold text-white transition hover:bg-hebbian-cyan disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "در حال تحلیل بازخورد..." : "Generate Adaptive Next Session"}
          </button>
        </div>
      </section>
    </form>
  );
}

export function DeepOnboardingForm({
  workspaceClass,
  initialGeneratedClass,
  onGeneratedClassesChange,
}: {
  workspaceClass?: WorkspaceClassSeed | null;
  initialGeneratedClass?: GeneratedClassPlan | null;
  onGeneratedClassesChange?: (classes: GeneratedClassPlan[]) => void;
}) {
  const [subject, setSubject] = useState<TeacherSubject>(ACTIVE_TEACHER_SUBJECT);
  const [methodologyId, setMethodologyId] = useState<TeacherMethodologyId>(
    DEFAULT_TEACHER_METHODOLOGY_ID,
  );
  const [classes, setClasses] = useState<ClassForm[]>(() => [
    workspaceClass ? createWorkspaceClassForm(workspaceClass) : createClassForm(0),
  ]);
  const [submitState, setSubmitState] = useState<SubmitState>({
    type: "idle",
    message: "",
  });
  const [generatedClasses, setGeneratedClasses] = useState<GeneratedClassPlan[]>(
    () => (initialGeneratedClass ? [initialGeneratedClass] : []),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reviewingClassId, setReviewingClassId] = useState("");
  const isWorkspaceMode = Boolean(workspaceClass);
  const shouldShowPlanningForm = !isWorkspaceMode || generatedClasses.length === 0;
  const workspaceClassId = workspaceClass?.classId ?? "";
  const workspaceClassName = workspaceClass?.className ?? "";
  const workspaceClassJoinCode = workspaceClass?.classJoinCode ?? "";
  const generatedClassIds = generatedClasses
    .map((classPlan) => classPlan.classId)
    .join("|");

  useEffect(() => {
    if (!workspaceClassId) {
      return;
    }

    const timer = window.setTimeout(() => {
      setClasses([
        createWorkspaceClassForm({
          classId: workspaceClassId,
          className: workspaceClassName,
          classJoinCode: workspaceClassJoinCode,
        }),
      ]);
      setGeneratedClasses(initialGeneratedClass ? [initialGeneratedClass] : []);
      setSubmitState({ type: "idle", message: "" });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [
    initialGeneratedClass,
    workspaceClassId,
    workspaceClassJoinCode,
    workspaceClassName,
  ]);

  function updateClassConnection(
    classId: string,
    update: Partial<
      Pick<
        GeneratedClassPlan,
        | "studentProfiles"
        | "publishedAssignments"
        | "studentAttempts"
        | "classPerformanceSummary"
      >
    >,
  ) {
    setGeneratedClasses((currentClasses) =>
      currentClasses.map((classPlan) =>
        classPlan.classId === classId ? { ...classPlan, ...update } : classPlan,
      ),
    );
  }

  const refreshClassConnection = useCallback(async (classId: string) => {
    const response = await fetch(
      `/api/teacher/classes/${encodeURIComponent(classId)}/students`,
      { cache: "no-store" },
    );
    const data = (await response.json()) as ClassConnectionResponse;

    if (!response.ok) {
      return;
    }

    setGeneratedClasses((currentClasses) =>
      currentClasses.map((classPlan) =>
        classPlan.classId === classId
          ? {
              ...classPlan,
              studentProfiles: data.studentProfiles ?? classPlan.studentProfiles,
              publishedAssignments:
                data.publishedAssignments ?? classPlan.publishedAssignments,
              studentAttempts: data.studentAttempts ?? classPlan.studentAttempts,
              classPerformanceSummary:
                data.classPerformanceSummary ?? classPlan.classPerformanceSummary,
            }
          : classPlan,
      ),
    );
  }, []);

  useEffect(() => {
    if (!generatedClassIds) {
      return;
    }

    const classIds = generatedClassIds.split("|").filter(Boolean);
    const timer = window.setInterval(() => {
      void Promise.all(classIds.map((classId) => refreshClassConnection(classId)));
    }, 10000);

    return () => window.clearInterval(timer);
  }, [generatedClassIds, refreshClassConnection]);

  function updateClass(
    id: string,
    field: keyof ClassForm,
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    setClasses((currentClasses) =>
      currentClasses.map((classItem) =>
        classItem.id === id
          ? { ...classItem, [field]: event.target.value }
          : classItem,
      ),
    );
  }

  function updateClassValue(id: string, field: keyof ClassForm, value: string) {
    setClasses((currentClasses) =>
      currentClasses.map((classItem) =>
        classItem.id === id ? { ...classItem, [field]: value } : classItem,
      ),
    );
  }

  function updateAssessmentPreferences(
    id: string,
    assessmentPreferences: AssessmentPreferences,
  ) {
    setClasses((currentClasses) =>
      currentClasses.map((classItem) =>
        classItem.id === id
          ? { ...classItem, assessmentPreferences }
          : classItem,
      ),
    );
  }

  function addClass() {
    setClasses((currentClasses) => [
      ...currentClasses,
      createClassForm(currentClasses.length),
    ]);
  }

  function removeClass(id: string) {
    setClasses((currentClasses) =>
      currentClasses.length === 1
        ? currentClasses
        : currentClasses.filter((classItem) => classItem.id !== id),
    );
  }

  function regenerateClassJoinCode(id: string) {
    setClasses((currentClasses) =>
      currentClasses.map((classItem, index) =>
        classItem.id === id
          ? {
              ...classItem,
              classJoinCode: createSuggestedClassJoinCode(index),
            }
          : classItem,
      ),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setSubmitState({ type: "idle", message: "" });

    try {
      const formData = new FormData(event.currentTarget);
      formData.set("classCount", String(classes.length));
      formData.set("subject", subject);
      formData.set("methodologyId", methodologyId);
      if (workspaceClass?.teacherDisplayName) {
        formData.set("teacherDisplayName", workspaceClass.teacherDisplayName);
      }
      if (workspaceClass?.teacherAffiliation) {
        formData.set("teacherAffiliation", workspaceClass.teacherAffiliation);
      }
      if (workspaceClass?.teacherOrganizationName) {
        formData.set(
          "teacherOrganizationName",
          workspaceClass.teacherOrganizationName,
        );
      }
      if (workspaceClass?.teacherSessionId) {
        formData.set("teacherSessionId", workspaceClass.teacherSessionId);
      }

      const response = await fetch("/api/teacher/onboarding", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as OnboardingResponse;

      if (!response.ok) {
        throw new Error(data.message ?? "ارسال فرم با خطا روبه‌رو شد.");
      }

      const nextGeneratedClasses = data.generatedClasses ?? [];
      setGeneratedClasses(nextGeneratedClasses);
      onGeneratedClassesChange?.(nextGeneratedClasses);
      setSubmitState({
        type: "success",
        message:
          data.message ??
          "نقشه راه دوره و طرح جلسه فعلی برای کلاس‌ها تولید شد.",
      });
    } catch (error) {
      setSubmitState({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "خطای ناشناخته هنگام تولید برنامه رخ داد.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReviewSubmit(
    classId: string,
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    setReviewingClassId(classId);
    setSubmitState({ type: "idle", message: "" });

    try {
      const formData = new FormData(form);
      const response = await fetch("/api/teacher/session-review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          classId,
          sessionNumber: formData.get("sessionNumber"),
          wasCompleted: formData.get("wasCompleted") === "on",
          coveredText: formData.get("coveredText"),
          notCompletedText: formData.get("notCompletedText"),
          progressPercent: formData.get("progressPercent"),
          struggledConcepts: formData.get("struggledConcepts"),
          skippedActivities: formData.get("skippedActivities"),
          pacing: formData.get("pacing"),
          teacherNotes: formData.get("teacherNotes"),
          startNextWithSpacedReview:
            formData.get("startNextWithSpacedReview") === "on",
        }),
      });
      const data = (await response.json()) as ReviewResponse;

      if (!response.ok || !data.classPlan) {
        throw new Error(data.message ?? "ثبت بازخورد با خطا روبه‌رو شد.");
      }

      setGeneratedClasses((currentClasses) =>
        currentClasses.map((classPlan) =>
          classPlan.classId === data.classPlan?.classId
            ? data.classPlan
            : classPlan,
        ),
      );
      form.reset();
      setSubmitState({
        type: "success",
        message: data.message ?? "بازخورد ثبت شد و برنامه به‌روزرسانی شد.",
      });
    } catch (error) {
      setSubmitState({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "خطای ناشناخته هنگام ثبت بازخورد رخ داد.",
      });
    } finally {
      setReviewingClassId("");
    }
  }

  function handleAssessmentGenerated(
    classId: string,
    assessment: StoredGeneratedAssessment,
    assessmentCoach: AssessmentCoachState,
  ) {
    setGeneratedClasses((currentClasses) =>
      currentClasses.map((classPlan) =>
        classPlan.classId === classId
          ? {
              ...classPlan,
              assessmentHistory: [...classPlan.assessmentHistory, assessment],
              assessmentCoach,
            }
          : classPlan,
      ),
    );
  }

  return (
    <section className="neuro-form rounded-lg border border-hebbian-line bg-hebbian-surface p-5 shadow-sm">
      <div className="border-b border-hebbian-line pb-5">
        <p className="telemetry" dir="ltr">ADAPTIVE PLANNING CONSOLE · LIVE</p>
        <h2 className="mt-2 text-2xl font-bold">
          معماری مسیر هر کلاس، از نقطه واقعی تدریس
        </h2>
        <p className="mt-3 text-sm leading-7 text-hebbian-dim">
          هر کلاس فضای مستقل دارد. بعد از هر جلسه، بازخورد معلم به منبع حقیقت
          پیشرفت تبدیل می‌شود و جلسه بعدی بر اساس واقعیت کلاس بازتولید می‌شود.
        </p>
      </div>

      {shouldShowPlanningForm ? (
        <PlanningControlPlane
          subject={subject}
          methodologyId={methodologyId}
          disabled={isSubmitting || generatedClasses.length > 0}
          onSubjectChange={(nextSubject) => {
            setSubject(nextSubject);
            setSubmitState({ type: "idle", message: "" });
          }}
          onMethodologyChange={setMethodologyId}
        />
      ) : null}

      {subject === ACTIVE_TEACHER_SUBJECT ? (
        <>
      {shouldShowPlanningForm ? (
      <form encType="multipart/form-data" onSubmit={handleSubmit}>
        <input name="classCount" type="hidden" value={classes.length} readOnly />
        <input name="subject" type="hidden" value={subject} readOnly />
        <input name="methodologyId" type="hidden" value={methodologyId} readOnly />

        <div className="mt-6 space-y-5">
          {classes.map((classItem, index) => (
            <article
              key={classItem.id}
              className="rounded-lg border border-hebbian-line bg-hebbian-surface p-4"
            >
              <input
                name={`class_${index}_id`}
                type="hidden"
                value={classItem.classStorageId ?? ""}
                readOnly
              />
              <div className="flex flex-col gap-3 border-b border-hebbian-line pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-hebbian-pink">
                    کلاس {index + 1}
                  </p>
                  <h3 className="mt-1 text-lg font-bold">
                    فضای مستقل برنامه درسی کلاس
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => removeClass(classItem.id)}
                  disabled={classes.length === 1 || isWorkspaceMode}
                  className="inline-flex items-center justify-center rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-4 py-2 text-sm font-semibold text-hebbian-dim transition hover:border-hebbian-red/40 hover:text-hebbian-red disabled:cursor-not-allowed disabled:opacity-50"
                >
                  × حذف کلاس
                </button>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-3">
                <div className="lg:col-span-3 rounded-lg border border-hebbian-cyan/30 bg-hebbian-surface-raised p-4">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div className="flex-1">
                      <FieldLabel htmlFor={`class_${index}_join_code`}>
                        کد هویت کلاس
                      </FieldLabel>
                      <input
                        id={`class_${index}_join_code`}
                        name={`class_${index}_join_code`}
                        type="text"
                        value={classItem.classJoinCode}
                        onChange={(event) =>
                          updateClassValue(
                            classItem.id,
                            "classJoinCode",
                            normalizeClassJoinCodeInput(event.target.value),
                          )
                        }
                        readOnly={isWorkspaceMode}
                        dir="ltr"
                        lang="en"
                        placeholder="HB-A1-SAT"
                        className="mt-2 w-full rounded-lg border border-hebbian-cyan/40 bg-hebbian-canvas px-4 py-3 text-center text-xl font-black tracking-[0.16em] text-hebbian-cyan outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
                        required
                      />
                      <p className="mt-2 text-xs leading-6 text-hebbian-dim">
                        این کد را قبل از هر چیز برای هویت این کلاس بسازید و در کلاس زنده به دانش‌آموزان بدهید. دانش‌آموزان با همین کد وارد پروفایل این کلاس می‌شوند.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => regenerateClassJoinCode(classItem.id)}
                      disabled={isWorkspaceMode}
                      className="inline-flex min-h-11 items-center justify-center rounded-lg border border-hebbian-cyan px-4 py-2 text-sm font-bold text-hebbian-cyan"
                    >
                      پیشنهاد کد جدید
                    </button>
                  </div>
                </div>

                <div>
                  <FieldLabel htmlFor={`class_${index}_name`}>نام کلاس</FieldLabel>
                  <input
                    id={`class_${index}_name`}
                    name={`class_${index}_name`}
                    type="text"
                    value={classItem.className}
                    onChange={(event) => updateClass(classItem.id, "className", event)}
                    readOnly={isWorkspaceMode}
                    placeholder="مثلا Teens A1 - شنبه"
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
                    required
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`class_${index}_students`}>
                    تعداد دانش‌آموزان
                  </FieldLabel>
                  <input
                    id={`class_${index}_students`}
                    name={`class_${index}_students`}
                    type="number"
                    min={1}
                    max={80}
                    value={classItem.students}
                    onChange={(event) => updateClass(classItem.id, "students", event)}
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
                    required
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`class_${index}_level`}>سطح زبان</FieldLabel>
                  <select
                    id={`class_${index}_level`}
                    name={`class_${index}_level`}
                    value={classItem.proficiencyLevel}
                    onChange={(event) => updateClass(classItem.id, "proficiencyLevel", event)}
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
                    required
                  >
                    <option value="">انتخاب سطح</option>
                    {proficiencyLevels.map((level) => (
                      <option key={level.value} value={level.value}>
                        {level.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <FieldLabel htmlFor={`class_${index}_session_length`}>
                    مدت هر جلسه
                  </FieldLabel>
                  <select
                    id={`class_${index}_session_length`}
                    name={`class_${index}_session_length`}
                    value={classItem.sessionLengthMinutes}
                    onChange={(event) => updateClass(classItem.id, "sessionLengthMinutes", event)}
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
                    required
                  >
                    <option value="">انتخاب زمان</option>
                    {sessionDurations.map((minutes) => (
                      <option key={minutes} value={minutes}>
                        {minutes} دقیقه
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <FieldLabel htmlFor={`class_${index}_total_sessions`}>
                    تعداد جلسات باقی‌مانده
                  </FieldLabel>
                  <input
                    id={`class_${index}_total_sessions`}
                    name={`class_${index}_total_sessions`}
                    type="number"
                    min={1}
                    max={120}
                    value={classItem.totalSessions}
                    onChange={(event) => updateClass(classItem.id, "totalSessions", event)}
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
                    required
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`class_${index}_files`}>
                    فایل‌های PDF کتاب این کلاس
                  </FieldLabel>
                  <input
                    id={`class_${index}_files`}
                    name={`class_${index}_files`}
                    type="file"
                    accept="application/pdf,.pdf"
                    multiple
                    className="mt-2 w-full rounded-lg border border-dashed border-hebbian-line bg-hebbian-surface-raised px-3 py-3 text-sm file:me-4 file:rounded-md file:border-0 file:bg-hebbian-pink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-hebbian-cyan"
                    required
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`class_${index}_start_unit`}>
                    واحد فعلی
                  </FieldLabel>
                  <input
                    id={`class_${index}_start_unit`}
                    name={`class_${index}_start_unit`}
                    type="text"
                    value={classItem.currentUnit}
                    onChange={(event) => updateClass(classItem.id, "currentUnit", event)}
                    placeholder="مثلا Unit 3"
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
                    required
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`class_${index}_start_chapter`}>
                    فصل فعلی
                  </FieldLabel>
                  <input
                    id={`class_${index}_start_chapter`}
                    name={`class_${index}_start_chapter`}
                    type="text"
                    value={classItem.currentChapter}
                    onChange={(event) => updateClass(classItem.id, "currentChapter", event)}
                    placeholder="مثلا Chapter 2"
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
                    required
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`class_${index}_start_topic`}>
                    موضوع شروع
                  </FieldLabel>
                  <input
                    id={`class_${index}_start_topic`}
                    name={`class_${index}_start_topic`}
                    type="text"
                    value={classItem.currentTopic}
                    onChange={(event) => updateClass(classItem.id, "currentTopic", event)}
                    placeholder="مثلا Fractions and Decimals"
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
                    required
                  />
                </div>

                <div className="lg:col-span-3">
                  <FieldLabel htmlFor={`class_${index}_chapter_timeline`}>
                    محدودیت زمانی هر فصل یا بخش
                  </FieldLabel>
                  <textarea
                    id={`class_${index}_chapter_timeline`}
                    name={`class_${index}_chapter_timeline`}
                    rows={3}
                    value={classItem.chapterTimeline}
                    onChange={(event) => updateClass(classItem.id, "chapterTimeline", event)}
                    placeholder="مثلا Unit 3: دو جلسه، Unit 4: سه جلسه، مرور و آزمون: یک جلسه"
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2 outline-none focus:border-hebbian-pink focus:ring-2 focus:ring-hebbian-pink/20"
                    required
                  />
                </div>

                <AssessmentConfigurationPanel
                  index={index}
                  preferences={classItem.assessmentPreferences}
                  disabled={isSubmitting}
                  sessionLengthMinutes={
                    classItem.sessionLengthMinutes
                      ? Number(classItem.sessionLengthMinutes)
                      : null
                  }
                  onChange={(assessmentPreferences) =>
                    updateAssessmentPreferences(
                      classItem.id,
                      assessmentPreferences,
                    )
                  }
                />
              </div>
            </article>
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-hebbian-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={addClass}
            disabled={isWorkspaceMode}
            className="inline-flex items-center justify-center rounded-lg border border-hebbian-pink bg-hebbian-surface-raised px-5 py-3 text-sm font-bold text-hebbian-pink transition hover:bg-hebbian-surface"
          >
            + افزودن کلاس جدید
          </button>

          <button
            type="submit"
            disabled={
              isSubmitting ||
              classes.some(
                (classItem) =>
                  classItem.assessmentPreferences.includeEmbedded &&
                  Number(classItem.assessmentPreferences.durationMinutes) >
                    Number(classItem.sessionLengthMinutes || 0),
              )
            }
            className="inline-flex items-center justify-center rounded-lg bg-hebbian-pink px-5 py-3 text-sm font-bold text-white transition hover:bg-hebbian-cyan disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting
              ? "در حال تولید نقشه راه..."
              : "تولید نقشه راه و جلسه فعلی ↗"}
          </button>
        </div>
      </form>
      ) : null}

      {submitState.type !== "idle" ? (
        <div
          className={`mt-5 rounded-lg border px-4 py-3 text-sm ${
            submitState.type === "success"
              ? "border-hebbian-green/40 bg-hebbian-surface text-hebbian-green"
              : "border-hebbian-red/40 bg-red-50 text-red-800"
          }`}
          role="status"
        >
          {submitState.message}
        </div>
      ) : null}

      {generatedClasses.length > 0 ? (
        <section className="mt-6 space-y-5">
          {generatedClasses.map((classPlan) => {
            const sessions = roadmapWithState(classPlan);

            return (
              <article
                key={classPlan.classId}
                className="english-content rounded-lg border border-hebbian-line bg-hebbian-surface-raised p-5 shadow-sm"
                lang="en"
                dir="ltr"
              >
                <p className="text-sm font-semibold text-hebbian-cyan">
                  Class curriculum space: {classPlan.className}
                </p>
                <h3 className="mt-2 text-2xl font-bold text-hebbian-ink">
                  Class planning workspace
                </h3>
                <p className="mt-3 text-sm leading-6 text-hebbian-dim">
                  Starts from {classPlan.courseOverview.startingPoint.unit},{" "}
                  {classPlan.courseOverview.startingPoint.chapter}:{" "}
                  {classPlan.courseOverview.startingPoint.topic}
                </p>
                <p className="mt-2 text-sm leading-6 text-hebbian-dim">
                  {classPlan.courseOverview.remainingJourneySummary}
                </p>
                <p className="mt-2 text-sm leading-6 text-hebbian-dim">
                  Methodology: <span className="font-semibold text-hebbian-ink">{classPlan.methodologyLabel}</span>
                </p>

                <ProgressPanel classPlan={classPlan} />

                <ClassConnectionPanel
                  classPlan={classPlan}
                  onRefresh={refreshClassConnection}
                  onConnectionUpdate={updateClassConnection}
                />

                <AssessmentWorkspace
                  classId={classPlan.classId}
                  coach={classPlan.assessmentCoach}
                  history={classPlan.assessmentHistory}
                  onGenerated={(assessment, assessmentCoach) =>
                    handleAssessmentGenerated(
                      classPlan.classId,
                      assessment,
                      assessmentCoach,
                    )
                  }
                />

                <section className="lesson-reading-surface mt-5">
                  <p className="telemetry">VIEW A · LESSON PLAN</p>
                  <h4 className="lesson-reading-title mt-2">
                    Session {classPlan.currentSession.sessionNumber}:{" "}
                    {classPlan.currentSession.topic}
                  </h4>

                  <AssessmentDecisionSummary
                    decision={classPlan.currentSession.assessmentDecision}
                  />

                  <SessionOverviewTimeline
                    classId={classPlan.classId}
                    activities={classPlan.currentSession.activities}
                  />

                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    <LessonListBlock
                      title="Learning objectives"
                      items={classPlan.currentSession.learningObjectives}
                    />
                    <LessonListBlock
                      title="Success criteria"
                      items={classPlan.currentSession.successCriteria}
                    />
                    <LessonListBlock
                      title="Assessment methods"
                      items={classPlan.currentSession.assessmentMethods}
                    />
                    <LessonListBlock
                      title="Resources"
                      items={classPlan.currentSession.resources}
                    />
                  </div>

                  <div className="mt-5 grid gap-4 lg:grid-cols-2">
                    <LessonListBlock
                      title="Teacher instructions"
                      items={classPlan.currentSession.teacherInstructions}
                    />
                    <LessonListBlock
                      title="Student tasks"
                      items={classPlan.currentSession.studentTasks}
                    />
                  </div>

                  <div className="mt-5">
                    <h5 className="text-sm font-bold text-[#1f2937]">
                      Timing breakdown
                    </h5>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      {classPlan.currentSession.timingBreakdown.map((block, index) => (
                        <div
                          key={`${block.label}-${block.minutes}-${index}`}
                          className="lesson-subtle-block"
                        >
                          <p className="text-sm font-semibold text-[#1f2937]">
                            {block.label} · {block.minutes} min
                          </p>
                          <p className="mt-2 text-sm leading-6 text-[#4b5563]">
                            {block.purpose}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <p className="lesson-subtle-block mt-5 text-sm leading-6 text-[#4b5563]">
                    <span className="font-semibold text-[#1f2937]">Homework:</span>{" "}
                    {classPlan.currentSession.homework}
                  </p>
                </section>

                <SessionReviewForm
                  classPlan={classPlan}
                  isSubmitting={reviewingClassId === classPlan.classId}
                  onSubmit={handleReviewSubmit}
                />

                <details className="mt-5 border border-hebbian-line bg-hebbian-surface">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4">
                    <span>
                      <span className="telemetry block">VIEW D · ROADMAP</span>
                      <span className="mt-1 block text-lg font-bold text-hebbian-ink">
                        Future and locked sessions
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-hebbian-cyan">
                      Expand
                    </span>
                  </summary>
                  <div className="border-t border-hebbian-line p-4">
                    <div className="grid gap-3 md:grid-cols-2">
                      {sessions.map((session) => (
                        <article
                          key={`${classPlan.classId}-${session.sessionNumber}`}
                          className={`rounded-lg border p-4 ${statusClass(
                            session.status,
                            session.locked,
                          )}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold">
                                Session {session.sessionNumber}
                              </p>
                              <h5 className="mt-2 font-bold">{session.topic}</h5>
                            </div>
                            <span className="rounded-full bg-hebbian-canvas/70 px-3 py-1 text-xs font-bold">
                              {session.status === "COMPLETED" ? "✓ " : ""}
                              {session.locked ? "Locked" : statusLabel(session.status)}
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-semibold uppercase tracking-wide">
                            {session.unit} · {session.chapter}
                          </p>
                          <p className="mt-3 text-sm leading-6">{session.summary}</p>
                        </article>
                      ))}
                    </div>
                    <p className="mt-4 border-s-2 border-hebbian-violet ps-3 text-sm leading-6 text-hebbian-dim">
                      {classPlan.adaptationProtocol}
                    </p>
                  </div>
                </details>
              </article>
            );
          })}
        </section>
      ) : null}
        </>
      ) : null}
    </section>
  );
}
