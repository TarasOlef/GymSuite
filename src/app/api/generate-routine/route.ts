import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireCredits } from "@/lib/supabase/server";
import { workoutService } from "@/services/workoutService";
import type { GenerateRoutineRequest, GenerateRoutineResponse } from "@/types/ai";

export const runtime = "nodejs";

function errorResponse(status: number, error: string, message: string) {
  return NextResponse.json({ error, message }, { status });
}

function isGenerateRoutineRequest(v: unknown): v is GenerateRoutineRequest {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  if (typeof r.user_id !== "string") return false;
  if (typeof r.image_url !== "string") return false;
  if (typeof r.is_pro !== "boolean") return false;
  if (typeof r.goal !== "string") return false;
  if (typeof r.level !== "string") return false;
  if (typeof r.days !== "number") return false;
  if (typeof r.time !== "number") return false;
  if (typeof r.assessment !== "object" || r.assessment === null) return false;

  const a = r.assessment as Record<string, unknown>;
  if (!Array.isArray(a.biomechanicalLimits) || !a.biomechanicalLimits.every((x) => typeof x === "string")) return false;
  if (typeof a.gymArchetype !== "string") return false;
  if (typeof a.nutritionChallenge !== "string") return false;
  if (typeof a.technicalLevel !== "string") return false;
  if (typeof a.travelTimeWindow !== "undefined" && !["Express", "Estándar", "Performance"].includes(a.travelTimeWindow as string)) return false;
  if (typeof a.travelStressSensitivity !== "undefined" && !["Me agota", "Soy resiliente", "Variable"].includes(a.travelStressSensitivity as string))
    return false;

  const validDays = new Set([2, 3, 4, 5]);
  const validTime = new Set([30, 45, 60]);
  if (!validDays.has(r.days)) return false;
  if (!validTime.has(r.time)) return false;
  return (
    ["strength", "tone", "maint"].includes(r.goal) &&
    ["beg", "pro"].includes(r.level)
  );
}

async function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error(message)), ms);
    });
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export async function POST(request: NextRequest) {
  console.log("==========================================");
  console.log("🏋️‍♂️ [API /generate-routine] STARTING REQUEST");
  console.log("==========================================");

  try {
    const body: unknown = await request.json();
    console.log("📦 [1/6] Payload parsed:");
    console.log(JSON.stringify(body, null, 2));

    if (!isGenerateRoutineRequest(body)) {
      console.error("❌ [ERROR] Missing fields (user_id or image_url). ABORTING.");
      return errorResponse(400, "BAD_REQUEST", "Payload inválido para generar rutina.");
    }

    console.log("🔑 [2/6] Validating user via requireUser()...");
    const user = await requireUser();

    if (user.id !== body.user_id) {
      console.error(`❌ [ERROR] User mismatch! Token ID: ${user.id} vs Body ID: ${body.user_id}`);
      return errorResponse(403, "FORBIDDEN", "Forbidden.");
    }
    console.log(`✅ [2/6] User validated successfully: ${user.id}`);

    console.log("💳 [3/6] Validating credits via requireCredits()...");
    await requireCredits();
    console.log("✅ [3/6] Credits validated.");

    console.log("🤖 [4/6] Calling workoutService.generateAndSave()...");
    const startTime = Date.now();

    // Protección anti-hang: si Vision tarda demasiado, devolvemos un error controlado
    const workout = await withTimeout(
      workoutService.generateAndSave(user.id, body),
      95_000,
      "Timeout de Vision"
    );

    const endTime = Date.now();
    console.log(`✅ [4/6] Routine generated in ${(endTime - startTime) / 1000}s`);

    console.log("📤 [5/6] Returning routine to client...");

    const routineDays = workout.routine ?? [];
    const resp: GenerateRoutineResponse = {
      equipment_detected: workout.equipment_detected ?? [],
      routine: routineDays,
      credits_remaining: 999,
    };
    return NextResponse.json(resp);
  } catch (err: unknown) {
    console.error("❌ [API ERROR FATAL] Capturado en /generate-routine:", err);

    if (err instanceof Error && err.message === "Unauthorized") {
      return errorResponse(401, "UNAUTHORIZED", "Auth required.");
    }

    if (err instanceof Error) {
      const msg = err.message;
      if (msg === "Timeout de Vision") {
        return errorResponse(504, "VISION_TIMEOUT", "La IA tardó demasiado. Reintenta con otra foto.");
      }
      if (msg === "CONTENT_POLICY") {
        return errorResponse(400, "CONTENT_POLICY", "No pudimos procesar esa imagen por políticas de contenido.");
      }
      if (msg === "PARSE_ERROR") {
        return errorResponse(422, "VISION_PARSE_ERROR", "No pudimos interpretar la imagen con claridad. Reintenta escaneando.");
      }
      if (msg === "LOW_EQUIPMENT_GYM") {
        return errorResponse(
          422,
          "LOW_EQUIPMENT_GYM",
          "No pudimos identificar equipamiento suficiente en esta foto. Prueba un encuadre más amplio, con mejor luz, o acercando pesas/bancos para que se vean claramente."
        );
      }
      if (msg === "NOT_A_GYM") {
        return errorResponse(
          422,
          "NOT_A_GYM",
          "Esta imagen no parece una sala de entrenamiento. Sube una foto del gimnasio (zona de pesas, máquinas o cardio del hotel)."
        );
      }
      if (msg === "OPENAI_ERROR" || msg.startsWith("OPENAI_ERROR:")) {
        return errorResponse(502, "OPENAI_ERROR", "La IA no respondió a tiempo. Reintenta en unos segundos.");
      }
      return errorResponse(500, "INTERNAL_ERROR", msg);
    }

    return errorResponse(500, "INTERNAL_ERROR", "Internal Server Error.");
  }
}
