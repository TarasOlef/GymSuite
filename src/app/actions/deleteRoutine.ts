"use server";

import { createClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/supabase/server";

export async function deleteRoutine(
  routineId: string
): Promise<{ ok: true } | { error: string }> {
  try {
    const user = await requireUser();
    if (!routineId || routineId.trim().length === 0) {
      return { error: "Rutina inválida." };
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      return { error: "Falta configuración de Supabase (service role)." };
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    // Seguridad: aseguramos propiedad de la rutina antes de eliminar.
    const { data: row, error: selectError } = await supabaseAdmin
      .from("routines")
      .select("id")
      .eq("id", routineId)
      .eq("user_id", user.id)
      .single();

    if (selectError || !row) {
      return { error: "No pudimos localizar esa rutina." };
    }

    const { error: deleteError } = await supabaseAdmin
      .from("routines")
      .delete()
      .eq("id", routineId)
      .eq("user_id", user.id);

    if (deleteError) {
      return { error: deleteError.message ?? "No se pudo eliminar la rutina." };
    }

    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error inesperado al eliminar la rutina.";
    return { error: msg };
  }
}

