import { AccountEditor } from "@/components/AccountEditor";
import { getCurrentCustomer } from "@/lib/customer-session";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Your account | Sri Samardh",
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const customer = await getCurrentCustomer();
  if (!customer) redirect("/signin");

  return (
    <main className="content-section">
      <p className="eyebrow">YOUR ACCOUNT</p>
      <h1>Account details</h1>
      <p className="muted-copy">These details are saved for your pickup orders.</p>
      <AccountEditor customer={customer} />
    </main>
  );
}
