import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Destino por defecto tras iniciar sesión: si el perfil no completó el onboarding
 * y no tiene rutinas guardadas, se envía al flujo por pasos (/onboarding).
 */
export async function resolvePostLoginDefaultPath(
  userId: string,
  supabase: SupabaseClient
): Promise<string> {
  // Regla principal de producto: sesión activa sin rutinas => onboarding steps.
  const { count, error: countErr } = await supabase
    .from("routines")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  if (!countErr && typeof count === "number" && count === 0) {
    return "/onboarding";
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    return "/dashboard";
  }

  // Sin fila en profiles (cuenta recién creada / trigger pendiente): ir a los steps.
  if (!profile) {
    return "/onboarding";
  }

  if (countErr || count === null) {
    return "/onboarding";
  }

  return "/dashboard";
}

/** Misma lógica usando el cliente servidor (Server Components / acciones). */
export async function resolvePostLoginDefaultPathForServer(userId: string): Promise<string> {
  const supabase = await createClient();
  return resolvePostLoginDefaultPath(userId, supabase);
}
