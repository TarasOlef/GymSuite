"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, Lock, Settings as SettingsIcon } from "lucide-react";
import confetti from "canvas-confetti";

import { createClient } from "@/lib/supabase/client";
import type { AIRoutineDay, AIExercise } from "@/types/ai";

type PlayerPhase = "workout" | "rest" | "finished";

export interface ActiveWorkoutPlayerProps {
  routineId: string;
  dayIndex: number;
  day: AIRoutineDay;
  isPro: boolean;
}

type WorkoutSessionStateV1 = {
  version: 1;
  routineId: string;
  dayIndex: number;
  phase: PlayerPhase;
  startTimeMs: number;
  activeDurationMs: number;
  restUntilMs: number | null;
  currentExerciseIndex: number;
  currentSet: number; // serie ACTUAL para la vista (en rest, es la próxima serie)
  completedExerciseIndices: number[];
  completedSetsByExercise: Record<number, number>;
  repsByExercise: Record<number, string>;
  lastUpdatedMs: number;
};

const STORAGE_KEY_PREFIX = "hh_active_workout_v1";

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function parseRestSeconds(rest: string): number {
  // Soporta formatos: "60s", "60 segundos", "90 sec", etc.
  const m = rest.match(/(\d{1,4})\s*(?:s|sec|secs|seg|segundos)?/i);
  if (m && m[1]) {
    const v = Number(m[1]);
    if (Number.isFinite(v) && v > 0) return v;
  }
  return 60;
}

function parseFirstInt(value: string): number | null {
  const m = value.match(/(\d{1,4})/);
  if (!m) return null;
  const v = Number(m[1]);
  if (!Number.isFinite(v)) return null;
  return v;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function buildDefaultSession(params: { routineId: string; dayIndex: number }): WorkoutSessionStateV1 {
  return {
    version: 1,
    routineId: params.routineId,
    dayIndex: params.dayIndex,
    phase: "workout",
    startTimeMs: Date.now(),
    activeDurationMs: 0,
    restUntilMs: null,
    currentExerciseIndex: 0,
    currentSet: 1,
    completedExerciseIndices: [],
    completedSetsByExercise: {},
    repsByExercise: {},
    lastUpdatedMs: Date.now(),
  };
}

function safeParseSession(raw: string): WorkoutSessionStateV1 | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const p = parsed as Record<string, unknown>;
    if (p.version !== 1) return null;
    if (typeof p.routineId !== "string") return null;
    if (typeof p.dayIndex !== "number") return null;
    if (p.phase !== "workout" && p.phase !== "rest" && p.phase !== "finished") return null;
    if (typeof p.startTimeMs !== "number") return null;
    if (typeof p.activeDurationMs !== "number") return null;
    if (typeof p.restUntilMs !== "number" && p.restUntilMs !== null) return null;
    if (typeof p.currentExerciseIndex !== "number") return null;
    if (typeof p.currentSet !== "number") return null;
    if (!Array.isArray(p.completedExerciseIndices)) return null;
    if (typeof p.completedSetsByExercise !== "object" || p.completedSetsByExercise === null) return null;
    if (typeof p.repsByExercise !== "object" || p.repsByExercise === null) return null;
    if (typeof p.lastUpdatedMs !== "number") return null;
    return parsed as WorkoutSessionStateV1;
  } catch {
    return null;
  }
}

function safeParseSessionUnknown(raw: unknown): WorkoutSessionStateV1 | null {
  if (typeof raw !== "object" || raw === null) return null;
  const p = raw as Record<string, unknown>;
  if (p.version !== 1) return null;
  if (typeof p.routineId !== "string") return null;
  if (typeof p.dayIndex !== "number") return null;
  if (p.phase !== "workout" && p.phase !== "rest" && p.phase !== "finished") return null;
  if (typeof p.startTimeMs !== "number") return null;
  if (typeof p.activeDurationMs !== "number") return null;
  if (typeof p.restUntilMs !== "number" && p.restUntilMs !== null) return null;
  if (typeof p.currentExerciseIndex !== "number") return null;
  if (typeof p.currentSet !== "number") return null;
  if (!Array.isArray(p.completedExerciseIndices)) return null;
  if (typeof p.completedSetsByExercise !== "object" || p.completedSetsByExercise === null) return null;
  if (typeof p.repsByExercise !== "object" || p.repsByExercise === null) return null;
  if (typeof p.lastUpdatedMs !== "number") return null;
  return raw as WorkoutSessionStateV1;
}

const MetricCard = memo(function MetricCard({
  label,
  value,
  onTap,
  accent,
}: {
  label: string;
  value: string;
  onTap?: () => void;
  accent?: "blue" | "cyan" | "white";
}) {
  const accentColor =
    accent === "cyan" ? "#00E5FF" : accent === "blue" ? "#007AFF" : "rgba(255,255,255,0.65)";
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={!onTap}
      className="w-full text-left"
      style={{
        opacity: onTap ? 1 : 0.92,
        cursor: onTap ? "pointer" : "default",
      }}
    >
      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">{label}</div>
      <div className="mt-2 text-[21px] font-black tracking-tight" style={{ color: accentColor }}>
        {value}
      </div>
    </button>
  );
});

MetricCard.displayName = "MetricCard";

const SeriesCounter = memo(function SeriesCounter({ currentSet, totalSets }: { currentSet: number; totalSets: number }) {
  const done = clamp(currentSet - 1, 0, totalSets);
  return (
    <div className="flex flex-col">
      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">Series</div>
      <div className="mt-2 flex items-center gap-3">
        <div className="text-[22px] font-black tracking-tight" style={{ color: "#ffffff" }}>
          {currentSet} <span className="text-zinc-500 font-semibold text-[13px]">de {totalSets}</span>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        {Array.from({ length: totalSets }).map((_, i) => {
          const idx = i + 1;
          const isDone = idx <= done;
          const bg = isDone ? "rgba(0,229,255,0.22)" : "rgba(255,255,255,0.06)";
          const bd = isDone ? "rgba(0,229,255,0.42)" : "rgba(255,255,255,0.10)";
          return (
            <div
              key={idx}
              className="w-8 h-3 rounded-full"
              style={{
                background: bg,
                border: `1px solid ${bd}`,
                boxShadow: isDone ? "0 0 20px rgba(0,229,255,0.18)" : "none",
              }}
            />
          );
        })}
      </div>
    </div>
  );
});

SeriesCounter.displayName = "SeriesCounter";

const LockedOverlay = memo(function LockedOverlay({ onTap }: { onTap: () => void }) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center rounded-[40px] pointer-events-auto"
      style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(18px)" }}
      onClick={onTap}
      onTouchStart={onTap}
    >
      <motion.div
        className="px-7 py-5 rounded-[28px] border border-white/10 bg-white/5 text-center"
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.25 }}
      >
        <div className="flex items-center justify-center gap-2">
          <Lock size={18} color="#00E5FF" />
          <div className="text-[12px] font-black uppercase tracking-[0.22em]" style={{ color: "rgba(0,229,255,0.9)" }}>
            Solo PRO
          </div>
        </div>
        <div className="mt-3 text-[14px] text-zinc-400 font-semibold">Desbloquea este ejercicio para continuar.</div>
      </motion.div>
    </div>
  );
});

LockedOverlay.displayName = "LockedOverlay";

export default function ActiveWorkoutPlayer({ routineId, dayIndex, day, isPro }: ActiveWorkoutPlayerProps) {
  const navBack = useCallback(() => {
    window.location.href = "/dashboard";
  }, []);

  const exercises = day.exercises;
  const storageKey = `${STORAGE_KEY_PREFIX}:${routineId}:${dayIndex}`;

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const activeStartedAtRef = useRef<number | null>(null);

  const loadCandidateFromLocalStorage = (): WorkoutSessionStateV1 | null => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return null;
      const candidate = safeParseSession(raw);
      if (!candidate) return null;
      if (candidate.routineId !== routineId || candidate.dayIndex !== dayIndex) return null;
      if (candidate.phase === "finished") return null;
      return candidate;
    } catch {
      return null;
    }
  };

  const [session, setSession] = useState<WorkoutSessionStateV1>(() => buildDefaultSession({ routineId, dayIndex }));
  const phase = session.phase;
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const [resumeCandidate, setResumeCandidate] = useState<WorkoutSessionStateV1 | null>(() => loadCandidateFromLocalStorage());
  const [showResumePrompt, setShowResumePrompt] = useState<boolean>(() => loadCandidateFromLocalStorage() !== null);
  const [completionStatus, setCompletionStatus] = useState<"checking" | "completed" | "not-completed">("checking");
  const localResumeCandidateRef = useRef<WorkoutSessionStateV1 | null>(null);
  useEffect(() => {
    localResumeCandidateRef.current = resumeCandidate;
  }, [resumeCandidate]);

  // If Next.js reuses this component between different days, reset the player state
  // so the visible "nombre del entrenamiento" updates correctly.
  useEffect(() => {
    const nextDefault = buildDefaultSession({ routineId, dayIndex });
    const cand = loadCandidateFromLocalStorage();

    setSession(nextDefault);
    setResumeCandidate(cand);
    setShowResumePrompt(cand !== null);
    localResumeCandidateRef.current = cand;

    resumeResolvedRef.current = false;
    supabaseResumeLoadedRef.current = false;
    setNowTick(Date.now());
  }, [routineId, dayIndex, storageKey]);
  const resumeResolvedRef = useRef(false);
  const supabaseResumeLoadedRef = useRef(false);

  const [editingReps, setEditingReps] = useState(false);
  const [repsDraft, setRepsDraft] = useState<string>("");

  const [userId, setUserId] = useState<string | null>(null);
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const persistToLocal = useCallback(
    (next: WorkoutSessionStateV1) => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
    },
    [storageKey]
  );

  const clearLocal = useCallback(() => {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  }, [storageKey]);

  const scheduleSupabaseSave = useCallback(
    (next: WorkoutSessionStateV1, completed: boolean) => {
      if (!supabaseRef.current || !userId) return;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(async () => {
        try {
          type SupabaseUnsafe = {
            from: (table: string) => {
              insert: (values: Record<string, unknown>) => Promise<{ error: unknown }>;
            };
          };

          const supabaseUnsafe = supabaseRef.current as unknown as SupabaseUnsafe;
          await supabaseUnsafe.from("workout_sessions").insert({
            user_id: userId,
            routine_id: routineId,
            day_index: dayIndex,
            completed,
            state: next,
          });
        } catch {
          // ignore - local is the source of truth
        }
      }, 700);
    },
    [dayIndex, routineId, userId]
  );

  useEffect(() => {
    // Init Supabase session for sync (optional; local works always).
    const supabase = createClient();
    supabaseRef.current = supabase;
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUserId(data.user.id);
    });
  }, []);

  // Guard: if this day was already confirmed from the Pasaporte, block re-completing it.
  useEffect(() => {
    if (!userId) return;
    const supabase = supabaseRef.current;
    if (!supabase) return;

    let cancelled = false;
    setCompletionStatus("checking");

    const run = async () => {
      try {
        const res = await supabase
          .from("workout_sessions")
          .select("id")
          .eq("user_id", userId)
          .eq("routine_id", routineId)
          .eq("day_index", dayIndex)
          .eq("completed", true)
          .limit(1);

        const exists = Array.isArray(res.data) && res.data.length > 0;
        if (cancelled) return;
        setCompletionStatus(exists ? "completed" : "not-completed");

        if (exists) {
          try {
            window.localStorage.removeItem(storageKey);
          } catch {
            // ignore
          }
        }
      } catch {
        if (cancelled) return;
        setCompletionStatus("not-completed");
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [userId, routineId, dayIndex, storageKey]);

  const currentExerciseIndex = session.currentExerciseIndex;
  const currentExercise = exercises[currentExerciseIndex];
  const currentExerciseLocked = !isPro && currentExerciseIndex > 0;

  const totalSetsForCurrent = currentExercise ? currentExercise.sets : 1;

  const displayRepsDefault = useMemo(() => {
    if (!currentExercise) return "—";
    const raw = currentExercise.reps;
    const first = parseFirstInt(raw);
    if (first === null) return raw === "AMRAP" ? "AMRAP" : "—";
    return String(first);
  }, [currentExercise]);

  const repsValueForCurrent = session.repsByExercise[currentExerciseIndex] ?? displayRepsDefault;

  // Countdown tick while in rest
  useEffect(() => {
    if (phase !== "rest") return;
    const id = window.setInterval(() => setNowTick(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [phase]);

  // Recovery desde Supabase (si el estado del servidor es más reciente)
  useEffect(() => {
    if (!userId) return;
    if (!supabaseRef.current) return;
    if (supabaseResumeLoadedRef.current) return;
    supabaseResumeLoadedRef.current = true;

    const run = async () => {
      try {
        type WorkoutSessionRowLike = { state: unknown; completed: boolean };
        type SupabaseSelectChain = {
          eq: (column: string, value: unknown) => SupabaseSelectChain;
          order: (column: string, opts: { ascending: boolean }) => SupabaseSelectChain;
          limit: (n: number) => Promise<{ data: WorkoutSessionRowLike[] | null }>;
        };
        type SupabaseUnsafe = {
          from: (table: string) => {
            select: (_columns: string) => SupabaseSelectChain;
          };
        };

        const supabaseUnsafe = supabaseRef.current as unknown as SupabaseUnsafe;

        const res = await supabaseUnsafe
          .from("workout_sessions")
          .select("state, completed")
          .eq("user_id", userId)
          .eq("routine_id", routineId)
          .eq("day_index", dayIndex)
          .eq("completed", false)
          .order("updated_at", { ascending: false })
          .limit(1);

        const row = Array.isArray(res.data) && res.data.length > 0 ? res.data[0] : null;
        if (!row || row.completed) return;

        const candidateFromDb = safeParseSessionUnknown(row.state);
        if (!candidateFromDb) return;
        if (candidateFromDb.phase === "finished") return;

        const local = localResumeCandidateRef.current;
        const localUpdated = local ? local.lastUpdatedMs : 0;
        const dbUpdated = candidateFromDb.lastUpdatedMs;

        if (resumeResolvedRef.current) return;
        if (!local || dbUpdated > localUpdated) {
          setResumeCandidate(candidateFromDb);
          setShowResumePrompt(true);
          localResumeCandidateRef.current = candidateFromDb;
        }
      } catch {
        // No bloqueamos: localStorage es la fuente segura.
      }
    };

    void run();
  }, [dayIndex, routineId, userId]);

  const applySession = useCallback(
    (next: WorkoutSessionStateV1) => {
      setSession(next);
      persistToLocal(next);

      if (next.phase === "workout") {
        activeStartedAtRef.current = Date.now();
      } else if (next.phase === "rest") {
        activeStartedAtRef.current = null;
      }
    },
    [persistToLocal]
  );

  const startNewWorkout = useCallback(() => {
    resumeResolvedRef.current = true;
    const next = buildDefaultSession({ routineId, dayIndex });
    next.completedExerciseIndices = [];
    next.completedSetsByExercise = {};
    next.repsByExercise = {};
    next.phase = "workout";
    next.restUntilMs = null;
    next.currentExerciseIndex = 0;
    next.currentSet = 1;
    applySession(next);
    clearLocal();
    setShowResumePrompt(false);
    setResumeCandidate(null);
    localResumeCandidateRef.current = null;
  }, [applySession, clearLocal, dayIndex, routineId]);

  const continueWorkout = useCallback(() => {
    if (!resumeCandidate) return;
    resumeResolvedRef.current = true;
    setShowResumePrompt(false);
    applySession(resumeCandidate);
  }, [applySession, resumeCandidate]);

  // Rest timer runner
  useEffect(() => {
    if (phase !== "rest") return;
    if (!session.restUntilMs) return;

    let cancelled = false;
    const interval = window.setInterval(() => {
      if (cancelled) return;
      const remainingMs = session.restUntilMs ? session.restUntilMs - Date.now() : 0;
      if (remainingMs > 0) return;
      // Finish rest
      window.clearInterval(interval);
      const now = Date.now();
      const nextDuration = session.activeDurationMs;

      setSession((prev) => {
        const next: WorkoutSessionStateV1 = {
          ...prev,
          phase: "workout",
          restUntilMs: null,
          lastUpdatedMs: now,
          activeDurationMs: nextDuration,
        };
        // Important: persist this transition so when the user closes/reopens the app,
        // we resume with the correct "nombre del entrenamiento".
        persistToLocal(next);
        scheduleSupabaseSave(next, false);
        return next;
      });
      activeStartedAtRef.current = now;

      // iOS aviso: 3 pulsos cortos
      try {
        if ("vibrate" in navigator) navigator.vibrate([25, 15, 25, 15, 25]);
      } catch {
        // ignore
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [phase, session.activeDurationMs, session.restUntilMs, persistToLocal, scheduleSupabaseSave]);

  const restRemainingSeconds = useMemo(() => {
    if (phase !== "rest" || !session.restUntilMs) return 0;
    const remainingMs = session.restUntilMs - nowTick;
    return Math.max(0, Math.ceil(remainingMs / 1000));
  }, [nowTick, phase, session.restUntilMs]);

  const vibrateOnLowRestRef = useRef(false);
  useEffect(() => {
    if (phase !== "rest") {
      vibrateOnLowRestRef.current = false;
      return;
    }
    const remaining = restRemainingSeconds;
    if (remaining <= 5 && remaining > 0 && !vibrateOnLowRestRef.current) {
      vibrateOnLowRestRef.current = true;
      // Latido sutil (haptics de aviso)
      try {
        if ("vibrate" in navigator) navigator.vibrate(10);
      } catch {
        // ignore
      }
    }
  }, [phase, restRemainingSeconds]);

  const [confettiBurstKey, setConfettiBurstKey] = useState(0);

  const runConfetti = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const originX = (rect.left + rect.width / 2) / window.innerWidth;
    const originY = (rect.top + rect.height / 2) / window.innerHeight;

    setConfettiBurstKey((k) => k + 1);

    const COLORS = ["#FFFFFF", "#00E5FF"];
    try {
      confetti({
        particleCount: 36,
        shapes: ["circle"],
        startVelocity: 18,
        spread: 55,
        origin: { x: originX, y: originY },
        colors: COLORS,
        scalar: 0.9,
      });
    } catch {
      // ignore
    }
  }, []);

  const computeRestDurationForCurrent = useCallback(() => {
    if (!currentExercise) return 60;
    return parseRestSeconds(currentExercise.rest);
  }, [currentExercise]);

  const saveSnapshot = useCallback(
    (next: WorkoutSessionStateV1, completed: boolean) => {
      persistToLocal(next);
      scheduleSupabaseSave(next, completed);
    },
    [persistToLocal, scheduleSupabaseSave]
  );

  const handleEditReps = useCallback(() => {
    if (!currentExercise) return;
    const defaultVal = session.repsByExercise[currentExerciseIndex] ?? displayRepsDefault;
    setRepsDraft(defaultVal);
    setEditingReps(true);
  }, [currentExercise, currentExerciseIndex, displayRepsDefault, session.repsByExercise]);

  const closeEditReps = useCallback(() => setEditingReps(false), []);

  const saveRepsDraft = useCallback(() => {
    if (!currentExercise) return;
    const trimmed = repsDraft.trim();
    const asInt = parseFirstInt(trimmed);
    const repsToStore = asInt === null ? trimmed : String(asInt);

    setSession((prev) => {
      const next: WorkoutSessionStateV1 = {
        ...prev,
        repsByExercise: {
          ...prev.repsByExercise,
          [currentExerciseIndex]: repsToStore,
        },
        lastUpdatedMs: Date.now(),
      };
      saveSnapshot(next, false);
      return next;
    });
    setEditingReps(false);
  }, [currentExercise, currentExerciseIndex, repsDraft, saveSnapshot]);

  type FinalStats = {
    totalUnderTensionMs: number;
    volumeKg: number;
    caloriesEstimate: number;
    durationLabel: string;
  };

  const finalStatsRef = useRef<FinalStats | null>(null);

  const computeFinalStats = useCallback(
    ({
      stateBeforeFinish,
      exercises,
    }: {
      stateBeforeFinish: WorkoutSessionStateV1;
      exercises: AIExercise[];
    }): FinalStats => {
      const totalUnderTensionMs = stateBeforeFinish.activeDurationMs;

      let volumeKg = 0;
      for (let i = 0; i < exercises.length; i++) {
        const ex = exercises[i];
        const setsDone = stateBeforeFinish.completedSetsByExercise[i] ?? 0;
        const weight = typeof ex.weight_kg === "number" ? ex.weight_kg : null;
        const repsRaw = stateBeforeFinish.repsByExercise[i];
        const repsInt = repsRaw ? parseFirstInt(repsRaw) : parseFirstInt(ex.reps);
        if (weight === null || repsInt === null) continue;
        volumeKg += weight * repsInt * setsDone;
      }

      const minutes = totalUnderTensionMs / 60000;
      const caloriesEstimate = Math.max(20, Math.round(volumeKg * 0.04 * Math.max(0.5, minutes)));

      return {
        totalUnderTensionMs,
        volumeKg: Math.round(volumeKg),
        caloriesEstimate,
        durationLabel: formatDuration(totalUnderTensionMs),
      };
    },
    []
  );

  const handleSetComplete = useCallback(() => {
    if (!currentExercise) return;
    if (currentExerciseLocked) return;
    if (phase !== "workout") return;

    // iOS: vibrate 25 (impacto medio)
    try {
      if ("vibrate" in navigator) navigator.vibrate(25);
    } catch {
      // ignore
    }

    runConfetti();

    const now = Date.now();
    const restSec = computeRestDurationForCurrent();

    setSession((prev) => {
      const exercise = exercises[prev.currentExerciseIndex];
      if (!exercise) return prev;

      const setsTotal = exercise.sets;
      const isLastSet = prev.currentSet >= setsTotal;

      // Actualizar tiempo bajo tensión cuando salimos de “workout” hacia “rest”
      const activeStartedAt = activeStartedAtRef.current;
      const newActiveDuration = activeStartedAt ? prev.activeDurationMs + (now - activeStartedAt) : prev.activeDurationMs;

      if (!isLastSet) {
        const next: WorkoutSessionStateV1 = {
          ...prev,
          completedSetsByExercise: {
            ...prev.completedSetsByExercise,
            [prev.currentExerciseIndex]: prev.currentSet,
          },
          currentSet: prev.currentSet + 1,
          phase: "rest",
          restUntilMs: now + restSec * 1000,
          activeDurationMs: newActiveDuration,
          lastUpdatedMs: now,
        };
        // En rest, el activeStartedAt se “pausa”
        activeStartedAtRef.current = null;
        saveSnapshot(next, false);
        return next;
      }

      // Ejercicio finalizado
      const completedExerciseIndices = prev.completedExerciseIndices.includes(prev.currentExerciseIndex)
        ? prev.completedExerciseIndices
        : [...prev.completedExerciseIndices, prev.currentExerciseIndex];

      const completedSetsByExercise: Record<number, number> = {
        ...prev.completedSetsByExercise,
        [prev.currentExerciseIndex]: setsTotal,
      };

      const nextExerciseIndex = prev.currentExerciseIndex + 1;
      if (nextExerciseIndex >= exercises.length) {
        const finishTime = now;
        const totalActive = newActiveDuration; // active paused on last set completion
        const stats = computeFinalStats({
          stateBeforeFinish: {
            ...prev,
            completedExerciseIndices,
            completedSetsByExercise,
            activeDurationMs: totalActive,
            lastUpdatedMs: finishTime,
          },
          exercises,
        });

        const next: WorkoutSessionStateV1 = {
          ...prev,
          completedExerciseIndices,
          completedSetsByExercise,
          currentExerciseIndex: prev.currentExerciseIndex,
          currentSet: setsTotal,
          phase: "finished",
          restUntilMs: null,
          activeDurationMs: totalActive,
          lastUpdatedMs: finishTime,
        };
        activeStartedAtRef.current = null;
        saveSnapshot(next, true);
        // Guardamos stats en un state separado (render)
        finalStatsRef.current = stats;
        return next;
      }

      const next: WorkoutSessionStateV1 = {
        ...prev,
        completedExerciseIndices,
        completedSetsByExercise,
        currentExerciseIndex: nextExerciseIndex,
        currentSet: 1,
        phase: "workout",
        restUntilMs: null,
        activeDurationMs: newActiveDuration,
        lastUpdatedMs: now,
      };

      activeStartedAtRef.current = now;
      saveSnapshot(next, false);
      return next;
    });
  }, [computeFinalStats, computeRestDurationForCurrent, currentExercise, currentExerciseLocked, exercises, phase, runConfetti, saveSnapshot]);

  const [finalStats, setFinalStats] = useState<FinalStats | null>(null);

  // Mantener el marcador de tiempo activo correcto al (re)entrar a “workout”.
  useEffect(() => {
    if (session.phase === "workout") {
      if (activeStartedAtRef.current === null) activeStartedAtRef.current = Date.now();
    } else {
      activeStartedAtRef.current = null;
    }
  }, [session.phase]);

  useEffect(() => {
    if (session.phase !== "finished") return;
    if (!finalStatsRef.current) return;
    // Solo asignamos una vez: el ref representa el cálculo definitivo.
    setFinalStats((prev) => (prev ? prev : finalStatsRef.current));
  }, [session.phase]);

  const progressBars = useMemo(() => {
    return exercises.map((_, i) => {
      const ex = exercises[i];
      const setsTotal = ex.sets || 1;
      let fraction = 0;
      if (i < currentExerciseIndex) {
        fraction = 1;
      } else if (i === currentExerciseIndex) {
        const doneSets = clamp(session.currentSet - 1, 0, setsTotal);
        fraction = doneSets / setsTotal;
      }
      return { i, fraction };
    });
  }, [currentExerciseIndex, exercises, session.currentSet]);

  const lockTapHandler = useCallback(() => {
    // En esta fase, redirigimos al dashboard de compra existente (o paywall genérico).
    // Mantiene la experiencia coherente con el resto del producto.
    window.location.href = "/dashboard";
  }, []);

  // Keyboard: confirma edición de reps con Enter
  useEffect(() => {
    if (!editingReps) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter") saveRepsDraft();
      if (e.key === "Escape") closeEditReps();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeEditReps, editingReps, saveRepsDraft]);

  const exerciseFocus = day.focus;
  const focusParts = (() => {
    const parts = exerciseFocus.split(/[—–-]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) return { primary: parts[0], secondary: parts.slice(1).join(" / ") };
    return { primary: exerciseFocus, secondary: "Biomecánica & técnica" };
  })();

  const onSaveWrap = useCallback(async () => {
    if (!finalStats) return;
    // Generamos una imagen minimalista en canvas y usamos share si existe.
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Fondo
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, "#0B0B0C");
    grad.addColorStop(0.5, "#161617");
    grad.addColorStop(1, "#000000");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Mancha dorada
    ctx.fillStyle = "rgba(255,215,0,0.18)";
    ctx.beginPath();
    ctx.arc(canvas.width * 0.2, canvas.height * 0.25, 260, 0, Math.PI * 2);
    ctx.fill();

    // Logo simple
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 76px system-ui, -apple-system, Segoe UI, Roboto, Arial";
    ctx.fillText("GymSuite", 110, 220);

    ctx.fillStyle = "rgba(0,229,255,0.95)";
    ctx.font = "700 26px system-ui, -apple-system, Segoe UI, Roboto, Arial";
    ctx.fillText("Wrap de Entrenamiento", 110, 265);

    // Stats
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 44px system-ui, -apple-system, Segoe UI, Roboto, Arial";
    ctx.fillText("Resumen", 110, 370);

    const line = (y: number, label: string, value: string) => {
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = "700 30px system-ui, -apple-system, Segoe UI, Roboto, Arial";
      ctx.fillText(label, 110, y);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "900 30px system-ui, -apple-system, Segoe UI, Roboto, Arial";
      ctx.fillText(value, 520, y);
    };

    line(470, "Tiempo", finalStats.durationLabel);
    line(545, "Volumen", `${finalStats.volumeKg} Kg`);
    line(620, "Calorías", `${finalStats.caloriesEstimate} kcal`);

    // Botón/nota
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    const bx = 110;
    const by = 760;
    const bw = 860;
    const bh = 190;
    const r = 32;
    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.arcTo(bx + bw, by, bx + bw, by + bh, r);
    ctx.arcTo(bx + bw, by + bh, bx, by + bh, r);
    ctx.arcTo(bx, by + bh, bx, by, r);
    ctx.arcTo(bx, by, bx + bw, by, r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#00E5FF";
    ctx.font = "900 44px system-ui, -apple-system, Segoe UI, Roboto, Arial";
    ctx.fillText("Listo para compartir", bx + 70, by + 120);

    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
    if (!blob) return;

    const file = new File([blob], "gymsuite-workout-wrap.png", { type: "image/png" });

    try {
      type ShareNavigator = Navigator & { canShare?: (data: ShareData) => Promise<boolean> };
      const shareNav = navigator as ShareNavigator;
      if (navigator.share && shareNav.canShare) {
        const can = await shareNav.canShare({ files: [file] });
        if (can) {
          await navigator.share({
            files: [file],
            title: "GymSuite Wrap de Entrenamiento",
            text: "Mi rutina está lista. GymSuite Fitness.",
          });
          return;
        }
      }
    } catch {
      // ignore
    }

    // Fallback: descarga
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gymsuite-workout-wrap.png";
    a.click();
    URL.revokeObjectURL(url);
  }, [finalStats]);

  const currentRestSec = useMemo(() => {
    if (!currentExercise) return 60;
    return parseRestSeconds(currentExercise.rest);
  }, [currentExercise]);

  const countdownLabel = useMemo(() => {
    const sec = restRemainingSeconds;
    const clamped = clamp(sec, 0, 9999);
    return `${clamped}`;
  }, [restRemainingSeconds]);

  if (completionStatus === "checking") {
    return (
      <div
        className="h-full w-full bg-black flex flex-col items-center justify-center px-8 text-center"
        style={{
          touchAction: "none",
          paddingTop: "env(safe-area-inset-top, 24px)",
          paddingBottom: "env(safe-area-inset-bottom, 32px)",
        }}
      >
        <div className="w-16 h-16 rounded-[32px] bg-white/5 border border-white/10 backdrop-blur-xl flex items-center justify-center shadow-[0_30px_70px_rgba(0,0,0,0.55)]">
          <div className="w-4 h-4 rounded-full bg-apple-blue/90 shadow-[0_0_22px_rgba(0,229,255,0.25)] animate-pulse" />
        </div>
        <div className="mt-6 text-[14px] text-zinc-500 font-medium">Verificando tu confirmación...</div>
      </div>
    );
  }

  if (completionStatus === "completed") {
    return (
      <div
        className="h-full w-full bg-black flex flex-col items-center justify-center px-8 text-center"
        style={{
          touchAction: "none",
          paddingTop: "env(safe-area-inset-top, 24px)",
          paddingBottom: "env(safe-area-inset-bottom, 32px)",
        }}
      >
        <div className="max-w-xs">
          <div className="w-16 h-16 mx-auto rounded-[32px] bg-white/5 border border-white/10 backdrop-blur-xl flex items-center justify-center">
            <Check size={26} color="#00E5FF" />
          </div>
          <h2 className="mt-5 text-[20px] font-black text-white tracking-tight">Entrenamiento ya confirmado</h2>
          <p className="mt-3 text-zinc-500 text-[14px] leading-relaxed">
            Ya registramos este día en tu pasaporte. Puedes volver al panel.
          </p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={navBack}
            className="mt-7 w-full h-14 rounded-[28px] bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-black tracking-tight shadow-[0_0_30px_rgba(0,122,255,0.25)]"
            style={{ transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)" }}
          >
            Volver al Pasaporte
          </motion.button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="h-full w-full bg-black flex flex-col items-center justify-start relative overflow-hidden select-none"
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {/* Prompt de recuperación */}
      <AnimatePresence>
        {showResumePrompt && resumeCandidate && (
          <motion.div
            className="fixed inset-0 z-[120] flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-black/65 backdrop-blur-xl" />
            <motion.div
              className="relative w-full max-w-[420px] rounded-[32px] border border-white/10 bg-[#0A0A0B]/90 backdrop-blur-2xl px-6 py-7"
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.98, opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
                Continuar entrenamiento
              </div>
              <div className="mt-3 text-[22px] font-black tracking-tight text-white">
                ¿Continuar con tu entrenamiento de {day.focus}?
              </div>
              <div className="mt-4 text-zinc-500 text-[14px] leading-relaxed">
                Recuperaremos tu progreso para que vuelvas al flujo sin perder series ni descanso.
              </div>

              <div className="mt-7 flex flex-col gap-3">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={continueWorkout}
                  className="h-14 rounded-[24px] font-black text-[16px] text-black"
                  style={{
                    background: "linear-gradient(135deg, #007AFF 0%, #00E5FF 80%)",
                    boxShadow: "0 0 30px rgba(0,229,255,0.15)",
                    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                >
                  Continuar
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={startNewWorkout}
                  className="h-12 rounded-[22px] font-semibold text-[14px] text-white"
                  style={{
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.10)",
                  }}
                >
                  Empezar de nuevo
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header: progress bars */}
      <div className="absolute top-0 left-0 right-0 z-20 px-5 pt-3">
        <div className="flex gap-3 items-center">
          {progressBars.map(({ i, fraction }) => {
            const isCurrent = i === currentExerciseIndex;
            const bg = i < currentExerciseIndex ? "rgba(0,229,255,0.9)" : "rgba(255,255,255,0.12)";
            const bd = i < currentExerciseIndex ? "rgba(0,229,255,0.35)" : "rgba(255,255,255,0.10)";
            return (
              <div key={i} className="flex-1 h-[2px] rounded-full" style={{ position: "relative", background: bd }}>
                <motion.div
                  className="absolute top-0 left-0 bottom-0 rounded-full"
                  style={{ background: bg }}
                  animate={{ width: `${fraction * 100}%` }}
                  transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                />
                {isCurrent && (
                  <motion.div
                    className="absolute inset-0 rounded-full"
                    style={{ boxShadow: "0 0 14px rgba(0,229,255,0.35)" }}
                    animate={{ opacity: [0.55, 1, 0.55] }}
                    transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Stage */}
      <div className="w-full flex flex-col flex-1 items-center justify-center px-5 pt-14">
        <div className="w-full flex-1 flex flex-col items-center justify-center">
          <AnimatePresence mode="wait">
            {phase !== "finished" ? (
              <motion.div
                key={`${phase}:${session.currentExerciseIndex}`}
                initial={{ opacity: 0, y: 26, scale: 0.82 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -24, scale: 0.96 }}
                transition={{ duration: 0.32, ease: [0.4, 0, 0.2, 1] }}
                className="w-full max-w-[420px] rounded-[40px] border border-white/10 bg-white/5 backdrop-blur-2xl px-6 py-7 relative overflow-hidden"
                style={{
                  boxShadow: "0 30px 80px rgba(0,0,0,0.55)",
                }}
              >
                {/* Glass ambient */}
                <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 70% 60% at 50% 30%, rgba(0,229,255,0.10), transparent 60%)" }} />

                {/* Media placeholder */}
                <div className="relative w-full aspect-square rounded-[30px] overflow-hidden border border-white/10 bg-white/5">
                  <div
                    className="absolute inset-0"
                    style={{
                      background: "linear-gradient(120deg, rgba(255,255,255,0.04) 0%, rgba(0,229,255,0.10) 45%, rgba(255,255,255,0.04) 100%)",
                      transform: "translateX(-30%)",
                    }}
                  />
                  <motion.div
                    className="absolute inset-0"
                    animate={{ x: ["-120%", "120%"] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
                    style={{
                      background: "linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.10) 50%, transparent 70%)",
                    }}
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-14 h-14 rounded-full border border-white/10 bg-black/20 flex items-center justify-center">
                      <div className="w-7 h-7 rounded-full bg-apple-blue/30" />
                    </div>
                  </div>
                </div>

                <div className="mt-7">
                  <div className="text-4xl font-black leading-tight tracking-tight text-white">
                    {currentExercise?.name ?? "—"}
                  </div>

                  <div className="mt-2">
                    <div className="text-[14px] font-semibold" style={{ color: "#00E5FF" }}>
                      {focusParts.primary}
                    </div>
                    <div className="text-[12px] font-semibold text-zinc-400">{focusParts.secondary}</div>
                  </div>
                </div>

                {/* Metrics row */}
                <div className="mt-7 grid grid-cols-3 gap-3">
                  <div className="col-span-1">
                    <SeriesCounter currentSet={session.currentSet} totalSets={totalSetsForCurrent} />
                  </div>
                  <div className="col-span-1">
                    <MetricCard
                      label="Reps"
                      value={repsValueForCurrent}
                      accent="cyan"
                      onTap={currentExerciseLocked || phase !== "workout" ? undefined : handleEditReps}
                    />
                  </div>
                  <div className="col-span-1">
                    <MetricCard
                      label="Peso"
                      value={typeof currentExercise?.weight_kg === "number" ? `${currentExercise.weight_kg} Kg` : "—"}
                      accent="white"
                    />
                  </div>
                </div>

                {/* Locked overlay */}
                {currentExerciseLocked && <LockedOverlay onTap={lockTapHandler} />}
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Rest Island */}
          <AnimatePresence>
            {phase === "rest" && currentExercise && (
              <motion.div
                key="rest-island"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                className="absolute left-0 right-0 top-0 bottom-0 z-40"
              >
                <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.42)", backdropFilter: "blur(14px)" }} />
                <div
                  className="absolute left-1/2 top-[17%] -translate-x-1/2 w-full max-w-[420px] rounded-[44px] border border-white/10 bg-white/5 backdrop-blur-2xl px-6 py-7"
                  style={{
                    boxShadow: "0 40px 100px rgba(0,0,0,0.6)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-[12px] font-semibold uppercase tracking-[0.22em] text-zinc-500">Descanso</div>
                    <div className="text-[12px] font-semibold text-zinc-500">
                      {session.currentSet} / {currentExercise.sets}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-center">
                    <motion.div
                      initial={false}
                      animate={{
                        scale: restRemainingSeconds <= 5 ? [1, 1.08, 1] : 1,
                        color: restRemainingSeconds <= 5 ? "rgba(255,59,48,0.95)" : "rgba(255,255,255,0.95)",
                      }}
                      transition={{ duration: 0.6, repeat: restRemainingSeconds <= 5 ? Infinity : 0, ease: "easeInOut" }}
                      className="text-[76px] font-black tracking-tight leading-none"
                      style={{ textShadow: restRemainingSeconds <= 5 ? "0 0 28px rgba(255,59,48,0.26)" : "none" }}
                    >
                      {countdownLabel}
                    </motion.div>
                  </div>

                  <div className="mt-4 text-center text-zinc-500 font-semibold text-[13px]">
                    {restRemainingSeconds <= 5 ? "Respira. Vuelve a la carga." : "El siguiente set está cerca."}
                  </div>

                  <div className="mt-6 h-[2px] w-full rounded-full" style={{ background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
                    <motion.div
                      initial={false}
                      animate={{ width: `${(1 - restRemainingSeconds / currentRestSec) * 100}%` }}
                      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                      style={{ height: "100%", background: "linear-gradient(90deg, #007AFF 0%, #00E5FF 70%)" }}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Reps editor */}
          <AnimatePresence>
            {editingReps && currentExercise && (
              <motion.div
                className="absolute inset-0 z-[60] flex items-end justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div
                  className="absolute inset-0"
                  style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(16px)" }}
                  onClick={closeEditReps}
                />
                <motion.div
                  className="relative w-full max-w-[480px] rounded-[32px] border border-white/10 bg-[#0A0A0B]/85 backdrop-blur-2xl px-6 py-6"
                  initial={{ y: 28, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 20, opacity: 0 }}
                  transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                >
                  <div className="text-[14px] font-semibold uppercase tracking-[0.22em] text-zinc-500">Editar Reps</div>
                  <div className="mt-2 text-[22px] font-black tracking-tight">{currentExercise.name}</div>

                  <div className="mt-6 flex items-center gap-3">
                    <input
                      value={repsDraft}
                      inputMode="numeric"
                      onChange={(e) => setRepsDraft(e.target.value)}
                      className="flex-1 h-14 rounded-[22px] bg-white/5 border border-white/10 text-white text-center text-[24px] font-black outline-none"
                    />
                    <div className="text-white/70 font-black text-[16px]">reps</div>
                  </div>

                  <div className="mt-5 flex gap-3">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={closeEditReps}
                      className="flex-1 h-14 rounded-[22px] bg-white/5 border border-white/10 text-white font-semibold text-[16px]"
                      style={{ transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)" }}
                    >
                      Cancelar
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={saveRepsDraft}
                      className="flex-1 h-14 rounded-[22px] bg-apple-blue text-black font-black text-[16px]"
                      style={{ transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)" }}
                    >
                      Guardar
                    </motion.button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Footer */}
      <div className="w-full pb-[env(safe-area-inset-bottom,0px)] px-5 z-30">
        <div className="w-full flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={navBack}
            className="w-14 h-14 rounded-full bg-white/5 border border-white/10 flex items-center justify-center"
            style={{ backdropFilter: "blur(22px)" }}
          >
            <ChevronLeft color="rgba(255,255,255,0.8)" />
          </button>

          <motion.button
            ref={buttonRef}
            type="button"
            onClick={handleSetComplete}
            disabled={phase !== "workout" || currentExerciseLocked}
            whileTap={{ scale: 0.96 }}
            transition={{ type: "spring", stiffness: 400, damping: 22 }}
            className="relative w-[72px] h-[72px] rounded-full flex items-center justify-center"
            style={{
              background: "linear-gradient(135deg, rgba(0,122,255,0.95) 0%, rgba(0,229,255,0.9) 60%, rgba(191,90,242,0.6) 100%)",
              boxShadow: "0 0 40px rgba(0,229,255,0.18)",
              border: "1px solid rgba(255,255,255,0.10)",
            }}
          >
            <Check color="#000" size={28} />
            {/* Confetti burst anchor (no DOM needed; keeps key for re-render) */}
            <span className="sr-only">{confettiBurstKey}</span>
          </motion.button>

          <button
            type="button"
            onClick={() => window.location.href = "/dashboard"}
            className="w-14 h-14 rounded-full bg-white/5 border border-white/10 flex items-center justify-center"
            style={{ backdropFilter: "blur(22px)" }}
            aria-label="Ajustes"
          >
            <SettingsIcon color="rgba(255,255,255,0.8)" size={18} />
          </button>
        </div>
      </div>

      {/* Finished Screen */}
      <AnimatePresence>
        {phase === "finished" && finalStats && (
          <motion.div
            className="absolute inset-0 z-[80] flex flex-col items-center justify-center overflow-hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="absolute inset-0"
              style={{
                background: "radial-gradient(circle at 50% 35%, rgba(255,215,0,0.35) 0%, rgba(255,215,0,0.12) 35%, rgba(0,0,0,1) 75%)",
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background: "linear-gradient(180deg, rgba(255,215,0,0.08) 0%, rgba(0,0,0,0.95) 70%)",
              }}
            />
            <div className="relative w-full px-6">
              <motion.div
                initial={{ y: 18, opacity: 0, scale: 0.98 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
                className="mx-auto w-full max-w-[520px] rounded-[44px] border border-white/10 bg-black/40 backdrop-blur-2xl px-7 py-8"
              >
                <div className="flex items-center justify-between">
                  <div className="text-[14px] font-semibold uppercase tracking-[0.22em]" style={{ color: "rgba(255,215,0,0.95)" }}>
                    Entrenamiento Completado
                  </div>
                  <div className="w-10 h-10 rounded-full border border-white/10 bg-white/5 flex items-center justify-center">
                    <div className="w-3 h-3 rounded-full bg-apple-blue/50" />
                  </div>
                </div>

                <div className="mt-6 text-4xl font-black tracking-tight text-white">Tu Wrap</div>
                <div className="mt-2 text-zinc-400 font-semibold">
                  {day.focus}
                </div>

                <div className="mt-7 grid grid-cols-3 gap-3">
                  <div className="rounded-[28px] bg-white/5 border border-white/10 p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">Tiempo bajo tensión</div>
                    <div className="mt-2 text-[22px] font-black">{finalStats.durationLabel}</div>
                  </div>
                  <div className="rounded-[28px] bg-white/5 border border-white/10 p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">Volumen total</div>
                    <div className="mt-2 text-[22px] font-black">{finalStats.volumeKg} Kg</div>
                  </div>
                  <div className="rounded-[28px] bg-white/5 border border-white/10 p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">Calorías</div>
                    <div className="mt-2 text-[22px] font-black">{finalStats.caloriesEstimate} kcal</div>
                  </div>
                </div>

                <div className="mt-7 flex gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={onSaveWrap}
                    className="flex-1 h-14 rounded-[28px] bg-white text-black font-black text-[16px]"
                    style={{ transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)" }}
                  >
                    Guardar en Carrete
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={onSaveWrap}
                    className="flex-1 h-14 rounded-[28px] bg-white/5 border border-white/10 text-white font-semibold text-[16px]"
                    style={{ transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)" }}
                  >
                    Compartir
                  </motion.button>
                </div>

                <div className="mt-5 flex justify-center">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={navBack}
                    className="h-12 px-6 rounded-[22px] bg-white/5 border border-white/10 text-white font-semibold text-[15px]"
                  >
                    Siguiente Ejercicio
                  </motion.button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

