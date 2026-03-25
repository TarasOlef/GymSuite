// ============================================================
// GymSuite Fitness — Strict TypeScript Database Types
// ============================================================

import type { AIWorkoutOutput } from "./ai";

// -------------------------------------------------------
// Primitive helpers
// -------------------------------------------------------

/** UTC timestamp string returned by Supabase (ISO 8601). */
type Timestamp = string;

// -------------------------------------------------------
// JSONB sub-types
// -------------------------------------------------------

export type FitnessGoal =
  | "lose_weight"
  | "build_muscle"
  | "improve_endurance"
  | "stay_active";

export type FitnessLevel = "beginner" | "intermediate" | "advanced";

/** Stored inside profiles.preferences */
export interface UserPreferences {
  goal: FitnessGoal;
  level: FitnessLevel;
  days_per_week: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  session_duration_minutes: 15 | 20 | 30 | 45 | 60;
  unlocked_routines?: string[];

  // GymSuite Apex — travel biomechanical protocol
  biomechanicalLimits?: string[];
  gymArchetype?: string;
  nutritionChallenge?: string;
  technicalLevel?: string;
  travelTimeWindow?: "Express" | "Estándar" | "Performance";
  travelStressSensitivity?: "Me agota" | "Soy resiliente" | "Variable";
  travelLocation?: string;
  daysPerWeek?: number;
  stayDuration?: number;
}

// -------------------------------------------------------
// Routine JSON (AI-generated content)
// -------------------------------------------------------

export interface RoutineExercise {
  exercise_name: string;
  muscle_group: string;
  sets: number;
  reps: number | string; // e.g. 12 or "12-15" or "AMRAP"
  rest_seconds: number;
  instructions: string;
  equipment: string;
  alternatives?: string[];
}

export interface RoutineSection {
  section_name: "Warm Up" | "Main Circuit" | "Cool Down";
  exercises: RoutineExercise[];
}

/** Full AI-generated routine — stored in routines.json_content */
export interface RoutineJSON {
  title: string;
  description: string;
  estimated_duration_minutes: number;
  difficulty: FitnessLevel;
  sections: RoutineSection[];
  calories_estimate?: number;
  generated_at: Timestamp;
}

// -------------------------------------------------------
// Database row shapes (match the SQL schema exactly)
// -------------------------------------------------------

export interface ProfileRow {
  id: string;                          // uuid
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  is_pro: boolean;
  free_scans_left: number;
  onboarding_completed: boolean;
  preferences: UserPreferences | null; // jsonb
  updated_at: Timestamp;
}

export interface RoutineRow {
  id: string;                          // uuid
  user_id: string;                     // uuid -> profiles.id
  image_url: string;
  equipment_found: string[];
  json_content: RoutineJSON | AIWorkoutOutput; // jsonb
  created_at: Timestamp;
}

export interface WorkoutSessionRow {
  id: string;
  user_id: string;
  routine_id: string;
  day_index: number;
  completed: boolean;
  state: Record<string, unknown>; // jsonb payload (versioned by client)
  created_at: Timestamp;
  updated_at: Timestamp;
}

// -------------------------------------------------------
// Supabase Database type map
// (compatible with the generated types from `supabase gen types typescript`)
// -------------------------------------------------------

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: Omit<ProfileRow, "updated_at"> & { updated_at?: Timestamp };
        Update: Partial<Omit<ProfileRow, "id">>;
      };
      routines: {
        Row: RoutineRow;
        Insert: Omit<RoutineRow, "id" | "created_at"> & {
          id?: string;
          created_at?: Timestamp;
        };
        /** Routines are intentionally immutable — do not call .update() on this table. */
        Update: Partial<Omit<RoutineRow, "id" | "user_id" | "created_at">>;
      };
      workout_sessions: {
        Row: WorkoutSessionRow;
        Insert: Omit<WorkoutSessionRow, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: Timestamp;
          updated_at?: Timestamp;
        };
        Update: Partial<Omit<WorkoutSessionRow, "id" | "user_id" | "routine_id" | "day_index" | "created_at">>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
