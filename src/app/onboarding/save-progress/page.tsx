"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { ProfileRow } from "@/components/ui/ProfileRow";
import type { UserAssessment } from "@/types/titanium";
import CinematicLoader from "@/components/ui/CinematicLoader";

// ----------------------------------------------------------------------------
// Label Helpers
// ----------------------------------------------------------------------------
const getGoalLabel = (goal?: string): string => {
  switch (goal) {
    case "muscle":      return "Ganar Músculo";
    case "fat-loss":    return "Perder Grasa";
    case "maintenance": return "Mantenimiento";
    case "strength":    return "Ganar Fuerza";
    default:            return "Personalizado";
  }
};

const getLevelLabel = (level?: string): string => {
  switch (level) {
    case "beginner":    return "Principiante";
    case "intermediate":return "Intermedio";
    case "advanced":    return "Avanzado";
    default:            return "Intermedio";
  }
};

// ----------------------------------------------------------------------------
// Icons
// ----------------------------------------------------------------------------
const TargetIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);

const BoltIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
  </svg>
);

const CalendarIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const UserIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const GoogleIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

export default function SaveProgressPage() {
  const [assessment, setAssessment] = useState<UserAssessment | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [shimmerActive, setShimmerActive] = useState(false);
  const shimmerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const raw = localStorage.getItem("user_assessment");
      if (raw) setAssessment(JSON.parse(raw));
    } catch {
      // Safe fallback
    }
  }, []);

  useEffect(() => {
    const trigger = () => {
      setShimmerActive(true);
      shimmerTimer.current = setTimeout(() => {
        setShimmerActive(false);
        shimmerTimer.current = setTimeout(trigger, 4000);
      }, 900);
    };
    shimmerTimer.current = setTimeout(trigger, 2000);
    return () => {
      if (shimmerTimer.current) clearTimeout(shimmerTimer.current);
    };
  }, []);

  const handleGoogleSignIn = async () => {
    if (isLoading) return;
    setIsLoading(true);
    
    try {
      const supabase = createClient();
      
      // Dynamic origin detection for mobile/PWA
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const redirectUrl = `${origin}/auth/callback?next=/scan`;

      console.log('Lanzando OAuth...');
      console.log('Origin:', origin);
      console.log('Redirect URL enviada a Supabase:', redirectUrl);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUrl,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });
      
      if (error) {
        console.error('Error inmediato en signInWithOAuth:', error.message);
        alert('Error al conectar con Google: ' + error.message);
        setIsLoading(false);
      }
    } catch (err: any) {
      console.error("Titanium Auth error:", err);
      setIsLoading(false);
    }
  };

  const planDays = assessment?.stayDuration ?? assessment?.daysPerWeek ?? 7;
  const bodyValue = assessment?.weight
    ? `${assessment.weight} ${assessment?.unitSystem === "imperial" ? "lbs" : "kg"}`
    : "—";

  if (!mounted) return <div className="h-[100dvh] w-full bg-black" />;

  return (
    <div
      className="h-[100dvh] w-full bg-black flex flex-col justify-between px-7 select-none overflow-hidden"
      style={{
        paddingTop: "env(safe-area-inset-top, 40px)",
        paddingBottom: "env(safe-area-inset-bottom, 24px)",
        touchAction: "manipulation",
      }}
    >
      {isLoading ? <CinematicLoader overlay city="tu ciudad" /> : null}
      <div className="flex flex-col mt-4">
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }}
          className="text-4xl font-extrabold tracking-tighter text-white leading-tight"
        >
          Guarda tu progreso
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.08, ease: [0.23, 1, 0.32, 1] }}
          className="text-zinc-500 text-lg leading-snug mt-3"
        >
          Crea tu cuenta para que nuestra IA pueda analizar tu gimnasio y
          guardar tus rutinas.
        </motion.p>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.9, filter: "blur(12px)" }}
        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
        transition={{ duration: 0.85, delay: 0.18, ease: [0.23, 1, 0.32, 1] }}
        className="w-full rounded-[32px] p-7 flex flex-col gap-5 bg-white/5 border border-white/10 shadow-2xl backdrop-blur-3xl"
      >
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-zinc-500">Tu Perfil de Entrenamiento</p>
          <div className="h-px w-full bg-white/10 mt-3" />
        </div>

        <div className="space-y-4">
          <ProfileRow
            icon={<TargetIcon />}
            label="Objetivo"
            value={getGoalLabel(assessment?.goal)}
            delay={0.3}
          />
          <ProfileRow
            icon={<BoltIcon />}
            label="Nivel"
            value={getLevelLabel(assessment?.level)}
            delay={0.38}
          />
          <ProfileRow
            icon={<CalendarIcon />}
            label="Plan"
            value={`${planDays} días`}
            delay={0.46}
          />
          <ProfileRow
            icon={<UserIcon />}
            label="Peso"
            value={bodyValue}
            delay={0.54}
          />
        </div>
      </motion.div>

      <div className="flex flex-col w-full gap-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.42, ease: [0.23, 1, 0.32, 1] }}
          className="relative w-full"
        >
          <AnimatePresence>
            {shimmerActive && !isLoading && (
              <motion.div
                key="shimmer"
                initial={{ x: "-110%" }}
                animate={{ x: "110%" }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.75, ease: "easeInOut" }}
                className="pointer-events-none absolute inset-0 z-10 rounded-2xl overflow-hidden"
              >
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.25) 50%, transparent 70%)",
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            whileTap={{ scale: 0.96 }}
            className="relative w-full h-16 bg-white text-black rounded-2xl font-bold text-lg flex items-center justify-center gap-3 overflow-hidden shadow-xl"
          >
            {isLoading ? (
              <span className="font-semibold text-[16px]">Preparando tu Suite...</span>
            ) : (
              <>
                <GoogleIcon />
                <span>Continuar con Google</span>
              </>
            )}
          </motion.button>
        </motion.div>

        <p className="text-center text-zinc-600 text-[11px] px-6">
          Al continuar, aceptas nuestros{" "}
          <span className="text-zinc-500 underline underline-offset-2">términos de servicio</span>
          {" "}y{" "}
          <span className="text-zinc-500 underline underline-offset-2">política de privacidad</span>.
        </p>
      </div>
    </div>
  );
}
