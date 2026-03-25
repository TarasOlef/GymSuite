import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import type { StripeTypes } from "@/types/stripe.types";
import { headers } from "next/headers";

export async function POST(req: Request) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string || "dummy", {
    apiVersion: "2026-02-25.clover",
  });

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string || "http://dummy",
    process.env.SUPABASE_SERVICE_ROLE_KEY as string || "dummy"
  );

  const body = await req.text();
  const signature = (await headers()).get("Stripe-Signature") as string;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET as string;

  let event: StripeTypes.WebhookEvent;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: any) {
    console.error(`⚠️ Webhook signature verification failed.`, err.message);
    return NextResponse.json({ error: `Webhook Error: ${err.message}` }, { status: 400 });
  }

  // Handle the event
  switch (event.type) {
    case "checkout.session.completed":
      const session = event.data.object as StripeTypes.SessionCompletedPayload;
      
      const userId = session.metadata?.userId || session.client_reference_id;
      
      if (!userId) {
        console.error("No userId found in session metadata");
        break;      
      }

      console.log(`[Stripe Webhook] Completing order for user ${userId}, routine ${session.metadata?.routineId}`);

      const routineId = session.metadata?.routineId;

      // Siempre persistimos el estado de compra:
      // - Desbloqueo de la rutina (si llega routineId válido)
      // - Y marcamos `is_pro = true` para que no se pierda la versión de pago al reiniciar
      //   (fallback robusto cuando routineId no llega o preferences no están como esperamos).
      {
        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("preferences")
          .eq("id", userId)
          .single();

        const rawPrefs = profile?.preferences;
        const prefsObj =
          rawPrefs && typeof rawPrefs === "object" && !Array.isArray(rawPrefs) ? (rawPrefs as Record<string, unknown>) : {};

        const unlockedRaw = (prefsObj?.unlocked_routines as unknown) ?? [];
        const unlocked = Array.isArray(unlockedRaw) ? (unlockedRaw as unknown[]).filter((x) => typeof x === "string") : [];

        const canUnlockRoutine = typeof routineId === "string" && routineId !== "none" && routineId !== "new";
        const nextUnlocked = canUnlockRoutine && !unlocked.includes(routineId) ? [...unlocked, routineId] : unlocked;

        const { error: updateError } = await supabaseAdmin
          .from("profiles")
          .update({
            is_pro: true,
            preferences: {
              ...prefsObj,
              unlocked_routines: nextUnlocked,
            },
          })
          .eq("id", userId);

        if (updateError) {
          console.error("[Supabase Update Error]", updateError);
          return NextResponse.json({ error: "Database update failed" }, { status: 500 });
        }

        if (!canUnlockRoutine) {
          console.warn(`[Stripe Webhook] RoutineId inválido/no aplicable. RoutineId: ${routineId}`);
        } else {
          console.log(`[Stripe Webhook] Unlocking routine ${routineId} for user ${userId}`);
        }
      }

      break;
    
    case "checkout.session.async_payment_failed":
      const failedSession = event.data.object as StripeTypes.SessionCompletedPayload;
      console.warn(`[Stripe Webhook] Payment failed for session ${failedSession.id}`);
      // You could notify user via email here or update DB state if pending
      break;

    default:
      console.log(`Unhandled event type ${event.type}`);
  }

  return NextResponse.json({ received: true });
}
