-- ============================================================
-- Supabase SQL — append to schema.sql or run separately
-- ============================================================

-- Atomic credit decrement function.
-- Called via supabase.rpc('decrement_free_scan', { p_user_id: uuid })
-- Only decrements if free_scans_left > 0 to prevent going negative.
CREATE OR REPLACE FUNCTION public.decrement_free_scan(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET    free_scans_left = GREATEST(0, free_scans_left - 1)
  WHERE  id = p_user_id
    AND  free_scans_left > 0;
END;
$$;
