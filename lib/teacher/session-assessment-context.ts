import "server-only";

import type { StoredCurriculumClass } from "@/lib/teacher/curriculum-store";

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function readNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function readStringArray(value: unknown) {
  return Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
}

function readActivities(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item, index) => {
    const activity = readObject(item);

    return {
      name: readString(activity.name, `Activity ${index + 1}`),
      timingMinutes: readNumber(activity.timingMinutes),
      timelineSummary: readString(activity.timelineSummary),
      activityType: readString(activity.activityType, "LEARNING"),
      teacherInstructions: readString(activity.teacherInstructions),
      studentTasks: readString(activity.studentTasks),
      neuroscienceRationale: readString(activity.neuroscienceRationale),
    };
  });
}

function readSessionFromPlan(plan: unknown) {
  const planObject = readObject(plan);
  const currentSession = readObject(planObject.currentSession);
  const sessionNumber = Number(currentSession.sessionNumber);

  if (!Number.isInteger(sessionNumber) || sessionNumber < 1) {
    return null;
  }

  return {
    sessionNumber,
    topic: readString(currentSession.topic),
    learningObjectives: readStringArray(currentSession.learningObjectives),
    successCriteria: readStringArray(currentSession.successCriteria),
    assessmentMethods: readStringArray(currentSession.assessmentMethods),
    teacherInstructions: readStringArray(currentSession.teacherInstructions),
    studentTasks: readStringArray(currentSession.studentTasks),
    homework: readString(currentSession.homework),
    resources: readStringArray(currentSession.resources),
    activities: readActivities(currentSession.activities),
  };
}

export function buildSessionAssessmentContext(
  record: StoredCurriculumClass,
  requestedSessionNumber?: number,
) {
  const targetSessionNumber =
    requestedSessionNumber && Number.isInteger(requestedSessionNumber)
      ? requestedSessionNumber
      : record.progress.activeSessionNumber;
  const roadmapSession = record.roadmapSessions.find(
    (session) => session.sessionNumber === targetSessionNumber,
  );

  if (!roadmapSession) {
    throw new Error("Session was not found in this class roadmap.");
  }

  if (roadmapSession.locked || roadmapSession.status === "NOT_STARTED") {
    throw new Error("Locked future sessions cannot be assessed yet.");
  }

  const planCandidates = [
    record.latestAdaptivePlan,
    ...record.generatedLessonPlans.slice().reverse(),
  ];
  const session = planCandidates
    .map(readSessionFromPlan)
    .find((item) => item?.sessionNumber === targetSessionNumber);

  if (!session) {
    throw new Error("No implemented lesson plan was found for this session.");
  }

  const teacherOutcome = record.sessionHistory.find(
    (review) => review.sessionNumber === targetSessionNumber,
  );

  return {
    classId: record.id,
    className: record.className,
    subject: record.subject,
    methodologyId: record.methodologyId,
    proficiencyLevel: record.proficiencyLevel,
    students: record.students,
    sessionLengthMinutes: record.sessionLengthMinutes,
    curriculumPosition: record.curriculumPosition,
    classPerformanceSummary: record.classPerformanceSummary,
    session: {
      ...session,
      unit: roadmapSession.unit,
      chapter: roadmapSession.chapter,
      roadmapSummary: roadmapSession.summary,
      status: roadmapSession.status,
    },
    teacherOutcome: teacherOutcome
      ? {
          wasCompleted: teacherOutcome.wasCompleted,
          coveredText: teacherOutcome.coveredText,
          notCompletedText: teacherOutcome.notCompletedText,
          progressPercent: teacherOutcome.progressPercent,
          struggledConcepts: teacherOutcome.struggledConcepts,
          skippedActivities: teacherOutcome.skippedActivities,
          teacherNotes: teacherOutcome.teacherNotes,
        }
      : null,
  };
}

export type SessionAssessmentContext = ReturnType<
  typeof buildSessionAssessmentContext
>;
