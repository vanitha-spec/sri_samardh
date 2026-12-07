import { NextResponse, type NextRequest } from "next/server";
import { getCustomerFromRequest } from "@/lib/sqlite/customer-auth";
import { updateCustomerProfile } from "@/lib/sqlite/database";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest) {
  const customer = getCustomerFromRequest(request);
  if (!customer) {
    return NextResponse.json({ error: "Sign in before updating your profile." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send valid profile details." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Send valid profile details." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const rawPhone = typeof input.phone === "string" ? input.phone.trim() : "";
  const phone = rawPhone.replace(/\D/g, "");
  const address = typeof input.address === "string" ? input.address.trim() : "";

  if (
    fullName.length < 1 ||
    fullName.length > 120 ||
    phone.length < 10 ||
    phone.length > 13 ||
    address.length < 5 ||
    address.length > 500
  ) {
    return NextResponse.json(
      { error: "Check your name, phone number, and address." },
      { status: 400 },
    );
  }

  try {
    const updated = updateCustomerProfile(customer.id, { fullName, phone, address });
    if (!updated) {
      return NextResponse.json({ error: "Your account could not be found." }, { status: 404 });
    }
    return NextResponse.json({ customer: updated });
  } catch (error) {
    console.error("Customer profile update failed.", error);
    return NextResponse.json(
      { error: "We could not update your profile. Please try again." },
      { status: 500 },
    );
  }
}
