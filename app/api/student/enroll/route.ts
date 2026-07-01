import { NextResponse, type NextRequest } from "next/server";

import {
  createReviewId,
  createStudentSessionToken,
  findClassByJoinCode,
  hashStudentSessionToken,
  sanitizeStudentProfile,
  writeClassCurriculum,
  type StoredStudentProfile,
} from "@/lib/teacher/curriculum-store";
import { logActivityEventSafe } from "@/lib/reporting/activity-log";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeDisplayName(value: string) {
  return value.replace(/\s+/g, " ").slice(0, 80);
}

export async function POST(request: NextRequest) {
  try {
    const payload = readObject(await request.json());
    const classJoinCode = readString(payload.classJoinCode);
    const displayName = normalizeDisplayName(readString(payload.displayName));
    const age = Number(payload.age);
    const englishLearningGoal = readString(payload.englishLearningGoal)
      .replace(/\s+/g, " ")
      .slice(0, 240);

    if (
      !classJoinCode ||
      displayName.length < 2 ||
      !Number.isInteger(age) ||
      age < 5 ||
      age > 100 ||
      englishLearningGoal.length < 3
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Class code, student name, age, and English learning goal are required.",
        },
        { status: 400 },
      );
    }

    const record = await findClassByJoinCode(classJoinCode);

    if (!record) {
      return NextResponse.json(
        {
          success: false,
          message: "No class was found with this code.",
        },
        { status: 404 },
      );
    }

    const sessionToken = createStudentSessionToken();
    const student: StoredStudentProfile = {
      id: createReviewId(),
      classId: record.id,
      displayName,
      age,
      englishLearningGoal,
      joinedAt: new Date().toISOString(),
      status: "ACTIVE",
      sessionTokenHash: hashStudentSessionToken(sessionToken),
      learningProfile: {
        masteryByObjective: {},
        weakObjectives: [],
        completedAssessments: 0,
        averageScore: 0,
        nextReviewItems: [],
        neuralConnectionsStrengthened: 0,
      },
    };

    record.studentProfiles = [...record.studentProfiles, student];
    await writeClassCurriculum(record);
    await logActivityEventSafe({
      actorRole: "Student",
      actorId: student.id,
      actorDisplayName: student.displayName,
      teacherSessionId: record.teacherSessionId,
      classId: record.id,
      className: record.className,
      eventType: "STUDENT_ENROLLED",
      eventLabel: "Student joined class",
      summary: `${student.displayName} joined ${record.className}.`,
      metadata: {
        age,
        englishLearningGoalProvided: Boolean(englishLearningGoal),
      },
      performance: {
        completedAssessments: 0,
        averageScore: 0,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Student enrolled in class.",
      sessionToken,
      student: sanitizeStudentProfile(student),
      classInfo: {
        classId: record.id,
        className: record.classPublicName ?? record.className,
        teacherDisplayName: record.teacherDisplayName ?? "Hebbian Teacher",
      },
    });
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
