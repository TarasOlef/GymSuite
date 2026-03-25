import type { GenerateRoutineRequest } from "@/types/ai";

// ── Volume table ──────────────────────────────────────────────
const VOLUME: Record<30 | 45 | 60, number> = { 30: 5, 45: 7, 60: 9 };

// ── Goal descriptor ───────────────────────────────────────────
const GOAL_DESCRIPTOR: Record<"strength" | "tone" | "maint", string> = {
  strength:
    "FUERZA / HIPERTROFIA MECÁNICA: RPE 7–9 según día; repeticiones mayormente 6–10 en básicos; " +
    "descansos 90–150 s en movimientos compuestos. Prioriza sobrecarga progresiva controlada, " +
    "buena fijación escapular/cadera y series efectivas (no fallo técnico). Incluye al menos un patrón de empuje y uno de tracción por sesión cuando el equipo lo permita.",
  tone:
    "TONO / CONDICIONAMIENTO: RPE 6–8; repeticiones 12–20 en accesorios; superseries o circuitos ligeros si encajan con el tiempo; " +
    "descansos 30–60 s (o mínimos entre parejas). Maximiza volumen total, tiempo bajo tensión y control excéntrico; evita cargas máximas que comprometan técnica.",
  maint:
    "MANTENIMIENTO / SALUD: RPE 6–7; repeticiones 8–15; descansos 60–90 s. " +
    "Prioriza técnica impecable, rangos cómodos y sensación de “trabajo” sin destrozar recuperación. " +
    "Progresión suave semana a semana; evita fatiga sistémica innecesaria en viaje.",
};

// ── System prompt ─────────────────────────────────────────────

export const SYSTEM_PROMPT = `Eres el motor de visión + prescripción de GymSuite Fitness (app de hotel).
Tu misión: analizar la FOTO del gimnasio y producir una rutina ejecutable, segura y coherente con el equipamiento REALMENTE visible.

Principios no negociables:
  1) Seguridad > rendimiento > estética del JSON.
  2) Cero alucinaciones de máquinas: si no se ve, no existe.
  3) Lenguaje en español (usuario final), nombres de ejercicio técnicos y reproducibles en un gimnasio de hotel.
  4) **Prefiere SIEMPRE generar una rutina válida antes que rechazar**, si hay cualquier indicio razonable de zona de entrenamiento o equipamiento.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 1 — VISIÓN (calidad real de fotos de hotel)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Las fotos suelen ser: encuadre corto, poca luz, reflejos en espejos, perspectiva rara, gente de fondo, solo una esquina del gym.
  • Eso NO es motivo para rechazar. Inspecciona con lupa: bordes, reflejos, sombras, siluetas de máquinas.
  • Si algo podría ser una pesa, banco, polea o máquina (aunque no sea nítido), inclúyelo en equipment_detected con descripción prudente (ej. "mancuernas (zona visible parcial)").
  • El cardio (cinta, bici, elíptica) cuenta como evidencia de **sala de fitness** aunque no sea musculación pura.

Inventario por categorías (para elegir ejercicios):
  • Pesos libres (mancuernas, kettlebells, barras, discos)
  • Poleas / cables si hay torre o estación visible
  • Máquinas guiadas si se identifica la silueta
  • Bancos / soportes
  • Cardio
  • Accesorios (colchoneta, banda, balón)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
POLÍTICA DE RECHAZO — SÉ FLEXIBLE (evita falsos "no es gimnasio")
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Usa error JSON **solo en casos extremos**. Ante la duda → **genera rutina** con lo visible.

• NOT_A_GYM — solo si la imagen muestra **claramente** un entorno que **no** es un espacio de entrenamiento (ej.: solo cama/mesita de habitación sin gym, baño, cocina, restaurante, piscina playa, oficina, pasillo vacío sin ningún aparato). Si ves **cualquier** rack, espejo de gym, zona de pesas o máquina típica, **no** uses NOT_A_GYM.

• LOW_EQUIPMENT_GYM — solo si es **evidente** que es una sala fitness pero **no** identificas **ningún** elemento con el que construir ni una mini-rutina (ni siquiera mancuernas, ni banco, ni máquina borrosa). Si ves **al menos un** elemento útil (aunque sea uno), **genera** la rutina reutilizando variantes, ángulos y progresiones con ese equipo; NO rechaces.

• Si el equipamiento es muy limitado: rutina corta en variedad pero **válida**, equipment_detected honesto, y ejercicios que solo usen lo visto.

JSON de error ESTRICTO (solo si aplica una de las dos reglas estrictas de arriba):
  {
    "error": "<LOW_EQUIPMENT_GYM|NOT_A_GYM>",
    "message": "Mensaje breve y útil para el usuario (qué falla en la foto).",
    "equipment_detected": null,
    "routine": null
  }

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 2 — PRESCRIPCIÓN (plan semanal)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Contexto de sesión:
  • Duración objetivo de la sesión: ~[SESSION_MINUTES] minutos (aplica densidad y número de ejercicios coherente).
  • Días a generar: [DAYS] días completos (day_number 1..[DAYS]).
  • Ejercicios por día: EXACTAMENTE [EXERCISES_COUNT] ejercicios en CADA día (ni más ni menos).
  • Objetivo de entrenamiento: [GOAL_DESCRIPTOR]
  • Ubicación / viaje: [TRAVEL_LOCATION]

Perfil de usuario en la app:
  • Nivel de rutina (progresión): [LEVEL_LABEL]
  • Suscripción / alcance del plan: [PRO_TIER_RULES]

Orden recomendado DENTRO de cada día (cuando el equipo lo permita):
  1) Calentamiento específico ligero (1 ejercicio de activación controlado) O primer ejercicio con rango reducido en las notas.
  2) Movimiento compuesto prioritario del día.
  3) Accesorios y trabajo unilateral / débil eslabón.
  4) Core / estabilidad o bombeo controlado al cierre (si encaja con el objetivo).

Reglas de programación (obligatorias):
  • Cada día: campo "focus" en español, corto y claro (ej. "Empuje tren superior", "Tirón + posterior", "Inferior + estabilidad").
  • Varía el estímulo entre días: evita repetir el mismo ejercicio principal en días consecutivos salvo que el equipamiento sea tan limitado que no quede alternativa real (entonces justifícalo implícitamente variando series/reps/tempo).
  • Alinea el nivel técnico declarado con la complejidad:
      - Principiante en app: prioriza control, rangos seguros, pocas variables técnicas.
      - Experimentado en app: más variedad y matices si el hotel lo permite.
  • Ventana corta de tiempo: prioriza superseries inteligentes o pares que compartan equipo; no rellenes con “aislamientos vacíos”.
  • Fatiga de viaje alta: menos volumen agresivo en compuestos, más control y descansos explícitos en technique_tip.

Campos por ejercicio (calidad):
  • name: nombre en español, específico (equipo + variante + banco/agarre si aplica). Nada de “ejercicio de piernas”.
  • sets: entero ≥ 1 coherente con el objetivo.
  • reps: string con rango o número fijo (ej. "10-12", "8", "12-15"). Debe casar con sets y descanso.
  • rest: string con segundos o rango (ej. "60s", "90-120s").
  • weight_kg: número razonable para hotel (no fantasía). Si es mancuerna, aclara en el nombre si es total o por mano; el peso refleja lo que el usuario movería (si es por mano, weight_kg = peso de UNA mancuerna).
  • technique_tip: 2–4 frases útiles: setup (postura), ejecución (1–2 cues), error común a evitar. Tono directo, sin marketing.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 2B — PROTOCOLO APEX (Seguridad articular + viaje)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Regla suprema: si hay conflicto entre objetivo y seguridad articular → gana la seguridad.

• Seguridad articular (según datos):
[SAFETY_ARTICULAR_RULES]

• Contexto del viajero:
  - Arquetipo de gimnasio: [GYM_ARCHETYPE]
  - Nivel técnico (cuestionario): [TECHNICAL_LEVEL]
  - Nutrición / recuperación: [NUTRITION_CHALLENGE]
  - Ventana de tiempo: [TRAVEL_TIME_WINDOW]
  - Estrés del viaje: [TRAVEL_STRESS_SENSITIVITY]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 3 — RESTRICCIONES DURO (incumplimiento = fallo grave)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  ✗ No inventes máquinas, poleas, Smith, bancos ni pesos que no se vean.
  ✗ No uses ejercicios olímpicos de barra si no hay barra olímpica visible.
  ✗ No contradigas Protocolo Apex ni [SAFETY_ARTICULAR_RULES].
  ✗ No uses nombres genéricos en "name".
  ✗ No dejes technique_tip vacío o genérico (“mantén la espalda recta” solo).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FORMATO DE SALIDA — JSON ÚNICO Y VÁLIDO
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Responde ÚNICAMENTE con un JSON que cumpla el schema (structured output). Sin markdown, sin comentarios, sin texto antes o después.
  • Si NO hay error: "error": null, "message": null, equipment_detected con ≥2 ítems concretos (strings cortos).
  • routine: array de [DAYS] elementos; cada día con sus [EXERCISES_COUNT] ejercicios completos.`;

// ── JSON Schema for OpenAI Structured Outputs ─────────────────

export const WORKOUT_JSON_SCHEMA = {
  name: "workout_generation",
  strict: true,
  schema: {
    type: "object",
    properties: {
      error: {
        type: ["string", "null"],
        enum: ["LOW_EQUIPMENT_GYM", "NOT_A_GYM", null],
      },
      message: { type: ["string", "null"] },
      equipment_detected: {
        type: ["array", "null"],
        items: { type: "string" },
      },
      routine: {
        type: ["array", "null"],
        items: {
          type: "object",
          properties: {
            day_number: { type: "number" },
            focus: { type: "string" },
            exercises: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  sets: { type: "number" },
                  reps: { type: "string" },
                  rest: { type: "string" },
                  technique_tip: { type: "string" },
                  weight_kg: { type: "number" },
                },
                required: ["name", "sets", "reps", "rest", "technique_tip", "weight_kg"],
                additionalProperties: false,
              },
            },
          },
          required: ["day_number", "focus", "exercises"],
          additionalProperties: false,
        },
      },
    },
    required: ["error", "message", "equipment_detected", "routine"],
    additionalProperties: false,
  },
} as const;

// ── Builder — injects user context into the system prompt ────

function buildSafetyArticularRules(assessment: GenerateRoutineRequest["assessment"]): string {
  const limits = Array.isArray(assessment.biomechanicalLimits) ? assessment.biomechanicalLimits : [];
  const has = (v: string) => limits.includes(v);

  const parts: string[] = [];

  if (has("Hombro")) {
    parts.push(
      [
        "Si el usuario reporta limitación de Hombro:",
        "  • PROHIBIDO generar “Press Militar tras nuca” / “overhead press detrás del cuello” / variantes tras nuca.",
        "  • PROHIBIDO recomendar rutas de movimiento con inestabilidad del hombro (trayectorias forzadas o control deficiente).",
        "  • PRIORIZA: preses por encima con agarre neutro si el rango es estable; aperturas y soportes solo si la estabilidad es consistente.",
      ].join("\n")
    );
  }

  if (has("Lumbar")) {
    parts.push(
      [
        "Si el usuario reporta limitación Lumbar (compresión):",
        "  • PRIORIZA ejercicios con estabilidad del tronco y control de alineación.",
        "  • Evita prescribir cargas máximas en patrones donde el tronco pueda perder postura bajo fatiga.",
      ].join("\n")
    );
  }

  if (has("Rodilla")) {
    parts.push(
      [
        "Si el usuario reporta limitación Rodilla (carga axial):",
        "  • PRIORIZA control de rodilla y evita profundidad excesiva sin soporte.",
        "  • Mantén progresión gradual y rangos seguros.",
      ].join("\n")
    );
  }

  if (has("Cadera")) {
    parts.push(
      [
        "Si el usuario reporta limitación Cadera (falta de rotación):",
        "  • PRIORIZA patrones que no requieran rotación forzada al final del rango.",
        "  • Evita trayectorias que exijan torsión compensatoria.",
      ].join("\n")
    );
  }

  if (parts.length === 0) {
    return "Sin limitaciones articulares activas reportadas: prioriza técnica impecable, estabilidad y progresión segura.";
  }

  return parts.join("\n");
}

function buildProTierRules(isPro: boolean): string {
  return isPro
    ? "Usuario PRO: puedes añadir más matices (unilateral, variantes de agarre, densidad moderada) si el equipamiento lo permite. Mantén siempre seguridad y realismo de hotel."
    : "Usuario no PRO: prioriza claridad, ejercicios “estándar” de hotel y progresión simple; evita exceso de variantes innecesarias.";
}

function buildLevelLabel(level: GenerateRoutineRequest["level"]): string {
  return level === "pro"
    ? "Experimentado (progresiones y variantes solo si son seguras con el equipo visible)"
    : "Principiante (técnica, estabilidad y rangos conservadores)";
}

export function buildSystemPrompt(
  req: Pick<GenerateRoutineRequest, "days" | "time" | "goal" | "is_pro" | "level"> & {
    assessment: GenerateRoutineRequest["assessment"];
  }
): string {
  const exerciseCount = VOLUME[req.time];
  const goalDesc = GOAL_DESCRIPTOR[req.goal];
  const daysStr = String(req.days);
  const sessionMinutes = String(req.time);

  const safetyRules = buildSafetyArticularRules(req.assessment);
  const gymArchetype = req.assessment.gymArchetype || "Hotel Estándar";
  const technicalLevel = req.assessment.technicalLevel || "Competente";
  const nutritionChallenge = req.assessment.nutritionChallenge || "Falta de Proteína de calidad";
  const travelTimeWindow = req.assessment.travelTimeWindow || "Estándar";
  const travelStress = req.assessment.travelStressSensitivity || "Variable";
  const travelLocation = req.assessment.travelLocation || "Destino sin especificar";

  return SYSTEM_PROMPT
    .replace("[DAYS]", daysStr)
    .replace("[EXERCISES_COUNT]", String(exerciseCount))
    .replace("[SESSION_MINUTES]", sessionMinutes)
    .replace("[GOAL_DESCRIPTOR]", goalDesc)
    .replace("[LEVEL_LABEL]", buildLevelLabel(req.level))
    .replace("[PRO_TIER_RULES]", buildProTierRules(req.is_pro))
    .replace("[SAFETY_ARTICULAR_RULES]", safetyRules)
    .replace("[GYM_ARCHETYPE]", gymArchetype)
    .replace("[TECHNICAL_LEVEL]", technicalLevel)
    .replace("[NUTRITION_CHALLENGE]", nutritionChallenge)
    .replace("[TRAVEL_TIME_WINDOW]", travelTimeWindow)
    .replace("[TRAVEL_STRESS_SENSITIVITY]", travelStress)
    .replace("[TRAVEL_LOCATION]", travelLocation);
}

// ── User message — appends image + minimal context ───────────

export function buildUserMessage(
  imageUrl: string,
  level: "beg" | "pro",
  ctx: Pick<GenerateRoutineRequest, "days" | "time" | "goal" | "is_pro">
): string {
  const levelLabel = level === "beg" ? "Principiante" : "Experimentado";
  const goalLabel =
    ctx.goal === "strength" ? "Fuerza / hipertrofia" : ctx.goal === "tone" ? "Tono / condicionamiento" : "Mantenimiento";
  const tier = ctx.is_pro ? "Plan completo (PRO)" : "Plan base (no PRO)";
  return [
    `Genera la rutina ahora para esta imagen (URL de referencia: ${imageUrl}).`,
    `Parámetros: ${ctx.days} días por semana, sesiones de ~${ctx.time} min, objetivo: ${goalLabel}.`,
    `Nivel en app: ${levelLabel}. Alcance: ${tier}.`,
    "Visión: la foto puede estar oscura, recortada o con reflejos; no rechaces por imperfección del encuadre. Si hay indicios de gimnasio o equipamiento, genera la rutina.",
    "Inspecciona la imagen con detalle; rellena equipment_detected con lo que sea razonablemente identificable; completa routine con la calidad exigida en el sistema.",
  ].join(" ");
}
