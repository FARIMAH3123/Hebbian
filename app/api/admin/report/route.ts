import { NextResponse, type NextRequest } from "next/server";

import { adminCookieName, verifyAdminSessionToken } from "@/lib/admin/auth";
import { buildAdminActivityReport } from "@/lib/reporting/activity-report";

export const runtime = "nodejs";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

export async function GET(request: NextRequest) {
  const session = verifyAdminSessionToken(
    request.cookies.get(adminCookieName)?.value,
  );

  if (!session) {
    return NextResponse.json(
      {
        success: false,
        message: "Admin login is required.",
      },
      { status: 401 },
    );
  }

  try {
    return NextResponse.json({
      success: true,
      report: await buildAdminActivityReport(),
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
