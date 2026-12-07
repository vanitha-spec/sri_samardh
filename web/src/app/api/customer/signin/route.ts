import { NextResponse, type NextRequest } from "next/server";
import { getClientIp } from "@/lib/sqlite/admin-auth";
import {
  authenticateCustomer,
  setCustomerSessionCookie,
} from "@/lib/sqlite/customer-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send valid sign-in details." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Send valid sign-in details." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const email = typeof input.email === "string" ? input.email.trim().toLocaleLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    password.length < 1 ||
    password.length > 256
  ) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  try {
    const customer = authenticateCustomer(email, password, getClientIp(request));
    if (!customer) {
      return NextResponse.json(
        { error: "Email or password is incorrect, or sign-in attempts are temporarily limited." },
        { status: 401 },
      );
    }

    const response = NextResponse.json({ customer });
    setCustomerSessionCookie(response, customer.id);
    return response;
  } catch (error) {
    console.error("Customer sign-in failed.", error);
    return NextResponse.json(
      { error: "Sign-in is temporarily unavailable. Please try again." },
      { status: 500 },
    );
  }
}
