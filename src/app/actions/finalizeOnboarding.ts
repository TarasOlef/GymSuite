"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { OnboardingData } from "@/types/onboarding";
import type { UserPreferences } from "@/types/database";
import type { UserAssessment } from "@/types/titanium";

interface FinalizePayload {
  data: OnboardingData;
  publicUrl: string; // Pre-uploaded URL from client
  userId: string;
}

export async function finalizeOnboarding(payload: FinalizePayload): Promise<{ error?: string }> {
  const supabase = await createClient();

  const { data, publicUrl, userId } = payload;

  // 2. Build the preferences object from the store data
  const preferences: UserPreferences = {
    goal:
      data.goal === "strength"
        ? "build_muscle"
        : data.goal === "tone"
        ? "lose_weight"
        : "stay_active",
    level: data.level === "beg" ? "beginner" : "advanced",
    days_per_week: (data.days ?? 3) as UserPreferences["days_per_week"],
    session_duration_minutes: (data.time ?? 45) as UserPreferences["session_duration_minutes"],

    // GymSuite Apex — biomechanical protocol saved into profiles.preferences
    ...(data.assessment
      ? ({
          biomechanicalLimits: (data.assessment as UserAssessment).biomechanicalLimits ?? undefined,
          gymArchetype: (data.assessment as UserAssessment).gymArchetype ?? undefined,
          nutritionChallenge: (data.assessment as UserAssessment).nutritionChallenge ?? undefined,
          technicalLevel: (data.assessment as UserAssessment).technicalLevel ?? undefined,
          travelTimeWindow: (data.assessment as UserAssessment).travelTimeWindow ?? undefined,
          travelStressSensitivity: (data.assessment as UserAssessment).travelStressSensitivity ?? undefined,
          travelLocation: (data.assessment as UserAssessment).travelLocation ?? undefined,
          stayDuration: (data.assessment as UserAssessment).stayDuration ?? undefined,
          daysPerWeek: (data.assessment as UserAssessment).daysPerWeek ?? undefined,
        } as Partial<UserPreferences>)
      : {}),
  };

  // 3. Upsert profile row
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const client = supabase as any;
  const { error: profileError } = await client
    .from("profiles")
    .update({
      full_name: data.name ?? null,
      ...(publicUrl ? { avatar_url: publicUrl } : {}),
      preferences,
      onboarding_completed: true,
    })
    .eq("id", userId);

  if (profileError) {
    console.error("[finalizeOnboarding] Profile upsert failed:", profileError);
    return { error: profileError.message };
  }

  return { error: undefined };
}
