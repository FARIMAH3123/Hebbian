import { NextResponse, type NextRequest } from "next/server";

import {
  createReviewId,
  readClassCurriculum,
  writeClassCurriculum,
  type PublishedAssignment,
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

function readStringArray(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function buildQuestionObjectiveMap(
  assessment: { sections: Array<{ questions: Array<{ id: string }> }> },
  objectives: string[],
) {
  const questions = assessment.sections.flatMap((section) => section.questions);

  return Object.fromEntries(
    questions.map((question, index) => [
      question.id,
      objectives[index % objectives.length] ?? "General objective",
    ]),
  );
}

export async function POST(request: NextRequest) {
  try {
    const payload = readObject(await request.json());
    const classId = readString(payload.classId);
    const sourceAssessmentId = readString(payload.sourceAssessmentId);
    const title = readString(payload.title);
    const dueDate = readString(payload.dueDate) || undefined;
    const requestedTargets = readStringArray(payload.targetStudentIds);

    if (!classId || !sourceAssessmentId) {
      return NextResponse.json(
        { success: false, message: "Class id and assessment id are required." },
        { status: 400 },
      );
    }

    const record = await readClassCurriculum(classId);
    const assessment = record.assessmentHistory.find(
      (item) => item.id === sourceAssessmentId,
    );

    if (!assessment) {
      return NextResponse.json(
        { success: false, message: "Assessment was not found for this class." },
        { status: 404 },
      );
    }

    const activeStudentIds = record.studentProfiles
      .filter((student) => student.status === "ACTIVE")
      .map((student) => student.id);

    if (activeStudentIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No active students are enrolled in this class yet.",
        },
        { status: 400 },
      );
    }

    const targetStudentIds =
      requestedTargets.length > 0
        ? requestedTargets.filter((studentId) =>
            activeStudentIds.includes(studentId),
          )
        : activeStudentIds;

    if (targetStudentIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Select at least one active student for this assignment.",
        },
        { status: 400 },
      );
    }

    const objectives = readStringArray(payload.objectives);
    const resolvedObjectives =
      objectives.length > 0 ? objectives : assessment.coveredUnits;

    if (resolvedObjectives.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "At least one learning objective is required.",
        },
        { status: 400 },
      );
    }

    const assignment: PublishedAssignment = {
      id: createReviewId(),
      classId: record.id,
      sourceAssessmentId: assessment.id,
      title: title || assessment.title,
      objectives: resolvedObjectives,
      questionObjectiveMap: buildQuestionObjectiveMap(
        {
          sections: assessment.sections,
        },
        resolvedObjectives,
      ),
      deliveryMode: assessment.deliveryMode ?? "HOMEWORK",
      targetStudentIds,
      dueDate,
      status: "PUBLISHED",
      createdAt: new Date().toISOString(),
    };

    record.publishedAssignments = [...record.publishedAssignments, assignment];
    await writeClassCurriculum(record);
    await logActivityEventSafe({
      actorRole: "Teacher",
      actorId: record.teacherSessionId,
      actorDisplayName: record.teacherDisplayName,
      teacherSessionId: record.teacherSessionId,
      classId: record.id,
      className: record.className,
      eventType: "ASSIGNMENT_PUBLISHED",
      eventLabel: "Assessment published",
      summary: `Published ${assignment.title} to ${targetStudentIds.length} student(s).`,
      metadata: {
        sourceAssessmentId,
        targetStudentCount: targetStudentIds.length,
        objectiveCount: resolvedObjectives.length,
        dueDate,
      },
      performance: {
        activeStudents: activeStudentIds.length,
        submittedAttempts: record.studentAttempts.length,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Assessment published to enrolled students.",
      assignment,
      publishedAssignments: record.publishedAssignments,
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
