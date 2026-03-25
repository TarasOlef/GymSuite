import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string || "dummy", {
    apiVersion: "2026-02-25.clover",
  });

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const { routineId } = await req.json();

    // 🚨 GUEST MODE / DEVELOPMENT BYPASS
    if (!user) {
      // If no session, check if it's the known guest ID or if we want to allow it for testing
      console.log("🛠️ GUEST CHECKOUT ATTEMPTED");
      return NextResponse.json({ 
        url: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/dashboard?success=true` 
      });
    }

    // Idempotency: UserId + RoutineId (optional)
    const idempotencyKey = routineId ? `${user.id}-${routineId}` : undefined;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price: process.env.STRIPE_PRICE_ID!,
          quantity: 1,
        },
      ],
      mode: "payment",
      allow_promotion_codes: true,
      success_url: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/dashboard?success=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/dashboard?canceled=true`,
      client_reference_id: user.id,
      metadata: {
        userId: user.id,
        routineId: routineId || "none",
        planType: "gymsuite_one_time",
      },
    }, { idempotencyKey });

    return NextResponse.json({ url: session.url });
  } catch (err: any) {
    console.error("[Stripe checkout error]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
