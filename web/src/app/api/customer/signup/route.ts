import { NextResponse, type NextRequest } from "next/server";
import { getClientIp } from "@/lib/sqlite/admin-auth";
import {
  clearCustomerLoginAttempts,
  consumeCustomerLoginAttempt,
  createCustomer,
} from "@/lib/sqlite/database";
import {
  hashCustomerPassword,
  setCustomerSessionCookie,
} from "@/lib/sqlite/customer-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > 16_384) {
    return NextResponse.json({ error: "The sign-up details are too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send valid sign-up details." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Send valid sign-up details." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLocaleLowerCase() : "";
  const rawPhone = typeof input.phone === "string" ? input.phone.trim() : "";
  const phone = rawPhone.replace(/\D/g, "");
  const address = typeof input.address === "string" ? input.address.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const confirmPassword =
    typeof input.confirmPassword === "string" ? input.confirmPassword : "";

  if (
    fullName.length < 1 ||
    fullName.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    !/^[0-9+() -]{10,18}$/.test(rawPhone) ||
    phone.length < 10 ||
    phone.length > 13 ||
    address.length < 5 ||
    address.length > 500 ||
    password.length < 8 ||
    password.length > 256 ||
    password !== confirmPassword
  ) {
    return NextResponse.json(
      { error: "Check your name, email, phone, address, and password details." },
      { status: 400 },
    );
  }

  const attempt = consumeCustomerLoginAttempt(getClientIp(request), email);
  if (!attempt.allowed) {
    return NextResponse.json(
      { error: "Too many account attempts. Please try again in 15 minutes." },
      { status: 429 },
    );
  }

  try {
    const customer = createCustomer({
      fullName,
      email,
      phone,
      address,
      passwordHash: hashCustomerPassword(password),
    });
    if (!customer) {
      return NextResponse.json(
        { error: "An account already uses this email. Please sign in instead." },
        { status: 409 },
      );
    }

    clearCustomerLoginAttempts(attempt.keyHash);
    const response = NextResponse.json({ customer }, { status: 201 });
    setCustomerSessionCookie(response, customer.id);
    return response;
  } catch (error) {
    console.error("Customer registration failed.", error);
    return NextResponse.json(
      { error: "We could not create your account. Please try again." },
      { status: 500 },
    );
  }
}
