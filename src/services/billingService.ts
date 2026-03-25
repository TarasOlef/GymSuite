import { createClient } from "@/lib/supabase/server";

/**
 * Service to manage Billing and PRO subscriptions.
 * Abstracts Stripe logic and PRO state checking.
 */
export const billingService = {

  /**
   * Retrieves securely the current PRO status of a designated user.
   */
  async checkProStatus(userId: string): Promise<boolean> {
    const supabase = await createClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: profile, error } = await (supabase as any)
      .from("profiles")
      .select("is_pro")
      .eq("id", userId)
      .single();

    if (error || !profile) {
      console.error("[billingService] Error checking PRO status:", error?.message);
      return false;
    }

    return Boolean(profile.is_pro);
  }
};
