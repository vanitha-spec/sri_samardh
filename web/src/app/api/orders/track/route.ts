import { NextResponse, type NextRequest } from "next/server";
import { trackPickupOrder } from "@/lib/sqlite/database";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send valid tracking details." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Send valid tracking details." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const orderId = typeof input.orderId === "string" ? input.orderId.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const rawPhone = typeof input.phone === "string" ? input.phone.trim() : "";
  const phone = rawPhone.replace(/\D/g, "");
  if (
    !/^[0-9a-f-]{36}$/i.test(orderId) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !/^[0-9+() -]{10,18}$/.test(rawPhone) ||
    phone.length < 10 ||
    phone.length > 13
  ) {
    return NextResponse.json({ error: "Enter the order ID, email, and phone used at checkout." }, { status: 400 });
  }

  try {
    const result = trackPickupOrder(orderId, email, phone);
    return NextResponse.json({ order: result });
  } catch (error) {
    console.error("Order tracking failed.", error);
    return NextResponse.json({ error: "Order tracking is temporarily unavailable." }, { status: 500 });
  }
}
