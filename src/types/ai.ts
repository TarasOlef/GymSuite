// ============================================================
// types/ai.ts — Strict TypeScript interfaces for the AI engine
// These mirror the JSON Schema enforced by OpenAI Structured Outputs
// ============================================================

// ── Equipment detection errors ──────────────────────────────

export type VisionError = "LOW_EQUIPMENT_GYM" | "NOT_A_GYM";

export function isVisionError(value: unknown): value is VisionError {
  return value === "LOW_EQUIPMENT_GYM" || value === "NOT_A_GYM";
}

// ── Exercise (leaf node) ────────────────────────────────────

export interface AIExercise {
  name: string;
  sets: number;
  reps: string;        // e.g. "12-15" or "8" or "AMRAP"
  rest: string;        // e.g. "60 segundos" or "90 sec"
  technique_tip: string;
  weight_kg?: number;  // Sugerencia de carga (si el modelo la proporciona)
}

// ── Day block ────────────────────────────────────────────────

export interface AIRoutineDay {
  day_number: number;
  focus: string;       // e.g. "Upper Body – Fuerza"
  exercises: AIExercise[];
}

// ── Full structured output from OpenAI ──────────────────────

export interface AIWorkoutOutput {
  equipment_detected: string[];
  routine: AIRoutineDay[];
}

// ── Request body arriving at the Route Handler ───────────────

export interface GenerateRoutineRequest {
  user_id: string;
  image_url: string;           // public Supabase Storage URL
  days: 2 | 3 | 4 | 5;
  time: 30 | 45 | 60;
  goal: "strength" | "tone" | "maint";
  level: "beg" | "pro";
  is_pro: boolean;
  /**
   * Protocolo Apex: contexto biomecánico + de viaje.
   * Se usa para filtrar ejercicios inseguros y ajustar la rutina al contexto.
   */
  assessment: {
    biomechanicalLimits: string[];
    gymArchetype: string;
    nutritionChallenge: string;
    technicalLevel: string;
    travelTimeWindow?: "Express" | "Estándar" | "Performance";
    travelStressSensitivity?: "Me agota" | "Soy resiliente" | "Variable";
    travelLocation?: string;
    daysPerWeek?: number;
    stayDuration?: number;
  };
}

// ── Successful API response ──────────────────────────────────

export interface GenerateRoutineResponse {
  equipment_detected: string[];
  routine: AIRoutineDay[];
  credits_remaining: number;
}

// ── Error response ───────────────────────────────────────────

export interface GenerateRoutineErrorResponse {
  error: VisionError | "INSUFFICIENT_CREDITS" | "CONTENT_POLICY" | "INTERNAL_ERROR";
  message: string;
}
