import { NextResponse, type NextRequest } from "next/server";
import {
  PickupOrderValidationError,
  placePickupOrder,
} from "@/lib/sqlite/database";
import { getCustomerFromRequest } from "@/lib/sqlite/customer-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const customer = getCustomerFromRequest(request);
  if (!customer) {
    return NextResponse.json({ error: "Sign in before placing a pickup order." }, { status: 401 });
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(length) && length > 16_384) {
    return NextResponse.json({ error: "The order is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send valid order details." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Send valid order details." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const notes =
    typeof input.notes === "string" && input.notes.trim() ? input.notes.trim() : null;
  const items = input.items;
  if (
    (notes !== null && notes.length > 1000) ||
    (input.paymentMethod !== "cash_at_pickup" && input.paymentMethod !== "upi_at_pickup") ||
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 50
  ) {
    return NextResponse.json({ error: "Check the customer and pickup order details." }, { status: 400 });
  }
  const validatedItems: { productId: string; quantity: number }[] = [];
  for (const item of items) {
    if (
      !item ||
      typeof item !== "object" ||
      !("id" in item) ||
      typeof item.id !== "string" ||
      !("quantity" in item) ||
      typeof item.quantity !== "number" ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 99
    ) {
      return NextResponse.json({ error: "The cart contains an invalid item." }, { status: 400 });
    }
    validatedItems.push({ productId: item.id, quantity: item.quantity });
  }

  try {
    const order = placePickupOrder({
      customerId: customer.id,
      customerName: customer.full_name,
      email: customer.email,
      phone: customer.phone,
      notes,
      paymentMethod: input.paymentMethod,
      items: validatedItems,
    });
    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    if (error instanceof PickupOrderValidationError) {
      return NextResponse.json(
        { error: "An item is unavailable or no longer has a confirmed price. Refresh the menu and try again." },
        { status: 409 },
      );
    }
    console.error("Pickup order submission failed.", error);
    return NextResponse.json(
      { error: "We could not submit your pickup order. Please try again." },
      { status: 500 },
    );
  }
}
