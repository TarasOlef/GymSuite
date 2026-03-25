import { createClient, requireUser, requireCredits } from "@/lib/supabase/server";
import DashboardShell from "@/features/workout/DashboardShell";
import { redirect } from "next/navigation";
import { workoutService } from "@/services/workoutService";

/**
 * Dashboard de Bienvenida (hub) cuando el usuario no tiene plan activo.
 */
export default async function DashboardWelcomePage() {
  let user;
  try {
    user = await requireUser();
  } catch {
    redirect("/login");
  }

  const userWithMeta = await requireCredits();
  const routines = await workoutService.getAllRoutines(user.id);
  if (routines.length === 0) {
    redirect("/onboarding");
  }
  const meta = (userWithMeta as { user_metadata?: unknown }).user_metadata;
  const fullName =
    meta && typeof (meta as { full_name?: unknown }).full_name === "string"
      ? (meta as { full_name: string }).full_name
      : "Atleta";
  const avatarUrl =
    meta && typeof (meta as { avatar_url?: unknown }).avatar_url === "string"
      ? (meta as { avatar_url: string }).avatar_url
      : null;

  const supabase = await createClient();
  const { data: profileRow } = await supabase.from("profiles").select("is_pro").eq("id", user.id).single();
  const profileIsPro = Boolean((profileRow as { is_pro?: boolean } | null)?.is_pro);

  return (
    <DashboardShell
      userId={user.id}
      allRoutines={[]}
      unlockedRoutineIds={[]}
      profileIsPro={profileIsPro}
      profile={{
        fullName,
        avatarUrl,
      }}
    />
  );
}

