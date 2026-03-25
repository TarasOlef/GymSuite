"use server";

import { createClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/supabase/server";

export async function renameRoutine(routineId: string, newName: string): Promise<{ ok: true } | { error: string }> {
  try {
    const user = await requireUser();
    const trimmed = newName.trim();
    if (!trimmed) return { error: "El nombre no puede estar vacío." };

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      return { error: "Falta configuración de Supabase (service role)." };
    }

    // Admin client: asegura persistencia aunque RLS bloquee updates desde el cliente.
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const { data: routineRow, error: selectError } = await supabaseAdmin
      .from("routines")
      .select("json_content")
      .eq("id", routineId)
      .eq("user_id", user.id)
      .single();

    if (selectError || !routineRow) {
      return { error: "No pudimos localizar tu rutina para renombrarla." };
    }

    const currentJson = routineRow.json_content as Record<string, unknown>;
    const nextJson = {
      ...currentJson,
      title: trimmed,
      routine_name: trimmed,
    };

    const { error: updateError } = await supabaseAdmin
      .from("routines")
      .update({
        json_content: nextJson,
      })
      .eq("id", routineId)
      .eq("user_id", user.id);

    if (updateError) {
      return { error: updateError.message ?? "Error al actualizar el nombre." };
    }

    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error inesperado al renombrar la rutina.";
    return { error: msg };
  }
}

