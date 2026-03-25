import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { resolvePostLoginDefaultPath } from "@/lib/auth/postLoginRedirect";

/**
 * GET /auth/callback
 * Las cookies de sesión deben escribirse en la MISMA NextResponse que hace el redirect.
 * Si se usa solo `cookies()` de next/headers, en producción el redirect puede ir sin Set-Cookie
 * → sesión solo en cliente, SSR del dashboard sin usuario → pantalla negra / bucles.
 */
function sanitizeNextPath(next: string | null | undefined): string {
  const fallback = "/dashboard";
  if (!next) return fallback;
  const n = next.trim();
  if (!n.startsWith("/") || n.startsWith("//")) return fallback;
  return n;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");

  const nextFromQuery = requestUrl.searchParams.get("next");
  const nextFromCookie = request.cookies.get("gymsuite_auth_next")?.value;
  const next = sanitizeNextPath(
    nextFromQuery ?? (nextFromCookie ? decodeURIComponent(nextFromCookie) : null)
  );

  if (!code) {
    console.error("[AUTH CALLBACK] Sin code OAuth");
    return NextResponse.redirect(new URL("/?error=auth_callback_failed", request.url));
  }

  const redirectUrl = new URL(next, request.url);
  const response = NextResponse.redirect(redirectUrl);

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.session) {
      console.error("[AUTH CALLBACK] exchange:", error?.message);
      return NextResponse.redirect(new URL("/?error=auth_callback_failed", request.url));
    }

    const onboardingCookie = request.cookies.get("gymsuite_onboarding");
    if (onboardingCookie) {
      try {
        const decoded = decodeURIComponent(onboardingCookie.value);
        const prefs = JSON.parse(decoded) as Record<string, unknown>;

        const assessment = (prefs?.assessment ?? {}) as Record<string, unknown>;

        const preferences = {
          goal:
            prefs.goal === "strength"
              ? "build_muscle"
              : prefs.goal === "tone"
                ? "lose_weight"
                : "stay_active",
          level: prefs.level === "beg" ? "beginner" : "advanced",
          days_per_week: (prefs.days as number) ?? 3,
          session_duration_minutes: (prefs.time as number) ?? 45,
          ...(assessment
            ? {
                biomechanicalLimits: assessment.biomechanicalLimits,
                gymArchetype: assessment.gymArchetype,
                nutritionChallenge: assessment.nutritionChallenge,
                technicalLevel: assessment.technicalLevel,
                travelTimeWindow: assessment.travelTimeWindow,
                travelStressSensitivity: assessment.travelStressSensitivity,
                travelLocation: assessment.travelLocation,
                stayDuration: assessment.stayDuration,
                daysPerWeek: assessment.daysPerWeek,
              }
            : {}),
        };

        await supabase
          .from("profiles")
          .update({
            full_name: (typeof prefs.name === "string" ? prefs.name : null) || null,
            preferences,
            onboarding_completed: true,
          })
          .eq("id", data.session.user.id);

        response.cookies.delete("gymsuite_onboarding");
      } catch (e) {
        console.error("[AUTH CALLBACK] onboarding cookie:", e);
      }
    }

    if (next === "/dashboard") {
      const destination = await resolvePostLoginDefaultPath(
        data.session.user.id,
        supabase
      );
      if (destination !== "/dashboard") {
        response.headers.set(
          "Location",
          new URL(destination, request.url).toString()
        );
      }
    }

    response.cookies.delete("gymsuite_auth_next");

    return response;
  } catch (err) {
    console.error("[AUTH CALLBACK] excepción:", err);
    return NextResponse.redirect(new URL("/?error=auth_callback_failed", request.url));
  }
}
