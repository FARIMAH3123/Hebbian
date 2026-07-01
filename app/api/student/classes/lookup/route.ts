import { NextResponse, type NextRequest } from "next/server";

import { findClassByJoinCode } from "@/lib/teacher/curriculum-store";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get("code") ?? "";
    const record = await findClassByJoinCode(code);

    if (!record) {
      return NextResponse.json(
        {
          success: false,
          message: "No class was found with this code.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      classInfo: {
        classId: record.id,
        className: record.classPublicName ?? record.className,
        teacherDisplayName: record.teacherDisplayName ?? "Hebbian Teacher",
        proficiencyLevel: record.proficiencyLevel,
        activeStudents: record.studentProfiles.filter(
          (student) => student.status === "ACTIVE",
        ).length,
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
