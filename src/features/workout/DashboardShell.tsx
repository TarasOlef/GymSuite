"use client";

import { useMemo, useRef, useState, useEffect, useLayoutEffect, useCallback } from "react";
import { motion, AnimatePresence, useAnimationControls } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import confetti from "canvas-confetti";
import type { AIRoutineDay, AIExercise } from "@/types/ai";
import { renameRoutine } from "@/app/actions/renameRoutine";
import { deleteRoutine } from "@/app/actions/deleteRoutine";
import CinematicLoader from "@/components/ui/CinematicLoader";
import { IOSSpinner } from "@/components/ui/IOSSpinner";
import { Toast } from "@/components/ui/Toast";

// ─────────────────────────────────────────────────────────────────────────────
// Supabase browser client
// ─────────────────────────────────────────────────────────────────────────────
function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Confetti — Apple Blue + White + Gold
// ─────────────────────────────────────────────────────────────────────────────
function celebrateUpgrade() {
  const COLORS = ["#007AFF", "#FFFFFF", "#FFD700", "#5856D6", "#FFC107"];
  const end = Date.now() + 2500;
  (function frame() {
    confetti({ particleCount: 6, angle: 60,  spread: 60, origin: { x: 0 }, colors: COLORS, startVelocity: 35 });
    confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1 }, colors: COLORS, startVelocity: 35 });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}

const COMPLETED_DAYS_LOCAL_PREFIX = "hh_completed_days_v1";
const CHECKOUT_INFLIGHT_KEY = "hh_checkout_inflight_v1";

function completedDaysLocalKey(userId: string, routineId: string) {
  return `${COMPLETED_DAYS_LOCAL_PREFIX}:${userId}:${routineId}`;
}

function readCompletedDaysLocal(userId: string, routineId: string): Record<number, boolean> {
  if (!userId || !routineId || routineId === "none") return {};
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(completedDaysLocalKey(userId, routineId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const rec = parsed as Record<string, unknown>;
    const next: Record<number, boolean> = {};
    for (const [k, v] of Object.entries(rec)) {
      const idx = Number(k);
      if (Number.isFinite(idx) && v === true) next[idx] = true;
    }
    return next;
  } catch {
    return {};
  }
}

function writeCompletedDayLocal(userId: string, routineId: string, dayIndex: number) {
  if (!userId || !routineId || routineId === "none") return;
  if (typeof window === "undefined") return;
  try {
    const existing = readCompletedDaysLocal(userId, routineId);
    existing[dayIndex] = true;
    window.localStorage.setItem(completedDaysLocalKey(userId, routineId), JSON.stringify(existing));
  } catch {
    // ignore
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PRO Unlock Celebration Overlay
// ─────────────────────────────────────────────────────────────────────────────
function UnlockCelebration() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    celebrateUpgrade();
    const t = setTimeout(() => setVisible(false), 3200);
    return () => clearTimeout(t);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, delay: 2 }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center pointer-events-none"
          style={{ background: "rgba(0,0,0,0.70)", backdropFilter: "blur(20px)" }}
        >
          <motion.div
            initial={{ scale: 0.65, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 1.08, opacity: 0 }}
            transition={{ type: "spring", damping: 14, stiffness: 220 }}
            className="flex flex-col items-center px-8 text-center"
          >
            <div
              className="w-24 h-24 rounded-full flex items-center justify-center mb-6"
              style={{
                background: "linear-gradient(135deg, #FFD700 0%, #FF8C00 100%)",
                boxShadow: "0 0 60px rgba(255,215,0,0.55)",
              }}
            >
              <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h2 className="text-3xl font-black text-white tracking-tight mb-2">¡Acceso Total!</h2>
            <p className="text-white/65 text-[17px] font-medium">Tu plan completo está listo.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Locked overlay — blur + shake on tap
// ─────────────────────────────────────────────────────────────────────────────
function LockedOverlay({ onTap }: { onTap: () => void }) {
  const controls = useAnimationControls();

  const handleTap = useCallback(() => {
    if ("vibrate" in navigator) navigator.vibrate([15, 30, 10]);
    controls.start({
      x: [-3, 5, -5, 4, -3, 2, 0],
      transition: { duration: 0.42, ease: "easeInOut" },
    });
    onTap();
  }, [controls, onTap]);

  return (
    <div
      className="absolute inset-0 z-10 rounded-[32px] flex items-center justify-center cursor-pointer"
      style={{
        backdropFilter: "blur(25px) saturate(1.5)",
        WebkitBackdropFilter: "blur(25px) saturate(1.5)",
        background: "rgba(0,0,0,0.65)",
      }}
      onClick={handleTap}
      onTouchStart={handleTap}
    >
      <motion.div
        animate={controls}
        className="flex flex-col items-center gap-2 px-6 py-4 rounded-2xl"
        style={{
          background: "rgba(10,10,15,0.75)",
          border: "1px solid rgba(255,255,255,0.10)",
          boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
        }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        <span className="text-white/60 text-[11px] font-bold tracking-widest uppercase">Solo PRO</span>
      </motion.div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Muscle group → gradient map for card accent
// ─────────────────────────────────────────────────────────────────────────────
function getMuscleAccent(muscle?: string): string {
  const m = (muscle ?? "").toLowerCase();
  if (m.includes("pec") || m.includes("pecho")) return "rgba(255,45,85,0.15)";
  if (m.includes("espalda") || m.includes("back")) return "rgba(0,199,190,0.12)";
  if (m.includes("pierna") || m.includes("leg") || m.includes("glut")) return "rgba(52,199,89,0.12)";
  if (m.includes("hombro") || m.includes("shoulder")) return "rgba(255,159,10,0.12)";
  if (m.includes("trícep") || m.includes("bícep") || m.includes("arm")) return "rgba(191,90,242,0.12)";
  return "rgba(0,122,255,0.10)";
}

// ─────────────────────────────────────────────────────────────────────────────
// Neon stat badge
// ─────────────────────────────────────────────────────────────────────────────
function NeonBadge({ label, icon }: { label: string; icon?: React.ReactNode }) {
  return (
    <span
      className="flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 rounded-full"
      style={{
        background: "rgba(0,122,255,0.12)",
        border: "1px solid rgba(0,122,255,0.30)",
        color: "#3B9EFF",
        textShadow: "0 0 8px rgba(0,122,255,0.5)",
      }}
    >
      {icon}
      {label}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Exercise Card — FREE (index 0) or LOCKED (index > 0)
// ─────────────────────────────────────────────────────────────────────────────
interface ExerciseCardProps {
  exercise: AIExercise;
  index: number;
  dayIndex: number;
  isPro: boolean;
  onShowPaywall: () => void;
  onOpenDetails: (exercise: AIExercise) => void;
}

function ExerciseCard({ exercise, index, dayIndex, isPro, onShowPaywall, onOpenDetails }: ExerciseCardProps) {
  const isLocked = !isPro && index > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.5,
        delay: index * 0.07 + dayIndex * 0.02,
        ease: [0.23, 1, 0.32, 1],
      }}
      className="relative w-full rounded-[32px] overflow-hidden mb-4"
      style={{
        background: `linear-gradient(145deg, ${getMuscleAccent(undefined)} 0%, rgba(255,255,255,0.03) 60%, rgba(255,255,255,0.015) 100%)`,
        border: "1px solid rgba(255,255,255,0.08)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
      }}
      role="button"
      tabIndex={0}
      onClick={() => {
        if (isLocked) onShowPaywall();
        else onOpenDetails(exercise);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        if (isLocked) onShowPaywall();
        else onOpenDetails(exercise);
      }}
    >
      <div className="p-6">
        <div
          className="transition-all duration-300"
          style={{
            filter: isLocked ? "blur(10px)" : "none",
            opacity: isLocked ? 0.5 : 1,
            transform: isLocked ? "scale(0.995)" : "none",
          }}
        >
        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {/* Index bubble */}
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-[13px] font-black"
              style={{
                background: "rgba(0,122,255,0.15)",
                color: "#3B9EFF",
                boxShadow: "0 0 12px rgba(0,122,255,0.2)",
              }}
            >
              {index + 1}
            </div>
            <h3 className="text-white font-black text-xl tracking-tight leading-tight truncate">
              {exercise.name}
            </h3>
          </div>
        </div>

        {/* Neon stat badges */}
        <div className="flex flex-wrap gap-2 mb-4">
          <NeonBadge
            label={`${exercise.sets} series`}
            icon={
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" />
                <polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
              </svg>
            }
          />
          <NeonBadge
            label={`${exercise.reps} reps`}
            icon={
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
              </svg>
            }
          />
          <NeonBadge label={exercise.rest} />
        </div>

        {/* Technique tip — free only */}
        {!isLocked && exercise.technique_tip && (
          <p className="text-zinc-500 text-[13px] leading-relaxed line-clamp-3 mt-1">
            {exercise.technique_tip}
          </p>
        )}
        </div>
      </div>

      {/* Blur + lock overlay */}
      {isLocked && <LockedOverlay onTap={onShowPaywall} />}
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// UpsellCard — The Money Maker
// ─────────────────────────────────────────────────────────────────────────────
interface UpsellCardProps {
  lockedCount: number;
  totalDays: number;
  routineId: string;
}

function UpsellCard({ lockedCount, totalDays, routineId }: UpsellCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const searchParams = useSearchParams();
  const success = searchParams.get("success");
  const canceled = searchParams.get("canceled");

  // Si volvemos desde Stripe (Back / Cancel), el estado en memoria puede quedar colgado (bfcache).
  const hardReset = useCallback(() => {
    setIsLoading(false);
    try {
      window.localStorage.removeItem(CHECKOUT_INFLIGHT_KEY);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onPageShow = () => {
      if (success === "true" || canceled === "true") {
        hardReset();
        return;
      }
      // Back desde Stripe sin pasar por cancel_url: usamos un flag para resetear UI.
      try {
        const raw = window.localStorage.getItem(CHECKOUT_INFLIGHT_KEY);
        if (raw) hardReset();
      } catch {
        // ignore
      }
    };

    // Fires también al volver desde bfcache.
    window.addEventListener("pageshow", onPageShow);
    // Extra: algunos navegadores disparan esto al volver.
    document.addEventListener("visibilitychange", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onPageShow);
    };
  }, [success, canceled, hardReset]);

  // Safety net: si el navegador no dispara pageshow/visibilitychange al volver,
  // limpiamos igualmente si hay un checkout "en vuelo".
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(CHECKOUT_INFLIGHT_KEY);
        if (raw) hardReset();
      } catch {
        // ignore
      }
    }, 320);
    return () => window.clearTimeout(t);
  }, [hardReset]);

  useEffect(() => {
    if (success === "true" || canceled === "true") hardReset();
  }, [success, canceled]);

  const handleCheckout = useCallback(async () => {
    if (isLoading) return;
    if ("vibrate" in navigator) navigator.vibrate(20);
    setIsLoading(true);
    try {
      window.localStorage.setItem(CHECKOUT_INFLIGHT_KEY, JSON.stringify({ routineId, t: Date.now() }));
    } catch {
      // ignore
    }
    try {
      const res = await fetch("/api/stripe/create-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routineId }),
      });
      const data = await res.json() as { url?: string; error?: string };
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error ?? "No checkout URL");
      }
    } catch (err) {
      console.error("[UpsellCard] Checkout:", err);
      setIsLoading(false);
      try {
        window.localStorage.removeItem(CHECKOUT_INFLIGHT_KEY);
      } catch {
        // ignore
      }
    }
  }, [isLoading, routineId]);

  return (
    <>
      {isLoading ? <CinematicLoader overlay city="tu ciudad" /> : null}
      <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}
      className="relative w-full rounded-[32px] overflow-hidden mb-4"
    >
      {/* Gradient mesh border (p-px trick) */}
      <div
        className="absolute inset-0 rounded-[32px]"
        style={{
          background: "linear-gradient(135deg, rgba(0,122,255,0.7) 0%, rgba(88,86,214,0.7) 50%, rgba(191,90,242,0.5) 100%)",
        }}
      />

      {/* Inner content */}
      <div
        className="relative m-px rounded-[31px] overflow-hidden p-6"
        style={{
          background: "linear-gradient(160deg, rgba(0,8,30,0.97) 0%, rgba(5,0,22,0.98) 100%)",
        }}
      >
        {/* Animated mesh shimmer */}
        <motion.div
          className="absolute inset-0 pointer-events-none"
          animate={{ x: ["-110%", "110%"] }}
          transition={{ duration: 4, repeat: Infinity, repeatDelay: 2.5, ease: "easeInOut" }}
          style={{
            background: "linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.055) 50%, transparent 70%)",
          }}
        />

        {/* Ambient glow top-left */}
        <div
          className="absolute -top-12 -left-12 w-40 h-40 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(0,122,255,0.18) 0%, transparent 70%)" }}
        />

        {/* Badge */}
        <div className="flex items-center gap-2 mb-5">
          <span
            className="text-[10px] font-black uppercase tracking-[0.18em] px-2.5 py-1 rounded-full"
            style={{
              background: "rgba(0,122,255,0.18)",
              color: "#3B9EFF",
              border: "1px solid rgba(0,122,255,0.28)",
            }}
          >
            ✦ Plan Completo
          </span>
        </div>

        {/* Headline */}
        <h3 className="text-white text-[22px] font-black tracking-tight leading-tight mb-3">
          Desbloquea los{" "}
          <span style={{ color: "#3B9EFF", textShadow: "0 0 16px rgba(0,122,255,0.5)" }}>
            {lockedCount} ejercicios
          </span>{" "}
          restantes
        </h3>

        <p className="text-zinc-400 text-[13px] leading-relaxed mb-6">
          Acceso a guías de técnica con IA, ajustes biomecánicos y tu rutina completa de{" "}
          <span className="text-zinc-300 font-semibold">{totalDays} días</span>.
        </p>

        {/* Feature checklist */}
        <div className="flex flex-col gap-2.5 mb-7">
          {[
            "Rutina completa sin bloqueos",
            "Videos y tips de técnica por ejercicio",
            "IA-adjustments según tu equipamiento",
            "Plan adaptado a tus días de estancia",
          ].map((feat, i) => (
            <motion.div
              key={feat}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25 + i * 0.06, duration: 0.35 }}
              className="flex items-center gap-3"
            >
              <div
                className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                style={{ background: "rgba(0,122,255,0.22)" }}
              >
                <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                  <path d="M1 4L3 6L7 2" stroke="#3B9EFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <span className="text-white/55 text-[13px]">{feat}</span>
            </motion.div>
          ))}
        </div>

        {/* WHITE solid CTA button — h-16 as specified */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.955 }}
          transition={{ type: "spring", stiffness: 500, damping: 22 }}
          onClick={handleCheckout}
          disabled={isLoading}
          className="relative w-full h-16 rounded-2xl font-black text-lg text-black flex items-center justify-center gap-2.5 overflow-hidden"
          style={{
            background: isLoading ? "rgba(255,255,255,0.6)" : "#FFFFFF",
            boxShadow: isLoading ? "none" : "0 0 28px rgba(255,255,255,0.18), 0 8px 24px rgba(0,0,0,0.4)",
          }}
        >
          {/* Border shimmer on the white button */}
          {!isLoading && (
            <motion.div
              className="absolute inset-0 pointer-events-none"
              animate={{ x: ["-120%", "120%"] }}
              transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 3.5, ease: "easeInOut" }}
              style={{
                background: "linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.6) 50%, transparent 70%)",
              }}
            />
          )}

          {isLoading ? (
            <span className="font-bold">Desbloqueando tu Suite...</span>
          ) : (
            <>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              Desbloquear Plan Completo — 4,99€
            </>
          )}
        </motion.button>

        <p className="text-center text-zinc-500 text-[11px] mt-3 tracking-wide">
          Pago único · Sin suscripción
        </p>
      </div>
      </motion.div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Day Pill — single day button with scroll-snap
// ─────────────────────────────────────────────────────────────────────────────
interface DayPillProps {
  day: AIRoutineDay;
  index: number;
  isSelected: boolean;
  isPro: boolean;
  onSelect: () => void;
}

function DayPill({ day, index, isSelected, isPro, onSelect }: DayPillProps) {
  const isLocked = !isPro && index > 0;
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileTap={{ scale: 0.9 }}
      animate={isSelected ? { scale: 1.05 } : { scale: 1 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
      className="flex flex-col items-center gap-1 py-2.5 px-4 rounded-2xl shrink-0 relative"
      style={{
        scrollSnapAlign: "center",
        background: isSelected
          ? "rgba(0,122,255,0.22)"
          : "rgba(255,255,255,0.04)",
        border: isSelected
          ? "1px solid rgba(0,122,255,0.50)"
          : "1px solid rgba(255,255,255,0.06)",
        boxShadow: isSelected
          ? "0 0 20px rgba(0,122,255,0.40)"
          : "none",
      }}
    >
      {isLocked && (
        <div className="absolute top-1 right-1 opacity-40">
          <svg width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
      )}
      <span
        className="text-[9px] font-black uppercase tracking-widest"
        style={{ color: isSelected ? "#3B9EFF" : "rgba(255,255,255,0.28)" }}
      >
        Día
      </span>
      <span
        className="text-[22px] font-black tabular-nums leading-none"
        style={{ color: isSelected ? "#ffffff" : "rgba(255,255,255,0.35)" }}
      >
        {day.day_number}
      </span>
      <span
        className="text-[9px] font-semibold max-w-[52px] text-center leading-tight truncate"
        style={{ color: isSelected ? "rgba(59,158,255,0.75)" : "rgba(255,255,255,0.18)" }}
      >
        {(day.focus || "Tren Superior").split(/[—–-]/)[0].trim()}
      </span>
    </motion.button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sticky bottom CTA (thumb zone)
// ─────────────────────────────────────────────────────────────────────────────
function StickyCTA({ routineId, totalDays }: { routineId: string; totalDays: number }) {
  const [isLoading, setIsLoading] = useState(false);
  const searchParams = useSearchParams();
  const success = searchParams.get("success");
  const canceled = searchParams.get("canceled");

  // Evita que el overlay se quede pegado al volver desde el checkout.
  const hardReset = useCallback(() => {
    setIsLoading(false);
    try {
      window.localStorage.removeItem(CHECKOUT_INFLIGHT_KEY);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onPageShow = () => {
      if (success === "true" || canceled === "true") {
        hardReset();
        return;
      }
      try {
        const raw = window.localStorage.getItem(CHECKOUT_INFLIGHT_KEY);
        if (raw) hardReset();
      } catch {
        // ignore
      }
    };

    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onPageShow);
    };
  }, [success, canceled, hardReset]);

  // Safety net: evita overlay pegado al volver sin evento.
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(CHECKOUT_INFLIGHT_KEY);
        if (raw) hardReset();
      } catch {
        // ignore
      }
    }, 320);
    return () => window.clearTimeout(t);
  }, [hardReset]);

  useEffect(() => {
    if (success === "true" || canceled === "true") hardReset();
  }, [success, canceled, hardReset]);

  const handleCheckout = useCallback(async () => {
    if (isLoading) return;
    if ("vibrate" in navigator) navigator.vibrate(20);
    setIsLoading(true);
    try {
      window.localStorage.setItem(CHECKOUT_INFLIGHT_KEY, JSON.stringify({ routineId, t: Date.now() }));
    } catch {
      // ignore
    }
    try {
      const res = await fetch("/api/stripe/create-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routineId }),
      });
      const data = await res.json() as { url?: string; error?: string };
      if (data.url) window.location.href = data.url;
      else throw new Error(data.error);
    } catch (err) { console.error(err); setIsLoading(false); }
    try {
      window.localStorage.removeItem(CHECKOUT_INFLIGHT_KEY);
    } catch {
      // ignore
    }
  }, [isLoading, routineId]);

  return (
    <>
      {isLoading ? <CinematicLoader overlay city="tu ciudad" /> : null}
      <div
      className="fixed bottom-0 left-0 right-0 z-40 px-5"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 16px) + 10px)" }}
    >
      <div
        className="absolute inset-x-0 bottom-0 h-32 pointer-events-none"
        style={{ background: "linear-gradient(to top, #000 40%, transparent)" }}
      />
      <motion.button
        type="button"
        whileTap={{ scale: 0.965 }}
        transition={{ type: "spring", stiffness: 500, damping: 22 }}
        onClick={handleCheckout}
        disabled={isLoading}
        className="relative w-full h-14 rounded-2xl font-black text-base text-black flex items-center justify-center gap-2 overflow-hidden"
        style={{
          background: "#FFFFFF",
          boxShadow: "0 0 24px rgba(255,255,255,0.14), 0 8px 24px rgba(0,0,0,0.5)",
        }}
      >
        <motion.div
          className="absolute inset-0 pointer-events-none"
          animate={{ x: ["-120%", "120%"] }}
          transition={{ duration: 2.5, repeat: Infinity, repeatDelay: 4, ease: "easeInOut" }}
          style={{
            background: "linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.55) 50%, transparent 70%)",
          }}
        />
        {isLoading
          ? <span className="font-bold">Desbloqueando tu Suite...</span>
          : <>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <span className="font-bold">Desbloquear Plan Completo &mdash; 4,99&euro;</span>
            </>
        }
      </motion.button>
      </div>
    </>
  );
}

function buildExerciseExplanation(ex: AIExercise): { resumen: string; detalle: string } {
  const name = ex.name?.trim() || "Ejercicio";
  const sets = typeof ex.sets === "number" ? ex.sets : 0;
  const reps = typeof ex.reps === "string" ? ex.reps : String(ex.reps ?? "");
  const rest = typeof ex.rest === "string" ? ex.rest : "";
  const tip = typeof ex.technique_tip === "string" ? ex.technique_tip.trim() : "";

  const resumenParts: string[] = [];
  if (sets > 0) resumenParts.push(`${sets} series`);
  if (reps) resumenParts.push(`${reps} reps`);
  if (rest) resumenParts.push(`descanso ${rest}`);

  const resumen = resumenParts.length ? `${name} · ${resumenParts.join(" · ")}` : name;
  const detalle =
    tip.length > 0
      ? tip
      : "Prioriza control, rango cómodo y una ejecución limpia. Mantén respiración estable y evita compensaciones.";

  return { resumen, detalle };
}

// ─────────────────────────────────────────────────────────────────────────────
// Routine shape normaliser
// ─────────────────────────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normaliseRoutine(routine: any): AIRoutineDay[] {
  if (!routine) return [];
  if (Array.isArray(routine?.routine)) return routine.routine as AIRoutineDay[];
  if (Array.isArray(routine) && routine[0]?.exercises) return routine as AIRoutineDay[];
  if (Array.isArray(routine?.sections)) {
    return [{
      day_number: 1,
      focus: routine.title ?? "Entrenamiento",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      exercises: routine.sections.flatMap((s: any) =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (s.exercises ?? []).map((e: any) => ({
          name: e.exercise_name ?? e.name ?? "Ejercicio",
          sets: e.sets ?? 3,
          reps: String(e.reps ?? "12"),
          rest: `${e.rest_seconds ?? 60}s`,
          technique_tip: e.instructions ?? "",
        }))
      ),
    }];
  }
  return [];
}

// ─────────────────────────────────────────────────────────────────────────────
// Sidebar Options Menu (Drawer)
// ─────────────────────────────────────────────────────────────────────────────
function OptionsSidebar({
  isOpen,
  onClose,
  routines,
  activeId,
  onSelect,
  onRename,
  onDelete,
  onNewRoutine,
  onLogout,
}: {
  isOpen: boolean;
  onClose: () => void;
  routines: any[];
  activeId: string;
  onSelect: (id: string) => void;
  onRename: (id: string, currentName: string, e: React.MouseEvent) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  onNewRoutine: () => void;
  onLogout: () => void;
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xl"
          />
          {/* Drawer */}
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 350 }}
            className="fixed inset-y-0 left-0 z-[101] w-[85%] max-w-[340px] bg-[#121214]/90 backdrop-blur-3xl border-r border-white/5 flex flex-col pt-12 text-white shadow-2xl"
          >
            <div className="px-6 pb-6 border-b border-white/10">
              <h2 className="text-[22px] font-black tracking-tight">Opciones</h2>
            </div>
            
            <div className="flex-1 overflow-y-auto ios-scroll px-4 py-4 space-y-2">
              <p className="text-zinc-500 text-[11px] font-black uppercase tracking-widest pl-2 mb-2">
                Tus Rutinas
              </p>
              {routines.map((r) => (
                <div
                  key={r.id}
                  onClick={() => onSelect(r.id)}
                  className={`flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-colors ${
                    r.id === activeId ? "bg-white/10" : "hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center gap-3 truncate pr-2">
                    <div className="w-8 h-8 rounded-full bg-apple-blue/20 flex items-center justify-center shrink-0">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3B9EFF" strokeWidth="2.5" strokeLinecap="round">
                        <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                      </svg>
                    </div>
                    <span className="font-semibold text-[15px] truncate">{r.routine_name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={(e) => onRename(r.id, r.routine_name, e)}
                      className="p-2 text-zinc-400 hover:text-white transition-colors rounded-full"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                    </button>
                    <button
                      onClick={(e) => onDelete(r.id, e)}
                      className="p-2 text-red-400/80 hover:text-red-400 transition-colors rounded-full"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                  </div>
                </div>
              ))}

              <button
                onClick={onNewRoutine}
                className="w-full flex items-center gap-3 p-3 rounded-2xl text-apple-blue hover:bg-apple-blue/10 transition-colors mt-2"
              >
                <div className="w-8 h-8 rounded-full bg-apple-blue/20 flex items-center justify-center shrink-0">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                </div>
                <span className="font-bold text-[15px]">Crear Nueva Rutina</span>
              </button>
            </div>

            <div className="p-6 border-t border-white/5 pb-[env(safe-area-inset-bottom,20px)]">
              <button
                onClick={onLogout}
                className="w-full py-4 rounded-2xl bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10 font-bold transition-colors text-[16px]"
              >
                Cerrar Sesión
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Custom iOS Modals
// ─────────────────────────────────────────────────────────────────────────────
function CustomModal({ 
  isOpen, 
  title, 
  description, 
  onClose, 
  children 
}: { 
  isOpen: boolean; 
  title: string; 
  description?: string; 
  onClose: () => void; 
  children: React.ReactNode; 
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-md"
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", damping: 22, stiffness: 400 }}
            className="relative w-full max-w-[320px] bg-[#1C1C1E]/95 backdrop-blur-2xl border border-white/10 rounded-[28px] overflow-hidden shadow-2xl flex flex-col"
          >
            <div className="p-6 pb-5 text-center flex flex-col items-center">
              <h3 className="text-[17px] font-semibold text-white tracking-tight">{title}</h3>
              {description && <p className="text-[13px] text-zinc-400 mt-1.5 leading-snug">{description}</p>}
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────
interface DashboardShellProps {
  userId: string;
  allRoutines: any[];
  unlockedRoutineIds: string[];
  /** is_pro en BD (Plan completo); se sincroniza también en cliente */
  profileIsPro: boolean;
  profile: { fullName: string; avatarUrl: string | null };
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN EXPORT
// ─────────────────────────────────────────────────────────────────────────────
export default function DashboardShell({
  userId,
  allRoutines,
  unlockedRoutineIds,
  profileIsPro,
  profile,
}: DashboardShellProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [selectedDay, setSelectedDay] = useState(0);
  const [forcedPro, setForcedPro] = useState(false);
  const [livePro, setLivePro] = useState(profileIsPro);
  const [liveUnlocked, setLiveUnlocked] = useState<string[]>(unlockedRoutineIds);

  const [toast, setToast] = useState<{
    isVisible: boolean;
    message: string;
    type: "error" | "success" | "info";
  }>({ isVisible: false, message: "", type: "info" });

  const showBrandToast = useCallback(
    (next: Omit<typeof toast, "isVisible"> & { message: string }) => {
      setToast({ isVisible: true, message: next.message, type: next.type });
      try {
        if ("vibrate" in navigator) navigator.vibrate(12);
      } catch {
        // ignore
      }
    },
    []
  );

  const syncProfileFromDb = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data } = await supabase.from("profiles").select("is_pro, preferences").eq("id", userId).single();
      if (!data) return;
      setLivePro(Boolean((data as { is_pro?: boolean }).is_pro));
      const prefs = (data as { preferences?: { unlocked_routines?: unknown } }).preferences;
      const arr = Array.isArray(prefs?.unlocked_routines)
        ? (prefs.unlocked_routines as unknown[]).filter((x): x is string => typeof x === "string")
        : [];
      setLiveUnlocked(arr);
    } catch {
      // ignore
    }
  }, [userId]);

  useEffect(() => {
    setLivePro(profileIsPro);
    setLiveUnlocked(unlockedRoutineIds);
  }, [profileIsPro, unlockedRoutineIds]);

  useEffect(() => {
    void syncProfileFromDb();
  }, [syncProfileFromDb]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") void syncProfileFromDb();
    };
    window.addEventListener("focus", syncProfileFromDb);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("focus", syncProfileFromDb);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [syncProfileFromDb]);

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase
      .channel(`profile_pro_${userId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${userId}` },
        () => {
          void syncProfileFromDb();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch).catch(console.error);
    };
  }, [userId, syncProfileFromDb]);

  // Sidebar and Routines State
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [routines, setRoutines] = useState(allRoutines || []);
  const initialRoutineId = allRoutines[0]?.id || "none";
  const [activeRoutineId, setActiveRoutineId] = useState(initialRoutineId);

  // Custom Modals State
  const [modalState, setModalState] = useState<{
    type: "none" | "rename" | "delete";
    id?: string;
    currentName?: string;
  }>({ type: "none" });
  const [renameInput, setRenameInput] = useState("");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const logoutInProgressRef = useRef(false);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const [isCompletingTraining, setIsCompletingTraining] = useState(false);
  const [completedDayMap, setCompletedDayMap] = useState<Record<number, boolean>>(() => {
    return readCompletedDaysLocal(userId, initialRoutineId);
  });
  const [exerciseModalOpen, setExerciseModalOpen] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState<AIExercise | null>(null);


  const upsellRef = useRef<HTMLDivElement>(null);
  const dayScrollRef = useRef<HTMLDivElement>(null);

  const activeRoutine = routines.find(r => r.id === activeRoutineId) || routines[0];
  const isPro = livePro || liveUnlocked.includes(activeRoutineId) || forcedPro;

  const days = normaliseRoutine(activeRoutine);
  const currentDay = days[selectedDay];
  const totalDays = days.length;
  const firstName = profile.fullName.split(" ")[0] || "Atleta";

  const selectedExerciseCopy = useMemo(() => {
    if (!selectedExercise) return null;
    return buildExerciseExplanation(selectedExercise);
  }, [selectedExercise]);

  useLayoutEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const success = params.get("success") === "true";
    const canceled = params.get("canceled") === "true";
    if (success) {
      setForcedPro(true);
      setLivePro(true);
      void syncProfileFromDb();
    }
    if (success || canceled) {
      window.history.replaceState({}, "", "/dashboard");
    }
  }, [syncProfileFromDb]);

  const scrollToUpsell = useCallback(() => {
    setTimeout(() => {
      upsellRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
  }, []);

  // Load which days are already completed for this routine.
  // This prevents "Entrenamiento hecho" from being completed again after leaving/reopening.
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!activeRoutineId || activeRoutineId === "none") return;
      try {
        // UX: deshabilita al instante (sin esperar a Supabase).
        const localMap = readCompletedDaysLocal(userId, activeRoutineId);
        if (cancelled) return;
        setCompletedDayMap(localMap);

        const supabase = createClient();
        const { data } = await supabase
          .from("workout_sessions")
          .select("day_index")
          .eq("user_id", userId)
          .eq("routine_id", activeRoutineId)
          .eq("completed", true)
          .order("updated_at", { ascending: false });

        if (cancelled) return;
        const nextMap: Record<number, boolean> = { ...localMap };
        if (Array.isArray(data)) {
          for (const row of data) {
            const di = (row as unknown as { day_index?: number }).day_index;
            if (typeof di === "number") nextMap[di] = true;
          }
        }
        setCompletedDayMap(nextMap);
      } catch {
        // Best effort: keep UI functional even if this fails.
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [activeRoutineId, userId]);

  const openExerciseDetails = useCallback((exercise: AIExercise) => {
    setSelectedExercise(exercise);
    setExerciseModalOpen(true);
    if ("vibrate" in navigator) navigator.vibrate(10);
  }, []);

  const handleDaySelect = useCallback((index: number) => {
    if ("vibrate" in navigator) navigator.vibrate(15);
    setSelectedDay(index);
    // Scroll pill into view
    const pill = dayScrollRef.current?.children[index] as HTMLElement | undefined;
    pill?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    if (!isPro && index > 0) scrollToUpsell();
  }, [isPro, scrollToUpsell]);

  // Handle Options Bar Actions via Modals
  const handleRenameClick = (id: string, currentName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenameInput(currentName);
    setModalState({ type: "rename", id, currentName });
    setIsSidebarOpen(false);
  };

  const confirmRename = async () => {
    const { id, currentName } = modalState;
    if (!id || !renameInput || renameInput.trim() === "" || renameInput === currentName) {
      setModalState({ type: "none" });
      return;
    }
    const newNameStr = renameInput.trim();
    setModalState({ type: "none" });
    
    // Optimistic UI update
    setRoutines(prev => prev.map(r => r.id === id ? { ...r, routine_name: newNameStr } : r));
    
    // Persistency via Server Action (service role) para evitar RLS/bloqueos.
    const result = await renameRoutine(id, newNameStr);
    if ("error" in result) {
      // Revert optimistic UI so it doesn't lie to the user.
      setRoutines(prev => prev.map(r => r.id === id ? { ...r, routine_name: currentName } : r));
      console.error("[DashboardShell] renameRoutine error:", result.error);
      showBrandToast({ type: "error", message: "No pudimos actualizar el nombre. Intenta de nuevo." });
    } else {
      showBrandToast({ type: "info", message: `Nombre actualizado: ${newNameStr}` });
    }
  };

  const confirmTrainingDone = async () => {
    if (!activeRoutineId || !currentDay || isCompletingTraining) return;
    if (completedDayMap[selectedDay]) {
      // Ya confirmado: no volvemos a insertar.
      setShowCompleteConfirm(false);
      showBrandToast({ type: "info", message: "Entrenamiento ya confirmado para este día." });
      return;
    }
    setIsCompletingTraining(true);

    const completedSetsByExercise: Record<number, number> = {};
    const repsByExercise: Record<number, string> = {};
    currentDay.exercises.forEach((ex, idx) => {
      completedSetsByExercise[idx] = typeof ex.sets === "number" ? ex.sets : 0;
      repsByExercise[idx] = typeof ex.reps === "string" ? ex.reps : String(ex.reps ?? "0");
    });

    const now = Date.now();
    const estimatedActiveDurationMs = currentDay.exercises.reduce((acc, ex) => {
      const sets = typeof ex.sets === "number" ? ex.sets : 0;
      const restSeconds =
        typeof ex.rest === "string"
          ? Number((ex.rest.match(/(\d{1,4})/) ?? [])[1] ?? 60)
          : 60;
      return acc + sets * 35000 + sets * Math.max(0, restSeconds) * 1000;
    }, 0);

    const state: Record<string, unknown> = {
      version: 1,
      routineId: activeRoutineId,
      dayIndex: selectedDay,
      phase: "finished",
      startTimeMs: now - estimatedActiveDurationMs,
      activeDurationMs: estimatedActiveDurationMs,
      restUntilMs: null,
      currentExerciseIndex: Math.max(0, currentDay.exercises.length - 1),
      currentSet: 1,
      completedExerciseIndices: currentDay.exercises.map((_, i) => i),
      completedSetsByExercise,
      repsByExercise,
      lastUpdatedMs: now,
      source: "dashboard_mark_done",
    };

    try {
      const supabase = createClient();

      // Idempotencia: si ya existe completed=true para este día, no insertamos otra vez.
      const existingRes = await supabase
        .from("workout_sessions")
        .select("id")
        .eq("user_id", userId)
        .eq("routine_id", activeRoutineId)
        .eq("day_index", selectedDay)
        .eq("completed", true)
        .limit(1);

      const alreadyCompleted =
        Array.isArray(existingRes.data) && existingRes.data.length > 0;

      const STORAGE_KEY_PREFIX = "hh_active_workout_v1";
      const storageKey = `${STORAGE_KEY_PREFIX}:${activeRoutineId}:${selectedDay}`;
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }

      if (alreadyCompleted) {
        setCompletedDayMap((prev) => ({ ...prev, [selectedDay]: true }));
        writeCompletedDayLocal(userId, activeRoutineId, selectedDay);
        setShowCompleteConfirm(false);
        if ("vibrate" in navigator) navigator.vibrate([10, 20, 10]);
        showBrandToast({ type: "info", message: "Entrenamiento ya confirmado. Sello registrado." });
        return;
      }

      await supabase.from("workout_sessions").insert({
        user_id: userId,
        routine_id: activeRoutineId,
        day_index: selectedDay,
        completed: true,
        state,
      });

      setCompletedDayMap((prev) => ({ ...prev, [selectedDay]: true }));
      writeCompletedDayLocal(userId, activeRoutineId, selectedDay);
      setShowCompleteConfirm(false);
      if ("vibrate" in navigator) navigator.vibrate([18, 28, 18]);
      showBrandToast({ type: "success", message: "Entrenamiento confirmado. Tu Suite se actualizó." });
    } catch (err) {
      console.error("[DashboardShell] Error guardando entrenamiento completado:", err);
      showBrandToast({ type: "error", message: "No pudimos confirmar el entrenamiento. Intenta de nuevo." });
    } finally {
      setIsCompletingTraining(false);
    }
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setModalState({ type: "delete", id });
    setIsSidebarOpen(false);
  };

  const confirmDelete = async () => {
    const { id } = modalState;
    if (!id) return;
    setModalState({ type: "none" });

    const prevRoutines = routines;
    const prevActive = activeRoutineId;
    const remaining = routines.filter(r => r.id !== id);
    setRoutines(remaining);
    if (activeRoutineId === id) {
      setActiveRoutineId(remaining[0]?.id || "none");
    }
    const result = await deleteRoutine(id);
    if ("error" in result) {
      setRoutines(prevRoutines);
      setActiveRoutineId(prevActive);
      showBrandToast({ type: "error", message: "No pudimos eliminar la rutina. Intenta de nuevo." });
      console.error("[DashboardShell] deleteRoutine error:", result.error);
      return;
    }
    showBrandToast({ type: "success", message: "Rutina eliminada." });
  };

  const handleLogout = async () => {
    if (logoutInProgressRef.current) return;
    logoutInProgressRef.current = true;

    try {
      if ("vibrate" in navigator) navigator.vibrate([15, 30, 10]);
    } catch {
      // ignore
    }

    try {
      window.localStorage.clear();
      window.sessionStorage.clear();
    } catch {
      // ignore
    }

    // Mejor esfuerzo para limpiar cookies accesibles desde JS (HttpOnly no se puede borrar desde el frontend).
    try {
      document.cookie.split(";").forEach((cookie) => {
        const [name] = cookie.trim().split("=");
        if (!name) return;
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;`;
      });
    } catch {
      // ignore
    }

    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // ignore
    }

    // Transición suave antes de salir
    window.setTimeout(() => {
      window.location.href = "/";
    }, 220);
  };

  if (!mounted) {
    return (
      <div
        className="flex h-[100dvh] w-full flex-col"
        style={{
          background:
            "radial-gradient(ellipse 100% 70% at 50% -15%, rgba(0,122,255,0.14) 0%, transparent 50%), linear-gradient(180deg, #050508 0%, #000000 100%)",
        }}
      >
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <IOSSpinner color="rgba(255,255,255,0.85)" className="w-8 h-8" />
          <p className="text-sm text-zinc-400">Cargando…</p>
        </div>
      </div>
    );
  }

  if (!currentDay && !isPro && routines.length > 0) {
    return (
      <div
        className="ios-scroll flex min-h-[100dvh] w-full flex-col overflow-y-auto p-6"
        style={{
          background:
            "radial-gradient(ellipse 100% 70% at 50% -15%, rgba(0,122,255,0.14) 0%, transparent 50%), linear-gradient(180deg, #050508 0%, #000000 100%)",
        }}
      >
        <div className="pb-8 pt-12">
          <span className="mb-2 block animate-pulse text-[11px] font-black uppercase tracking-[0.22em] text-blue-500">
            Motor GymSuite
          </span>
          <h2 className="text-3xl font-black leading-tight tracking-tight text-white">
            Preparando tu rutina personalizada...
          </h2>
          <p className="mt-3 text-sm text-zinc-500">
            Estamos procesando tu escaneo para ajustar ejercicios, carga y estructura del plan.
          </p>
        </div>

        <UpsellCard lockedCount={8} totalDays={3} routineId={activeRoutineId} />

        <div className="flex-1" />
        <p className="pb-8 text-center text-[10px] uppercase tracking-widest text-zinc-800">
          Diseñado por IA de GymSuite
        </p>
      </div>
    );
  }

  if (!currentDay) {
    return (
      <div className="flex flex-col items-center justify-center h-[100dvh] w-full bg-black px-8 text-center select-none relative overflow-hidden">
        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          className="absolute top-8 right-6 z-[20] px-4 py-2 rounded-full bg-white/5 border border-white/10 text-zinc-200 text-[13px] font-bold"
          style={{ backdropFilter: "blur(18px)" }}
        >
          Ajustes
        </button>

        {/* Decorative background glow */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-apple-blue/10 blur-[80px] rounded-full pointer-events-none" />
        
        <div className="w-16 h-16 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 shadow-2xl backdrop-blur-md">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-zinc-400">
            <rect x="3" y="3" width="18" height="18" rx="4" />
            <path d="M12 8v8" />
            <path d="M8 12h8" />
          </svg>
        </div>

        <h3 className="text-white text-[22px] font-black tracking-tight mb-2">Sin rutina activa</h3>
        <p className="text-zinc-500 text-[15px] max-w-[290px] leading-relaxed mb-8">
          Crea tu rutina y la tendrás lista aquí, organizada día por día.
        </p>

        <button
          type="button"
          onClick={() => router.push("/onboarding")}
          className="w-full max-w-[320px] py-4 rounded-[28px] bg-white/5 border border-white/10 text-white font-black tracking-tight active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          style={{ backdropFilter: "blur(22px)" }}
        >
          Crear mi rutina
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14" />
            <path d="M12 5l7 7-7 7" />
          </svg>
        </button>

        <CustomModal
          isOpen={isSettingsOpen}
          title="Ajustes"
          description="Personaliza tu experiencia y controla tu cuenta."
          onClose={() => setIsSettingsOpen(false)}
        >
          <div className="flex flex-col border-t border-white/10 bg-white/5">
            <button
              type="button"
              onClick={() => {
                setIsSettingsOpen(false);
                window.location.href = "/onboarding";
              }}
              className="w-full py-4 text-[17px] font-semibold text-white hover:bg-white/5 transition-colors border-b border-white/10"
            >
              Editar Perfil
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSettingsOpen(false);
                window.location.href = "/onboarding";
              }}
              className="w-full py-4 text-[17px] font-semibold text-white hover:bg-white/5 transition-colors border-b border-white/10"
            >
              Preferencias
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSettingsOpen(false);
                handleLogout();
              }}
              className="w-full py-4 text-[17px] font-bold text-red-500 hover:bg-red-500/10 transition-colors"
            >
              Cerrar Sesión
            </button>
          </div>
        </CustomModal>
        <CustomModal 
          isOpen={modalState.type === "delete"}
          title="Eliminar Rutina"
          description="¿Estás seguro de que quieres eliminar esta rutina de forma permanente?"
          onClose={() => setModalState({ type: "none" })}
        >
          <div className="flex flex-col border-t border-white/10 bg-white/5">
            <button 
              onClick={confirmDelete}
              className="w-full py-3.5 text-[17px] font-semibold text-red-500 hover:bg-red-500/10 transition-colors border-b border-white/10"
            > Eliminar </button>
            <button 
              onClick={() => setModalState({ type: "none" })}
              className="w-full py-3.5 text-[17px] font-medium text-blue-500 hover:bg-white/5 transition-colors"
            > Cancelar </button>
          </div>
        </CustomModal>
      </div>
    );
  }

  const lockedCount = currentDay.exercises.length > 1 ? currentDay.exercises.length - 1 : 0;

  return (
    <div
      className="h-[100dvh] w-full bg-black flex flex-col overflow-hidden select-none"
      style={{ paddingBottom: !isPro ? "96px" : "env(safe-area-inset-bottom, 16px)" }}
    >
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={() => setToast((p) => ({ ...p, isVisible: false }))}
        showLogo
      />

      {/* PRO unlock celebration */}
      {forcedPro && <UnlockCelebration />}

      {/* Modals & Alerts */}
      <CustomModal 
        isOpen={modalState.type === "rename"}
        title="Renombrar Rutina"
        description="Ingresa un nuevo nombre para identificar este entrenamiento."
        onClose={() => setModalState({ type: "none" })}
      >
        <div className="px-6 pb-5 w-full">
          <input 
            type="text" 
            value={renameInput}
            onChange={(e) => setRenameInput(e.target.value)}
            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-[15px] font-medium text-white placeholder-white/30 outline-none focus:border-apple-blue/50 transition-colors"
            placeholder="Nombre de la rutina"
            autoFocus
          />
        </div>
        <div className="flex border-t border-white/10 bg-white/5">
          <button 
            onClick={() => setModalState({ type: "none" })}
            className="flex-1 py-3.5 text-[17px] font-medium text-blue-500 hover:bg-white/5 transition-colors border-r border-white/10"
          >
            Cancelar
          </button>
          <button 
            onClick={confirmRename}
            className="flex-1 py-3.5 text-[17px] font-bold text-blue-500 hover:bg-white/5 transition-colors"
          >
            Guardar
          </button>
        </div>
      </CustomModal>

      <CustomModal
        isOpen={exerciseModalOpen}
        title={selectedExercise?.name ?? "Ejercicio"}
        description={selectedExerciseCopy?.resumen}
        onClose={() => setExerciseModalOpen(false)}
      >
        <div className="px-6 pb-5 w-full">
          <div className="rounded-[20px] bg-black/40 border border-white/10 p-4">
            <div className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">Explicación (IA)</div>
            <div className="mt-2 text-[14px] text-white/85 leading-relaxed whitespace-pre-wrap">
              {selectedExerciseCopy?.detalle ?? ""}
            </div>
          </div>
        </div>
        <div className="flex border-t border-white/10 bg-white/5">
          <button
            type="button"
            onClick={() => setExerciseModalOpen(false)}
            className="flex-1 py-3.5 text-[17px] font-bold text-blue-500 hover:bg-white/5 transition-colors"
          >
            Cerrar
          </button>
        </div>
      </CustomModal>

      <CustomModal 
        isOpen={modalState.type === "delete"}
        title="Eliminar Rutina"
        description="¿Estás seguro de que quieres eliminar esta rutina de forma permanente? Esta acción no se puede deshacer."
        onClose={() => setModalState({ type: "none" })}
      >
        <div className="flex flex-col border-t border-white/10 bg-white/5">
          <button 
            onClick={confirmDelete}
            className="w-full py-3.5 text-[17px] font-semibold text-red-500 hover:bg-red-500/10 transition-colors border-b border-white/10"
          >
            Eliminar
          </button>
          <button 
            onClick={() => setModalState({ type: "none" })}
            className="w-full py-3.5 text-[17px] font-medium text-blue-500 hover:bg-white/5 transition-colors"
          >
            Cancelar
          </button>
        </div>
      </CustomModal>

      {/* Options Sidebar Component */}
      <OptionsSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        routines={routines}
        activeId={activeRoutineId}
        onSelect={(id) => { setActiveRoutineId(id); setIsSidebarOpen(false); }}
        onRename={handleRenameClick}
        onDelete={handleDeleteClick}
        onNewRoutine={() => {
          router.push("/onboarding");
          setIsSidebarOpen(false);
        }}
        onLogout={handleLogout}
      />

      {/* ── Header ──────────────────────────────────────────── */}
      <div
        className="flex items-end justify-between px-6 shrink-0"
        style={{ paddingTop: "20px", paddingBottom: "16px" }}
      >
        <div className="flex flex-col">
          {/* Eyebrow label + Options Button */}
          <div className="flex items-center gap-2 mb-1">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="p-1.5 -ml-1.5 rounded-full bg-white/5 hover:bg-white/10 active:scale-95 transition-all text-zinc-400 hover:text-white flex items-center justify-center border border-white/10"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
            </button>
            <span className="text-zinc-500 text-[11px] font-black uppercase tracking-[0.22em] mt-0.5">
              Tu Entrenamiento
            </span>
          </div>
          {/* Gradient name */}
          <span
            className="text-[28px] font-black tracking-tight leading-tight"
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, rgba(255,255,255,0.45) 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Hola, {firstName} 👋
          </span>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          {/* Day badge */}
          <div
            className="px-3 py-1.5 rounded-full"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)" }}
          >
            <span className="text-white font-black text-[13px]">Día {selectedDay + 1}</span>
            <span className="text-zinc-600 text-[13px]"> / {totalDays}</span>
          </div>
          {/* PRO / Free badge */}
          {isPro ? (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="px-3 py-1 rounded-full"
              style={{
                background: "linear-gradient(135deg, rgba(0,122,255,0.22) 0%, rgba(88,86,214,0.22) 100%)",
                border: "1px solid rgba(0,122,255,0.38)",
              }}
            >
              <span className="text-[10px] font-black text-apple-blue uppercase tracking-wider">PRO ✦</span>
            </motion.div>
          ) : (
            <div
              className="px-3 py-1 rounded-full"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}
            >
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Gratis</span>
            </div>
          )}
        </div>
      </div>

      {/* ── Avatar + Equipment chips (if any) ──────────────── */}
      {profile.avatarUrl && (
        <div className="px-6 mb-3 flex items-center gap-3">
          <img src={profile.avatarUrl} alt="Avatar" className="w-9 h-9 rounded-full border border-white/15 object-cover shrink-0" />
          <span className="text-zinc-500 text-[13px]">{profile.fullName}</span>
        </div>
      )}

      {/* Acceso rápido al perfil/pasaporte */}
      <div className="px-6 pb-3">
        <button
          type="button"
          onClick={() => {
            router.push("/dashboard/profile");
          }}
          className="w-full h-12 rounded-[20px] border text-left px-4 flex items-center justify-between"
          style={{
            background: "rgba(255,255,255,0.03)",
            backdropFilter: "blur(16px)",
            borderColor: "rgba(255,255,255,0.14)",
            boxShadow: "0 0 0 1px rgba(0,229,255,0.18), 0 0 28px rgba(0,229,255,0.14), 0 0 56px rgba(255,204,0,0.06)",
            transition: "all 260ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <span className="text-[13px] font-black tracking-[0.02em] text-white">
            Pasaporte GymSuite
          </span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(0,229,255,0.95)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18" />
            <path d="M12 3a14 14 0 0 1 0 18" />
            <path d="M12 3a14 14 0 0 0 0 18" />
          </svg>
        </button>
      </div>

      {/* ── Day Selector (horizontal scroll-snap) ───────────── */}
      <div
        ref={dayScrollRef}
        className="flex gap-2.5 px-6 pb-3 overflow-x-auto shrink-0"
        style={{ scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch" }}
      >
        {days.map((day, i) => (
          <DayPill
            key={day.day_number}
            day={day}
            index={i}
            isSelected={i === selectedDay}
            isPro={isPro}
            onSelect={() => handleDaySelect(i)}
          />
        ))}
      </div>

      {/* ── Exercise list (scrollable) ───────────────────────── */}
      <div className="flex-1 overflow-y-auto overscroll-y-contain ios-scroll px-5 pt-2 pb-[calc(env(safe-area-inset-bottom,16px)+140px)]">
        <AnimatePresence mode="wait">
          <motion.div
            key={`day-${selectedDay}`}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
          >
            {/* Day header */}
            <div className="flex items-center gap-2.5 mb-5 mt-1">
              <span
                className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full"
                style={{ background: "rgba(0,122,255,0.12)", color: "#3B9EFF" }}
              >
                Día {currentDay.day_number}
              </span>
              <span className="text-zinc-500 text-[13px] font-medium">{currentDay.focus}</span>
            </div>

            {/* CTA — completar día sin player */}
            {completedDayMap[selectedDay] ? (
              <div
                className="w-full py-4 px-5 rounded-[28px] bg-white/5 border border-white/10 text-white/80 font-black tracking-tight active:scale-[0.99] transition-all flex items-center justify-center gap-2 mb-4"
              >
                Confirmado ✓
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowCompleteConfirm(true)}
                className="w-full py-4 px-5 rounded-[28px] bg-white/5 border border-white/10 text-white font-black tracking-tight active:scale-[0.99] transition-all flex items-center justify-center gap-2 mb-4"
                style={{ transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)" }}
              >
                Entrenamiento hecho
              </button>
            )}
            {!completedDayMap[selectedDay] && showCompleteConfirm && (
              <button
                type="button"
                onClick={confirmTrainingDone}
                disabled={isCompletingTraining}
                className="w-full py-4 px-5 rounded-[24px] bg-apple-blue/20 border border-apple-blue/35 text-white font-black tracking-tight active:scale-[0.99] transition-all flex items-center justify-center gap-2 mb-4"
                style={{ transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)", opacity: isCompletingTraining ? 0.75 : 1 }}
              >
                {isCompletingTraining ? "Confirmando..." : "Confirmar"}
              </button>
            )}

            {/* FREE exercise (index 0) */}
            {currentDay.exercises.slice(0, 1).map((ex, i) => (
              <ExerciseCard
                key={`${selectedDay}-${i}`}
                exercise={ex}
                index={i}
                dayIndex={selectedDay}
                isPro={isPro}
                onShowPaywall={scrollToUpsell}
                onOpenDetails={openExerciseDetails}
              />
            ))}

            {/* UpsellCard after first exercise (free users) */}
            {!isPro && lockedCount > 0 && (
              <div ref={upsellRef}>
                <UpsellCard
                  lockedCount={lockedCount}
                  totalDays={totalDays}
                  routineId={activeRoutineId}
                />
              </div>
            )}

            {/* LOCKED exercises (index > 0) — rendered but blurred */}
            {currentDay.exercises.slice(1).map((ex, i) => (
              <ExerciseCard
                key={`${selectedDay}-${i + 1}`}
                exercise={ex}
                index={i + 1}
                dayIndex={selectedDay}
                isPro={isPro}
                onShowPaywall={scrollToUpsell}
                onOpenDetails={openExerciseDetails}
              />
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* ── Sticky CTA — free users only ────────────────────── */}
      {!isPro && <StickyCTA routineId={activeRoutineId} totalDays={totalDays} />}
    </div>
  );
}
