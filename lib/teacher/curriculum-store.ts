import { createHash, randomUUID } from "crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "fs/promises";
import path from "path";

import {
  isMySqlConfigured,
  readAllClassRecordsFromMySql,
  readClassRecordFromMySql,
  writeClassRecordToMySql,
} from "@/lib/database/mysql";
import {
  DEFAULT_ASSESSMENT_PREFERENCES,
  EXAM_QUESTION_TYPES,
  isAssessmentDeliveryMode,
  isAssessmentDuration,
  isAssessmentKind,
  isExamDifficulty,
  isExamSkill,
  normalizeAssessmentPreferences,
  type ExamQuestionCounts,
  type AssessmentDeliveryMode,
  type AssessmentPreferences,
  type StoredGeneratedAssessment,
} from "@/lib/teacher/assessment";
import {
  ACTIVE_TEACHER_SUBJECT,
  DEFAULT_TEACHER_METHODOLOGY_ID,
  isTeacherMethodologyId,
  isTeacherSubject,
  type TeacherMethodologyId,
  type TeacherSubject,
} from "@/lib/teacher/pedagogy";

export type SessionStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "NEEDS_REVIEW"
  | "COMPLETED"
  | "REGENERATED";

export type StoredUploadedPdf = {
  originalName: string;
  storedPath: string;
  mimeType: string;
  size: number;
};

export type StoredRoadmapSession = {
  sessionNumber: number;
  unit: string;
  chapter: string;
  topic: string;
  summary: string;
  status: SessionStatus;
  locked: boolean;
  isCurrent: boolean;
  generatedFromReviewId?: string;
  completedAt?: string;
};

export type StoredClassProgress = {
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

export type StoredSessionReview = {
  id: string;
  classId: string;
  sessionNumber: number;
  wasCompleted: boolean;
  coveredText: string;
  notCompletedText: string;
  progressPercent: number;
  struggledConcepts: string;
  skippedActivities: string;
  pacing: "SHORTER" | "EXPECTED" | "LONGER";
  teacherNotes: string;
  startNextWithSpacedReview: boolean;
  spacedReviewDurationMinutes: number;
  createdAt: string;
};

export type StoredRegenerationRun = {
  id: string;
  reviewId: string;
  createdAt: string;
  model: string;
  inputSummary: string;
  outputSummary: string;
};

export type StudentLearningProfile = {
  masteryByObjective: Record<string, number>;
  weakObjectives: string[];
  completedAssessments: number;
  averageScore: number;
  nextReviewItems: string[];
  neuralConnectionsStrengthened: number;
};

export type StoredStudentProfile = {
  id: string;
  classId: string;
  displayName: string;
  age?: number;
  englishLearningGoal?: string;
  joinedAt: string;
  status: "ACTIVE" | "ARCHIVED";
  sessionTokenHash: string;
  learningProfile: StudentLearningProfile;
};

export type SafeStudentProfile = Omit<StoredStudentProfile, "sessionTokenHash">;

export type PublishedAssignment = {
  id: string;
  classId: string;
  sourceAssessmentId: string;
  title: string;
  objectives: string[];
  questionObjectiveMap: Record<string, string>;
  deliveryMode?: AssessmentDeliveryMode;
  targetStudentIds: string[];
  dueDate?: string;
  status: "DRAFT" | "PUBLISHED" | "CLOSED";
  createdAt: string;
};

export type StoredStudentAttemptAnswer = {
  questionId: string;
  response: string;
  awardedPoints: number;
  maxPoints: number;
  objectiveId: string;
  needsTeacherReview: boolean;
};

export type StoredStudentAttempt = {
  id: string;
  assignmentId: string;
  classId: string;
  studentId: string;
  answers: StoredStudentAttemptAnswer[];
  totalScore: number;
  maxScore: number;
  objectivePerformance: Record<string, number>;
  submittedAt: string;
  aiFeedback: string;
};

export type ClassPerformanceSummary = {
  activeStudents: number;
  completedAttempts: number;
  averageScore: number;
  weakObjectives: string[];
  pendingTeacherReviews: number;
  neuralConnectionsStrengthened: number;
};

export type StoredCurriculumClass = {
  id: string;
  createdAt: string;
  className: string;
  classJoinCode: string;
  teacherDisplayName?: string;
  teacherAffiliation?: string;
  teacherOrganizationName?: string;
  teacherSessionId?: string;
  classPublicName?: string;
  subject: TeacherSubject;
  methodologyId: TeacherMethodologyId;
  students: number;
  proficiencyLevel: string;
  sessionLengthMinutes: number;
  totalSessions: number;
  chapterTimeline: string;
  curriculumPosition: {
    unit: string;
    chapter: string;
    topic: string;
  };
  uploadedPdfs: StoredUploadedPdf[];
  curriculumInformation: {
    units: string[];
    chapters: string[];
    learningObjectives: string[];
  };
  assessmentPreferences: AssessmentPreferences;
  assessmentHistory: StoredGeneratedAssessment[];
  progress: StoredClassProgress;
  roadmapSessions: StoredRoadmapSession[];
  generatedLessonPlans: unknown[];
  latestAdaptivePlan: unknown;
  sessionHistory: StoredSessionReview[];
  teacherFeedbackHistory: StoredSessionReview[];
  regenerationHistory: StoredRegenerationRun[];
  studentProfiles: StoredStudentProfile[];
  publishedAssignments: PublishedAssignment[];
  studentAttempts: StoredStudentAttempt[];
  classPerformanceSummary: ClassPerformanceSummary;
};

const dataRoot = path.join(process.cwd(), ".hoopoe-data", "classes");

function safeFileName(fileName: string, fallback: string) {
  const cleaned = fileName
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 120);

  return cleaned || fallback;
}

export function createClassStorageId(className: string) {
  const slug =
    className
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "class";

  return `${slug}-${randomUUID()}`;
}

function assertSafeClassId(classId: string) {
  if (!/^[a-z0-9\u0600-\u06FF-]+$/i.test(classId)) {
    throw new Error("Invalid class id.");
  }
}

function getClassRoot(classId: string) {
  assertSafeClassId(classId);
  const resolvedRoot = path.resolve(dataRoot, classId);
  const resolvedDataRoot = path.resolve(dataRoot);

  if (!resolvedRoot.startsWith(resolvedDataRoot)) {
    throw new Error("Invalid class storage path.");
  }

  return resolvedRoot;
}

function getClassRecordPath(classId: string) {
  return path.join(getClassRoot(classId), "curriculum.json");
}

async function writeJsonAtomic(filePath: string, value: unknown) {
  const tempPath = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(tempPath, filePath);
}

function readString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function readNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function readRecordOfNumbers(value: unknown) {
  return Object.fromEntries(
    Object.entries(readObject(value))
      .filter(([, item]) => typeof item === "number" && Number.isFinite(item))
      .map(([key, item]) => [key, Number(item)]),
  );
}

export function normalizeClassJoinCode(value: unknown) {
  return readString(value).toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function createClassJoinCode(seed: string) {
  const digest = createHash("sha256")
    .update(seed)
    .digest("base64url")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8)
    .padEnd(8, "0");

  return `HB-${digest.slice(0, 4)}-${digest.slice(4, 8)}`;
}

export function createStudentSessionToken() {
  return `hst_${randomUUID()}_${randomUUID()}`;
}

export function hashStudentSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function createEmptyLearningProfile(): StudentLearningProfile {
  return {
    masteryByObjective: {},
    weakObjectives: [],
    completedAssessments: 0,
    averageScore: 0,
    nextReviewItems: [],
    neuralConnectionsStrengthened: 0,
  };
}

function normalizeRoadmapSessions(record: Record<string, unknown>) {
  const latestPlan = readObject(record.latestAdaptivePlan);
  const roadmap = Array.isArray(latestPlan.roadmap) ? latestPlan.roadmap : [];
  const existing = Array.isArray(record.roadmapSessions)
    ? record.roadmapSessions
    : [];

  if (existing.length > 0) {
    return existing as StoredRoadmapSession[];
  }

  return roadmap.map((item, index) => {
    const session = readObject(item);

    return {
      sessionNumber: readNumber(session.sessionNumber, index + 1),
      unit: readString(session.unit),
      chapter: readString(session.chapter),
      topic: readString(session.topic, `Session ${index + 1}`),
      summary: readString(session.summary, "Session summary unavailable."),
      status: index === 0 ? "IN_PROGRESS" : "NOT_STARTED",
      locked: index !== 0,
      isCurrent: index === 0,
    } satisfies StoredRoadmapSession;
  });
}

function normalizeProgress(
  record: Record<string, unknown>,
  roadmapSessions: StoredRoadmapSession[],
) {
  const progress = readObject(record.progress);
  const curriculumPosition = readObject(record.curriculumPosition);
  const currentSession =
    roadmapSessions.find((session) => session.isCurrent) ?? roadmapSessions[0];
  const sessionsCompleted = roadmapSessions.filter(
    (session) => session.status === "COMPLETED",
  ).length;
  const sessionsRemaining = Math.max(roadmapSessions.length - sessionsCompleted, 0);

  return {
    currentUnit: readString(
      progress.currentUnit,
      currentSession?.unit || readString(curriculumPosition.unit),
    ),
    currentChapter: readString(
      progress.currentChapter,
      currentSession?.chapter || readString(curriculumPosition.chapter),
    ),
    currentTopic: readString(
      progress.currentTopic,
      currentSession?.topic || readString(curriculumPosition.topic),
    ),
    activeSessionNumber: readNumber(
      progress.activeSessionNumber,
      currentSession?.sessionNumber ?? 1,
    ),
    activeSessionStatus: readString(
      progress.activeSessionStatus,
      currentSession?.status ?? "IN_PROGRESS",
    ) as SessionStatus,
    sessionsCompleted,
    sessionsRemaining,
    curriculumCompletionPercent:
      roadmapSessions.length > 0
        ? Math.round((sessionsCompleted / roadmapSessions.length) * 100)
        : 0,
    learningObjectivesCompleted: Array.isArray(progress.learningObjectivesCompleted)
      ? progress.learningObjectivesCompleted.filter(
          (item): item is string => typeof item === "string",
        )
      : [],
    updatedAt: readString(progress.updatedAt, new Date().toISOString()),
  } satisfies StoredClassProgress;
}

function normalizeStudentProfiles(record: Record<string, unknown>) {
  if (!Array.isArray(record.studentProfiles)) {
    return [];
  }

  return record.studentProfiles.map((item) => {
    const profile = readObject(item);
    const learningProfile = readObject(profile.learningProfile);
    const defaults = createEmptyLearningProfile();

    return {
      id: readString(profile.id, randomUUID()),
      classId: readString(profile.classId, readString(record.id)),
      displayName: readString(profile.displayName, "Student"),
      age: readNumber(profile.age, 0) > 0 ? readNumber(profile.age, 0) : undefined,
      englishLearningGoal: readString(profile.englishLearningGoal) || undefined,
      joinedAt: readString(profile.joinedAt, new Date().toISOString()),
      status: profile.status === "ARCHIVED" ? "ARCHIVED" : "ACTIVE",
      sessionTokenHash: readString(profile.sessionTokenHash),
      learningProfile: {
        masteryByObjective: readRecordOfNumbers(
          learningProfile.masteryByObjective,
        ),
        weakObjectives: readStringArray(learningProfile.weakObjectives),
        completedAssessments: readNumber(
          learningProfile.completedAssessments,
          defaults.completedAssessments,
        ),
        averageScore: readNumber(
          learningProfile.averageScore,
          defaults.averageScore,
        ),
        nextReviewItems: readStringArray(learningProfile.nextReviewItems),
        neuralConnectionsStrengthened: readNumber(
          learningProfile.neuralConnectionsStrengthened,
          defaults.neuralConnectionsStrengthened,
        ),
      },
    } satisfies StoredStudentProfile;
  });
}

function normalizePublishedAssignments(record: Record<string, unknown>) {
  if (!Array.isArray(record.publishedAssignments)) {
    return [];
  }

  return record.publishedAssignments.map((item) => {
    const assignment = readObject(item);
    const questionObjectiveMap = readObject(assignment.questionObjectiveMap);

    return {
      id: readString(assignment.id, randomUUID()),
      classId: readString(assignment.classId, readString(record.id)),
      sourceAssessmentId: readString(assignment.sourceAssessmentId),
      title: readString(assignment.title, "Published assessment"),
      objectives: readStringArray(assignment.objectives),
      questionObjectiveMap: Object.fromEntries(
        Object.entries(questionObjectiveMap).map(([key, value]) => [
          key,
          readString(value, "General objective"),
        ]),
      ),
      targetStudentIds: readStringArray(assignment.targetStudentIds),
      deliveryMode: isAssessmentDeliveryMode(assignment.deliveryMode)
        ? assignment.deliveryMode
        : "HOMEWORK",
      dueDate: readString(assignment.dueDate) || undefined,
      status:
        assignment.status === "DRAFT" || assignment.status === "CLOSED"
          ? assignment.status
          : "PUBLISHED",
      createdAt: readString(assignment.createdAt, new Date().toISOString()),
    } satisfies PublishedAssignment;
  });
}

function normalizeStudentAttempts(record: Record<string, unknown>) {
  if (!Array.isArray(record.studentAttempts)) {
    return [];
  }

  return record.studentAttempts.map((item) => {
    const attempt = readObject(item);

    return {
      id: readString(attempt.id, randomUUID()),
      assignmentId: readString(attempt.assignmentId),
      classId: readString(attempt.classId, readString(record.id)),
      studentId: readString(attempt.studentId),
      answers: Array.isArray(attempt.answers)
        ? attempt.answers.map((answerItem) => {
            const answer = readObject(answerItem);

            return {
              questionId: readString(answer.questionId),
              response: readString(answer.response),
              awardedPoints: readNumber(answer.awardedPoints, 0),
              maxPoints: readNumber(answer.maxPoints, 0),
              objectiveId: readString(answer.objectiveId, "General objective"),
              needsTeacherReview: answer.needsTeacherReview === true,
            } satisfies StoredStudentAttemptAnswer;
          })
        : [],
      totalScore: readNumber(attempt.totalScore, 0),
      maxScore: readNumber(attempt.maxScore, 0),
      objectivePerformance: readRecordOfNumbers(attempt.objectivePerformance),
      submittedAt: readString(attempt.submittedAt, new Date().toISOString()),
      aiFeedback: readString(
        attempt.aiFeedback,
        "Your progress was saved. Keep strengthening the connection.",
      ),
    } satisfies StoredStudentAttempt;
  });
}

export function sanitizeStudentProfile(
  profile: StoredStudentProfile,
): SafeStudentProfile {
  const safeProfile = { ...profile } as Partial<StoredStudentProfile>;
  delete safeProfile.sessionTokenHash;
  return safeProfile as SafeStudentProfile;
}

export function buildClassPerformanceSummary(
  record: Pick<StoredCurriculumClass, "studentProfiles" | "studentAttempts">,
): ClassPerformanceSummary {
  const activeProfiles = record.studentProfiles.filter(
    (profile) => profile.status === "ACTIVE",
  );
  const completedAttempts = record.studentAttempts.length;
  const averageScore =
    completedAttempts > 0
      ? Math.round(
          record.studentAttempts.reduce((sum, attempt) => {
            const score =
              attempt.maxScore > 0
                ? (attempt.totalScore / attempt.maxScore) * 100
                : 0;
            return sum + score;
          }, 0) / completedAttempts,
        )
      : 0;
  const weakObjectiveCounts = new Map<string, number>();

  for (const profile of activeProfiles) {
    for (const objective of profile.learningProfile.weakObjectives) {
      weakObjectiveCounts.set(
        objective,
        (weakObjectiveCounts.get(objective) ?? 0) + 1,
      );
    }
  }

  return {
    activeStudents: activeProfiles.length,
    completedAttempts,
    averageScore,
    weakObjectives: Array.from(weakObjectiveCounts.entries())
      .sort((left, right) => right[1] - left[1])
      .slice(0, 6)
      .map(([objective]) => objective),
    pendingTeacherReviews: record.studentAttempts.reduce(
      (sum, attempt) =>
        sum +
        attempt.answers.filter((answer) => answer.needsTeacherReview).length,
      0,
    ),
    neuralConnectionsStrengthened: activeProfiles.reduce(
      (sum, profile) =>
        sum + profile.learningProfile.neuralConnectionsStrengthened,
      0,
    ),
  };
}

function normalizeQuestionCounts(value: unknown): ExamQuestionCounts {
  const counts = readObject(value);

  return Object.fromEntries(
    EXAM_QUESTION_TYPES.map((type) => {
      const count = Number(counts[type]);
      return [type, Number.isInteger(count) && count >= 0 ? count : 0];
    }),
  ) as ExamQuestionCounts;
}

function normalizeAssessmentHistory(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => {
    const assessment = readObject(item);
    const duration = Number(assessment.durationMinutes);
    const difficulty = readString(assessment.difficulty);
    const deliveryMode = readString(assessment.deliveryMode);
    const assessmentKind = readString(assessment.assessmentKind);
    const skills = readStringArray(assessment.skills).filter(isExamSkill);
    const coveredSessionNumbers = Array.isArray(
      assessment.coveredSessionNumbers,
    )
      ? assessment.coveredSessionNumbers
          .map(Number)
          .filter((number) => Number.isInteger(number) && number > 0)
      : [];
    const sourceSessionNumbers = Array.isArray(assessment.sourceSessionNumbers)
      ? assessment.sourceSessionNumbers
          .map(Number)
          .filter((number) => Number.isInteger(number) && number > 0)
      : coveredSessionNumbers;

    return {
      ...(assessment as StoredGeneratedAssessment),
      assessmentKind: isAssessmentKind(assessmentKind)
        ? assessmentKind
        : "SUMMATIVE",
      coveredUnits: readStringArray(assessment.coveredUnits),
      coveredSessionNumbers,
      sourceSessionNumbers,
      teacherStrategy: readString(assessment.teacherStrategy) || undefined,
      topicFocus: readStringArray(assessment.topicFocus),
      deliveryMode: isAssessmentDeliveryMode(deliveryMode)
        ? deliveryMode
        : "HOMEWORK",
      questionStyleNotes:
        readString(assessment.questionStyleNotes) || undefined,
      durationMinutes: isAssessmentDuration(duration) ? duration : 10,
      skills: skills.length > 0 ? skills : ["READING"],
      difficulty: isExamDifficulty(difficulty) ? difficulty : "BALANCED",
      questionCounts: normalizeQuestionCounts(assessment.questionCounts),
      studentInstructions: readStringArray(assessment.studentInstructions),
      sections: Array.isArray(assessment.sections) ? assessment.sections : [],
      answerKey: Array.isArray(assessment.answerKey)
        ? assessment.answerKey
        : [],
      rubric: Array.isArray(assessment.rubric) ? assessment.rubric : [],
      teacherGuidance: readStringArray(assessment.teacherGuidance),
    } satisfies StoredGeneratedAssessment;
  });
}

function normalizeRecord(record: unknown) {
  const objectRecord = readObject(record);
  const roadmapSessions = normalizeRoadmapSessions(objectRecord);
  const subject = readString(objectRecord.subject);
  const methodologyId = readString(objectRecord.methodologyId);
  const studentProfiles = normalizeStudentProfiles(objectRecord);
  const studentAttempts = normalizeStudentAttempts(objectRecord);

  return {
    ...objectRecord,
    classJoinCode:
      readString(objectRecord.classJoinCode) ||
      createClassJoinCode(readString(objectRecord.id, randomUUID())),
    teacherDisplayName: readString(objectRecord.teacherDisplayName) || undefined,
    teacherAffiliation: readString(objectRecord.teacherAffiliation) || undefined,
    teacherOrganizationName:
      readString(objectRecord.teacherOrganizationName) || undefined,
    teacherSessionId: readString(objectRecord.teacherSessionId) || undefined,
    classPublicName:
      readString(objectRecord.classPublicName) ||
      readString(objectRecord.className),
    subject: isTeacherSubject(subject) ? subject : ACTIVE_TEACHER_SUBJECT,
    methodologyId: isTeacherMethodologyId(methodologyId)
      ? methodologyId
      : DEFAULT_TEACHER_METHODOLOGY_ID,
    assessmentPreferences: normalizeAssessmentPreferences(
      objectRecord.assessmentPreferences ?? DEFAULT_ASSESSMENT_PREFERENCES,
    ),
    assessmentHistory: normalizeAssessmentHistory(objectRecord.assessmentHistory),
    roadmapSessions,
    progress: normalizeProgress(objectRecord, roadmapSessions),
    sessionHistory: Array.isArray(objectRecord.sessionHistory)
      ? objectRecord.sessionHistory
      : [],
    teacherFeedbackHistory: Array.isArray(objectRecord.teacherFeedbackHistory)
      ? objectRecord.teacherFeedbackHistory
      : [],
    regenerationHistory: Array.isArray(objectRecord.regenerationHistory)
      ? objectRecord.regenerationHistory
      : [],
    studentProfiles,
    publishedAssignments: normalizePublishedAssignments(objectRecord),
    studentAttempts,
    classPerformanceSummary: buildClassPerformanceSummary({
      studentProfiles,
      studentAttempts,
    }),
  } as StoredCurriculumClass;
}

export function createInitialRoadmapSessions(
  roadmap: Array<{
    sessionNumber: number;
    unit: string;
    chapter: string;
    topic: string;
    summary: string;
  }>,
) {
  return roadmap.map((session, index) => ({
    ...session,
    status: index === 0 ? "IN_PROGRESS" : "NOT_STARTED",
    locked: index !== 0,
    isCurrent: index === 0,
  })) satisfies StoredRoadmapSession[];
}

export function createInitialProgress(
  roadmapSessions: StoredRoadmapSession[],
) {
  const currentSession = roadmapSessions[0];

  return {
    currentUnit: currentSession?.unit ?? "",
    currentChapter: currentSession?.chapter ?? "",
    currentTopic: currentSession?.topic ?? "",
    activeSessionNumber: currentSession?.sessionNumber ?? 1,
    activeSessionStatus: currentSession?.status ?? "IN_PROGRESS",
    sessionsCompleted: 0,
    sessionsRemaining: roadmapSessions.length,
    curriculumCompletionPercent: 0,
    learningObjectivesCompleted: [],
    updatedAt: new Date().toISOString(),
  } satisfies StoredClassProgress;
}

export function createReviewId() {
  return randomUUID();
}

async function readLocalClassCurriculum(classId: string) {
  const recordPath = getClassRecordPath(classId);
  const rawRecord = await readFile(recordPath, "utf8");
  return normalizeRecord(JSON.parse(rawRecord));
}

async function readAllLocalClassCurriculums() {
  let entries;

  try {
    entries = await readdir(dataRoot, { withFileTypes: true });
  } catch {
    return [];
  }

  const records: StoredCurriculumClass[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    try {
      records.push(await readClassCurriculum(entry.name));
    } catch {
      // Ignore unreadable legacy folders while scanning join codes.
    }
  }

  return records;
}

export async function readClassCurriculum(classId: string) {
  if (isMySqlConfigured()) {
    const mysqlRecord = await readClassRecordFromMySql(classId);

    if (mysqlRecord) {
      return normalizeRecord(mysqlRecord);
    }
  }

  return readLocalClassCurriculum(classId);
}

export async function readAllClassCurriculums() {
  const localRecords = await readAllLocalClassCurriculums();

  if (!isMySqlConfigured()) {
    return localRecords;
  }

  const mysqlRecords = await readAllClassRecordsFromMySql();
  const byId = new Map<string, StoredCurriculumClass>();

  for (const record of localRecords) {
    byId.set(record.id, record);
  }

  for (const record of mysqlRecords) {
    byId.set(record.id, normalizeRecord(record));
  }

  return Array.from(byId.values());
}

export async function findClassByJoinCode(joinCode: string) {
  const normalizedJoinCode = normalizeClassJoinCode(joinCode);

  if (!normalizedJoinCode) {
    return null;
  }

  const records = await readAllClassCurriculums();
  return (
    records.find(
      (record) =>
        normalizeClassJoinCode(record.classJoinCode) === normalizedJoinCode,
    ) ?? null
  );
}

export function updateStudentLearningProfile(
  profile: StoredStudentProfile,
  attempt: StoredStudentAttempt,
) {
  const previousAttempts = profile.learningProfile.completedAssessments;
  const score =
    attempt.maxScore > 0 ? (attempt.totalScore / attempt.maxScore) * 100 : 0;
  const masteryByObjective = {
    ...profile.learningProfile.masteryByObjective,
  };

  for (const [objective, value] of Object.entries(
    attempt.objectivePerformance,
  )) {
    const prior = masteryByObjective[objective] ?? value;
    masteryByObjective[objective] = Math.round((prior + value) / 2);
  }

  const weakObjectives = Object.entries(masteryByObjective)
    .filter(([, value]) => value < 70)
    .map(([objective]) => objective);

  return {
    ...profile.learningProfile,
    masteryByObjective,
    weakObjectives,
    completedAssessments: previousAttempts + 1,
    averageScore: Math.round(
      (profile.learningProfile.averageScore * previousAttempts + score) /
        (previousAttempts + 1),
    ),
    nextReviewItems: weakObjectives.slice(0, 5),
    neuralConnectionsStrengthened:
      profile.learningProfile.neuralConnectionsStrengthened +
      Object.values(attempt.objectivePerformance).filter((value) => value >= 70)
        .length,
  } satisfies StudentLearningProfile;
}

export async function writeClassCurriculum(record: StoredCurriculumClass) {
  const recordPath = getClassRecordPath(record.id);
  await mkdir(path.dirname(recordPath), { recursive: true });
  const normalizedRecord = {
    ...record,
    classJoinCode: record.classJoinCode || createClassJoinCode(record.id),
    classPublicName: record.classPublicName || record.className,
    classPerformanceSummary: buildClassPerformanceSummary(record),
  } satisfies StoredCurriculumClass;
  await writeClassRecordToMySql(normalizedRecord);
  await writeJsonAtomic(recordPath, normalizedRecord);
  return path.relative(process.cwd(), recordPath);
}

export async function persistClassCurriculum(
  record: Omit<
    StoredCurriculumClass,
    | "uploadedPdfs"
    | "classJoinCode"
    | "classPublicName"
    | "teacherDisplayName"
    | "studentProfiles"
    | "publishedAssignments"
    | "studentAttempts"
    | "classPerformanceSummary"
  > &
    Partial<
      Pick<
        StoredCurriculumClass,
        | "classJoinCode"
        | "classPublicName"
        | "teacherDisplayName"
        | "studentProfiles"
        | "publishedAssignments"
        | "studentAttempts"
        | "classPerformanceSummary"
      >
    > & {
      textbookPdfs: File[];
    },
) {
  const classRoot = path.join(dataRoot, record.id);
  const uploadsRoot = path.join(classRoot, "uploads");
  await mkdir(uploadsRoot, { recursive: true });

  const uploadedPdfs: StoredUploadedPdf[] = [];

  for (const [index, file] of record.textbookPdfs.entries()) {
    const storedName = safeFileName(file.name, `textbook-${index + 1}.pdf`);
    const storedPath = path.join(uploadsRoot, storedName);
    const arrayBuffer = await file.arrayBuffer();
    await writeFile(storedPath, Buffer.from(arrayBuffer));

    uploadedPdfs.push({
      originalName: file.name || `textbook-${index + 1}.pdf`,
      storedPath: path.relative(process.cwd(), storedPath),
      mimeType: file.type || "application/pdf",
      size: file.size,
    });
  }

  const curriculumRecord: StoredCurriculumClass = {
    ...record,
    classJoinCode: record.classJoinCode || createClassJoinCode(record.id),
    classPublicName: record.classPublicName || record.className,
    studentProfiles: record.studentProfiles ?? [],
    publishedAssignments: record.publishedAssignments ?? [],
    studentAttempts: record.studentAttempts ?? [],
    classPerformanceSummary:
      record.classPerformanceSummary ??
      buildClassPerformanceSummary({
        studentProfiles: record.studentProfiles ?? [],
        studentAttempts: record.studentAttempts ?? [],
      }),
    uploadedPdfs,
  };

  const recordPath = await writeClassCurriculum(curriculumRecord);

  return {
    record: curriculumRecord,
    recordPath,
  };
}
