import { NextResponse, type NextRequest } from "next/server";

import {
  buildClassPerformanceSummary,
  readClassCurriculum,
  sanitizeStudentProfile,
  writeClassCurriculum,
} from "@/lib/teacher/curriculum-store";
import { logActivityEventSafe } from "@/lib/reporting/activity-log";

type RouteContext = {
  params: Promise<{
    classId: string;
  }>;
};

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { classId } = await context.params;
    const record = await readClassCurriculum(classId);

    return NextResponse.json({
      success: true,
      classId: record.id,
      className: record.className,
      classJoinCode: record.classJoinCode,
      classPublicName: record.classPublicName ?? record.className,
      studentProfiles: record.studentProfiles.map(sanitizeStudentProfile),
      publishedAssignments: record.publishedAssignments,
      studentAttempts: record.studentAttempts,
      classPerformanceSummary: buildClassPerformanceSummary(record),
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

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { classId } = await context.params;
    const payload = readObject(await request.json());
    const studentId =
      typeof payload.studentId === "string" ? payload.studentId.trim() : "";
    const nextStatus = payload.status === "ARCHIVED" ? "ARCHIVED" : "ACTIVE";

    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "Student id is required." },
        { status: 400 },
      );
    }

    const record = await readClassCurriculum(classId);
    const targetStudent = record.studentProfiles.find(
      (student) => student.id === studentId,
    );

    if (!targetStudent) {
      return NextResponse.json(
        { success: false, message: "Student was not found in this class." },
        { status: 404 },
      );
    }

    record.studentProfiles = record.studentProfiles.map((student) =>
      student.id === studentId ? { ...student, status: nextStatus } : student,
    );
    await writeClassCurriculum(record);
    await logActivityEventSafe({
      actorRole: "Teacher",
      actorId: record.teacherSessionId,
      actorDisplayName: record.teacherDisplayName,
      teacherSessionId: record.teacherSessionId,
      classId: record.id,
      className: record.className,
      eventType: "STUDENT_STATUS_UPDATED",
      eventLabel: "Student roster status updated",
      summary: `${targetStudent.displayName} was marked ${nextStatus}.`,
      metadata: {
        studentId,
        nextStatus,
      },
      performance: {
        activeStudents: record.studentProfiles.filter(
          (student) => student.status === "ACTIVE",
        ).length,
      },
    });

    return NextResponse.json({
      success: true,
      studentProfiles: record.studentProfiles.map(sanitizeStudentProfile),
      classPerformanceSummary: buildClassPerformanceSummary(record),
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
