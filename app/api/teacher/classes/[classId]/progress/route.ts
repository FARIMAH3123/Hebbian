import { NextResponse, type NextRequest } from "next/server";

import { buildAssessmentCoachState } from "@/lib/teacher/assessment";
import {
  buildClassPerformanceSummary,
  readClassCurriculum,
  sanitizeStudentProfile,
} from "@/lib/teacher/curriculum-store";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

type RouteContext = {
  params: Promise<{
    classId: string;
  }>;
};

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { classId } = await context.params;
    const record = await readClassCurriculum(classId);

    return NextResponse.json({
      success: true,
      classId: record.id,
      className: record.className,
      progress: record.progress,
      roadmapSessions: record.roadmapSessions,
      sessionHistory: record.sessionHistory,
      teacherFeedbackHistory: record.teacherFeedbackHistory,
      regenerationHistory: record.regenerationHistory,
      assessmentPreferences: record.assessmentPreferences,
      assessmentHistory: record.assessmentHistory,
      assessmentCoach: buildAssessmentCoachState(
        record.roadmapSessions,
        record.assessmentHistory,
      ),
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
