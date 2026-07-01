import { NextResponse, type NextRequest } from "next/server";

import {
  hashStudentSessionToken,
  readAllClassCurriculums,
  sanitizeStudentProfile,
} from "@/lib/teacher/curriculum-store";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

function readBearerToken(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";

  if (authorization.toLowerCase().startsWith("bearer ")) {
    return authorization.slice(7).trim();
  }

  return request.nextUrl.searchParams.get("token")?.trim() ?? "";
}

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function readStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function readNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function buildCurrentSessionMaterial(record: {
  latestAdaptivePlan: unknown;
  progress: {
    activeSessionNumber: number;
    currentTopic: string;
  };
}) {
  const latestPlan = readObject(record.latestAdaptivePlan);
  const currentSession = readObject(latestPlan.currentSession);
  const topic = readString(currentSession.topic, record.progress.currentTopic);

  if (!topic) {
    return null;
  }

  const activities = Array.isArray(currentSession.activities)
    ? currentSession.activities.map((item, index) => {
        const activity = readObject(item);

        return {
          name: readString(activity.name, `Activity ${index + 1}`),
          timingMinutes: readNumber(activity.timingMinutes, 0),
          timelineSummary: readString(activity.timelineSummary),
          studentTasks: readString(activity.studentTasks),
          activityType: readString(activity.activityType, "LEARNING"),
        };
      })
    : [];

  return {
    sessionNumber: readNumber(
      currentSession.sessionNumber,
      record.progress.activeSessionNumber,
    ),
    topic,
    learningObjectives: readStringArray(currentSession.learningObjectives),
    successCriteria: readStringArray(currentSession.successCriteria),
    liveClass: {
      activities,
      assessmentMethods: readStringArray(currentSession.assessmentMethods),
    },
    homework: {
      task: readString(currentSession.homework),
      practiceTasks: readStringArray(currentSession.studentTasks),
      resources: readStringArray(currentSession.resources),
    },
  };
}

export async function GET(request: NextRequest) {
  try {
    const token = readBearerToken(request);

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "Student session token is required.",
        },
        { status: 401 },
      );
    }

    const tokenHash = hashStudentSessionToken(token);
    const records = await readAllClassCurriculums();

    for (const record of records) {
      const student = record.studentProfiles.find(
        (profile) =>
          profile.sessionTokenHash === tokenHash && profile.status === "ACTIVE",
      );

      if (!student) {
        continue;
      }

      const assignments = record.publishedAssignments
        .filter(
          (assignment) =>
            assignment.status === "PUBLISHED" &&
            assignment.targetStudentIds.includes(student.id),
        )
        .map((assignment) => {
          const assessment = record.assessmentHistory.find(
            (item) => item.id === assignment.sourceAssessmentId,
          );
          const attempt = record.studentAttempts.find(
            (item) =>
              item.assignmentId === assignment.id && item.studentId === student.id,
          );

          return {
            ...assignment,
            assessment: assessment
              ? {
                  id: assessment.id,
                  title: assessment.title,
                  durationMinutes: assessment.durationMinutes,
                  totalPoints: assessment.totalPoints,
                  studentInstructions: assessment.studentInstructions,
                  sections: assessment.sections,
                }
              : null,
            attempt: attempt ?? null,
          };
        });

      return NextResponse.json({
        success: true,
        classInfo: {
          classId: record.id,
          className: record.classPublicName ?? record.className,
          teacherDisplayName: record.teacherDisplayName ?? "Hebbian Teacher",
          progress: record.progress,
        },
        student: sanitizeStudentProfile(student),
        currentSessionMaterial: buildCurrentSessionMaterial(record),
        assignments,
      });
    }

    return NextResponse.json(
      {
        success: false,
        message: "Student session was not found.",
      },
      { status: 401 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
      },
      { status: 500 },
    );
  }
}
