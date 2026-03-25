import { createClient } from "@/lib/supabase/server";
import type { WorkoutPlan } from "@/types/titanium";
import { aiService } from "@/services/aiService";
import type { AIWorkoutOutput, GenerateRoutineRequest } from "@/types/ai";

const isAIWorkoutOutput = (v: unknown): v is AIWorkoutOutput => {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  return (
    Array.isArray(r.equipment_detected) &&
    r.equipment_detected.every((x) => typeof x === "string") &&
    Array.isArray(r.routine) &&
    r.routine.every((day) => {
      if (typeof day !== "object" || day === null) return false;
      const d = day as Record<string, unknown>;
      return (
        typeof d.day_number === "number" &&
        typeof d.focus === "string" &&
        Array.isArray(d.exercises) &&
        d.exercises.every((ex) => {
          if (typeof ex !== "object" || ex === null) return false;
          const e = ex as Record<string, unknown>;
          const maybeWeight = e.weight_kg;
          const weightOk = typeof maybeWeight === "undefined" || typeof maybeWeight === "number";
          return (
            typeof e.name === "string" &&
            typeof e.sets === "number" &&
            typeof e.reps === "string" &&
            typeof e.rest === "string" &&
            typeof e.technique_tip === "string" &&
            weightOk
          );
        })
      );
    })
  );
};

const coerceRoutineName = (content: unknown): string => {
  if (typeof content !== "object" || content === null) return "Mi Rutina";
  const c = content as Record<string, unknown>;
  if (typeof c.title === "string" && c.title.trim().length > 0) return c.title;
  if (typeof c.routine_name === "string" && c.routine_name.trim().length > 0) return c.routine_name;
  return "Mi Rutina";
};

/**
 * Titanium Workout Service
 * Handles AI generation and Supabase data operations.
 */
export const workoutService = {
  /**
   * Fetches the latest routine for a specific user.
   */
  async getLatestRoutine(userId: string): Promise<WorkoutPlan | null> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("routines")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (error || !data) return null;
    
    const content = data.json_content as unknown;
    const aiOutput = isAIWorkoutOutput(content) ? content : null;
    
    return {
      id: data.id,
      routine_name: coerceRoutineName(content),
      sections: aiOutput
        ? []
        : Array.isArray((content as { sections?: unknown }).sections)
          ? ((content as { sections: unknown }).sections as unknown as WorkoutPlan["sections"])
          : [],
      routine: aiOutput ? aiOutput.routine : undefined,
      equipment_detected: aiOutput ? aiOutput.equipment_detected : undefined,
      created_at: data.created_at,
    };
  },

  /**
   * Fetches all routines for a specific user.
   */
  async getAllRoutines(userId: string): Promise<WorkoutPlan[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("routines")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    
    return data.map((row) => {
      const content: unknown = row.json_content;
      const aiOutput = isAIWorkoutOutput(content) ? content : null;
      return {
        id: row.id,
        routine_name: coerceRoutineName(content),
        sections: aiOutput
          ? []
          : Array.isArray((content as { sections?: unknown }).sections)
            ? ((content as { sections: unknown }).sections as unknown as WorkoutPlan["sections"])
            : [],
        routine: aiOutput ? aiOutput.routine : undefined,
        equipment_detected: aiOutput ? aiOutput.equipment_detected : undefined,
        created_at: row.created_at,
      };
    });
  },

  /**
   * Generates and saves a new workout plan using AI.
   */
  async generateAndSave(userId: string, request: GenerateRoutineRequest): Promise<WorkoutPlan> {
    const supabase = await createClient();

    const aiOutput = await aiService.generateRoutine(
      request.image_url,
      request.days,
      request.time,
      request.goal,
      request.level,
      request.is_pro,
      request.assessment
    );

    // 1) Save AI output to Supabase
    const { data, error } = await supabase
      .from("routines")
      .insert({
        user_id: userId,
        image_url: request.image_url,
        equipment_found: aiOutput.equipment_detected,
        json_content: aiOutput,
      })
      .select()
      .single();

    if (error || !data) {
      const msg = error?.message ?? "Failed to save workout.";
      throw new Error(msg);
    }

    return {
      id: data.id,
      routine_name: "Mi Rutina",
      sections: [],
      routine: aiOutput.routine,
      equipment_detected: aiOutput.equipment_detected,
      created_at: data.created_at,
    };
  },
};
