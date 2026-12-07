import { NextResponse, type NextRequest } from "next/server";
import {
  clearCustomerSessionCookie,
  getCustomerFromRequest,
} from "@/lib/sqlite/customer-auth";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  const customer = getCustomerFromRequest(request);
  return NextResponse.json({ authenticated: customer !== null, customer });
}

export function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  clearCustomerSessionCookie(response);
  return response;
}
