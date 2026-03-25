import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

/**
 * Handle Auth Initiation (POST & GET)
 * Supporting GET prevents 405 errors on mobile reloads/redirects.
 */
export async function GET(request: Request) {
  return handleAuth(request);
}

export async function POST(request: Request) {
  return handleAuth(request);
}

async function handleAuth(request: Request) {
  const requestUrl = new URL(request.url);
  const supabase = await createClient();

  console.log('--- [AUTH INITIATION START] ---');
  console.log('Method:', request.method);
  console.log('Origin:', requestUrl.origin);
  console.log('RedirectTo target:', `${requestUrl.origin}/auth/callback`);

  // Initiate Google OAuth
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${requestUrl.origin}/auth/callback`,
      queryParams: {
        access_type: "offline",
        prompt: "consent",
      },
    },
  });

  if (error) {
    console.error("[AUTH ERROR] signInWithOAuth failed:", error.message);
    return NextResponse.redirect(`${requestUrl.origin}/login?error=auth-failed`);
  }

  if (!data.url) {
    console.error("[AUTH ERROR] No URL returned from Supabase");
    return NextResponse.redirect(`${requestUrl.origin}/login?error=no-url`);
  }

  console.log('Redirigiendo a Supabase OAuth:', data.url);

  // Redirect to Supabase's OAuth URL
  return NextResponse.redirect(data.url);
}
