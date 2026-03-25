-- ============================================================
-- GymSuite Fitness — Atomic PRO Unlock RPC
-- ============================================================

CREATE OR REPLACE FUNCTION update_profile_to_pro(p_user_id uuid, p_session_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER -- Needs to bypass RLS to update if called from server webhook
AS $$
BEGIN
  -- We assume standard Supabase auth ID format
  UPDATE public.profiles
  SET is_pro = true,
      updated_at = NOW()
  WHERE id = p_user_id;

  -- (Optional) If we had a transactions table we would INSERT here to ensure atomicity
  -- INSERT INTO public.transactions (user_id, stripe_session_id) VALUES (p_user_id, p_session_id);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile with ID % not found', p_user_id;
  END IF;
END;
$$;
