import { NextResponse, type NextRequest } from "next/server";

import { readClassCurriculum } from "@/lib/teacher/curriculum-store";
import {
  toTeacherClassPlan,
  toTeacherClassSummary,
} from "@/lib/teacher/class-plan-presenter";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    classId: string;
  }>;
};

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { classId } = await context.params;
    const record = await readClassCurriculum(classId);

    return NextResponse.json({
      success: true,
      classSummary: toTeacherClassSummary(record),
      classPlan: toTeacherClassPlan(record),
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
