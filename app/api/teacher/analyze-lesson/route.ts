import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    route: "/api/teacher/analyze-lesson",
    status: "planned",
    method: "POST",
  });
}

export async function POST() {
  return NextResponse.json(
    {
      error: "not_implemented",
      message:
        "Gemini lesson-plan analysis is planned for Phase 2. This route is reserved for multipart uploads with file, gradeLevel, and optional classId fields.",
    },
    { status: 501 },
  );
}
