import "server-only";

import { createHmac, timingSafeEqual } from "crypto";

export const adminCookieName = "hebbian_admin_session";
export const adminSessionMaxAgeSeconds = 60 * 60 * 8;

export type AdminSession = {
  username: string;
  issuedAt: number;
  expiresAt: number;
};

const fallbackAdminUsername = "admin@hebbian.local";

function getAdminUsername() {
  return process.env.ADMIN_USERNAME?.trim() || fallbackAdminUsername;
}

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD?.trim() ?? "";
}

function getSessionSecret() {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    `${getAdminUsername()}:${getAdminPassword()}:local-hebbian-admin`
  );
}

function base64UrlEncode(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signPayload(encodedPayload: string) {
  return createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
}

function constantTimeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function verifyAdminCredentials(username: string, password: string) {
  return username.trim() === getAdminUsername() && password === getAdminPassword();
}

export function createAdminSessionToken(username: string) {
  const now = Date.now();
  const session = {
    username,
    issuedAt: now,
    expiresAt: now + adminSessionMaxAgeSeconds * 1000,
  } satisfies AdminSession;
  const encodedPayload = base64UrlEncode(JSON.stringify(session));
  const signature = signPayload(encodedPayload);

  return `${encodedPayload}.${signature}`;
}

export function verifyAdminSessionToken(token?: string | null) {
  if (!token) {
    return null;
  }

  const [encodedPayload, signature] = token.split(".");

  if (!encodedPayload || !signature) {
    return null;
  }

  if (!constantTimeEqual(signature, signPayload(encodedPayload))) {
    return null;
  }

  try {
    const session = JSON.parse(base64UrlDecode(encodedPayload)) as AdminSession;

    if (
      session.username !== getAdminUsername() ||
      !Number.isFinite(session.expiresAt) ||
      session.expiresAt < Date.now()
    ) {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}
