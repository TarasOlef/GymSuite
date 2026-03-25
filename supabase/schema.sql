-- ============================================================
-- GymSuite Fitness — Supabase SQL Schema
-- Run this entire block in the Supabase SQL Editor
-- ============================================================

-- -------------------------------------------------------
-- 1. TABLES
-- -------------------------------------------------------

-- Profiles: one-to-one with auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id                    UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email                 TEXT UNIQUE NOT NULL,
  full_name             TEXT,
  avatar_url            TEXT,
  is_pro                BOOLEAN NOT NULL DEFAULT FALSE,
  free_scans_left       INT     NOT NULL DEFAULT 2 CHECK (free_scans_left >= 0 AND free_scans_left <= 20),
  onboarding_completed  BOOLEAN NOT NULL DEFAULT FALSE,
  preferences           JSONB,           -- { goal, level, days_per_week, session_duration }
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Routines: AI-generated workout cards linked to a profile
CREATE TABLE IF NOT EXISTS public.routines (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  image_url        TEXT NOT NULL,
  equipment_found  TEXT[]  NOT NULL DEFAULT '{}',
  json_content     JSONB   NOT NULL,    -- RoutineJSON (exercises, sets, reps, rest, etc.)
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------------
-- 2. HELPER FUNCTION — keep updated_at fresh on profiles
-- -------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE PROCEDURE public.set_updated_at();

-- -------------------------------------------------------
-- 3. AUTO-CREATE PROFILE ON SIGN UP
-- -------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER          -- runs with owner privileges so it can write to public.profiles
SET search_path = public  -- pin search_path to avoid hijacking
AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (
    NEW.id,
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING; -- idempotent: safe to retry
  RETURN NEW;
END;
$$;

-- Attach to auth.users insert (requires superuser; works in Supabase SQL Editor)
DROP TRIGGER IF EXISTS trg_on_auth_user_created ON auth.users;
CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE PROCEDURE public.handle_new_user();

-- -------------------------------------------------------
-- 4. ROW LEVEL SECURITY
-- -------------------------------------------------------

-- Enable RLS on both tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routines ENABLE ROW LEVEL SECURITY;

-- ---- profiles policies ----

-- Users can only see their own row
CREATE POLICY "profiles: select own"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

-- Users can only update their own row
CREATE POLICY "profiles: update own"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- The trigger (SECURITY DEFINER) handles inserts, so no INSERT policy is
-- needed for regular users. Block all others just in case:
CREATE POLICY "profiles: no direct insert"
  ON public.profiles
  FOR INSERT
  WITH CHECK (FALSE);

CREATE POLICY "profiles: no delete"
  ON public.profiles
  FOR DELETE
  USING (FALSE);

-- ---- routines policies ----

-- Users can read their own routines
CREATE POLICY "routines: select own"
  ON public.routines
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can insert their own routines
CREATE POLICY "routines: insert own"
  ON public.routines
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users cannot update or delete routines (immutable records)
CREATE POLICY "routines: no update"
  ON public.routines
  FOR UPDATE
  USING (FALSE);

CREATE POLICY "routines: no delete"
  ON public.routines
  FOR DELETE
  USING (FALSE);

-- -------------------------------------------------------
-- 5. INDEXES (performance)
-- -------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_routines_user_id    ON public.routines (user_id);
CREATE INDEX IF NOT EXISTS idx_routines_created_at ON public.routines (created_at DESC);

-- -------------------------------------------------------
-- 6. Workout Sessions (temporal state for Active Player)
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workout_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  routine_id uuid NOT NULL REFERENCES public.routines (id) ON DELETE CASCADE,
  day_index integer NOT NULL,
  completed boolean NOT NULL DEFAULT FALSE,
  state jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_sessions_user_routine_day
  ON public.workout_sessions (user_id, routine_id, day_index);
CREATE INDEX IF NOT EXISTS idx_workout_sessions_updated_at
  ON public.workout_sessions (updated_at DESC);

ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "workout_sessions: select own"
  ON public.workout_sessions
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "workout_sessions: insert own"
  ON public.workout_sessions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "workout_sessions: no update"
  ON public.workout_sessions
  FOR UPDATE
  USING (FALSE);

CREATE POLICY "workout_sessions: no delete"
  ON public.workout_sessions
  FOR DELETE
  USING (FALSE);
