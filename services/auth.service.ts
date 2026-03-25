import { createClient } from "@/lib/supabase/client";
import type { ProfileRow, Database } from "@/types/database";

const supabase = createClient();

// -------------------------------------------------------
// OAuth — Google
// -------------------------------------------------------

/**
 * Initiates Google OAuth flow.
 * `redirectTo` uses the app origin dynamically so it works both on localhost
 * and when installed as a PWA on iOS (where the origin differs).
 */
export async function signInWithGoogle(): Promise<void> {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_SUPABASE_URL!;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback`,
      queryParams: {
        // Request offline access so Supabase can refresh the token
        access_type: "offline",
        prompt: "consent",
      },
    },
  });

  if (error) {
    throw new Error(`Google sign-in failed: ${error.message}`);
  }
}

// -------------------------------------------------------
// Sign out
// -------------------------------------------------------

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(`Sign-out failed: ${error.message}`);
}

// -------------------------------------------------------
// Profile helpers
// -------------------------------------------------------

/**
 * Fetches the profile row for a given user ID.
 * Throws if the query fails; returns null if not found.
 */
export async function getProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null; // row not found
    throw new Error(`Failed to fetch profile: ${error.message}`);
  }

  return data as ProfileRow;
}

/**
 * Partially updates the current user's profile.
 */
export async function updateProfile(
  userId: string,
  patch: Partial<Omit<ProfileRow, "id">>
): Promise<void> {
  // We use `as unknown as never` as a deliberate escape hatch here.
  // The Supabase typed client resolves update() to `never` when the Database
  // generic includes tables with constrained Update types — a known TS limitation.
  // The argument shape is validated by our own ProfileRow type above.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const client = supabase as any;
  const { error } = await client.from("profiles").update(patch).eq("id", userId);

  if (error) throw new Error(`Failed to update profile: ${error.message}`);
}
