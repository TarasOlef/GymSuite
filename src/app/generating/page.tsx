"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { GenerateRoutineRequest } from "@/types/ai";
import { useWorkoutGenerator } from "@/hooks/useWorkoutGenerator";
import { IOSSpinner } from "@/components/ui/IOSSpinner";

const APPLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

type PageState = "generating" | "error";

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

const ErrorState = ({ message, onRetry }: ErrorStateProps) => {
  const router = useRouter();

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: APPLE_EASE }}
      className="flex flex-col items-center justify-center px-8 text-center w-full h-full"
    >
      <div
        className="w-20 h-20 rounded-full flex items-center justify-center mb-6"
        style={{
          background: "linear-gradient(135deg, rgba(255,69,58,0.15) 0%, rgba(255,69,58,0.05) 100%)",
          border: "1px solid rgba(255,69,58,0.25)",
          boxShadow: "0 0 32px rgba(255,69,58,0.12)",
        }}
      >
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 9v4M12 17h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
            stroke="rgba(255,69,58,0.9)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <h2 className="text-white text-xl font-bold tracking-tight mb-3">No pudimos completar el escaneo</h2>
      <p className="text-zinc-500 text-[15px] leading-relaxed mb-10 max-w-xs">{message}</p>

      <div className="flex flex-col w-full max-w-xs gap-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={{ type: "spring", stiffness: 400, damping: 20 }}
          onClick={() => router.replace("/scan")}
          className="w-full h-14 rounded-2xl font-bold text-base text-white"
          style={{
            background: "linear-gradient(135deg, #007AFF 0%, #5856D6 100%)",
            boxShadow: "0 0 28px rgba(0,122,255,0.30)",
          }}
        >
          Reintentar Escaneo
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={{ type: "spring", stiffness: 400, damping: 20 }}
          onClick={onRetry}
          className="w-full h-12 rounded-2xl font-semibold text-sm text-zinc-400"
          style={{
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          Probar con el mismo escaneo
        </motion.button>
      </div>
    </motion.div>
  );
};

function buildPhases(city: string): string[] {
  const safeCity = city.trim() || "tu ciudad";
  return [
    "GymSuite IA analizando infraestructura biomecánica...",
    "Identificando estaciones de fuerza y pesos libres...",
    `Sincronizando volumen de carga con tu estancia en ${safeCity}...`,
    "Finalizando tu Pasaporte de Fitness personalizado...",
  ];
}

type GoalKey = GenerateRoutineRequest["goal"];
type LevelKey = GenerateRoutineRequest["level"];

type ContourBox = { id: string; left: number; top: number; width: number; height: number };

const contourBoxes: ContourBox[] = [
  { id: "c1", left: 18, top: 18, width: 22, height: 10 },
  { id: "c2", left: 55, top: 24, width: 18, height: 9 },
  { id: "c3", left: 24, top: 52, width: 24, height: 12 },
  { id: "c4", left: 58, top: 58, width: 18, height: 10 },
  { id: "c5", left: 40, top: 36, width: 16, height: 8 },
];

function isValidDbPrefs(p: unknown): p is Record<string, unknown> {
  if (!p || typeof p !== "object") return false;
  const r = p as Record<string, unknown>;
  return typeof r.goal === "string" && typeof r.level === "string";
}

/** Preferencias por defecto si el perfil en Supabase aún no tiene JSON (p. ej. tras el test en /onboarding/test). */
function defaultPrefsForRoutine(): Record<string, unknown> {
  return {
    goal: "stay_active",
    level: "beginner",
    days_per_week: 3,
    session_duration_minutes: 45,
    biomechanicalLimits: [] as string[],
    gymArchetype: "Hotel Estándar",
    nutritionChallenge: "Falta de Proteína de calidad",
    technicalLevel: "Competente",
    travelLocation: "tu ciudad",
  };
}

/** Mapea `user_assessment` del test (localStorage) al shape que ya consume el motor de rutina. */
function prefsFromLocalAssessment(): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem("user_assessment");
    if (!raw) return null;
    const u = JSON.parse(raw) as Record<string, unknown>;
    const g = u.goal;
    const goal =
      g === "muscle"
        ? "build_muscle"
        : g === "fat-loss"
          ? "lose_weight"
          : "stay_active";
    const lvl = u.level;
    const level =
      lvl === "intermediate" ? "intermediate" : lvl === "advanced" ? "advanced" : "beginner";
    const stay = typeof u.stayDuration === "number" ? u.stayDuration : 7;
    const days_per_week = Math.min(7, Math.max(1, Math.round(Math.min(stay, 14) / 2) || 3)) as number;

    return {
      goal,
      level,
      days_per_week,
      session_duration_minutes: 45,
      biomechanicalLimits: Array.isArray(u.biomechanicalLimits)
        ? (u.biomechanicalLimits as string[])
        : [],
      gymArchetype: typeof u.gymArchetype === "string" ? u.gymArchetype : "Hotel Estándar",
      nutritionChallenge:
        typeof u.nutritionChallenge === "string" ? u.nutritionChallenge : "Falta de Proteína de calidad",
      technicalLevel: typeof u.technicalLevel === "string" ? u.technicalLevel : "Competente",
      travelTimeWindow: u.travelTimeWindow,
      travelStressSensitivity: u.travelStressSensitivity,
      travelLocation: typeof u.travelLocation === "string" ? u.travelLocation : "tu ciudad",
      stayDuration: stay,
    };
  } catch {
    return null;
  }
}

function GeneratingInner() {
  const router = useRouter();
  const [imgUrlParam, setImgUrlParam] = useState<string | null>(null);

  const [pageState, setPageState] = useState<PageState>("generating");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [request, setRequest] = useState<GenerateRoutineRequest | null>(null);

  const [cityForPhases, setCityForPhases] = useState<string>("tu ciudad");
  const phases = useMemo(() => buildPhases(cityForPhases), [cityForPhases]);

  const [phraseIndex, setPhraseIndex] = useState(0);
  const [visibleContours, setVisibleContours] = useState<string[]>([]);
  const didNavigateToDashboard = useRef(false);

  const scanCycleMs = 5600;
  const vibrate = useCallback((pattern: number | number[]) => {
    if ("vibrate" in navigator) navigator.vibrate(pattern);
  }, []);

  const { state: genState, start, reset } = useWorkoutGenerator({
    timeoutMs: 95_000,
    onHaptic: (kind) => {
      if (kind === "start") vibrate(10);
      if (kind === "error") vibrate([10, 20, 10]);
      if (kind === "success") vibrate(12);
    },
  });

  // Evita `useSearchParams` (CSR bailout) en despliegues: leemos desde `window` cuando existe.
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      setImgUrlParam(sp.get("imgUrl"));
    } catch {
      setImgUrlParam(null);
    }
  }, []);

  useEffect(() => {
    router.prefetch("/dashboard");
  }, [router]);

  // Sin imagen (entrada directa o sessionStorage perdido): volver al escaneo tras unos segundos.
  useEffect(() => {
    if (imageUrl) return;
    const t = window.setTimeout(() => {
      router.replace("/scan");
    }, 5000);
    return () => window.clearTimeout(t);
  }, [imageUrl, router]);

  // 1) Resolve imageUrl (querystring first, then sessionStorage)
  useEffect(() => {
    if (imgUrlParam) {
      setImageUrl(imgUrlParam);
      return;
    }
    try {
      const raw = sessionStorage.getItem("last_scan_public_url");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { imgUrl?: unknown };
      if (typeof parsed.imgUrl === "string") setImageUrl(parsed.imgUrl);
    } catch {
      // ignore
    }
  }, [imgUrlParam]);

  // 2) Load user preferences from Supabase and build a strict GenerateRoutineRequest
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!imageUrl) return;
      try {
        const supabase = createClient();
        const authRes = await supabase.auth.getUser();
        if (authRes.error || !authRes.data.user) {
          throw new Error("No hay sesión activa. Vuelve a iniciar sesión.");
        }

        const userId = authRes.data.user.id;
        const { data: profileRow, error: profileError } = await supabase
          .from("profiles")
          .select("preferences,is_pro")
          .eq("id", userId)
          .single();

        if (profileError || !profileRow) {
          throw new Error("No pudimos leer tu perfil para generar la rutina.");
        }

        const profile = profileRow as unknown as { preferences: unknown; is_pro: boolean };
        const prefs = profile.preferences as unknown;
        let prefsRecord: Record<string, unknown>;
        if (isValidDbPrefs(prefs)) {
          prefsRecord = prefs;
        } else {
          prefsRecord = prefsFromLocalAssessment() ?? defaultPrefsForRoutine();
        }

        const dbGoal = prefsRecord.goal;
        const dbLevel = prefsRecord.level;
        const dbDays = prefsRecord.days_per_week;
        const dbTime = prefsRecord.session_duration_minutes;

        const biomechanicalLimits =
          Array.isArray(prefsRecord.biomechanicalLimits) && prefsRecord.biomechanicalLimits.every((x: unknown) => typeof x === "string")
            ? (prefsRecord.biomechanicalLimits as string[])
            : [];

        const gymArchetype =
          typeof prefsRecord.gymArchetype === "string" ? prefsRecord.gymArchetype : "Hotel Estándar";

        const nutritionChallenge =
          typeof prefsRecord.nutritionChallenge === "string" ? prefsRecord.nutritionChallenge : "Falta de Proteína de calidad";

        const technicalLevel =
          typeof prefsRecord.technicalLevel === "string" ? prefsRecord.technicalLevel : "Competente";

        const travelTimeWindow =
          typeof prefsRecord.travelTimeWindow === "string" &&
          ["Express", "Estándar", "Performance"].includes(prefsRecord.travelTimeWindow)
            ? (prefsRecord.travelTimeWindow as "Express" | "Estándar" | "Performance")
            : undefined;

        const travelStressSensitivity =
          typeof prefsRecord.travelStressSensitivity === "string" &&
          ["Me agota", "Soy resiliente", "Variable"].includes(prefsRecord.travelStressSensitivity)
            ? (prefsRecord.travelStressSensitivity as "Me agota" | "Soy resiliente" | "Variable")
            : undefined;
        const travelLocation = typeof prefsRecord.travelLocation === "string" ? prefsRecord.travelLocation : "tu ciudad";

        const isPro = Boolean(profile.is_pro) || (dbLevel === "intermediate" || dbLevel === "advanced");

        const goal: GoalKey =
          dbGoal === "build_muscle" ? "strength" : dbGoal === "lose_weight" ? "tone" : "maint";

        const level: LevelKey = isPro ? "pro" : "beg";

        const daysPerWeek = typeof dbDays === "number" ? dbDays : 3;
        const days: GenerateRoutineRequest["days"] =
          daysPerWeek <= 2 ? 2 : daysPerWeek <= 3 ? 3 : daysPerWeek <= 4 ? 4 : 5;

        const sessionMinutes = typeof dbTime === "number" ? dbTime : 45;
        const time: GenerateRoutineRequest["time"] = sessionMinutes === 30 ? 30 : sessionMinutes === 60 ? 60 : 45;

        const built: GenerateRoutineRequest = {
          user_id: userId,
          image_url: imageUrl,
          days,
          time,
          goal,
          level,
          is_pro: isPro,
          assessment: {
            biomechanicalLimits,
            gymArchetype,
            nutritionChallenge,
            technicalLevel,
            travelTimeWindow,
            travelStressSensitivity,
            travelLocation,
            daysPerWeek: typeof prefsRecord.daysPerWeek === "number" ? prefsRecord.daysPerWeek : daysPerWeek,
            stayDuration:
              typeof prefsRecord.stayDuration === "number" ? prefsRecord.stayDuration : undefined,
          },
        };

        if (cancelled) return;
        setCityForPhases(travelLocation);
        setRequest(built);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "Error inesperado cargando preferencias.";
        setErrorMessage(msg);
        setPageState("error");
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  // 3) Trigger generation once request is ready
  useEffect(() => {
    if (pageState !== "generating") return;
    if (!request) return;
    if (genState.status === "idle" || genState.status === "error") {
      start(request).catch(() => {
        // error state handled by hook
      });
    }
  }, [pageState, request, genState.status, start]);

  // 4) Reflect hook state into page state machine
  useEffect(() => {
    const msg = genState.errorMessage ?? "";
    const looksLikeNotGym =
      /NOT_A_GYM/i.test(msg) ||
      /no detectamos un gimnasio/i.test(msg) ||
      /no es un gimnasio válido/i.test(msg);

    if (genState.status === "error") {
      if (looksLikeNotGym) {
        try {
          sessionStorage.setItem("last_scan_error", msg);
        } catch {
          // ignore
        }
        router.replace("/scan?error=not_a_gym");
        return;
      }

      setErrorMessage(msg || "No pudimos generar la rutina. Inténtalo de nuevo.");
      setPageState("error");
    }
    if (genState.status === "success") {
      if (didNavigateToDashboard.current) return;
      didNavigateToDashboard.current = true;
      // Recarga completa para que el dashboard SSR vea la sesión y la rutina nueva.
      void (async () => {
        try {
          const supabase = createClient();
          await supabase.auth.refreshSession();
        } catch {
          // ignore
        }
        window.location.href = "/dashboard";
      })();
    }
  }, [genState.errorMessage, genState.status, router]);

  // 5) Phrase cycling + haptics
  useEffect(() => {
    if (pageState !== "generating") return;
    if (phases.length === 0) return;
    const id = setInterval(() => {
      setPhraseIndex((p) => {
        const next = (p + 1) % phases.length;
        vibrate([10, 20, 10]);
        return next;
      });
    }, 3000);
    return () => clearInterval(id);
  }, [pageState, phases.length, vibrate]);

  // 6) Contours pseudo-IA
  useEffect(() => {
    if (pageState !== "generating") return;
    const id = setInterval(() => {
      const shuffled = [...contourBoxes].sort(() => Math.random() - 0.5);
      const pick = shuffled.slice(0, 2 + Math.floor(Math.random() * 2)).map((b) => b.id);
      setVisibleContours(pick);
    }, 1100);
    return () => clearInterval(id);
  }, [pageState]);

  // 7) Haptic when scan line hits bottom (cycle boundary)
  useEffect(() => {
    if (pageState !== "generating") return;
    const id = setInterval(() => vibrate(10), scanCycleMs);
    return () => clearInterval(id);
  }, [pageState, scanCycleMs, vibrate]);

  const handleRetrySame = useCallback(() => {
    setErrorMessage("");
    setPageState("generating");
    setPhraseIndex(0);
    setVisibleContours([]);
    reset();
  }, [reset]);

  /** Sin foto o sin request del perfil = pantalla “negra” vacía antes; mostramos loader premium. */
  const isBootstrapping =
    pageState === "generating" && (!imageUrl || !request);

  return (
    <div
      className="relative flex w-full flex-1 flex-col items-center justify-center overflow-hidden select-none min-h-[70dvh]"
      style={{
        touchAction: "none",
        background:
          "radial-gradient(ellipse 100% 70% at 50% -15%, rgba(0,122,255,0.14) 0%, transparent 50%), linear-gradient(180deg, #050508 0%, #000000 100%)",
      }}
    >
      {/* Noise overlay */}
      <div className="pointer-events-none absolute inset-0 bg-noise opacity-100" style={{ opacity: 0.03 }} />

      {/* Error / bootstrap / neural generating */}
      <AnimatePresence mode="wait">
        {pageState === "error" ? (
          <motion.div
            key="error"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.42, ease: APPLE_EASE }}
            className="absolute inset-0 flex items-center justify-center"
          >
            <ErrorState message={errorMessage || "Error inesperado."} onRetry={handleRetrySame} />
          </motion.div>
        ) : isBootstrapping ? (
          <motion.div
            key="bootstrap"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: APPLE_EASE }}
            className="flex h-full w-full flex-1 flex-col items-center justify-center px-0"
          >
            <div className="flex flex-col items-center gap-3 px-6">
              <IOSSpinner color="rgba(255,255,255,0.85)" className="w-8 h-8" />
              <p className="text-center text-sm text-zinc-400 max-w-[280px]">
                {!imageUrl
                  ? "Buscando la foto del escaneo… Si no hay ninguna, te devolvemos al escáner."
                  : "Cargando tu perfil…"}
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="generating"
            className="flex h-full w-full flex-col items-center justify-center px-4"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.28, ease: APPLE_EASE }}
          >
            {/* Neural photo card */}
            <div className="w-full max-w-sm flex flex-col items-center gap-6">
              <div className="relative w-full aspect-[3/4] glass-card rounded-[48px] overflow-hidden shadow-[0_40px_80px_-30px_rgba(0,0,0,0.65)]">
                {/* subtle glow */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "radial-gradient(ellipse 80% 70% at 50% 60%, rgba(0,122,255,0.12) 0%, rgba(88,86,214,0.06) 38%, transparent 70%)",
                  }}
                />

                {/* sharp base image */}
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Gimnasio escaneado"
                    className="absolute inset-0 w-full h-full object-cover"
                    draggable={false}
                  />
                ) : null}

                {/* blurred top overlay */}
                <motion.div
                  className="absolute inset-x-0 top-0 overflow-hidden"
                  style={{ backdropFilter: "blur(10px)" }}
                  animate={{ height: ["0%", "100%"] }}
                  transition={{ duration: scanCycleMs / 1000, repeat: Infinity, ease: "linear" }}
                >
                  <div
                    className="absolute inset-0"
                    style={{
                      filter: "blur(2px) saturate(1.7) hue-rotate(7deg) contrast(1.05)",
                      transform: "scale(1.02)",
                      opacity: 0.95,
                    }}
                  >
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover"
                        draggable={false}
                      />
                    ) : null}
                  </div>
                </motion.div>

                {/* kinetic scan line */}
                <motion.div
                  className="absolute left-0 right-0 h-[1px] z-20"
                  style={{
                    top: 0,
                    background: "#007AFF",
                    boxShadow: "0 0 16px rgba(0,122,255,0.85), 0 0 40px rgba(0,122,255,0.35)",
                  }}
                  animate={{ top: ["0%", "100%"] }}
                  transition={{ duration: scanCycleMs / 1000, repeat: Infinity, ease: "linear" }}
                />

                {/* pseudo contours */}
                <div className="absolute inset-0 pointer-events-none z-30">
                  <AnimatePresence>
                    {contourBoxes.map((b) => {
                      const isVisible = visibleContours.includes(b.id);
                      if (!isVisible) return null;
                      return (
                        <motion.div
                          key={b.id}
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 1.02 }}
                          transition={{ duration: 0.35, ease: APPLE_EASE }}
                          style={{
                            position: "absolute",
                            left: `${b.left}%`,
                            top: `${b.top}%`,
                            width: `${b.width}%`,
                            height: `${b.height}%`,
                            border: "1px solid rgba(0,122,255,0.70)",
                            boxShadow: "0 0 18px rgba(0,122,255,0.22)",
                            borderRadius: 12,
                          }}
                        />
                      );
                    })}
                  </AnimatePresence>
                </div>

                {/* shiny border */}
                <div className="absolute inset-0 pointer-events-none rounded-[48px]" style={{ border: "1px solid rgba(255,255,255,0.10)" }} />
              </div>

              {/* Dynamic phase text */}
              <div className="w-full max-w-xs text-center">
                <div className="text-[11px] font-semibold tracking-[0.22em] uppercase" style={{ color: "rgba(0,122,255,0.70)" }}>
                  Motor de IA GymSuite
                </div>
                  <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 max-w-full">
                    <span className="text-[10px] font-black uppercase tracking-[0.22em] text-zinc-500">Viaje</span>
                    <span className="text-[12px] font-semibold text-white/80 truncate">{cityForPhases}</span>
                  </div>

                <div className="mt-4 relative overflow-hidden min-h-[44px]">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={phraseIndex}
                      initial={{ y: 18, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -14, opacity: 0 }}
                      transition={{ duration: 0.56, ease: APPLE_EASE }}
                      className="text-white/65 text-[15px] font-medium leading-snug absolute inset-x-0"
                    >
                      {phases[phraseIndex]}
                    </motion.p>
                  </AnimatePresence>
                </div>

                <div className="mt-5 flex flex-col items-center gap-2 px-2">
                  <IOSSpinner color="rgba(255,255,255,0.85)" className="w-6 h-6" />
                  <p className="text-center text-[13px] text-zinc-400">
                    {genState.status === "running"
                      ? "Creando tu rutina…"
                      : genState.status === "success"
                        ? "Abriendo…"
                        : "Conectando…"}
                  </p>
                </div>

                <div className="mt-3 h-[16px]" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function GeneratingPage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex min-h-[70dvh] w-full flex-1 flex-col items-center justify-center gap-3 px-6"
          style={{
            background:
              "radial-gradient(ellipse 100% 70% at 50% -15%, rgba(0,122,255,0.14) 0%, transparent 50%), linear-gradient(180deg, #050508 0%, #000000 100%)",
          }}
        >
          <IOSSpinner color="rgba(255,255,255,0.85)" className="w-8 h-8" />
          <p className="text-sm text-zinc-400">Preparando generación…</p>
        </div>
      }
    >
      <GeneratingInner />
    </Suspense>
  );
}

