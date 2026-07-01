import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { NextResponse, type NextRequest } from "next/server";

import {
  buildAssessmentCoachState,
  isActivityType,
  isAssessmentFormat,
  isAssessmentPlacement,
  spacedReviewDurationForSession,
  validateSessionAssessmentTiming,
  validateSpacedReviewOpening,
  type ActivityType,
  type AssessmentDecision,
} from "@/lib/teacher/assessment";
import {
  buildClassPerformanceSummary,
  createReviewId,
  readClassCurriculum,
  sanitizeStudentProfile,
  writeClassCurriculum,
  type ClassPerformanceSummary,
  type PublishedAssignment,
  type SafeStudentProfile,
  type SessionStatus,
  type StoredClassProgress,
  type StoredCurriculumClass,
  type StoredRoadmapSession,
  type StoredStudentAttempt,
  type StoredSessionReview,
} from "@/lib/teacher/curriculum-store";
import {
  buildMethodologyPrompt,
  getTeacherMethodology,
  type TeacherMethodologyId,
  type TeacherSubject,
} from "@/lib/teacher/pedagogy";
import { logActivityEventSafe } from "@/lib/reporting/activity-log";

export const runtime = "nodejs";

const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
const fallbackModels = ["gemini-2.5-flash", "gemini-flash-latest"];
const modelCandidates = Array.from(new Set([primaryModel, ...fallbackModels]));
const maxRepairInputCharacters = 50000;

type CurriculumPosition = {
  unit: string;
  chapter: string;
  topic: string;
};

type CourseRoadmapItem = {
  sessionNumber: number;
  unit: string;
  chapter: string;
  topic: string;
  summary: string;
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

type AdaptiveLessonPlan = {
  courseOverview: {
    className: string;
    startingPoint: CurriculumPosition;
    remainingJourneySummary: string;
  };
  roadmap: CourseRoadmapItem[];
  currentSession: DetailedSessionPlan;
  adaptationProtocol: string;
};

type NextSessionGeneration = {
  updatedRoadmap: CourseRoadmapItem[];
  currentSession: DetailedSessionPlan;
  progressUpdate: {
    currentUnit: string;
    currentChapter: string;
    currentTopic: string;
    adaptationSummary: string;
  };
};

type ClientClassPlan = AdaptiveLessonPlan & {
  classId: string;
  className: string;
  classJoinCode: string;
  classPublicName: string;
  subject: TeacherSubject;
  methodologyId: TeacherMethodologyId;
  methodologyLabel: string;
  storagePath: string;
  progress: StoredClassProgress;
  roadmapSessions: StoredRoadmapSession[];
  assessmentPreferences: StoredCurriculumClass["assessmentPreferences"];
  assessmentHistory: StoredCurriculumClass["assessmentHistory"];
  assessmentCoach: ReturnType<typeof buildAssessmentCoachState>;
  studentProfiles: SafeStudentProfile[];
  publishedAssignments: PublishedAssignment[];
  studentAttempts: StoredStudentAttempt[];
  classPerformanceSummary: ClassPerformanceSummary;
};

const stringListSchema: Schema = {
  type: Type.ARRAY,
  minItems: "1",
  items: { type: Type.STRING },
};

const roadmapItemSchema: Schema = {
  type: Type.OBJECT,
  required: ["sessionNumber", "unit", "chapter", "topic", "summary"],
  propertyOrdering: ["sessionNumber", "unit", "chapter", "topic", "summary"],
  properties: {
    sessionNumber: { type: Type.INTEGER },
    unit: { type: Type.STRING },
    chapter: { type: Type.STRING },
    topic: { type: Type.STRING },
    summary: { type: Type.STRING },
  },
};

const detailedSessionSchema: Schema = {
  type: Type.OBJECT,
  required: [
    "sessionNumber",
    "topic",
    "learningObjectives",
    "successCriteria",
    "activities",
    "teacherInstructions",
    "studentTasks",
    "timingBreakdown",
    "assessmentMethods",
    "homework",
    "resources",
    "assessmentDecision",
  ],
  propertyOrdering: [
    "sessionNumber",
    "topic",
    "learningObjectives",
    "successCriteria",
    "activities",
    "teacherInstructions",
    "studentTasks",
    "timingBreakdown",
    "assessmentMethods",
    "homework",
    "resources",
    "assessmentDecision",
  ],
  properties: {
    sessionNumber: { type: Type.INTEGER },
    topic: { type: Type.STRING },
    learningObjectives: stringListSchema,
    successCriteria: stringListSchema,
    activities: {
      type: Type.ARRAY,
      minItems: "1",
      items: {
        type: Type.OBJECT,
        required: [
          "name",
          "timingMinutes",
          "teacherInstructions",
          "studentTasks",
          "neuroscienceRationale",
          "pdfDocumentIndex",
          "pdfPageReference",
          "activityType",
          "timelineSummary",
        ],
        propertyOrdering: [
          "name",
          "timingMinutes",
          "teacherInstructions",
          "studentTasks",
          "neuroscienceRationale",
          "pdfDocumentIndex",
          "pdfPageReference",
          "activityType",
          "timelineSummary",
        ],
        properties: {
          name: { type: Type.STRING },
          timingMinutes: { type: Type.INTEGER },
          teacherInstructions: { type: Type.STRING },
          studentTasks: { type: Type.STRING },
          neuroscienceRationale: { type: Type.STRING },
          pdfDocumentIndex: { type: Type.INTEGER },
          pdfPageReference: { type: Type.INTEGER },
          activityType: {
            type: Type.STRING,
            enum: [
              "LEARNING",
              "FORMATIVE_CHECKPOINT",
              "SPACED_REVIEW",
              "DEDICATED_ASSESSMENT",
              "SUMMATIVE_ASSESSMENT",
            ],
          },
          timelineSummary: { type: Type.STRING },
        },
      },
    },
    teacherInstructions: stringListSchema,
    studentTasks: stringListSchema,
    timingBreakdown: {
      type: Type.ARRAY,
      minItems: "1",
      items: {
        type: Type.OBJECT,
        required: ["label", "minutes", "purpose"],
        propertyOrdering: ["label", "minutes", "purpose"],
        properties: {
          label: { type: Type.STRING },
          minutes: { type: Type.INTEGER },
          purpose: { type: Type.STRING },
        },
      },
    },
    assessmentMethods: stringListSchema,
    homework: { type: Type.STRING },
    resources: stringListSchema,
    assessmentDecision: {
      type: Type.OBJECT,
      required: ["placement", "format", "durationMinutes", "rationale"],
      propertyOrdering: [
        "placement",
        "format",
        "durationMinutes",
        "rationale",
      ],
      properties: {
        placement: {
          type: Type.STRING,
          enum: ["NONE", "EMBEDDED", "DEDICATED_SESSION"],
        },
        format: {
          type: Type.STRING,
          enum: [
            "ORAL_EVALUATION",
            "QUICK_QUIZ",
            "FORMATIVE_TASK",
            "SUMMATIVE",
          ],
        },
        durationMinutes: { type: Type.INTEGER },
        rationale: { type: Type.STRING },
      },
    },
  },
};

const nextSessionSchema: Schema = {
  type: Type.OBJECT,
  required: ["updatedRoadmap", "currentSession", "progressUpdate"],
  propertyOrdering: ["updatedRoadmap", "currentSession", "progressUpdate"],
  properties: {
    updatedRoadmap: {
      type: Type.ARRAY,
      minItems: "1",
      items: roadmapItemSchema,
    },
    currentSession: detailedSessionSchema,
    progressUpdate: {
      type: Type.OBJECT,
      required: [
        "currentUnit",
        "currentChapter",
        "currentTopic",
        "adaptationSummary",
      ],
      propertyOrdering: [
        "currentUnit",
        "currentChapter",
        "currentTopic",
        "adaptationSummary",
      ],
      properties: {
        currentUnit: { type: Type.STRING },
        currentChapter: { type: Type.STRING },
        currentTopic: { type: Type.STRING },
        adaptationSummary: { type: Type.STRING },
      },
    },
  },
};

class JsonPlanParseError extends Error {
  constructor(
    message: string,
    readonly rawPreview: string,
  ) {
    super(message);
    this.name = "JsonPlanParseError";
  }
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function readBoolean(value: unknown) {
  return value === true || value === "true" || value === "on";
}

function normalizeProgressPercent(value: unknown) {
  const numericValue =
    typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);

  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  return Math.min(Math.max(Math.round(numericValue), 0), 100);
}

function readPacing(value: unknown): StoredSessionReview["pacing"] {
  return value === "SHORTER" || value === "LONGER" ? value : "EXPECTED";
}

function unwrapJson(text: string) {
  return text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
}

function createPreview(text: string) {
  const trimmed = text.trim();

  if (trimmed.length <= 1200) {
    return trimmed;
  }

  return `${trimmed.slice(0, 800)}\n...\n${trimmed.slice(-400)}`;
}

function extractFirstJsonObject(text: string) {
  const unwrapped = unwrapJson(text);
  const start = unwrapped.indexOf("{");

  if (start === -1) {
    throw new JsonPlanParseError(
      "Gemini response did not contain a JSON object.",
      createPreview(text),
    );
  }

  let depth = 0;
  let inString = false;
  let isEscaped = false;

  for (let index = start; index < unwrapped.length; index += 1) {
    const character = unwrapped[index];

    if (isEscaped) {
      isEscaped = false;
      continue;
    }

    if (character === "\\") {
      isEscaped = true;
      continue;
    }

    if (character === "\"") {
      inString = !inString;
      continue;
    }

    if (inString) {
      continue;
    }

    if (character === "{") {
      depth += 1;
    }

    if (character === "}") {
      depth -= 1;

      if (depth === 0) {
        return unwrapped.slice(start, index + 1);
      }
    }
  }

  return unwrapped.slice(start);
}

function parseJsonObject(text: string) {
  const candidate = extractFirstJsonObject(text);

  try {
    return JSON.parse(candidate) as unknown;
  } catch (error) {
    throw new JsonPlanParseError(
      `Gemini returned malformed JSON: ${getErrorMessage(error)}`,
      createPreview(candidate),
    );
  }
}

function toStringArray(value: unknown, fallback: string[]) {
  if (Array.isArray(value)) {
    const strings = value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);

    return strings.length > 0 ? strings : fallback;
  }

  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }

  return fallback;
}

function toPositiveNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

function toNonNegativeInteger(value: unknown, fallback = 0) {
  const parsed = typeof value === "number" ? value : Number(value);

  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : fallback;
}

function parseRoadmap(value: unknown, nextSessionNumber: number) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item, index) => {
    const session = readObject(item);

    return {
      sessionNumber: nextSessionNumber + index,
      unit: readString(session.unit),
      chapter: readString(session.chapter),
      topic: readString(session.topic, `Session ${nextSessionNumber + index}`),
      summary: readString(session.summary, "Session summary unavailable."),
    } satisfies CourseRoadmapItem;
  });
}

function parseActivities(value: unknown): SessionActivity[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item, index) => {
    const activity = readObject(item);

    return {
      name: readString(activity.name, `Activity ${index + 1}`),
      timingMinutes: toPositiveNumber(activity.timingMinutes, 10),
      teacherInstructions: readString(
        activity.teacherInstructions,
        "Teacher instructions unavailable.",
      ),
      studentTasks: readString(activity.studentTasks, "Student tasks unavailable."),
      neuroscienceRationale: readString(
        activity.neuroscienceRationale,
        "Neuroscience rationale unavailable.",
      ),
      pdfDocumentIndex: toNonNegativeInteger(activity.pdfDocumentIndex),
      pdfPageReference: toNonNegativeInteger(activity.pdfPageReference),
      activityType: isActivityType(activity.activityType)
        ? activity.activityType
        : "LEARNING",
      timelineSummary: readString(
        activity.timelineSummary,
        readString(activity.name, `Activity ${index + 1}`),
      ),
    };
  });
}

function parseAssessmentDecision(
  value: unknown,
  record: StoredCurriculumClass,
): AssessmentDecision {
  const decision = readObject(value);
  const preferences = record.assessmentPreferences;

  if (!preferences.includeEmbedded) {
    return {
      placement: "NONE",
      format: preferences.format,
      durationMinutes: 0,
      rationale: "The teacher disabled assessment for this session.",
    };
  }

  return {
    placement: isAssessmentPlacement(decision.placement)
      ? decision.placement
      : "EMBEDDED",
    format: isAssessmentFormat(decision.format)
      ? decision.format
      : preferences.format,
    durationMinutes: toNonNegativeInteger(decision.durationMinutes),
    rationale: readString(
      decision.rationale,
      "Assessment placement selected from the teacher's constraints.",
    ),
  };
}

function parseTimingBlocks(value: unknown): TimingBlock[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item, index) => {
    const block = readObject(item);

    return {
      label: readString(block.label, `Block ${index + 1}`),
      minutes: toPositiveNumber(block.minutes, 5),
      purpose: readString(block.purpose, "Timing purpose unavailable."),
    };
  });
}

function parseDetailedSession(
  value: unknown,
  nextSessionNumber: number,
  record: StoredCurriculumClass,
  validateAssessment = false,
): DetailedSessionPlan {
  const session = readObject(value);
  const parsedSession = {
    sessionNumber: nextSessionNumber,
    topic: readString(session.topic, "Upcoming session"),
    learningObjectives: toStringArray(session.learningObjectives, [
      "Learning objectives unavailable.",
    ]),
    successCriteria: toStringArray(session.successCriteria, [
      "Success criteria unavailable.",
    ]),
    activities: parseActivities(session.activities),
    teacherInstructions: toStringArray(session.teacherInstructions, [
      "Teacher instructions unavailable.",
    ]),
    studentTasks: toStringArray(session.studentTasks, [
      "Student tasks unavailable.",
    ]),
    timingBreakdown: parseTimingBlocks(session.timingBreakdown),
    assessmentMethods: toStringArray(session.assessmentMethods, [
      "Assessment method unavailable.",
    ]),
    homework: readString(session.homework, "Homework unavailable."),
    resources: toStringArray(session.resources, ["Textbook PDF"]),
    assessmentDecision: parseAssessmentDecision(
      session.assessmentDecision,
      record,
    ),
  } satisfies DetailedSessionPlan;

  if (validateAssessment) {
    validateSessionAssessmentTiming(
      parsedSession.activities,
      parsedSession.assessmentDecision,
      record.assessmentPreferences,
      record.sessionLengthMinutes,
    );
  }

  return parsedSession;
}

function parseNextSessionGeneration(
  text: string,
  nextSessionNumber: number,
  record: StoredCurriculumClass,
  review: StoredSessionReview,
): NextSessionGeneration {
  const root = readObject(parseJsonObject(text));
  const progressUpdate = readObject(root.progressUpdate);
  const updatedRoadmap = parseRoadmap(root.updatedRoadmap, nextSessionNumber);

  if (updatedRoadmap.length === 0) {
    throw new Error("Gemini did not return a usable updated roadmap.");
  }

  const generation = {
    updatedRoadmap,
    currentSession: parseDetailedSession(
      root.currentSession,
      nextSessionNumber,
      record,
      true,
    ),
    progressUpdate: {
      currentUnit: readString(
        progressUpdate.currentUnit,
        updatedRoadmap[0]?.unit ?? "",
      ),
      currentChapter: readString(
        progressUpdate.currentChapter,
        updatedRoadmap[0]?.chapter ?? "",
      ),
      currentTopic: readString(
        progressUpdate.currentTopic,
        updatedRoadmap[0]?.topic ?? "",
      ),
      adaptationSummary: readString(
        progressUpdate.adaptationSummary,
        "Next session regenerated from teacher feedback.",
      ),
    },
  } satisfies NextSessionGeneration;

  validateSpacedReviewOpening(
    generation.currentSession.activities,
    review.startNextWithSpacedReview,
    review.spacedReviewDurationMinutes,
  );

  return generation;
}

function parseSessionReviewPayload(body: unknown): StoredSessionReview {
  const payload = readObject(body);
  const classId = readString(payload.classId);
  const sessionNumber = Number.parseInt(String(payload.sessionNumber ?? ""), 10);

  if (!classId) {
    throw new Error("Class id is required.");
  }

  if (!Number.isInteger(sessionNumber) || sessionNumber < 1) {
    throw new Error("Valid session number is required.");
  }

  return {
    id: createReviewId(),
    classId,
    sessionNumber,
    wasCompleted: readBoolean(payload.wasCompleted),
    coveredText: readString(payload.coveredText),
    notCompletedText: readString(payload.notCompletedText),
    progressPercent: normalizeProgressPercent(payload.progressPercent),
    struggledConcepts: readString(payload.struggledConcepts),
    skippedActivities: readString(payload.skippedActivities),
    pacing: readPacing(payload.pacing),
    teacherNotes: readString(payload.teacherNotes),
    startNextWithSpacedReview: readBoolean(
      payload.startNextWithSpacedReview,
    ),
    spacedReviewDurationMinutes: 0,
    createdAt: new Date().toISOString(),
  };
}

function readLatestPlan(record: StoredCurriculumClass): AdaptiveLessonPlan {
  const latestPlan = readObject(record.latestAdaptivePlan);
  const courseOverview = readObject(latestPlan.courseOverview);
  const startingPoint = readObject(courseOverview.startingPoint);

  return {
    courseOverview: {
      className: readString(courseOverview.className, record.className),
      startingPoint: {
        unit: readString(startingPoint.unit, record.curriculumPosition.unit),
        chapter: readString(
          startingPoint.chapter,
          record.curriculumPosition.chapter,
        ),
        topic: readString(startingPoint.topic, record.curriculumPosition.topic),
      },
      remainingJourneySummary: readString(
        courseOverview.remainingJourneySummary,
        "Remaining journey summary unavailable.",
      ),
    },
    roadmap: record.roadmapSessions.map((session) => ({
      sessionNumber: session.sessionNumber,
      unit: session.unit,
      chapter: session.chapter,
      topic: session.topic,
      summary: session.summary,
    })),
    currentSession: parseDetailedSession(
      readObject(latestPlan.currentSession),
      record.progress.activeSessionNumber,
      record,
    ),
    adaptationProtocol: readString(
      latestPlan.adaptationProtocol,
      "Submit a session review before generating the next detailed session.",
    ),
  };
}

function buildClientClassPlan(record: StoredCurriculumClass): ClientClassPlan {
  const latestPlan = readLatestPlan(record);

  return {
    classId: record.id,
    className: record.className,
    classJoinCode: record.classJoinCode,
    classPublicName: record.classPublicName ?? record.className,
    subject: record.subject,
    methodologyId: record.methodologyId,
    methodologyLabel: getTeacherMethodology(record.methodologyId).label,
    storagePath: `.hoopoe-data\\classes\\${record.id}\\curriculum.json`,
    progress: record.progress,
    roadmapSessions: record.roadmapSessions,
    assessmentPreferences: record.assessmentPreferences,
    assessmentHistory: record.assessmentHistory,
    assessmentCoach: buildAssessmentCoachState(
      record.roadmapSessions,
      record.assessmentHistory,
    ),
    studentProfiles: record.studentProfiles.map(sanitizeStudentProfile),
    publishedAssignments: record.publishedAssignments,
    studentAttempts: record.studentAttempts,
    classPerformanceSummary: buildClassPerformanceSummary(record),
    ...latestPlan,
  };
}

function updateProgressFromRoadmap(record: StoredCurriculumClass) {
  const completedCount = record.roadmapSessions.filter(
    (session) => session.status === "COMPLETED",
  ).length;
  const currentSession =
    record.roadmapSessions.find((session) => session.isCurrent) ??
    record.roadmapSessions.find((session) => session.status !== "COMPLETED") ??
    record.roadmapSessions.at(-1);
  const sessionsRemaining = Math.max(record.roadmapSessions.length - completedCount, 0);

  record.progress = {
    ...record.progress,
    currentUnit: currentSession?.unit ?? record.progress.currentUnit,
    currentChapter: currentSession?.chapter ?? record.progress.currentChapter,
    currentTopic: currentSession?.topic ?? record.progress.currentTopic,
    activeSessionNumber:
      currentSession?.sessionNumber ?? record.progress.activeSessionNumber,
    activeSessionStatus:
      currentSession?.status ?? record.progress.activeSessionStatus,
    sessionsCompleted: completedCount,
    sessionsRemaining,
    curriculumCompletionPercent:
      record.roadmapSessions.length > 0
        ? Math.round((completedCount / record.roadmapSessions.length) * 100)
        : 100,
    updatedAt: new Date().toISOString(),
  };
}

function statusForRemainingSession(index: number): {
  status: SessionStatus;
  locked: boolean;
  isCurrent: boolean;
} {
  return index === 0
    ? { status: "IN_PROGRESS", locked: false, isCurrent: true }
    : { status: "NOT_STARTED", locked: true, isCurrent: false };
}

function createAdaptivePrompt(
  record: StoredCurriculumClass,
  review: StoredSessionReview,
  nextSessionNumber: number,
) {
  const latestPlan = readLatestPlan(record);
  const activeRoadmapSession = record.roadmapSessions.find(
    (session) => session.sessionNumber === review.sessionNumber,
  );
  const methodology = getTeacherMethodology(record.methodologyId);

  return `
You are an expert educational neuroscientist and adaptive curriculum planner.

Generate the next detailed session from actual classroom reality, not from the original prediction.
The response language must be English.

Hard rules:
- Never blindly follow the old roadmap.
- Use the teacher's feedback as the source of truth.
- If anything was not completed, the next session must start with that remaining content before moving forward.
- If students struggled, include retrieval, worked examples, interleaving, and low-stakes checks before new content.
- Preserve completed-session history.
- Return only valid JSON matching the schema.
- Keep future sessions as summarized roadmap items only.
- Only the next session gets full detail.
- Keep roadmap summaries under 22 words.
- Preserve the selected methodology: ${methodology.label}.
- Keep its required phase names visible in activity names and timing labels.
- Adapt content and pacing from feedback without silently switching to a generic template.
- Preserve a prior activity's verified pdfDocumentIndex and pdfPageReference when unfinished textbook work carries into the next session.
- This adaptive request does not reattach the PDFs. Never invent a page number; set both page-reference fields to 0 when the source page cannot be verified from the stored plan.
- Give every activity an activityType and a timelineSummary under 16 words.
- Assessment preference: ${JSON.stringify(record.assessmentPreferences)}.
- If assessment is disabled, return assessmentDecision placement NONE and durationMinutes 0 with no assessment activities.
- If assessment is enabled, keep the exact requested format and duration. Choose EMBEDDED or DEDICATED_SESSION based on curriculum reality.
- EMBEDDED placement requires at least two FORMATIVE_CHECKPOINT activities distributed after major concepts, totaling exactly ${record.assessmentPreferences.durationMinutes} minutes and not only at the end.
- DEDICATED_SESSION placement uses DEDICATED_ASSESSMENT for non-summative formats or SUMMATIVE_ASSESSMENT for summative format, totaling exactly ${record.assessmentPreferences.durationMinutes} minutes.
- All activities together must fit within ${record.sessionLengthMinutes} minutes.
${review.startNextWithSpacedReview ? `- The first activity MUST be a SPACED_REVIEW lasting exactly ${review.spacedReviewDurationMinutes} minutes. It must retrieve and reteach the specific weaknesses and unfinished content in this review before any new topic.` : "- Do not add a SPACED_REVIEW opening unless classroom evidence independently requires retrieval practice."}

Class:
${JSON.stringify(
  {
    className: record.className,
    students: record.students,
    proficiencyLevel: record.proficiencyLevel,
    sessionLengthMinutes: record.sessionLengthMinutes,
    chapterTimeline: record.chapterTimeline,
    progress: record.progress,
    anonymizedStudentPerformance: buildClassPerformanceSummary(record),
  },
  null,
  2,
)}

Student performance rule:
- Use anonymizedStudentPerformance only as aggregate classroom evidence.
- Do not mention, infer, or request individual student identities.

Reviewed session:
${JSON.stringify(
  {
    plannedRoadmapItem: activeRoadmapSession,
    plannedDetailedSession: latestPlan.currentSession,
  },
  null,
  2,
)}

Teacher review:
${JSON.stringify(review, null, 2)}

Remaining roadmap before adaptation:
${JSON.stringify(
  record.roadmapSessions.filter(
    (session) =>
      session.status !== "COMPLETED" &&
      session.sessionNumber >= nextSessionNumber,
  ),
  null,
  2,
)}

Generate session ${nextSessionNumber} as the next actionable session.
`;
}

async function requestNextSession(
  ai: GoogleGenAI,
  model: string,
  promptString: string,
  systemInstruction: string,
) {
  return ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [{ text: promptString }],
      },
    ],
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: nextSessionSchema,
      temperature: 0.2,
      maxOutputTokens: 14000,
    },
  });
}

async function repairMalformedNextSessionJson(
  ai: GoogleGenAI,
  model: string,
  malformedText: string,
  parseMessage: string,
  systemInstruction: string,
) {
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Repair this malformed JSON into one valid object that matches the response schema. Return only JSON. Parse error: ${parseMessage}\n\n${malformedText.slice(0, maxRepairInputCharacters)}`,
          },
        ],
      },
    ],
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: nextSessionSchema,
      temperature: 0,
      maxOutputTokens: 12000,
    },
  });

  if (!response.text) {
    throw new Error("Gemini returned an empty response while repairing JSON.");
  }

  return response.text;
}

async function parseOrRepairNextSession(
  ai: GoogleGenAI,
  model: string,
  responseText: string,
  nextSessionNumber: number,
  systemInstruction: string,
  record: StoredCurriculumClass,
  review: StoredSessionReview,
) {
  try {
    return parseNextSessionGeneration(
      responseText,
      nextSessionNumber,
      record,
      review,
    );
  } catch (error) {
    const repairedText = await repairMalformedNextSessionJson(
      ai,
      model,
      responseText,
      getErrorMessage(error),
      systemInstruction,
    );
    return parseNextSessionGeneration(
      repairedText,
      nextSessionNumber,
      record,
      review,
    );
  }
}

async function generateNextSessionFromReview(
  record: StoredCurriculumClass,
  review: StoredSessionReview,
  nextSessionNumber: number,
) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const promptString = createAdaptivePrompt(record, review, nextSessionNumber);
  const systemInstruction = buildMethodologyPrompt(record.methodologyId);
  const errors: string[] = [];

  for (const model of modelCandidates) {
    try {
      const response = await requestNextSession(
        ai,
        model,
        promptString,
        systemInstruction,
      );

      if (!response.text) {
        throw new Error("Gemini returned an empty response.");
      }

      return {
        model,
        generation: await parseOrRepairNextSession(
          ai,
          model,
          response.text,
          nextSessionNumber,
          systemInstruction,
          record,
          review,
        ),
      };
    } catch (error) {
      errors.push(`${model}: ${getErrorMessage(error)}`);
    }
  }

  throw new Error(
    `Could not generate the next adaptive session. Last errors: ${errors.join(" | ")}`,
  );
}

function applyIncompleteReview(
  record: StoredCurriculumClass,
  review: StoredSessionReview,
) {
  record.roadmapSessions = record.roadmapSessions.map((session) =>
    session.sessionNumber === review.sessionNumber
      ? {
          ...session,
          status: "NEEDS_REVIEW",
          locked: false,
          isCurrent: true,
        }
      : session,
  );
  updateProgressFromRoadmap(record);
}

function completeReviewedSession(
  record: StoredCurriculumClass,
  review: StoredSessionReview,
) {
  const latestPlan = readLatestPlan(record);
  record.progress.learningObjectivesCompleted = Array.from(
    new Set([
      ...record.progress.learningObjectivesCompleted,
      ...latestPlan.currentSession.learningObjectives,
    ]),
  );
  record.roadmapSessions = record.roadmapSessions.map((session) =>
    session.sessionNumber === review.sessionNumber
      ? {
          ...session,
          status: "COMPLETED",
          locked: false,
          isCurrent: false,
          completedAt: review.createdAt,
        }
      : { ...session, isCurrent: false },
  );
}

function applyGeneratedNextSession(
  record: StoredCurriculumClass,
  review: StoredSessionReview,
  generation: NextSessionGeneration,
  model: string,
) {
  const completedSessions = record.roadmapSessions.filter(
    (session) => session.status === "COMPLETED",
  );
  const remainingSessions = generation.updatedRoadmap.map((session, index) => ({
    ...session,
    ...statusForRemainingSession(index),
    generatedFromReviewId: review.id,
  }));
  const updatedRoadmapSessions = [...completedSessions, ...remainingSessions].sort(
    (a, b) => a.sessionNumber - b.sessionNumber,
  );
  const previousPlan = readLatestPlan(record);
  const updatedPlan: AdaptiveLessonPlan = {
    courseOverview: {
      ...previousPlan.courseOverview,
      remainingJourneySummary: generation.progressUpdate.adaptationSummary,
    },
    roadmap: updatedRoadmapSessions.map((session) => ({
      sessionNumber: session.sessionNumber,
      unit: session.unit,
      chapter: session.chapter,
      topic: session.topic,
      summary: session.summary,
    })),
    currentSession: generation.currentSession,
    adaptationProtocol:
      "After this session, submit another teacher review before unlocking the next detailed plan.",
  };

  record.roadmapSessions = updatedRoadmapSessions;
  record.latestAdaptivePlan = updatedPlan;
  record.generatedLessonPlans = [...record.generatedLessonPlans, updatedPlan];
  record.regenerationHistory = [
    ...record.regenerationHistory,
    {
      id: createReviewId(),
      reviewId: review.id,
      createdAt: new Date().toISOString(),
      model,
      inputSummary: `Adapted after session ${review.sessionNumber} review.`,
      outputSummary: generation.progressUpdate.adaptationSummary,
    },
  ];
  updateProgressFromRoadmap(record);
  record.progress.currentUnit = generation.progressUpdate.currentUnit;
  record.progress.currentChapter = generation.progressUpdate.currentChapter;
  record.progress.currentTopic = generation.progressUpdate.currentTopic;
}

export async function POST(request: NextRequest) {
  try {
    const review = parseSessionReviewPayload(await request.json());
    const record = await readClassCurriculum(review.classId);

    review.spacedReviewDurationMinutes = review.startNextWithSpacedReview
      ? spacedReviewDurationForSession(record.sessionLengthMinutes)
      : 0;

    if (review.sessionNumber !== record.progress.activeSessionNumber) {
      throw new Error(
        `Only the current active session can be reviewed. Active session is ${record.progress.activeSessionNumber}.`,
      );
    }

    record.sessionHistory = [...record.sessionHistory, review];
    record.teacherFeedbackHistory = [...record.teacherFeedbackHistory, review];

    if (!review.wasCompleted) {
      applyIncompleteReview(record, review);
      await writeClassCurriculum(record);
      await logActivityEventSafe({
        actorRole: "Teacher",
        actorId: record.teacherSessionId,
        actorDisplayName: record.teacherDisplayName,
        teacherSessionId: record.teacherSessionId,
        classId: record.id,
        className: record.className,
        eventType: "SESSION_REVIEW_SAVED",
        eventLabel: "Session review saved",
        summary: `Session ${review.sessionNumber} review saved without completion.`,
        metadata: {
          wasCompleted: false,
          pacing: review.pacing,
          startNextWithSpacedReview: review.startNextWithSpacedReview,
        },
        performance: {
          progressPercent: review.progressPercent,
          sessionsCompleted: record.progress.sessionsCompleted,
          curriculumCompletionPercent: record.progress.curriculumCompletionPercent,
        },
      });

      return NextResponse.json({
        success: true,
        message:
          "Review saved. The session remains active until it is marked complete.",
        generatedNextSession: false,
        classPlan: buildClientClassPlan(record),
      });
    }

    completeReviewedSession(record, review);
    updateProgressFromRoadmap(record);

    const nextSession = record.roadmapSessions.find(
      (session) => session.status !== "COMPLETED",
    );

    if (!nextSession) {
      record.progress.activeSessionStatus = "COMPLETED";
      record.progress.sessionsRemaining = 0;
      record.progress.curriculumCompletionPercent = 100;
      record.progress.updatedAt = new Date().toISOString();
      await writeClassCurriculum(record);
      await logActivityEventSafe({
        actorRole: "Teacher",
        actorId: record.teacherSessionId,
        actorDisplayName: record.teacherDisplayName,
        teacherSessionId: record.teacherSessionId,
        classId: record.id,
        className: record.className,
        eventType: "COURSE_COMPLETED",
        eventLabel: "Course roadmap completed",
        summary: `Session ${review.sessionNumber} completed and the roadmap is complete.`,
        metadata: {
          wasCompleted: true,
          pacing: review.pacing,
          startNextWithSpacedReview: review.startNextWithSpacedReview,
        },
        performance: {
          progressPercent: review.progressPercent,
          sessionsCompleted: record.progress.sessionsCompleted,
          curriculumCompletionPercent: record.progress.curriculumCompletionPercent,
        },
      });

      return NextResponse.json({
        success: true,
        message: "Session review saved. The course roadmap is complete.",
        generatedNextSession: false,
        classPlan: buildClientClassPlan(record),
      });
    }

    const { generation, model } = await generateNextSessionFromReview(
      record,
      review,
      nextSession.sessionNumber,
    );
    applyGeneratedNextSession(record, review, generation, model);
    await writeClassCurriculum(record);
    await logActivityEventSafe({
      actorRole: "Teacher",
      actorId: record.teacherSessionId,
      actorDisplayName: record.teacherDisplayName,
      teacherSessionId: record.teacherSessionId,
      classId: record.id,
      className: record.className,
      eventType: "ADAPTIVE_NEXT_SESSION_GENERATED",
      eventLabel: "Adaptive next session generated",
      summary: `Session ${review.sessionNumber} completed and next adaptive session generated.`,
      metadata: {
        model,
        pacing: review.pacing,
        startNextWithSpacedReview: review.startNextWithSpacedReview,
        spacedReviewDurationMinutes: review.spacedReviewDurationMinutes,
      },
      performance: {
        progressPercent: review.progressPercent,
        sessionsCompleted: record.progress.sessionsCompleted,
        curriculumCompletionPercent: record.progress.curriculumCompletionPercent,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Review saved. The next adaptive session is ready.",
      generatedNextSession: true,
      classPlan: buildClientClassPlan(record),
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
        debug: {
          primaryModel,
          fallbackModels,
          errorName: error instanceof Error ? error.name : "UnknownError",
        },
      },
      { status: 500 },
    );
  }
}
