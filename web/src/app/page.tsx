import { Shopfront } from "@/components/Shopfront";
import { getCurrentCustomer } from "@/lib/customer-session";
import { listCategories, listProducts } from "@/lib/sqlite/database";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function Home() {
  if (!(await getCurrentCustomer())) redirect("/signin");
  return (
    <Shopfront
      categories={listCategories()}
      products={listProducts()}
    />
  );
}
