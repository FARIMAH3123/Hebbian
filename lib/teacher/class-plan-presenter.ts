import { buildAssessmentCoachState } from "@/lib/teacher/assessment";
import {
  buildClassPerformanceSummary,
  sanitizeStudentProfile,
  type StoredCurriculumClass,
} from "@/lib/teacher/curriculum-store";
import { getTeacherMethodology } from "@/lib/teacher/pedagogy";

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim() ? value : fallback;
}

export function hasGeneratedClassPlan(record: StoredCurriculumClass) {
  const latestPlan = readObject(record.latestAdaptivePlan);
  const currentSession = readObject(latestPlan.currentSession);

  return Boolean(
    readString(currentSession.topic) || Array.isArray(currentSession.activities),
  );
}

export function toTeacherClassSummary(record: StoredCurriculumClass) {
  const activeStudents = record.studentProfiles.filter(
    (student) => student.status === "ACTIVE",
  ).length;

  return {
    classId: record.id,
    className: record.className,
    classJoinCode: record.classJoinCode,
    classPublicName: record.classPublicName ?? record.className,
    teacherDisplayName: record.teacherDisplayName ?? "",
    subject: record.subject,
    createdAt: record.createdAt,
    hasGeneratedPlan: hasGeneratedClassPlan(record),
    activeStudents,
    completedSessions: record.progress.sessionsCompleted,
    currentTopic: record.progress.currentTopic,
  };
}

export function toTeacherClassPlan(record: StoredCurriculumClass) {
  const latestPlan = readObject(record.latestAdaptivePlan);

  if (!hasGeneratedClassPlan(record)) {
    return null;
  }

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
    courseOverview: latestPlan.courseOverview ?? {
      remainingJourneySummary: "Course roadmap is available inside the class.",
      startingPoint: record.curriculumPosition,
    },
    roadmap: Array.isArray(latestPlan.roadmap)
      ? latestPlan.roadmap
      : record.roadmapSessions.map((session) => ({
          sessionNumber: session.sessionNumber,
          unit: session.unit,
          chapter: session.chapter,
          topic: session.topic,
          summary: session.summary,
        })),
    currentSession: latestPlan.currentSession,
    adaptationProtocol: readString(
      latestPlan.adaptationProtocol,
      "Submit a session review before generating the next detailed session.",
    ),
  };
}
