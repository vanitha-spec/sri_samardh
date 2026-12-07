import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { clearAdminLoginAttempts, consumeAdminLoginAttempt } from "./database";

const COOKIE_NAME = "sri-samardh-admin";
const SESSION_DURATION_SECONDS = 8 * 60 * 60;

function getSessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "Admin login is not configured. Set ADMIN_PASSWORD and an ADMIN_SESSION_SECRET of at least 32 characters in web/.env.local.",
    );
  }
  return secret;
}

function signaturesMatch(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function sign(expiration: string) {
  return createHmac("sha256", getSessionSecret())
    .update(`admin:${expiration}`)
    .digest("base64url");
}

export function isAdminSessionValid(request: NextRequest) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return false;
  const [expiration, signature, extra] = token.split(".");
  if (!expiration || !signature || extra !== undefined) return false;
  if (!/^\d+$/.test(expiration) || Number(expiration) <= Math.floor(Date.now() / 1000)) {
    return false;
  }
  try {
    return signaturesMatch(signature, sign(expiration));
  } catch {
    return false;
  }
}

export function setAdminSessionCookie(response: NextResponse) {
  const expiration = String(Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS);
  response.cookies.set(COOKIE_NAME, `${expiration}.${sign(expiration)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearAdminSessionCookie(response: NextResponse) {
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

export function verifyAdminPassword(password: string, ip: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 12) {
    throw new Error(
      "Admin login is not configured. Set an ADMIN_PASSWORD of at least 12 characters and an ADMIN_SESSION_SECRET of at least 32 characters in web/.env.local.",
    );
  }
  const attempt = consumeAdminLoginAttempt(ip);
  if (!attempt.allowed) return false;
  const matches = signaturesMatch(
    createHmac("sha256", getSessionSecret()).update(password).digest("hex"),
    createHmac("sha256", getSessionSecret()).update(expected).digest("hex"),
  );
  if (matches) clearAdminLoginAttempts(attempt.keyHash);
  return matches;
}

export function getClientIp(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("x-real-ip")?.trim() || forwarded || "unknown";
}
