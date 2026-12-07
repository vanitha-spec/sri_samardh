import { CustomerAuthForm } from "@/components/CustomerAuthForm";
import { getCurrentCustomer } from "@/lib/customer-session";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Create account | Sri Samardh",
  robots: { index: false, follow: false },
};

export default async function SignUpPage() {
  if (await getCurrentCustomer()) redirect("/");
  return <CustomerAuthForm mode="signup" />;
}
