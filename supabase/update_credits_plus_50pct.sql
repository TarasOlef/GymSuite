-- ============================================================
-- GymSuite Fitness — Increase credits by +50%
-- ============================================================
--
-- Applies to existing users:
--   new_credits = ceil(current_credits * 1.5)
--   capped at 20
--
-- Example:
--   1 -> 2
--   2 -> 3
--   3 -> 5

UPDATE public.profiles
SET free_scans_left = LEAST(20, CEIL(free_scans_left * 1.5)::INT);

