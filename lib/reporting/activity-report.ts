import "server-only";

import { readActivityEvents, type ActivityEvent } from "@/lib/reporting/activity-log";
import {
  readAllClassCurriculums,
  type StoredCurriculumClass,
  type StoredStudentAttempt,
} from "@/lib/teacher/curriculum-store";

type ObjectiveCount = {
  objective: string;
  count: number;
};

export type ClassActivityReport = {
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

export type TeacherActivityReport = {
  generatedAt: string;
  scope: "teacher" | "admin";
  teacherSessionId?: string;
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

function scorePercent(attempt: StoredStudentAttempt) {
  return attempt.maxScore > 0
    ? Math.round((attempt.totalScore / attempt.maxScore) * 100)
    : 0;
}

function averageAttemptScore(attempts: StoredStudentAttempt[]) {
  if (attempts.length === 0) {
    return 0;
  }

  return Math.round(
    attempts.reduce((sum, attempt) => sum + scorePercent(attempt), 0) /
      attempts.length,
  );
}

function countWeakObjectives(records: StoredCurriculumClass[]) {
  const counts = new Map<string, number>();

  for (const record of records) {
    for (const student of record.studentProfiles) {
      if (student.status !== "ACTIVE") {
        continue;
      }

      for (const objective of student.learningProfile.weakObjectives) {
        counts.set(objective, (counts.get(objective) ?? 0) + 1);
      }
    }
  }

  return Array.from(counts.entries())
    .map(([objective, count]) => ({ objective, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 8);
}

function latestClassEvent(classId: string, events: ActivityEvent[]) {
  return events.find((event) => event.classId === classId)?.timestamp;
}

function buildClassReport(record: StoredCurriculumClass, events: ActivityEvent[]) {
  const activeStudents = record.studentProfiles.filter(
    (student) => student.status === "ACTIVE",
  ).length;

  return {
    classId: record.id,
    className: record.classPublicName ?? record.className,
    classJoinCode: record.classJoinCode,
    activeStudents,
    sessionsCompleted: record.progress.sessionsCompleted,
    curriculumCompletionPercent: record.progress.curriculumCompletionPercent,
    publishedAssignments: record.publishedAssignments.filter(
      (assignment) => assignment.status === "PUBLISHED",
    ).length,
    submittedAttempts: record.studentAttempts.length,
    averageScore: averageAttemptScore(record.studentAttempts),
    weakObjectives: countWeakObjectives([record]),
    lastActivityAt: latestClassEvent(record.id, events),
  } satisfies ClassActivityReport;
}

async function buildActivityReport({
  scope,
  teacherSessionId,
}: {
  scope: "teacher" | "admin";
  teacherSessionId?: string;
}) {
  const allRecords = await readAllClassCurriculums();
  const records = teacherSessionId
    ? allRecords.filter((record) => record.teacherSessionId === teacherSessionId)
    : allRecords;
  const classIds = records.map((record) => record.id);
  const recentEvents =
    scope === "teacher"
      ? await readActivityEvents({
          teacherSessionId,
          classIds,
          limit: 100,
        })
      : await readActivityEvents({
          limit: 250,
        });
  const allAttempts = records.flatMap((record) => record.studentAttempts);
  const activeStudents = records.reduce(
    (sum, record) =>
      sum +
      record.studentProfiles.filter((student) => student.status === "ACTIVE")
        .length,
    0,
  );

  return {
    generatedAt: new Date().toISOString(),
    scope,
    teacherSessionId,
    totals: {
      teacherCount: new Set(
        records
          .map((record) => record.teacherSessionId)
          .filter((value): value is string => Boolean(value)),
      ).size,
      classCount: records.length,
      activeStudents,
      generatedLessonPlans: records.filter((record) =>
        Boolean(record.latestAdaptivePlan),
      ).length,
      sessionReviews: records.reduce(
        (sum, record) => sum + record.sessionHistory.length,
        0,
      ),
      publishedAssignments: records.reduce(
        (sum, record) =>
          sum +
          record.publishedAssignments.filter(
            (assignment) => assignment.status === "PUBLISHED",
          ).length,
        0,
      ),
      submittedAttempts: allAttempts.length,
      averageScore: averageAttemptScore(allAttempts),
      loggedEvents: recentEvents.length,
      teacherOperations: recentEvents.filter(
        (event) => event.actorRole === "Teacher",
      ).length,
      studentOperations: recentEvents.filter(
        (event) => event.actorRole === "Student",
      ).length,
    },
    weakObjectives: countWeakObjectives(records),
    classReports: records.map((record) => buildClassReport(record, recentEvents)),
    recentEvents,
  } satisfies TeacherActivityReport;
}

export async function buildTeacherActivityReport(teacherSessionId: string) {
  return buildActivityReport({
    scope: "teacher",
    teacherSessionId,
  });
}

export async function buildAdminActivityReport() {
  return buildActivityReport({
    scope: "admin",
  });
}
