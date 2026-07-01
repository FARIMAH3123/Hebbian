export const ASSESSMENT_FORMATS = [
  "ORAL_EVALUATION",
  "QUICK_QUIZ",
  "FORMATIVE_TASK",
  "SUMMATIVE",
] as const;

export type AssessmentFormat = (typeof ASSESSMENT_FORMATS)[number];

export const ASSESSMENT_KINDS = ["SESSION_QUIZ", "SUMMATIVE"] as const;
export type AssessmentKind = (typeof ASSESSMENT_KINDS)[number];

export const ASSESSMENT_DELIVERY_MODES = ["LIVE_CLASS", "HOMEWORK"] as const;
export type AssessmentDeliveryMode =
  (typeof ASSESSMENT_DELIVERY_MODES)[number];

export const ASSESSMENT_DURATIONS = [10, 15, 30, 60] as const;
export type AssessmentDurationMinutes = (typeof ASSESSMENT_DURATIONS)[number];

export const ACTIVITY_TYPES = [
  "LEARNING",
  "FORMATIVE_CHECKPOINT",
  "SPACED_REVIEW",
  "DEDICATED_ASSESSMENT",
  "SUMMATIVE_ASSESSMENT",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ASSESSMENT_PLACEMENTS = [
  "NONE",
  "EMBEDDED",
  "DEDICATED_SESSION",
] as const;
export type AssessmentPlacement = (typeof ASSESSMENT_PLACEMENTS)[number];

export type AssessmentPreferences = {
  includeEmbedded: boolean;
  format: AssessmentFormat;
  durationMinutes: AssessmentDurationMinutes;
};

export type AssessmentDecision = {
  placement: AssessmentPlacement;
  format: AssessmentFormat;
  durationMinutes: number;
  rationale: string;
};

export type AssessmentCoachState = {
  shouldRecommendSummative: boolean;
  completedConceptSessions: number;
  eligibleUnits: string[];
  recommendedUnits: string[];
};

export const EXAM_SKILLS = [
  "READING",
  "WRITING",
  "GRAMMAR",
  "VOCABULARY",
  "SPEAKING",
] as const;
export type ExamSkill = (typeof EXAM_SKILLS)[number];

export const EXAM_DIFFICULTIES = ["EASY", "BALANCED", "CHALLENGING"] as const;
export type ExamDifficulty = (typeof EXAM_DIFFICULTIES)[number];

export const EXAM_QUESTION_TYPES = [
  "MULTIPLE_CHOICE",
  "FILL_BLANK",
  "SHORT_ANSWER",
  "WRITING_ESSAY",
] as const;
export type ExamQuestionType = (typeof EXAM_QUESTION_TYPES)[number];

export type ExamQuestionCounts = Record<ExamQuestionType, number>;

export type ExamBlueprint = {
  classId: string;
  coveredUnits: string[];
  durationMinutes: AssessmentDurationMinutes;
  totalPoints: number;
  skills: ExamSkill[];
  difficulty: ExamDifficulty;
  questionCounts: ExamQuestionCounts;
  additionalInstructions: string;
};

export type SessionQuizBlueprint = {
  classId: string;
  sessionNumber?: number;
  topicFocus: string[];
  durationMinutes: AssessmentDurationMinutes;
  totalPoints: number;
  skills: ExamSkill[];
  difficulty: ExamDifficulty;
  questionCounts: ExamQuestionCounts;
  deliveryMode: AssessmentDeliveryMode;
  teacherStrategy: string;
  questionStyleNotes: string;
};

export type GeneratedExamQuestion = {
  id: string;
  prompt: string;
  points: number;
};

export type GeneratedExamSection = {
  title: string;
  questionType: ExamQuestionType;
  skill: ExamSkill;
  instructions: string;
  questions: GeneratedExamQuestion[];
};

export type GeneratedAnswer = {
  questionId: string;
  answer: string;
  scoringGuidance: string;
};

export type GeneratedRubricItem = {
  criterion: string;
  points: number;
  description: string;
};

export type StoredGeneratedAssessment = {
  id: string;
  classId: string;
  createdAt: string;
  status: "SCHEDULED";
  model: string;
  assessmentKind?: AssessmentKind;
  title: string;
  coveredUnits: string[];
  coveredSessionNumbers: number[];
  sourceSessionNumbers?: number[];
  teacherStrategy?: string;
  topicFocus?: string[];
  deliveryMode?: AssessmentDeliveryMode;
  questionStyleNotes?: string;
  durationMinutes: AssessmentDurationMinutes;
  totalPoints: number;
  skills: ExamSkill[];
  difficulty: ExamDifficulty;
  questionCounts: ExamQuestionCounts;
  studentInstructions: string[];
  sections: GeneratedExamSection[];
  answerKey: GeneratedAnswer[];
  rubric: GeneratedRubricItem[];
  teacherGuidance: string[];
};

export const DEFAULT_ASSESSMENT_PREFERENCES: AssessmentPreferences = {
  includeEmbedded: false,
  format: "QUICK_QUIZ",
  durationMinutes: 10,
};

export function isAssessmentFormat(value: unknown): value is AssessmentFormat {
  return ASSESSMENT_FORMATS.includes(value as AssessmentFormat);
}

export function isAssessmentKind(value: unknown): value is AssessmentKind {
  return ASSESSMENT_KINDS.includes(value as AssessmentKind);
}

export function isAssessmentDeliveryMode(
  value: unknown,
): value is AssessmentDeliveryMode {
  return ASSESSMENT_DELIVERY_MODES.includes(value as AssessmentDeliveryMode);
}

export function isAssessmentDuration(
  value: unknown,
): value is AssessmentDurationMinutes {
  return ASSESSMENT_DURATIONS.includes(Number(value) as AssessmentDurationMinutes);
}

export function isActivityType(value: unknown): value is ActivityType {
  return ACTIVITY_TYPES.includes(value as ActivityType);
}

export function isAssessmentPlacement(
  value: unknown,
): value is AssessmentPlacement {
  return ASSESSMENT_PLACEMENTS.includes(value as AssessmentPlacement);
}

export function isExamSkill(value: unknown): value is ExamSkill {
  return EXAM_SKILLS.includes(value as ExamSkill);
}

export function isExamDifficulty(value: unknown): value is ExamDifficulty {
  return EXAM_DIFFICULTIES.includes(value as ExamDifficulty);
}

export function isExamQuestionType(value: unknown): value is ExamQuestionType {
  return EXAM_QUESTION_TYPES.includes(value as ExamQuestionType);
}

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

export function normalizeAssessmentPreferences(
  value: unknown,
): AssessmentPreferences {
  const preferences = readObject(value);
  const duration = Number(preferences.durationMinutes);

  return {
    includeEmbedded: preferences.includeEmbedded === true,
    format: isAssessmentFormat(preferences.format)
      ? preferences.format
      : DEFAULT_ASSESSMENT_PREFERENCES.format,
    durationMinutes: isAssessmentDuration(duration)
      ? duration
      : DEFAULT_ASSESSMENT_PREFERENCES.durationMinutes,
  };
}

export function spacedReviewDurationForSession(sessionLengthMinutes: number) {
  return sessionLengthMinutes <= 45 ? 10 : 15;
}

export function buildAssessmentCoachState(
  roadmapSessions: Array<{
    sessionNumber: number;
    unit: string;
    status: string;
  }>,
  assessmentHistory: Array<{
    coveredSessionNumbers: number[];
  }>,
): AssessmentCoachState {
  const assessedSessionNumbers = new Set(
    assessmentHistory.flatMap((assessment) => assessment.coveredSessionNumbers),
  );
  const countsByUnit = new Map<string, number>();

  for (const session of roadmapSessions) {
    if (
      session.status !== "COMPLETED" ||
      !session.unit.trim() ||
      assessedSessionNumbers.has(session.sessionNumber)
    ) {
      continue;
    }

    countsByUnit.set(session.unit, (countsByUnit.get(session.unit) ?? 0) + 1);
  }

  const eligibleUnits = Array.from(
    new Set(
      roadmapSessions
        .filter((session) => session.status === "COMPLETED" && session.unit.trim())
        .map((session) => session.unit),
    ),
  );
  const recommendedUnits = Array.from(countsByUnit.entries())
    .filter(([, count]) => count >= 2)
    .map(([unit]) => unit);
  const completedConceptSessions = Math.max(0, ...countsByUnit.values());

  return {
    shouldRecommendSummative: recommendedUnits.length > 0,
    completedConceptSessions,
    eligibleUnits,
    recommendedUnits,
  };
}

export function validateSessionAssessmentTiming(
  activities: Array<{ timingMinutes: number; activityType: ActivityType }>,
  decision: AssessmentDecision,
  preferences: AssessmentPreferences,
  sessionLengthMinutes: number,
) {
  const totalMinutes = activities.reduce(
    (sum, activity) => sum + activity.timingMinutes,
    0,
  );

  if (totalMinutes > sessionLengthMinutes) {
    throw new Error(
      `Activity timing totals ${totalMinutes} minutes, exceeding the ${sessionLengthMinutes}-minute session.`,
    );
  }

  if (!preferences.includeEmbedded) {
    if (decision.placement !== "NONE" || decision.durationMinutes !== 0) {
      throw new Error("Assessment is disabled, but the plan contains assessment time.");
    }
    if (
      activities.some((activity) =>
        [
          "FORMATIVE_CHECKPOINT",
          "DEDICATED_ASSESSMENT",
          "SUMMATIVE_ASSESSMENT",
        ].includes(activity.activityType),
      )
    ) {
      throw new Error("Assessment is disabled, but assessment activities were added.");
    }
    return;
  }

  if (
    decision.format !== preferences.format ||
    decision.durationMinutes !== preferences.durationMinutes
  ) {
    throw new Error(
      `Assessment must preserve ${preferences.format} and exactly ${preferences.durationMinutes} minutes.`,
    );
  }

  const assessmentTypes: ActivityType[] =
    decision.placement === "DEDICATED_SESSION"
      ? ["DEDICATED_ASSESSMENT", "SUMMATIVE_ASSESSMENT"]
      : ["FORMATIVE_CHECKPOINT"];
  const assessmentActivities = activities
    .map((activity, index) => ({ ...activity, index }))
    .filter((activity) => assessmentTypes.includes(activity.activityType));
  const assessmentMinutes = assessmentActivities.reduce(
    (sum, activity) => sum + activity.timingMinutes,
    0,
  );

  if (assessmentMinutes !== preferences.durationMinutes) {
    throw new Error(
      `Assessment activities total ${assessmentMinutes} minutes; exactly ${preferences.durationMinutes} minutes were requested.`,
    );
  }

  if (decision.placement === "EMBEDDED") {
    if (assessmentActivities.length < 2) {
      throw new Error("Embedded assessment requires at least two distributed checkpoints.");
    }

    const finalIndex = activities.length - 1;
    if (assessmentActivities.every((activity) => activity.index === finalIndex)) {
      throw new Error("Embedded checkpoints cannot appear only at the end.");
    }
  }
}

export function validateSpacedReviewOpening(
  activities: Array<{ timingMinutes: number; activityType: ActivityType }>,
  requested: boolean,
  durationMinutes: number,
) {
  if (!requested) {
    return;
  }

  const firstActivity = activities[0];

  if (firstActivity?.activityType !== "SPACED_REVIEW") {
    throw new Error("The requested spaced review must be the first activity.");
  }

  if (firstActivity.timingMinutes !== durationMinutes) {
    throw new Error(
      `The opening spaced review must last exactly ${durationMinutes} minutes.`,
    );
  }
}
