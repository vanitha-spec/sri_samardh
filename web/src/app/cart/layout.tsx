import { getCurrentCustomer } from "@/lib/customer-session";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

export default async function CartLayout({ children }: { children: ReactNode }) {
  if (!(await getCurrentCustomer())) redirect("/signin");
  return children;
}
