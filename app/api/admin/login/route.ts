import { NextResponse, type NextRequest } from "next/server";

import {
  adminCookieName,
  adminSessionMaxAgeSeconds,
  createAdminSessionToken,
  verifyAdminCredentials,
} from "@/lib/admin/auth";
import { logActivityEventSafe } from "@/lib/reporting/activity-log";

export const runtime = "nodejs";

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: NextRequest) {
  const payload = (await request.json().catch(() => null)) as
    | Record<string, unknown>
    | null;
  const username = readString(payload?.username);
  const password =
    typeof payload?.password === "string" ? payload.password : "";

  if (!verifyAdminCredentials(username, password)) {
    return NextResponse.json(
      {
        success: false,
        message: "نام کاربری یا رمز عبور مدیر درست نیست.",
      },
      { status: 401 },
    );
  }

  await logActivityEventSafe({
    actorRole: "System",
    actorId: username,
    actorDisplayName: "Hebbian Admin",
    eventType: "ADMIN_LOGIN",
    eventLabel: "Admin login",
    summary: "Admin session started.",
  });

  const response = NextResponse.json({
    success: true,
    message: "ورود مدیر انجام شد.",
  });

  response.cookies.set({
    name: adminCookieName,
    value: createAdminSessionToken(username),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: adminSessionMaxAgeSeconds,
  });

  return response;
}
