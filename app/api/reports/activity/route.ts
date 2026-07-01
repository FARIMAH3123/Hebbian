import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      message: "Activity reports have moved to the admin panel.",
    },
    { status: 410 },
  );
}
