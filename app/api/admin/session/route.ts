import { NextResponse, type NextRequest } from "next/server";

import { adminCookieName, verifyAdminSessionToken } from "@/lib/admin/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const session = verifyAdminSessionToken(
    request.cookies.get(adminCookieName)?.value,
  );

  return NextResponse.json({
    authenticated: Boolean(session),
    username: session?.username,
  });
}
