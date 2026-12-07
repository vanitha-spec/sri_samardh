import { cookies } from "next/headers";
import { CUSTOMER_COOKIE_NAME, getCustomerFromToken } from "@/lib/sqlite/customer-auth";

export async function getCurrentCustomer() {
  const cookieStore = await cookies();
  return getCustomerFromToken(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value);
}
