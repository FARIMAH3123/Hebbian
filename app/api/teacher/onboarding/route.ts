import {
  createPartFromUri,
  GoogleGenAI,
  Type,
  type Part,
  type Schema,
} from "@google/genai";
import { NextResponse, type NextRequest } from "next/server";

import {
  buildAssessmentCoachState,
  isActivityType,
  isAssessmentDuration,
  isAssessmentFormat,
  isAssessmentPlacement,
  validateSessionAssessmentTiming,
  type ActivityType,
  type AssessmentDecision,
  type AssessmentPreferences,
  type StoredGeneratedAssessment,
} from "@/lib/teacher/assessment";
import {
  createClassStorageId,
  createInitialProgress,
  createInitialRoadmapSessions,
  findClassByJoinCode,
  normalizeClassJoinCode,
  persistClassCurriculum,
  readClassCurriculum,
  sanitizeStudentProfile,
  type ClassPerformanceSummary,
  type PublishedAssignment,
  type SafeStudentProfile,
  type StoredClassProgress,
  type StoredCurriculumClass,
  type StoredStudentAttempt,
  type StoredRoadmapSession,
} from "@/lib/teacher/curriculum-store";
import {
  ACTIVE_TEACHER_SUBJECT,
  DEFAULT_TEACHER_METHODOLOGY_ID,
  SUBJECT_COMING_SOON_MESSAGE,
  buildMethodologyPrompt,
  getTeacherMethodology,
  isTeacherMethodologyId,
  isTeacherSubject,
  type TeacherMethodologyId,
  type TeacherSubject,
} from "@/lib/teacher/pedagogy";
import { logActivityEventSafe } from "@/lib/reporting/activity-log";

export const runtime = "nodejs";

const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
const fallbackModels = ["gemini-2.5-flash", "gemini-flash-latest"];
const modelCandidates = Array.from(new Set([primaryModel, ...fallbackModels]));
const retiredModel = "gemini-1.5-flash";
const maxGeminiPdfBytes = 50 * 1024 * 1024;
const maxInlinePdfBytes = 15 * 1024 * 1024;
const fileProcessingPollMs = 2000;
const fileProcessingMaxAttempts = 30;
const maxRepairInputCharacters = 50000;

type CurriculumPosition = {
  unit: string;
  chapter: string;
  topic: string;
};

type ParsedClass = {
  index: number;
  storageId: string;
  teacherDisplayName: string;
  teacherAffiliation: string;
  teacherOrganizationName: string;
  teacherSessionId: string;
  className: string;
  classJoinCode: string;
  subject: TeacherSubject;
  methodologyId: TeacherMethodologyId;
  students: number;
  proficiencyLevel: string;
  sessionLengthMinutes: number;
  totalSessions: number;
  chapterTimeline: string;
  assessmentPreferences: AssessmentPreferences;
  curriculumPosition: CurriculumPosition;
  textbookPdfs: File[];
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

type GeneratedClassPlan = AdaptiveLessonPlan & {
  classId: string;
  className: string;
  classJoinCode: string;
  classPublicName: string;
  subject: TeacherSubject;
  methodologyId: TeacherMethodologyId;
  methodologyLabel: string;
  model: string;
  inputMethod: "inlineData" | "filesApi";
  uploadedPdfCount: number;
  storagePath: string;
  progress: StoredClassProgress;
  roadmapSessions: StoredRoadmapSession[];
  assessmentPreferences: AssessmentPreferences;
  assessmentHistory: StoredGeneratedAssessment[];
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

const adaptivePlanSchema: Schema = {
  type: Type.OBJECT,
  required: ["courseOverview", "roadmap", "currentSession", "adaptationProtocol"],
  propertyOrdering: [
    "courseOverview",
    "roadmap",
    "currentSession",
    "adaptationProtocol",
  ],
  properties: {
    courseOverview: {
      type: Type.OBJECT,
      required: ["className", "startingPoint", "remainingJourneySummary"],
      propertyOrdering: [
        "className",
        "startingPoint",
        "remainingJourneySummary",
      ],
      properties: {
        className: { type: Type.STRING },
        startingPoint: {
          type: Type.OBJECT,
          required: ["unit", "chapter", "topic"],
          propertyOrdering: ["unit", "chapter", "topic"],
          properties: {
            unit: { type: Type.STRING },
            chapter: { type: Type.STRING },
            topic: { type: Type.STRING },
          },
        },
        remainingJourneySummary: { type: Type.STRING },
      },
    },
    roadmap: {
      type: Type.ARRAY,
      minItems: "1",
      items: {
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
      },
    },
    currentSession: {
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
    },
    adaptationProtocol: { type: Type.STRING },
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

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readPositiveInteger(formData: FormData, key: string) {
  const value = Number.parseInt(readText(formData, key), 10);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function readFormBoolean(formData: FormData, key: string) {
  const value = readText(formData, key).toLowerCase();
  return value === "true" || value === "on" || value === "yes";
}

function formatClassJoinCode(value: string) {
  const cleaned = value
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (normalizeClassJoinCode(cleaned).length < 6) {
    throw new Error(
      "Class identity code must contain at least 6 letters or numbers.",
    );
  }

  if (normalizeClassJoinCode(cleaned).length > 16) {
    throw new Error(
      "Class identity code must contain at most 16 letters or numbers.",
    );
  }

  return cleaned;
}

function isUploadedFile(value: FormDataEntryValue | null): value is File {
  return typeof File !== "undefined" && value instanceof File;
}

function isPdf(file: File) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

function getErrorStatus(error: unknown) {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return undefined;
  }

  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : undefined;
}

function isRetryableModelError(message: string) {
  const lowerMessage = message.toLowerCase();

  return (
    message.includes("404") ||
    lowerMessage.includes("not found") ||
    message.includes("503") ||
    lowerMessage.includes("high demand") ||
    lowerMessage.includes("unavailable")
  );
}

function isInlinePayloadError(message: string) {
  const lowerMessage = message.toLowerCase();

  return (
    message.includes("400") ||
    message.includes("INVALID_ARGUMENT") ||
    lowerMessage.includes("invalid argument") ||
    lowerMessage.includes("inline") ||
    lowerMessage.includes("payload") ||
    lowerMessage.includes("request contains an invalid argument")
  );
}

function delay(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function parseRoadmap(value: unknown): CourseRoadmapItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item, index) => {
    const session = readObject(item);

    return {
      sessionNumber: toPositiveNumber(session.sessionNumber, index + 1),
      unit: typeof session.unit === "string" ? session.unit : "",
      chapter: typeof session.chapter === "string" ? session.chapter : "",
      topic:
        typeof session.topic === "string" && session.topic.trim()
          ? session.topic
          : `Session ${index + 1}`,
      summary:
        typeof session.summary === "string" && session.summary.trim()
          ? session.summary
          : "Remaining session summary unavailable.",
    };
  });
}

function parseActivities(value: unknown): SessionActivity[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item, index) => {
    const activity = readObject(item);

    return {
      name:
        typeof activity.name === "string" && activity.name.trim()
          ? activity.name
          : `Activity ${index + 1}`,
      timingMinutes: toPositiveNumber(activity.timingMinutes, 10),
      teacherInstructions:
        typeof activity.teacherInstructions === "string"
          ? activity.teacherInstructions
          : "Teacher instructions unavailable.",
      studentTasks:
        typeof activity.studentTasks === "string"
          ? activity.studentTasks
          : "Student tasks unavailable.",
      neuroscienceRationale:
        typeof activity.neuroscienceRationale === "string"
          ? activity.neuroscienceRationale
          : "Neuroscience rationale unavailable.",
      pdfDocumentIndex: toNonNegativeInteger(activity.pdfDocumentIndex),
      pdfPageReference: toNonNegativeInteger(activity.pdfPageReference),
      activityType: isActivityType(activity.activityType)
        ? activity.activityType
        : "LEARNING",
      timelineSummary:
        typeof activity.timelineSummary === "string" &&
        activity.timelineSummary.trim()
          ? activity.timelineSummary.trim()
          : typeof activity.name === "string"
            ? activity.name
            : `Activity ${index + 1}`,
    };
  });
}

function parseAssessmentDecision(
  value: unknown,
  preferences: AssessmentPreferences,
): AssessmentDecision {
  const decision = readObject(value);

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
    rationale:
      typeof decision.rationale === "string" && decision.rationale.trim()
        ? decision.rationale.trim()
        : "Assessment placement selected from the teacher's constraints.",
  };
}

function parseTimingBlocks(value: unknown): TimingBlock[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item, index) => {
    const block = readObject(item);

    return {
      label:
        typeof block.label === "string" && block.label.trim()
          ? block.label
          : `Block ${index + 1}`,
      minutes: toPositiveNumber(block.minutes, 5),
      purpose:
        typeof block.purpose === "string"
          ? block.purpose
          : "Timing purpose unavailable.",
    };
  });
}

function parseDetailedSession(
  value: unknown,
  classItem: ParsedClass,
): DetailedSessionPlan {
  const session = readObject(value);
  const parsedSession = {
    sessionNumber: toPositiveNumber(session.sessionNumber, 1),
    topic:
      typeof session.topic === "string" && session.topic.trim()
        ? session.topic
        : "Upcoming session",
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
    homework:
      typeof session.homework === "string" && session.homework.trim()
        ? session.homework
        : "Homework unavailable.",
    resources: toStringArray(session.resources, ["Textbook PDF"]),
    assessmentDecision: parseAssessmentDecision(
      session.assessmentDecision,
      classItem.assessmentPreferences,
    ),
  } satisfies DetailedSessionPlan;

  validateSessionAssessmentTiming(
    parsedSession.activities,
    parsedSession.assessmentDecision,
    classItem.assessmentPreferences,
    classItem.sessionLengthMinutes,
  );

  return parsedSession;
}

function parseAdaptivePlan(text: string, classItem: ParsedClass): AdaptiveLessonPlan {
  const parsed = parseJsonObject(text);
  const root = readObject(parsed);
  const overview = readObject(root.courseOverview);
  const startingPoint = readObject(overview.startingPoint);
  const roadmap = parseRoadmap(root.roadmap);
  let currentSession: DetailedSessionPlan;

  if (roadmap.length === 0) {
    throw new Error("Gemini did not return a usable course roadmap.");
  }

  try {
    currentSession = parseDetailedSession(root.currentSession, classItem);
  } catch (error) {
    throw new JsonPlanParseError(
      `Assessment timing validation failed: ${getErrorMessage(error)}`,
      createPreview(text),
    );
  }

  return {
    courseOverview: {
      className:
        typeof overview.className === "string" && overview.className.trim()
          ? overview.className
          : classItem.className,
      startingPoint: {
        unit:
          typeof startingPoint.unit === "string" && startingPoint.unit.trim()
            ? startingPoint.unit
            : classItem.curriculumPosition.unit,
        chapter:
          typeof startingPoint.chapter === "string" && startingPoint.chapter.trim()
            ? startingPoint.chapter
            : classItem.curriculumPosition.chapter,
        topic:
          typeof startingPoint.topic === "string" && startingPoint.topic.trim()
            ? startingPoint.topic
            : classItem.curriculumPosition.topic,
      },
      remainingJourneySummary:
        typeof overview.remainingJourneySummary === "string" &&
        overview.remainingJourneySummary.trim()
          ? overview.remainingJourneySummary
          : "Remaining course overview unavailable.",
    },
    roadmap,
    currentSession,
    adaptationProtocol:
      typeof root.adaptationProtocol === "string" && root.adaptationProtocol.trim()
        ? root.adaptationProtocol
        : "After each session, collect teacher feedback and completed progress before generating the next detailed session.",
  };
}

function readUploadedPdfs(formData: FormData, index: number) {
  const pluralFiles = formData
    .getAll(`class_${index}_files`)
    .filter((value): value is File => isUploadedFile(value) && value.size > 0);
  const legacyFile = formData.get(`class_${index}_file`);
  const files =
    pluralFiles.length > 0
      ? pluralFiles
      : isUploadedFile(legacyFile) && legacyFile.size > 0
        ? [legacyFile]
        : [];

  return files;
}

function parseClasses(formData: FormData): ParsedClass[] {
  const classCount =
    readPositiveInteger(formData, "classCount") ??
    readPositiveInteger(formData, "numberOfClasses");
  const subjectValue = readText(formData, "subject") || ACTIVE_TEACHER_SUBJECT;
  const methodologyValue =
    readText(formData, "methodologyId") || DEFAULT_TEACHER_METHODOLOGY_ID;

  if (!classCount) {
    throw new Error("Invalid class count.");
  }
  if (!isTeacherSubject(subjectValue)) {
    throw new Error("Invalid teacher subject.");
  }
  if (subjectValue !== ACTIVE_TEACHER_SUBJECT) {
    throw Object.assign(new Error(SUBJECT_COMING_SOON_MESSAGE), { status: 400 });
  }
  if (!isTeacherMethodologyId(methodologyValue)) {
    throw new Error("Invalid teaching methodology.");
  }

  return Array.from({ length: classCount }, (_, index) => {
    const providedClassId = readText(formData, `class_${index}_id`);
    const teacherDisplayName = readText(formData, "teacherDisplayName");
    const teacherAffiliation = readText(formData, "teacherAffiliation");
    const teacherOrganizationName = readText(formData, "teacherOrganizationName");
    const teacherSessionId = readText(formData, "teacherSessionId");
    const className = readText(formData, `class_${index}_name`);
    const classJoinCode = formatClassJoinCode(
      readText(formData, `class_${index}_join_code`),
    );
    const students = readPositiveInteger(formData, `class_${index}_students`);
    const proficiencyLevel = readText(formData, `class_${index}_level`);
    const sessionLengthMinutes = readPositiveInteger(
      formData,
      `class_${index}_session_length`,
    );
    const totalSessions = readPositiveInteger(
      formData,
      `class_${index}_total_sessions`,
    );
    const chapterTimeline = readText(formData, `class_${index}_chapter_timeline`);
    const currentUnit = readText(formData, `class_${index}_start_unit`);
    const currentChapter = readText(formData, `class_${index}_start_chapter`);
    const currentTopic = readText(formData, `class_${index}_start_topic`);
    const includeEmbedded = readFormBoolean(
      formData,
      `class_${index}_assessment_enabled`,
    );
    const assessmentFormat = readText(
      formData,
      `class_${index}_assessment_format`,
    );
    const assessmentDuration = Number(
      readText(formData, `class_${index}_assessment_duration`),
    );
    const textbookPdfs = readUploadedPdfs(formData, index);

    if (
      !className ||
      !students ||
      !proficiencyLevel ||
      !sessionLengthMinutes ||
      !totalSessions ||
      !chapterTimeline ||
      !currentUnit ||
      !currentChapter ||
      !currentTopic
    ) {
      throw new Error(`Class ${index + 1} is missing required planning data.`);
    }

    if (textbookPdfs.length === 0) {
      throw new Error(`Class ${index + 1} PDF was not received.`);
    }

    for (const file of textbookPdfs) {
      if (!isPdf(file)) {
        throw new Error(`Class ${index + 1} textbook uploads must be PDF files.`);
      }
    }

    if (!isAssessmentFormat(assessmentFormat)) {
      throw new Error(`Class ${index + 1} assessment format is invalid.`);
    }

    if (!isAssessmentDuration(assessmentDuration)) {
      throw new Error(`Class ${index + 1} assessment duration is invalid.`);
    }

    if (includeEmbedded && assessmentDuration > sessionLengthMinutes) {
      throw Object.assign(
        new Error(
          `Class ${index + 1} assessment duration cannot exceed its session length. Choose a shorter embedded assessment or generate a separate summative exam later.`,
        ),
        { status: 400 },
      );
    }

    return {
      index,
      storageId: /^[a-z0-9\u0600-\u06FF-]+$/i.test(providedClassId)
        ? providedClassId
        : createClassStorageId(className),
      teacherDisplayName,
      teacherAffiliation,
      teacherOrganizationName,
      teacherSessionId,
      className,
      classJoinCode,
      subject: subjectValue,
      methodologyId: methodologyValue,
      students,
      proficiencyLevel,
      sessionLengthMinutes,
      totalSessions,
      chapterTimeline,
      assessmentPreferences: {
        includeEmbedded,
        format: assessmentFormat,
        durationMinutes: assessmentDuration,
      },
      curriculumPosition: {
        unit: currentUnit,
        chapter: currentChapter,
        topic: currentTopic,
      },
      textbookPdfs,
    };
  });
}

async function assertClassJoinCodesAreAvailable(classes: ParsedClass[]) {
  const seenCodes = new Set<string>();

  for (const classItem of classes) {
    const normalizedCode = normalizeClassJoinCode(classItem.classJoinCode);

    if (seenCodes.has(normalizedCode)) {
      throw Object.assign(
        new Error(
          `Class identity code ${classItem.classJoinCode} is used more than once in this submission.`,
        ),
        { status: 400 },
      );
    }

    seenCodes.add(normalizedCode);
    const existingClass = await findClassByJoinCode(classItem.classJoinCode);

    if (existingClass && existingClass.id !== classItem.storageId) {
      throw Object.assign(
        new Error(
          `Class identity code ${classItem.classJoinCode} already belongs to another class. Choose a different code.`,
        ),
        { status: 400 },
      );
    }
  }
}

async function validatePdfFile(file: File) {
  if (file.size > maxGeminiPdfBytes) {
    throw new Error(
      `The uploaded PDF is too large for Gemini document processing. Maximum supported size is 50MB; ${file.name || "one file"} is ${(file.size / 1024 / 1024).toFixed(1)}MB.`,
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const pdfHeader = buffer.subarray(0, 5).toString("utf8");

  if (pdfHeader !== "%PDF-") {
    throw new Error(
      `${file.name || "The uploaded file"} has a .pdf extension but does not appear to be a valid PDF document.`,
    );
  }

  return buffer;
}

async function createInlinePdfParts(files: File[]) {
  const parts: Part[] = [];

  for (const file of files) {
    const buffer = await validatePdfFile(file);
    parts.push({
      inlineData: {
        data: buffer.toString("base64"),
        mimeType: file.type || "application/pdf",
      },
    });
  }

  return parts;
}

async function createFileApiPdfParts(ai: GoogleGenAI, files: File[]) {
  const parts: Part[] = [];

  for (const file of files) {
    await validatePdfFile(file);

    const uploadedFile = await ai.files.upload({
      file,
      config: {
        displayName: file.name || "textbook.pdf",
        mimeType: file.type || "application/pdf",
      },
    });

    if (!uploadedFile.name) {
      throw new Error("Gemini Files API did not return a file name.");
    }

    let processedFile = uploadedFile;

    for (let attempt = 0; attempt < fileProcessingMaxAttempts; attempt += 1) {
      if (processedFile.state === "ACTIVE") {
        break;
      }

      if (processedFile.state === "FAILED") {
        throw new Error(
          processedFile.error?.message ||
            "Gemini Files API failed to process the PDF.",
        );
      }

      await delay(fileProcessingPollMs);
      processedFile = await ai.files.get({ name: uploadedFile.name });
    }

    if (processedFile.state !== "ACTIVE") {
      throw new Error("Gemini Files API timed out while processing the PDF.");
    }

    if (!processedFile.uri || !processedFile.mimeType) {
      throw new Error("Gemini Files API returned an active file without uri or mimeType.");
    }

    parts.push(createPartFromUri(processedFile.uri, processedFile.mimeType));
  }

  return parts;
}

function createPrompt(classItem: ParsedClass) {
  const methodology = getTeacherMethodology(classItem.methodologyId);
  const uploadedPdfIndex = classItem.textbookPdfs
    .map((file, index) => `${index}: ${file.name || `textbook-${index + 1}.pdf`}`)
    .join("\n");

  return `
You are an expert educational neuroscientist, curriculum designer, and senior English teacher.

Generate an adaptive, progress-aware lesson-planning response in English for this class.
Use the uploaded textbook PDF(s) as the source material.

Critical curriculum rule:
- The teacher is NOT starting from the beginning of the book.
- Begin planning from this exact current curriculum position:
  Unit: ${classItem.curriculumPosition.unit}
  Chapter: ${classItem.curriculumPosition.chapter}
  Topic: ${classItem.curriculumPosition.topic}
- Do not generate plans for already completed units, chapters, topics, pages, or exercises before this point.
- Plan only the remaining learning journey from this starting point onward.

Class constraints:
- Class name: ${classItem.className}
- Number of students: ${classItem.students}
- English proficiency level: ${classItem.proficiencyLevel}
- Session length: ${classItem.sessionLengthMinutes} minutes
- Total remaining sessions required: ${classItem.totalSessions}
- Time allotted per chapter or book section: ${classItem.chapterTimeline}
- Selected methodology: ${methodology.label}
- Include assessment this session: ${classItem.assessmentPreferences.includeEmbedded ? "Yes" : "No"}
- Teacher-requested assessment format: ${classItem.assessmentPreferences.format}
- Exact total assessment budget: ${classItem.assessmentPreferences.durationMinutes} minutes

Methodology compliance:
- Follow the methodology system instruction exactly.
- The activity names and timing labels must expose the required phase headers.
- Do not replace the selected methodology with a generic lesson template.

Assessment compliance:
- If assessment is disabled, return placement NONE, durationMinutes 0, and do not add assessment activities.
- If assessment is enabled, choose EMBEDDED or DEDICATED_SESSION from curriculum progress and the requested format. Never change the requested format or duration.
- For EMBEDDED placement, strategically weave at least two short task-oriented FORMATIVE_CHECKPOINT activities after major concepts. Do not put all assessment at the end.
- The combined timingMinutes of all FORMATIVE_CHECKPOINT activities must equal exactly ${classItem.assessmentPreferences.durationMinutes} minutes.
- For DEDICATED_SESSION placement, use DEDICATED_ASSESSMENT for oral, quiz, or formative formats and SUMMATIVE_ASSESSMENT for the summative format; those activities must total exactly ${classItem.assessmentPreferences.durationMinutes} minutes.
- The combined timingMinutes of all activities must not exceed ${classItem.sessionLengthMinutes} minutes.
- Set every ordinary instructional activity to LEARNING. Reserve SPACED_REVIEW for adaptive follow-up sessions.

Output requirements:
- Return only valid JSON.
- The JSON must be a single object, not an array.
- The response language must be English.
- Future sessions must be summarized roadmap items only.
- Only the first upcoming session must be fully detailed.
- Keep every roadmap summary under 22 words.
- Keep each current-session list to 3-5 high-value items unless more is essential.
- Give every activity a concise timelineSummary under 16 words for the visual session map.
- For every activity, set pdfDocumentIndex to the zero-based uploaded PDF index and pdfPageReference to the exact one-based PDF page number used by that activity.
- Only include a page reference when the source page can be verified from the uploaded PDFs. Never invent a page number.
- When an activity is not tied to a specific verified textbook page, set both pdfDocumentIndex and pdfPageReference to 0.
- Do not include markdown, comments, trailing commas, or unescaped line breaks inside strings.
- Return a complete JSON object that can be parsed by JSON.parse.

Uploaded PDF index:
${uploadedPdfIndex}

JSON shape:
{
  "courseOverview": {
    "className": "string",
    "startingPoint": {
      "unit": "string",
      "chapter": "string",
      "topic": "string"
    },
    "remainingJourneySummary": "string"
  },
  "roadmap": [
    {
      "sessionNumber": 1,
      "unit": "string",
      "chapter": "string",
      "topic": "string",
      "summary": "high-level summary only"
    }
  ],
  "currentSession": {
    "sessionNumber": 1,
    "topic": "string",
    "learningObjectives": ["string"],
    "successCriteria": ["string"],
    "activities": [
      {
        "name": "string",
        "timingMinutes": 10,
        "teacherInstructions": "string",
        "studentTasks": "string",
        "neuroscienceRationale": "string",
        "pdfDocumentIndex": 0,
        "pdfPageReference": 12,
        "activityType": "LEARNING | FORMATIVE_CHECKPOINT | DEDICATED_ASSESSMENT | SUMMATIVE_ASSESSMENT",
        "timelineSummary": "brief visual-map summary"
      }
    ],
    "teacherInstructions": ["string"],
    "studentTasks": ["string"],
    "timingBreakdown": [
      {
        "label": "string",
        "minutes": 10,
        "purpose": "string"
      }
    ],
    "assessmentMethods": ["string"],
    "homework": "string",
    "resources": ["string"],
    "assessmentDecision": {
      "placement": "NONE | EMBEDDED | DEDICATED_SESSION",
      "format": "${classItem.assessmentPreferences.format}",
      "durationMinutes": ${classItem.assessmentPreferences.includeEmbedded ? classItem.assessmentPreferences.durationMinutes : 0},
      "rationale": "string"
    }
  },
  "adaptationProtocol": "Explain how future detailed sessions should be regenerated after the teacher records completed progress and feedback."
}
`;
}

async function requestPlanWithParts(
  ai: GoogleGenAI,
  model: string,
  promptString: string,
  parts: Part[],
  systemInstruction: string,
) {
  return ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [{ text: promptString }, ...parts],
      },
    ],
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: adaptivePlanSchema,
      temperature: 0.2,
      maxOutputTokens: 16000,
    },
  });
}

async function repairMalformedPlanJson(
  ai: GoogleGenAI,
  model: string,
  malformedText: string,
  parseMessage: string,
  classItem: ParsedClass,
) {
  const repairPrompt = `
Repair the malformed JSON below into one complete, valid JSON object.

Rules:
- Return only JSON.
- Do not include markdown.
- Do not add comments.
- Do not use trailing commas.
- Preserve the teacher's starting point:
  Unit: ${classItem.curriculumPosition.unit}
  Chapter: ${classItem.curriculumPosition.chapter}
  Topic: ${classItem.curriculumPosition.topic}
- Preserve the selected methodology and its required phase structure:
${buildMethodologyPrompt(classItem.methodologyId)}
- Preserve the exact assessment request: ${JSON.stringify(classItem.assessmentPreferences)}.
- Assessment activity minutes must total the requested assessment duration and all activity minutes must fit within ${classItem.sessionLengthMinutes} minutes.
- Embedded assessment requires at least two FORMATIVE_CHECKPOINT activities distributed before the final activity.
- Preserve activityType, timelineSummary, and assessmentDecision fields required by the schema.
- Preserve any valid lesson-planning content from the malformed JSON.
- If the malformed JSON is truncated, finish it concisely.
- The repaired object must match the response schema exactly.
- The repaired object must parse with JSON.parse.

Original parse error:
${parseMessage}

Malformed JSON:
${malformedText.slice(0, maxRepairInputCharacters)}
`;

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [{ text: repairPrompt }],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: adaptivePlanSchema,
      temperature: 0,
      maxOutputTokens: 12000,
    },
  });

  if (!response.text) {
    throw new JsonPlanParseError(
      "Gemini returned an empty response while repairing malformed JSON.",
      createPreview(malformedText),
    );
  }

  return parseAdaptivePlan(response.text, classItem);
}

async function parseOrRepairAdaptivePlan(
  ai: GoogleGenAI,
  model: string,
  responseText: string,
  classItem: ParsedClass,
) {
  try {
    return parseAdaptivePlan(responseText, classItem);
  } catch (error) {
    if (!(error instanceof JsonPlanParseError)) {
      throw error;
    }

    try {
      return await repairMalformedPlanJson(
        ai,
        model,
        responseText,
        error.message,
        classItem,
      );
    } catch (repairError) {
      const repairMessage = getErrorMessage(repairError);
      throw new JsonPlanParseError(
        `${error.message}. Automatic JSON repair failed: ${repairMessage}`,
        error.rawPreview,
      );
    }
  }
}

async function generateAdaptivePlanForClass(ai: GoogleGenAI, classItem: ParsedClass) {
  const promptString = createPrompt(classItem);
  const systemInstruction = buildMethodologyPrompt(classItem.methodologyId);
  const errors: string[] = [];
  const totalPdfBytes = classItem.textbookPdfs.reduce(
    (sum, file) => sum + file.size,
    0,
  );
  const shouldTryInline = totalPdfBytes <= maxInlinePdfBytes;

  for (const candidateModel of modelCandidates) {
    if (shouldTryInline) {
      try {
        const parts = await createInlinePdfParts(classItem.textbookPdfs);
        const response = await requestPlanWithParts(
          ai,
          candidateModel,
          promptString,
          parts,
          systemInstruction,
        );

        if (!response.text) {
          throw new Error("Gemini returned an empty response.");
        }

        return {
          inputMethod: "inlineData" as const,
          adaptivePlan: await parseOrRepairAdaptivePlan(
            ai,
            candidateModel,
            response.text,
            classItem,
          ),
          model: candidateModel,
        };
      } catch (error) {
        const message = getErrorMessage(error);
        errors.push(`${candidateModel}/inlineData: ${message}`);

        if (error instanceof JsonPlanParseError) {
          continue;
        }

        if (!isRetryableModelError(message) && !isInlinePayloadError(message)) {
          throw new Error(`Gemini API error: ${message}`);
        }
      }
    }

    try {
      const parts = await createFileApiPdfParts(ai, classItem.textbookPdfs);
      const response = await requestPlanWithParts(
        ai,
        candidateModel,
        promptString,
        parts,
        systemInstruction,
      );

      if (!response.text) {
        throw new Error("Gemini returned an empty response.");
      }

      return {
        inputMethod: "filesApi" as const,
        adaptivePlan: await parseOrRepairAdaptivePlan(
          ai,
          candidateModel,
          response.text,
          classItem,
        ),
        model: candidateModel,
      };
    } catch (error) {
      const message = getErrorMessage(error);
      errors.push(`${candidateModel}/filesApi: ${message}`);

      if (error instanceof JsonPlanParseError) {
        continue;
      }

      const shouldTryFallback =
        isRetryableModelError(message) ||
        isInlinePayloadError(message) ||
        message.toLowerCase().includes("timed out");

      if (shouldTryFallback) {
        continue;
      }

      throw new Error(`Gemini API error: ${message}`);
    }
  }

  throw new Error(
    `No configured Gemini model could generate the adaptive plan. Tried ${modelCandidates.join(", ")} using inline PDF and Files API paths. Last errors: ${errors.join(" | ")}. The retired model ${retiredModel} is not used because it returns 404.`,
  );
}

function extractCurriculumInformation(plan: AdaptiveLessonPlan) {
  const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

  return {
    units: unique(plan.roadmap.map((session) => session.unit)),
    chapters: unique(plan.roadmap.map((session) => session.chapter)),
    learningObjectives: plan.currentSession.learningObjectives,
  };
}

async function generateAndStoreClassPlan(ai: GoogleGenAI, classItem: ParsedClass) {
  const { adaptivePlan, inputMethod, model } = await generateAdaptivePlanForClass(
    ai,
    classItem,
  );
  const roadmapSessions = createInitialRoadmapSessions(adaptivePlan.roadmap);
  const progress = createInitialProgress(roadmapSessions);
  let existingRecord: StoredCurriculumClass | null = null;

  try {
    existingRecord = await readClassCurriculum(classItem.storageId);
  } catch {
    existingRecord = null;
  }

  const { record, recordPath } = await persistClassCurriculum({
    id: classItem.storageId,
    createdAt: existingRecord?.createdAt ?? new Date().toISOString(),
    className: classItem.className,
    classJoinCode: classItem.classJoinCode,
    classPublicName: classItem.className,
    teacherDisplayName:
      classItem.teacherDisplayName || existingRecord?.teacherDisplayName,
    teacherAffiliation:
      classItem.teacherAffiliation || existingRecord?.teacherAffiliation,
    teacherOrganizationName:
      classItem.teacherOrganizationName ||
      existingRecord?.teacherOrganizationName,
    teacherSessionId: classItem.teacherSessionId || existingRecord?.teacherSessionId,
    subject: classItem.subject,
    methodologyId: classItem.methodologyId,
    students: classItem.students,
    proficiencyLevel: classItem.proficiencyLevel,
    sessionLengthMinutes: classItem.sessionLengthMinutes,
    totalSessions: classItem.totalSessions,
    chapterTimeline: classItem.chapterTimeline,
    assessmentPreferences: classItem.assessmentPreferences,
    assessmentHistory: existingRecord?.assessmentHistory ?? [],
    curriculumPosition: classItem.curriculumPosition,
    textbookPdfs: classItem.textbookPdfs,
    curriculumInformation: extractCurriculumInformation(adaptivePlan),
    progress,
    roadmapSessions,
    generatedLessonPlans: [
      ...((existingRecord?.generatedLessonPlans as unknown[]) ?? []),
      adaptivePlan,
    ],
    latestAdaptivePlan: adaptivePlan,
    sessionHistory: existingRecord?.sessionHistory ?? [],
    teacherFeedbackHistory: existingRecord?.teacherFeedbackHistory ?? [],
    regenerationHistory: existingRecord?.regenerationHistory ?? [],
    studentProfiles: existingRecord?.studentProfiles ?? [],
    publishedAssignments: existingRecord?.publishedAssignments ?? [],
    studentAttempts: existingRecord?.studentAttempts ?? [],
    classPerformanceSummary: existingRecord?.classPerformanceSummary,
  });
  const assessmentCoach = buildAssessmentCoachState(
    record.roadmapSessions,
    record.assessmentHistory,
  );

  return {
    classId: record.id,
    className: record.className,
    subject: record.subject,
    methodologyId: record.methodologyId,
    methodologyLabel: getTeacherMethodology(record.methodologyId).label,
    model,
    inputMethod,
    uploadedPdfCount: record.uploadedPdfs.length,
    storagePath: recordPath,
    progress: record.progress,
    roadmapSessions: record.roadmapSessions,
    assessmentPreferences: record.assessmentPreferences,
    assessmentHistory: record.assessmentHistory,
    assessmentCoach,
    classJoinCode: record.classJoinCode,
    classPublicName: record.classPublicName ?? record.className,
    studentProfiles: record.studentProfiles.map(sanitizeStudentProfile),
    publishedAssignments: record.publishedAssignments,
    studentAttempts: record.studentAttempts,
    classPerformanceSummary: record.classPerformanceSummary,
    ...adaptivePlan,
  } satisfies GeneratedClassPlan;
}

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }

    const formData = await request.formData();
    const classes = parseClasses(formData);
    await assertClassJoinCodesAreAvailable(classes);
    const ai = new GoogleGenAI({ apiKey });
    const generatedClasses: GeneratedClassPlan[] = [];

    for (const classItem of classes) {
      const generatedClass = await generateAndStoreClassPlan(ai, classItem);
      generatedClasses.push(generatedClass);
      await logActivityEventSafe({
        actorRole: "Teacher",
        actorId: classItem.teacherSessionId,
        actorDisplayName: classItem.teacherDisplayName,
        teacherSessionId: classItem.teacherSessionId,
        classId: generatedClass.classId,
        className: generatedClass.className,
        eventType: "AI_ROADMAP_GENERATED",
        eventLabel: "AI roadmap generated",
        summary: `Generated roadmap and current session for ${generatedClass.className}.`,
        metadata: {
          model: generatedClass.model,
          inputMethod: generatedClass.inputMethod,
          totalSessions: generatedClass.roadmap.length,
          methodologyId: classItem.methodologyId,
          subject: classItem.subject,
        },
        performance: {
          sessionNumber: generatedClass.currentSession.sessionNumber,
          activityCount: generatedClass.currentSession.activities.length,
          assessmentDurationMinutes:
            generatedClass.currentSession.assessmentDecision.durationMinutes,
        },
      });
    }

    const firstClass = generatedClasses[0];

    return NextResponse.json({
      success: true,
      message: "Adaptive course roadmap and current session generated successfully.",
      classCount: classes.length,
      generatedClasses,
      generatedFor: firstClass.className,
      model: firstClass.model,
      inputMethod: firstClass.inputMethod,
      retiredModel,
      courseOverview: firstClass.courseOverview,
      roadmap: firstClass.roadmap,
      currentSession: firstClass.currentSession,
      lessonPlan: firstClass.roadmap,
      syllabus: firstClass.roadmap,
    });
  } catch (error) {
    const status = getErrorStatus(error) ?? 500;

    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
        debug: {
          primaryModel,
          fallbackModels,
          errorName: error instanceof Error ? error.name : "UnknownError",
          status,
        },
      },
      { status },
    );
  }
}

export async function GET() {
  return NextResponse.json({
    route: "/api/teacher/onboarding",
    status: "ready",
    method: "POST",
    model: primaryModel,
    fallbackModels,
    retiredModel,
    responseShape:
      "generatedClasses[].courseOverview + generatedClasses[].roadmap + generatedClasses[].currentSession",
    fieldPattern: "class_0_files, class_1_files, ...",
    startingPointFields:
      "class_0_start_unit, class_0_start_chapter, class_0_start_topic",
  });
}
