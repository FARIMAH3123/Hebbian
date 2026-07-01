"use client";

import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";

import { TextbookPagePreview } from "@/components/teacher/TextbookPagePreview";
import {
  ASSESSMENT_DURATIONS,
  type ActivityType,
  type AssessmentCoachState,
  type AssessmentDecision,
  type AssessmentDeliveryMode,
  type AssessmentDurationMinutes,
  type AssessmentFormat,
  type AssessmentPreferences,
  type ExamDifficulty,
  type ExamQuestionCounts,
  type ExamSkill,
  type StoredGeneratedAssessment,
} from "@/lib/teacher/assessment";

const assessmentFormats: Array<{ value: AssessmentFormat; label: string }> = [
  { value: "ORAL_EVALUATION", label: "ارزیابی شفاهی" },
  { value: "QUICK_QUIZ", label: "آزمون کوتاه" },
  { value: "FORMATIVE_TASK", label: "تکلیف تکوینی" },
  { value: "SUMMATIVE", label: "ارزیابی پایانی واحد" },
];

const skillOptions: Array<{ value: ExamSkill; label: string }> = [
  { value: "READING", label: "Reading" },
  { value: "WRITING", label: "Writing" },
  { value: "GRAMMAR", label: "Grammar" },
  { value: "VOCABULARY", label: "Vocabulary" },
  { value: "SPEAKING", label: "Speaking" },
];

const questionTypeLabels: Array<{
  key: keyof ExamQuestionCounts;
  label: string;
}> = [
  { key: "MULTIPLE_CHOICE", label: "چندگزینه‌ای" },
  { key: "FILL_BLANK", label: "جای خالی" },
  { key: "SHORT_ANSWER", label: "پاسخ کوتاه" },
  { key: "WRITING_ESSAY", label: "نوشتاری / تشریحی" },
];

type BrainstormTopic = {
  topic: string;
  objective: string;
  rationale: string;
  suggestedQuestionStyles: string[];
};

type QuizBrainstorm = {
  suggestedTopics: BrainstormTopic[];
  weakSkillTargets: string[];
  recommendedQuestionStyles: string[];
  rationale: string;
};

type QuizContext = {
  session: {
    sessionNumber: number;
    unit: string;
    chapter: string;
    topic: string;
    learningObjectives: string[];
    successCriteria: string[];
    assessmentMethods: string[];
    activities: Array<{
      name: string;
      timingMinutes: number;
      timelineSummary: string;
      activityType: string;
    }>;
  };
  classPerformanceSummary: {
    weakObjectives: string[];
    averageScore: number;
    completedAttempts: number;
  };
};

export function AssessmentConfigurationPanel({
  index,
  preferences,
  onChange,
  disabled,
  sessionLengthMinutes,
}: {
  index: number;
  preferences: AssessmentPreferences;
  onChange: (preferences: AssessmentPreferences) => void;
  disabled?: boolean;
  sessionLengthMinutes: number | null;
}) {
  const exceedsSession =
    preferences.includeEmbedded &&
    sessionLengthMinutes !== null &&
    preferences.durationMinutes > sessionLengthMinutes;
  const recommendation =
    preferences.format === "SUMMATIVE"
      ? "ارزیابی پایانی پس از ثبت سابقه تدریس واحدهای کامل‌شده ساخته می‌شود."
      : "برای واحد در حال تدریس، هبیان ارزیابی‌های کوتاه و توزیع‌شده را پیشنهاد می‌کند.";

  return (
    <section
      className="assessment-config-panel lg:col-span-3"
      aria-labelledby={`assessment_config_${index}`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="telemetry" dir="ltr">ASSESSMENT CONFIG</p>
          <h4 id={`assessment_config_${index}`} className="mt-2 text-base font-bold text-hebbian-ink">
            تنظیم ارزیابی در جریان جلسه
          </h4>
          <p className="mt-2 text-sm leading-6 text-hebbian-dim">
            مشخص کنید ارزیابی چگونه و با چه بودجه زمانی در طرح جلسه قرار بگیرد.
          </p>
        </div>
        <label className="assessment-toggle">
          <span>{preferences.includeEmbedded ? "بله" : "خیر"}</span>
          <input
            name={`class_${index}_assessment_enabled`}
            type="checkbox"
            value="true"
            checked={preferences.includeEmbedded}
            disabled={disabled}
            onChange={(event) =>
              onChange({
                ...preferences,
                includeEmbedded: event.target.checked,
              })
            }
          />
          <span className="assessment-toggle__track" aria-hidden="true">
            <span className="assessment-toggle__thumb" />
          </span>
        </label>
      </div>

      {preferences.includeEmbedded ? (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-semibold text-hebbian-ink">
            قالب ارزیابی
            <select
              name={`class_${index}_assessment_format`}
              value={preferences.format}
              disabled={disabled}
              onChange={(event) =>
                onChange({
                  ...preferences,
                  format: event.target.value as AssessmentFormat,
                })
              }
              className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
            >
              {assessmentFormats.map((format) => (
                <option key={format.value} value={format.value}>
                  {format.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold text-hebbian-ink">
            بودجه زمانی دقیق
            <select
              name={`class_${index}_assessment_duration`}
              value={preferences.durationMinutes}
              disabled={disabled}
              onChange={(event) =>
                onChange({
                  ...preferences,
                  durationMinutes: Number(event.target.value) as AssessmentDurationMinutes,
                })
              }
              className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
            >
              {ASSESSMENT_DURATIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 60 ? "۱ ساعت" : `${minutes} دقیقه`}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <>
          <input
            name={`class_${index}_assessment_format`}
            type="hidden"
            value={preferences.format}
          />
          <input
            name={`class_${index}_assessment_duration`}
            type="hidden"
            value={preferences.durationMinutes}
          />
        </>
      )}

      <p className="assessment-recommendation mt-4">
        <strong>{exceedsSession ? "نیاز به اصلاح:" : "پیشنهاد هبیان:"}</strong>{" "}
        {exceedsSession
          ? `بودجه ${preferences.durationMinutes} دقیقه‌ای در جلسه ${sessionLengthMinutes} دقیقه‌ای جا نمی‌شود. زمان کوتاه‌تری انتخاب کنید یا بعداً آزمون مستقل بسازید.`
          : recommendation}
      </p>
    </section>
  );
}

type TimelineActivity = {
  name: string;
  timingMinutes: number;
  timelineSummary: string;
  activityType: ActivityType;
  teacherInstructions: string;
  studentTasks: string;
  neuroscienceRationale: string;
  pdfDocumentIndex: number;
  pdfPageReference: number;
};

export function SessionOverviewTimeline({
  classId,
  activities,
}: {
  classId: string;
  activities: TimelineActivity[];
}) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastTriggerRef = useRef<HTMLButtonElement>(null);
  const timelineTitleId = `session_timeline_title_${classId}`;
  const dialogTitleId = `activity_step_dialog_title_${classId}`;
  const selectedActivity =
    selectedIndex === null ? null : activities[selectedIndex] ?? null;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (selectedActivity && !dialog.open) {
      dialog.showModal();
    } else if (!selectedActivity && dialog.open) {
      dialog.close();
    }
  }, [selectedActivity]);

  function closeDialog() {
    if (dialogRef.current?.open) {
      dialogRef.current.close();
    }
    setSelectedIndex(null);
    window.requestAnimationFrame(() => lastTriggerRef.current?.focus());
  }

  return (
    <section className="session-timeline" aria-labelledby={timelineTitleId}>
      <div className="session-timeline__heading">
        <p className="telemetry">SESSION OVERVIEW</p>
        <h5 id={timelineTitleId}>Form and flow at a glance</h5>
      </div>
      <ol className="session-timeline__list">
        {activities.map((activity, index) => (
          <li
            key={`${activity.name}-${activity.timingMinutes}-${index}`}
            className="session-timeline__item"
            data-activity-type={activity.activityType}
          >
            <button
              type="button"
              className="session-timeline__trigger"
              aria-haspopup="dialog"
              aria-label={`Open details for step ${index + 1}: ${activity.name}`}
              onClick={(event) => {
                lastTriggerRef.current = event.currentTarget;
                setSelectedIndex(index);
              }}
            >
              <span className="session-timeline__node" aria-hidden="true">
                {index + 1}
              </span>
              <span className="session-timeline__card">
                <span className="session-timeline__time">
                  {activity.timingMinutes} min
                </span>
                <strong>{activity.name}</strong>
                <span className="session-timeline__summary">
                  {activity.timelineSummary}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <dialog
        ref={dialogRef}
        className="activity-step-dialog"
        aria-labelledby={dialogTitleId}
        onCancel={(event) => {
          event.preventDefault();
          closeDialog();
        }}
        onClose={() => setSelectedIndex(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeDialog();
          }
        }}
      >
        {selectedActivity ? (
          <div className="activity-step-dialog__panel">
            <div className="activity-step-dialog__header">
              <div>
                <p className="telemetry">STEP {String(selectedIndex! + 1).padStart(2, "0")}</p>
                <h3 id={dialogTitleId}>{selectedActivity.name}</h3>
                <div className="activity-step-dialog__meta">
                  <span>{selectedActivity.timingMinutes} min</span>
                  <span>{selectedActivity.activityType.replaceAll("_", " ")}</span>
                </div>
              </div>
              <button
                type="button"
                className="activity-step-dialog__close"
                onClick={closeDialog}
                aria-label="Close activity details"
                title="Close"
              >
                ×
              </button>
            </div>

            <div className="activity-step-dialog__layout">
              <div className="activity-step-dialog__content">
                <section>
                  <h4>Activity</h4>
                  <p>{selectedActivity.timelineSummary}</p>
                </section>
                <section>
                  <h4>Teacher role</h4>
                  <p>{selectedActivity.teacherInstructions}</p>
                </section>
                <section>
                  <h4>Student role</h4>
                  <p>{selectedActivity.studentTasks}</p>
                </section>
                <section className="activity-step-dialog__rationale">
                  <h4>Why it works</h4>
                  <p>{selectedActivity.neuroscienceRationale}</p>
                </section>
              </div>
              <TextbookPagePreview
                key={`${classId}-${selectedActivity.pdfDocumentIndex}-${selectedActivity.pdfPageReference}`}
                classId={classId}
                documentIndex={selectedActivity.pdfDocumentIndex}
                pageReference={selectedActivity.pdfPageReference}
              />
            </div>
          </div>
        ) : null}
      </dialog>
    </section>
  );
}

function ExamPackage({ assessment }: { assessment: StoredGeneratedAssessment }) {
  const kindLabel =
    assessment.assessmentKind === "SESSION_QUIZ"
      ? "SESSION QUIZ"
      : "SCHEDULED SUMMATIVE ASSESSMENT";

  return (
    <article className="exam-package english-content" lang="en" dir="ltr">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="telemetry">{kindLabel}</p>
          <h5 className="mt-2 text-xl font-bold">{assessment.title}</h5>
          <p className="mt-2 text-sm text-[#4b5563]">
            {assessment.coveredUnits.join(", ")} · {assessment.durationMinutes} min · {assessment.totalPoints} points
          </p>
        </div>
        <span className="exam-package__status">Scheduled</span>
      </div>

      <div className="mt-5 space-y-5">
        {assessment.sections.map((section) => (
          <section key={`${section.title}-${section.questionType}`}>
            <h6 className="font-bold text-[#1f2937]">{section.title}</h6>
            <p className="mt-1 text-sm text-[#4b5563]">{section.instructions}</p>
            <ol className="mt-3 space-y-3">
              {section.questions.map((question) => (
                <li key={question.id} className="exam-question">
                  <span>{question.id}</span>
                  <p>{question.prompt}</p>
                  <strong>{question.points} pts</strong>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      <details className="exam-answer-key mt-5">
        <summary>Answer key and scoring guidance</summary>
        <div className="mt-3 space-y-3">
          {assessment.answerKey.map((answer) => (
            <div key={answer.questionId}>
              <strong>{answer.questionId}: {answer.answer}</strong>
              <p>{answer.scoringGuidance}</p>
            </div>
          ))}
        </div>
      </details>
    </article>
  );
}

function SessionQuizAssembler({
  classId,
  onGenerated,
}: {
  classId: string;
  onGenerated: (
    assessment: StoredGeneratedAssessment,
    nextCoach: AssessmentCoachState,
  ) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isBrainstorming, setIsBrainstorming] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [context, setContext] = useState<QuizContext | null>(null);
  const [brainstorm, setBrainstorm] = useState<QuizBrainstorm | null>(null);
  const [topicFocus, setTopicFocus] = useState<string[]>([]);
  const [manualTopic, setManualTopic] = useState("");
  const [skills, setSkills] = useState<ExamSkill[]>(["GRAMMAR", "VOCABULARY"]);
  const [durationMinutes, setDurationMinutes] =
    useState<AssessmentDurationMinutes>(10);
  const [difficulty, setDifficulty] = useState<ExamDifficulty>("BALANCED");
  const [deliveryMode, setDeliveryMode] =
    useState<AssessmentDeliveryMode>("HOMEWORK");
  const [questionCounts, setQuestionCounts] = useState<ExamQuestionCounts>({
    MULTIPLE_CHOICE: 4,
    FILL_BLANK: 3,
    SHORT_ANSWER: 1,
    WRITING_ESSAY: 0,
  });

  function toggleSkill(skill: ExamSkill) {
    setSkills((current) =>
      current.includes(skill)
        ? current.filter((item) => item !== skill)
        : [...current, skill],
    );
  }

  function toggleTopic(topic: string) {
    setTopicFocus((current) =>
      current.includes(topic)
        ? current.filter((item) => item !== topic)
        : [...current, topic],
    );
  }

  function addManualTopic() {
    const nextTopic = manualTopic.trim();

    if (!nextTopic) {
      return;
    }

    setTopicFocus((current) =>
      current.includes(nextTopic) ? current : [...current, nextTopic],
    );
    setManualTopic("");
  }

  async function brainstormTopics() {
    setMessage("");
    setIsBrainstorming(true);

    try {
      const response = await fetch("/api/teacher/assessments/brainstorm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId }),
      });
      const data = (await response.json()) as {
        message?: string;
        context?: QuizContext;
        brainstorm?: QuizBrainstorm;
      };

      if (!response.ok || !data.brainstorm || !data.context) {
        throw new Error(data.message ?? "Brainstorm could not be generated.");
      }

      setContext(data.context);
      setBrainstorm(data.brainstorm);
      setTopicFocus(
        data.brainstorm.suggestedTopics
          .slice(0, 3)
          .map((topic) => topic.topic),
      );
      setMessage("پیشنهادهای هوش مصنوعی برای موضوعات آزمون آماده شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsBrainstorming(false);
    }
  }

  async function generateQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsGenerating(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/teacher/assessments/generate-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId,
          sessionNumber: context?.session.sessionNumber,
          topicFocus,
          durationMinutes,
          totalPoints: Number(formData.get("totalPoints")),
          skills,
          difficulty,
          questionCounts,
          deliveryMode,
          teacherStrategy: formData.get("teacherStrategy"),
          questionStyleNotes: formData.get("questionStyleNotes"),
        }),
      });
      const data = (await response.json()) as {
        message?: string;
        assessment?: StoredGeneratedAssessment;
        assessmentCoach?: AssessmentCoachState;
      };

      if (!response.ok || !data.assessment || !data.assessmentCoach) {
        throw new Error(data.message ?? "Quiz could not be generated.");
      }

      onGenerated(data.assessment, data.assessmentCoach);
      setMessage("آزمون جلسه‌ای ساخته شد و در پیش‌نمایش ارزیابی‌ها قرار گرفت.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <section className="rounded-lg border border-hebbian-cyan/30 bg-hebbian-surface p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="telemetry" dir="ltr">SESSION QUIZ ASSEMBLER</p>
          <h4 className="mt-2 text-lg font-black text-hebbian-ink">
            ساخت آزمون جلسه‌ای با هوش مصنوعی
          </h4>
          <p className="mt-2 text-sm leading-7 text-hebbian-dim">
            از برنامه جلسه، هدف‌های یادگیری و عملکرد کلاس استفاده کنید تا با
            کمک هوش مصنوعی یک آزمون کوتاه و قابل انتشار بسازید.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen((current) => !current)}
          className="rounded-lg border border-hebbian-cyan px-4 py-2 text-sm font-bold text-hebbian-cyan"
        >
          {isOpen ? "بستن سازنده آزمون جلسه‌ای" : "باز کردن سازنده آزمون"}
        </button>
      </div>

      {isOpen ? (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => void brainstormTopics()}
            disabled={isBrainstorming}
            className="rounded-lg bg-hebbian-cyan px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {isBrainstorming ? "در حال ایده‌پردازی..." : "ایده‌پردازی موضوعات با AI"}
          </button>

          {context ? (
            <article className="mt-4 rounded-lg border border-hebbian-line bg-hebbian-canvas p-4 english-content" lang="en" dir="ltr">
              <p className="telemetry">SESSION CONTEXT</p>
              <h5 className="mt-2 font-bold text-hebbian-ink">
                Session {context.session.sessionNumber}: {context.session.topic}
              </h5>
              <p className="mt-2 text-sm text-hebbian-dim">
                {context.session.unit} · {context.session.chapter} · class average {context.classPerformanceSummary.averageScore}%
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {context.session.learningObjectives.map((objective) => (
                  <span key={objective} className="rounded-full border border-hebbian-line px-3 py-1 text-xs text-hebbian-dim">
                    {objective}
                  </span>
                ))}
              </div>
            </article>
          ) : null}

          {brainstorm ? (
            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_0.75fr]">
              <article className="rounded-lg border border-hebbian-line bg-hebbian-surface-raised p-4">
                <h5 className="font-bold text-hebbian-ink">موضوعات پیشنهادی</h5>
                <div className="mt-3 space-y-3">
                  {brainstorm.suggestedTopics.map((item) => (
                    <button
                      key={item.topic}
                      type="button"
                      onClick={() => toggleTopic(item.topic)}
                      className={`block w-full rounded-lg border px-3 py-3 text-start text-sm ${
                        topicFocus.includes(item.topic)
                          ? "border-hebbian-cyan bg-hebbian-canvas text-hebbian-cyan"
                          : "border-hebbian-line bg-hebbian-surface text-hebbian-dim"
                      }`}
                    >
                      <strong className="block text-hebbian-ink" dir="ltr">
                        {item.topic}
                      </strong>
                      <span className="mt-1 block" dir="ltr">
                        {item.objective}
                      </span>
                    </button>
                  ))}
                </div>
              </article>

              <article className="rounded-lg border border-hebbian-line bg-hebbian-surface-raised p-4">
                <h5 className="font-bold text-hebbian-ink">راهنمای AI</h5>
                <p className="mt-2 text-sm leading-7 text-hebbian-dim">
                  {brainstorm.rationale}
                </p>
                {brainstorm.weakSkillTargets.length > 0 ? (
                  <p className="mt-3 text-sm text-hebbian-yellow" dir="ltr">
                    Weak targets: {brainstorm.weakSkillTargets.join(", ")}
                  </p>
                ) : null}
                {brainstorm.recommendedQuestionStyles.length > 0 ? (
                  <p className="mt-3 text-sm text-hebbian-cyan" dir="ltr">
                    Styles: {brainstorm.recommendedQuestionStyles.join(", ")}
                  </p>
                ) : null}
              </article>
            </div>
          ) : null}

          <form className="exam-builder mt-4" onSubmit={generateQuiz}>
            <div className="grid gap-4 md:grid-cols-3">
              <label className="text-sm font-semibold text-hebbian-ink">
                زمان آزمون
                <select
                  value={durationMinutes}
                  onChange={(event) =>
                    setDurationMinutes(
                      Number(event.target.value) as AssessmentDurationMinutes,
                    )
                  }
                  className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
                >
                  {ASSESSMENT_DURATIONS.map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes} دقیقه
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold text-hebbian-ink">
                سطح دشواری
                <select
                  value={difficulty}
                  onChange={(event) =>
                    setDifficulty(event.target.value as ExamDifficulty)
                  }
                  className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
                >
                  <option value="EASY">آسان</option>
                  <option value="BALANCED">متعادل</option>
                  <option value="CHALLENGING">چالشی</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-hebbian-ink">
                محل اجرا
                <select
                  value={deliveryMode}
                  onChange={(event) =>
                    setDeliveryMode(event.target.value as AssessmentDeliveryMode)
                  }
                  className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
                >
                  <option value="LIVE_CLASS">Live Class</option>
                  <option value="HOMEWORK">Homework</option>
                </select>
              </label>
            </div>

            <div className="mt-4">
              <h5 className="font-bold text-hebbian-ink">مهارت‌های هدف</h5>
              <div className="mt-3 flex flex-wrap gap-2">
                {skillOptions.map((skill) => (
                  <label key={skill.value} className="exam-choice">
                    <input
                      type="checkbox"
                      checked={skills.includes(skill.value)}
                      onChange={() => toggleSkill(skill.value)}
                    />
                    <span dir="ltr">{skill.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {questionTypeLabels.map((type) => (
                <label key={type.key} className="text-sm font-semibold text-hebbian-ink">
                  {type.label}
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={questionCounts[type.key]}
                    onChange={(event) =>
                      setQuestionCounts((current) => ({
                        ...current,
                        [type.key]: Number(event.target.value),
                      }))
                    }
                    className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
                  />
                </label>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {topicFocus.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => toggleTopic(topic)}
                  className="rounded-full border border-hebbian-cyan px-3 py-1 text-xs text-hebbian-cyan"
                  dir="ltr"
                >
                  {topic} ×
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                value={manualTopic}
                onChange={(event) => setManualTopic(event.target.value)}
                placeholder="Add a topic, e.g. present perfect questions"
                className="min-w-0 flex-1 rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
                dir="ltr"
              />
              <button
                type="button"
                onClick={addManualTopic}
                className="rounded-lg border border-hebbian-line px-4 py-2 text-sm font-bold text-hebbian-dim"
              >
                افزودن موضوع
              </button>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="text-sm font-semibold text-hebbian-ink">
                نمره کل
                <input
                  name="totalPoints"
                  type="number"
                  min={1}
                  max={500}
                  defaultValue={10}
                  className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
                  required
                />
              </label>
              <label className="text-sm font-semibold text-hebbian-ink">
                سبک سوال‌ها
                <input
                  name="questionStyleNotes"
                  placeholder="e.g. communicative, scenario-based, no trick questions"
                  className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
                  dir="ltr"
                />
              </label>
            </div>

            <label className="mt-4 block text-sm font-semibold text-hebbian-ink">
              استراتژی معلم برای ارزیابی
              <textarea
                name="teacherStrategy"
                rows={3}
                placeholder="مثلا: اول تشخیص ضعف گرامر، بعد دو سوال کاربردی برای مکالمه"
                className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
              />
            </label>

            <button
              type="submit"
              disabled={
                isGenerating || topicFocus.length === 0 || skills.length === 0
              }
              className="mt-4 rounded-lg bg-hebbian-pink px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {isGenerating ? "در حال ساخت آزمون..." : "تولید آزمون جلسه‌ای"}
            </button>
          </form>

          {message ? (
            <p className="mt-3 text-sm text-hebbian-cyan" role="status">
              {message}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function AssessmentWorkspace({
  classId,
  coach,
  history,
  onGenerated,
}: {
  classId: string;
  coach: AssessmentCoachState;
  history: StoredGeneratedAssessment[];
  onGenerated: (
    assessment: StoredGeneratedAssessment,
    nextCoach: AssessmentCoachState,
  ) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [skills, setSkills] = useState<ExamSkill[]>(["READING", "GRAMMAR"]);
  const [durationMinutes, setDurationMinutes] = useState<AssessmentDurationMinutes>(30);
  const [difficulty, setDifficulty] = useState<ExamDifficulty>("BALANCED");
  const [questionCounts, setQuestionCounts] = useState<ExamQuestionCounts>({
    MULTIPLE_CHOICE: 5,
    FILL_BLANK: 3,
    SHORT_ANSWER: 2,
    WRITING_ESSAY: 1,
  });

  function toggleUnit(unit: string) {
    setSelectedUnits((current) =>
      current.includes(unit)
        ? current.filter((item) => item !== unit)
        : [...current, unit],
    );
  }

  function toggleSkill(skill: ExamSkill) {
    setSkills((current) =>
      current.includes(skill)
        ? current.filter((item) => item !== skill)
        : [...current, skill],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/teacher/assessments/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId,
          coveredUnits: selectedUnits,
          durationMinutes,
          totalPoints: Number(formData.get("totalPoints")),
          skills,
          difficulty,
          questionCounts,
          additionalInstructions: formData.get("additionalInstructions"),
        }),
      });
      const data = (await response.json()) as {
        message?: string;
        assessment?: StoredGeneratedAssessment;
        assessmentCoach?: AssessmentCoachState;
      };

      if (!response.ok || !data.assessment || !data.assessmentCoach) {
        throw new Error(data.message ?? "ساخت آزمون با خطا روبه‌رو شد.");
      }

      onGenerated(data.assessment, data.assessmentCoach);
      setMessage("آزمون بر اساس جلسات اجراشده ساخته و زمان‌بندی شد.");
      setIsOpen(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="assessment-workspace" dir="rtl" lang="fa">
      <SessionQuizAssembler classId={classId} onGenerated={onGenerated} />

      <div className="mt-5 rounded-lg border border-hebbian-line bg-hebbian-surface p-4">
        <p className="telemetry" dir="ltr">SUMMATIVE EXAM BUILDER</p>
        <h4 className="mt-2 text-lg font-black text-hebbian-ink">
          ساخت ارزیابی پایانی واحد
        </h4>
        <p className="mt-2 text-sm leading-7 text-hebbian-dim">
          این بخش برای آزمون‌های بزرگ‌تر بر اساس واحدهای کامل‌شده است؛ آزمون
          جلسه‌ای از ابزار بالایی ساخته می‌شود.
        </p>
      </div>

      {coach.shouldRecommendSummative ? (
        <div className="cognitive-coach-alert" role="status">
          <span className="cognitive-coach-alert__mark" aria-hidden="true">i</span>
          <div>
            <p className="telemetry" dir="ltr">HEBBIAN COGNITIVE COACH</p>
            <h4 className="mt-2 font-bold text-hebbian-ink">پیشنهاد هوشمند ارزیابی پایانی</h4>
            <p className="mt-2 text-sm leading-7 text-hebbian-dim">
              شما {coach.completedConceptSessions} جلسه مفهومی را تکمیل کرده‌اید. برای تثبیت بلندمدت، هبیان پیشنهاد می‌کند جلسه بعد را به ارزیابی پایانی دقیق اختصاص دهید.
            </p>
          </div>
        </div>
      ) : null}

      {coach.eligibleUnits.length > 0 ? (
        <button
          type="button"
          onClick={() => setIsOpen((current) => !current)}
          className="mt-4 inline-flex items-center justify-center rounded-lg border border-hebbian-cyan px-4 py-2 text-sm font-bold text-hebbian-cyan"
        >
          {isOpen ? "بستن سازنده آزمون" : "ساخت ارزیابی پایانی"}
        </button>
      ) : null}

      {isOpen ? (
        <form className="exam-builder mt-4" onSubmit={handleSubmit}>
          <div>
            <h5 className="font-bold text-hebbian-ink">واحدهای کامل‌شده</h5>
            <div className="mt-3 flex flex-wrap gap-2">
              {coach.eligibleUnits.map((unit) => (
                <label key={unit} className="exam-choice">
                  <input
                    type="checkbox"
                    checked={selectedUnits.includes(unit)}
                    onChange={() => toggleUnit(unit)}
                  />
                  <span dir="ltr">{unit}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <label className="text-sm font-semibold text-hebbian-ink">
              زمان آزمون
              <select
                value={durationMinutes}
                onChange={(event) => setDurationMinutes(Number(event.target.value) as AssessmentDurationMinutes)}
                className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
              >
                {ASSESSMENT_DURATIONS.map((minutes) => (
                  <option key={minutes} value={minutes}>{minutes} دقیقه</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold text-hebbian-ink">
              سطح دشواری
              <select
                value={difficulty}
                onChange={(event) => setDifficulty(event.target.value as ExamDifficulty)}
                className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
              >
                <option value="EASY">آسان</option>
                <option value="BALANCED">متعادل</option>
                <option value="CHALLENGING">چالش‌برانگیز</option>
              </select>
            </label>
            <label className="text-sm font-semibold text-hebbian-ink">
              نمره کل
              <input
                name="totalPoints"
                type="number"
                min={1}
                max={500}
                defaultValue={20}
                className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
                required
              />
            </label>
          </div>

          <div className="mt-4">
            <h5 className="font-bold text-hebbian-ink">مهارت‌های هدف</h5>
            <div className="mt-3 flex flex-wrap gap-2">
              {skillOptions.map((skill) => (
                <label key={skill.value} className="exam-choice">
                  <input
                    type="checkbox"
                    checked={skills.includes(skill.value)}
                    onChange={() => toggleSkill(skill.value)}
                  />
                  <span dir="ltr">{skill.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {questionTypeLabels.map((type) => (
              <label key={type.key} className="text-sm font-semibold text-hebbian-ink">
                {type.label}
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={questionCounts[type.key]}
                  onChange={(event) =>
                    setQuestionCounts((current) => ({
                      ...current,
                      [type.key]: Number(event.target.value),
                    }))
                  }
                  className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
                />
              </label>
            ))}
          </div>

          <label className="mt-4 block text-sm font-semibold text-hebbian-ink">
            دستور تکمیلی معلم
            <textarea
              name="additionalInstructions"
              rows={3}
              className="mt-2 w-full rounded-lg border border-hebbian-line bg-hebbian-surface-raised px-3 py-2"
            />
          </label>

          <button
            type="submit"
            disabled={isSubmitting || selectedUnits.length === 0 || skills.length === 0}
            className="mt-4 rounded-lg bg-hebbian-pink px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {isSubmitting ? "در حال تحلیل جلسات و ساخت آزمون..." : "تولید بسته کامل آزمون"}
          </button>
        </form>
      ) : null}

      {message ? <p className="mt-3 text-sm text-hebbian-cyan" role="status">{message}</p> : null}

      {history.length > 0 ? (
        <div className="mt-5 space-y-4">
          {history.map((assessment) => (
            <ExamPackage key={assessment.id} assessment={assessment} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function AssessmentDecisionSummary({
  decision,
}: {
  decision: AssessmentDecision;
}) {
  if (decision.placement === "NONE") {
    return null;
  }

  return (
    <p className="assessment-decision-summary">
      <strong>{decision.format.replaceAll("_", " ")}</strong>
      <span>{decision.durationMinutes} min · {decision.placement.replaceAll("_", " ")}</span>
      <span>{decision.rationale}</span>
    </p>
  );
}
