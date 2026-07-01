import { NextResponse, type NextRequest } from "next/server";

import { adminCookieName, verifyAdminSessionToken } from "@/lib/admin/auth";
import { logActivityEventSafe } from "@/lib/reporting/activity-log";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const session = verifyAdminSessionToken(
    request.cookies.get(adminCookieName)?.value,
  );

  if (session) {
    await logActivityEventSafe({
      actorRole: "System",
      actorId: session.username,
      actorDisplayName: "Hebbian Admin",
      eventType: "ADMIN_LOGOUT",
      eventLabel: "Admin logout",
      summary: "Admin session ended.",
    });
  }

  const response = NextResponse.json({
    success: true,
    message: "خروج مدیر انجام شد.",
  });

  response.cookies.set({
    name: adminCookieName,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  return response;
}
