import { redirect } from "next/navigation";
import { createClient, requireUser } from "@/lib/supabase/server";
import type { AIRoutineDay, AIExercise } from "@/types/ai";
import ActiveWorkoutPlayer from "@/features/workout/ActiveWorkoutPlayer";

function extractAIRoutineDays(json: unknown): AIRoutineDay[] | null {
  if (typeof json !== "object" || json === null) return null;
  const r = json as Record<string, unknown>;
  if (!Array.isArray(r.routine)) return null;
  // El shape lo valida el player a nivel UI; aquí solo aseguramos tipo básico.
  return r.routine as AIRoutineDay[];
}

function extractFromRoutineJSON(json: unknown): AIRoutineDay[] | null {
  if (typeof json !== "object" || json === null) return null;
  const r = json as Record<string, unknown>;
  const sections = r.sections;
  if (!Array.isArray(sections)) return null;

  const exercises: AIExercise[] = [];
  for (const section of sections) {
    if (typeof section !== "object" || section === null) continue;
    const s = section as Record<string, unknown>;
    const exArr = s.exercises;
    if (!Array.isArray(exArr)) continue;

    for (const ex of exArr) {
      if (typeof ex !== "object" || ex === null) continue;
      const e = ex as Record<string, unknown>;

      const name = typeof e.exercise_name === "string" ? e.exercise_name : null;
      const sets = typeof e.sets === "number" ? e.sets : null;
      const repsRaw = e.reps;
      const restSeconds = typeof e.rest_seconds === "number" ? e.rest_seconds : null;
      const instructions = typeof e.instructions === "string" ? e.instructions : null;

      if (!name || sets === null || restSeconds === null || !instructions) continue;

      const reps =
        typeof repsRaw === "number" ? String(repsRaw) : typeof repsRaw === "string" ? repsRaw : "—";

      exercises.push({
        name,
        sets,
        reps,
        rest: `${restSeconds} s`,
        technique_tip: instructions,
      });
    }
  }

  if (exercises.length === 0) return null;

  const focus = "Entrenamiento";
  return [{ day_number: 1, focus, exercises }];
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export default async function WorkoutPlayerPage({
  params,
  searchParams,
}: {
  params: { routineId: string };
  searchParams: { day?: string };
}) {
  const user = await (async () => {
    try {
      return await requireUser();
    } catch {
      redirect("/login");
    }
  })();

  const routineId = params.routineId;
  const dayParam = typeof searchParams.day === "string" ? Number(searchParams.day) : 0;

  const supabase = await createClient();

  const { data: routineRow, error: routineErr } = await supabase
    .from("routines")
    .select("id, user_id, json_content")
    .eq("id", routineId)
    .eq("user_id", user.id)
    .single();

  if (routineErr || !routineRow) redirect("/dashboard");

  const days =
    extractAIRoutineDays(routineRow.json_content) ??
    extractFromRoutineJSON(routineRow.json_content) ??
    [];
  if (days.length === 0) redirect("/dashboard");

  const dayIndex = clamp(Number.isFinite(dayParam) ? dayParam : 0, 0, days.length - 1);
  const day = days[dayIndex];

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("is_pro, preferences")
    .eq("id", user.id)
    .single();

  const isPro =
    Boolean(profileRow?.is_pro) ||
    (Array.isArray((profileRow?.preferences as { unlocked_routines?: unknown } | null | undefined)?.unlocked_routines) &&
      ((profileRow?.preferences as { unlocked_routines?: unknown } | null | undefined)?.unlocked_routines as unknown[]).some(
        (x) => typeof x === "string" && x === routineId
      ));

  return <ActiveWorkoutPlayer routineId={routineId} dayIndex={dayIndex} day={day} isPro={isPro} />;
}

