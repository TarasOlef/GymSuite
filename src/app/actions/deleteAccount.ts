"use server";

import { createClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/supabase/server";

/**
 * Elimina la cuenta del usuario autenticado: fotos en Storage (gym-photos)
 * y usuario en Auth. Las tablas public (profiles, routines, workout_sessions)
 * se limpian por ON DELETE CASCADE desde auth.users.
 */
export async function deleteAccount(): Promise<{ ok: true } | { error: string }> {
  try {
    const user = await requireUser();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      return { error: "Falta configuración del servidor (Supabase)." };
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const folder = user.id;
    const { data: objects, error: listErr } = await admin.storage.from("gym-photos").list(folder, {
      limit: 1000,
    });

    if (listErr) {
      console.error("[deleteAccount] list gym-photos:", listErr.message);
    } else if (objects && objects.length > 0) {
      const paths = objects.map((o) => `${folder}/${o.name}`);
      const { error: rmErr } = await admin.storage.from("gym-photos").remove(paths);
      if (rmErr) {
        console.error("[deleteAccount] remove gym-photos:", rmErr.message);
      }
    }

    const { error: delErr } = await admin.auth.admin.deleteUser(user.id);
    if (delErr) {
      return { error: delErr.message || "No se pudo eliminar la cuenta." };
    }

    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error al eliminar la cuenta.";
    return { error: msg };
  }
}
