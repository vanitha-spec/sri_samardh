import { NextResponse, type NextRequest } from "next/server";
import {
  clearAdminSessionCookie,
  isAdminSessionValid,
  setAdminSessionCookie,
  verifyAdminPassword,
  getClientIp,
} from "@/lib/sqlite/admin-auth";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  return NextResponse.json({ authenticated: isAdminSessionValid(request) });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a valid sign-in request." }, { status: 400 });
  }
  const password =
    body && typeof body === "object" && "password" in body
      ? (body as { password?: unknown }).password
      : undefined;
  if (typeof password !== "string" || password.length === 0 || password.length > 256) {
    return NextResponse.json({ error: "Enter the admin password." }, { status: 400 });
  }

  try {
    if (!verifyAdminPassword(password, getClientIp(request))) {
      return NextResponse.json(
        { error: "Invalid password or too many sign-in attempts. Try again later." },
        { status: 401 },
      );
    }
    const response = NextResponse.json({ authenticated: true });
    setAdminSessionCookie(response);
    return response;
  } catch (error) {
    console.error("Admin sign-in failed.", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Admin sign-in is unavailable.",
      },
      { status: 503 },
    );
  }
}

export function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  clearAdminSessionCookie(response);
  return response;
}
