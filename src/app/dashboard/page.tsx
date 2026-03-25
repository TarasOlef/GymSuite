import { createClient, requireUser, requireCredits } from "@/lib/supabase/server";
import { workoutService } from "@/services/workoutService";
import DashboardShell from "@/features/workout/DashboardShell";
import { redirect } from "next/navigation";

/**
 * Dashboard Page (Server Component)
 * Build-safe implementation for Next.js 16.
 */
export default async function DashboardPage() {
  let user;
  try {
    user = await requireUser();
  } catch {
    redirect("/login");
  }

  const userWithMeta = await requireCredits();
  const meta = (userWithMeta as { user_metadata?: unknown }).user_metadata;
  const fullName =
    meta && typeof (meta as { full_name?: unknown }).full_name === "string"
      ? (meta as { full_name: string }).full_name
      : "Atleta";
  const avatarUrl =
    meta && typeof (meta as { avatar_url?: unknown }).avatar_url === "string"
      ? (meta as { avatar_url: string }).avatar_url
      : null;

  // Fetch ALL routines via Titanium Workout Service
  const routines = await workoutService.getAllRoutines(user.id);
  if (routines.length === 0) {
    redirect("/onboarding");
  }

  // Fetch unlocked routines from profile preferences
  const supabase = await createClient();
  const { data: profileData } = await supabase
    .from("profiles")
    .select("preferences, is_pro")
    .eq("id", user.id)
    .single();

  const profileRow = profileData as { preferences?: { unlocked_routines?: unknown }; is_pro?: boolean } | null;
  const profileIsPro = Boolean(profileRow?.is_pro);

  const unlockedRoutineIds = Array.isArray(profileRow?.preferences?.unlocked_routines)
    ? (profileRow.preferences!.unlocked_routines as unknown[]).filter((x): x is string => typeof x === "string")
    : [];

  return (
    <DashboardShell 
      userId={user.id}
      allRoutines={routines}
      unlockedRoutineIds={unlockedRoutineIds}
      profileIsPro={profileIsPro}
      profile={{ 
        fullName,
        avatarUrl,
      }} 
    />
  );
}
