import { CustomerAuthForm } from "@/components/CustomerAuthForm";
import { getCurrentCustomer } from "@/lib/customer-session";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Sign in | Sri Samardh",
  robots: { index: false, follow: false },
};

export default async function SignInPage() {
  if (await getCurrentCustomer()) redirect("/");
  return <CustomerAuthForm mode="signin" />;
}
