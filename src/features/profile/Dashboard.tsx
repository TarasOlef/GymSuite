"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";
import { deleteAccount } from "@/app/actions/deleteAccount";
import type { AIWorkoutOutput, AIRoutineDay } from "@/types/ai";
import type { UserPreferences, WorkoutSessionRow } from "@/types/database";

const APPLE_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];

type CityPreset = {
  ciudad: string;
  hotel: string;
  sello: { marca: string; icono: string };
};

const CITY_PRESETS: CityPreset[] = [
  { ciudad: "Barcelona", hotel: "Hotel W Barcelona", sello: { marca: "W", icono: "W" } },
  { ciudad: "Londres", hotel: "Ace Hotel Londres", sello: { marca: "Ace", icono: "A" } },
  { ciudad: "París", hotel: "Moxy París", sello: { marca: "Moxy", icono: "M" } },
  { ciudad: "Nueva York", hotel: "Hotel de Nueva York", sello: { marca: "NY", icono: "N" } },
  { ciudad: "Berlín", hotel: "Sello Berlín", sello: { marca: "Berlín", icono: "B" } },
  { ciudad: "Roma", hotel: "Sello Roma", sello: { marca: "Roma", icono: "R" } },
];

function buildPresetFromTravelLocation(location: string | undefined): CityPreset | null {
  if (!location || location.trim().length === 0) return null;
  const raw = location.trim();
  const [cityRaw, ...hotelRaw] = raw.split("·").map((x) => x.trim());
  const ciudad = cityRaw.length > 0 ? cityRaw : "Ciudad actual";
  const hotel = hotelRaw.join(" · ").trim() || `Hotel en ${ciudad}`;
  const icono = ciudad.slice(0, 1).toUpperCase();
  const marca = ciudad.slice(0, 3).toUpperCase();
  return { ciudad, hotel, sello: { marca, icono } };
}

type WorkoutSessionStateV1 = {
  version: 1;
  routineId: string;
  dayIndex: number;
  phase: "workout" | "rest" | "finished";
  startTimeMs: number;
  activeDurationMs: number;
  restUntilMs: number | null;
  currentExerciseIndex: number;
  currentSet: number;
  completedExerciseIndices: number[];
  completedSetsByExercise: Record<number, number>;
  repsByExercise: Record<number, string>;
  lastUpdatedMs: number;
};

type WorkoutSessionMinimalRow = Pick<WorkoutSessionRow, "routine_id" | "day_index" | "completed" | "state" | "created_at">;

function isWorkoutSessionStateV1(v: unknown): v is WorkoutSessionStateV1 {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  if (r.version !== 1) return false;
  if (typeof r.routineId !== "string") return false;
  if (typeof r.dayIndex !== "number") return false;
  if (r.phase !== "workout" && r.phase !== "rest" && r.phase !== "finished") return false;
  if (typeof r.startTimeMs !== "number") return false;
  if (typeof r.activeDurationMs !== "number") return false;
  if (typeof r.restUntilMs !== "number" && r.restUntilMs !== null) return false;
  if (typeof r.currentExerciseIndex !== "number") return false;
  if (typeof r.currentSet !== "number") return false;
  if (!Array.isArray(r.completedExerciseIndices)) return false;
  if (typeof r.completedSetsByExercise !== "object" || r.completedSetsByExercise === null) return false;
  if (typeof r.repsByExercise !== "object" || r.repsByExercise === null) return false;
  if (typeof r.lastUpdatedMs !== "number") return false;
  return true;
}

function parseFirstInt(value: string): number | null {
  const m = value.match(/(\d{1,4})/);
  if (!m) return null;
  const v = Number(m[1]);
  return Number.isFinite(v) ? v : null;
}

function isAIWorkoutOutput(v: unknown): v is AIWorkoutOutput {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  if (!Array.isArray(r.equipment_detected)) return false;
  if (!Array.isArray(r.routine)) return false;
  // Solo necesitamos lo mínimo para renderizar el heatmap (día + focus + ejercicios).
  return r.routine.every((d: unknown) => typeof d === "object" && d !== null && "day_number" in (d as Record<string, unknown>));
}

function getDayAtIndex(ai: AIWorkoutOutput, dayIndex: number): AIRoutineDay | null {
  if (!Array.isArray(ai.routine)) return null;
  if (dayIndex >= 0 && dayIndex < ai.routine.length) return ai.routine[dayIndex];
  // Fallback por day_number si encaja.
  const byNumber = ai.routine.find((d) => d.day_number === dayIndex + 1);
  return byNumber ?? null;
}

function computeVolumeKgForCompletedSession(params: {
  session: WorkoutSessionStateV1;
  routineJson: unknown;
}): number {
  if (!isAIWorkoutOutput(params.routineJson)) return 0;
  const day = getDayAtIndex(params.routineJson, params.session.dayIndex);
  if (!day) return 0;

  let volumeKg = 0;
  for (let i = 0; i < day.exercises.length; i++) {
    const ex = day.exercises[i];
    const weight = typeof ex.weight_kg === "number" ? ex.weight_kg : null;
    if (weight === null) continue;

    const setsDone = params.session.completedSetsByExercise[i] ?? 0;
    const repsRaw = params.session.repsByExercise[i];
    const repsInt =
      typeof repsRaw === "string" ? parseFirstInt(repsRaw) : parseFirstInt(typeof ex.reps === "string" ? ex.reps : "");

    if (repsInt === null) continue;
    volumeKg += weight * repsInt * setsDone;
  }

  return volumeKg;
}

type CityPassportItem = {
  presetIndex: number;
  ciudad: string;
  hotel: string;
  selloMarca: string;
  selloIcono: string;
};

const HeatmapMemo = React.memo(function HeatmapMemo({
  highlights,
  viajeLabel,
}: {
  highlights: { pecho: boolean; abdomen: boolean; cuads: boolean };
  viajeLabel: string;
}) {
  const glow = (on: boolean) => (on ? 1 : 0.15);
  const stroke = (on: boolean) => (on ? "rgba(0,229,255,0.95)" : "rgba(255,255,255,0.24)");

  const subtitlePecho = `Empuje en hotel (${viajeLabel})`;
  const subtitleAbdomen = `Centro estable (${viajeLabel})`;
  const subtitleCuads = `Zancadas de ${viajeLabel}`;

  return (
    <div className="w-full rounded-[28px] bg-[#121212] border border-white/10 backdrop-blur-xl p-5 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none bg-noise" style={{ opacity: 0.04 }} />

      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">Zonas de enfoque</div>
          <div className="mt-2 text-[18px] font-black tracking-tight">Músculos que más trabajaste</div>
          <div className="mt-2 text-[13px] text-zinc-500 leading-relaxed">
            Brillo dinámico según tu contexto de viaje: lo que activaste ayer y lo que conviene priorizar hoy.
          </div>
        </div>

        <div className="w-[74px] h-[74px] rounded-[22px] bg-white/5 border border-white/10 flex items-center justify-center">
          <div className="text-[12px] font-black uppercase tracking-[0.22em] text-apple-blue/90">En vivo</div>
        </div>
      </div>

      <div className="mt-5 relative">
        <svg viewBox="0 0 360 360" className="w-full h-auto" aria-label="Mapa muscular de enfoque">
          <defs>
            <filter id="glowCian" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feColorMatrix
                in="blur"
                type="matrix"
                values="0 0 0 0 0   0 0 0 0 0.9   0 0 0 0 1   0 0 0 0.7 0"
              />
              <feMerge>
                <feMergeNode />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Silueta (simplificada) */}
          <g opacity="0.95">
            <path
              d="M180 36c22 0 39 17 39 39 0 15-8 29-21 35v12c0 8 6 15 14 16 13 2 23 14 23 27v58c0 10-6 19-15 24l-15 8 6 36c1 7-4 13-11 13h-58c-7 0-12-6-11-13l6-36-15-8c-9-5-15-14-15-24v-58c0-13 10-25 23-27 8-1 14-8 14-16V110c-13-6-21-20-21-35 0-22 17-39 39-39z"
              fill="rgba(255,255,255,0.03)"
              stroke="rgba(255,255,255,0.10)"
              strokeWidth="1"
            />
          </g>

          {/* Pecho */}
          <g filter={highlights.pecho ? "url(#glowCian)" : undefined} opacity={glow(highlights.pecho)}>
            <ellipse cx="180" cy="160" rx="55" ry="44" fill="rgba(0,229,255,0.18)" stroke={stroke(highlights.pecho)} strokeWidth="2" />
          </g>

          {/* Abdomen */}
          <g filter={highlights.abdomen ? "url(#glowCian)" : undefined} opacity={glow(highlights.abdomen)}>
            <ellipse cx="180" cy="212" rx="52" ry="36" fill="rgba(0,229,255,0.14)" stroke={stroke(highlights.abdomen)} strokeWidth="2" />
          </g>

          {/* Cuádriceps */}
          <g filter={highlights.cuads ? "url(#glowCian)" : undefined} opacity={glow(highlights.cuads)}>
            <path
              d="M124 266c18-10 34-10 56 0 22-10 38-10 56 0l-10 48H134l-10-48z"
              fill="rgba(0,229,255,0.12)"
              stroke={stroke(highlights.cuads)}
              strokeWidth="2"
            />
          </g>

          {/* Líneas guía + labels */}
          <g>
            <path d="M115 154C85 146 70 132 62 110" stroke="rgba(0,229,255,0.55)" strokeWidth="1.2" fill="none" />
            <circle cx="62" cy="110" r="3.5" fill="rgba(0,229,255,0.95)" />
            <text x="30" y="100" fill="rgba(255,255,255,0.92)" fontSize="14" fontWeight="800">
              Pecho
            </text>
            <text x="30" y="122" fill="rgba(0,229,255,0.85)" fontSize="11" fontWeight="700">
              {subtitlePecho}
            </text>

            <path d="M246 214C272 222 292 237 304 260" stroke="rgba(0,229,255,0.55)" strokeWidth="1.2" fill="none" />
            <circle cx="304" cy="260" r="3.5" fill="rgba(0,229,255,0.95)" />
            <text x="242" y="302" fill="rgba(255,255,255,0.92)" fontSize="14" fontWeight="800">
              Cuádriceps
            </text>
            <text x="242" y="324" fill="rgba(0,229,255,0.85)" fontSize="11" fontWeight="700">
              {subtitleCuads}
            </text>

            <path d="M182 230C180 260 174 288 154 308" stroke="rgba(0,229,255,0.45)" strokeWidth="1.2" fill="none" />
            <circle cx="154" cy="308" r="3.5" fill="rgba(0,229,255,0.90)" />
            <text x="74" y="316" fill="rgba(255,255,255,0.92)" fontSize="14" fontWeight="800">
              Abdomen
            </text>
            <text x="74" y="338" fill="rgba(0,229,255,0.85)" fontSize="11" fontWeight="700">
              {subtitleAbdomen}
            </text>
          </g>
        </svg>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[12px] font-bold">
          Pecho: <span style={{ color: highlights.pecho ? "#00E5FF" : "rgba(255,255,255,0.52)" }}>{highlights.pecho ? "Activado" : "En pausa"}</span>
        </div>
        <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[12px] font-bold">
          Abdomen: <span style={{ color: highlights.abdomen ? "#00E5FF" : "rgba(255,255,255,0.52)" }}>{highlights.abdomen ? "Activado" : "En pausa"}</span>
        </div>
        <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[12px] font-bold">
          Cuádriceps:{" "}
          <span style={{ color: highlights.cuads ? "#00E5FF" : "rgba(255,255,255,0.52)" }}>{highlights.cuads ? "Activado" : "En pausa"}</span>
        </div>
      </div>
    </div>
  );
});

HeatmapMemo.displayName = "HeatmapMemo";

const WrapCard = React.memo(function WrapCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={
        className ??
        "w-full rounded-[28px] bg-[#121212] border border-white/10 backdrop-blur-xl overflow-hidden relative"
      }
    >
      <div className="absolute inset-0 pointer-events-none bg-noise" style={{ opacity: 0.04 }} />
      <div className="relative p-6">{children}</div>
    </div>
  );
});

WrapCard.displayName = "WrapCard";

function computeMuscleHighlights(params: { focus: string; equipmentFound: string[] }): { pecho: boolean; abdomen: boolean; cuads: boolean } {
  const f = params.focus.toLowerCase();
  const eq = params.equipmentFound.join(" ").toLowerCase();

  const pecho =
    f.includes("pecho") || f.includes("upper") || f.includes("chest") || eq.includes("bench") || eq.includes("mancuerna") || eq.includes("press");

  const abdomen = f.includes("abdomen") || f.includes("core") || f.includes("abs") || eq.includes("ab") || eq.includes("crunch");

  const cuads =
    f.includes("cuádriceps") || f.includes("pierna") || f.includes("lower") || f.includes("legs") || f.includes("quadriceps") || eq.includes("squat");

  // Si nada coincide, elegimos una combinación determinista a partir del focus.
  if (!pecho && !abdomen && !cuads) {
    const hash = params.focus.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return {
      pecho: hash % 2 === 0,
      abdomen: hash % 3 === 0,
      cuads: hash % 5 === 0,
    };
  }

  return { pecho, abdomen, cuads };
}

export default function Dashboard() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [sessionsCompleted, setSessionsCompleted] = useState<WorkoutSessionMinimalRow[]>([]);
  const [routinesById, setRoutinesById] = useState<Record<string, unknown>>({});
  const [profilePreferences, setProfilePreferences] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const loadOnceRef = useRef(false);

  useEffect(() => {
    if (loadOnceRef.current) return;
    loadOnceRef.current = true;

    let channel: any = null;
    let profilesChannel: any = null;

    const fetchSessionsAndRoutines = async (userId: string) => {
      try {
        type SessionsQueryChain = {
          eq: (column: string, value: unknown) => SessionsQueryChain;
          order: (column: string, opts: { ascending: boolean }) => SessionsQueryChain;
          limit: (n: number) => Promise<{ data: WorkoutSessionMinimalRow[] | null }>;
        };

        type SupabaseSessionsLoose = {
          from: (table: string) => {
            select: (cols: string) => SessionsQueryChain;
          };
        };

        // Supabase typing puede fallar con tablas nuevas; aquí solo necesitamos el shape para la UI.
        const supabaseSessionsUnsafe = supabase as unknown as SupabaseSessionsLoose;

        const { data: sessData } = await supabaseSessionsUnsafe
          .from("workout_sessions")
          .select("routine_id, day_index, completed, state, created_at")
          .eq("user_id", userId)
          .eq("completed", true)
          .order("created_at", { ascending: false })
          .limit(80);

        const sessions = Array.isArray(sessData) ? sessData : [];
        setSessionsCompleted(sessions);

        const routineIds = Array.from(new Set(sessions.map((s) => s.routine_id))).slice(0, 60);
        if (routineIds.length === 0) {
          setRoutinesById({});
          return;
        }

        type RoutineRowLike = { id: string; json_content: unknown };

        type RoutinesInChain = {
          in: (column: string, values: string[]) => Promise<{ data: RoutineRowLike[] | null }>;
        };

        type SupabaseRoutinesLoose = {
          from: (table: string) => {
            select: (cols: string) => RoutinesInChain;
          };
        };

        const supabaseRoutinesUnsafe = supabase as unknown as SupabaseRoutinesLoose;
        const { data: routines } = await supabaseRoutinesUnsafe
          .from("routines")
          .select("id, json_content, equipment_found")
          .in("id", routineIds);

        const map: Record<string, unknown> = {};
        if (Array.isArray(routines)) {
          for (const r of routines) {
            if (typeof r.id === "string") map[r.id] = r.json_content;
          }
        }
        setRoutinesById(map);
      } catch {
        // no bloqueamos la UI en refreshes
      }
    };

    const run = async () => {
      try {
        const { data } = await supabase.auth.getUser();
        if (!data.user) return;

        const userId = data.user.id;

        const refreshProfilePreferences = async () => {
          try {
            type ProfilePrefRowLike = { preferences: UserPreferences | null };
            const { data: profilePrefRow } = await (supabase as unknown as {
              from: (table: string) => {
                select: (cols: string) => {
                  eq: (column: string, value: unknown) => {
                    single: () => Promise<{ data: ProfilePrefRowLike | null; error: unknown }>;
                  };
                };
              };
            })
              .from("profiles")
              .select("preferences")
              .eq("id", userId)
              .single();

            setProfilePreferences(profilePrefRow?.preferences ?? null);
          } catch {
            // ignore (no bloqueamos)
          }
        };

        await refreshProfilePreferences();

        setLoading(true);
        await fetchSessionsAndRoutines(userId);

        // Realtime: si el usuario vuelve a hacer el test (o cambia travelLocation),
        // el dashboard debe actualizar "Viaje actual" sin recargar.
        profilesChannel = supabase
          .channel("profiles_listener")
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "profiles",
              filter: `id=eq.${userId}`,
            },
            () => {
              void refreshProfilePreferences();
            }
          )
          .subscribe();

        // Realtime: cuando marques "Entrenamiento hecho" desde DashboardShell,
        // insertamos en workout_sessions. Queremos que el "Pasaporte de Fitness"
        // se actualice sin recargar la página.
        channel = supabase
          .channel("workout_sessions_listener")
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "workout_sessions",
              filter: `user_id=eq.${userId}`,
            },
            () => {
              void fetchSessionsAndRoutines(userId);
            }
          )
          .subscribe();
      } catch {
        // Dashboard sigue con datos de placeholder (no bloqueamos la UI).
      } finally {
        setLoading(false);
      }
    };

    void run();
    return () => {
      if (channel) {
        try {
          supabase.removeChannel(channel);
        } catch {
          // ignore
        }
      }
      if (profilesChannel) {
        try {
          supabase.removeChannel(profilesChannel);
        } catch {
          // ignore
        }
      }
    };
  }, [supabase]);

  const lastSession = useMemo(() => sessionsCompleted[0] ?? null, [sessionsCompleted]);

  const derived = useMemo(() => {
    // Datos de placeholder por si faltan sesiones o el backend.

    const ordered = [...sessionsCompleted].sort((a, b) => {
      const da = typeof a.created_at === "string" ? Date.parse(a.created_at) : 0;
      const db = typeof b.created_at === "string" ? Date.parse(b.created_at) : 0;
      return da - db;
    });

    const tripLimit = 4;
    const tripSessions = ordered.slice(Math.max(0, ordered.length - tripLimit));

    const travelPreset = buildPresetFromTravelLocation(profilePreferences?.travelLocation);
    const hotelIndex = Math.min(CITY_PRESETS.length - 1, tripSessions.length - 1);
    const preset = travelPreset ?? CITY_PRESETS[hotelIndex] ?? CITY_PRESETS[0];

    const entrenosCompletados = tripSessions.length;
    const totalDiasViaje = Math.max(1, Math.round(profilePreferences?.stayDuration ?? 7));
    const weeklyFrequency = Math.max(1, Math.round(profilePreferences?.daysPerWeek ?? 3));
    const estimatedSessions = Math.max(1, Math.round((totalDiasViaje / 7) * weeklyFrequency));
    const diasRestantes = Math.max(0, totalDiasViaje - entrenosCompletados);

    const progressPct = Math.round((entrenosCompletados / totalDiasViaje) * 100);

    // Heatmap focus/exercise: inferimos por AI day focus en el último entrenamiento.
    let focus = preset.ciudad;
    let equipmentFound: string[] = [];
    let volumeCurrent = 0;

    if (lastSession) {
      const state = lastSession.state;
      const sessionState = isWorkoutSessionStateV1(state) ? state : null;
      const routineJson = routinesById[lastSession.routine_id];
      if (sessionState && routineJson && isAIWorkoutOutput(routineJson)) {
        const day = getDayAtIndex(routineJson, sessionState.dayIndex);
        if (day?.focus) focus = day.focus;
        equipmentFound = routineJson.equipment_detected ?? [];
      }

      volumeCurrent = sessionState && routineJson ? computeVolumeKgForCompletedSession({ session: sessionState, routineJson }) : 0;
    }

    const baseMuscleHighlights = computeMuscleHighlights({ focus, equipmentFound });

    const biomechanicalLimits = profilePreferences?.biomechanicalLimits ?? [];
    const nutritionChallengePref = profilePreferences?.nutritionChallenge ?? null;

    // Ajuste de seguridad: si reportas una limitación, reducimos brillo de zonas potencialmente conflictivas.
    const muscleHighlights = {
      ...baseMuscleHighlights,
      pecho: biomechanicalLimits.includes("Hombro") ? false : baseMuscleHighlights.pecho,
      abdomen: biomechanicalLimits.includes("Lumbar") ? false : baseMuscleHighlights.abdomen,
      cuads:
        biomechanicalLimits.includes("Rodilla") || biomechanicalLimits.includes("Cadera")
          ? false
          : baseMuscleHighlights.cuads,
    };

    const citySequence: CityPreset[] = travelPreset ? [travelPreset, ...CITY_PRESETS] : CITY_PRESETS;
    const ciudades: CityPassportItem[] = [];
    for (let i = 0; i < Math.min(citySequence.length, 4); i++) {
      const p = citySequence[i] ?? CITY_PRESETS[0];
      ciudades.push({
        presetIndex: i,
        ciudad: p.ciudad,
        hotel: p.hotel,
        selloMarca: p.sello.marca,
        selloIcono: p.sello.icono,
      });
    }

    // Volumen semanal: A = viaje reciente (cian), B = promedio del resto (gris).
    const travelHotelWindows = tripSessions
      .map((s) => {
        const state = s.state;
        if (!isWorkoutSessionStateV1(state)) return null;
        const routineJson = routinesById[s.routine_id];
        if (!routineJson) return null;
        const vol = computeVolumeKgForCompletedSession({ session: state, routineJson });
        return { routineId: s.routine_id, dayIndex: s.day_index, vol: vol };
      })
      .filter(Boolean) as { routineId: string; dayIndex: number; vol: number }[];

    const otherSessions = ordered.slice(0, Math.max(0, ordered.length - tripLimit));
    const baseVolumes = otherSessions
      .map((s) => {
        const state = s.state;
        if (!isWorkoutSessionStateV1(state)) return null;
        const routineJson = routinesById[s.routine_id];
        if (!routineJson) return null;
        return computeVolumeKgForCompletedSession({ session: state, routineJson });
      })
      .filter((x): x is number => typeof x === "number");

    const baseAvg = baseVolumes.length ? baseVolumes.reduce((a, b) => a + b, 0) / baseVolumes.length : 0;

    const maxPoints = 7;
    const areaData = Array.from({ length: maxPoints }).map((_, i) => {
      const travelVol = travelHotelWindows[i]?.vol ?? 0;
      const baseVol = baseAvg;
      return {
        punto: `D${i + 1}`,
        hotel: travelHotelWindows[i]?.routineId ?? "",
        viajeKg: Math.round(travelVol),
        baseKg: Math.round(baseVol),
      };
    });

    return {
      preset,
      entrenosCompletados,
      diasRestantes,
      estimatedSessions,
      progressPct: clampPct(progressPct),
      focus,
      muscleHighlights,
      nutritionChallenge: nutritionChallengePref,
      ciudades,
      volumeCurrent: Math.round(volumeCurrent),
      areaData,
      loading,
    };
  }, [lastSession, loading, routinesById, sessionsCompleted, profilePreferences]);

  function clampPct(v: number): number {
    return Math.max(0, Math.min(100, v));
  }

  const viajeLabel = useMemo(() => {
    return derived.preset.ciudad;
  }, [derived.preset.ciudad]);

  const variants = useMemo(
    () => ({
      hidden: { opacity: 0, y: 16 },
      show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: APPLE_EASE } },
    }),
    []
  );

  const containerVariants = useMemo(
    () => ({
      hidden: {},
      show: { transition: { staggerChildren: 0.08, delayChildren: 0.06 } },
    }),
    []
  );

  const handleDeleteAccount = async () => {
    if (
      !window.confirm(
        "¿Eliminar tu cuenta para siempre? Se borrarán tu perfil, rutinas, fotos del gimnasio y sesiones guardadas. No se puede deshacer."
      )
    ) {
      return;
    }
    if (!window.confirm("Última confirmación: eliminar la cuenta y todos los datos.")) {
      return;
    }
    setDeletingAccount(true);
    try {
      const res = await deleteAccount();
      if ("error" in res) {
        alert(res.error);
        return;
      }
      try {
        await supabase.auth.signOut();
      } catch {
        // La sesión puede quedar inválida tras borrar el usuario; igual redirigimos.
      }
      window.location.href = "/";
    } finally {
      setDeletingAccount(false);
    }
  };

  // Heatmap subtitle needs city/hotel context
  const heatmapHighlights = derived.muscleHighlights;

  return (
    <div className="h-[100dvh] w-full bg-black overflow-hidden select-none">
      <div className="h-full w-full flex pb-[env(safe-area-inset-bottom,24px)] overflow-hidden">
        {/* Content */}
        <main
          className="flex-1 px-5 md:px-6 lg:px-10 overflow-y-auto overscroll-y-contain ios-scroll pt-[env(safe-area-inset-top,16px)]"
          style={{ scrollbarWidth: "none" }}
        >
          <div className="pb-[calc(env(safe-area-inset-bottom,24px)+96px)] md:pb-10">
            {/* Volver */}
            <div className="mb-4">
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white/5 border border-white/10 text-white/90 active:scale-[0.99] transition-all"
                style={{ backdropFilter: "blur(16px)" }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
                <span className="font-black text-[13px] tracking-tight">Volver</span>
              </button>
            </div>
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="w-full"
            >
              {/* Headline */}
              <motion.div variants={variants} className="mb-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">Pasaporte de Fitness</div>
                    <div className="mt-2 text-[28px] font-black tracking-tight">
                      Tu pasaporte, donde entrenas.
                    </div>
                    <div className="mt-1 text-[13px] text-zinc-500 leading-relaxed">
                      Cada vez que confirmas un entrenamiento, este panel se actualiza: claridad, constancia y rendimiento.
                    </div>
                  </div>

                  <div className="hidden lg:flex items-center gap-2 rounded-[26px] bg-white/5 border border-white/10 backdrop-blur-xl px-4 py-3">
                    <div className="w-2 h-2 rounded-full" style={{ background: "#00E5FF", boxShadow: "0 0 14px rgba(0,229,255,0.45)" }} />
                    <div className="text-[12px] font-black uppercase tracking-[0.22em]" style={{ color: "rgba(0,229,255,0.95)" }}>
                      Modo viajero
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Viaje actual */}
              <motion.div variants={variants}>
                <div className="rounded-[32px] bg-[#121212] border border-white/10 backdrop-blur-xl overflow-hidden relative">
                  <div className="absolute inset-0 pointer-events-none bg-noise" style={{ opacity: 0.04 }} />
                  <div className="relative p-6 md:p-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-7">
                        <div className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">
                          Ubicación
                        </div>
                        <div className="mt-3 text-[22px] font-black tracking-tight leading-tight">
                          {derived.preset.hotel}
                        </div>
                        <div className="mt-2 text-[13px] text-zinc-500 leading-relaxed">
                          Ciudad:{" "}
                          <span style={{ color: "#00E5FF", fontWeight: 900 }}>{derived.preset.ciudad}</span>
                        </div>
                      </div>

                      {/* Mini mapa */}
                      <div className="lg:col-span-5">
                        <div className="h-full rounded-[28px] border border-white/10 bg-white/5 backdrop-blur-xl overflow-hidden relative">
                          <div className="absolute inset-0 bg-noise" style={{ opacity: 0.04 }} />
                          <div
                            className="absolute inset-0"
                            style={{
                              background:
                                "radial-gradient(circle at 20% 20%, rgba(0,229,255,0.18) 0%, rgba(0,229,255,0.05) 35%, rgba(0,0,0,0) 70%), linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.00))",
                            }}
                          />
                          <svg viewBox="0 0 520 320" className="w-full h-full relative" preserveAspectRatio="none">
                            <defs>
                              <linearGradient id="gridGlow" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stopColor="rgba(0,229,255,0.55)" />
                                <stop offset="50%" stopColor="rgba(255,255,255,0.18)" />
                                <stop offset="100%" stopColor="rgba(0,229,255,0.0)" />
                              </linearGradient>
                            </defs>
                            <g opacity="0.6">
                              {Array.from({ length: 18 }).map((_, i) => {
                                const x = (i / 17) * 520;
                                return <path key={i} d={`M${x} 0 L${x} 320`} stroke="rgba(255,255,255,0.05)" strokeWidth="1" />;
                              })}
                              {Array.from({ length: 10 }).map((_, i) => {
                                const y = (i / 9) * 320;
                                return <path key={i} d={`M0 ${y} L520 ${y}`} stroke="rgba(255,255,255,0.04)" strokeWidth="1" />;
                              })}
                            </g>

                            {/* “Pistas” */}
                            <path
                              d="M80 250 C120 220, 170 240, 210 210 C260 170, 300 160, 360 190 C410 215, 430 190, 470 150"
                              stroke="url(#gridGlow)"
                              strokeWidth="2.4"
                              fill="none"
                              opacity="0.8"
                            />
                            <path
                              d="M50 120 C100 90, 150 120, 190 90 C240 52, 290 60, 335 98 C380 130, 420 110, 485 80"
                              stroke="rgba(0,229,255,0.22)"
                              strokeWidth="2"
                              fill="none"
                              opacity="0.7"
                            />

                            {/* Pin */}
                            <g transform="translate(360,150)">
                              <motion.circle
                                cx="0"
                                cy="0"
                                r="16"
                                fill="rgba(0,229,255,0.22)"
                                animate={{ scale: [1, 1.18, 1] }}
                                transition={{ duration: 2.1, repeat: Infinity, ease: APPLE_EASE }}
                              />
                              <circle cx="0" cy="0" r="6" fill="#00E5FF" />
                            </g>
                          </svg>

                          <div className="absolute left-4 bottom-4 rounded-[22px] border border-white/10 bg-black/30 backdrop-blur-xl px-4 py-3">
                            <div className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">Ubicación</div>
                            <div className="mt-1 text-[14px] font-black">{derived.preset.ciudad}</div>
                            <div className="mt-1 text-[12px] text-zinc-500">Enfoque activo</div>
                            {profilePreferences?.travelLocation && (
                              <div className="mt-1 text-[12px] text-zinc-400 truncate max-w-[200px]">
                                {profilePreferences.travelLocation}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Zonas de enfoque */}
              <motion.div variants={variants}>
                <HeatmapMemo highlights={heatmapHighlights} viajeLabel={viajeLabel} />
              </motion.div>

              {/* Estrategias de nutrición */}
              <motion.div variants={variants}>
                <div className="w-full rounded-[32px] bg-[#121212] border border-white/10 backdrop-blur-xl overflow-hidden relative">
                  <div className="absolute inset-0 pointer-events-none bg-noise" style={{ opacity: 0.04 }} />
                  <div className="relative p-6 md:p-8">
                    <div className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">Estrategias de nutrición</div>
                    <div className="mt-2 text-[20px] font-black tracking-tight">Nutrición en ruta (sin contar calorías)</div>

                    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      <motion.div whileHover={{ y: -3 }} className="rounded-[26px] border border-white/10 bg-white/5 p-5 relative overflow-hidden">
                        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(circle at 30% 20%, rgba(0,229,255,0.20) 0%, transparent 60%)" }} />
                        <div className="text-[12px] font-black uppercase tracking-[0.22em] text-apple-blue/90">Proteínas Post-Llegada</div>
                        <div className="mt-2 text-[16px] font-black tracking-tight">
                          Recuperación tras vuelo
                        </div>
                        <div className="mt-2 text-[13px] text-zinc-500 leading-relaxed">
                          {derived.nutritionChallenge === "Falta de Proteína de calidad"
                            ? "Prioriza una comida rica en proteína en las primeras horas tras aterrizar para sostener masa muscular."
                            : derived.nutritionChallenge === "Inflamación por Jet Lag"
                              ? "Elige proteína magra y de digestión fácil (pescado, aves, yogur natural) para reducir carga inflamatoria."
                              : derived.nutritionChallenge === "Exceso de carbohidratos"
                                ? "Equilibra tu plato: proteína como base para evitar que los carbohidratos te llenen más de la cuenta."
                                : "Mantén consistencia: una dosis adecuada de proteína acelera la recuperación sin añadir estrés digestivo."}
                        </div>
                      </motion.div>

                      <motion.div whileHover={{ y: -3 }} className="rounded-[26px] border border-white/10 bg-white/5 p-5 relative overflow-hidden">
                        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(circle at 30% 20%, rgba(0,122,255,0.18) 0%, transparent 60%)" }} />
                        <div className="text-[12px] font-black uppercase tracking-[0.22em] text-apple-blue/90">Carbohidratos Sostenibles</div>
                        <div className="mt-2 text-[16px] font-black tracking-tight">
                          Energía estable
                        </div>
                        <div className="mt-2 text-[13px] text-zinc-500 leading-relaxed">
                          {derived.nutritionChallenge === "Exceso de carbohidratos"
                            ? "Escoge carbohidratos de calidad y ajusta la porción: prioridad a fuentes integrales y porciones medidas."
                            : derived.nutritionChallenge === "Deshidratación post-vuelo"
                              ? "Combina carbohidratos con electrolitos para sostener rendimiento sin sentirte “plano”."
                              : derived.nutritionChallenge === "Inflamación por Jet Lag"
                                ? "Prefiere carbohidratos con fibra (avena, arroz integral) para estabilidad metabólica y digestiva."
                                : "Antes de entrenar, usa energía estable: avena, arroz o pan integral para llegar con calidad de movimiento."}
                        </div>
                      </motion.div>

                      <motion.div whileHover={{ y: -3 }} className="rounded-[26px] border border-white/10 bg-white/5 p-5 relative overflow-hidden">
                        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(circle at 30% 20%, rgba(191,90,242,0.18) 0%, transparent 60%)" }} />
                        <div className="text-[12px] font-black uppercase tracking-[0.22em] text-apple-blue/90">Protocolo de Hidratación</div>
                        <div className="mt-2 text-[16px] font-black tracking-tight">
                          Ritmo de sorbos
                        </div>
                        <div className="mt-2 text-[13px] text-zinc-500 leading-relaxed">
                          {derived.nutritionChallenge === "Deshidratación post-vuelo"
                            ? "Sorbos constantes durante el vuelo y reposición de electrolitos al aterrizar: evita el “bajón” antes de la sesión."
                            : derived.nutritionChallenge === "Inflamación por Jet Lag"
                              ? "Hidratación + regularidad: sorbos frecuentes para apoyar recuperación y calidad del sueño."
                              : derived.nutritionChallenge === "Exceso de carbohidratos"
                                ? "Hidratación como estabilizador: mejora tolerancia y ayuda a que tu cuerpo maneje mejor las cargas."
                                : "Mantén un ritmo constante de agua y electrolitos suaves para entrenar con estabilidad."}
                        </div>
                      </motion.div>

                      <motion.div whileHover={{ y: -3 }} className="rounded-[26px] border border-white/10 bg-white/5 p-5 relative overflow-hidden">
                        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.10) 0%, transparent 60%)" }} />
                        <div className="text-[12px] font-black uppercase tracking-[0.22em] text-apple-blue/90">Grasas Saludables</div>
                        <div className="mt-2 text-[16px] font-black tracking-tight">
                          Soporte cognitivo
                        </div>
                        <div className="mt-2 text-[13px] text-zinc-500 leading-relaxed">
                          {derived.nutritionChallenge === "Inflamación por Jet Lag"
                            ? "Prioriza omega-3 y grasas antiinflamatorias: salmón, frutos secos, aceite de oliva y aguacate para recuperar mejor."
                            : derived.nutritionChallenge === "Exceso de carbohidratos"
                              ? "Integra grasas de calidad para mejorar saciedad y reducir picos: aguacate, aceite de oliva y frutos secos."
                              : derived.nutritionChallenge === "Deshidratación post-vuelo"
                                ? "Apoya recuperación con grasas de digestión amable: aceite de oliva y frutos secos en porciones controladas."
                                : "Soporte estable para el cerebro: incorpora grasas de calidad para mantener claridad y constancia."}
                        </div>
                      </motion.div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Pasaporte de ciudades + sellos */}
              <motion.div variants={variants}>
                <div className="rounded-[32px] bg-[#121212] border border-white/10 backdrop-blur-xl overflow-hidden relative">
                  <div className="absolute inset-0 pointer-events-none bg-noise" style={{ opacity: 0.04 }} />
                  <div className="relative p-6 md:p-8">
                    <div className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">Pasaporte de ciudades</div>
                    <div className="mt-2 text-[20px] font-black tracking-tight">Sellos y victorias</div>

                    <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="rounded-[28px] border border-white/10 bg-white/5 p-5 overflow-hidden">
                        <div className="text-[12px] font-black uppercase tracking-[0.22em] text-zinc-500">Pasaporte de Ciudades</div>
                        <div className="mt-3 flex gap-3 overflow-x-auto pb-2" style={{ scrollbarWidth: "none" }}>
                          {derived.ciudades.map((c, i) => (
                            <motion.div
                              key={`${c.ciudad}-${i}`}
                              initial={{ opacity: 0, y: 12, scale: 0.98 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              transition={{ duration: 0.35, delay: i * 0.04, ease: APPLE_EASE }}
                              className="shrink-0"
                            >
                              <div className="w-[116px] rounded-[26px] border border-white/10 bg-[#0F0F11]/60 backdrop-blur-xl p-4">
                                <div className="flex items-center justify-between">
                                  <div
                                    className="w-[40px] h-[40px] rounded-full flex items-center justify-center border border-white/10"
                                    style={{
                                      background: i === derived.ciudades.length - 1 ? "rgba(0,229,255,0.18)" : "rgba(255,255,255,0.04)",
                                      boxShadow: i === derived.ciudades.length - 1 ? "0 0 30px rgba(0,229,255,0.20)" : "none",
                                    }}
                                  >
                                    <div className="text-[14px] font-black" style={{ color: i === derived.ciudades.length - 1 ? "#00E5FF" : "rgba(255,255,255,0.85)" }}>
                                      {c.ciudad
                                        .split(" ")
                                        .slice(0, 2)
                                        .map((p) => p[0])
                                        .join("")}
                                    </div>
                                  </div>
                                  <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                                    <div className="text-[12px] font-black text-zinc-500">{i + 1}</div>
                                  </div>
                                </div>
                                <div className="mt-3 text-[13px] font-black tracking-tight text-white">{c.ciudad}</div>
                                <div className="mt-1 text-[12px] text-zinc-500 leading-relaxed">Hotel activo</div>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-[28px] border border-white/10 bg-white/5 p-5 overflow-hidden">
                        <div className="text-[12px] font-black uppercase tracking-[0.22em] text-zinc-500">Sellos de Hotel</div>
                        <div className="mt-3 flex gap-3 overflow-x-auto pb-2" style={{ scrollbarWidth: "none" }}>
                          {derived.ciudades.map((c, i) => (
                            <motion.div
                              key={`s-${c.ciudad}-${i}`}
                              initial={{ opacity: 0, y: 12, scale: 0.98 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              transition={{ duration: 0.35, delay: i * 0.05, ease: APPLE_EASE }}
                              className="shrink-0"
                            >
                              <div className="w-[126px] rounded-[26px] border border-white/10 bg-[#0F0F11]/60 backdrop-blur-xl p-4 relative overflow-hidden">
                                <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(circle at 30% 20%, rgba(0,229,255,0.16) 0%, transparent 60%)" }} />
                                <div className="flex items-center justify-between">
                                  <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                                    <div className="text-[14px] font-black" style={{ color: i === derived.ciudades.length - 1 ? "#00E5FF" : "rgba(255,255,255,0.85)" }}>
                                      {c.selloIcono}
                                    </div>
                                  </div>
                                  <div className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center">
                                    <div className="text-[11px] font-black uppercase tracking-[0.22em]" style={{ color: "rgba(255,255,255,0.55)" }}>
                                      {c.selloMarca.slice(0, 2).toUpperCase()}
                                    </div>
                                  </div>
                                </div>
                                <div className="mt-3 text-[13px] font-black tracking-tight">{c.hotel.split(" ").slice(0, 2).join(" ")}</div>
                                <div className="mt-1 text-[12px] text-zinc-500">Sello completado</div>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Cuenta */}
              <motion.div variants={variants} className="mt-8">
                <div className="rounded-[28px] border border-red-500/25 bg-red-500/[0.06] p-5">
                  <div className="text-[11px] font-black uppercase tracking-[0.22em] text-red-400/90">Cuenta</div>
                  <p className="mt-2 text-[13px] text-zinc-400 leading-relaxed">
                    Elimina tu cuenta de forma permanente: perfil, rutinas, fotos subidas y datos de entrenamiento en nuestros servidores.
                  </p>
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={() => void handleDeleteAccount()}
                    className="mt-4 w-full h-12 rounded-2xl font-bold text-sm text-red-200 border border-red-500/40 bg-red-950/40 active:scale-[0.99] transition-all disabled:opacity-50"
                  >
                    {deletingAccount ? "Eliminando…" : "Borrar cuenta"}
                  </button>
                </div>
              </motion.div>

              {/* Footer */}
              <motion.div variants={variants} className="mt-6">
                <div className="text-center text-[12px] text-zinc-500 leading-relaxed">
                  GymSuite Fitness · Pasaporte de Fitness · Diseño en modo viajero premium.
                </div>
              </motion.div>
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}

