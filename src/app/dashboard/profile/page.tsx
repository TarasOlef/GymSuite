import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import Dashboard from "@/features/profile/Dashboard";

export default async function DashboardProfilePage() {
  try {
    await requireUser();
  } catch {
    redirect("/login");
  }

  return <Dashboard />;
}

