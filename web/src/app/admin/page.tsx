import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const metadata = {
  title: "Shop Admin | Sri Samardh",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminDashboard />;
}
