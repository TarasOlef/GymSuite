"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function useProStatus(userId: string, initialPro: boolean) {
  const [isPro, setIsPro] = useState(initialPro);

  useEffect(() => {
    // SSR Realtime Safeguard
    if (typeof window === 'undefined') return;

    // If we're already PRO from server, no need to subscribe for unlocks
    // But maybe if we implement cancelations, we keep it. For now, it's a 1-time purchase.
    if (initialPro) return;

    try {
      const supabase = createClient();
      
      // Subscribe to changes on the specific user's profile row
      const channel = supabase
        .channel("profiles_changes")
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "profiles",
            filter: `id=eq.${userId}`,
          },
          (payload) => {
            console.log("Realtime Profile Update received:", payload.new);
            if (payload.new && payload.new.is_pro) {
              setIsPro(true);
            }
          }
        )
        .subscribe((status) => {
          if (status !== 'SUBSCRIBED') {
            console.warn("Realtime subscription status:", status);
          }
        });

      return () => {
        supabase.removeChannel(channel).catch(console.error);
      };
    } catch (e) {
      console.error("Realtime initialization failed. Falling back to initial state.", e);
    }
  }, [userId, initialPro]);

  return isPro;
}
